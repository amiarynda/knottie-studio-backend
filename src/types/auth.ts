// UserRole membatasi role hanya menjadi admin atau customer.

// AuthUser merupakan informasi pengguna yang boleh digunakan oleh backend.

// JwtPayload adalah data yang akan disimpan di dalam token JWT.
export type UserRole = "admin" | "customer";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone_number?: string | null; 
  role: UserRole;
}

export interface JwtPayload {
  id: number;
  name: string;
  email: string;
  phone_number?: string | null;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}