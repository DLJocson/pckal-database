/*
    File: backend/src/middleware/authentication.middleware.ts
    Target Object(s): Users, User_Roles, Roles, Vendors; Authorization header / session token
    Description: Authentication and authorization middleware. Verifies the issued JWT, populates req.user, and exposes requireRole(...) plus ownership helpers used by route guards.
    Prerequisites: backend/src/config/environment.config.ts (JWT_SECRET), backend/src/types/auth.types.ts
*/

import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { RowDataPacket } from 'mysql2';
import { env } from '../config/environment.config';
import { readonlyPool } from '../config/database.config';
import type { AuthPrincipal, JwtPayload, RoleName } from '../types/auth.types';

interface LiveUserRow extends RowDataPacket {
  account_status: string;
}

interface LiveRoleRow extends RowDataPacket {
  role_name: RoleName;
}

interface LiveVendorRow extends RowDataPacket {
  vendor_id: number;
  account_status: string;
}

export class HttpError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions);
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as unknown as JwtPayload;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(new HttpError(401, 'UNAUTHENTICATED', 'Missing or malformed Authorization header.'));
    return;
  }

  let payload: JwtPayload;
  try {
    payload = verifyToken(header.slice(7));
  } catch {
    next(new HttpError(401, 'UNAUTHENTICATED', 'Invalid or expired session token.'));
    return;
  }

  try {
    const [userRows] = await readonlyPool.query<LiveUserRow[]>(
      `SELECT account_status FROM Users WHERE user_id = ? LIMIT 1`,
      [payload.sub],
    );
    const liveUser = userRows[0];
    if (!liveUser) {
      next(new HttpError(401, 'UNAUTHENTICATED', 'User account no longer exists.'));
      return;
    }
    if (liveUser.account_status !== 'active') {
      next(new HttpError(403, 'ACCOUNT_INACTIVE', 'This account is not active.'));
      return;
    }

    const [roleRows] = await readonlyPool.query<LiveRoleRow[]>(
      `SELECT r.role_name
         FROM User_Roles ur
         JOIN Roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = ?
        ORDER BY r.role_name`,
      [payload.sub],
    );
    const liveRoles = roleRows.map((r) => r.role_name);
    if (!liveRoles.includes(payload.activeRole)) {
      next(new HttpError(403, 'FORBIDDEN', 'Role assignment changed; re-authenticate or switch context.'));
      return;
    }

    let vendorId: number | null = null;
    if (payload.activeRole === 'vendor') {
      const [vendorRows] = await readonlyPool.query<LiveVendorRow[]>(
        `SELECT vendor_id, account_status FROM Vendors WHERE user_id = ? LIMIT 1`,
        [payload.sub],
      );
      const liveVendor = vendorRows[0];
      if (!liveVendor || liveVendor.account_status !== 'active') {
        next(new HttpError(403, 'VENDOR_INACTIVE', 'Linked vendor storefront is missing or not active.'));
        return;
      }
      vendorId = liveVendor.vendor_id;
    } else {
      vendorId = payload.vendorId ?? null;
    }

    req.user = {
      ...payload,
      roles: liveRoles,
      vendorId,
    } as AuthPrincipal;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new HttpError(401, 'UNAUTHENTICATED', 'Authentication required.'));
    return;
  }
  next();
}

export function requireRole(...allowed: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) {
      next(new HttpError(401, 'UNAUTHENTICATED', 'Authentication required.'));
      return;
    }
    if (!user.roles.some((r) => allowed.includes(r)) || !allowed.includes(user.activeRole)) {
      next(new HttpError(403, 'FORBIDDEN', 'Insufficient role for this resource.'));
      return;
    }
    next();
  };
}

export function requireActiveRole(...allowed: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) {
      next(new HttpError(401, 'UNAUTHENTICATED', 'Authentication required.'));
      return;
    }
    if (!allowed.includes(user.activeRole)) {
      next(new HttpError(403, 'FORBIDDEN', 'Switch workspace context to access this resource.'));
      return;
    }
    next();
  };
}
