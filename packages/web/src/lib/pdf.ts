import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import type { Payment, Purchase, Sale, Shop } from './types';
import { amountInWords, formatDate, formatNumber, round, transactionTotals } from './utils';
import { API_URL } from './api';

type RGB = [number, number, number];
type FontStyle = 'normal' | 'bold';

const PAPER: RGB = [255, 255, 255];
const CREAM: RGB = [250, 246, 235];
const PALE_GOLD: RGB = [255, 248, 226];
const GOLD: RGB = [168, 124, 12];
const INK: RGB = [23, 19, 10];
const MUTED: RGB = [116, 108, 92];
const BORDER: RGB = [229, 224, 212];
const BORDER_WARM: RGB = [224, 216, 196];
const ALT_ROW: RGB = [252, 250, 245];

interface TextBlock {
  value: string;
  size: number;
  lineHeight: number;
  gap?: number;
  style?: FontStyle;
  color?: RGB;
}

interface PreparedBlock extends TextBlock {
  lines: string[];
}

function money(value?: number) { return formatNumber(round(value || 0)); }
function text(value?: string | null, fallback = '—') { return value?.trim() || fallback; }

function setFont(doc: jsPDF, style: FontStyle, size: number, color: RGB = INK) {
  doc.setFont('helvetica', style);
  doc.setFontSize(size);
  doc.setTextColor(...color);
}

function splitLines(doc: jsPDF, value: string, width: number): string[] {
  const lines = doc.splitTextToSize(value, Math.max(1, width)) as string[];
  return lines.length ? lines : [''];
}

function prepareBlocks(doc: jsPDF, blocks: TextBlock[], width: number): PreparedBlock[] {
  return blocks.map((block) => {
    setFont(doc, block.style || 'normal', block.size, block.color);
    return { ...block, lines: splitLines(doc, block.value, width) };
  });
}

function measureBlocks(blocks: PreparedBlock[]) {
  return blocks.reduce((height, block) => height + block.lines.length * block.lineHeight + (block.gap || 0), 0);
}

function drawBlocks(doc: jsPDF, blocks: PreparedBlock[], x: number, top: number) {
  let y = top;
  for (const block of blocks) {
    setFont(doc, block.style || 'normal', block.size, block.color);
    for (const line of block.lines) {
      doc.text(line, x, y + block.size);
      y += block.lineHeight;
    }
    y += block.gap || 0;
  }
  return y;
}

function fitText(doc: jsPDF, value: string, maxWidth: number) {
  if (doc.getTextWidth(value) <= maxWidth) return value;
  let low = 0, high = value.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (doc.getTextWidth(`${value.slice(0, middle)}…`) <= maxWidth) low = middle;
    else high = middle - 1;
  }
  return `${value.slice(0, low).trimEnd()}…`;
}

function absoluteLogo(url: string) {
  if (/^(data:|https?:\/\/)/i.test(url)) return url;
  if (typeof window !== 'undefined') return new URL(url, `${window.location.origin}/`).toString();
  try {
    const base = new URL(API_URL);
    return new URL(url, `${base.origin}/`).toString();
  } catch {
    return url;
  }
}

async function loadLogo(url: string | undefined, timeoutMs = 2500): Promise<{ data: string; format: 'PNG' | 'JPEG' } | null> {
  if (!url || typeof window === 'undefined') return null;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(absoluteLogo(url), { signal: controller.signal, mode: 'cors' });
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!/^image\/(png|jpeg|jpg)$/.test(blob.type) || blob.size > 3 * 1024 * 1024) return null;
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.onabort = reject;
      reader.readAsDataURL(blob);
    });
    return { data, format: blob.type === 'image/png' ? 'PNG' : 'JPEG' };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

function addressLines(shop?: Shop | null) {
  return [shop?.address, [shop?.city, shop?.state, shop?.pincode].filter(Boolean).join(', ')].filter(Boolean) as string[];
}

