import { BackupFrequency } from "@prisma/client";
import { z } from "zod";
import { nonNegativeMoney, optionalText } from "./common";

export const settingsUpdateSchema = z.object({
  currency: z.string().trim().length(3).toUpperCase().optional(),
  currencySymbol: z.string().trim().min(1).max(8).optional(),
  defaultGstRate: nonNegativeMoney.max(100).optional(),
  roundOff: z.boolean().optional(),
  lowStockAlert: z.boolean().optional(),
  lowStockThreshold: nonNegativeMoney.optional(),
  invoiceFooter: optionalText,
  termsAndConditions: optionalText,
  autoBackup: z.boolean().optional(),
  backupFrequency: z.enum(BackupFrequency).optional(),
  financialYearStart: z.number().int().min(1).max(12).optional(),
});
