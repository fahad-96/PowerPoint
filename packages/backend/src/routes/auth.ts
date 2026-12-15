import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { config } from "../config";
import { prisma } from "../db";
import { clearAuthCookie, requireAuth, setSessionCookies } from "../middleware/auth";
import { authRateLimit, passwordRecoveryRateLimit } from "../middleware/rateLimit";
import { activeSessionFilter, createUserSession, getCsrfToken, hashSessionSecret } from "../services/sessions";
import { isPasswordResetEmailConfigured, sendPasswordResetEmail } from "../services/password-reset-email";
import { getAuth } from "../types";
import { AppError } from "../utils/errors";
import { asyncHandler, sendSuccess } from "../utils/response";
import { changePasswordSchema, loginSchema, passwordResetRequestSchema, passwordResetSchema, registerSchema } from "../validations/auth";
import { idParams } from "../validations/common";
import { validate } from "../middleware/validate";

export const authRouter = Router();

authRouter.post("/forgot-password", passwordRecoveryRateLimit, validate({ body: passwordResetRequestSchema }), asyncHandler(async (req, res) => {
  if (!isPasswordResetEmailConfigured()) throw new AppError("Password recovery email is not configured. Contact your administrator.", 503, "PASSWORD_RECOVERY_UNAVAILABLE");
  const { email } = req.body as import("zod").infer<typeof passwordResetRequestSchema>;
  const genericMessage = "If an active account matches that email, a recovery link may be sent. Links expire in 15 minutes.";
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true, isActive: true, passwordResetRequestedAt: true } });
  if (user?.isActive) {
    const now = new Date();
    if (!user.passwordResetRequestedAt || now.getTime() - user.passwordResetRequestedAt.getTime() >= 60_000) {
      const token = randomBytes(32).toString("base64url");
      await prisma.user.update({ where: { id: user.id }, data: { passwordResetTokenHash: hashSessionSecret(token), passwordResetExpiresAt: new Date(now.getTime() + 15 * 60_000), passwordResetRequestedAt: now } });
      try {
        const delivery = await sendPasswordResetEmail(user.email, token);
        console.info("Password recovery message accepted by provider", { provider: delivery.provider, messageId: delivery.messageId });
      } catch (error) {
        await prisma.user.updateMany({ where: { id: user.id, passwordResetTokenHash: hashSessionSecret(token) }, data: { passwordResetTokenHash: null, passwordResetExpiresAt: null, passwordResetRequestedAt: null } });
        const cause = error as { code?: string; name?: string };
        console.error("Password recovery email delivery failed", { name: cause?.name, code: cause?.code });
      }
    }
  }
  sendSuccess(res, { message: genericMessage });
}));

authRouter.post("/reset-password", passwordRecoveryRateLimit, validate({ body: passwordResetSchema }), asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body as import("zod").infer<typeof passwordResetSchema>;
  const tokenHash = hashSessionSecret(token);
  const now = new Date();
  const user = await prisma.user.findFirst({ where: { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: { gt: now }, isActive: true }, select: { id: true, shopId: true } });
  if (!user) throw new AppError("This recovery link is invalid or has expired. Request a new one.", 400, "INVALID_RESET_TOKEN");
  const password = await bcrypt.hash(newPassword, 12);
  await prisma.$transaction(async (tx) => {
    const changed = await tx.user.updateMany({ where: { id: user.id, passwordResetTokenHash: tokenHash, passwordResetExpiresAt: { gt: now }, isActive: true }, data: { password, passwordResetTokenHash: null, passwordResetExpiresAt: null, passwordResetRequestedAt: null } });
    if (changed.count !== 1) throw new AppError("This recovery link is invalid or has expired. Request a new one.", 400, "INVALID_RESET_TOKEN");
    await tx.userSession.updateMany({ where: { userId: user.id, shopId: user.shopId, ...activeSessionFilter }, data: { revokedAt: now } });
  });
  sendSuccess(res, { message: "Password reset successfully. Sign in with your new password." });
}));

const authUserSelect = { id: true, shopId: true, name: true, email: true, phone: true, role: true, isActive: true, lastLoginAt: true, createdAt: true, updatedAt: true } as const;

