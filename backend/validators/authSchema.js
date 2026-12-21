import Joi from "joi";

const email = Joi.string().trim().lowercase().email().required();
const otp = Joi.string().length(6).pattern(/^\d+$/).required();

export const registerSchema = Joi.object({
  username: Joi.string().trim().min(2).max(50).required(),
  businessName: Joi.string().trim().min(2).max(100).required(),
  email,
  mobile: Joi.string().trim().pattern(/^\+?[0-9\s-]{10,15}$/).required()
    .messages({ "string.pattern.base": "Please enter a valid mobile number" }),
  password: Joi.string().min(6).max(64).required(),
});

export const loginSchema = Joi.object({
  email,
  password: Joi.string().required(),
});

export const verifyEmailSchema = Joi.object({ email, otp });

export const resendOtpSchema = Joi.object({ email });

export const forgotPasswordSchema = Joi.object({ email });

export const resetPasswordSchema = Joi.object({
  email,
  otp,
  newPassword: Joi.string().min(6).max(64).required(),
});