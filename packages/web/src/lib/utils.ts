import { type ClassValue } from 'clsx';
import { clsx } from 'clsx';
import type { Entity, GstType, TransactionItem } from './types';

export function cn(...inputs: ClassValue[]) { return clsx(inputs); }
export function getId(entity?: Entity | string | null): string {
  if (!entity) return '';
  return typeof entity === 'string' ? entity : entity.id || entity._id || '';
}
export function asNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}
export function clamp(value: number, min: number, max: number) { return Math.min(max, Math.max(min, value)); }
/** Case-insensitive, token-order-independent search across a record's visible fields. */
export function matchesSearch(values: unknown[], query?: string) {
  const tokens = (query || '').normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/u).filter(Boolean);
  if (!tokens.length) return true;
  const haystack = values.map((value) => String(value ?? '').normalize('NFKC').toLocaleLowerCase());
  return tokens.every((token) => haystack.some((value) => value.includes(token)));
}
export function round(value: number, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
export function formatCurrency(value?: number | null, compact = false) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', maximumFractionDigits: compact ? 1 : 2,
    notation: compact ? 'compact' : 'standard',
  }).format(asNumber(value));
}
export function formatNumber(value?: number | null, maximumFractionDigits = 2) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits }).format(asNumber(value));
}
export function formatDate(value?: string | Date | null, options?: Intl.DateTimeFormatOptions) {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', options ?? { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}
export function formatDateTime(value?: string | Date | null) {
  return formatDate(value, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function toDateInput(value?: string | Date | null): string {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}
export function initials(name?: string) {
  return (name || 'User').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}
export function titleCase(value?: string) {
  return (value || '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
}
export function debounce<T extends (...args: never[]) => void>(callback: T, delay = 250) {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => { clearTimeout(timer); timer = setTimeout(() => callback(...args), delay); };
}
export function truncate(value: string, length = 45) { return value.length > length ? `${value.slice(0, length)}…` : value; }

export interface BillLine {
  itemId: string; name: string; hsnCode: string; unit: string; quantity: number; rate: number;
  discount: number; gstRate: number; stock?: number; custom?: boolean; description?: string; purchasePrice?: number;
}
export interface BillTotals {
  subTotal: number; lineDiscount: number; billDiscount: number; totalDiscount: number;
  taxableAmount: number; cgst: number; sgst: number; igst: number; totalGst: number;
  roundOff: number; grandTotal: number; lines: Array<BillLine & { gross: number; allocatedDiscount: number; taxable: number; tax: number; amount: number }>;
}
export function calculateBill(lines: BillLine[], gstType: GstType, billDiscount = 0): BillTotals {
  const subTotal = round(lines.reduce((sum, line) => sum + asNumber(line.quantity) * asNumber(line.rate), 0));
  const lineDiscount = round(lines.reduce((sum, line) => sum + asNumber(line.discount), 0));
  const afterLineDiscount = Math.max(0, subTotal - lineDiscount);
  const safeBillDiscount = clamp(asNumber(billDiscount), 0, afterLineDiscount);
  let taxableAmount = 0, cgst = 0, sgst = 0, igst = 0;
  const computed = lines.map((line, index) => {
    const gross = round(asNumber(line.quantity) * asNumber(line.rate));
    const base = Math.max(0, gross - asNumber(line.discount));
    const allocatedDiscount = index === lines.length - 1 && lines.length > 0
      ? Math.max(0, safeBillDiscount - computedDiscount(lines.slice(0, -1), afterLineDiscount, safeBillDiscount))
      : round(safeBillDiscount * (base / (afterLineDiscount || 1)));
    const taxable = Math.max(0, base - allocatedDiscount);
    const tax = round(taxable * asNumber(line.gstRate) / 100);
    taxableAmount += taxable;
    if (gstType === 'INTER_STATE') igst += tax;
    else { cgst += tax / 2; sgst += tax / 2; }
    return { ...line, gross, allocatedDiscount: round(allocatedDiscount), taxable: round(taxable), tax, amount: round(taxable + tax) };
  });
  taxableAmount = round(taxableAmount); cgst = round(cgst); sgst = round(sgst); igst = round(igst);
  const totalGst = round(cgst + sgst + igst);
  const beforeRound = round(taxableAmount + totalGst);
  const grandTotal = Math.round(beforeRound);
  return { subTotal, lineDiscount, billDiscount: round(safeBillDiscount), totalDiscount: round(lineDiscount + safeBillDiscount), taxableAmount, cgst, sgst, igst, totalGst, roundOff: round(grandTotal - beforeRound), grandTotal, lines: computed };
}
function computedDiscount(lines: BillLine[], totalBase: number, discount: number) {
  return lines.reduce((sum, line) => {
    const base = Math.max(0, line.quantity * line.rate - line.discount);
    return sum + round(discount * (base / (totalBase || 1)));
  }, 0);
}
export function transactionLines(items: TransactionItem[]): BillLine[] {
  return items.map((line) => ({
    itemId: getId(line.item) || line.itemId || line.id || line._id || '',
    name: line.item?.name || line.name || line.description || 'Item',
    hsnCode: line.item?.hsnCode || line.hsnCode || '', unit: line.item?.unit || line.unit || 'PCS',
    quantity: asNumber(line.quantity), rate: asNumber(line.rate), discount: asNumber(line.discount), gstRate: asNumber(line.gstRate, line.item?.gstRate || 0),
    custom: line.custom || line.isCustom, description: line.description, purchasePrice: line.purchasePrice,
  }));
}
export function transactionTotals(transaction: { items: TransactionItem[]; gstType: GstType; discount?: number; subTotal?: number; taxableAmount?: number; totalGst?: number; grandTotal?: number; totalAmount?: number }) {
  const calculated = calculateBill(transactionLines(transaction.items || []), transaction.gstType, transaction.discount || 0);
  return { ...calculated, grandTotal: asNumber(transaction.grandTotal ?? transaction.totalAmount, calculated.grandTotal) };
}

const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function belowThousand(value: number): string {
  if (value < 20) return ones[value];
  if (value < 100) return `${tens[Math.floor(value / 10)]} ${ones[value % 10]}`.trim();
  return `${ones[Math.floor(value / 100)]} Hundred${value % 100 ? ` ${belowThousand(value % 100)}` : ''}`;
}
export function amountInWords(value: number): string {
  const amount = Math.max(0, asNumber(value));
  let rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);
  if (rupees === 0 && paise === 0) return 'Zero Rupees Only';
  const parts: string[] = [];
  const crore = Math.floor(rupees / 10000000); rupees %= 10000000;
  const lakh = Math.floor(rupees / 100000); rupees %= 100000;
  const thousand = Math.floor(rupees / 1000); rupees %= 1000;
  if (crore) parts.push(`${belowThousand(crore)} Crore`);
  if (lakh) parts.push(`${belowThousand(lakh)} Lakh`);
  if (thousand) parts.push(`${belowThousand(thousand)} Thousand`);
  if (rupees) parts.push(belowThousand(rupees));
  let result = `${parts.length ? parts.join(' ') : 'Zero'} Rupees`;
  if (paise) result += ` and ${belowThousand(paise)} Paise`;
  return `${result} Only`;
}
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function queryString(params: Record<string, unknown>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  });
  const value = query.toString(); return value ? `?${value}` : '';
}
export function hasRole(role: string | undefined, allowed: string[]) { return allowed.includes((role || '').toUpperCase()); }
export function safeJsonParse<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try { return JSON.parse(value) as T; } catch { return fallback; }
}