function drawLogo(doc: jsPDF, logo: { data: string; format: 'PNG' | 'JPEG' } | null, x: number, y: number, size: number) {
  if (!logo) return;
  try {
    const properties = doc.getImageProperties(logo.data);
    const scale = Math.min(size / properties.width, size / properties.height);
    const width = properties.width * scale;
    const height = properties.height * scale;
    doc.addImage(logo.data, logo.format, x + (size - width) / 2, y + (size - height) / 2, width, height, undefined, 'FAST');
  } catch {
    // A missing or unsupported image is omitted rather than replaced with a text monogram.
  }
}

export async function createInvoicePdf(sale: Sale, shop?: Shop | null): Promise<jsPDF> {
  // Use standard portrait A4 dimensions for both downloads and the print window.
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4', compress: true });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const right = pageWidth - margin;
  const width = right - margin;
  const ink: RGB = [23, 19, 10];
  const muted: RGB = [116, 108, 92];
  const rule: RGB = [224, 216, 196];
  const logo = (await loadLogo(shop?.logoUrl)) || (await loadLogo('/bill-logo.png'));
  const paymentQr = await loadLogo(shop?.upiQrUrl);
  const totals = transactionTotals(sale);
  const customer = sale.customer;
  const shopName = text(shop?.name, 'POWER POINT ELECTRICALS');
  const customerName = text(customer?.name || sale.customerName, 'Walk-in customer');
  const gstTreatment = round(totals.totalGst) === 0 ? 'No GST / zero rated' : sale.gstType === 'INTRA_STATE' ? 'CGST + SGST' : 'IGST';
  const addressOf = (address?: string, city?: string, state?: string, pin?: string): string[] => [address, [city, state].filter(Boolean).join(', '), pin ? `PIN: ${pin}` : ''].filter((line): line is string => Boolean(line));

  // Clean white invoice with a restrained gold rule and an open, editorial header.
  doc.setFillColor(...GOLD); doc.rect(0, 0, pageWidth, 2, 'F');
  const logoSize = 30;
  drawLogo(doc, logo, margin, 25, logoSize);
  const brandX = margin + 36;
  const titleWidth = 180;
  const titleX = right - titleWidth;
  const brandWidth = titleX - brandX - 16;
  setFont(doc, 'bold', 15.5, ink);
  doc.text(fitText(doc, shopName.toUpperCase(), brandWidth), brandX, 38);
  setFont(doc, 'normal', 7.8, MUTED);
  let headerY = 51;
  const fullAddress = addressLines(shop).join(', ');
  if (fullAddress) { doc.text(fitText(doc, fullAddress, brandWidth), brandX, headerY); headerY += 11; }
  const identityLines = [
    shop?.gstin ? `GSTIN: ${shop.gstin}` : '',
    [shop?.phone, shop?.email].filter(Boolean).join(' · '),
    shop?.pan ? `PAN: ${shop.pan}` : '',
  ].filter(Boolean);
  identityLines.forEach((line) => {
    doc.text(fitText(doc, line, brandWidth), brandX, headerY);
    headerY += 11;
  });
  setFont(doc, 'normal', 18, GOLD);
  doc.text('TAX INVOICE', right, 39, { align: 'right' });
  setFont(doc, 'bold', 9, ink);
  doc.text(fitText(doc, text(sale.invoiceNumber), titleWidth), right, 59, { align: 'right' });

  const headerBottom = Math.max(105, headerY + 4);
  doc.setDrawColor(...rule); doc.setLineWidth(0.65); doc.line(margin, headerBottom, right, headerBottom);

  const partyY = headerBottom + 16;
  const billWidth = width * 0.53;
  const detailsX = margin + width * 0.56;
  const detailCol = (right - detailsX) / 2;
  setFont(doc, 'bold', 7.4, GOLD); doc.text('BILLED TO', margin, partyY);
  setFont(doc, 'bold', 10.5, ink); doc.text(fitText(doc, customerName, billWidth), margin, partyY + 21);
  setFont(doc, 'normal', 8, MUTED);
  let billY = partyY + 40;
  const billLines = [
    ...addressOf(customer?.address, customer?.city, customer?.state, customer?.pincode),
    `GSTIN: ${text(customer?.gstin, 'Unregistered')}`,
    ...((customer?.phone || sale.customerPhone) ? [`Phone: ${customer?.phone || sale.customerPhone}`] : []),
    ...(customer?.pan ? [`PAN: ${customer.pan}`] : []),
  ];
  billLines.forEach((line) => {
    splitLines(doc, line, billWidth).forEach((wrapped) => { doc.text(wrapped, margin, billY); billY += 11; });
  });

  const detail = (label: string, value: string, x: number, y: number) => {
    setFont(doc, 'normal', 8, MUTED); doc.text(label, x, y);
    setFont(doc, 'bold', 8.8, ink); doc.text(fitText(doc, value, detailCol - 4), x, y + 17);
  };
  detail('Invoice date', formatDate(sale.invoiceDate), detailsX, partyY);
  detail('Due date', sale.dueDate ? formatDate(sale.dueDate) : '—', detailsX + detailCol, partyY);
  detail('Payment', text(sale.paymentMode || sale.paymentType, '—'), detailsX, partyY + 35);
  detail('GST treatment', gstTreatment, detailsX + detailCol, partyY + 35);
  const partyBottom = Math.max(billY, partyY + 75);
  const tableStartY = partyBottom + 6;

  const body = totals.lines.map((line) => {
    const discount = round(line.discount + line.allocatedDiscount);
    return [
      `${line.name}\n${line.unit}`,
      line.hsnCode || '—',
      formatNumber(line.quantity),
      `Rs. ${money(line.rate)}`,
      `Rs. ${money(discount)}`,
      `Rs. ${money(line.tax)}\n${formatNumber(line.gstRate)}%`,
      `Rs. ${money(line.amount)}`,
    ];
  });
  autoTable(doc, {
    startY: tableStartY,
    margin: { left: margin, right: margin, top: 38, bottom: 42 },
    head: [['DESCRIPTION', 'HSN', 'QTY', 'RATE', 'DISC.', 'GST', 'AMOUNT']],
    body,
    theme: 'plain',
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    styles: { font: 'helvetica', fontSize: 8, textColor: ink, cellPadding: { top: 10, bottom: 9, left: 3, right: 3 }, lineColor: rule, lineWidth: { bottom: 0.45 }, valign: 'middle', overflow: 'linebreak' },
    headStyles: { fillColor: PAPER, textColor: MUTED, fontStyle: 'bold', fontSize: 7.1, cellPadding: { top: 8, bottom: 9, left: 3, right: 3 }, lineColor: rule, lineWidth: { bottom: 0.55 } },
    columnStyles: {
      0: { cellWidth: width * .34, fontStyle: 'bold' },
      1: { cellWidth: width * .12, halign: 'left' },
      2: { cellWidth: width * .10, halign: 'center' },
      3: { cellWidth: width * .13, halign: 'right' },
      4: { cellWidth: width * .09, halign: 'right' },
      5: { cellWidth: width * .10, halign: 'right' },
      6: { cellWidth: width * .12, halign: 'right', fontStyle: 'bold' },
    },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? tableStartY;
  let summaryY = finalY + 20;
  const summaryRows = [
    { label: 'Gross subtotal', value: `Rs. ${money(totals.subTotal)}` },
    { label: 'Total discount', value: `-Rs. ${money(totals.totalDiscount)}` },
    { label: 'Taxable amount', value: `Rs. ${money(totals.taxableAmount)}` },
    ...(sale.gstType === 'INTRA_STATE'
      ? [{ label: 'CGST', value: `Rs. ${money(totals.cgst)}` }, { label: 'SGST', value: `Rs. ${money(totals.sgst)}` }]
      : [{ label: 'IGST', value: `Rs. ${money(totals.igst)}` }]),
    { label: 'Total GST', value: `Rs. ${money(totals.totalGst)}` },
    { label: 'Round off', value: `Rs. ${money(totals.roundOff)}` },
  ];
  const summaryWidth = 196;
  const summaryX = right - summaryWidth;
  const wordsWidth = width - summaryWidth - 20;
  const summaryHeight = summaryRows.length * 16 + 50;
  if (summaryY + summaryHeight > pageHeight - 5) { doc.addPage(); summaryY = 34; }

  setFont(doc, 'bold', 7.4, GOLD); doc.text('AMOUNT IN WORDS', margin, summaryY + 8);
  setFont(doc, 'bold', 9, ink);
  const words = splitLines(doc, amountInWords(totals.grandTotal), wordsWidth);
  words.forEach((line, index) => doc.text(line, margin, summaryY + 27 + index * 13));
  const footerText = shop?.invoiceFooter?.trim() || `Thank you for shopping with ${shopName}!`;
  setFont(doc, 'normal', 7.5, MUTED);
  splitLines(doc, footerText, wordsWidth).forEach((line, index) => doc.text(line, margin, summaryY + 53 + index * 11));

  const bankDetails = [
    ...(shop?.bankAccountName ? [`Account holder: ${shop.bankAccountName}`] : []),
    ...(shop?.bankAccountNumber ? [`Account number: ${shop.bankAccountNumber}`] : []),
    ...(shop?.bankName ? [`Bank: ${shop.bankName}`] : []),
    ...(shop?.bankBranch ? [`Branch: ${shop.bankBranch}`] : []),
    ...(shop?.bankIfsc ? [`IFSC code: ${shop.bankIfsc}`] : []),
    ...(shop?.upiId ? [`UPI ID: ${shop.upiId}`] : []),
  ];
  const bankX = margin;
  const bankWidth = 185;
  if (bankDetails.length) {
    setFont(doc, 'bold', 7.4, GOLD); doc.text('BANK DETAILS', bankX, summaryY + 75);
    bankDetails.forEach((line, index) => {
      setFont(doc, 'normal', 6.7, MUTED);
      doc.text(fitText(doc, line, bankWidth), bankX, summaryY + 87 + index * 9.5);
    });
  }
  const qrX = margin + 202;
  if (paymentQr) {
    setFont(doc, 'bold', 7.2, GOLD); doc.text('UPI QR', qrX + 22, summaryY + 75, { align: 'center' });
    drawLogo(doc, paymentQr, qrX, summaryY + 80, 44);
    setFont(doc, 'normal', 6.6, MUTED); doc.text('Scan to pay', qrX + 22, summaryY + 131, { align: 'center' });
  } else if (shop?.upiId) {
    setFont(doc, 'bold', 7.2, GOLD); doc.text('UPI', qrX + 22, summaryY + 84, { align: 'center' });
    setFont(doc, 'normal', 6.7, MUTED); doc.text(fitText(doc, shop.upiId, 74), qrX + 22, summaryY + 98, { align: 'center' });
  }

  summaryRows.forEach((row, index) => {
    const rowY = summaryY + 11 + index * 16;
    setFont(doc, 'normal', 8.1, MUTED); doc.text(row.label, summaryX, rowY);
    setFont(doc, 'normal', 8.2, ink); doc.text(row.value, right, rowY, { align: 'right' });
  });
  const grandY = summaryY + 14 + summaryRows.length * 16;
  doc.setFillColor(...GOLD); doc.roundedRect(summaryX, grandY - 12, summaryWidth, 30, 9, 9, 'F');
  setFont(doc, 'bold', 7.6, INK); doc.text('GRAND TOTAL', summaryX + 11, grandY + 7);
  setFont(doc, 'bold', 11, INK); doc.text(`Rs. ${money(totals.grandTotal)}`, right - 11, grandY + 7, { align: 'right' });
  const signatureY = grandY + 34;
  doc.setDrawColor(...rule); doc.setLineWidth(0.6); doc.line(summaryX + 30, signatureY, right, signatureY);
  setFont(doc, 'normal', 7.2, MUTED);
  doc.text(`Authorised signature for ${shopName}`, right, signatureY + 10, { align: 'right' });

  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);
    if (page > 1) {
      setFont(doc, 'bold', 8, ink); doc.text(shopName, margin, 24);
      setFont(doc, 'normal', 8, GOLD); doc.text(`TAX INVOICE  ·  ${text(sale.invoiceNumber)}`, right, 24, { align: 'right' });
      doc.setDrawColor(...rule); doc.setLineWidth(0.55); doc.line(margin, 32, right, 32);
    }
    if (page > 1) {
      setFont(doc, 'normal', 7.2, MUTED); doc.text('Computer generated invoice', margin, pageHeight - 19);
      doc.text(`Page ${page} of ${totalPages}`, right, pageHeight - 19, { align: 'right' });
    }
  }
  return doc;
}

