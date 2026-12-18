import { useState, useEffect, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { MyContext } from "../../MyContext";
import "./Autho.css";

const API = import.meta.env.VITE_API_URL;
const RESEND_SECONDS = 60;

const postJson = async (path, body) => {
  const response = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, data };
};

function Autho({ onClose }) {
  const navigate = useNavigate();
  const { setIsLogin } = useContext(MyContext) || {};

  const [inputData, setInputData] = useState({
    username: "",
    businessName: "",
    email: "",
    mobile: "",
    password: "",
  });
  const [isAlredyAcc, setIsAlredyAcc] = useState(true);

  const [step, setStep] = useState("form"); // "form" or "otp"
  const [otp, setOtp] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  // close on Escape
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  // resend countdown
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleInput = (e) => {
    const { name, value } = e.target;
    setInputData((prev) => ({ ...prev, [name]: value }));
  };

  const finishLogin = (data) => {
    localStorage.setItem("accessToken", data.accessToken);
    localStorage.setItem("user", JSON.stringify(data.user));
    if (setIsLogin) setIsLogin(true);
    onClose();
    navigate("/dashboard");
  };

  const goToOtpStep = (email, message) => {
    setPendingEmail(email);
    setOtp("");
    setCooldown(RESEND_SECONDS);
    setInfo(message);
    setError("");
    setStep("otp");
  };

  // login or register
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    setError("");
    setInfo("");
    setLoading(true);

    const { username, businessName, email, mobile, password } = inputData;

    try {
      if (isAlredyAcc) {
        const { ok, data } = await postJson("/login", { email, password });

        if (ok) return finishLogin(data);

        if (data.code === "EMAIL_NOT_VERIFIED") {
          return goToOtpStep(
            email.trim().toLowerCase(),
            "Your email is not verified yet. We have sent a new OTP to your email."
          );
        }
        setError(data.error || "Something went wrong");
      } else {
        const { ok, data } = await postJson("/register", {
          username,
          businessName,
          email,
          mobile,
          password,
        });

        if (ok) return goToOtpStep(data.email, "We have sent a 6 digit OTP to your email.");
        setError(data.error || "Something went wrong");
      }
    } catch (err) {
      console.error(err);
      setError("Could not connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  // verify the OTP
  const handleVerify = async (e) => {
    e.preventDefault();
    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const { ok, data } = await postJson("/verify-email", {
        email: pendingEmail,
        otp,
      });

      if (ok) return finishLogin(data);

      if (data.code === "ALREADY_VERIFIED") {
        backToForm();
        setIsAlredyAcc(true);
        setInfo("Your email is already verified. Please login.");
        return;
      }
      setError(data.error || "Something went wrong");
    } catch (err) {
      console.error(err);
      setError("Could not connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || loading) return;

    setError("");
    setLoading(true);

    try {
      const { ok, data } = await postJson("/resend-otp", { email: pendingEmail });

      if (ok) {
        setCooldown(RESEND_SECONDS);
        setInfo("A new OTP has been sent to your email.");
      } else {
        setError(data.error || "Could not resend the OTP");
      }
    } catch (err) {
      console.error(err);
      setError("Could not connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  const backToForm = () => {
    setStep("form");
    setOtp("");
    setError("");
    setInfo("");
  };

  const toggleMode = () => {
    setIsAlredyAcc((prev) => !prev);
    setError("");
    setInfo("");
  };

  return (
    <div className="AuthoDiv">
      <button type="button" className="AuthoClose" onClick={onClose} aria-label="Close">
        <i className="fa-solid fa-xmark"></i>
      </button>

      {step === "form" ? (
        <>
          <h2>{isAlredyAcc ? "Login to BillKhata" : "Create Account"}</h2>

          <form onSubmit={handleSubmit}>
            {!isAlredyAcc && (
              <>
                <label htmlFor="username">User Name</label>
                <input type="text" name="username" id="username" placeholder="eg. Rahul Wagh" value={inputData.username} onChange={handleInput} required />

                <label htmlFor="businessName">Business Name</label>
                <input type="text" name="businessName" id="businessName" placeholder="eg. D-Mart" value={inputData.businessName} onChange={handleInput} required />
              </>
            )}

            <label htmlFor="email">Email</label>
            <input type="email" name="email" id="email" placeholder="you@example.com" value={inputData.email} onChange={handleInput} required />

            {!isAlredyAcc && (
              <>
                <label htmlFor="mobile">Mobile</label>
                <input type="tel" name="mobile" id="mobile" placeholder="+91 9730******" value={inputData.mobile} onChange={handleInput} required />
              </>
            )}

            <label htmlFor="password">Password</label>
            <input type="password" name="password" id="password" placeholder="******" value={inputData.password} onChange={handleInput} required />

            {info && <p className="authoInfo">{info}</p>}
            {error && <p className="authoError">{error}</p>}

            <button type="submit" disabled={loading}>
              {loading ? "Please wait..." : isAlredyAcc ? "Login" : "Register"}
            </button>

            <p>
              {isAlredyAcc ? "Don't have an account?" : "Already have an account?"}
              <span onClick={toggleMode}>{isAlredyAcc ? " Register" : " Login"}</span>
            </p>
          </form>
        </>
      ) : (
        <>
          <h2>Verify your email</h2>

          <form onSubmit={handleVerify}>
            <p className="authoInfo">
              {info || "Enter the 6 digit OTP sent to"} <strong>{pendingEmail}</strong>
            </p>

            <label htmlFor="otp">OTP</label>
            <input
              type="text"
              id="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="Enter 6 digit OTP"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              autoFocus
            />

            {error && <p className="authoError">{error}</p>}

            <button type="submit" disabled={loading || otp.length !== 6}>
              {loading ? "Please wait..." : "Verify & Continue"}
            </button>

            <p>
              Did not get it?{" "}
              <button
                type="button"
                className="authoLink"
                onClick={handleResend}
                disabled={cooldown > 0 || loading}
              >
                {cooldown > 0 ? `Resend OTP in ${cooldown}s` : "Resend OTP"}
              </button>
            </p>

            <p className="authoHint">Please also check your spam folder.</p>

            <p>
              <span onClick={backToForm}>Wrong email? Go back</span>
            </p>
          </form>
        </>
      )}
    </div>
  );
}

export default Autho;