import type { Prisma } from "@prisma/client";

export function dateRange(
  startDate?: Date,
  endDate?: Date,
): Prisma.DateTimeFilter | undefined {
  if (!startDate && !endDate) return undefined;
  const end = endDate ? new Date(endDate) : undefined;
  if (end && endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate.toISOString().slice(0, 10))) {
    end.setUTCHours(23, 59, 59, 999);
  }
  return { ...(startDate ? { gte: startDate } : {}), ...(end ? { lte: end } : {}) };
}

export function startOfDay(date = new Date()): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

export function startOfMonth(date = new Date()): Date {
  const result = startOfDay(date);
  result.setDate(1);
  return result;
}