export async function downloadInvoicePdf(sale: Sale, shop?: Shop | null) {
  const doc = await createInvoicePdf(sale, shop);
  doc.save(`${sale.invoiceNumber || 'tax-invoice'}.pdf`);
}

export async function createPurchasePdf(purchase: Purchase, shop?: Shop | null): Promise<jsPDF> {
  const totals = transactionTotals(purchase);
  return createTablePdf({
    title: 'PURCHASE BILL',
    subtitle: `${purchase.billNumber || purchase.supplierInvoiceNumber || 'Purchase'} · ${formatDate(purchase.invoiceDate)}`,
    shop,
    headers: ['DESCRIPTION', 'HSN', 'QTY', 'RATE', 'DISC.', 'GST', 'AMOUNT'],
    rows: totals.lines.map((line) => [
      `${line.name} (${line.unit})`, line.hsnCode || '—', formatNumber(line.quantity),
      `Rs. ${money(line.rate)}`, `Rs. ${money(line.discount + line.allocatedDiscount)}`,
      `Rs. ${money(line.tax)} (${formatNumber(line.gstRate)}%)`, `Rs. ${money(line.amount)}`,
    ]),
    summary: [
      ['Supplier', text(purchase.supplier?.name, 'Supplier')],
      ['Supplier invoice', text(purchase.supplierInvoiceNumber, purchase.billNumber)],
      ['Taxable amount', `Rs. ${money(totals.taxableAmount)}`],
      ['Total GST', `Rs. ${money(totals.totalGst)}`],
      ['Grand total', `Rs. ${money(totals.grandTotal)}`],
    ],
    filename: purchase.billNumber || 'purchase-bill',
  });
}

