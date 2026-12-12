/*
    File: backend/src/observability/sql-trace.ts
    Target Object(s): mysql2 pools (all 5), Express response pipeline
    Description: Request-scoped SQL observability. An AsyncLocalStorage store collects every query/procedure call executed through the instrumented pools during a request, classifies each statement (READ/CREATE/UPDATE/DELETE/PROC), infers fired triggers, and serializes the trace onto the X-PCKAL-SQL-Trace response header for both success and error responses.
    Prerequisites: backend/src/config/database.config.ts, backend/src/app.ts middleware order
*/

import { AsyncLocalStorage } from 'node:async_hooks';
import type { NextFunction, Request, Response } from 'express';
import type { Pool, PoolConnection } from 'mysql2/promise';

export type CrudOp = 'CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'PROC' | 'TRIGGER' | 'ERROR';

export interface SqlTraceEvent {
  crudOp: CrudOp;
  sqlObject: string;
  sqlStatement: string;
  message: string;
}

const MAX_EVENTS_PER_REQUEST = 60;
const MAX_EVENTS_IN_HEADER = 50;
const MAX_STATEMENT_LENGTH = 2000;
/** Encoded header budget — stays well under Node's ~16KB max header size. */
const MAX_HEADER_CHARS = 12000;

const traceStore = new AsyncLocalStorage<SqlTraceEvent[]>();

function record(event: SqlTraceEvent): void {
  const events = traceStore.getStore();
  if (events && events.length < MAX_EVENTS_PER_REQUEST) events.push(event);
}

const OP_MAP: Record<string, CrudOp> = {
  SELECT: 'READ',
  INSERT: 'CREATE',
  REPLACE: 'CREATE',
  UPDATE: 'UPDATE',
  DELETE: 'DELETE',
  CALL: 'PROC',
};

function sqlTextOf(sql: unknown): string {
  if (typeof sql === 'string') return sql;
  if (sql && typeof sql === 'object' && 'sql' in sql) {
    return String((sql as { sql: unknown }).sql ?? '');
  }
  return '';
}

