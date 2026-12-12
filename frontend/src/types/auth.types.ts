/*
    File: frontend/src/types/auth.types.ts
    Target Object(s): Auth session types — role names, authenticated user, login/me/switch responses
    Description: TypeScript types for the authentication domain, mirroring backend/src/types/auth.types.ts: RoleName literals, the user payload embedded in LoginResponse, and the full AuthMeResponse profile returned by GET /api/auth/me.
    Prerequisites: backend auth contract (JWT Bearer, { token, user } envelopes)
*/

export type RoleName = 'customer' | 'vendor' | 'administrator';

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  email: string;
  roles: RoleName[];
  activeRole: RoleName;
  vendorId: number | null;
  vendorName: string | null;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface AuthMeResponse extends AuthUser {
  phone: string | null;
  address: string | null;
  status: string;
}

export interface SwitchContextResponse {
  token: string;
  activeRole: RoleName;
}