export async function downloadPurchasePdf(purchase: Purchase, shop?: Shop | null) {
  const doc = await createPurchasePdf(purchase, shop);
  downloadPdfDocument(doc, purchase.billNumber || 'purchase-bill');
}

export async function createPaymentReceiptPdf(payment: Payment, shop?: Shop | null): Promise<jsPDF> {
  const partyName = payment.customer?.name || payment.supplier?.name || 'Unallocated payment';
  const receiptNumber = payment.paymentNumber || `PAY-${payment.id.slice(-8).toUpperCase()}`;
  const isReceipt = payment.type === 'RECEIVED';
  return createTablePdf({
    title: isReceipt ? 'PAYMENT RECEIPT' : 'PAYMENT VOUCHER',
    subtitle: `${receiptNumber} · ${formatDate(payment.paymentDate)}`,
    shop,
    headers: ['DETAIL', 'INFORMATION'],
    rows: [
      ['Received from / Paid to', partyName],
      ['Payment date', formatDate(payment.paymentDate)],
      ['Payment method', payment.paymentMode.replace('_', ' ')],
      ['Reference', payment.reference || '—'],
      ['Against', payment.sale?.invoiceNumber || payment.purchase?.billNumber || 'General ledger'],
      ['Notes', payment.notes || '—'],
    ],
    summary: [[isReceipt ? 'AMOUNT RECEIVED' : 'AMOUNT PAID', `Rs. ${money(payment.amount)}`]],
    filename: receiptNumber,
  });
}

