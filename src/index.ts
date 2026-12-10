import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import productRoutes from "./routes/product.route";
import orderRoutes from "./routes/order.route";
import pool from "./config/db";
import authRoutes from "./routes/auth.route";
import multer from "multer";
import cors from "cors";
import yarnRoute from "./routes/yarn.route";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Aktifkan CORS untuk development Flutter Web
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "*", // Bisa diisi "http://localhost:5173" atau "*" saat development
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Middleware untuk membaca JSON
app.use(express.json());

// Halaman utama
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Knottie API is running!",
  });
});

// Tes koneksi database
app.get("/api/test-db", async (req, res) => {
  try {
    const [rows] = await pool.execute(
      "SELECT DATABASE() AS database_name"
    );

    res.json({
      success: true,
      message: "Database connected successfully!",
      data: rows,
    });
  } catch (error) {
    console.error("Database test error:", error);

    res.status(500).json({
      success: false,
      message: "Database connection failed.",
    });
  }
});

// Routes autentikasi
app.use("/api/auth", authRoutes);

// Routes produk
app.use("/api/products", productRoutes);

app.use("/api/yarns", yarnRoute);

app.use("/api/orders", orderRoutes);

// Error handler khusus Multer & error aplikasi (wajib 4 parameter: err, req, res, next)
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        success: false,
        message: "Ukuran file maksimal 5 MB.",
      });
    }

    return res.status(400).json({
      success: false,
      message: `Upload error: ${err.message}`,
    });
  }

  if (err instanceof Error) {
    if (err.message === "Only JPG, PNG, and WEBP images are allowed") {
      return res.status(400).json({
        success: false,
        message: "Format gambar harus JPG, JPEG, PNG, atau WEBP.",
      });
    }

    console.error("Unhandled error:", err);
    return res.status(500).json({
      success: false,
      message: err.message || "Internal server error",
    });
  }

  next(err);
});

// Menangani endpoint yang tidak ditemukan
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Endpoint tidak ditemukan.",
  });
});

// Menjalankan server
async function startServer() {
  try {
    const connection = await pool.getConnection();
    console.log("MySQL connected successfully!");
    connection.release();

    app.listen(PORT, "0.0.0.0", () => {
  console.log(`Knottie API running on http://0.0.0.0:${PORT}`);
});
  } catch (error) {
    console.error("Failed to connect to MySQL:", error);
    process.exit(1);
  }
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;