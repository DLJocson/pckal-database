/*
    File: backend/src/types/auth.types.ts
    Target Object(s): Authenticated principal shape (user id, username, roles, active role, vendor_id)
    Description: TypeScript types for the auth domain: JWT payload, AuthPrincipal attached to requests by authentication.middleware.ts, role literals matching Roles.role_name, and login/switch-context request-response DTOs.
    Prerequisites: database/01_schema Roles/User_Roles/Vendors; backend/src/services/auth.service.ts
*/

export type RoleName = 'customer' | 'vendor' | 'administrator';

export interface JwtPayload {
  sub: number; // Users.user_id
  username: string;
  roles: RoleName[];
  activeRole: RoleName;
  vendorId: number | null;
}

export interface AuthPrincipal extends JwtPayload {
  // Populated by authentication.middleware.ts on every authenticated request.
}

export interface LoginRequest {
  identifier: string; // username or email
  password: string;
}

export interface LoginResponse {
  token: string;
  user: {
    id: number;
    username: string;
    fullName: string;
    email: string;
    roles: RoleName[];
    activeRole: RoleName;
    vendorId: number | null;
    vendorName: string | null;
  };
}

export interface SwitchContextRequest {
  role: RoleName;
}

export interface AuthMeResponse {
  id: number;
  username: string;
  fullName: string;
  email: string;
  phone: string | null;
  address: string | null;
  status: string;
  roles: RoleName[];
  activeRole: RoleName;
  vendorId: number | null;
  vendorName: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthPrincipal;
    }
  }
}

export {};
