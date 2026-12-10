// import { Router } from "express";
// import { addOrderProgress, getOrderProgress } from "../controllers/progress.controller";
// import { authenticateToken, authorizeRole } from "../middleware/auth.middleware";
// import upload from "../middleware/upload.middleware";

// const router = Router({ mergeParams: true });

// router.get("/", authenticateToken, getOrderProgress);
// router.post(
//   "/",
//   authenticateToken,
//   authorizeRole("admin"),
//   upload.single("image"),
//   addOrderProgress
// );

// export default router;