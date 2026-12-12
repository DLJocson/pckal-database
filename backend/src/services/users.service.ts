/*
    File: backend/src/services/users.service.ts
    Target Object(s): Users
    Description: Customer profile service: read and update own profile fields (full_name, email, phone_number, default_shipping_address) plus optional password change verified against the stored bcrypt hash.
    Prerequisites: backend/src/config/database.config.ts app pool, backend/src/services/auth.service.ts hash helpers
*/

import type { RowDataPacket, ResultSetHeader } from 'mysql2';
import { appPool } from '../config/database.config';
import { HttpError } from '../middleware/authentication.middleware';
import { hashPassword, verifyPassword } from './auth.service';
import type { AuthMeResponse } from '../types/auth.types';

type UpdateProfileRequest = {
  fullName?: string;
  email?: string;
  phone?: string | null;
  address?: string | null;
  currentPassword?: string;
  newPassword?: string;
};

export { type UpdateProfileRequest };

interface UserRow extends RowDataPacket {
  user_id: number;
  username: string;
  email: string;
  password_hash: string;
  full_name: string;
  phone_number: string | null;
  default_shipping_address: string | null;
  account_status: string;
  created_at: Date | string;
}

export async function getProfile(userId: number): Promise<AuthMeResponse> {
  const { me } = await import('./auth.service');
  return me(userId);
}

export async function updateProfile(userId: number, input: UpdateProfileRequest): Promise<AuthMeResponse> {
  const [rows] = await appPool.query<UserRow[]>(
    `SELECT user_id, password_hash FROM Users WHERE user_id = ?`,
    [userId],
  );
  const user = rows[0];
  if (!user) throw new HttpError(404, 'NOT_FOUND', 'User not found.');

  let newHash: string | null = null;
  if (input.newPassword) {
    if (!input.currentPassword) {
      throw new HttpError(400, 'VALIDATION', 'currentPassword is required to set a new password.');
    }
    const ok = await verifyPassword(input.currentPassword, user.password_hash);
    if (!ok) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Current password is incorrect.');
    newHash = await hashPassword(input.newPassword);
  }

  // PATCH semantics: only touch fields explicitly present in the payload
  // (null clears a nullable field; absent keys leave the column unchanged).
  const sets: string[] = [];
  const params: unknown[] = [];
  if (input.email !== undefined) { sets.push('email = ?'); params.push(input.email); }
  if (input.fullName !== undefined) { sets.push('full_name = ?'); params.push(input.fullName); }
  if (input.phone !== undefined) { sets.push('phone_number = ?'); params.push(input.phone); }
  if (input.address !== undefined) { sets.push('default_shipping_address = ?'); params.push(input.address); }
  if (newHash) { sets.push('password_hash = ?'); params.push(newHash); }
  if (sets.length > 0) {
    params.push(userId);
    await appPool.query(
      `UPDATE Users SET ${sets.join(', ')} WHERE user_id = ?`,
      params,
    );
  }

  const { me } = await import('./auth.service');
  return me(userId);
}
