import { Router } from "express";
import {
  getAllYarns,
  getYarnById,
  createYarn,
  updateYarn,
  deleteYarn,
} from "../controllers/yarn.controller";
import { authenticateToken, authorizeRole } from "../middleware/auth.middleware";

const router = Router();

router.get("/", getAllYarns);
router.get("/:id", getYarnById);

router.post("/", authenticateToken, authorizeRole("admin"), createYarn);
router.put("/:id", authenticateToken, authorizeRole("admin"), updateYarn);
router.delete("/:id", authenticateToken, authorizeRole("admin"), deleteYarn);

export default router;