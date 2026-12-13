import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { config } from "../config";

let smtpTransporter: Transporter | undefined;

export function isPasswordResetEmailConfigured() {
  const from = config.EMAIL_FROM || config.SMTP_FROM;
  return Boolean((config.RESEND_API_KEY && from) || (config.SMTP_HOST && config.SMTP_USER && config.SMTP_PASS && from));
}

export async function sendPasswordResetEmail(email: string, token: string) {
  const from = config.EMAIL_FROM || config.SMTP_FROM;
  if (!from) throw new Error("EMAIL_FROM is not configured");
  const resetUrl = new URL("/reset-password", config.frontendOrigins[0]);
  resetUrl.searchParams.set("token", token);
  const subject = "Reset your Power Point Electricals password";
  const text = `Use this link to reset your password. It expires in 15 minutes and can be used once:\n\n${resetUrl.toString()}\n\nIf you did not request this, you can ignore this email.`;
  const html = `<p>Use the link below to reset your password. It expires in 15 minutes and can be used once.</p><p><a href="${resetUrl.toString()}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`;

  if (config.RESEND_API_KEY) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [email], subject, text, html }),
      signal: AbortSignal.timeout(10_000),
    });
    const result = await response.json().catch(() => null) as { id?: string; message?: string } | null;
    if (!response.ok || !result?.id) {
      const error = new Error(`Email API request failed with HTTP ${response.status}`) as Error & { code: string };
      error.code = `RESEND_HTTP_${response.status}`;
      throw error;
    }
    return { provider: "resend" as const, messageId: result.id };
  }

  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = config;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) throw new Error("Email delivery is not configured");
  if (!smtpTransporter) {
    const secure = SMTP_SECURE || SMTP_PORT === 465;
    smtpTransporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure,
      requireTLS: !secure,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
      connectionTimeout: 6_000,
      greetingTimeout: 6_000,
      socketTimeout: 10_000,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }
  const info = await smtpTransporter.sendMail({ from, to: email, subject, text, html });
  if (!info.accepted?.length || info.rejected?.length) {
    const error = new Error("SMTP provider did not accept the recipient") as Error & { code: string };
    error.code = "SMTP_RECIPIENT_REJECTED";
    throw error;
  }
  return { provider: "smtp" as const, messageId: info.messageId };
}
