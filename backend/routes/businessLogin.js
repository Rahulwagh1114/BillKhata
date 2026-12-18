import { Router } from "express";
import {
  registerBusiness,
  verifyEmail,
  resendOtp,
  loginToBusiness,
  logoutFromAll,
  refreshToken,
  getLoginDetials,
} from "../controllers/businessLogin.js";
import authMiddleware from "../middlewares/authoMiddleware.js";
import { authLimiter, otpLimiter } from "../middlewares/rateLimit.js";

const router = Router();

router.post("/register", authLimiter, registerBusiness);
router.post("/verify-email", otpLimiter, verifyEmail);
router.post("/resend-otp", otpLimiter, resendOtp);
router.post("/login", authLimiter, loginToBusiness);
router.get("/logout", authMiddleware, logoutFromAll);
router.post("/refresh", refreshToken);
router.get("/loginDetail", authMiddleware, getLoginDetials);

export default router;