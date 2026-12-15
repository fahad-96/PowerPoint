import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { AppError } from "../utils/errors";
import { decimal as toDecimal } from "../utils/money";

function decimal(input: unknown): number {
  return toDecimal(input === null || input === undefined || input === "" ? "0" : String(input)).toNumber();
}

const newId = () => randomBytes(12).toString("hex");
const date = (value: unknown, fallback = new Date()): Date => {
  const result = new Date(value as string);
  return Number.isNaN(result.getTime()) ? fallback : result;
};
const value = <T extends string>(input: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(input as T) ? input as T : fallback;
const idMap = () => new Map<string, string>();
function mapped(map: Map<string, string>, oldId: unknown, label: string): string {
  const id = oldId ? map.get(String(oldId)) : undefined;
  if (!id) throw new AppError(`Backup contains a missing ${label} reference`, 422, "INVALID_BACKUP_REFERENCE");
  return id;
}
function optionalMapped(map: Map<string, string>, oldId: unknown): string | null {
  return oldId ? mapped(map, oldId, "related record") : null;
}
function remapFulfillments(history: unknown, documentIds: Map<string, string>, lineIds: Map<string, string>, documentLabel: string) {
  if (!Array.isArray(history)) return undefined;
  return history.map((entry: Record<string, any>) => ({
    ...entry,
    documentId: mapped(documentIds, entry.documentId, documentLabel),
    items: Array.isArray(entry.items) ? entry.items.map((line: Record<string, any>) => ({
      ...line, orderItemId: mapped(lineIds, line.orderItemId, "order fulfillment line"),
    })) : [],
  }));
}

export async function exportBackup(shopId: string) {
  const [shop, settings, items, customers, suppliers, sales, purchases, payments, expenses, salesOrders, purchaseOrders, users] = await Promise.all([
    prisma.shop.findUnique({ where: { id: shopId } }),
    prisma.settings.findUnique({ where: { shopId } }),
    prisma.item.findMany({ where: { shopId }, orderBy: { createdAt: "asc" } }),
    prisma.customer.findMany({ where: { shopId }, orderBy: { createdAt: "asc" } }),
    prisma.supplier.findMany({ where: { shopId }, orderBy: { createdAt: "asc" } }),
    prisma.sale.findMany({ where: { shopId }, include: { items: true }, orderBy: { invoiceDate: "asc" } }),
    prisma.purchase.findMany({ where: { shopId }, include: { items: true }, orderBy: { billDate: "asc" } }),
    prisma.payment.findMany({ where: { shopId }, orderBy: { paymentDate: "asc" } }),
    prisma.expense.findMany({ where: { shopId }, orderBy: { expenseDate: "asc" } }),
    prisma.salesOrder.findMany({ where: { shopId }, include: { items: true }, orderBy: { orderDate: "asc" } }),
    prisma.purchaseOrder.findMany({ where: { shopId }, include: { items: true }, orderBy: { orderDate: "asc" } }),
    prisma.user.findMany({ where: { shopId }, select: { id: true, name: true, email: true, phone: true, role: true, isActive: true, lastLoginAt: true, createdAt: true } }),
  ]);
  if (!shop) throw new AppError("Shop not found", 404, "SHOP_NOT_FOUND");
  return {
    version: 1,
    application: "electric-shop-backend",
    exportedAt: new Date(),
    shop,
    settings,
    items,
    customers,
    suppliers,
    sales,
    purchases,
    payments,
    expenses,
    salesOrders,
    purchaseOrders,
    users,
    notice: "User credentials are never exported. Existing users remain unchanged during restore.",
  };
}

interface BackupData {
  version?: number;
  shop?: Record<string, any>;
  settings?: Record<string, any> | null;
  items?: Record<string, any>[];
  customers?: Record<string, any>[];
  suppliers?: Record<string, any>[];
  sales?: Record<string, any>[];
  purchases?: Record<string, any>[];
  payments?: Record<string, any>[];
  expenses?: Record<string, any>[];
  salesOrders?: Record<string, any>[];
  purchaseOrders?: Record<string, any>[];
}

export async function importBackup(shopId: string, userId: string, backup: BackupData) {
  if (!backup || typeof backup !== "object" || !Array.isArray(backup.items) || !Array.isArray(backup.sales) || !Array.isArray(backup.purchases)) {
    throw new AppError("Invalid backup: items, sales and purchases arrays are required", 422, "INVALID_BACKUP");
  }
  if (backup.version !== undefined && backup.version !== 1) {
    throw new AppError("This backup version is not supported", 422, "UNSUPPORTED_BACKUP_VERSION");
  }
  const customers = backup.customers ?? [];
  const suppliers = backup.suppliers ?? [];
  const payments = backup.payments ?? [];
  const expenses = backup.expenses ?? [];
  const salesOrders = backup.salesOrders ?? [];
  const purchaseOrders = backup.purchaseOrders ?? [];

  return prisma.$transaction(async (tx) => {
    await tx.salesOrderItem.deleteMany({ where: { shopId } });
    await tx.purchaseOrderItem.deleteMany({ where: { shopId } });
    await tx.salesOrder.deleteMany({ where: { shopId } });
    await tx.purchaseOrder.deleteMany({ where: { shopId } });
    await tx.payment.deleteMany({ where: { shopId } });
    await tx.saleItem.deleteMany({ where: { shopId } });
    await tx.purchaseItem.deleteMany({ where: { shopId } });
    await tx.sale.deleteMany({ where: { shopId } });
    await tx.purchase.deleteMany({ where: { shopId } });
    await tx.expense.deleteMany({ where: { shopId } });
    await tx.barcodeAssignment.deleteMany({ where: { shopId } });
    await tx.item.deleteMany({ where: { shopId } });
    await tx.customer.deleteMany({ where: { shopId } });
    await tx.supplier.deleteMany({ where: { shopId } });
    await tx.settings.deleteMany({ where: { shopId } });

    const itemIds = idMap();
    const customerIds = idMap();
    const supplierIds = idMap();
    const saleIds = idMap();
    const purchaseIds = idMap();
    const salesOrderIds = idMap();
    const purchaseOrderIds = idMap();
    const salesOrderItemIds = idMap();
    const purchaseOrderItemIds = idMap();
    for (const item of backup.items!) itemIds.set(String(item.id), newId());
    for (const customer of customers) customerIds.set(String(customer.id), newId());
    for (const supplier of suppliers) supplierIds.set(String(supplier.id), newId());
    for (const sale of backup.sales!) saleIds.set(String(sale.id), newId());
    for (const purchase of backup.purchases!) purchaseIds.set(String(purchase.id), newId());
    for (const order of salesOrders) salesOrderIds.set(String(order.id), newId());
    for (const order of purchaseOrders) purchaseOrderIds.set(String(order.id), newId());
    for (const order of salesOrders) for (const line of order.items ?? []) salesOrderItemIds.set(String(line.id), newId());
    for (const order of purchaseOrders) for (const line of order.items ?? []) purchaseOrderItemIds.set(String(line.id), newId());

    if (backup.items!.length) await tx.item.createMany({
      data: backup.items!.map((item) => ({
        id: mapped(itemIds, item.id, "item"), shopId,
        name: String(item.name), sku: item.sku ?? null, barcode: item.barcode ?? null, brand: item.brand ?? null,
        description: item.description ?? null, category: item.category ?? null, location: item.location ?? null, hsnCode: item.hsnCode ?? null,
        unit: value(item.unit, ["NOS", "PCS", "KG", "GM", "MTR", "CM", "FEET", "BOX", "PACK", "SET", "LTR", "ML", "ROLL", "PAIR", "DOZEN", "BAG", "OTHER"] as const, "NOS"),
        purchasePrice: decimal(item.purchasePrice), sellingPrice: decimal(item.sellingPrice), wholesalePrice: decimal(item.wholesalePrice), mrp: item.mrp == null ? null : decimal(item.mrp),
        gstRate: decimal(item.gstRate), stock: decimal(item.stock), lowStockThreshold: decimal(item.lowStockThreshold),
        isActive: item.isActive !== false, createdAt: date(item.createdAt), updatedAt: date(item.updatedAt),
      })),
    });
    const barcodeAssignments = backup.items!.flatMap((item) => {
      const barcode = typeof item.barcode === "string" ? item.barcode.trim() : "";
      if (!barcode) return [];
      return [{ shopId, itemId: mapped(itemIds, item.id, "item"), barcodeKey: barcode.toLocaleLowerCase("en-US") }];
    });
    if (barcodeAssignments.length) await tx.barcodeAssignment.createMany({ data: barcodeAssignments });
    if (customers.length) await tx.customer.createMany({
      data: customers.map((customer) => ({
        id: mapped(customerIds, customer.id, "customer"), shopId, name: String(customer.name), phone: customer.phone ?? null,
        email: customer.email ?? null, gstin: customer.gstin ?? null, pan: customer.pan ?? null, notes: customer.notes ?? null, address: customer.address ?? null, city: customer.city ?? null,
        state: customer.state ?? null, stateCode: customer.stateCode ?? null, pincode: customer.pincode ?? null,
        openingBalance: decimal(customer.openingBalance), balance: decimal(customer.balance), creditLimit: decimal(customer.creditLimit),
        isActive: customer.isActive !== false, createdAt: date(customer.createdAt), updatedAt: date(customer.updatedAt),
      })),
    });
    if (suppliers.length) await tx.supplier.createMany({
      data: suppliers.map((supplier) => ({
        id: mapped(supplierIds, supplier.id, "supplier"), shopId, name: String(supplier.name), contactPerson: supplier.contactPerson ?? null,
        phone: supplier.phone ?? null, email: supplier.email ?? null, gstin: supplier.gstin ?? null, pan: supplier.pan ?? null, notes: supplier.notes ?? null, address: supplier.address ?? null,
        city: supplier.city ?? null, state: supplier.state ?? null, stateCode: supplier.stateCode ?? null, pincode: supplier.pincode ?? null,
        openingBalance: decimal(supplier.openingBalance), balance: decimal(supplier.balance), creditLimit: decimal(supplier.creditLimit),
        isActive: supplier.isActive !== false, createdAt: date(supplier.createdAt), updatedAt: date(supplier.updatedAt),
      })),
    });

    const saleLineRows: Prisma.SaleItemCreateManyInput[] = [];
    for (const sale of backup.sales!) {
      const id = mapped(saleIds, sale.id, "sale");
      await tx.sale.create({ data: {
        id, shopId, customerId: optionalMapped(customerIds, sale.customerId), createdById: userId,
        customerName: sale.customerId ? null : sale.customerName ?? null, customerPhone: sale.customerId ? null : sale.customerPhone ?? null,
        invoiceNumber: String(sale.invoiceNumber), invoiceSequence: Number(sale.invoiceSequence), invoiceDate: date(sale.invoiceDate), dueDate: sale.dueDate ? date(sale.dueDate) : null,
        gstType: value(sale.gstType, ["INTRA", "INTER"] as const, "INTRA"), paymentType: value(sale.paymentType, ["CASH", "CREDIT"] as const, "CREDIT"),
        paymentMode: sale.paymentMode ? value(sale.paymentMode, ["CASH", "UPI", "CARD", "BANK_TRANSFER", "CHEQUE", "ADJUSTMENT", "OTHER"] as const, "CASH") : null,
        status: value(sale.status, ["DRAFT", "COMPLETED", "CANCELLED"] as const, "COMPLETED"),
        paymentStatus: value(sale.paymentStatus, ["UNPAID", "PARTIAL", "PAID"] as const, "UNPAID"),
        subtotal: decimal(sale.subtotal), discount: decimal(sale.discount), orderDiscount: decimal(sale.orderDiscount), taxableAmount: decimal(sale.taxableAmount),
        cgstAmount: decimal(sale.cgstAmount), sgstAmount: decimal(sale.sgstAmount), igstAmount: decimal(sale.igstAmount), totalGst: decimal(sale.totalGst),
        roundOff: decimal(sale.roundOff), grandTotal: decimal(sale.grandTotal), paidAmount: decimal(sale.paidAmount), balanceAmount: decimal(sale.balanceAmount),
        notes: sale.notes ?? null, cancelledAt: sale.cancelledAt ? date(sale.cancelledAt) : null, createdAt: date(sale.createdAt), updatedAt: date(sale.updatedAt),
      } });
      for (const line of sale.items ?? []) saleLineRows.push({
        id: newId(), shopId, saleId: id, itemId: optionalMapped(itemIds, line.itemId), isCustom: line.isCustom === true,
        itemName: String(line.itemName), description: line.description ?? null, hsnCode: line.hsnCode ?? null,
        unit: value(line.unit, ["NOS", "PCS", "KG", "GM", "MTR", "CM", "FEET", "BOX", "PACK", "SET", "LTR", "ML", "ROLL", "PAIR", "DOZEN", "BAG", "OTHER"] as const, "NOS"),
        quantity: decimal(line.quantity), rate: decimal(line.rate), discount: decimal(line.discount), gstRate: decimal(line.gstRate), purchasePrice: decimal(line.purchasePrice),
        taxableAmount: decimal(line.taxableAmount), cgstAmount: decimal(line.cgstAmount), sgstAmount: decimal(line.sgstAmount), igstAmount: decimal(line.igstAmount), totalAmount: decimal(line.totalAmount),
      });
    }
    if (saleLineRows.length) await tx.saleItem.createMany({ data: saleLineRows });

    const purchaseLineRows: Prisma.PurchaseItemCreateManyInput[] = [];
    for (const purchase of backup.purchases!) {
      const id = mapped(purchaseIds, purchase.id, "purchase");
      await tx.purchase.create({ data: {
        id, shopId, supplierId: mapped(supplierIds, purchase.supplierId, "supplier"), createdById: userId,
        billNumber: String(purchase.billNumber), supplierBillNumber: purchase.supplierBillNumber ?? null, billSequence: Number(purchase.billSequence), billDate: date(purchase.billDate), dueDate: purchase.dueDate ? date(purchase.dueDate) : null,
        gstType: value(purchase.gstType, ["INTRA", "INTER"] as const, "INTRA"), paymentType: value(purchase.paymentType, ["CASH", "CREDIT"] as const, "CREDIT"),
        paymentMode: purchase.paymentMode ? value(purchase.paymentMode, ["CASH", "UPI", "CARD", "BANK_TRANSFER", "CHEQUE", "ADJUSTMENT", "OTHER"] as const, "CASH") : null,
        status: value(purchase.status, ["DRAFT", "COMPLETED", "CANCELLED"] as const, "COMPLETED"), paymentStatus: value(purchase.paymentStatus, ["UNPAID", "PARTIAL", "PAID"] as const, "UNPAID"),
        subtotal: decimal(purchase.subtotal), discount: decimal(purchase.discount), orderDiscount: decimal(purchase.orderDiscount), taxableAmount: decimal(purchase.taxableAmount),
        cgstAmount: decimal(purchase.cgstAmount), sgstAmount: decimal(purchase.sgstAmount), igstAmount: decimal(purchase.igstAmount), totalGst: decimal(purchase.totalGst),
        roundOff: decimal(purchase.roundOff), grandTotal: decimal(purchase.grandTotal), paidAmount: decimal(purchase.paidAmount), balanceAmount: decimal(purchase.balanceAmount),
        notes: purchase.notes ?? null, cancelledAt: purchase.cancelledAt ? date(purchase.cancelledAt) : null, createdAt: date(purchase.createdAt), updatedAt: date(purchase.updatedAt),
      } });
      for (const line of purchase.items ?? []) purchaseLineRows.push({
        id: newId(), shopId, purchaseId: id, itemId: mapped(itemIds, line.itemId, "item"), itemName: String(line.itemName), hsnCode: line.hsnCode ?? null,
        unit: value(line.unit, ["NOS", "PCS", "KG", "GM", "MTR", "CM", "FEET", "BOX", "PACK", "SET", "LTR", "ML", "ROLL", "PAIR", "DOZEN", "BAG", "OTHER"] as const, "NOS"),
        quantity: decimal(line.quantity), rate: decimal(line.rate), discount: decimal(line.discount), gstRate: decimal(line.gstRate),
        taxableAmount: decimal(line.taxableAmount), cgstAmount: decimal(line.cgstAmount), sgstAmount: decimal(line.sgstAmount), igstAmount: decimal(line.igstAmount), totalAmount: decimal(line.totalAmount),
      });
    }
    if (purchaseLineRows.length) await tx.purchaseItem.createMany({ data: purchaseLineRows });

    const salesOrderLineRows: Prisma.SalesOrderItemCreateManyInput[] = [];
    for (const order of salesOrders) {
      const id = mapped(salesOrderIds, order.id, "sales order");
      await tx.salesOrder.create({ data: {
        id, shopId, customerId: optionalMapped(customerIds, order.customerId), createdById: userId,
        orderNumber: String(order.orderNumber), sequence: Number(order.sequence), orderDate: date(order.orderDate), expectedDate: order.expectedDate ? date(order.expectedDate) : null,
        status: value(order.status, ["DRAFT", "CONFIRMED", "PARTIALLY_FULFILLED", "FULFILLED", "CANCELLED"] as const, "DRAFT"),
        gstType: value(order.gstType, ["INTRA", "INTER"] as const, "INTRA"),
        subtotal: decimal(order.subtotal), discount: decimal(order.discount), orderDiscount: decimal(order.orderDiscount), taxableAmount: decimal(order.taxableAmount),
        cgstAmount: decimal(order.cgstAmount), sgstAmount: decimal(order.sgstAmount), igstAmount: decimal(order.igstAmount), totalGst: decimal(order.totalGst), grandTotal: decimal(order.grandTotal),
        fulfilledDiscount: decimal(order.fulfilledDiscount), fulfillmentCount: Math.max(0, Math.floor(decimal(order.fulfillmentCount))),
        fulfillments: remapFulfillments(order.fulfillments, saleIds, salesOrderItemIds, "sales fulfillment document") as Prisma.InputJsonValue | undefined,
        notes: order.notes ?? null, convertedSaleId: optionalMapped(saleIds, order.convertedSaleId), createdAt: date(order.createdAt), updatedAt: date(order.updatedAt),
      } });
      for (const line of order.items ?? []) salesOrderLineRows.push({
        id: mapped(salesOrderItemIds, line.id, "sales order line"), shopId, orderId: id, itemId: optionalMapped(itemIds, line.itemId), itemName: String(line.itemName), hsnCode: line.hsnCode ?? null,
        unit: value(line.unit, ["NOS", "PCS", "KG", "GM", "MTR", "CM", "FEET", "BOX", "PACK", "SET", "LTR", "ML", "ROLL", "PAIR", "DOZEN", "BAG", "OTHER"] as const, "NOS"),
        quantity: decimal(line.quantity), fulfilledQuantity: decimal(line.fulfilledQuantity), rate: decimal(line.rate), discount: decimal(line.discount), fulfilledDiscount: decimal(line.fulfilledDiscount), gstRate: decimal(line.gstRate),
        taxableAmount: decimal(line.taxableAmount), cgstAmount: decimal(line.cgstAmount), sgstAmount: decimal(line.sgstAmount), igstAmount: decimal(line.igstAmount), totalAmount: decimal(line.totalAmount),
      });
    }
    if (salesOrderLineRows.length) await tx.salesOrderItem.createMany({ data: salesOrderLineRows });

    const purchaseOrderLineRows: Prisma.PurchaseOrderItemCreateManyInput[] = [];
    for (const order of purchaseOrders) {
      const id = mapped(purchaseOrderIds, order.id, "purchase order");
      await tx.purchaseOrder.create({ data: {
        id, shopId, supplierId: mapped(supplierIds, order.supplierId, "supplier"), createdById: userId,
        orderNumber: String(order.orderNumber), sequence: Number(order.sequence), orderDate: date(order.orderDate), expectedDate: order.expectedDate ? date(order.expectedDate) : null,
        status: value(order.status, ["DRAFT", "CONFIRMED", "PARTIALLY_FULFILLED", "FULFILLED", "CANCELLED"] as const, "DRAFT"),
        gstType: value(order.gstType, ["INTRA", "INTER"] as const, "INTRA"),
        subtotal: decimal(order.subtotal), discount: decimal(order.discount), orderDiscount: decimal(order.orderDiscount), taxableAmount: decimal(order.taxableAmount),
        cgstAmount: decimal(order.cgstAmount), sgstAmount: decimal(order.sgstAmount), igstAmount: decimal(order.igstAmount), totalGst: decimal(order.totalGst), grandTotal: decimal(order.grandTotal),
        fulfilledDiscount: decimal(order.fulfilledDiscount), fulfillmentCount: Math.max(0, Math.floor(decimal(order.fulfillmentCount))),
        fulfillments: remapFulfillments(order.fulfillments, purchaseIds, purchaseOrderItemIds, "purchase fulfillment document") as Prisma.InputJsonValue | undefined,
        notes: order.notes ?? null, convertedPurchaseId: optionalMapped(purchaseIds, order.convertedPurchaseId), createdAt: date(order.createdAt), updatedAt: date(order.updatedAt),
      } });
      for (const line of order.items ?? []) purchaseOrderLineRows.push({
        id: mapped(purchaseOrderItemIds, line.id, "purchase order line"), shopId, orderId: id, itemId: mapped(itemIds, line.itemId, "item"), itemName: String(line.itemName), hsnCode: line.hsnCode ?? null,
        unit: value(line.unit, ["NOS", "PCS", "KG", "GM", "MTR", "CM", "FEET", "BOX", "PACK", "SET", "LTR", "ML", "ROLL", "PAIR", "DOZEN", "BAG", "OTHER"] as const, "NOS"),
        quantity: decimal(line.quantity), fulfilledQuantity: decimal(line.fulfilledQuantity), rate: decimal(line.rate), discount: decimal(line.discount), fulfilledDiscount: decimal(line.fulfilledDiscount), gstRate: decimal(line.gstRate),
        taxableAmount: decimal(line.taxableAmount), cgstAmount: decimal(line.cgstAmount), sgstAmount: decimal(line.sgstAmount), igstAmount: decimal(line.igstAmount), totalAmount: decimal(line.totalAmount),
      });
    }
    if (purchaseOrderLineRows.length) await tx.purchaseOrderItem.createMany({ data: purchaseOrderLineRows });

    for (const payment of payments) {
      await tx.payment.create({ data: {
        id: newId(), shopId, createdById: userId, customerId: optionalMapped(customerIds, payment.customerId), supplierId: optionalMapped(supplierIds, payment.supplierId),
        saleId: optionalMapped(saleIds, payment.saleId), purchaseId: optionalMapped(purchaseIds, payment.purchaseId), paymentNumber: String(payment.paymentNumber), sequence: Number(payment.sequence),
        partyType: value(payment.partyType, ["CUSTOMER", "SUPPLIER"] as const, "CUSTOMER"), direction: value(payment.direction, ["RECEIPT", "PAYMENT", "ADJUSTMENT"] as const, "RECEIPT"),
        amount: decimal(payment.amount), paymentDate: date(payment.paymentDate), paymentMode: value(payment.paymentMode, ["CASH", "UPI", "CARD", "BANK_TRANSFER", "CHEQUE", "ADJUSTMENT", "OTHER"] as const, "CASH"),
        reference: payment.reference ?? null, notes: payment.notes ?? null, createdAt: date(payment.createdAt), updatedAt: date(payment.updatedAt),
      } });
    }
    if (expenses.length) await tx.expense.createMany({
      data: expenses.map((expense) => ({
        id: newId(), shopId, createdById: userId,
        category: value(expense.category, ["RENT", "SALARY", "UTILITIES", "ELECTRICITY", "INTERNET", "TRANSPORT", "MARKETING", "MAINTENANCE", "OFFICE_SUPPLIES", "PROFESSIONAL_FEES", "TAXES", "INSURANCE", "OTHER"] as const, "OTHER"),
        amount: decimal(expense.amount), expenseDate: date(expense.expenseDate), description: expense.description ?? null, vendor: expense.vendor ?? null,
        paymentMode: value(expense.paymentMode, ["CASH", "UPI", "CARD", "BANK_TRANSFER", "CHEQUE", "ADJUSTMENT", "OTHER"] as const, "CASH"), reference: expense.reference ?? null,
        createdAt: date(expense.createdAt), updatedAt: date(expense.updatedAt),
      })),
    });
    const settings = backup.settings;
    await tx.settings.create({ data: {
      shopId,
      currency: String(settings?.currency ?? "INR"), currencySymbol: String(settings?.currencySymbol ?? "₹"), defaultGstRate: decimal(settings?.defaultGstRate ?? 0),
      roundOff: settings?.roundOff !== false, lowStockAlert: settings?.lowStockAlert !== false, lowStockThreshold: decimal(settings?.lowStockThreshold ?? 5), invoiceFooter: settings?.invoiceFooter ?? null,
      termsAndConditions: settings?.termsAndConditions ?? null, autoBackup: settings?.autoBackup === true,
      backupFrequency: value(settings?.backupFrequency, ["DAILY", "WEEKLY", "MONTHLY", "MANUAL"] as const, "WEEKLY"), financialYearStart: Number(settings?.financialYearStart ?? 4),
    } });
    const shop = backup.shop ?? {};
    const invoiceSequence = Math.max(Number(shop.invoiceSequence ?? 0), ...backup.sales!.map((sale) => Number(sale.invoiceSequence) || 0), 0);
    const purchaseSequence = Math.max(Number(shop.purchaseSequence ?? 0), ...backup.purchases!.map((purchase) => Number(purchase.billSequence) || 0), 0);
    const paymentSequence = Math.max(Number(shop.paymentSequence ?? 0), ...payments.map((payment) => Number(payment.sequence) || 0), 0);
    const salesOrderSequence = Math.max(Number(shop.salesOrderSequence ?? 0), ...salesOrders.map((order) => Number(order.sequence) || 0), 0);
    const purchaseOrderSequence = Math.max(Number(shop.purchaseOrderSequence ?? 0), ...purchaseOrders.map((order) => Number(order.sequence) || 0), 0);
    await tx.shop.update({ where: { id: shopId }, data: {
      name: String(shop.name ?? "Restored Shop"), legalName: shop.legalName ?? null, pan: shop.pan ?? null, website: shop.website ?? null,
      bankName: shop.bankName ?? null, bankAccountName: shop.bankAccountName ?? null, bankAccountNumber: shop.bankAccountNumber ?? null,
      bankIfsc: shop.bankIfsc ?? null, bankBranch: shop.bankBranch ?? null, upiId: shop.upiId ?? null,
      email: shop.email ?? null, phone: shop.phone ?? null, gstin: shop.gstin ?? null,
      address: shop.address ?? null, city: shop.city ?? null, state: shop.state ?? null, stateCode: shop.stateCode ?? null, pincode: shop.pincode ?? null, logoUrl: shop.logoUrl ?? null, upiQrUrl: shop.upiQrUrl ?? null,
      invoicePrefix: String(shop.invoicePrefix ?? "INV"), purchasePrefix: String(shop.purchasePrefix ?? "PUR"), invoiceSequence, purchaseSequence, paymentSequence, salesOrderSequence, purchaseOrderSequence,
    } });
    return {
      restored: { items: backup.items!.length, customers: customers.length, suppliers: suppliers.length, sales: backup.sales!.length, purchases: backup.purchases!.length, payments: payments.length, expenses: expenses.length, salesOrders: salesOrders.length, purchaseOrders: purchaseOrders.length },
      usersChanged: false,
      message: "Backup restored successfully. Existing user accounts were preserved.",
    };
  }, { timeout: 120_000 });
}
