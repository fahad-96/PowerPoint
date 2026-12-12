import { z } from "zod";

export const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid id");
export const idParams = z.object({ id: objectId });
export const optionalText = z.string().trim().max(2000).optional().nullable();
export const queryBoolean = z.preprocess(
  (value) => value === "true" ? true : value === "false" ? false : value,
  z.boolean(),
);
export const optionalDate = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.coerce.date(),
).optional();
export const moneyValue = z.coerce.number().finite().min(-1_000_000_000).max(1_000_000_000);
export const positiveMoney = z.coerce.number().finite().positive().max(1_000_000_000);
export const nonNegativeMoney = z.coerce.number().finite().min(0).max(1_000_000_000);
export const gstin = z.string().trim().toUpperCase().regex(/^[0-9A-Z]{15}$/, "GSTIN must be 15 alphanumeric characters");

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(20),
  search: z.string().trim().max(200).optional(),
  startDate: optionalDate,
  endDate: optionalDate,
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const dateQuery = z.object({
  startDate: optionalDate,
  endDate: optionalDate,
});

export const gstinOrEmpty = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  gstin.optional(),
);
