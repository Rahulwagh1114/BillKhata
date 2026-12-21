import BusinessLogin from "../models/businessLogin.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import sessionModel from "../models/session.js";
import { OtpError, sendOtpToEmail, verifyOtp } from "../services/otpService.js"; // apna path adjust karo

const normalizeEmail = (value) => String(value || "").toLowerCase().trim();

const publicUser = (user) => ({
  id: user._id,
  username: user.username,
  businessName: user.businessName,
  mobile: user.mobile,
  email: user.email,
});

const handleError = (res, error) => {
  if (error instanceof OtpError) {
    return res.status(error.status).json({ error: error.message, code: error.code });
  }
  if (error.code === 11000) {
    return res.status(400).json({ error: "Email is already registered" });
  }
  if (error.name === "ValidationError") {
    const message = Object.values(error.errors).map((e) => e.message).join(", ");
    return res.status(400).json({ error: message });
  }
  console.log(error);
  return res.status(500).json({ error: "Internal server error" });
};

// creates the session, sets the refresh cookie and returns the access token
const issueSession = async (req, res, user) => {
  const accessToken = jwt.sign(
    { businessLoginId: user._id },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
  );

  const refreshToken = jwt.sign(
    { businessLoginId: user._id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: "12h" }
  );

  const refreshTokenHash = crypto
    .createHash("sha256")
    .update(refreshToken)
    .digest("hex");

  await sessionModel.create({
    businessLogin: user._id,
    refreshTokenHash,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
  });

  const isProd = process.env.NODE_ENV === "production";
  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 12 * 60 * 60 * 1000,
  });

  return accessToken;
};

