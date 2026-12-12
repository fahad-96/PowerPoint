import { Prisma } from "@prisma/client";
import type { Item, PaymentMode, PaymentDirection, PartyType } from "@prisma/client";
import { Decimal } from "decimal.js";
import { AppError, assertFound } from "../utils/errors";
import type { InvoiceLineInput, InvoiceTotals } from "../utils/gst";
import { decimal, money, number, quantity, toDatabase } from "../utils/money";

export type Tx = Prisma.TransactionClient;

export const userSummarySelect = {
  id: true,
  name: true,
  email: true,
  role: true,
} satisfies Prisma.UserSelect;

export const saleInclude = {
  customer: true,
  createdBy: { select: userSummarySelect },
  items: { include: { item: true }, orderBy: { id: "asc" as const } },
  payments: { orderBy: { paymentDate: "asc" as const } },
} satisfies Prisma.SaleInclude;

export const purchaseInclude = {
  supplier: true,
  createdBy: { select: userSummarySelect },
  items: { include: { item: true }, orderBy: { id: "asc" as const } },
  payments: { orderBy: { paymentDate: "asc" as const } },
} satisfies Prisma.PurchaseInclude;

export const paymentInclude = {
  customer: true,
  supplier: true,
  sale: { select: { id: true, invoiceNumber: true } },
  purchase: { select: { id: true, billNumber: true } },
  createdBy: { select: userSummarySelect },
} satisfies Prisma.PaymentInclude;

export function formatInvoiceNumber(sequence: number, invoiceDate: Date = new Date()): string {
  const year = invoiceDate.getUTCFullYear();
  const month = String(invoiceDate.getUTCMonth() + 1).padStart(2, "0");
  const serial = String(sequence).padStart(5, "0");
  return `INV-${year}-${month}-${serial}`;
}

export async function nextDocumentNumber(
  tx: Tx,
  shopId: string,
  type: "invoice" | "purchase" | "payment" | "salesOrder" | "purchaseOrder",
  invoiceDate?: Date,
): Promise<{ number: string; sequence: number }> {
  const field = type === "invoice" ? "invoiceSequence"
    : type === "purchase" ? "purchaseSequence"
      : type === "payment" ? "paymentSequence"
        : type === "salesOrder" ? "salesOrderSequence" : "purchaseOrderSequence";
  const shop = await tx.shop.update({
    where: { id: shopId },
    data: { [field]: { increment: 1 } },
  });
  const sequence = shop[field];
  if (type === "invoice") return { number: formatInvoiceNumber(sequence, invoiceDate), sequence };
  const prefix = type === "purchase" ? shop.purchasePrefix
    : type === "payment" ? "PAY"
      : type === "salesOrder" ? "SO" : "PO";
  return { number: `${prefix}-${String(sequence).padStart(6, "0")}`, sequence };
}

export async function loadInvoiceItems(tx: Tx, shopId: string, lines: InvoiceLineInput[]): Promise<Item[]> {
  const ids = [...new Set(lines.flatMap((line) => line.custom === true || !line.itemId ? [] : [line.itemId]))];
  if (ids.length === 0) return [];
  const items = await tx.item.findMany({ where: { id: { in: ids }, shopId } });
  if (items.length !== ids.length) {
    throw new AppError("One or more items do not exist in this shop", 404, "ITEM_NOT_FOUND");
  }
  return items;
}

export async function applyStockDeltas(
  tx: Tx,
  shopId: string,
  deltas: Map<string, Decimal>,
): Promise<void> {
  for (const [itemId, rawDelta] of deltas) {
    const delta = quantity(rawDelta);
    if (delta.isZero()) continue;
    if (delta.gt(0)) {
      await tx.item.updateMany({ where: { id: itemId, shopId }, data: { stock: { increment: number(delta) } } });
    } else {
      const required = delta.abs();
      const result = await tx.item.updateMany({
        where: { id: itemId, shopId, stock: { gte: number(required) } },
        data: { stock: { decrement: number(required) } },
      });
      if (result.count !== 1) {
        const item = await tx.item.findFirst({ where: { id: itemId, shopId }, select: { name: true, stock: true } });
        throw new AppError(
          `Insufficient stock${item ? ` for ${item.name} (available: ${item.stock})` : ""}`,
          409,
          "INSUFFICIENT_STOCK",
        );
      }
    }
  }
}