export async function downloadPaymentReceiptPdf(payment: Payment, shop?: Shop | null) {
  const doc = await createPaymentReceiptPdf(payment, shop);
  doc.save(`${(payment.paymentNumber || `PAY-${payment.id.slice(-8)}`).replace(/[\\/:*?"<>|]+/g, '-')}.pdf`);
}

export async function printPaymentReceiptPdf(payment: Payment, shop?: Shop | null) {
  const doc = await createPaymentReceiptPdf(payment, shop);
  const url = URL.createObjectURL(doc.output('blob'));
  const printWindow = window.open(url, '_blank');
  if (!printWindow) {
    doc.save(`${payment.paymentNumber || 'payment-receipt'}.pdf`);
    return;
  }
  printWindow.addEventListener('load', () => printWindow.print(), { once: true });
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export type WhatsAppPdfShareResult = 'shared' | 'downloaded' | 'cancelled';

export async function sharePdfViaWhatsApp(doc: jsPDF, filename: string, phone: string, message: string, target = window.open('about:blank', '_blank')): Promise<WhatsAppPdfShareResult> {
  const normalizedPhone = phone.replace(/\D/g, '').replace(/^0+/, '');
  if (normalizedPhone.length < 8 || normalizedPhone.length > 15) {
    target?.close();
    throw new Error('A valid customer or supplier phone number is required for WhatsApp sharing.');
  }
  const safeFilename = `${filename.replace(/[\\/:*?"<>|]+/g, '-').replace(/\.pdf$/i, '') || 'document'}.pdf`;
  const file = new File([doc.output('blob')], safeFilename, { type: 'application/pdf' });
  let supportsFileShare = false;
  try { supportsFileShare = typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [file] }); } catch { supportsFileShare = false; }
  if (supportsFileShare) {
    try {
      await navigator.share({ files: [file], title: safeFilename.replace(/\.pdf$/i, ''), text: message });
      target?.close();
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') { target?.close(); return 'cancelled'; }
    }
  }
  doc.save(safeFilename);
  if (target) target.location.href = whatsappContactUrl(phone, message);
  else window.location.assign(whatsappContactUrl(phone, message));
  return 'downloaded';
}

