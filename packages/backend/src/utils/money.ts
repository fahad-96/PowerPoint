import { Decimal } from "decimal.js";

Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export type Numeric = Decimal.Value;

export function decimal(value: Numeric | null | undefined): Decimal {
  if (value === null || value === undefined || value === "") return new Decimal(0);
  return new Decimal(value);
}

export function money(value: Numeric): Decimal {
  return decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function quantity(value: Numeric): Decimal {
  return decimal(value).toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
}

export function number(value: Numeric): number {
  return decimal(value).toNumber();
}

/** Convert calculated Decimal values at the Prisma Float boundary, including nested data. */
export function toDatabase(value: unknown): any {
  if (Decimal.isDecimal(value)) return value.toNumber();
  if (value === null || value === undefined || value instanceof Date) return value;
  if (Array.isArray(value)) return value.map((entry) => toDatabase(entry));
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, entry]) => [key, toDatabase(entry)]),
    );
  }
  return value;
}

export function sum(values: Numeric[]): Decimal {
  return values.reduce<Decimal>((total, value) => total.plus(decimal(value)), new Decimal(0));
}

export function paymentStatus(total: Numeric, paid: Numeric): "UNPAID" | "PARTIAL" | "PAID" {
  const paidDecimal = money(paid);
  if (paidDecimal.lte(0)) return "UNPAID";
  if (paidDecimal.gte(decimal(total))) return "PAID";
  return "PARTIAL";
}

export function roundInvoice(value: Numeric, enabled = true): { grandTotal: Decimal; roundOff: Decimal } {
  const exact = money(value);
  if (!enabled) return { grandTotal: exact, roundOff: new Decimal(0) };
  const grandTotal = exact.toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  return { grandTotal, roundOff: money(grandTotal.minus(exact)) };
}