export function lineStockDelta(lines: InvoiceLineInput[], multiplier: number): Map<string, Decimal> {
  const result = new Map<string, Decimal>();
  for (const line of lines) {
    if (line.custom === true || !line.itemId) continue;
    const current = result.get(line.itemId) ?? new Decimal(0);
    result.set(line.itemId, current.plus(quantity(line.quantity).times(multiplier)));
  }
  return result;
}

export function mergeStockDeltas(...maps: Map<string, Decimal>[]): Map<string, Decimal> {
  const result = new Map<string, Decimal>();
  for (const map of maps) {
    for (const [id, value] of map) result.set(id, (result.get(id) ?? new Decimal(0)).plus(value));
  }
  return result;
}

export async function shouldRoundOff(tx: Tx, shopId: string): Promise<boolean> {
  const settings = await tx.settings.findUnique({ where: { shopId }, select: { roundOff: true } });
  return settings?.roundOff ?? true;
}

export function resolvePaidAmount(
  grandTotal: Decimal.Value,
  paymentType: "CASH" | "CREDIT",
  paidValue?: Decimal.Value,
  zeroCredit = true,
): { paidAmount: Decimal; balanceAmount: Decimal } {
  const total = money(grandTotal);
  const resolvedValue = paymentType === "CREDIT" && zeroCredit
    ? 0
    : paidValue ?? (paymentType === "CASH" ? total : 0);
  const paidAmount = money(resolvedValue);
  if (paidAmount.lt(0) || paidAmount.gt(total)) {
    throw new AppError("Paid amount must be between zero and the invoice total", 422, "INVALID_PAID_AMOUNT");
  }
  return { paidAmount, balanceAmount: money(total.minus(paidAmount)) };
}

export function invoiceTotalsForDatabase(totals: InvoiceTotals): Record<string, number> {
  return {
    subtotal: number(totals.subtotal),
    discount: number(totals.discount),
    orderDiscount: number(totals.orderDiscount),
    taxableAmount: number(totals.taxableAmount),
    cgstAmount: number(totals.cgstAmount),
    sgstAmount: number(totals.sgstAmount),
    igstAmount: number(totals.igstAmount),
    totalGst: number(totals.totalGst),
    roundOff: number(totals.roundOff),
    grandTotal: number(totals.grandTotal),
  };
}

export async function createLedgerPayment(
  tx: Tx,
  values: {
    shopId: string;
    createdById: string;
    partyType: PartyType;
    direction: PaymentDirection;
    customerId?: string | null;
    supplierId?: string | null;
    saleId?: string | null;
    purchaseId?: string | null;
    amount: Decimal.Value;
    paymentDate: Date;
    paymentMode?: PaymentMode | null;
    notes?: string | null;
  },
): Promise<void> {
  if (decimal(values.amount).lte(0)) return;
  const document = await nextDocumentNumber(tx, values.shopId, "payment");
  await tx.payment.create({
    data: toDatabase({
      shopId: values.shopId,
      createdById: values.createdById,
      partyType: values.partyType,
      direction: values.direction,
      customerId: values.customerId ?? null,
      supplierId: values.supplierId ?? null,
      saleId: values.saleId ?? null,
      purchaseId: values.purchaseId ?? null,
      paymentNumber: document.number,
      sequence: document.sequence,
      amount: money(values.amount),
      paymentDate: values.paymentDate,
      paymentMode: values.paymentMode ?? "CASH",
      notes: values.notes ?? null,
    }),
  });
}

export async function getSaleOrThrow(tx: Tx, shopId: string, id: string) {
  const sale = await tx.sale.findFirst({ where: { id, shopId }, include: saleInclude });
  assertFound(sale, "Sale");
  return sale;
}

export async function getPurchaseOrThrow(tx: Tx, shopId: string, id: string) {
  const purchase = await tx.purchase.findFirst({ where: { id, shopId }, include: purchaseInclude });
  assertFound(purchase, "Purchase");
  return purchase;
}
