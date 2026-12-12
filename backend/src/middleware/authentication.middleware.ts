/*
    File: backend/src/middleware/authentication.middleware.ts
    Target Object(s): Users, User_Roles, Roles, Vendors; Authorization header / session token
    Description: Authentication and authorization middleware. Verifies the issued JWT, populates req.user, and exposes requireRole(...) plus ownership helpers used by route guards.
    Prerequisites: backend/src/config/environment.config.ts (JWT_SECRET), backend/src/types/auth.types.ts
*/

import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/environment.config';
import type { AuthPrincipal, JwtPayload, RoleName } from '../types/auth.types';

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

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(new HttpError(401, 'UNAUTHENTICATED', 'Missing or malformed Authorization header.'));
    return;
  }
  try {
    const payload = verifyToken(header.slice(7));
    req.user = payload as AuthPrincipal;
    next();
  } catch {
    next(new HttpError(401, 'UNAUTHENTICATED', 'Invalid or expired session token.'));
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
