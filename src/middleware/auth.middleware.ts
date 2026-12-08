import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../utils/jwt";
import type { UserRole } from "../types/auth";

export function authenticateToken(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      success: false,
      message: "Token tidak ditemukan. Silakan login terlebih dahulu.",
    });
    return;
  }

  const token = authHeader.split(" ")[1];

  if (!token) {
    res.status(401).json({
      success: false,
      message: "Format token tidak valid.",
    });
    return;
  }

  try {
    req.user = verifyToken(token);
    next();
  } catch {
    res.status(401).json({
      success: false,
      message: "Token tidak valid atau sudah kedaluwarsa.",
    });
  }
}

export function authorizeRole(...allowedRoles: UserRole[]) {
  return (
    req: Request,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Autentikasi diperlukan.",
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: "Kamu tidak memiliki izin untuk mengakses fitur ini.",
      });
      return;
    }

    next();
  };
}


// Ada dua middleware:

// authenticateToken

// Memeriksa apakah user sudah login dan membawa token yang valid.

// authorizeRole

// Memeriksa apakah role user memiliki izin mengakses endpoint tertentu.