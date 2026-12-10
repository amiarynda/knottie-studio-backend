import { Request, Response, NextFunction } from "express";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { z } from "zod";
import pool from "../config/db";

const createOrderSchema = z.object({
  product_id: z.coerce.number().int().positive(),
  selected_color: z.string().trim().min(1).max(50),
  quantity: z.coerce.number().int().positive().max(100),
  custom_notes: z.string().trim().max(1000).optional().nullable()
});

const updateOrderStatusSchema = z.object({
  status: z.enum([
    "Menunggu Verifikasi Pembayaran",
    "Sedang Dirajut",
    "Selesai",
    "Dibatalkan"
  ]),
  admin_note: z.string().trim().max(1000).optional().nullable()
});

const orderIdSchema = z.coerce.number().int().positive();

interface ProductRow extends RowDataPacket {
  id: number;
  product_name: string;
  price: number | string;
  available_colors: string;
  image_url: string;
}

interface OrderRow extends RowDataPacket {
  id: number;
  user_id: number;
  product_id: number;
  status: string;
}

interface OrderDetailRow extends RowDataPacket {
  id: number;
  user_id: number;
  product_id: number;
  product_name: string;
  selected_color: string;
  quantity: number;
  total_price: number | string;
  custom_notes: string | null;
  payment_proof_url: string | null;
  final_proof_url: string | null;
  status: string;
  admin_note: string | null;
  created_at: Date;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string | null;
  image_url: string;
}

const getOrderById = async (id: number) => {
  const [rows] = await pool.execute<OrderDetailRow[]>(
    `SELECT
      o.id,
      o.user_id,
      o.product_id,
      p.product_name,
      p.image_url,
      o.selected_color,
      o.quantity,
      o.total_price,
      o.custom_notes,
      o.payment_proof_url,
      o.final_proof_url,
      o.status,
      o.admin_note,
      o.created_at,
      u.name AS customer_name,
      u.email AS customer_email,
      u.phone_number AS customer_phone
    FROM orders o
    JOIN products p ON o.product_id = p.id
    JOIN users u ON o.user_id = u.id
    WHERE o.id = ?`,
    [id]
  );

  return rows[0];
};

export const getAllOrders = async (req: Request, res: Response) => {
  try {
    const isAdmin = req.user?.role === "admin";

    let sql = `
      SELECT
        o.id,
        o.user_id,
        o.product_id,
        p.product_name,
        p.image_url,
        o.selected_color,
        o.quantity,
        o.total_price,
        o.custom_notes,
        o.payment_proof_url,
        o.final_proof_url,
        o.status,
        o.admin_note,
        o.created_at,
        u.name AS customer_name,
        u.email AS customer_email,
        u.phone_number AS customer_phone
      FROM orders o
      JOIN products p ON o.product_id = p.id
      JOIN users u ON o.user_id = u.id
    `;

    const params: number[] = [];

    if (!isAdmin) {
      sql += " WHERE o.user_id = ?";
      params.push(Number(req.user?.id));
    }

    sql += " ORDER BY o.created_at DESC";

    const [rows] = await pool.execute<OrderDetailRow[]>(sql, params);

    const data = rows.map((order) => {
      const total = Number(order.total_price);

      return {
        ...order,
        total_price: total,
        dp_amount: Number((total * 0.5).toFixed(2))
      };
    });

    return res.status(200).json({
      success: true,
      message: "Daftar pesanan berhasil diambil",
      data
    });
  } catch (error) {
    console.error("Get orders error:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat mengambil pesanan"
    });
  }
};

export const getOrderByIdController = async (
  req: Request,
  res: Response
) => {
  try {
    const parsedId = orderIdSchema.safeParse(req.params.id);

    if (!parsedId.success) {
      return res.status(400).json({
        success: false,
        message: "ID pesanan tidak valid"
      });
    }

    const order = await getOrderById(parsedId.data);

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
        message: "Anda tidak memiliki akses ke pesanan ini"
      });
    }

    const total = Number(order.total_price);

    return res.status(200).json({
      success: true,
      message: "Detail pesanan berhasil diambil",
      data: {
        ...order,
        total_price: total,
        dp_amount: Number((total * 0.5).toFixed(2))
      }
    });
  } catch (error) {
    console.error("Get order detail error:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat mengambil detail pesanan"
    });
  }
};

