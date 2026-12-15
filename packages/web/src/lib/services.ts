import api, { setCsrfToken } from './api';
import axios from 'axios';
import { matchesSearch, queryString } from './utils';
import type {
  AuthData, CashBookReport, Customer, DashboardData, DayBookReport, Expense, GstReportRow, Gstr3bData, Item, ListParams,
  Paginated, Payment, PaymentPayload, ProfitLossData, Purchase, PurchasePayload, Sale,
  SalePayload, SalesPurchaseAnalytics, Shop, StockMovementReport, StockReportRow, StockValuationData, Supplier, User,
} from './types';

type Raw = Record<string, any>;
type Normalizer<T> = (value: Raw) => T;
const r2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
const unwrap = <T>(value: Raw, key?: string): T => (key && value?.[key] !== undefined ? value[key] : value) as T;

function normalizeShop(value: Raw = {}): Shop {
  const settings = value.settings || {};
  return {
    ...value,
    defaultGstRate: value.defaultGstRate ?? settings.defaultGstRate,
    lowStockThreshold: value.lowStockThreshold ?? settings.lowStockThreshold,
    invoiceFooter: value.invoiceFooter ?? settings.invoiceFooter,
  } as Shop;
}

function normalizeUser(value: Raw = {}): User {
  const { shop, ...user } = value;
  return {
    ...user,
    role: user.role === 'OWNER' ? 'ADMIN' : user.role,
    status: user.status ?? (user.isActive === undefined ? 'ACTIVE' : user.isActive ? 'ACTIVE' : 'INACTIVE'),
    ...(shop ? { shop: normalizeShop(shop) } : {}),
  } as User;
}

function normalizeItem(value: Raw = {}): Item {
  return {
    ...value,
    minStock: value.minStock ?? value.lowStockThreshold ?? 0,
    status: value.status ?? (value.isActive === false ? 'INACTIVE' : 'ACTIVE'),
  } as Item;
}

function normalizeParty<T extends Customer | Supplier>(value: Raw = {}): T {
  return {
    ...value,
    outstandingBalance: value.outstandingBalance ?? value.balance ?? 0,
    status: value.status ?? (value.isActive === false ? 'INACTIVE' : 'ACTIVE'),
  } as T;
}

function normalizePayment(value: Raw = {}): Payment {
  return {
    ...value,
    customer: value.customer ? normalizeParty<Customer>(value.customer) : undefined,
    supplier: value.supplier ? normalizeParty<Supplier>(value.supplier) : undefined,
    type: value.direction === 'PAYMENT' ? 'PAID' : value.direction === 'RECEIPT' ? 'RECEIVED' : value.type || 'RECEIVED',
  } as Payment;
}

function normalizeLine(value: Raw = {}) {
  const item = value.item ? normalizeItem({ ...value.item, hsnCode: value.item.hsnCode ?? value.hsnCode, unit: value.item.unit ?? value.unit }) : undefined;
  return {
    ...value,
    itemId: value.itemId ?? (value.isCustom ? value.id : value.itemId),
    name: value.name ?? value.itemName ?? item?.name,
    custom: value.custom ?? value.isCustom ?? false,
    discount: value.discount ?? value.lineDiscount ?? 0,
    item,
  };
}

function normalizeSale(value: Raw = {}): Sale {
  return {
    ...value,
    customer: value.customer ? normalizeParty<Customer>(value.customer) : undefined,
    createdBy: value.createdBy ? normalizeUser(value.createdBy) : undefined,
    gstType: value.gstType === 'INTRA' ? 'INTRA_STATE' : value.gstType === 'INTER' ? 'INTER_STATE' : value.gstType,
    items: (value.items || []).map(normalizeLine),
    payments: (value.payments || []).map(normalizePayment),
    subTotal: value.subTotal ?? value.subtotal ?? 0,
    discount: value.orderDiscount ?? 0,
    totalDiscount: value.totalDiscount ?? value.discount ?? 0,
    cgst: value.cgst ?? value.cgstAmount ?? 0,
    sgst: value.sgst ?? value.sgstAmount ?? 0,
    igst: value.igst ?? value.igstAmount ?? 0,
    totalAmount: value.totalAmount ?? value.grandTotal ?? 0,
    grandTotal: value.grandTotal ?? value.totalAmount ?? 0,
  } as Sale;
}

