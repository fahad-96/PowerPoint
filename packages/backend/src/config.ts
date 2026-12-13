import path from "node:path";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();
dotenv.config({ path: path.resolve(__dirname, "../.env"), override: false });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1).default("mongodb://localhost:27017/power_point_electricals?replicaSet=rs0&directConnection=true"),
  FRONTEND_URL: z.string().default("http://localhost:3000"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  COOKIE_SECURE: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  AUTO_SEED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
});

const env = envSchema.parse(process.env);
if (env.NODE_ENV === "production") {
  const missing = ["DATABASE_URL", "FRONTEND_URL"].filter((key) => !process.env[key]?.trim());
  if (missing.length) throw new Error(`Missing required production environment variables: ${missing.join(", ")}`);
}

export const config = {
  ...env,
  isProduction: env.NODE_ENV === "production",
  frontendOrigins: env.FRONTEND_URL.split(",").map((origin) => origin.trim()).filter(Boolean),
  sessionExpiresInSeconds: 7 * 24 * 60 * 60,
  shortSessionExpiresInSeconds: 12 * 60 * 60,
  cookieName: "token",
};
