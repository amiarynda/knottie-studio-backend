import { Router } from "express";

import {
  register,
  login,
  getMe,
} from "../controllers/auth/auth.controller";

import { authenticateToken } from "../middleware/auth.middleware";

const router = Router();

// Register customer
router.post("/register", register);

// Login admin/customer
router.post("/login", login);

// Cek profil user yang sedang login
router.get("/me", authenticateToken, getMe);

export default router;
