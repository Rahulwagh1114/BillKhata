import { Router } from "express";
import { validate } from "../middlewares/validate.js";
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "../validators/authSchema.js";
import {
  registerBusiness,
  verifyEmail,
  resendOtp,
  loginToBusiness,
  logoutFromAll,
  refreshToken,
  getLoginDetials,
  forgotPassword,
  resetPassword,
} from "../controllers/businessLogin.js";
import authMiddleware from "../middlewares/authoMiddleware.js";
import { authLimiter, otpLimiter } from "../middlewares/rateLimit.js";

const router = Router();

router.post("/register", authLimiter, validate(registerSchema), registerBusiness);
router.post("/verify-email", otpLimiter, validate(verifyEmailSchema), verifyEmail);
router.post("/resend-otp", otpLimiter, validate(resendOtpSchema), resendOtp);
router.post("/forgot-password", otpLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post("/reset-password", otpLimiter, validate(resetPasswordSchema), resetPassword);
router.post("/login", authLimiter, validate(loginSchema), loginToBusiness);
router.get("/logout", authMiddleware, logoutFromAll);
router.post("/refresh", refreshToken);
router.get("/loginDetail", authMiddleware, getLoginDetials);

export default router;