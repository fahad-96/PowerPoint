#!/usr/bin/env node
/* Read-only API smoke test against a seeded local/demo environment. */
const api = (process.env.API_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');
const email = process.env.DEMO_EMAIL ?? 'owner@powerpoint.local';
const password = process.env.DEMO_PASSWORD ?? 'Demo@123';
const origin = api.endsWith('/api') ? api.slice(0, -4) : api;
let token;
let failures = 0;

async function call(path, options = {}, authenticated = true) {
  const response = await fetch(`${api}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(authenticated && token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error(`${response.status} ${response.statusText} (non-JSON response)`);
  }
  if (!response.ok || body?.success === false) {
    throw new Error(`${response.status}: ${body?.error?.message ?? body?.message ?? 'Request failed'}`);
  }
  return body?.data ?? body;
}

async function check(label, task) {
  try {
    await task();
    console.log(`✓ ${label}`);
  } catch (error) {
    failures += 1;
    console.error(`✗ ${label}: ${error instanceof Error ? error.message : error}`);
  }
}

await check('API health', async () => {
  const response = await fetch(`${origin}/health`);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
});

await check('Demo owner login', async () => {
  const data = await call('/auth/mobile/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }, false);
  token = data.token;
  if (!token || !data.user || !data.shop) throw new Error('Login did not return token, user, and shop');
});

if (token) {
  for (const [role, accountEmail] of [['MANAGER', 'manager@powerpoint.local'], ['STAFF', 'staff@powerpoint.local'], ['ACCOUNTANT', 'accountant@powerpoint.local']]) {
    await check(`${role} demo login`, async () => {
      const data = await call('/auth/mobile/login', {
        method: 'POST', body: JSON.stringify({ email: accountEmail, password: 'Demo@123' }),
      }, false);
      if (!data.token || data.user?.role !== role) throw new Error(`Expected a valid ${role} session`);
    });
  }
  const now = new Date();
  const startDate = `${now.getUTCFullYear()}-01-01`;
  const endDate = now.toISOString().slice(0, 10);
  const endpoints = [
    ['Current session', '/auth/me'],
    ['Shop details', '/shop'],
    ['Shop stats', '/shop/stats'],
    ['Items', '/items?page=1&limit=20'],
    ['Item categories', '/items/categories'],
    ['Low stock', '/items/low-stock'],
    ['HSN GST suggestion', '/items/hsn-suggestion/8536'],
    ['Customers', '/customers?page=1&limit=20'],
    ['Suppliers', '/suppliers?page=1&limit=20'],
    ['Sales', '/sales?page=1&limit=20'],
    ['Next invoice number', '/sales/next-invoice-number'],
    ['HSN summary', `/sales/hsn-summary?startDate=${startDate}&endDate=${endDate}`],
    ['Sales orders', '/sales-orders?page=1&limit=20'],
    ['Next sales order number', '/sales-orders/next-order-number'],
    ['Purchases', '/purchases?page=1&limit=20'],
    ['Purchase orders', '/purchase-orders?page=1&limit=20'],
    ['Next purchase order number', '/purchase-orders/next-order-number'],
    ['Payments', '/payments?page=1&limit=20'],
    ['Payment summary', '/payments/summary'],
    ['Expenses', '/expenses?page=1&limit=20'],
    ['Expense category summary', '/expenses/category-summary'],
    ['Dashboard report', '/reports/dashboard'],
    ['GSTR-1 report', `/reports/gstr1?startDate=${startDate}&endDate=${endDate}`],
    ['GSTR-3B report', `/reports/gstr3b?startDate=${startDate}&endDate=${endDate}`],
    ['Stock report', '/reports/stock'],
    ['Profit and loss report', `/reports/profit-loss?startDate=${startDate}&endDate=${endDate}`],
    ['User administration', '/users?page=1&limit=20'],
    ['Settings', '/settings'],
  ];
  for (const [label, path] of endpoints) {
    await check(label, () => call(path));
  }
}

if (failures) {
  console.error(`\n${failures} smoke check${failures === 1 ? '' : 's'} failed.`);
  process.exitCode = 1;
} else {
  console.log('\nAll read-only smoke checks passed.');
}