function normalizePurchase(value: Raw = {}): Purchase {
  return {
    ...value,
    supplier: value.supplier ? normalizeParty<Supplier>(value.supplier) : undefined,
    gstType: value.gstType === 'INTRA' ? 'INTRA_STATE' : value.gstType === 'INTER' ? 'INTER_STATE' : value.gstType,
    invoiceDate: value.invoiceDate ?? value.billDate,
    supplierInvoiceNumber: value.supplierInvoiceNumber ?? value.supplierBillNumber,
    items: (value.items || []).map(normalizeLine),
    payments: (value.payments || []).map(normalizePayment),
    subTotal: value.subTotal ?? value.subtotal ?? 0,
    discount: value.orderDiscount ?? 0,
    totalDiscount: value.totalDiscount ?? value.discount ?? 0,
    cgst: value.cgst ?? value.cgstAmount ?? 0,
    sgst: value.sgst ?? value.sgstAmount ?? 0,
    igst: value.igst ?? value.igstAmount ?? 0,
    totalAmount: value.totalAmount ?? value.grandTotal ?? 0,
    grandTotal: value.grandTotal ?? value.totalAmount ?? 0,
  } as Purchase;
}

function normalizeExpense(value: Raw = {}): Expense {
  return {
    ...value,
    title: value.title ?? value.description ?? value.category,
    notes: value.notes ?? value.description,
    status: value.status ?? 'PAID',
  } as Expense;
}

function normalizeParams(params: ListParams | Record<string, unknown> = {}, entityStatus = false) {
  const output: Raw = { ...params };
  if (output.from !== undefined) { output.startDate = output.from; delete output.from; }
  if (output.to !== undefined) { output.endDate = output.to; delete output.to; }
  if (entityStatus && output.status) {
    output.isActive = output.status === 'ACTIVE';
    delete output.status;
  }
  if (output.payment) {
    output.paymentType = output.payment;
    delete output.payment;
  }
  return output;
}

function cleanPayload(payload: unknown): Raw {
  const output: Raw = {};
  for (const [key, value] of Object.entries((payload || {}) as Raw)) {
    if (value !== undefined) output[key] = value === '' ? null : value;
  }
  return output;
}

function entityPayload(payload: unknown): Raw {
  const output = cleanPayload(payload);
  if (output.status) {
    output.isActive = output.status === 'ACTIVE';
    delete output.status;
  }
  if (output.minStock !== undefined && output.lowStockThreshold === undefined) output.lowStockThreshold = output.minStock;
  delete output.minStock;
  return output;
}

function salePayload(payload: Partial<SalePayload>): Raw {
  const output = cleanPayload(payload);
  if (output.gstType) output.gstType = output.gstType === 'INTRA_STATE' ? 'INTRA' : 'INTER';
  return output;
}

function purchasePayload(payload: Partial<PurchasePayload>): Raw {
  const output = cleanPayload(payload);
  if (output.gstType) output.gstType = output.gstType === 'INTRA_STATE' ? 'INTRA' : 'INTER';
  if (output.invoiceDate !== undefined) { output.billDate = output.invoiceDate; delete output.invoiceDate; }
  const supplierBillNumber = output.supplierInvoiceNumber ?? output.billNumber;
  if (supplierBillNumber !== undefined) output.supplierBillNumber = supplierBillNumber;
  delete output.supplierInvoiceNumber;
  delete output.billNumber;
  return output;
}

function paymentPayload(payload: Partial<PaymentPayload>): Raw {
  const output = cleanPayload(payload);
  const received = output.type === 'RECEIVED';
  output.direction = received ? 'RECEIPT' : 'PAYMENT';
  output.partyType = received ? 'CUSTOMER' : 'SUPPLIER';
  delete output.type;
  return output;
}

function expensePayload(payload: unknown): Raw {
  const output = cleanPayload(payload);
  if (output.title && !output.description) output.description = output.title;
  const categories: Raw = { SHOP_RENT: 'RENT', PROFESSIONAL: 'PROFESSIONAL_FEES', OFFICE: 'OFFICE_SUPPLIES' };
  if (output.category) output.category = categories[output.category] || output.category;
  delete output.title;
  delete output.notes;
  delete output.status;
  delete output.expenseNumber;
  return output;
}

