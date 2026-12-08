import jwt from "jsonwebtoken";
import type { JwtPayload } from "../types/auth";

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET belum diatur di .env");
  }

  return secret;
}

export function generateToken(payload: JwtPayload): string {
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: "7d",
  });
}

export function verifyToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, getJwtSecret());

  if (
    typeof decoded === "string" ||
    typeof decoded.id !== "number" ||
    typeof decoded.name !== "string" ||
    typeof decoded.email !== "string" ||
    (decoded.role !== "admin" && decoded.role !== "customer")
  ) {
    throw new Error("Invalid token payload");
  }

  return {
    id: decoded.id,
    name: decoded.name,
    email: decoded.email,
    role: decoded.role,
  };
}
