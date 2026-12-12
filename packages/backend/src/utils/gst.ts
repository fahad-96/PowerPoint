import { Unit, type GstType } from "@prisma/client";
import { Decimal } from "decimal.js";
import { AppError } from "./errors";
import { decimal, money, quantity, roundInvoice, sum } from "./money";

export interface InventoryInvoiceLineInput {
  itemId: string;
  custom?: false;
  quantity: Decimal.Value;
  rate: Decimal.Value;
  discount?: Decimal.Value;
  gstRate?: Decimal.Value;
}

export interface CustomInvoiceLineInput {
  custom: true;
  itemId?: never;
  name: string;
  description?: string | null;
  hsnCode?: string | null;
  unit?: string;
  quantity: Decimal.Value;
  rate: Decimal.Value;
  discount?: Decimal.Value;
  gstRate?: Decimal.Value;
  purchasePrice?: Decimal.Value;
}

export type InvoiceLineInput = InventoryInvoiceLineInput | CustomInvoiceLineInput;

export interface InvoiceItemRecord {
  id: string;
  name: string;
  hsnCode: string | null;
  unit: string;
  gstRate: Decimal.Value;
  purchasePrice: Decimal.Value;
}

export interface CalculatedLine {
  itemId: string | null;
  isCustom: boolean;
  itemName: string;
  description: string | null;
  hsnCode: string | null;
  unit: string;
  quantity: Decimal;
  rate: Decimal;
  discount: Decimal;
  gstRate: Decimal;
  purchasePrice: Decimal;
  taxableAmount: Decimal;
  cgstAmount: Decimal;
  sgstAmount: Decimal;
  igstAmount: Decimal;
  totalAmount: Decimal;
}

export interface InvoiceTotals {
  lines: CalculatedLine[];
  subtotal: Decimal;
  discount: Decimal;
  orderDiscount: Decimal;
  taxableAmount: Decimal;
  cgstAmount: Decimal;
  sgstAmount: Decimal;
  igstAmount: Decimal;
  totalGst: Decimal;
  roundOff: Decimal;
  grandTotal: Decimal;
}

