/*
    File: frontend/src/api/api-client.ts
    Target Object(s): fetch wrapper for /api/* — Bearer JWT injection, ApiError parsing, CSV blob download
    Description: Central HTTP client for the backend contract. Attaches the stored JWT to every request, parses the { error: { code, message, details? } } envelope into a typed ApiError, handles 401 session expiry, and provides an authenticated CSV blob downloader that reads the filename from Content-Disposition.
    Prerequisites: frontend/src/types/api.types.ts ApiErrorBody; VITE_API_BASE_URL or /api dev proxy
*/

import type { ApiErrorBody } from '../types/api.types';

const TOKEN_KEY = 'pckal-token';
const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage unavailable — session simply won't persist.
  }
}

/**
 * Cart mutation notification. Pages dispatch this after any cart write
 * (add/update/remove/checkout) so the navbar badge and other cart
 * consumers can refetch without a shared cart store.
 */
export const CART_CHANGED_EVENT = 'pckal:cart-changed';

export function notifyCartChanged(): void {
  window.dispatchEvent(new Event(CART_CHANGED_EVENT));
}

type QueryValue = string | number | boolean | null | undefined;

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const base = `${BASE_URL}${path}`;
  if (!query) return base;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

async function request<T>(
  method: string,
  path: string,
  options: { body?: unknown; query?: Record<string, QueryValue>; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.auth !== false) {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(buildUrl(path, options.query), {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) return undefined as T;

  const contentType = res.headers.get('content-type') ?? '';
  const payload: unknown = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const errBody = payload as ApiErrorBody;
    if (res.status === 401 && options.auth !== false) {
      setToken(null);
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign('/login');
      }
    }
    throw new ApiError(
      res.status,
      errBody?.error?.code ?? 'UNKNOWN_ERROR',
      errBody?.error?.message ?? `Request failed with status ${res.status}.`,
      errBody?.error?.details,
    );
  }

  return payload as T;
}

export const api = {
  get: <T>(path: string, query?: Record<string, QueryValue>, auth = true) =>
    request<T>('GET', path, { query, auth }),
  post: <T>(path: string, body?: unknown, auth = true) =>
    request<T>('POST', path, { body, auth }),
  patch: <T>(path: string, body?: unknown, auth = true) =>
    request<T>('PATCH', path, { body, auth }),
  put: <T>(path: string, body?: unknown, auth = true) =>
    request<T>('PUT', path, { body, auth }),
  delete: <T>(path: string, auth = true) => request<T>('DELETE', path, { auth }),
};

/** Authenticated CSV download — parses filename from Content-Disposition. */
export async function downloadCsv(path: string, fallbackName: string): Promise<void> {
  const token = getToken();
  const res = await fetch(buildUrl(path), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const payload = (await res.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiError(
      res.status,
      payload?.error?.code ?? 'UNKNOWN_ERROR',
      payload?.error?.message ?? `Download failed with status ${res.status}.`,
    );
  }
  const disposition = res.headers.get('content-disposition') ?? '';
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  const filename = match?.[1] ?? fallbackName;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
