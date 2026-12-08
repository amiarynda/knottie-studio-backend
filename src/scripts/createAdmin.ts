import "dotenv/config";
import bcrypt from "bcryptjs";
import { RowDataPacket, ResultSetHeader } from "mysql2";

import pool from "../config/db";

async function createAdmin() {
  try {
    const name = process.env.ADMIN_NAME;
    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;

    if (!name || !email || !password) {
      throw new Error(
        "ADMIN_NAME, ADMIN_EMAIL, dan ADMIN_PASSWORD wajib diisi."
      );
    }

    if (password.length < 8) {
      throw new Error("Password admin minimal 8 karakter.");
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE email = ?",
      [email]
    );

    if (rows.length > 0) {
      console.log("Akun dengan email tersebut sudah tersedia.");
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await pool.execute<ResultSetHeader>(
      `INSERT INTO users (name, email, password, role)
       VALUES (?, ?, ?, 'admin')`,
      [name, email, hashedPassword]
    );

    console.log("Admin berhasil dibuat!");
    console.log("Email:", email);
    console.log("Password: tidak ditampilkan");
  } catch (error) {
    console.error("Gagal membuat admin:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

createAdmin();