export function calculateInvoice(
  inputLines: InvoiceLineInput[],
  itemRecords: InvoiceItemRecord[],
  gstType: GstType,
  orderDiscountValue: Decimal.Value = 0,
  shouldRoundOff = true,
): InvoiceTotals {
  const items = new Map(itemRecords.map((item) => [item.id, item]));
  const orderDiscount = money(orderDiscountValue);
  if (orderDiscount.lt(0)) throw new AppError("Discount cannot be negative", 422, "INVALID_DISCOUNT");

  const prepared = inputLines.map((line, index) => {
    let item: Omit<InvoiceItemRecord, "id"> & {
      id: string | null;
      isCustom: boolean;
      description: string | null;
    };
    if (line.custom === true) {
      const itemName = line.name.trim();
      const hsnCode = line.hsnCode?.trim() || null;
      const unit = line.unit ?? Unit.NOS;
      if (
        !itemName
        || (hsnCode && !/^\d{4,8}$/.test(hsnCode))
        || !Object.values(Unit).includes(unit as Unit)
        || money(line.purchasePrice ?? 0).lt(0)
      ) {
        throw new AppError(`Custom item on line ${index + 1} is invalid`, 422, "INVALID_LINE");
      }
      item = {
        id: null,
        isCustom: true,
        name: itemName,
        description: line.description ?? null,
        hsnCode,
        unit,
        gstRate: 0,
        purchasePrice: line.purchasePrice ?? 0,
      };
    } else {
      const record = items.get(line.itemId);
      if (!record) throw new AppError(`Item on line ${index + 1} was not found`, 404, "ITEM_NOT_FOUND");
      item = { ...record, isCustom: false, description: null };
    }
    const lineQuantity = quantity(line.quantity);
    const rate = money(line.rate);
    if (lineQuantity.lte(0) || rate.lt(0)) {
      throw new AppError(`Quantity and rate on line ${index + 1} are invalid`, 422, "INVALID_LINE");
    }
    const gross = money(lineQuantity.times(rate));
    const discount = money(line.discount ?? 0);
    if (discount.lt(0) || discount.gt(gross)) {
      throw new AppError(`Discount on line ${index + 1} exceeds the line amount`, 422, "INVALID_DISCOUNT");
    }
    const gstRate = decimal(line.gstRate ?? item.gstRate);
    if (gstRate.lt(0) || gstRate.gt(100)) {
      throw new AppError(`GST rate on line ${index + 1} must be between 0 and 100`, 422, "INVALID_GST_RATE");
    }
    return { line, item, lineQuantity, rate, gross, discount, gstRate, base: gross.minus(discount) };
  });

  const baseTotal = sum(prepared.map((line) => line.base));
  if (orderDiscount.gt(baseTotal)) {
    throw new AppError("Invoice discount exceeds the taxable merchandise value", 422, "INVALID_DISCOUNT");
  }

  let remainingDiscount = orderDiscount;
  const allocations: Decimal[] = prepared.map((line, index) => {
    if (index === prepared.length - 1) return remainingDiscount;
    const proportional = baseTotal.gt(0)
      ? money(line.base.times(orderDiscount).dividedBy(baseTotal))
      : new Decimal(0);
    const allocation = Decimal.min(proportional, line.base, remainingDiscount);
    remainingDiscount = remainingDiscount.minus(allocation);
    return allocation;
  });

  if (prepared.length > 0 && allocations[allocations.length - 1].gt(prepared[prepared.length - 1].base)) {
    let excess = allocations[allocations.length - 1].minus(prepared[prepared.length - 1].base);
    allocations[allocations.length - 1] = prepared[prepared.length - 1].base;
    for (let index = allocations.length - 2; index >= 0 && excess.gt(0); index -= 1) {
      const reduction = Decimal.min(excess, allocations[index]);
      allocations[index] = allocations[index].minus(reduction);
      excess = excess.minus(reduction);
    }
  }

  const lines = prepared.map<CalculatedLine>((line, index) => {
    const taxableAmount = money(line.base.minus(allocations[index]));
    const tax = money(taxableAmount.times(line.gstRate).dividedBy(100));
    const cgstAmount = gstType === "INTRA" ? money(tax.dividedBy(2)) : new Decimal(0);
    const sgstAmount = gstType === "INTRA" ? money(tax.minus(cgstAmount)) : new Decimal(0);
    const igstAmount = gstType === "INTER" ? tax : new Decimal(0);
    return {
      itemId: line.item.id,
      isCustom: line.item.isCustom,
      itemName: line.item.name,
      description: line.item.description,
      hsnCode: line.item.hsnCode,
      unit: line.item.unit,
      quantity: line.lineQuantity,
      rate: line.rate,
      discount: line.discount,
      gstRate: line.gstRate,
      purchasePrice: money(line.item.purchasePrice),
      taxableAmount,
      cgstAmount,
      sgstAmount,
      igstAmount,
      totalAmount: money(taxableAmount.plus(tax)),
    };
  });

  const subtotal = sum(lines.map((_, index) => prepared[index].gross));
  const taxableAmount = sum(lines.map((line) => line.taxableAmount));
  const cgstAmount = sum(lines.map((line) => line.cgstAmount));
  const sgstAmount = sum(lines.map((line) => line.sgstAmount));
  const igstAmount = sum(lines.map((line) => line.igstAmount));
  const totalGst = sum([cgstAmount, sgstAmount, igstAmount]);
  const exactTotal = taxableAmount.plus(totalGst);
  const rounded = roundInvoice(exactTotal, shouldRoundOff);

  return {
    lines,
    subtotal: money(subtotal),
    discount: money(baseTotal.minus(taxableAmount).plus(sum(prepared.map((line) => line.discount)))),
    orderDiscount,
    taxableAmount: money(taxableAmount),
    cgstAmount: money(cgstAmount),
    sgstAmount: money(sgstAmount),
    igstAmount: money(igstAmount),
    totalGst: money(totalGst),
    roundOff: rounded.roundOff,
    grandTotal: rounded.grandTotal,
  };
}
