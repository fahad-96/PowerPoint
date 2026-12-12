import { ExpenseCategory, PaymentMode } from "@prisma/client";
import { z } from "zod";
import { nonNegativeMoney, optionalText, paginationQuery } from "./common";

export const expenseCreateSchema = z.object({
  category: z.enum(ExpenseCategory),
  amount: nonNegativeMoney.refine((value) => value > 0, "Amount must be greater than zero"),
  expenseDate: z.coerce.date().default(() => new Date()),
  description: optionalText,
  vendor: z.string().trim().max(200).optional().nullable(),
  paymentMode: z.enum(PaymentMode).default("CASH"),
  reference: z.string().trim().max(100).optional().nullable(),
});
export const expenseUpdateSchema = expenseCreateSchema.partial();
export const expenseQuerySchema = paginationQuery.extend({
  category: z.enum(ExpenseCategory).optional(),
  paymentMode: z.enum(PaymentMode).optional(),
});
