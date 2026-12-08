import { Request, Response } from "express";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { z } from "zod";
import pool from "../../config/db";

const productSchema = z.object({
  product_name: z.string().trim().min(2).max(150),
  category: z.string().trim().min(2).max(50),
  price: z.coerce.number().positive(),
  estimated_days: z.coerce.number().int().positive(),
  available_colors: z.string().trim().min(1).max(255),
  description: z.string().nullable().optional()
});

const updateProductSchema = productSchema.partial();

const productIdSchema = z.object({
  id: z.coerce.number().int().positive()
});

export const getAllProducts = async (req: Request, res: Response) => {
  try {
    const [products] = await pool.execute<RowDataPacket[]>(
      "SELECT * FROM products ORDER BY created_at DESC");

    return res.status(200).json({
      success: true,
      message: "Products retrieved successfully",
      data: products
    });
  } catch (error) {
    console.error("Get all products error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};

export const getProductById = async (req: Request, res: Response) => {
  try {
    const idValidation = productIdSchema.safeParse(req.params);

    if (!idValidation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID"
      });
    }

    const { id } = idValidation.data;

    const [products] = await pool.execute<RowDataPacket[]>(
      "SELECT * FROM products WHERE id = ?",
      [id]
    );

    if (products.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Product retrieved successfully",
      data: products[0]
    });
  } catch (error) {
    console.error("Get product by ID error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};


export const createProduct = async (req: Request, res: Response) => {
  try {
    const validation = productSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.flatten().fieldErrors
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Product image is required"
      });
    }

    const {
      product_name,
      category,
      price,
      estimated_days,
      available_colors,
      description
    } = validation.data;

    const image_url = req.file.path;

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO products
      (product_name, category, price, estimated_days, available_colors, description, image_url)
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        product_name,
        category,
        price,
        estimated_days,
        available_colors,
        description ?? null,
        image_url
      ]
    );

    const [products] = await pool.execute<RowDataPacket[]>(
      "SELECT * FROM products WHERE id = ?",
      [result.insertId]
    );

    return res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: products[0]
    });
  } catch (error) {
    console.error("Create product error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};


export const updateProduct = async (req: Request, res: Response) => {
  try {
    const idValidation = productIdSchema.safeParse(req.params);

    if (!idValidation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID"
      });
    }

    const validation = updateProductSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.flatten().fieldErrors
      });
    }

    const { id } = idValidation.data;
    const updates = validation.data;

    const [existingProducts] = await pool.execute<RowDataPacket[]>(
      "SELECT id FROM products WHERE id = ?",
      [id]
    );

    if (existingProducts.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found"
      });
    }
    
    const entries = Object.entries(updates).filter(([, value]) => value !== undefined);

    if (req.file) {
      entries.push(["image_url", req.file.path]);
    }
    
    if (entries.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No fields provided to update"
      });
    }

    const setClause = entries.map(([field]) => `${field} = ?`).join(", ");
    const values = entries.map(([, value]) => value);

    await pool.execute<ResultSetHeader>(
      `UPDATE products SET ${setClause} WHERE id = ?`,
      [...values, id]
    );

    const [updatedProducts] = await pool.execute<RowDataPacket[]>(
      "SELECT * FROM products WHERE id = ?",
      [id]
    );

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: updatedProducts[0]
    });
  } catch (error) {
    console.error("Update product error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};


export const deleteProduct = async (req: Request, res: Response) => {
  try {
    const idValidation = productIdSchema.safeParse(req.params);

    if (!idValidation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID"
      });
    }

    const { id } = idValidation.data;

    const [existingProducts] = await pool.execute<RowDataPacket[]>(
      "SELECT id FROM products WHERE id = ?",
      [id]
    );

    if (existingProducts.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found"
      });
    }

    const [orderCounts] = await pool.execute<RowDataPacket[]>(
      "SELECT COUNT(*) AS total FROM orders WHERE product_id = ?",
      [id]
    );

    if (Number(orderCounts[0].total) > 0) {
      return res.status(409).json({
        success: false,
        message: "Product cannot be deleted because it has existing orders"
      });
    }

    await pool.execute<ResultSetHeader>(
      "DELETE FROM products WHERE id = ?",
      [id]
    );

    return res.status(200).json({
      success: true,
      message: "Product deleted successfully"
    });
  } catch (error) {
    console.error("Delete product error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};
