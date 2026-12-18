import crypto from "node:crypto";

const secret = () => process.env.OTP_SECRET || process.env.JWT_SECRET;

// 6 digit OTP, generated with a secure random source
export const generateOtp = () =>
  String(crypto.randomInt(0, 1000000)).padStart(6, "0");

// the OTP is never stored as plain text
export const hashOtp = (email, otp) =>
  crypto.createHmac("sha256", secret()).update(`${email}:${otp}`).digest("hex");

export const otpMatches = (email, otp, storedHash) => {
  const a = Buffer.from(hashOtp(email, otp), "hex");
  const b = Buffer.from(String(storedHash), "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};