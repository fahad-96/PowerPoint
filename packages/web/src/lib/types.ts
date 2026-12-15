export type ID = string;
export type UserRole = 'ADMIN' | 'MANAGER' | 'STAFF' | string;
export type GstType = 'INTRA_STATE' | 'INTER_STATE';
export type PaymentType = 'CASH' | 'CREDIT';
export type PaymentMode = 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'CHEQUE' | 'OTHER';
export type TransactionStatus = 'DRAFT' | 'COMPLETED' | 'CANCELLED';
export type EntityStatus = 'ACTIVE' | 'INACTIVE';

export interface Entity { id: ID; _id?: ID; createdAt?: string; updatedAt?: string }
export interface Shop extends Entity {
  name: string; legalName?: string; email?: string; phone?: string; gstin?: string; pan?: string;
  address?: string; city?: string; state?: string; stateCode?: string; pincode?: string;
  logoUrl?: string; upiQrUrl?: string; website?: string; invoicePrefix?: string; invoiceFooter?: string;
  bankName?: string; bankAccountName?: string; bankAccountNumber?: string; bankIfsc?: string; bankBranch?: string; upiId?: string;
  currency?: string; lowStockThreshold?: number; defaultGstRate?: number;
}
export interface User extends Entity {
  name: string; email: string; phone?: string; role: UserRole; status?: EntityStatus;
  shopId?: ID; shop?: Shop; lastLoginAt?: string;
}
export interface AuthData { token: string; user: User; shop: Shop }
export interface Category extends Entity { name: string; description?: string }
export interface Brand extends Entity { name: string; description?: string }

export interface Item extends Entity {
  name: string; sku?: string; barcode?: string; description?: string; hsnCode?: string;
  unit: string; purchasePrice: number; sellingPrice: number; mrp?: number; wholesalePrice?: number;
  gstRate: number; stock: number; minStock?: number; lowStockThreshold?: number;
  status: EntityStatus; categoryId?: ID; brandId?: ID; category?: Category | string; brand?: Brand | string;
  supplierId?: ID; location?: string;
}
export interface Customer extends Entity {
  name: string; phone: string; email?: string; gstin?: string; pan?: string; address?: string;
  city?: string; state?: string; stateCode?: string; pincode?: string;
  openingBalance?: number; balance?: number; outstandingBalance?: number; creditLimit?: number;
  status: EntityStatus; notes?: string;
}
export interface Supplier extends Entity {
  name: string; contactPerson?: string; phone: string; email?: string; gstin?: string; pan?: string;
  address?: string; city?: string; state?: string; stateCode?: string; pincode?: string;
  openingBalance?: number; balance?: number; outstandingBalance?: number;
  status: EntityStatus; notes?: string;
}
export interface TransactionItem {
  id?: ID; _id?: ID; itemId?: ID; item?: Item; name?: string; description?: string; hsnCode?: string;
  unit?: string; quantity: number; rate: number; discount?: number; gstRate?: number;
  amount?: number; taxableAmount?: number; totalAmount?: number; purchasePrice?: number; custom?: boolean; isCustom?: boolean;
}
export interface Payment extends Entity {
  paymentNumber?: string; type: 'RECEIVED' | 'PAID'; amount: number; paymentDate: string;
  paymentMode: PaymentMode; reference?: string; notes?: string;
  customerId?: ID; supplierId?: ID; saleId?: ID; purchaseId?: ID;
  customer?: Customer; supplier?: Supplier; sale?: Sale; purchase?: Purchase;
}
export interface CashBookEntry extends Entity {
  date: string;
  direction: 'RECEIPT' | 'PAYMENT';
  kind: 'TRANSACTION' | 'EXPENSE';
  paymentMode: PaymentMode;
  particulars: string;
  reference?: string;
  amount: number;
  movementBalance: number;
}
export interface CashBookReport {
  period: { startDate: string | null; endDate: string | null };
  basis: string;
  entries: CashBookEntry[];
  totals: { receipts: number; payments: number; netMovement: number; count: number };
}
export interface Sale extends Entity {
  invoiceNumber: string; invoiceDate: string; dueDate?: string; customerId?: ID; customer?: Customer;
  customerName?: string; customerPhone?: string; gstType: GstType; paymentType: PaymentType;
  paymentMode?: PaymentMode; status: TransactionStatus; items: TransactionItem[];
  subTotal?: number; discount?: number; totalDiscount?: number; taxableAmount?: number;
  cgst?: number; sgst?: number; igst?: number; totalGst?: number; roundOff?: number;
  totalAmount: number; grandTotal?: number; paidAmount?: number; balanceAmount?: number;
  notes?: string; payments?: Payment[]; createdBy?: User | string; grossProfit?: number;
}
export interface Purchase extends Entity {
  billNumber: string; purchaseNumber?: string; supplierInvoiceNumber?: string; invoiceDate: string; dueDate?: string;
  supplierId: ID; supplier?: Supplier; gstType: GstType; paymentType: PaymentType;
  paymentMode?: PaymentMode; status: TransactionStatus; items: TransactionItem[];
  subTotal?: number; discount?: number; totalDiscount?: number; taxableAmount?: number;
  cgst?: number; sgst?: number; igst?: number; totalGst?: number; roundOff?: number;
  totalAmount: number; grandTotal?: number; paidAmount?: number; balanceAmount?: number;
  notes?: string; payments?: Payment[];
}
export interface Expense extends Entity {
  expenseNumber?: string; title: string; category: string; amount: number; expenseDate: string;
  vendor?: string; paymentMode: PaymentMode; reference?: string; notes?: string;
  status?: 'PAID' | 'PENDING' | 'CANCELLED';
}
export interface Paginated<T> { items: T[]; total: number; page: number; limit: number; totalPages: number }
export interface ListParams { page?: number; limit?: number; search?: string; status?: string; [key: string]: string | number | boolean | undefined }

