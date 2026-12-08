
import { Router } from "express";
import {
  getAllOrders,
  getOrderByIdController,
  createOrder,
  updateOrderStatus,
  cancelOrder,
  checkOrderOwner,
  uploadPaymentProof
} from "../controllers/order/order.controller";
import { authenticateToken, authorizeRole } from "../middleware/auth.middleware";
import uploadPaymentProofMiddleware from "../middleware/paymentproof.middleware";

const router = Router();

router.get(
  "/",
  authenticateToken,
  getAllOrders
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

export default router;