export const createOrder = async (req: Request, res: Response) => {
  try {
    const parsed = createOrderSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Data pesanan tidak valid",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const userId = Number(req.user?.id);

    const [products] = await pool.execute<ProductRow[]>(
      `SELECT id, product_name, price, available_colors, image_url
       FROM products
       WHERE id = ?`,
      [parsed.data.product_id]
    );

    const product = products[0];

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Produk tidak ditemukan"
      });
    }

    const availableColors = product.available_colors
      .split(",")
      .map((color) => color.trim().toLowerCase());

    if (!availableColors.includes(parsed.data.selected_color.toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: "Warna yang dipilih tidak tersedia"
      });
    }

    const totalPrice = Number(
      (Number(product.price) * parsed.data.quantity).toFixed(2)
    );

    const dpAmount = Number((totalPrice * 0.5).toFixed(2));

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO orders (
        user_id,
        product_id,
        selected_color,
        quantity,
        total_price,
        custom_notes,
        payment_proof_url,
        status
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`,
      [
        userId,
        product.id,
        parsed.data.selected_color.trim(),
        parsed.data.quantity,
        totalPrice,
        parsed.data.custom_notes ?? null,
        "Menunggu Verifikasi Pembayaran"
      ]
    );

    const order = await getOrderById(result.insertId);

    return res.status(201).json({
      success: true,
      message: "Pesanan berhasil dibuat",
      data: {
        ...order,
        total_price: totalPrice,
        dp_amount: dpAmount
      }
    });
  } catch (error) {
    console.error("Create order error:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat membuat pesanan"
    });
  }
};

export const updateOrderStatus = async (
  req: Request,
  res: Response
) => {
  try {
    const parsedId = orderIdSchema.safeParse(req.params.id);
    const parsedBody = updateOrderStatusSchema.safeParse(req.body);

    if (!parsedId.success || !parsedBody.success) {
      return res.status(400).json({
        success: false,
        message: "ID atau data status tidak valid",
        errors: parsedBody.success
          ? undefined
          : parsedBody.error.flatten().fieldErrors
      });
    }

    const existingOrder = await getOrderById(parsedId.data);

    if (!existingOrder) {
      return res.status(404).json({
        success: false,
        message: "Pesanan tidak ditemukan"
      });
    }

    if (existingOrder.status === "Dibatalkan") {
      return res.status(409).json({
        success: false,
        message: "Pesanan yang sudah dibatalkan tidak dapat diubah"
      });
    }

    if (existingOrder.status === "Selesai") {
      return res.status(409).json({
        success: false,
        message: "Pesanan yang sudah selesai tidak dapat diubah"
      });
    }

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE orders
       SET status = ?, admin_note = ?
       WHERE id = ?`,
      [
        parsedBody.data.status,
        parsedBody.data.admin_note ?? null,
        parsedId.data
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Pesanan tidak ditemukan"
      });
    }

    const updatedOrder = await getOrderById(parsedId.data);

    return res.status(200).json({
      success: true,
      message: "Status pesanan berhasil diperbarui",
      data: updatedOrder
    });
  } catch (error) {
    console.error("Update order status error:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat memperbarui status pesanan"
    });
  }
};