function userPayload(payload: unknown): Raw {
  const output = entityPayload(payload);
  if (output.role === 'ADMIN') output.role = 'OWNER';
  return output;
}

async function listResource<T>(endpoint: string, params: ListParams = {}, normalizer: Normalizer<T>, entityStatus = false): Promise<Paginated<T>> {
  const { data } = await api.get<Paginated<Raw> | Raw[]>(`${endpoint}${queryString(normalizeParams(params, entityStatus))}`);
  const page = params.page || 1, limit = params.limit || 20;
  if (Array.isArray(data)) {
    return { items: data.map(normalizer), total: data.length, page, limit, totalPages: Math.max(1, Math.ceil(data.length / limit)) };
  }
  const items = Array.isArray(data.items) ? data.items.map(normalizer) : [];
  const total = data.total ?? items.length, actualPage = data.page ?? page, actualLimit = data.limit ?? limit;
  return { items, total, page: actualPage, limit: actualLimit, totalPages: data.totalPages ?? Math.max(1, Math.ceil(total / actualLimit)) };
}

function crud<T, C = Partial<T>, U = Partial<T>>(
  endpoint: string,
  key: string,
  normalizer: Normalizer<T>,
  prepare: (payload: unknown) => Raw = entityPayload,
) {
  return {
    list: (params?: ListParams) => listResource(endpoint, params, normalizer, true),
    get: async (id: string) => normalizer(unwrap<Raw>((await api.get<Raw>(`${endpoint}/${id}`)).data, key)),
    create: async (payload: C) => normalizer(unwrap<Raw>((await api.post<Raw>(endpoint, prepare(payload))).data, key)),
    update: async (id: string, payload: U) => normalizer(unwrap<Raw>((await api.patch<Raw>(`${endpoint}/${id}`, prepare(payload))).data, key)),
    remove: async (id: string) => unwrap<T>((await api.delete<Raw>(`${endpoint}/${id}`)).data),
  };
}

export const authService = {
  requestPasswordReset: async (email: string) => (await api.post<{ message: string }>('/auth/forgot-password', { email })).data,
  resetPassword: async (payload: { token: string; newPassword: string }) => (await api.post<{ message: string }>('/auth/reset-password', payload)).data,
  login: async (payload: { email: string; password: string; rememberMe?: boolean }): Promise<AuthData> => {
    const data = (await api.post<Raw>('/auth/login', payload)).data;
    setCsrfToken(data.csrfToken || null);
    return { token: 'cookie-session', user: normalizeUser(data.user), shop: normalizeShop(data.shop) };
  },
  register: async (payload: { name: string; shopName: string; email: string; phone: string; password: string; gstin?: string }): Promise<AuthData> => {
    const data = (await api.post<Raw>('/auth/register', cleanPayload(payload))).data;
    setCsrfToken(data.csrfToken || null);
    return { token: 'cookie-session', user: normalizeUser(data.user), shop: normalizeShop(data.shop) };
  },
  me: async (): Promise<AuthData> => {
    const data = (await api.get<Raw>('/auth/me')).data;
    setCsrfToken(data.csrfToken || null);
    const user = normalizeUser(data.user);
    return { token: 'cookie-session', user, shop: normalizeShop(data.shop || data.user?.shop || user.shop) };
  },
  updateProfile: async (payload: Partial<User>) => normalizeUser(unwrap<Raw>((await api.patch<Raw>('/auth/profile', userPayload(payload))).data, 'user')),
  changePassword: async (payload: { currentPassword: string; newPassword: string }) => (await api.post<{ message: string }>('/auth/change-password', payload)).data,
  sessions: async () => (await api.get<{ sessions: Array<{ id: string; deviceName?: string; userAgent?: string; createdAt: string; lastUsedAt?: string; expiresAt: string; isCurrent: boolean; locationLatitude?: number | null; locationLongitude?: number | null; locationAccuracy?: number | null; locationUpdatedAt?: string | null }> }>('/auth/sessions')).data.sessions,
  shareSessionLocation: async (payload: { latitude: number; longitude: number; accuracy?: number }) => (await api.post<{ message: string }>('/auth/sessions/location', payload)).data,
  revokeSession: async (id: string) => (await api.delete<{ message: string }>(`/auth/sessions/${id}`)).data,
  revokeAllSessions: async () => (await api.post<{ message: string }>('/auth/sessions/revoke-all')).data,
  logout: async () => { const result = (await api.post<{ message: string }>('/auth/logout')).data; setCsrfToken(null); return result; },
};

