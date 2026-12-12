#!/usr/bin/env node
/**
 * Destructive/integration workflow test. Run only against a disposable local database.
 * ALLOW_WORKFLOW_TEST=true npm run test:workflow
 */
import assert from 'node:assert/strict';

const api = (process.env.API_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');
const host = new URL(api).hostname;
const local = ['localhost', '127.0.0.1', '::1'].includes(host);
if (process.env.ALLOW_WORKFLOW_TEST !== 'true' || (!local && process.env.ALLOW_REMOTE_WORKFLOW_TEST !== 'true')) {
  console.error('Refusing to mutate data. Set ALLOW_WORKFLOW_TEST=true for localhost; remote tests also require ALLOW_REMOTE_WORKFLOW_TEST=true.');
  process.exit(1);
}

let token;
let checks = 0;
const stamp = Date.now();
const suffix = String(stamp).slice(-8);
const today = new Date().toISOString();

async function call(path, { method = 'GET', body, expected = [200], auth = true } = {}) {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json();
  if (!expected.includes(response.status) || (response.ok && payload?.success === false)) {
    throw new Error(`${method} ${path}: expected ${expected.join('/')}, received ${response.status}: ${payload?.error?.message || JSON.stringify(payload)}`);
  }
  return payload?.data ?? payload;
}

async function check(label, task) {
  await task();
  checks += 1;
  console.log(`✓ ${label}`);
}

const login = await call('/auth/mobile/login', {
  method: 'POST', auth: false,
  body: { email: process.env.DEMO_EMAIL ?? 'owner@powerpoint.local', password: process.env.DEMO_PASSWORD ?? 'Demo@123' },
});
token = login.token;
assert.ok(token, 'Login must return a token');

const customer = (await call('/customers', {
  method: 'POST', expected: [200, 201],
  body: { name: `Workflow Customer ${suffix}`, phone: `98${suffix}`.slice(0, 10), openingBalance: 0, creditLimit: 0, isActive: true },
})).customer;
const supplier = (await call('/suppliers', {
  method: 'POST', expected: [200, 201],
  body: { name: `Workflow Supplier ${suffix}`, contactPerson: 'Integration Test', phone: `97${suffix}`.slice(0, 10), openingBalance: 0, isActive: true },
})).supplier;
const item = (await call('/items', {
  method: 'POST', expected: [200, 201],
  body: {
    name: `Workflow Cable ${suffix}`, sku: `WF-${suffix}`, barcode: `89${suffix}`, hsnCode: '8544', unit: 'PCS',
    category: 'Integration', brand: 'Power Point', purchasePrice: 600, sellingPrice: 1000, gstRate: 18,
    stock: 20, lowStockThreshold: 2, isActive: true,
  },
})).item;
assert.ok(customer && supplier && item, 'Test fixtures must be created');
console.log(`Created isolated workflow fixtures with suffix ${suffix}`);

await check('Cash intra-state sale: GST, payment, stock, and customer balance', async () => {
  const sale = (await call('/sales', {
    method: 'POST', expected: [200, 201],
    body: {
      customerId: customer.id, invoiceDate: today, gstType: 'INTRA', paymentType: 'CASH', paymentMode: 'CASH',
      paidAmount: 2360, discount: 0, status: 'COMPLETED',
      items: [{ itemId: item.id, quantity: 2, rate: 1000, discount: 0, gstRate: 18 }],
    },
  })).sale;
  assert.equal(sale.taxableAmount, 2000);
  assert.equal(sale.cgstAmount, 180);
  assert.equal(sale.sgstAmount, 180);
  assert.equal(sale.igstAmount, 0);
  assert.equal(sale.grandTotal, 2360);
  assert.equal(sale.paidAmount, 2360);
  assert.equal(sale.balanceAmount, 0);
  assert.equal(sale.paymentStatus, 'PAID');
  assert.match(sale.invoiceNumber, /^INV-\d{4}-\d{2}-\d{5}$/);
  const paymentsData = await call(`/sales/${sale.id}/payments`);
  const payments = Array.isArray(paymentsData) ? paymentsData : paymentsData.items || paymentsData.payments || [];
  assert.equal(payments.length, 1);
  assert.equal(payments[0].direction, 'RECEIPT');
  assert.equal(payments[0].amount, 2360);
  assert.equal((await call(`/items/${item.id}`)).item.stock, 18);
  assert.equal((await call(`/customers/${customer.id}`)).customer.balance, 0);
  globalThis.cashSale = sale;
});

await check('Credit sale: no receipt, stock reduction, and increased receivable', async () => {
  const sale = (await call('/sales', {
    method: 'POST', expected: [200, 201],
    body: {
      customerId: customer.id, invoiceDate: today, gstType: 'INTER', paymentType: 'CREDIT', paidAmount: 1180,
      discount: 0, status: 'COMPLETED', items: [{ itemId: item.id, quantity: 1, rate: 1000, discount: 0, gstRate: 18 }],
    },
  })).sale;
  assert.equal(sale.igstAmount, 180);
  assert.equal(sale.cgstAmount, 0);
  assert.equal(sale.grandTotal, 1180);
  assert.equal(sale.paidAmount, 0, 'CREDIT must override any supplied paidAmount');
  assert.equal(sale.balanceAmount, 1180);
  const paymentsData = await call(`/sales/${sale.id}/payments`);
  const payments = Array.isArray(paymentsData) ? paymentsData : paymentsData.items || paymentsData.payments || [];
  assert.equal(payments.length, 0);
  assert.equal((await call(`/items/${item.id}`)).item.stock, 17);
  assert.equal((await call(`/customers/${customer.id}`)).customer.balance, 1180);
  globalThis.creditSale = sale;
});

await check('Customer statement has running Dr/Cr entries', async () => {
  const statement = await call(`/customers/${customer.id}/statement`);
  assert.equal(statement.closingBalance, 1180);
  assert.ok(statement.entries.some((entry) => entry.type === 'SALE' && entry.debit === 2360));
  assert.ok(statement.entries.some((entry) => entry.type === 'RECEIPT' && entry.credit === 2360));
  assert.ok(statement.entries.some((entry) => entry.reference === globalThis.creditSale.invoiceNumber && entry.debit === 1180));
  const last = statement.entries.at(-1);
  assert.equal(last.balance, 1180);
});

await check('Credit adjustment decreases balance and creates an audit entry', async () => {
  await call(`/customers/${customer.id}/adjust-credit`, {
    method: 'POST', expected: [200, 201], body: { amount: -100, notes: 'Workflow credit note', paymentDate: today },
  });
  assert.equal((await call(`/customers/${customer.id}`)).customer.balance, 1080);
  const statement = await call(`/customers/${customer.id}/statement`);
  assert.equal(statement.closingBalance, 1080);
  assert.ok(statement.entries.some((entry) => entry.type === 'ADJUSTMENT' && entry.credit === 100));
});

await check('Paid inter-state purchase: GST, payment, stock, and supplier balance', async () => {
  const purchase = (await call('/purchases', {
    method: 'POST', expected: [200, 201],
    body: {
      supplierId: supplier.id, supplierBillNumber: `SUP-${suffix}`, billDate: today, gstType: 'INTER',
      paymentType: 'CASH', paymentMode: 'BANK_TRANSFER', paidAmount: 2124, discount: 0, status: 'COMPLETED',
      items: [{ itemId: item.id, quantity: 3, rate: 600, discount: 0, gstRate: 18 }],
    },
  })).purchase;
  assert.equal(purchase.grandTotal, 2124);
  assert.equal(purchase.igstAmount, 324);
  assert.equal(purchase.paidAmount, 2124);
  const paymentsData = await call(`/purchases/${purchase.id}/payments`);
  const payments = Array.isArray(paymentsData) ? paymentsData : paymentsData.items || paymentsData.payments || [];
  assert.equal(payments.length, 1);
  assert.equal(payments[0].direction, 'PAYMENT');
  assert.equal((await call(`/items/${item.id}`)).item.stock, 20);
  assert.equal((await call(`/suppliers/${supplier.id}`)).supplier.balance, 0);
});

await check('Credit purchase increases stock and supplier payable without payment', async () => {
  const purchase = (await call('/purchases', {
    method: 'POST', expected: [200, 201],
    body: {
      supplierId: supplier.id, billDate: today, gstType: 'INTRA', paymentType: 'CREDIT', discount: 0, status: 'COMPLETED',
      items: [{ itemId: item.id, quantity: 1, rate: 600, discount: 0, gstRate: 18 }],
    },
  })).purchase;
  assert.equal(purchase.paidAmount, 0);
  assert.equal(purchase.balanceAmount, 708);
  const paymentsData = await call(`/purchases/${purchase.id}/payments`);
  const payments = Array.isArray(paymentsData) ? paymentsData : paymentsData.items || paymentsData.payments || [];
  assert.equal(payments.length, 0);
  assert.equal((await call(`/items/${item.id}`)).item.stock, 21);
  assert.equal((await call(`/suppliers/${supplier.id}`)).supplier.balance, 708);
});

await check('Draft sale does not affect stock, receivables, or payments', async () => {
  const draft = (await call('/sales', {
    method: 'POST', expected: [200, 201],
    body: {
      customerId: customer.id, invoiceDate: today, gstType: 'INTRA', paymentType: 'CASH', paidAmount: 1180,
      discount: 0, status: 'DRAFT', items: [{ itemId: item.id, quantity: 1, rate: 1000, discount: 0, gstRate: 18 }],
    },
  })).sale;
  assert.equal(draft.status, 'DRAFT');
  assert.equal(draft.paidAmount, 0);
  assert.equal((await call(`/items/${item.id}`)).item.stock, 21);
  assert.equal((await call(`/customers/${customer.id}`)).customer.balance, 1080);
  const paymentsData = await call(`/sales/${draft.id}/payments`);
  const payments = Array.isArray(paymentsData) ? paymentsData : paymentsData.items || paymentsData.payments || [];
  assert.equal(payments.length, 0);
  globalThis.draftSale = draft;
});

await check('Completing a draft applies stock and credit ledger effects exactly once', async () => {
  const draft = globalThis.draftSale;
  const completed = (await call(`/sales/${draft.id}`, {
    method: 'PATCH',
    body: {
      customerId: customer.id, invoiceDate: today, gstType: 'INTRA', paymentType: 'CREDIT', paidAmount: 0,
      discount: 0, status: 'COMPLETED', items: [{ itemId: item.id, quantity: 1, rate: 1000, discount: 0, gstRate: 18 }],
    },
  })).sale;
  assert.equal(completed.status, 'COMPLETED');
  assert.equal((await call(`/items/${item.id}`)).item.stock, 20);
  assert.equal((await call(`/customers/${customer.id}`)).customer.balance, 2260);
});

await check('Cancelling a completed sale reverses stock and outstanding balance', async () => {
  const draft = globalThis.draftSale;
  const cancelled = (await call(`/sales/${draft.id}/cancel`, { method: 'POST' })).sale;
  assert.equal(cancelled.status, 'CANCELLED');
  assert.equal((await call(`/items/${item.id}`)).item.stock, 21);
  assert.equal((await call(`/customers/${customer.id}`)).customer.balance, 1080);
  const statement = await call(`/customers/${customer.id}/statement`);
  assert.ok(!statement.entries.some((entry) => entry.reference === draft.invoiceNumber));
});

await check('Expense CRUD and category summaries work', async () => {
  const expense = (await call('/expenses', {
    method: 'POST', expected: [200, 201],
    body: { category: 'UTILITIES', amount: 125, expenseDate: today, description: `Workflow expense ${suffix}`, paymentMode: 'UPI' },
  })).expense;
  assert.equal(expense.amount, 125);
  const summary = await call('/expenses/category-summary');
  assert.ok(summary);
  await call(`/expenses/${expense.id}`, { method: 'DELETE' });
});

await check('All report endpoints return reconciled data', async () => {
  const [gstr1, gstr3b, stock, profit, dashboard] = await Promise.all([
    call('/reports/gstr1'), call('/reports/gstr3b'), call('/reports/stock'), call('/reports/profit-loss'), call('/reports/dashboard'),
  ]);
  assert.ok(Array.isArray(gstr1.b2b) && Array.isArray(gstr1.b2c));
  assert.ok(gstr3b.outwardSupplies && gstr3b.eligibleInputTaxCredit);
  assert.ok(stock.items.some((entry) => entry.id === item.id && entry.stock === 21));
  assert.ok(typeof profit.netProfit === 'number');
  assert.ok(dashboard.sales && dashboard.inventory);
});

await check('Reports use saved party names and reconciled period stock and revenue data', async () => {
  const range = `startDate=${encodeURIComponent(today)}&endDate=${encodeURIComponent(today)}`;
  const [daybook, movements, stock, dashboard] = await Promise.all([
    call(`/reports/daybook?${range}`),
    call(`/reports/stock-movements?${range}`),
    call(`/reports/stock?${range}`),
    call(`/reports/dashboard?${range}`),
  ]);
  assert.ok(daybook.entries.some((entry) => entry.type === 'SALE' && entry.reference === globalThis.cashSale.invoiceNumber && entry.party === customer.name));
  assert.ok(movements.entries.some((entry) => entry.source === 'SALE' && entry.reference === globalThis.cashSale.invoiceNumber && entry.party === customer.name));
  const stockRow = stock.items.find((entry) => entry.id === item.id);
  assert.ok(stockRow, 'Workflow item must appear in the stock report');
  assert.equal(Number(stockRow.openingStock), 20);
  assert.equal(Number(stockRow.stockIn), 4);
  assert.equal(Number(stockRow.stockOut), 3);
  assert.equal(Number(stockRow.closingStock), 21);
  assert.equal(Number(stockRow.stock), 21);
  assert.ok(Array.isArray(dashboard.revenueSeries) && dashboard.revenueSeries.length > 0);
  const seriesRevenue = dashboard.revenueSeries.reduce((total, entry) => total + Number(entry.revenue), 0);
  assert.equal(seriesRevenue, dashboard.sales.grandTotal);
});

await check('Staff cannot access owner-only user administration', async () => {
  const ownerToken = token;
  const staff = await call('/auth/mobile/login', {
    method: 'POST', auth: false, body: { email: 'staff@powerpoint.local', password: 'Demo@123' },
  });
  token = staff.token;
  await call('/users', { expected: [403] });
  token = ownerToken;
});

await check('A second tenant cannot read the first tenant’s item', async () => {
  const ownerToken = token;
  await call('/auth/register', {
    method: 'POST', auth: false, expected: [200, 201],
    body: { shopName: `Isolation Shop ${suffix}`, name: 'Isolation Owner', email: `isolation-${suffix}@example.com`, password: 'Demo@123', phone: '9999999999' },
  });
  const otherLogin = await call('/auth/mobile/login', {
    method: 'POST', auth: false,
    body: { email: `isolation-${suffix}@example.com`, password: 'Demo@123' },
  });
  token = otherLogin.token;
  await call(`/items/${item.id}`, { expected: [404] });
  token = ownerToken;
});

console.log(`\n${checks} transactional workflow checks passed. Fixtures remain for inspection; use a disposable database.`);