export const cancelOrder = async (req: Request, res: Response) => {
  try {
    const parsedId = orderIdSchema.safeParse(req.params.id);

    if (!parsedId.success) {
      return res.status(400).json({
        success: false,
        message: "ID pesanan tidak valid"
      });
    }

    const order = await getOrderById(parsedId.data);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Pesanan tidak ditemukan"
      });
    }

    const isAdmin = req.user?.role === "admin";
    const isOwner = order.user_id === Number(req.user?.id);

    if (!isAdmin && !isOwner) {
      return res.status(403).json({
        success: false,
        message: "Anda tidak memiliki akses untuk membatalkan pesanan ini"
      });
    }

    if (order.status === "Dibatalkan") {
      return res.status(409).json({
        success: false,
        message: "Pesanan sudah dibatalkan"
      });
    }

    if (order.status === "Selesai") {
      return res.status(409).json({
        success: false,
        message: "Pesanan yang sudah selesai tidak dapat dibatalkan"
      });
    }

    if (!isAdmin && order.status !== "Menunggu Verifikasi Pembayaran") {
      return res.status(409).json({
        success: false,
        message: "Customer hanya dapat membatalkan pesanan yang masih menunggu verifikasi pembayaran"
      });
    }

    await pool.execute(
      `UPDATE orders SET status = 'Dibatalkan' WHERE id = ?`,
      [parsedId.data]
    );

    const updatedOrder = await getOrderById(parsedId.data);

    return res.status(200).json({
      success: true,
      message: "Pesanan berhasil dibatalkan",
      data: updatedOrder
    });
  } catch (error) {
    console.error("Cancel order error:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat membatalkan pesanan"
    });
  }
};

export const checkOrderOwner = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const parsedId = orderIdSchema.safeParse(req.params.id);

    if (!parsedId.success) {
      return res.status(400).json({
        success: false,
        message: "ID pesanan tidak valid"
      });
    }

    const [rows] = await pool.execute<OrderRow[]>(
      `SELECT id, user_id, product_id, status
       FROM orders
       WHERE id = ?`,
      [parsedId.data]
    );

    const order = rows[0];

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Pesanan tidak ditemukan"
      });
    }

    if (order.user_id !== Number(req.user?.id)) {
      return res.status(403).json({
        success: false,
        message: "Anda tidak memiliki akses ke pesanan ini"
      });
    }

    if (
      order.status === "Dibatalkan" ||
      order.status === "Selesai"
    ) {
      return res.status(409).json({
        success: false,
        message: "Bukti pembayaran tidak dapat diunggah untuk pesanan ini"
      });
    }

    next();
  } catch (error) {
    console.error("Check order owner error:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat memeriksa pesanan"
    });
  }
};

export const uploadPaymentProof = async (
  req: Request,
  res: Response
) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "File bukti pembayaran wajib diunggah"
      });
    }

    const parsedId = orderIdSchema.safeParse(req.params.id);

    if (!parsedId.success) {
      return res.status(400).json({
        success: false,
        message: "ID pesanan tidak valid"
      });
    }

    await pool.execute(
      `UPDATE orders
       SET payment_proof_url = ?
       WHERE id = ?`,
      [String(req.file.path || "").slice(0, 255), parsedId.data]
    );

    const updatedOrder = await getOrderById(parsedId.data);

    return res.status(200).json({
      success: true,
      message: "Bukti pembayaran berhasil diunggah",
      data: updatedOrder
    });
  } catch (error) {
    console.error("Upload payment proof error:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat mengunggah bukti pembayaran"
    });
  }
};

export const uploadFinalPaymentProof = async (
  req: Request,
  res: Response
) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "File bukti pelunasan wajib diunggah"
      });
    }

    const parsedId = orderIdSchema.safeParse(req.params.id);

    if (!parsedId.success) {
      return res.status(400).json({
        success: false,
        message: "ID pesanan tidak valid"
      });
    }

    const existingOrder = await getOrderById(parsedId.data);

    if (!existingOrder) {
      return res.status(404).json({
        success: false,
        message: "Pesanan tidak ditemukan"
      });
    }

    if (existingOrder.status === "Dibatalkan") {
      return res.status(409).json({
        success: false,
        message: "Bukti pelunasan tidak dapat diunggah untuk pesanan yang dibatalkan"
      });
    }

    await pool.execute(
      `UPDATE orders
       SET final_proof_url = ?
       WHERE id = ?`,
      [String(req.file.path || "").slice(0, 255), parsedId.data]
    );

    const updatedOrder = await getOrderById(parsedId.data);

    return res.status(200).json({
      success: true,
      message: "Bukti pelunasan berhasil diunggah",
      data: updatedOrder
    });
  } catch (error) {
    console.error("Upload final payment proof error:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat mengunggah bukti pelunasan"
    });
  }
};