async function createBrowserSession(res: Parameters<typeof setSessionCookies>[0], req: Parameters<typeof createUserSession>[1], user: { id: string; shopId: string; role: "OWNER" | "MANAGER" | "STAFF" | "ACCOUNTANT" }, shop: unknown, durationSeconds = config.sessionExpiresInSeconds, rememberMe = true) {
  const issued = await createUserSession(user, req, durationSeconds, rememberMe);
  setSessionCookies(res, issued.secret, durationSeconds);
  return { user, shop, csrfToken: issued.csrfToken, session: issued.session };
}

async function authenticate(email: string, passwordInput: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { ...authUserSelect, password: true, shop: { include: { settings: true } } },
  });
  if (!user || !user.isActive || !(await bcrypt.compare(passwordInput, user.password))) {
    throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }
  const { password: _password, shop, ...safeUser } = user;
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  return { user: safeUser, shop };
}

authRouter.post("/register", authRateLimit, validate({ body: registerSchema }), asyncHandler(async (req, res) => {
  const input = req.body as import("zod").infer<typeof registerSchema>;
  const existing = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) throw new AppError("An account with this email already exists", 409, "EMAIL_EXISTS");
  const password = await bcrypt.hash(input.password, 12);
  const result = await prisma.$transaction(async (tx) => {
    const shop = await tx.shop.create({
      data: {
        name: input.shopName, email: input.email, phone: input.phone ?? null, gstin: input.gstin ?? null,
        state: input.state ?? null, stateCode: input.gstin?.slice(0, 2) ?? null, address: input.address ?? null,
      },
    });
    const user = await tx.user.create({
      data: { shopId: shop.id, name: input.name, email: input.email, password, phone: input.phone ?? null, role: "OWNER" },
      select: authUserSelect,
    });
    await tx.settings.create({ data: { shopId: shop.id } });
    return { user, shop };
  });
  sendSuccess(res, await createBrowserSession(res, req, result.user, result.shop), 201);
}));

authRouter.post("/login", authRateLimit, validate({ body: loginSchema }), asyncHandler(async (req, res) => {
  const input = req.body as import("zod").infer<typeof loginSchema>;
  const result = await authenticate(input.email, input.password);
  const duration = input.rememberMe ? config.sessionExpiresInSeconds : config.shortSessionExpiresInSeconds;
  sendSuccess(res, await createBrowserSession(res, req, result.user, result.shop, duration, input.rememberMe));
}));

authRouter.post("/mobile/login", authRateLimit, validate({ body: loginSchema }), asyncHandler(async (req, res) => {
  const input = req.body as import("zod").infer<typeof loginSchema>;
  const result = await authenticate(input.email, input.password);
  const issued = await createUserSession(result.user, req, config.sessionExpiresInSeconds);
  sendSuccess(res, { token: issued.secret, user: result.user, shop: result.shop, expiresAt: issued.session.expiresAt });
}));

authRouter.get("/me", requireAuth, asyncHandler(async (req, res) => {
  const auth = getAuth(req);
  const user = await prisma.user.findFirst({
    where: { id: auth.userId, shopId: auth.shopId },
    select: { ...authUserSelect, shop: { include: { settings: true } } },
  });
  if (!user) throw new AppError("User not found", 404, "USER_NOT_FOUND");
  const csrfToken = auth.sessionId ? await getCsrfToken(auth.sessionId) : undefined;
  const { shop, ...safeUser } = user;
  sendSuccess(res, { user: safeUser, shop, ...(csrfToken ? { csrfToken } : {}) });
}));

authRouter.get("/sessions", requireAuth, asyncHandler(async (req, res) => {
  const auth = getAuth(req);
  const sessions = await prisma.userSession.findMany({
    where: { userId: auth.userId, shopId: auth.shopId, ...activeSessionFilter, expiresAt: { gt: new Date() } },
    select: { id: true, deviceName: true, userAgent: true, createdAt: true, lastUsedAt: true, expiresAt: true, locationLatitude: true, locationLongitude: true, locationAccuracy: true, locationUpdatedAt: true },
    orderBy: { createdAt: "desc" },
  });
  sendSuccess(res, { sessions: sessions.map((session) => ({ ...session, isCurrent: session.id === auth.sessionId })) });
}));

