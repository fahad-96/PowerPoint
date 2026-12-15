import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { Request } from "express";
import { prisma } from "../db";

/** Prisma MongoDB distinguishes an explicitly null value from an unset optional field. */
export const activeSessionFilter = {
  OR: [{ revokedAt: null }, { revokedAt: { isSet: false } }],
} satisfies Prisma.UserSessionWhereInput;

export const hashSessionSecret = (value: string) => createHash("sha256").update(value).digest("hex");

function describeDevice(userAgent: string | null, timeZone: string | undefined) {
  const ua = userAgent ?? "";
  const device = /iPhone/i.test(ua) ? "iPhone" : /iPad/i.test(ua) ? "iPad" : /Android/i.test(ua) ? "Android device" : /Windows/i.test(ua) ? "Windows PC" : /Macintosh|Mac OS X/i.test(ua) ? "Mac" : /Linux/i.test(ua) ? "Linux device" : "Unknown device";
  const browser = /EdgiOS|Edg\//i.test(ua) ? "Edge" : /CriOS|Chrome\//i.test(ua) ? "Chrome" : /FxiOS|Firefox\//i.test(ua) ? "Firefox" : /Safari\//i.test(ua) ? "Safari" : /OPR\//i.test(ua) ? "Opera" : "Browser";
  const validZone = timeZone && /^[A-Za-z0-9_+\-/]{1,80}$/.test(timeZone) ? timeZone : null;
  return `${browser} on ${device}${validZone ? ` · ${validZone} time zone` : ""}`;
}

export async function createUserSession(user: { id: string; shopId: string }, req: Request, durationSeconds = 7 * 24 * 60 * 60, rememberMe = true) {
  const secret = randomBytes(32).toString("base64url");
  const csrfToken = randomBytes(32).toString("base64url");
  const userAgent = req.get("user-agent")?.slice(0, 500) || null;
  const deviceName = describeDevice(userAgent, req.get("x-client-timezone"));
  const deviceHeader = req.get("x-client-device-id");
  const deviceId = deviceHeader && /^[a-f0-9-]{36}$/i.test(deviceHeader) ? deviceHeader.toLowerCase() : null;
  const expiresAt = new Date(Date.now() + durationSeconds * 1000);
  const session = await prisma.$transaction(async (tx) => {
    const now = new Date();
    if (deviceId) await tx.userSession.updateMany({
      where: { userId: user.id, shopId: user.shopId, deviceId, ...activeSessionFilter, expiresAt: { gt: now } },
      data: { revokedAt: now },
    });
    return tx.userSession.create({
      data: {
        userId: user.id,
        shopId: user.shopId,
        secretHash: hashSessionSecret(secret),
        csrfToken,
        deviceName,
        deviceId,
        rememberMe,
        userAgent,
        ipAddress: req.ip?.slice(0, 100) || null,
        expiresAt,
        lastUsedAt: now,
      },
      select: { id: true, expiresAt: true, createdAt: true, deviceName: true },
    });
  });
  return { secret, csrfToken, session };
}

export async function getCsrfToken(sessionId: string) {
  const session = await prisma.userSession.findUnique({ where: { id: sessionId }, select: { csrfToken: true } });
  return session?.csrfToken;
}