const itemCrud = crud<Item>('/items', 'item', normalizeItem);
export const itemService = {
  ...itemCrud,
  findByBarcode: async (barcode: string) => {
    try { return normalizeItem(unwrap<Raw>((await api.get<Raw>('/items/barcode/' + encodeURIComponent(barcode))).data, 'item')); }
    catch (error) { if (axios.isAxiosError(error) && error.response?.status === 404) return null; throw error; }
  },
  categories: async () => {
    const data = (await api.get<{ categories: string[] }>('/items/categories')).data;
    return data.categories || [];
  },
  suggestHsn: async (hsnCode: string) => (await api.get<{ hsnCode: string; gstRate: number; description: string; source: string }>(`/items/hsn-suggestion/${encodeURIComponent(hsnCode)}`)).data,
};
export const customerService = crud<Customer>('/customers', 'customer', normalizeParty<Customer>);
export const supplierService = crud<Supplier>('/suppliers', 'supplier', normalizeParty<Supplier>);
export const expenseService = crud<Expense>('/expenses', 'expense', normalizeExpense, expensePayload);

export const paymentService = {
  list: (params?: ListParams) => {
    const normalized = normalizeParams(params);
    if (normalized.type) {
      normalized.direction = normalized.type === 'RECEIVED' ? 'RECEIPT' : 'PAYMENT';
      delete normalized.type;
    }
    return listResource('/payments', normalized, normalizePayment);
  },
  get: async (id: string) => normalizePayment(unwrap<Raw>((await api.get<Raw>(`/payments/${id}`)).data, 'payment')),
  create: async (payload: PaymentPayload) => normalizePayment(unwrap<Raw>((await api.post<Raw>('/payments', paymentPayload(payload))).data, 'payment')),
  update: async (id: string, payload: Partial<PaymentPayload>) => normalizePayment(unwrap<Raw>((await api.patch<Raw>(`/payments/${id}`, paymentPayload(payload))).data, 'payment')),
  remove: async (id: string) => (await api.delete<Raw>(`/payments/${id}`)).data,
};

export const saleService = {
  list: (params?: ListParams) => listResource('/sales', params, normalizeSale),
  get: async (id: string) => normalizeSale(unwrap<Raw>((await api.get<Raw>(`/sales/${id}`)).data, 'sale')),
  create: async (payload: SalePayload) => normalizeSale(unwrap<Raw>((await api.post<Raw>('/sales', salePayload(payload))).data, 'sale')),
  update: async (id: string, payload: Partial<SalePayload>) => normalizeSale(unwrap<Raw>((await api.patch<Raw>(`/sales/${id}`, salePayload(payload))).data, 'sale')),
  remove: async (id: string) => normalizeSale(unwrap<Raw>((await api.delete<Raw>(`/sales/${id}`)).data, 'sale')),
  cancel: async (id: string, reason?: string) => normalizeSale(unwrap<Raw>((await api.patch<Raw>(`/sales/${id}/cancel`, { reason })).data, 'sale')),
  payments: async (id: string) => {
    const data = (await api.get<Raw>(`/sales/${id}/payments`)).data;
    return (Array.isArray(data) ? data : data.items || data.payments || []).map(normalizePayment) as Payment[];
  },
};

