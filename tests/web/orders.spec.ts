import { test, expect, type APIRequestContext } from '@playwright/test';

const API_URL = (process.env.API_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');
const password = 'Demo@123';

async function createTenant(request: APIRequestContext, label: string) {
  const stamp = `${Date.now()}-${label}`;
  const email = `orders-ui-${stamp}@example.com`;
  const register = await request.post(`${API_URL}/auth/register`, {
    data: { shopName: `Order UI ${stamp}`, name: 'Order UI Owner', email, password, phone: '9999999999' },
  });
  expect(register.ok()).toBe(true);
  const login = await request.post(`${API_URL}/auth/mobile/login`, { data: { email, password } });
  expect(login.ok()).toBe(true);
  const body = await login.json();
  return { email, token: body.data.token as string };
}

async function createItem(request: APIRequestContext, token: string) {
  const response = await request.post(`${API_URL}/items`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { name: 'Order UI Cable', sku: `ORDER-UI-${Date.now()}`, hsnCode: '8544', unit: 'PCS', purchasePrice: 50, sellingPrice: 100, gstRate: 18, stock: 10, lowStockThreshold: 2, isActive: true },
  });
  expect(response.ok()).toBe(true);
  return (await response.json()).data.item;
}

async function stock(request: APIRequestContext, token: string, id: string) {
  const response = await request.get(`${API_URL}/items/${id}`, { headers: { Authorization: `Bearer ${token}` } });
  expect(response.ok()).toBe(true);
  return (await response.json()).data.item.stock as number;
}

async function signIn(page: import('@playwright/test').Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in to dashboard' }).click();
  await page.waitForURL('**/dashboard');
}

test('sales order page preserves draft stock and converts once through the UI', async ({ page, request }) => {
  const tenant = await createTenant(request, 'sale');
  const item = await createItem(request, tenant.token);
  await signIn(page, tenant.email);

  await page.goto('/sales-orders');
  await expect(page.getByRole('heading', { name: 'Sales orders', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'New sales order', exact: true }).click();
  await page.getByLabel('Search order inventory').fill('Order UI Cable');
  await page.locator('button[type="button"]').filter({ hasText: 'Order UI Cable' }).first().click();
  await expect(page.getByText('Order total', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Save draft order', exact: true }).click();
  await page.waitForURL(/\/sales-orders\/[a-f\d]{24}$/i);
  await expect(page.getByText('Draft order', { exact: true })).toBeVisible();
  expect(await stock(request, tenant.token, item.id)).toBe(10);

  await page.getByRole('button', { name: 'Confirm order', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Convert to sale', exact: true })).toBeVisible();
  expect(await stock(request, tenant.token, item.id)).toBe(10);
  await page.getByRole('button', { name: 'Convert to sale', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Convert to sale', exact: true }).click();
  await page.waitForURL(/\/sales\/[a-f\d]{24}$/i);
  await expect(page.getByText('Payment status', { exact: true })).toBeVisible();
  await expect(page.getByText('₹118.00', { exact: true }).first()).toBeVisible();
  expect(await stock(request, tenant.token, item.id)).toBe(9);

  await page.goto('/sales-orders');
  await expect(page.locator('table tbody').getByText('Fulfilled', { exact: true }).first()).toBeVisible();
});

test('confirmed purchase order converts into a credit purchase through the UI', async ({ page, request }) => {
  const tenant = await createTenant(request, 'purchase');
  const item = await createItem(request, tenant.token);
  const supplierResponse = await request.post(`${API_URL}/suppliers`, {
    headers: { Authorization: `Bearer ${tenant.token}` },
    data: { name: 'Order UI Supplier', phone: '9999999999', openingBalance: 0, isActive: true },
  });
  expect(supplierResponse.ok()).toBe(true);
  await signIn(page, tenant.email);

  await page.goto('/purchase-orders');
  await expect(page.getByRole('heading', { name: 'Purchase orders', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'New purchase order', exact: true }).click();
  await page.locator('select[name="supplierId"]').selectOption({ label: 'Order UI Supplier · 9999999999' });
  await page.getByLabel('Order status').selectOption('CONFIRMED');
  await page.getByLabel('Search order inventory').fill('Order UI Cable');
  await page.locator('button[type="button"]').filter({ hasText: 'Order UI Cable' }).first().click();
  expect(await stock(request, tenant.token, item.id)).toBe(10);
  await page.getByRole('button', { name: 'Create confirmed order', exact: true }).click();
  await page.waitForURL(/\/purchase-orders\/[a-f\d]{24}$/i);
  await page.getByRole('button', { name: 'Convert to purchase', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Convert to purchase', exact: true }).click();
  await page.waitForURL(/\/purchases\/[a-f\d]{24}$/i);
  await expect(page.getByText('Payment status', { exact: true })).toBeVisible();
  await expect(page.getByText('₹59.00', { exact: true }).first()).toBeVisible();
  expect(await stock(request, tenant.token, item.id)).toBe(11);
});

test('new order list and form pages do not overflow a 375px mobile viewport', async ({ page, request }) => {
  const tenant = await createTenant(request, 'responsive');
  await signIn(page, tenant.email);
  await page.setViewportSize({ width: 375, height: 812 });
  for (const route of ['/sales-orders', '/sales-orders/new', '/purchase-orders', '/purchase-orders/new']) {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow, `Page overflow at 375px on ${route}`).toBe(false);
  }
});
