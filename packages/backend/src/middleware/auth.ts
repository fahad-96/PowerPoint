import type { Role } from "@prisma/client";
import { timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { config } from "../config";
import { prisma } from "../db";
import { hashSessionSecret } from "../services/sessions";
import { isAllowedMutationOrigin } from "../security/assets";
import type { AuthUser } from "../types";
import { AppError } from "../utils/errors";
import { asyncHandler } from "../utils/response";

export function setSessionCookies(res: Response, token: string, maxAgeSeconds: number): void {
  res.cookie(config.cookieName, token, {
    httpOnly: true,
    secure: config.isProduction || config.COOKIE_SECURE,
    sameSite: config.isProduction ? "none" : "lax",
    maxAge: maxAgeSeconds * 1000,
    path: "/",
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(config.cookieName, {
    httpOnly: true,
    secure: config.isProduction || config.COOKIE_SECURE,
    sameSite: config.isProduction ? "none" : "lax",
    path: "/",
  });
}

function csrfMatches(headerValue: string | undefined, expectedToken: string): boolean {
  if (!headerValue) return false;
  const actual = Buffer.from(headerValue);
  const expected = Buffer.from(expectedToken);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export const requireAuth: RequestHandler = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  const bearerToken = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  const cookieToken = (req.cookies as Record<string, string> | undefined)?.[config.cookieName];
  const token = bearerToken ?? cookieToken;
  if (!token) throw new AppError("Authentication required", 401, "UNAUTHENTICATED");

  if (!token.includes(".")) {
    const session = await prisma.userSession.findUnique({ where: { secretHash: hashSessionSecret(token) } });
    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      throw new AppError("Session is invalid or expired", 401, "INVALID_SESSION");
    }
    const user = await prisma.user.findFirst({ where: { id: session.userId, shopId: session.shopId, isActive: true }, select: { id: true, shopId: true, role: true } });
    if (!user) throw new AppError("User account is inactive or no longer exists", 401, "INVALID_SESSION");
    const usingCookie = !bearerToken && Boolean(cookieToken);
    if (usingCookie && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      const origin = req.get("origin");
      if (!isAllowedMutationOrigin(origin, config.frontendOrigins)) throw new AppError("Request origin is not allowed", 403, "CSRF_INVALID");
      const csrfHeader = req.get("x-csrf-token");
      if (!csrfMatches(csrfHeader, session.csrfToken)) throw new AppError("CSRF validation failed", 403, "CSRF_INVALID");
    }
    if (!session.lastUsedAt || Date.now() - session.lastUsedAt.getTime() > 5 * 60 * 1000) {
      void prisma.userSession.update({ where: { id: session.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
    }
    req.auth = { userId: user.id, shopId: user.shopId, role: user.role, sessionId: session.id, authMethod: usingCookie ? "cookie" : "bearer", csrfToken: session.csrfToken };
    next();
    return;
  }

  // Supported session secrets are base64url opaque values without dots. JWTs
  // cannot be individually revoked, so clients must reauthenticate.
  throw new AppError("This sign-in session has expired. Sign in again to create a revocable session.", 401, "SESSION_REAUTHENTICATION_REQUIRED");
});

export function requireRole(...roles: Role[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(new AppError("Authentication required", 401, "UNAUTHENTICATED"));
    if (!roles.includes(req.auth.role)) {
      return next(new AppError("You do not have permission to perform this action", 403, "FORBIDDEN"));
    }
    next();
  };
}

export const allRoles: Role[] = ["OWNER", "MANAGER", "STAFF", "ACCOUNTANT"];
export const salesWriters: Role[] = ["OWNER", "MANAGER", "STAFF"];
export const purchaseWriters: Role[] = ["OWNER", "MANAGER", "ACCOUNTANT"];
export const financeWriters: Role[] = ["OWNER", "MANAGER", "ACCOUNTANT"];
export const managers: Role[] = ["OWNER", "MANAGER"];
