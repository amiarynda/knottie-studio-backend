import { Request, Response } from "express";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { z } from "zod";
import pool from "../config/db";

const createProgressSchema = z.object({
  percentage: z.coerce.number().int().min(0).max(100),
  stage: z.string().trim().min(1).max(100).optional().nullable(),
  note: z.string().trim().max(1000).optional().nullable(),
  image_url: z.string().trim().max(255).optional().nullable()
});

const orderIdSchema = z.coerce.number().int().positive();

interface OrderOwnerRow extends RowDataPacket {
  id: number;
  user_id: number;
  status: string;
}

interface ProgressRow extends RowDataPacket {
  id: number;
  order_id: number;
  percentage: number;
  stage: string | null;
  note: string | null;
  image_url: string | null;
  created_at: Date;
}

// GET /api/orders/:id/progress
export const getOrderProgress = async (req: Request, res: Response) => {
  try {
    const parsedId = orderIdSchema.safeParse(req.params.id);

    if (!parsedId.success) {
      return res.status(400).json({
        success: false,
        message: "ID pesanan tidak valid"
      });
    }

    const [orders] = await pool.execute<OrderOwnerRow[]>(
      `SELECT id, user_id, status
       FROM orders
       WHERE id = ?`,
      [parsedId.data]
    );

    const order = orders[0];

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Pesanan tidak ditemukan"
      });
    }

    if (
      req.user?.role !== "admin" &&
      order.user_id !== Number(req.user?.id)
    ) {
      return res.status(403).json({
        success: false,
        message: "Anda tidak memiliki akses ke progres pesanan ini"
      });
    }

    const [rows] = await pool.execute<ProgressRow[]>(
      `SELECT id, order_id, percentage, stage, note, image_url, created_at
       FROM progress
       WHERE order_id = ?
       ORDER BY created_at DESC, id DESC`,
      [parsedId.data]
    );

    return res.status(200).json({
      success: true,
      message: "Daftar progres pesanan berhasil diambil",
      data: rows
    });
  } catch (error) {
    console.error("Get order progress error:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil daftar progres pesanan"
    });
  }
};

// POST /api/orders/:id/progress (upload foto opsional via Multer)
export const addOrderProgress = async (req: Request, res: Response) => {
  try {
    if (req.user?.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Hanya admin yang dapat menambahkan progres pesanan"
      });
    }

    const parsedId = orderIdSchema.safeParse(req.params.id);
    const parsedBody = createProgressSchema.safeParse(req.body);

    if (!parsedId.success || !parsedBody.success) {
      return res.status(400).json({
        success: false,
        message: "ID atau data progres tidak valid",
        errors: parsedBody.success
          ? undefined
          : parsedBody.error.flatten().fieldErrors
      });
    }

    const [orders] = await pool.execute<OrderOwnerRow[]>(
      `SELECT id, user_id, status
       FROM orders
       WHERE id = ?`,
      [parsedId.data]
    );

    const order = orders[0];

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Pesanan tidak ditemukan"
      });
    }

    if (order.status === "Dibatalkan") {
      return res.status(409).json({
        success: false,
        message: "Progres tidak dapat ditambahkan untuk pesanan yang dibatalkan"
      });
    }

    const imageUrl = req.file?.path ?? parsedBody.data.image_url ?? null;

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO progress (
        order_id,
        percentage,
        stage,
        note,
        image_url
      ) VALUES (?, ?, ?, ?, ?)`,
      [
        parsedId.data,
        parsedBody.data.percentage,
        parsedBody.data.stage ?? null,
        parsedBody.data.note ?? null,
        imageUrl
      ]
    );

    const [rows] = await pool.execute<ProgressRow[]>(
      `SELECT id, order_id, percentage, stage, note, image_url, created_at
       FROM progress
       WHERE id = ?`,
      [result.insertId]
    );

    return res.status(201).json({
      success: true,
      message: "Progres pesanan berhasil ditambahkan",
      data: rows[0]
    });
  } catch (error) {
    console.error("Add order progress error:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal menambahkan progres pesanan"
    });
  }
};