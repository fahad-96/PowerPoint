import { z } from "zod";
import { gstinOrEmpty } from "./common";

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128)
  .regex(/[a-z]/, "Password must contain a lowercase letter")
  .regex(/[A-Z]/, "Password must contain an uppercase letter")
  .regex(/[0-9]/, "Password must contain a number");

export const registerSchema = z.object({
  shopName: z.string().trim().min(2).max(150),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(200),
  password: passwordSchema,
  phone: z.string().trim().max(20).optional(),
  gstin: gstinOrEmpty,
  state: z.string().trim().max(100).optional(),
  address: z.string().trim().max(1000).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
  rememberMe: z.boolean().optional().default(true),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
});

export const passwordResetSchema = z.object({
  token: z.string().min(32).max(128).regex(/^[A-Za-z0-9_-]+$/),
  newPassword: passwordSchema,
});
