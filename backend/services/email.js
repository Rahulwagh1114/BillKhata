const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));

export const sendEmail = async ({ to, subject, html, text }) => {
  // development only: print the email instead of sending it when no key is set
  if (!process.env.BREVO_API_KEY && process.env.NODE_ENV !== "production") {
    console.log(`[DEV EMAIL] to: ${to} | ${subject}\n${text}`);
    return;
  }

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: {
        name: process.env.BREVO_SENDER_NAME || "BillKhata",
        email: process.env.BREVO_SENDER_EMAIL,
      },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(`Brevo error ${res.status}: ${data.message || JSON.stringify(data)}`);
  }
};

export const sendOtpEmail = ({ to, name, otp, purpose = "verify" }) => {
  const isReset = purpose === "reset";
  const title = isReset ? "Reset your password" : "Verify your email";
  const intro = isReset
    ? "use this code to reset your BillKhata password:"
    : "use this code to finish creating your BillKhata account:";

  return sendEmail({
    to,
    subject: `${otp} is your BillKhata ${isReset ? "password reset" : "verification"} code`,
    text: `Hi ${name}, ${intro} ${otp}. It is valid for 10 minutes. If you did not request this, you can ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px">
        <h2 style="color:#141b5a;margin:0 0 12px">${title}</h2>
        <p style="color:#475569">Hi ${escapeHtml(name)}, ${intro}</p>
        <p style="font-size:32px;letter-spacing:8px;font-weight:700;color:#4f46e5;margin:20px 0">${otp}</p>
        <p style="color:#64748b;font-size:14px">This code is valid for 10 minutes. If you did not request it, you can ignore this email.</p>
      </div>`,
  });
};