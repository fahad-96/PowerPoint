import type { Role } from "@prisma/client";
import type { Request } from "express";
import { AppError } from "./utils/errors";

export interface AuthUser {
  userId: string;
  shopId: string;
  role: Role;
  sessionId?: string;
  authMethod?: "cookie" | "bearer";
  csrfToken?: string;
}

export function getAuth(req: Request): AuthUser {
  if (!req.auth) {
    throw new AppError("Authentication required", 401, "UNAUTHENTICATED");
  }
  return req.auth;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthUser;
    }
  }
}
