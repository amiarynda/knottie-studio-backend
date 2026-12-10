import { Router } from "express";
import {
  getAllOrders,
  getOrderByIdController,
  createOrder,
  updateOrderStatus,
  cancelOrder,
  checkOrderOwner,
  uploadPaymentProof,
  uploadFinalPaymentProof
} from "../controllers/order.controller";
import { authenticateToken, authorizeRole } from "../middleware/auth.middleware";
import uploadPaymentProofMiddleware from "../middleware/paymentproof.middleware";
import upload from "../middleware/upload.middleware";
import { addOrderProgress, getOrderProgress } from "../controllers/progress.controller";

const router = Router();

router.get(
  "/",
  authenticateToken,
  getAllOrders
);

router.get("/:id/progress", authenticateToken, getOrderProgress);
router.post(
  "/:id/progress",
  authenticateToken,
  authorizeRole("admin"),
  upload.single("image"),
  addOrderProgress
);

router.get(
  "/:id",
  authenticateToken,
  getOrderByIdController
);

router.post(
  "/",
  authenticateToken,
  authorizeRole("customer"),
  createOrder
);

router.put(
  "/:id/status",
  authenticateToken,
  authorizeRole("admin"),
  updateOrderStatus
);

router.delete(
  "/:id",
  authenticateToken,
  cancelOrder
);

router.put(
  "/:id/payment-proof",
  authenticateToken,
  authorizeRole("customer"),
  checkOrderOwner,
  uploadPaymentProofMiddleware.single("payment_proof"),
  uploadPaymentProof
);

router.put(
  "/:id/final-payment-proof",
  authenticateToken,
  authorizeRole("customer"),
  checkOrderOwner,
  uploadPaymentProofMiddleware.single("final_proof"),
  uploadFinalPaymentProof
);

export default router;