export const purchaseService = {
  list: (params?: ListParams) => listResource('/purchases', params, normalizePurchase),
  get: async (id: string) => normalizePurchase(unwrap<Raw>((await api.get<Raw>(`/purchases/${id}`)).data, 'purchase')),
  create: async (payload: PurchasePayload) => normalizePurchase(unwrap<Raw>((await api.post<Raw>('/purchases', purchasePayload(payload))).data, 'purchase')),
  update: async (id: string, payload: Partial<PurchasePayload>) => normalizePurchase(unwrap<Raw>((await api.patch<Raw>(`/purchases/${id}`, purchasePayload(payload))).data, 'purchase')),
  remove: async (id: string) => normalizePurchase(unwrap<Raw>((await api.delete<Raw>(`/purchases/${id}`)).data, 'purchase')),
  cancel: async (id: string, reason?: string) => normalizePurchase(unwrap<Raw>((await api.patch<Raw>(`/purchases/${id}/cancel`, { reason })).data, 'purchase')),
  payments: async (id: string) => {
    const data = (await api.get<Raw>(`/purchases/${id}/payments`)).data;
    return (Array.isArray(data) ? data : data.items || data.payments || []).map(normalizePayment) as Payment[];
  },
};

export const userService = {
  list: (params?: ListParams) => listResource('/users', params, normalizeUser, true),
  get: async (id: string) => normalizeUser(unwrap<Raw>((await api.get<Raw>(`/users/${id}`)).data, 'user')),
  create: async (payload: Partial<User> & { password?: string }) => normalizeUser(unwrap<Raw>((await api.post<Raw>('/users', userPayload(payload))).data, 'user')),
  update: async (id: string, payload: Partial<User> & { password?: string }) => {
    const prepared = userPayload(payload);
    const password = prepared.password;
    delete prepared.password;
    if (password) await api.post(`/users/${id}/reset-password`, { newPassword: password });
    const user = normalizeUser(unwrap<Raw>((await api.patch<Raw>(`/users/${id}`, prepared)).data, 'user'));
    return user;
  },
  remove: async (id: string) => (await api.delete<Raw>(`/users/${id}`)).data,
};

export const shopService = {
  get: async () => normalizeShop(unwrap<Raw>((await api.get<Raw>('/shop')).data, 'shop')),
  update: async (payload: Partial<Shop>) => {
    const prepared = cleanPayload(payload);
    if (typeof prepared.invoicePrefix === 'string') prepared.invoicePrefix = prepared.invoicePrefix.replace(/-+$/, '');
    return normalizeShop(unwrap<Raw>((await api.patch<Raw>('/shop', prepared)).data, 'shop'));
  },
  updateSettings: async (payload: Partial<Shop>) => {
    const prepared = cleanPayload(payload);
    const settingKeys = ['defaultGstRate', 'lowStockThreshold', 'invoiceFooter', 'roundOff', 'termsAndConditions', 'autoBackup', 'backupFrequency', 'financialYearStart'];
    const settings: Raw = {};
    const shopValues: Raw = {};
    for (const [key, value] of Object.entries(prepared)) (settingKeys.includes(key) ? settings : shopValues)[key] = value;
    const shop = Object.keys(shopValues).length ? await shopService.update(shopValues) : await shopService.get();
    if (!Object.keys(settings).length) return shop;
    const data = unwrap<Raw>((await api.patch<Raw>('/settings', settings)).data, 'settings');
    return normalizeShop({ ...shop, ...data, settings: data });
  },
};

