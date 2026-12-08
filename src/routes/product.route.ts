
import { Router } from "express";
import {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
} from "../controllers/product/product.controller";
import {
  authenticateToken,
  authorizeRole
} from "../middleware/auth.middleware";
import upload from "../middleware/upload.middleware";

const router = Router();

router.get("/", getAllProducts);
router.get("/:id", getProductById);

router.post(
  "/",
  authenticateToken,
  authorizeRole("admin"),
  upload.single("image"),
  createProduct
);

router.put(
  "/:id",
  authenticateToken,
  authorizeRole("admin"),
  upload.single("image"),
  updateProduct
);

router.delete(
  "/:id",
  authenticateToken,
  authorizeRole("admin"),
  deleteProduct
);

export default router;