authRouter.post("/sessions/location", requireAuth, validate({ body: z.object({ latitude: z.number().finite().min(-90).max(90), longitude: z.number().finite().min(-180).max(180), accuracy: z.number().finite().positive().max(100_000).optional() }) }), asyncHandler(async (req, res) => {
  const auth = getAuth(req);
  if (!auth.sessionId) throw new AppError("This login session cannot store device location", 409, "SESSION_LOCATION_UNAVAILABLE");
  const { latitude, longitude, accuracy } = req.body as { latitude: number; longitude: number; accuracy?: number };
  const updated = await prisma.userSession.updateMany({
    where: { id: auth.sessionId, userId: auth.userId, shopId: auth.shopId, ...activeSessionFilter, expiresAt: { gt: new Date() } },
    data: { locationLatitude: latitude, locationLongitude: longitude, locationAccuracy: accuracy ?? null, locationUpdatedAt: new Date() },
  });
  if (!updated.count) throw new AppError("Current device session was not found", 404, "SESSION_NOT_FOUND");
  sendSuccess(res, { message: "Device location saved for this active session" });
}));

authRouter.delete("/sessions/:id", requireAuth, validate({ params: idParams }), asyncHandler(async (req, res) => {
  const auth = getAuth(req);
  const id = String(req.params.id);
  const result = await prisma.userSession.updateMany({
    where: { id, userId: auth.userId, shopId: auth.shopId, ...activeSessionFilter },
    data: { revokedAt: new Date() },
  });
  if (!result.count) throw new AppError("Session not found or already revoked", 404, "SESSION_NOT_FOUND");
  if (auth.sessionId === id) clearAuthCookie(res);
  sendSuccess(res, { message: "Session revoked" });
}));

authRouter.post("/sessions/revoke-all", requireAuth, asyncHandler(async (req, res) => {
  const auth = getAuth(req);
  await prisma.userSession.updateMany({ where: { userId: auth.userId, shopId: auth.shopId, ...activeSessionFilter }, data: { revokedAt: new Date() } });
  clearAuthCookie(res);
  sendSuccess(res, { message: "All sessions have been revoked" });
}));

authRouter.post("/change-password", requireAuth, validate({ body: changePasswordSchema }), asyncHandler(async (req, res) => {
  const auth = getAuth(req);
  const input = req.body as import("zod").infer<typeof changePasswordSchema>;
  const user = await prisma.user.findFirst({ where: { id: auth.userId, shopId: auth.shopId } });
  if (!user || !(await bcrypt.compare(input.currentPassword, user.password))) {
    throw new AppError("Current password is incorrect", 400, "INVALID_PASSWORD");
  }
  const password = await bcrypt.hash(input.newPassword, 12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { password } }),
    prisma.userSession.updateMany({ where: { userId: user.id, shopId: user.shopId, ...activeSessionFilter }, data: { revokedAt: new Date() } }),
  ]);
  clearAuthCookie(res);
  sendSuccess(res, { message: "Password changed successfully. Please sign in again." });
}));

authRouter.post("/refresh", requireAuth, asyncHandler(async (req, res) => {
  const auth = getAuth(req);
  const user = await prisma.user.findFirst({ where: { id: auth.userId, shopId: auth.shopId, isActive: true }, select: { ...authUserSelect, shop: { include: { settings: true } } } });
  if (!user) throw new AppError("User not found", 404, "USER_NOT_FOUND");
  if (auth.sessionId) {
    const previous = await prisma.userSession.findUnique({ where: { id: auth.sessionId }, select: { rememberMe: true } });
    const rememberMe = previous?.rememberMe ?? true;
    const duration = rememberMe ? config.sessionExpiresInSeconds : config.shortSessionExpiresInSeconds;
    const issued = await createUserSession(user, req, duration, rememberMe);
    await prisma.userSession.update({ where: { id: auth.sessionId }, data: { revokedAt: new Date() } });
    if (auth.authMethod === "cookie") setSessionCookies(res, issued.secret, duration);
    sendSuccess(res, auth.authMethod === "cookie"
      ? { user, shop: user.shop, csrfToken: issued.csrfToken, session: issued.session }
      : { token: issued.secret, user, shop: user.shop, session: issued.session });
    return;
  }
  throw new AppError("This sign-in session has expired. Sign in again.", 401, "SESSION_REAUTHENTICATION_REQUIRED");
}));

authRouter.post("/logout", requireAuth, asyncHandler(async (req, res) => {
  const auth = getAuth(req);
  if (auth.sessionId) await prisma.userSession.updateMany({ where: { id: auth.sessionId, userId: auth.userId, shopId: auth.shopId, ...activeSessionFilter }, data: { revokedAt: new Date() } });
  clearAuthCookie(res);
  sendSuccess(res, { message: "Logged out successfully" });
}));
