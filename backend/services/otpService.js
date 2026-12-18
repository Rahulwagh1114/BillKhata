import Otp from "../models/otpModel.js";
import { generateOtp, hashOtp, otpMatches } from "../utils/otp.js";
import { sendOtpEmail } from "./email.js";

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_SENDS = 5;
const MAX_ATTEMPTS = 5;

export class OtpError extends Error {
  constructor(message, status = 400, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const sendOtpToEmail = async ({ email, name }) => {
  const existing = await Otp.findOne({ email });

  if (existing) {
    const waitMs =
      RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt.getTime());
    if (waitMs > 0) {
      throw new OtpError(
        `Please wait ${Math.ceil(waitMs / 1000)} seconds before requesting a new OTP`,
        429
      );
    }
    if (existing.sendCount >= MAX_SENDS) {
      throw new OtpError("Too many OTP requests. Please try again after some time", 429);
    }
  }

  const otp = generateOtp();

  await Otp.findOneAndUpdate(
    { email },
    {
      $set: {
        otpHash: hashOtp(email, otp),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
        attempts: 0,
        lastSentAt: new Date(),
      },
      $inc: { sendCount: 1 },
    },
    { upsert: true, returnDocument: "after" }
  );

  try {
    await sendOtpEmail({ to: email, name, otp });
  } catch (err) {
    console.log("OTP email failed:", err.message);
    await Otp.deleteOne({ email });
    throw new OtpError("Could not send the OTP email. Please try again", 502);
  }
};

export const verifyOtp = async ({ email, otp }) => {
  if (!/^\d{6}$/.test(String(otp || ""))) {
    throw new OtpError("Please enter the 6 digit OTP", 400);
  }

  // atomic increment, so parallel requests cannot bypass the attempts limit
  const record = await Otp.findOneAndUpdate(
    { email, expiresAt: { $gt: new Date() } },
    { $inc: { attempts: 1 } },
    { returnDocument: "after" }
  );

  if (!record) {
    throw new OtpError("OTP has expired. Please request a new one", 400, "OTP_EXPIRED");
  }

  if (record.attempts > MAX_ATTEMPTS) {
    throw new OtpError("Too many wrong attempts. Please request a new OTP", 429, "OTP_LOCKED");
  }

  if (!otpMatches(email, String(otp), record.otpHash)) {
    const left = MAX_ATTEMPTS - record.attempts;
    throw new OtpError(
      left > 0
        ? `Incorrect OTP. ${left} attempt(s) left`
        : "Too many wrong attempts. Please request a new OTP",
      400,
      "OTP_INVALID"
    );
  }

  await Otp.deleteOne({ _id: record._id });
};