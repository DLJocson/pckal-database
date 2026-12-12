/*
    File: backend/src/middleware/validation.middleware.ts
    Target Object(s): Zod DTO schemas from backend/src/types/dto.types.ts applied to request bodies/params/query
    Description: Request validation middleware. Runs the matching Zod schema per route segment, returns 400 with structured field-level issues on failure, and passes parsed values through req.validated.
    Prerequisites: backend/src/types/dto.types.ts, backend/src/types/auth.types.ts, zod
*/

import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { HttpError } from './authentication.middleware';

export interface ValidationSchemas {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      validated?: {
        body?: unknown;
        query?: unknown;
        params?: unknown;
      };
    }
  }
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const out: NonNullable<Request['validated']> = {};
    const segments: Array<['body' | 'query' | 'params', unknown, ZodSchema | undefined]> = [
      ['body', req.body, schemas.body],
      ['query', req.query, schemas.query],
      ['params', req.params, schemas.params],
    ];

    for (const [segment, value, schema] of segments) {
      if (!schema) continue;
      const result = schema.safeParse(value ?? {});
      if (!result.success) {
        next(
          new HttpError(400, 'VALIDATION_ERROR', 'Request validation failed.', {
            segment,
            issues: result.error.issues.map((i) => ({
              path: i.path.join('.'),
              message: i.message,
            })),
          }),
        );
        return;
      }
      out[segment] = result.data;
    }

    req.validated = out;
    next();
  };
}
