import nodemailer from "nodemailer";
import { config } from "../config";

export function isPasswordResetEmailConfigured() {
  return Boolean(config.SMTP_HOST && config.SMTP_USER && config.SMTP_PASS && config.SMTP_FROM);
}

export async function sendPasswordResetEmail(email: string, token: string) {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM } = config;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !SMTP_FROM) throw new Error("SMTP is not configured");
  const secure = SMTP_SECURE || SMTP_PORT === 465;
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure,
    requireTLS: !secure,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  const resetUrl = new URL("/reset-password", config.frontendOrigins[0]);
  resetUrl.searchParams.set("token", token);
  await transporter.sendMail({
    from: SMTP_FROM,
    to: email,
    subject: "Reset your Power Point Electricals password",
    text: `Use this link to reset your password. It expires in 15 minutes and can be used once:\n\n${resetUrl.toString()}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Use the link below to reset your password. It expires in 15 minutes and can be used once.</p><p><a href="${resetUrl.toString()}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
  });
}
