import authMiddleware from "../middlewares/authoMiddleware.js";
import { getDashboardStats } from "../controllers/dashboardController.js";
import { Router } from "express";
const router=Router();


router.get("/dashboard",authMiddleware);
router.get("/dashboard/stats",authMiddleware,getDashboardStats);

export default router;