export interface SalePayload {
  customerId?: ID | null; customerName?: string; customerPhone?: string; invoiceDate: string; dueDate?: string; gstType: GstType; paymentType: PaymentType;
  paymentMode?: PaymentMode; paidAmount?: number; discount?: number; notes?: string;
  status?: TransactionStatus; items: Array<{ itemId?: ID; custom?: boolean; name?: string; description?: string; hsnCode?: string; unit?: string; purchasePrice?: number; quantity: number; rate: number; discount?: number; gstRate?: number }>;
}
export interface PurchasePayload {
  supplierId: ID; billNumber?: string; supplierInvoiceNumber?: string; invoiceDate: string; dueDate?: string;
  gstType: GstType; paymentType: PaymentType; paymentMode?: PaymentMode; paidAmount?: number;
  discount?: number; notes?: string; status?: TransactionStatus;
  items: Array<{ itemId: ID; quantity: number; rate: number; discount?: number; gstRate?: number }>;
}
export interface PaymentPayload {
  type: 'RECEIVED' | 'PAID'; amount: number; paymentDate: string; paymentMode: PaymentMode;
  reference?: string; notes?: string; customerId?: ID; supplierId?: ID; saleId?: ID; purchaseId?: ID;
}
export interface DashboardData {
  todaySales?: number; todayPurchases?: number; todayProfit?: number; monthlyRevenue?: number;
  monthlyProfit?: number; totalReceivables?: number; totalPayables?: number; totalCustomers?: number;
  totalItems?: number; lowStockCount?: number; salesCount?: number; expenses?: number;
  revenueSeries?: Array<{ label: string; revenue: number; profit?: number; expenses?: number }>;
  recentSales?: Sale[]; recentPurchases?: Purchase[]; lowStockItems?: Item[]; topItems?: Array<{ item?: Item; name: string; quantity: number; revenue: number }>;
}
export interface StockReportRow { item: Item; openingStock?: number; stockIn?: number; stockOut?: number; closingStock: number; stockValue: number; retailValue?: number }
export interface StockValuationData {
  items: StockReportRow[];
  totalItems: number;
  totalStockValue: number;
  totalRetailValue: number;
  lowStockCount: number;
}
export interface TradeAnalyticsSide {
  totals: { documents: number; value: number; taxable: number; tax: number; paid: number; outstanding: number };
  parties: Array<{ name: string; documents: number; value: number; outstanding: number }>;
  items: Array<{ name: string; quantity: number; value: number }>;
}
export interface SalesPurchaseAnalytics {
  period: { startDate: string | null; endDate: string | null };
  sales: TradeAnalyticsSide;
  purchases: TradeAnalyticsSide;
  basis: string;
}
export interface DayBookEntry extends Entity {
  date: string;
  type: 'SALE' | 'PURCHASE' | 'RECEIPT' | 'PAYMENT' | 'EXPENSE' | 'ADJUSTMENT';
  reference?: string;
  party: string;
  paymentMode?: PaymentMode | null;
  amount: number;
}
export interface DayBookReport {
  period: { startDate: string | null; endDate: string | null };
  basis: string;
  entries: DayBookEntry[];
  totals: Record<string, number>;
}
export interface StockMovementEntry extends Entity {
  date: string; direction: 'IN' | 'OUT'; source: 'PURCHASE' | 'SALE'; reference: string; party: string;
  itemId: ID; itemName: string; sku?: string | null; barcode?: string | null; unit: string; quantity: number;
}
export interface StockMovementReport {
  period: { startDate: string | null; endDate: string | null }; basis: string; entries: StockMovementEntry[];
  totals: { stockIn: number; stockOut: number; netMovement: number; count: number };
}
export interface ProfitLossData {
  revenue: number; costOfGoodsSold: number; grossProfit: number; expenses: number; netProfit: number;
  otherIncome?: number; expenseBreakdown?: Array<{ category: string; amount: number }>;
}
export interface GstReportRow {
  gstin?: string; partyName: string; invoiceNumber: string; invoiceDate: string; invoiceValue: number;
  taxableAmount: number; gstRate: number; cgst: number; sgst: number; igst: number; placeOfSupply?: string;
}
export interface Gstr3bData {
  outwardTaxable: number; outwardTax: number; inwardTaxable: number; inputTaxCredit: number;
  cgst: number; sgst: number; igst: number; netTaxPayable: number;
}
export interface AppNotification { id: string; title: string; message?: string; type: 'success' | 'error' | 'warning' | 'info'; createdAt: number }