export async function sharePaymentReceiptViaWhatsApp(payment: Payment, shop?: Shop | null, recipient?: { name?: string; phone?: string }) {
  const receiptNumber = payment.paymentNumber || `PAY-${payment.id.slice(-8).toUpperCase()}`;
  const partyName = recipient?.name || payment.customer?.name || payment.supplier?.name || 'there';
  const phone = recipient?.phone || payment.customer?.phone || payment.supplier?.phone || '';
  if (phone.replace(/\D/g, '').replace(/^0+/, '').length < 8) throw new Error('Add a valid customer or supplier phone number before sharing this receipt on WhatsApp.');
  const target = window.open('about:blank', '_blank');
  const amount = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(payment.amount);
  const message = `Hello ${partyName}, here is the ${payment.type === 'RECEIVED' ? 'receipt' : 'payment voucher'} ${receiptNumber} for ${amount} dated ${formatDate(payment.paymentDate)}. Thank you — ${shop?.name || 'Power Point Electricals'}.`;
  try {
    const doc = await createPaymentReceiptPdf(payment, shop);
    return await sharePdfViaWhatsApp(doc, receiptNumber, phone, message, target);
  } catch (error) {
    target?.close();
    throw error;
  }
}

export interface TablePdfOptions {
  title: string;
  subtitle?: string;
  shop?: Shop | null;
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
  summary?: Array<[string, string]>;
  filename: string;
}

