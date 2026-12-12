import { GstType, PaymentMode, PaymentStatus, PaymentType, SaleStatus, Unit } from "@prisma/client";
import { z } from "zod";
import { nonNegativeMoney, objectId, optionalDate, optionalText, paginationQuery } from "./common";

const inventoryLineSchema = z.object({
  custom: z.literal(false).optional(),
  itemId: objectId,
  quantity: z.coerce.number().finite().positive().max(1_000_000),
  rate: nonNegativeMoney,
  discount: nonNegativeMoney.default(0),
  gstRate: nonNegativeMoney.max(100).optional(),
});

const customLineSchema = z.object({
  custom: z.literal(true),
  itemId: z.never().optional(),
  name: z.string().trim().min(1).max(200),
  description: optionalText,
  hsnCode: z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.string().trim().regex(/^\d{4,8}$/, "HSN code must contain 4 to 8 digits").optional(),
  ),
  unit: z.enum(Unit).default("NOS"),
  quantity: z.coerce.number().finite().positive().max(1_000_000),
  rate: nonNegativeMoney,
  discount: nonNegativeMoney.default(0),
  gstRate: nonNegativeMoney.max(100).optional(),
  purchasePrice: nonNegativeMoney.default(0),
});

export const saleLineSchema = z.union([inventoryLineSchema, customLineSchema]);

export const saleCreateSchema = z.object({
  customerId: objectId.optional().nullable(),
  customerName: z.string().trim().max(200).optional().nullable(),
  customerPhone: z.string().trim().max(20).optional().nullable(),
  invoiceDate: z.coerce.date(),
  dueDate: optionalDate,
  gstType: z.enum(GstType),
  paymentType: z.enum(PaymentType),
  status: z.enum([SaleStatus.DRAFT, SaleStatus.COMPLETED]).optional(),
  paymentMode: z.enum(PaymentMode).optional().nullable(),
  paidAmount: nonNegativeMoney.optional(),
  discount: nonNegativeMoney.default(0),
  notes: optionalText,
  items: z.array(saleLineSchema).min(1).max(200),
});

export const saleUpdateSchema = saleCreateSchema.partial().extend({
  items: z.array(saleLineSchema).min(1).max(200).optional(),
});

export const saleQuerySchema = paginationQuery.extend({
  customerId: objectId.optional(),
  status: z.enum(SaleStatus).optional(),
  paymentStatus: z.enum(PaymentStatus).optional(),
  paymentType: z.enum(PaymentType).optional(),
  gstType: z.enum(GstType).optional(),
});
