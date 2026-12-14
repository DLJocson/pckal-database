/*
    File: backend/src/services/reports.service.ts
    Target Object(s): reportQueries (ports of database/03_queries/c_reports/* + patched views)
    Description: Analytical report service: executes the named report query on the admin pool and returns { report, columns, rows } for JSON, or serializes the same rows to RFC-4180 CSV (header row, quoted fields, CRLF) for .csv downloads.
    Prerequisites: backend/src/queries/reports.queries.ts, adminPool
*/

import type { FieldPacket, RowDataPacket } from 'mysql2';
import { adminPool } from '../config/database.config';
import { reportQueries } from '../queries/reports.queries';
import type { ReportName, ReportResult } from '../types/dto.types';
import { HttpError } from '../middleware/authentication.middleware';

const REPORT_NAMES = new Set<string>(Object.keys(reportQueries));

export function toCsvValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  let s = String(value);
  // Neutralize spreadsheet formula injection (=, +, -, @, TAB, CR) when the cell
  // is not a genuine finite negative number.
  if (/^[=+\-@\t\r]/.test(s) && !/^-\d+(\.\d+)?$/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function runReport(reportName: string): Promise<ReportResult> {
  const sql = reportQueries[reportName];
  if (!sql || !REPORT_NAMES.has(reportName)) {
    throw new HttpError(404, 'NOT_FOUND', `Unknown report '${reportName}'.`);
  }
  // Use result-set metadata so column names survive even when a report has 0 rows.
  const [rows, fields] = await adminPool.query<RowDataPacket[]>(sql);
  const columns =
    rows.length > 0
      ? Object.keys(rows[0])
      : (fields as FieldPacket[]).map((f) => f.name);
  return {
    report: reportName as ReportName,
    columns,
    rows: rows as Record<string, unknown>[],
  };
}

export async function runReportCsv(reportName: string): Promise<{ filename: string; csv: string }> {
  const result = await runReport(reportName);
  const header = result.columns.map(toCsvValue).join(',');
  const body = result.rows.map((row) => result.columns.map((c) => toCsvValue(row[c])).join(','));
  const csv = [header, ...body].join('\r\n') + '\r\n';
  return { filename: `${reportName}.csv`, csv };
}
