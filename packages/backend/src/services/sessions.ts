import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { Request } from "express";
import { prisma } from "../db";

/** Prisma MongoDB distinguishes an explicitly null value from an unset optional field. */
export const activeSessionFilter = {
  OR: [{ revokedAt: null }, { revokedAt: { isSet: false } }],
} satisfies Prisma.UserSessionWhereInput;

export const hashSessionSecret = (value: string) => createHash("sha256").update(value).digest("hex");

export async function createUserSession(user: { id: string; shopId: string }, req: Request, durationSeconds = 7 * 24 * 60 * 60, rememberMe = true) {
  const secret = randomBytes(32).toString("base64url");
  const csrfToken = randomBytes(32).toString("base64url");
  const userAgent = req.get("user-agent")?.slice(0, 500) || null;
  const deviceName = userAgent?.slice(0, 120) || "Unknown device";
  const expiresAt = new Date(Date.now() + durationSeconds * 1000);
  const session = await prisma.userSession.create({
    data: {
      userId: user.id,
      shopId: user.shopId,
      secretHash: hashSessionSecret(secret),
      csrfToken,
      deviceName,
      rememberMe,
      userAgent,
      ipAddress: req.ip?.slice(0, 100) || null,
      expiresAt,
      lastUsedAt: new Date(),
    },
    select: { id: true, expiresAt: true, createdAt: true, deviceName: true },
  });
  return { secret, csrfToken, session };
}

export async function getCsrfToken(sessionId: string) {
  const session = await prisma.userSession.findUnique({ where: { id: sessionId }, select: { csrfToken: true } });
  return session?.csrfToken;
}
