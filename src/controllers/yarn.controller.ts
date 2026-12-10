import { Request, Response } from "express";
import { z } from "zod";
import pool from "../config/db";

const createYarnSchema = z.object({
  color_name: z.string().trim().min(1, "Nama warna wajib diisi").max(100),
  stock_quantity: z.coerce.number().int().min(0).default(0),
  min_stock_threshold: z.coerce.number().int().min(0).default(5),
  is_available: z.boolean().optional().default(true),
});

const updateYarnSchema = createYarnSchema.partial();

export const getAllYarns = async (_req: Request, res: Response) => {
  try {
    const [rows] = await pool.execute(
      "SELECT id, color_name, stock_quantity, min_stock_threshold, is_available FROM yarns ORDER BY id DESC"
    );
    return res.status(200).json({ data: rows });
  } catch (error) {
    console.error("getAllYarns error:", error);
    return res.status(500).json({ message: "Gagal mengambil data benang" });
  }
};

export const getYarnById = async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "ID benang tidak valid" });
  }

  try {
    const [rows] = await pool.execute<any[]>(
      "SELECT id, color_name, stock_quantity, min_stock_threshold, is_available FROM yarns WHERE id = ?",
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Data benang tidak ditemukan" });
    }

    return res.status(200).json({ data: rows[0] });
  } catch (error) {
    console.error("getYarnById error:", error);
    return res.status(500).json({ message: "Gagal mengambil detail benang" });
  }
};

export const createYarn = async (req: Request, res: Response) => {
  const parsed = createYarnSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Input tidak valid",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const { color_name, stock_quantity, min_stock_threshold, is_available } = parsed.data;

  try {
    const [result] = await pool.execute<any>(
      `INSERT INTO yarns (color_name, stock_quantity, min_stock_threshold, is_available)
       VALUES (?, ?, ?, ?)`,
      [color_name, stock_quantity, min_stock_threshold, is_available ? 1 : 0]
    );

    return res.status(201).json({
      message: "Warna benang berhasil ditambahkan",
      data: {
        id: result.insertId,
        color_name,
        stock_quantity,
        min_stock_threshold,
        is_available,
      },
    });
  } catch (error) {
    console.error("createYarn error:", error);
    return res.status(500).json({ message: "Gagal menambah data benang" });
  }
};

export const updateYarn = async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "ID benang tidak valid" });
  }

  const parsed = updateYarnSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Input tidak valid",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  try {
    const [existingRows] = await pool.execute<any[]>(
      "SELECT id, color_name, stock_quantity, min_stock_threshold, is_available FROM yarns WHERE id = ?",
      [id]
    );

    if (existingRows.length === 0) {
      return res.status(404).json({ message: "Data benang tidak ditemukan" });
    }

    const current = existingRows[0];
    const nextColorName = parsed.data.color_name ?? current.color_name;
    const nextStock = parsed.data.stock_quantity ?? current.stock_quantity;
    const nextThreshold = parsed.data.min_stock_threshold ?? current.min_stock_threshold;
    const nextAvailable =
      parsed.data.is_available !== undefined
        ? parsed.data.is_available
          ? 1
          : 0
        : current.is_available;

    await pool.execute(
      `UPDATE yarns
       SET color_name = ?, stock_quantity = ?, min_stock_threshold = ?, is_available = ?
       WHERE id = ?`,
      [nextColorName, nextStock, nextThreshold, nextAvailable, id]
    );

    return res.status(200).json({
      message: "Data benang berhasil diperbarui",
      data: {
        id,
        color_name: nextColorName,
        stock_quantity: nextStock,
        min_stock_threshold: nextThreshold,
        is_available: Boolean(nextAvailable),
      },
    });
  } catch (error) {
    console.error("updateYarn error:", error);
    return res.status(500).json({ message: "Gagal memperbarui data benang" });
  }
};

export const deleteYarn = async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "ID benang tidak valid" });
  }

  try {
    const [result] = await pool.execute<any>(
      "DELETE FROM yarns WHERE id = ?",
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Data benang tidak ditemukan" });
    }

    return res.status(200).json({ message: "Data benang berhasil dihapus" });
  } catch (error) {
    console.error("deleteYarn error:", error);
    return res.status(500).json({ message: "Gagal menghapus data benang" });
  }
};