function classify(text: string): { op: CrudOp; object: string } | null {
  const head = /^\s*([A-Za-z]+)/.exec(text)?.[1]?.toUpperCase();
  const op = head ? OP_MAP[head] : undefined;
  if (!op) return null;
  let object = 'unknown';
  if (op === 'PROC') {
    object = /\bCALL\s+[`"']?([\w.]+)/i.exec(text)?.[1] ?? 'unknown';
  } else if (op === 'UPDATE') {
    object = /\bUPDATE\s+[`"']?([\w.]+)/i.exec(text)?.[1] ?? 'unknown';
  } else {
    object = /\b(?:FROM|INTO)\s+[`"']?([\w.]+)/i.exec(text)?.[1] ?? 'unknown';
  }
  return { op, object };
}

const TRIGGERS_BY_OP: Partial<Record<CrudOp, Record<string, { object: string; statement: string }[]>>> = {
  CREATE: {
    Inventory_Transactions: [
      {
        object: 'trg_inventory_transaction_after_insert',
        statement: '-- AFTER INSERT ON Inventory_Transactions (updates Inventory.quantity_on_hand)',
      },
    ],
    Promotions: [
      {
        object: 'trg_promotion_before_insert',
        statement: '-- BEFORE INSERT ON Promotions (validates date window)',
      },
    ],
  },
  UPDATE: {
    Promotions: [
      {
        object: 'trg_promotion_before_update',
        statement: '-- BEFORE UPDATE ON Promotions (validates date window)',
      },
    ],
  },
};

const PROC_TRIGGERS: Record<string, string> = {
  sp_checkout_cart: 'trg_inventory_transaction_after_insert',
  sp_adjust_inventory: 'trg_inventory_transaction_after_insert',
};

function inferTriggerEvents(op: CrudOp, object: string): SqlTraceEvent[] {
  const events: SqlTraceEvent[] = [];
  const fired = TRIGGERS_BY_OP[op]?.[object];
  if (fired) {
    for (const t of fired) {
      events.push({
        crudOp: 'TRIGGER',
        sqlObject: t.object,
        sqlStatement: t.statement,
        message: `Inferred trigger fired by ${op} on ${object}`,
      });
    }
  }
  if (op === 'PROC' && PROC_TRIGGERS[object]) {
    events.push({
      crudOp: 'TRIGGER',
      sqlObject: PROC_TRIGGERS[object],
      sqlStatement: `-- AFTER INSERT ON Inventory_Transactions (written inside ${object})`,
      message: `Inferred trigger fired inside procedure ${object}`,
    });
  }
  return events;
}

function describeResult(result: unknown): string {
  if (Array.isArray(result)) {
    const head = result[0] as Record<string, unknown> | unknown[] | undefined;
    if (head && !Array.isArray(head) && typeof head === 'object') {
      const h = head as { affectedRows?: number; insertId?: number };
      if (typeof h.affectedRows === 'number') return `${h.affectedRows} row(s) affected`;
    }
    if (Array.isArray(head)) return `${head.length} row(s)`;
  }
  return 'OK';
}

interface MysqlErrorLike {
  errno?: number;
  sqlState?: string;
  sqlMessage?: string;
  message?: string;
}

function errorMessage(err: unknown): string {
  const e = err as MysqlErrorLike;
  return e?.sqlMessage ?? e?.message ?? 'Database error';
}

type AnyQueryFn = (this: unknown, sql: any, ...rest: any[]) => Promise<any>;

/** Wraps a promise-returning query function (pool.query/execute or connection.query/execute). */
function wrapQueryFn(fn: AnyQueryFn): AnyQueryFn {
  const wrapped: AnyQueryFn = function (this: unknown, sql: unknown, ...rest: unknown[]) {
    const text = sqlTextOf(sql).slice(0, MAX_STATEMENT_LENGTH);
    const meta = text ? classify(text) : null;
    const statement = text || String(sql);

    const onError = (err: unknown) => {
      if (meta) {
        record({
          crudOp: 'ERROR',
          sqlObject: meta.object,
          sqlStatement: statement,
          message: `${errorMessage(err)} (SQLSTATE ${((err as MysqlErrorLike)?.sqlState ?? 'n/a')})`,
        });
      }
      throw err;
    };

    let out: Promise<unknown>;
    try {
      out = fn.call(this, sql, ...rest);
    } catch (err) {
      return onError(err);
    }
    return out.then(
      (result) => {
        if (meta) {
          record({
            crudOp: meta.op,
            sqlObject: meta.object,
            sqlStatement: statement,
            message: describeResult(result),
          });
          for (const t of inferTriggerEvents(meta.op, meta.object)) record(t);
        }
        return result;
      },
      (err) => onError(err),
    );
  };
  return wrapped;
}

function instrumentConnection(conn: PoolConnection): PoolConnection {
  conn.query = wrapQueryFn(conn.query.bind(conn) as AnyQueryFn) as typeof conn.query;
  conn.execute = wrapQueryFn(conn.execute.bind(conn) as AnyQueryFn) as typeof conn.execute;
  return conn;
}

/** Instruments a mysql2 pool so every query inside a traced request is recorded. */
export function instrumentPool(pool: Pool): Pool {
  pool.query = wrapQueryFn(pool.query.bind(pool) as AnyQueryFn) as typeof pool.query;
  pool.execute = wrapQueryFn(pool.execute.bind(pool) as AnyQueryFn) as typeof pool.execute;
  const origGetConnection = pool.getConnection.bind(pool);
  pool.getConnection = async () => instrumentConnection(await origGetConnection());
  return pool;
}

/**
 * Express middleware: opens a per-request trace store, wraps res.json/res.send
 * so the X-PCKAL-SQL-Trace header is attached to every response (success and
 * error, since the error handler also responds through res.json).
 */
/**
 * Serializes the trace for the X-PCKAL-SQL-Trace header. encodeURIComponent
 * guarantees ASCII-only output (raw JSON can contain non-Latin1 chars from
 * user-entered SQL/messages, which would make Node throw ERR_INVALID_CHAR).
 * Oldest events are dropped until the encoded payload fits the header budget.
 */
function serializeTrace(events: SqlTraceEvent[]): string {
  const sliced = events.slice(0, MAX_EVENTS_IN_HEADER);
  let encoded = encodeURIComponent(JSON.stringify(sliced));
  let start = 0;
  while (encoded.length > MAX_HEADER_CHARS && start < sliced.length - 1) {
    start += 1;
    encoded = encodeURIComponent(JSON.stringify(sliced.slice(start)));
  }
  return encoded;
}

export function sqlTraceMiddleware(_req: Request, res: Response, next: NextFunction): void {
  const events: SqlTraceEvent[] = [];
  traceStore.run(events, () => {
    const attach = () => {
      try {
        res.setHeader('X-PCKAL-SQL-Trace', serializeTrace(events));
      } catch {
        // Headers already sent — tracing is best-effort only.
      }
    };
    const origJson = res.json.bind(res);
    const origSend = res.send.bind(res);
    res.json = ((body: unknown) => {
      attach();
      return origJson(body);
    }) as typeof res.json;
    res.send = ((body?: unknown) => {
      attach();
      return origSend(body as never);
    }) as typeof res.send;
    next();
  });
}