// ---------- REGISTER: creates an unverified user and sends an OTP ----------
export const registerBusiness = async (req, res) => {
  try {
    const { username, businessName, mobile, password } = req.body;
    const email = normalizeEmail(req.body.email);

    if (!username || !businessName || !email || !mobile || !password) {
      return res.status(400).json({ error: "All fields are required" });
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ error: "Please enter a valid email" });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    const existing = await BusinessLogin.findOne({ email });

    if (existing?.isVerified) {
      return res.status(400).json({ error: "Email is already registered" });
    }

    const hashPassword = await bcrypt.hash(password, 10);

    if (existing) {
      // an unverified record already exists: update it and send a fresh OTP
      await BusinessLogin.updateOne(
        { _id: existing._id },
        { $set: { username, businessName, mobile, password: hashPassword } }
      );
    } else {
      await BusinessLogin.create({
        username,
        businessName,
        email,
        mobile,
        password: hashPassword,
        isVerified: false,
      });
    }

    await sendOtpToEmail({ email, name: username });

    return res.status(201).json({
      message: "OTP sent to your email",
      email,
      requiresVerification: true,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- VERIFY EMAIL: checks the OTP, then logs the user in ----------
export const verifyEmail = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const { otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ error: "Email and OTP are required" });
    }

    const user = await BusinessLogin.findOne({ email });
    if (!user) {
      return res.status(400).json({ error: "Invalid request" });
    }
    if (user.isVerified) {
      return res.status(400).json({
        error: "Email is already verified. Please login",
        code: "ALREADY_VERIFIED",
      });
    }

    await verifyOtp({ email, otp });

    await BusinessLogin.updateOne({ _id: user._id }, { $set: { isVerified: true } });

    const accessToken = await issueSession(req, res, user);

    return res.status(200).json({
      message: "Email verified successfully",
      accessToken,
      user: publicUser(user),
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- RESEND OTP ----------
export const resendOtp = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    const user = await BusinessLogin.findOne({ email });

    // same response whether or not the email exists
    if (user && !user.isVerified) {
      await sendOtpToEmail({ email, name: user.username });
    }

    return res.status(200).json({
      message: "If this email is waiting for verification, a new OTP has been sent",
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- LOGIN ----------
export const loginToBusiness = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const { password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await BusinessLogin.findOne({ email }).select("+password");
    const passwordOk = user && (await bcrypt.compare(password, user.password));

    if (!passwordOk) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    // correct password but the email is not verified yet: send a new OTP
    if (!user.isVerified) {
      try {
        await sendOtpToEmail({ email, name: user.username });
      } catch (err) {
        console.log("Could not send OTP on login:", err.message);
      }
      return res.status(403).json({
        error: "Please verify your email. We have sent you an OTP",
        code: "EMAIL_NOT_VERIFIED",
        email,
      });
    }

    const accessToken = await issueSession(req, res, user);

    return res.status(200).json({
      message: "Login successful",
      accessToken,
      user: publicUser(user),
    });
  } catch (error) {
    return handleError(res, error);
  }
};




// ---------- FORGOT PASSWORD: sends a reset OTP ----------
export const forgotPassword = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ error: "Please enter a valid email" });
    }

    const user = await BusinessLogin.findOne({ email });

    // same response whether or not the account exists
    if (user?.isVerified) {
      await sendOtpToEmail({ email, name: user.username, purpose: "reset" });
    }

    return res.status(200).json({
      message: "If an account exists for this email, an OTP has been sent",
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------- RESET PASSWORD: checks the OTP and sets the new password ----------
export const resetPassword = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const { otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({ error: "Email, OTP and new password are required" });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    const user = await BusinessLogin.findOne({ email });
    if (!user || !user.isVerified) {
      return res.status(400).json({ error: "Invalid or expired OTP" });
    }

    await verifyOtp({ email, otp, purpose: "reset" });

    const hashPassword = await bcrypt.hash(newPassword, 10);
    await BusinessLogin.updateOne({ _id: user._id }, { $set: { password: hashPassword } });

    // log the user out of every device
    await sessionModel.deleteMany({ businessLogin: user._id });

    return res.status(200).json({
      message: "Password updated. Please login with your new password",
    });
  } catch (error) {
    return handleError(res, error);
  }
};

//==========================
//Get login details
//==========================

export const getLoginDetials=async(req,res)=>{
    try{
       const loginData= await BusinessLogin.findById(req.businessLoginId).select(
      "username businessName email mobile"
    );


    if(!loginData){
        return res.status(404).json({error:"user not found"})
    }
     return res.json({
      loginData: {
        id: loginData._id,
        username: loginData.username,
        businessName: loginData.businessName,
        email: loginData.email,
        mobile: loginData.mobile,
      },})

    }catch(err){
      return res.status(500).json({error:"internal server error"});
    }
}

// =========================
// REFRESH TOKEN
// =========================

export const refreshToken=async(req,res)=>{
 try{
       const refreshToken = req.cookies.refreshToken;

        if (!refreshToken) {
            return res.status(401).json({
                error: "Refresh token is not found"
            });
        }

         // Verify old refresh token
        const decoded = jwt.verify(
            refreshToken,
            process.env.JWT_SECRET
        );

        // Hash old refresh token
        const refreshTokenHash = crypto
            .createHash("sha256")
            .update(refreshToken)
            .digest("hex");

        // Find active session
        const session = await sessionModel.findOne({
            refreshTokenHash,
            revoked: false
        });

        if (!session) {
            return res.status(401).json({
                error: "Invalid refresh token"
            });
        }

         // Revoke old session
        session.revoked = true;
        await session.save();

        // Create new refresh token
       const newRefreshToken = jwt.sign({ businessLoginId: decoded.businessLoginId }, process.env.JWT_SECRET, { expiresIn: "12h" });

        // Hash new refresh token
        const newRefreshTokenHash = crypto
            .createHash("sha256")
            .update(newRefreshToken)
            .digest("hex");

        // Create new session
        await sessionModel.create({
    businessLogin: decoded.businessLoginId,   // "user" nahi
    refreshTokenHash: newRefreshTokenHash,
    ip: req.ip,
    userAgent: req.headers["user-agent"]
});
        // New access token
       const accessToken = jwt.sign({ businessLoginId: decoded.businessLoginId }, process.env.JWT_SECRET, { expiresIn: "15m" });

        // New refresh cookie
        res.cookie("refreshToken", newRefreshToken, {
            httpOnly: true,
            secure: false,
            sameSite: "lax",
            maxAge: 12 * 60 * 60 * 1000
        });

        return res.status(200).json({
            message: "Access token refreshed successfully",
            accessToken
        });

 
    } catch (error) {
        console.error("Refresh token error:", error);

        return res.status(401).json({
            error: "Invalid or expired refresh token"
        });
    }
};


// =========================
// LOGOUT FROM ALL DEVICES
// =========================

export const logoutFromAll=async(req,res)=>{
    
    try{

         // Revoke all active sessions
         await sessionModel.updateMany({
            businessLogin:req.businessLoginId,
            revoked:false
         },
         {
            $set:{
                revoked:true
            }
         }
        );
         // Clear current device cookie
         res.clearCookie("refreshToken",{
            httpOnly:true,
            secure:false,
            sameSite:"lax"
         })

         return res.status(200).json({
             message: "Logged out from device successfully"

         })

    }catch(error){
        console.log(error)
        return res.status(500).json({
            error:"Internal server error"
        })
    }
}