import { Decimal } from "decimal.js";
import type { NextFunction, Request, RequestHandler, Response } from "express";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function serialize<T>(value: T): unknown {
  if (value === null || value === undefined) return value;
  if (Decimal.isDecimal(value)) return value.toNumber();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return Number(value);
  if (Array.isArray(value)) return value.map((entry) => serialize(entry));
  if (typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (key !== "password") output[key] = serialize(entry);
    }
    return output;
  }
  return value;
}

export function sendSuccess<T>(res: Response, data: T, statusCode = 200): Response {
  return res.status(statusCode).json({ success: true, data: serialize(data) });
}

export function sendError(
  res: Response,
  message: string,
  statusCode = 400,
  code?: string,
  details?: unknown,
): Response {
  return res.status(statusCode).json({
    success: false,
    error: {
      message,
      ...(code ? { code } : {}),
      ...(details !== undefined ? { details: serialize(details) } : {}),
    },
  });
}

export function paginated<T>(
  items: T[],
  total: number,
  page: number,
  limit: number,
): { items: T[]; total: number; page: number; limit: number; totalPages: number } {
  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}
