import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { RowDataPacket, ResultSetHeader } from "mysql2";

import pool from "../../config/db";
import { generateToken } from "../../utils/jwt";
import type { AuthUser } from "../../types/auth";

// Validasi data register
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(100),
  phone_number: z
    .string()
    .trim()
    .min(8, "Nomor telepon minimal 8 digit")
    .max(20)
    .optional()
    .nullable(),
  password: z.string().min(8).max(72),
});

// Validasi data login
const loginSchema = z.object({
  email: z.string().trim().email().max(100),
  password: z.string().min(1),
});

// REGISTER CUSTOMER
export async function register(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const validation = registerSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Data registrasi tidak valid.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const { name, email, phone_number, password } = validation.data;

    // Periksa apakah email sudah digunakan
    const [existingUsers] = await pool.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE email = ?",
      [email]
    );

    if (existingUsers.length > 0) {
      res.status(409).json({
        success: false,
        message: "Email sudah terdaftar.",
      });
      return;
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);
    const normalizedPhone = phone_number || null;

    // Role selalu customer
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO users (name, email, phone_number, password, role)
       VALUES (?, ?, ?, ?, 'customer')`,
      [name, email, normalizedPhone, hashedPassword]
    );

    const user: AuthUser = {
      id: result.insertId,
      name,
      email,
      phone_number: normalizedPhone,
      role: "customer",
    };

    const token = generateToken(user);

    res.status(201).json({
      success: true,
      message: "Registrasi berhasil!",
      data: {
        user,
        token,
      },
    });
  } catch (error) {
    console.error("Register error:", error);

    res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server.",
    });
  }
}

// LOGIN ADMIN / CUSTOMER
export async function login(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const validation = loginSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Email atau password tidak valid.",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const { email, password } = validation.data;

    // Cari user berdasarkan email (ikut ambil phone_number)
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT id, name, email, phone_number, password, role
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [email]
    );

    if (rows.length === 0) {
      res.status(401).json({
        success: false,
        message: "Email atau password salah.",
      });
      return;
    }

    const foundUser = rows[0];

    // Periksa password
    const passwordMatch = await bcrypt.compare(
      password,
      foundUser.password
    );

    if (!passwordMatch) {
      res.status(401).json({
        success: false,
        message: "Email atau password salah.",
      });
      return;
    }

    const user: AuthUser = {
      id: Number(foundUser.id),
      name: foundUser.name,
      email: foundUser.email,
      phone_number: foundUser.phone_number ?? null,
      role: foundUser.role,
    };

    // Buat token
    const token = generateToken(user);

    res.status(200).json({
      success: true,
      message: "Login berhasil!",
      data: {
        user,
        token,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server.",
    });
  }
}

// CEK USER YANG SEDANG LOGIN
export async function getMe(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({
      success: false,
      message: "User belum terautentikasi.",
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Data user berhasil ditemukan.",
    data: {
      user: req.user,
    },
  });
}
