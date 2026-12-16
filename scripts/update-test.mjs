#!/usr/bin/env node
// Checks that editing one thing never changes another, and that simultaneous saves all succeed.
import assert from 'node:assert/strict';

const api = (process.env.API_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');
if (process.env.ALLOW_UPDATE_TEST !== 'true' || !['localhost', '127.0.0.1', '::1'].includes(new URL(api).hostname)) {
  console.error('Use a disposable localhost database and set ALLOW_UPDATE_TEST=true.');
  process.exit(1);
}

let token;
async function call(path, method = 'GET', body) {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json();
  if (!response.ok || payload?.success === false) throw new Error(`${method} ${path}: ${response.status} ${payload?.error?.code} ${payload?.error?.message}`);
  return payload.data;
}
const pick = (record, ...keys) => Object.fromEntries(keys.map((key) => [key, record[key]]));

const stamp = Date.now();
const email = `updates-${stamp}@example.com`;
await call('/auth/register', 'POST', { shopName: `Update Test ${stamp}`, name: 'Update Test Owner', email, password: 'Demo@123' });
token = (await call('/auth/mobile/login', 'POST', { email, password: 'Demo@123' })).token;
const today = new Date().toISOString().slice(0, 10);

// 1. Item edits
const { item } = await call('/items', 'POST', { name: 'Update test MCB', unit: 'PCS', hsnCode: '8536', purchasePrice: 100, sellingPrice: 150, wholesalePrice: 130, gstRate: 18, stock: 500, lowStockThreshold: 10 });
const prices = ['purchasePrice', 'sellingPrice', 'wholesalePrice', 'gstRate', 'unit', 'hsnCode', 'lowStockThreshold'];
const switchedOff = (await call(`/items/${item.id}`, 'PATCH', { isActive: false })).item;
assert.equal(switchedOff.isActive, false);
assert.deepEqual(pick(switchedOff, ...prices, 'stock'), pick(item, ...prices, 'stock'));
const restocked = (await call(`/items/${item.id}`, 'PATCH', { isActive: true, stock: 400 })).item;
assert.equal(restocked.stock, 400);
assert.deepEqual(pick(restocked, ...prices), pick(item, ...prices));
assert.equal((await call(`/items/${item.id}`, 'PATCH', { hsnCode: '' })).item.hsnCode, null);
await call(`/items/${item.id}`, 'PATCH', { hsnCode: '8536' });
console.log('✓ Switching an item off or changing its stock leaves every other field alone');

// 2. Customer edits
const { customer } = await call('/customers', 'POST', { name: 'Update test customer', phone: '9000000001', gstin: '27AAPFU0939F1ZV', creditLimit: 500000 });
const moved = (await call(`/customers/${customer.id}`, 'PATCH', { phone: '9000000002' })).customer;
assert.deepEqual(pick(moved, 'phone', 'creditLimit', 'gstin'), { phone: '9000000002', creditLimit: 500000, gstin: '27AAPFU0939F1ZV' });
assert.equal((await call(`/customers/${customer.id}`, 'PATCH', { gstin: '' })).customer.gstin, null);
console.log('✓ A customer keeps their credit limit when their phone changes, and a GSTIN can be removed');

// 3. Bill edits
const line = { itemId: item.id, quantity: 2, rate: 150, discount: 0, gstRate: 18 };
const bill = (extra = {}) => ({ customerId: customer.id, invoiceDate: today, gstType: 'INTRA', paymentType: 'CREDIT', status: 'COMPLETED', discount: 0, items: [line], ...extra });
const { sale } = await call('/sales', 'POST', bill({ discount: 50, dueDate: today }));
await call('/payments', 'POST', { partyType: 'CUSTOMER', customerId: customer.id, saleId: sale.id, amount: 100, paymentDate: today, paymentMode: 'UPI' });
await call(`/items/${item.id}`, 'PATCH', { purchasePrice: 140 });
const noted = (await call(`/sales/${sale.id}`, 'PATCH', { notes: 'Deliver to site B', dueDate: null })).sale;
assert.deepEqual(pick(noted, 'grandTotal', 'orderDiscount', 'paidAmount', 'paymentStatus', 'dueDate'), { grandTotal: 295, orderDiscount: 50, paidAmount: 100, paymentStatus: 'PARTIAL', dueDate: null });
assert.equal(noted.payments.length, 1, 'Editing a bill must not add or reverse receipts');
assert.equal(noted.items[0].purchasePrice, 100, 'A billed item keeps the cost it was sold at');
console.log('✓ Editing a bill keeps its discount, receipts and recorded cost');

// 4. Confirming a draft order
const { order } = await call('/sales-orders', 'POST', { customerId: customer.id, orderDate: today, status: 'DRAFT', gstType: 'INTRA', discount: 50, items: [line] });
const confirmed = (await call(`/sales-orders/${order.id}`, 'PATCH', { status: 'CONFIRMED' })).order;
assert.deepEqual(pick(confirmed, 'status', 'orderDiscount', 'grandTotal'), { status: 'CONFIRMED', orderDiscount: 50, grandTotal: 295 });
console.log('✓ Confirming a draft order keeps its discount');

// 5. Simultaneous saves
const saved = await Promise.all(Array.from({ length: 6 }, () => call('/sales', 'POST', bill())));
assert.equal(new Set(saved.map((entry) => entry.sale.invoiceNumber)).size, 6, 'Every bill needs its own number');
await Promise.all(saved.slice(0, 4).map((entry) => call(`/sales/${entry.sale.id}/cancel`, 'PATCH')));
assert.equal((await call(`/items/${item.id}`)).item.stock, 400 - 2 * 3, 'Three bills of two units remain');
assert.equal((await call(`/customers/${customer.id}`)).customer.balance, 195 + 2 * 354);
console.log('✓ Bills saved or cancelled at the same moment all go through, with correct stock and balances');

// 6. Lists and reports
const listed = (await call('/sales?limit=100')).items.map((entry) => entry.invoiceSequence);
assert.deepEqual(listed, [...listed].sort((a, b) => b - a), 'Newest bill first');
const due = await call('/sales?hasBalance=true&limit=100');
assert.equal(due.total, 3);
assert.ok(due.items.every((entry) => entry.status === 'COMPLETED' && entry.balanceAmount > 0));
await call(`/sales-orders/${order.id}/convert`, 'POST');
const stock = (await call(`/reports/stock?startDate=${today}&endDate=${today}`)).items.find((entry) => entry.id === item.id);
assert.equal(stock.closingStock, (await call(`/items/${item.id}`)).item.stock, "Today's closing stock must match what is on hand");
console.log('✓ Bills list newest first, dues are complete, and closing stock includes the last day');