function revenueSeries(raw: Raw, sales: Sale[]) {
  if (Array.isArray(raw.revenueSeries)) return raw.revenueSeries;
  const groups = new Map<string, { label: string; revenue: number; profit: number }>();
  for (const sale of [...sales].sort((a, b) => a.invoiceDate.localeCompare(b.invoiceDate))) {
    const label = new Date(sale.invoiceDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const group = groups.get(label) || { label, revenue: 0, profit: 0 };
    group.revenue += sale.grandTotal || 0;
    group.profit += (sale.taxableAmount || 0) - (sale.items || []).reduce((sum, line) => sum + (line.item?.purchasePrice || 0) * line.quantity, 0);
    groups.set(label, group);
  }
  return [...groups.values()];
}

function normalizeDashboard(raw: Raw = {}, period = false): DashboardData {
  const recentSales = (raw.recentSales || []).map(normalizeSale) as Sale[];
  return {
    todaySales: raw.todaySales ?? 0,
    todayPurchases: raw.todayPurchases ?? raw.purchases?.total ?? 0,
    todayProfit: raw.todayProfit ?? raw.profit?.net ?? 0,
    monthlyRevenue: period ? raw.sales?.grandTotal ?? 0 : raw.monthSales ?? raw.sales?.grandTotal ?? 0,
    monthlyProfit: raw.profit?.gross ?? raw.profit?.net ?? 0,
    totalReceivables: raw.customerOutstanding ?? 0,
    totalPayables: raw.supplierOutstanding ?? 0,
    totalCustomers: raw.customers ?? 0,
    totalItems: raw.inventory?.items ?? 0,
    lowStockCount: raw.inventory?.lowStockCount ?? 0,
    salesCount: raw.sales?.count ?? 0,
    expenses: raw.expenses?.total ?? raw.expenses ?? 0,
    revenueSeries: revenueSeries(raw, recentSales),
    recentSales,
    recentPurchases: (raw.recentPurchases || []).map(normalizePurchase),
    lowStockItems: (raw.lowStockItems || []).map(normalizeItem),
    topItems: raw.topItems || [],
  };
}

export const dashboardService = {
  get: async (params?: { from?: string; to?: string }) => normalizeDashboard((await api.get<Raw>(`/reports/dashboard${queryString(normalizeParams(params || {}))}`)).data),
};

export const reportService = {
    stockMovements: async (params: { from?: string; to?: string; search?: string }): Promise<StockMovementReport> =>
      (await api.get<Raw>(`/reports/stock-movements${queryString(normalizeParams(params))}`)).data as StockMovementReport,
    dayBook: async (params: { from?: string; to?: string }): Promise<DayBookReport> =>
      (await api.get<Raw>(`/reports/daybook${queryString(normalizeParams(params))}`)).data as DayBookReport,
    salesPurchases: async (params: { from?: string; to?: string }): Promise<SalesPurchaseAnalytics> =>
      (await api.get<Raw>(`/reports/sales-purchases${queryString(normalizeParams(params))}`)).data as SalesPurchaseAnalytics,
  cashBook: async (params: { from?: string; to?: string; paymentMode?: string }): Promise<CashBookReport> =>
    (await api.get<Raw>(`/reports/cashbook${queryString(normalizeParams(params))}`)).data as CashBookReport,
  dashboard: async (params: { from?: string; to?: string }) => normalizeDashboard((await api.get<Raw>(`/reports/dashboard${queryString(normalizeParams(params))}`)).data, true),
  gstr1: async (params: { from?: string; to?: string }): Promise<GstReportRow[]> => {
    const raw = (await api.get<Raw>(`/reports/gstr1${queryString(normalizeParams(params))}`)).data;
    const invoices = [...(raw.b2b || []), ...(raw.b2c || [])];
    return invoices.flatMap((invoice: Raw) => (invoice.items || []).map((line: Raw): GstReportRow => {
      const rate = line.gstRate || 0;
      const tax = r2((line.taxableAmount || 0) * rate / 100);
      const intra = invoice.gstType === 'INTRA' || invoice.gstType === 'INTRA_STATE';
      return {
        gstin: invoice.gstin || undefined,
        partyName: invoice.customerName || 'Walk-in customer',
        invoiceNumber: invoice.invoiceNumber,
        invoiceDate: invoice.invoiceDate,
        invoiceValue: invoice.grandTotal,
        taxableAmount: line.taxableAmount || 0,
        gstRate: rate,
        cgst: intra ? r2(tax / 2) : 0,
        sgst: intra ? tax - r2(tax / 2) : 0,
        igst: intra ? 0 : tax,
        placeOfSupply: invoice.placeOfSupply || undefined,
      };
    }));
  },
  gstr3b: async (params: { from?: string; to?: string }): Promise<Gstr3bData> => {
    const raw = (await api.get<Raw>(`/reports/gstr3b${queryString(normalizeParams(params))}`)).data;
    const outward = raw.outwardSupplies || {}, input = raw.eligibleInputTaxCredit || {}, net = raw.netTaxLiability || {};
    return {
      outwardTaxable: outward.taxableAmount || 0,
      outwardTax: outward.totalGst || 0,
      inwardTaxable: input.taxableAmount || 0,
      inputTaxCredit: input.totalGst || 0,
      cgst: outward.cgstAmount || 0,
      sgst: outward.sgstAmount || 0,
      igst: outward.igstAmount || 0,
      netTaxPayable: net.totalGst || 0,
    };
  },
  stock: async (params: { from?: string; to?: string; search?: string }): Promise<StockReportRow[]> => {
    const raw = (await api.get<Raw>(`/reports/stock${queryString(normalizeParams(params))}`)).data;
    return (raw.items || []).filter((item: Raw) => matchesSearch([item.name, item.sku, item.hsnCode, item.barcode], params.search)).map((item: Raw) => ({
      item: normalizeItem(item), closingStock: item.stock || 0, stockValue: item.stockValue || 0,
      openingStock: item.openingStock, stockIn: item.stockIn, stockOut: item.stockOut,
    }));
  },
  stockValuation: async (search?: string): Promise<StockValuationData> => {
    const raw = (await api.get<Raw>('/reports/stock')).data;
    const items = (raw.items || []).filter((item: Raw) => matchesSearch([item.name, item.description, item.sku, item.hsnCode, item.barcode, item.brand, item.category, item.stock, item.stockValue, item.purchasePrice, item.sellingPrice, item.mrp], search)).map((item: Raw): StockReportRow => ({
      item: normalizeItem(item), closingStock: item.stock || 0, stockValue: item.stockValue || 0,
      retailValue: item.retailValue || 0,
    }));
    return {
      items,
      totalItems: raw.totalItems || 0,
      totalStockValue: raw.totalStockValue || 0,
      totalRetailValue: raw.totalRetailValue || 0,
      lowStockCount: raw.lowStockCount || 0,
    };
  },
  profitLoss: async (params: { from?: string; to?: string }): Promise<ProfitLossData> => {
    const raw = (await api.get<Raw>(`/reports/profit-loss${queryString(normalizeParams(params))}`)).data;
    return {
      revenue: raw.revenue?.netSales || 0,
      costOfGoodsSold: raw.costOfGoodsSold || 0,
      grossProfit: raw.grossProfit || 0,
      expenses: raw.operatingExpenses?.total || 0,
      netProfit: raw.netProfit || 0,
      expenseBreakdown: raw.operatingExpenses?.items || [],
    };
  },
};

export const customerLedgerService = {
  get: async (id: string, params?: { from?: string; to?: string }) => {
    const raw = (await api.get<Raw>(`/customers/${id}/statement${queryString(normalizeParams(params || {}))}`)).data;
    return (raw.entries || []).map((entry: Raw, index: number) => ({
      id: entry.id || `${entry.reference || 'entry'}-${entry.date}-${index}`,
      date: entry.date, description: entry.description, reference: entry.reference,
      debit: entry.debit || 0, credit: entry.credit || 0, balance: entry.balance,
    })) as Array<{ id: string; date: string; description: string; reference?: string; debit: number; credit: number; balance?: number }>;
  },
  adjustCredit: async (id: string, payload: { amount: number; type: 'DEBIT' | 'CREDIT'; notes: string; date: string }) => {
    await api.post(`/customers/${id}/adjust-credit`, {
      amount: payload.type === 'CREDIT' ? -Math.abs(payload.amount) : Math.abs(payload.amount),
      notes: payload.notes, paymentDate: payload.date,
    });
  },
};

export const supplierLedgerService = {
  get: async (id: string) => {
    const raw = (await api.get<Raw>(`/suppliers/${id}/statement`)).data;
    return (raw.entries || []).map((entry: Raw, index: number) => ({
      id: entry.id || `${entry.reference || 'entry'}-${entry.date}-${index}`,
      date: entry.date, description: entry.description, reference: entry.reference,
      debit: entry.debit || 0, credit: entry.credit || 0, balance: entry.balance,
    })) as Array<{ id: string; date: string; description: string; reference?: string; debit: number; credit: number; balance?: number }>;
  },
};

export const backupService = {
  export: async () => (await api.get<Blob>('/backup/export', { responseType: 'blob' })).data,
  import: async (file: File) => {
    const parsed = JSON.parse(await file.text()) as Raw;
    const backup = parsed.backup || parsed.data?.backup || parsed.data || parsed;
    return (await api.post<{ message: string }>('/backup/import', { confirm: true, backup }, { timeout: 120000 })).data;
  },
};

export function asRows<T>(value: T[] | { items: T[] } | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : value.items || [];
}
