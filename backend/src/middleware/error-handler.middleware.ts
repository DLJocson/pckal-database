/*
    File: backend/src/middleware/error-handler.middleware.ts
    Target Object(s): MySQL SQLSTATE/errno to HTTP status mapping (SQLSTATE 45000 routine signals, 23000 constraint violations)
    Description: Central error-handling middleware mounted last in app.ts. Translates database constraint violations, routine SIGNALs, and unexpected errors into consistent JSON error responses; logs server-side details only.
    Prerequisites: backend/src/app.ts middleware order; database/08_tests verified SQLSTATE behavior
*/

import type { NextFunction, Request, Response } from 'express';
import { HttpError } from './authentication.middleware';

interface MysqlErrorLike {
  errno?: number;
  code?: string;
  sqlState?: string;
  sqlMessage?: string;
  message?: string;
}

function isMysqlError(err: unknown): err is MysqlErrorLike {
  return typeof err === 'object' && err !== null && ('errno' in err || 'sqlState' in err || 'code' in err);
}

export function errorHandlerMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
    return;
  }

  if (isMysqlError(err)) {
    const errno = err.errno;
    const sqlState = err.sqlState ?? (typeof err.code === 'string' && /^[0-9A-Z]{5}$/.test(err.code) ? err.code : undefined);
    const message = err.sqlMessage ?? err.message ?? 'Database error';

    // Business-rule rejections raised by procedures/triggers via SIGNAL SQLSTATE '45000'.
    if (sqlState === '45000') {
      res.status(400).json({ error: { code: 'BUSINESS_RULE_VIOLATION', message } });
      return;
    }

    // Foreign-key restrict / missing references (checked before generic 23000 — FK errors share that SQLSTATE).
    // mysql2 surfaces these as errno 1216/1217; 1451/1452 are the server-side equivalents.
    if (errno === 1451 || errno === 1452 || errno === 1216 || errno === 1217) {
      res.status(409).json({
        error: {
          code: 'CONFLICT',
          message:
            errno === 1451 || errno === 1217
              ? 'Operation blocked because this record is referenced by existing data.'
              : 'Referenced parent record does not exist.',
        },
      });
      return;
    }

    // Duplicate key / unique violations.
    if (errno === 1062 || sqlState === '23000') {
      res.status(409).json({
        error: { code: 'CONFLICT', message: 'A record with the same unique value already exists.' },
      });
      return;
    }

    // Check-constraint and other data errors.
    if (errno != null && (errno === 3819 || sqlState === 'HY000' || sqlState?.startsWith('23'))) {
      res.status(400).json({ error: { code: 'DATABASE_CONSTRAINT', message } });
      return;
    }

    // Access denied at the DB layer.
    if (errno === 1044 || errno === 1045 || errno === 1142 || errno === 1143) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient database privileges.' } });
      return;
    }

    console.error('[db error]', { errno, sqlState, message });
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected database error occurred.' } });
    return;
  }

  const rawMessage = err instanceof Error ? err.message : 'Internal server error';
  const message = process.env.NODE_ENV === 'production' ? 'Internal server error.' : rawMessage;
  if (process.env.NODE_ENV !== 'test') {
    console.error('[unhandled error]', err);
  }
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message } });
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } });
}
