import rateLimit from "express-rate-limit";

const make = (limit) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests. Please try again after some time" },
  });

export const authLimiter = make(20); // login and register
export const otpLimiter = make(15);  // verify and resend