export async function createTablePdf({ title, subtitle, shop, headers, rows, summary = [] }: TablePdfOptions): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4', compress: true });
  const pageWidth = doc.internal.pageSize.getWidth(), pageHeight = doc.internal.pageSize.getHeight();
  const margin = 36, right = pageWidth - margin;
  doc.setFillColor(...GOLD); doc.rect(0, 0, pageWidth, 3, 'F');
  const logo = await loadLogo(shop?.logoUrl);
  drawLogo(doc, logo, margin, 20, 38);
  setFont(doc, 'bold', 12, INK); doc.text(fitText(doc, text(shop?.name, 'POWER POINT ELECTRICALS'), pageWidth - margin * 2 - 46), margin + 46, 35);
  setFont(doc, 'normal', 8, MUTED);
  const contact = [shop?.address, [shop?.city, shop?.state, shop?.pincode].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
  if (contact) doc.text(fitText(doc, contact, pageWidth - margin * 2 - 46), margin + 46, 49);
  doc.setDrawColor(...BORDER_WARM); doc.setLineWidth(.6); doc.line(margin, 68, right, 68);
  setFont(doc, 'bold', 17, GOLD); doc.text(fitText(doc, title, pageWidth - margin * 2), margin, 94);
  if (subtitle) { setFont(doc, 'normal', 8.5, MUTED); doc.text(fitText(doc, subtitle, pageWidth - margin * 2), margin, 109); }
  const summaryY = subtitle ? 130 : 118;
  if (summary.length) {
    summary.forEach(([label, value], index) => {
      const x = margin + index * ((pageWidth - margin * 2) / summary.length);
      setFont(doc, 'normal', 7.5, MUTED); doc.text(label, x, summaryY);
      setFont(doc, 'bold', 9, INK); doc.text(fitText(doc, value, (pageWidth - margin * 2) / summary.length - 8), x, summaryY + 14);
    });
  }
  const startY = summary.length ? summaryY + 32 : summaryY;
  autoTable(doc, {
    startY, margin: { left: margin, right: margin, top: 42, bottom: 36 },
    head: [headers], body: rows.map((row) => row.map((value) => String(value ?? '—'))),
    theme: 'plain', showHead: 'everyPage', rowPageBreak: 'avoid',
    styles: { font: 'helvetica', fontSize: 7.5, textColor: INK, cellPadding: 5, lineColor: BORDER, lineWidth: { bottom: .35 }, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: CREAM, textColor: MUTED, fontStyle: 'bold', fontSize: 7, lineColor: BORDER_WARM, lineWidth: { bottom: .6 } },
    alternateRowStyles: { fillColor: ALT_ROW },
  });
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page); doc.setDrawColor(...BORDER_WARM); doc.line(margin, pageHeight - 27, right, pageHeight - 27);
    setFont(doc, 'normal', 7, MUTED); doc.text(`${text(shop?.name, 'Power Point Electricals')} · Computer generated`, margin, pageHeight - 15);
    doc.text(`Page ${page} of ${totalPages}`, right, pageHeight - 15, { align: 'right' });
  }
  return doc;
}

export async function downloadTablePdf(options: TablePdfOptions) {
  const doc = await createTablePdf(options);
  doc.save(`${options.filename.replace(/[\\/:*?"<>|]+/g, '-').replace(/\.pdf$/i, '') || 'report'}.pdf`);
}

export function downloadPdfDocument(doc: jsPDF, filename: string) {
  doc.save(`${filename.replace(/[\\/:*?"<>|]+/g, '-').replace(/\.pdf$/i, '') || 'document'}.pdf`);
}

export function whatsappContactUrl(phone: string, message: string) {
  let normalized = phone.replace(/\D/g, '').replace(/^0+/, '');
  if (normalized.length === 10) normalized = `91${normalized}`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function emailDraftUrl(email: string, subject: string, body: string) {
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export async function printInvoicePdf(sale: Sale, shop?: Shop | null) {
  const doc = await createInvoicePdf(sale, shop);
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const printWindow = window.open(url, '_blank');
  if (!printWindow) {
    doc.save(`${sale.invoiceNumber || 'tax-invoice'}.pdf`);
    URL.revokeObjectURL(url);
    throw new Error('Your browser blocked the print window. The PDF was downloaded instead.');
  }
  printWindow.addEventListener('load', () => {
    printWindow.focus();
    printWindow.print();
  });
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function whatsappInvoiceUrl(sale: Sale, shop?: Shop | null) {
  const phone = (sale.customer?.phone || sale.customerPhone || '').replace(/\D/g, '').replace(/^0/, '');
  const total = sale.grandTotal ?? sale.totalAmount;
  const message = [`Asalamualaikum ${sale.customer?.name || sale.customerName || ''},`, '', `Invoice: ${sale.invoiceNumber}`, `Date: ${formatDate(sale.invoiceDate)}`, `Amount: Rs. ${formatNumber(total)}`, `Balance: Rs. ${formatNumber(sale.balanceAmount || 0)}`, '', `Thank you for shopping with ${shop?.name || 'us'}.`].join('\n');
  return whatsappContactUrl(phone, message);
}
