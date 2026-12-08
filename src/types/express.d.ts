import type { AuthUser } from "./auth";

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
// Secara default, Express tidak mengetahui properti req.user. Dengan deklarasi ini, middleware bisa menyimpan informasi user yang sudah berhasil diverifikasi tokennya.