/*
    File: backend/src/services/auth.service.ts
    Target Object(s): Users, User_Roles, Roles, Vendors; bcrypt password verification; token issuance
    Description: Authentication service. Verifies credentials against Users.password_hash (bcrypt, $2y hashes normalized to $2b), assembles the user's role set and vendor account, and issues/verifies session tokens consumed by authentication.middleware.ts.
    Prerequisites: backend/src/config/database.config.ts readonly pool, backend/src/config/environment.config.ts, backend/src/types/auth.types.ts
*/

import bcrypt from 'bcrypt';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { readonlyPool } from '../config/database.config';
import { signToken } from '../middleware/authentication.middleware';
import { HttpError } from '../middleware/authentication.middleware';
import { mapAuthUser, type UserRow } from '../mappers/database-dto.mapper';
import type { AuthMeResponse, LoginRequest, LoginResponse, RoleName, SwitchContextRequest } from '../types/auth.types';
import type { ResultSetHeader } from 'mysql2';

interface RoleRow extends RowDataPacket {
  role_name: RoleName;
}

interface VendorLinkRow extends RowDataPacket {
  vendor_id: number;
  store_name: string;
}

async function loadRoles(pool: Pool, userId: number): Promise<RoleName[]> {
  const [rows] = await pool.query<RoleRow[]>(
    `SELECT r.role_name
       FROM User_Roles ur
       JOIN Roles r ON r.role_id = ur.role_id
      WHERE ur.user_id = ?
      ORDER BY r.role_name`,
    [userId],
  );
  return rows.map((r) => r.role_name);
}

async function loadVendor(pool: Pool, userId: number): Promise<VendorLinkRow | null> {
  const [rows] = await pool.query<VendorLinkRow[]>(
    `SELECT vendor_id, store_name FROM Vendors WHERE user_id = ? AND account_status = 'active' LIMIT 1`,
    [userId],
  );
  return rows[0] ?? null;
}

// node.bcryptjs-style $2y$ hashes (htpasswd/PHP) are algorithmically identical
// to $2b$; normalize the prefix so bcrypt.compare accepts them.
function normalizeHash(hash: string): string {
  return hash.startsWith('$2y$') ? '$2b$' + hash.slice(4) : hash;
}

async function findUserByIdentifier(identifier: string): Promise<UserRow | null> {
  const [rows] = await readonlyPool.query<UserRow[]>(
    `SELECT user_id, username, email, password_hash, full_name, phone_number,
            default_shipping_address, account_status, created_at
       FROM Users
      WHERE username = ? OR email = ?
      LIMIT 1`,
    [identifier, identifier],
  );
  return rows[0] ?? null;
}

async function buildPrincipal(user: UserRow) {
  const [roles, vendor] = await Promise.all([loadRoles(readonlyPool, user.user_id), loadVendor(readonlyPool, user.user_id)]);
  return { roles, vendor };
}

function issueToken(user: UserRow, roles: RoleName[], activeRole: RoleName, vendorId: number | null) {
  return signToken({
    sub: user.user_id,
    username: user.username,
    roles,
    activeRole,
    vendorId,
  });
}

export async function login(input: LoginRequest): Promise<LoginResponse> {
  const user = await findUserByIdentifier(input.identifier.trim());
  if (!user) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid username/email or password.');
  }
  // Verify password before revealing account status to avoid an account-status oracle.
  const ok = await bcrypt.compare(input.password, normalizeHash(user.password_hash));
  if (!ok) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid username/email or password.');
  }
  if (user.account_status !== 'active') {
    throw new HttpError(403, 'ACCOUNT_INACTIVE', 'This account is not active.');
  }

  const { roles, vendor } = await buildPrincipal(user);
  if (roles.length === 0) {
    throw new HttpError(403, 'NO_ROLES', 'Account has no assigned roles.');
  }
  const activeRole: RoleName = roles.includes('customer') ? 'customer' : roles[0];
  const token = issueToken(user, roles, activeRole, vendor?.vendor_id ?? null);

  return {
    token,
    user: {
      id: user.user_id,
      username: user.username,
      fullName: user.full_name,
      email: user.email,
      roles,
      activeRole,
      vendorId: vendor?.vendor_id ?? null,
      vendorName: vendor?.store_name ?? null,
    },
  };
}

export async function me(userId: number, activeRole: RoleName): Promise<AuthMeResponse> {
  const [rows] = await readonlyPool.query<UserRow[]>(
    `SELECT user_id, username, email, password_hash, full_name, phone_number,
            default_shipping_address, account_status, created_at
       FROM Users WHERE user_id = ?`,
    [userId],
  );
  const user = rows[0];
  if (!user) throw new HttpError(404, 'NOT_FOUND', 'User not found.');
  if (user.account_status !== 'active') {
    throw new HttpError(403, 'ACCOUNT_INACTIVE', 'This account is not active.');
  }
  const { roles, vendor } = await buildPrincipal(user);
  return {
    id: user.user_id,
    username: user.username,
    fullName: user.full_name,
    email: user.email,
    phone: user.phone_number,
    address: user.default_shipping_address,
    status: user.account_status,
    roles,
    activeRole: roles.includes(activeRole) ? activeRole : roles[0] ?? 'customer',
    vendorId: vendor?.vendor_id ?? null,
    vendorName: vendor?.store_name ?? null,
  };
}

export async function switchContext(userId: number, input: SwitchContextRequest) {
  const [rows] = await readonlyPool.query<UserRow[]>(
    `SELECT user_id, username, email, password_hash, full_name, phone_number,
            default_shipping_address, account_status, created_at
       FROM Users WHERE user_id = ?`,
    [userId],
  );
  const user = rows[0];
  if (!user) throw new HttpError(404, 'NOT_FOUND', 'User not found.');
  if (user.account_status !== 'active') {
    throw new HttpError(403, 'ACCOUNT_INACTIVE', 'This account is not active.');
  }

  const { roles, vendor } = await buildPrincipal(user);
  if (!roles.includes(input.role)) {
    throw new HttpError(403, 'FORBIDDEN', `User does not hold the '${input.role}' role.`);
  }
  if (input.role === 'vendor' && !vendor) {
    throw new HttpError(403, 'NO_VENDOR', 'User has no linked vendor account.');
  }

  const token = issueToken(user, roles, input.role, vendor?.vendor_id ?? null);
  return { token, activeRole: input.role };
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, normalizeHash(hash));
}
