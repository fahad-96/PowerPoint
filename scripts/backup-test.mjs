#!/usr/bin/env node
import assert from 'node:assert/strict';

const api = (process.env.API_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');
const host = new URL(api).hostname;
if (process.env.ALLOW_BACKUP_TEST !== 'true' || !['localhost', '127.0.0.1', '::1'].includes(host)) {
  console.error('Refusing to run a destructive backup restore. Use a disposable localhost database and set ALLOW_BACKUP_TEST=true.');
  process.exit(1);
}

async function request(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json();
  if (!response.ok || payload?.success === false) throw new Error(`${method} ${path}: ${response.status} ${payload?.error?.message || 'Request failed'}`);
  return payload.data;
}

async function login() {
  const result = await request('/auth/mobile/login', {
    method: 'POST', body: { email: 'owner@powerpoint.local', password: 'Demo@123' },
  });
  assert.ok(result.token);
  return result.token;
}

let token = await login();
const exported = await request('/backup/export', { token });
const backup = exported.backup;
assert.ok(backup && Array.isArray(backup.items) && Array.isArray(backup.sales) && Array.isArray(backup.purchases));
const collections = ['items', 'customers', 'suppliers', 'sales', 'purchases', 'payments', 'expenses'];
const counts = Object.fromEntries(collections.map((key) => [key, backup[key]?.length ?? 0]));
const draftCount = backup.sales.filter((sale) => sale.status === 'DRAFT').length + backup.purchases.filter((purchase) => purchase.status === 'DRAFT').length;
const customLineCount = backup.sales.reduce((count, sale) => count + (sale.items || []).filter((line) => line.isCustom && line.itemId === null).length, 0);
const customCustomerCount = backup.sales.filter((sale) => !sale.customerId && sale.customerName).length;
console.log(`Exported ${collections.map((key) => `${key}=${counts[key]}`).join(', ')}; drafts=${draftCount}; customLines=${customLineCount}; customCustomers=${customCustomerCount}`);

const result = await request('/backup/import', {
  method: 'POST', token, body: { confirm: true, backup },
});
for (const key of collections) assert.equal(result.restored[key], counts[key], `Restore count mismatch for ${key}`);
assert.equal(result.usersChanged, false);

// Authenticate again to prove credentials were preserved, then inspect the restored data.
token = await login();
const restoredExport = await request('/backup/export', { token });
for (const key of collections) assert.equal(restoredExport.backup[key]?.length ?? 0, counts[key], `Post-restore export mismatch for ${key}`);
const restoredDrafts = restoredExport.backup.sales.filter((sale) => sale.status === 'DRAFT').length + restoredExport.backup.purchases.filter((purchase) => purchase.status === 'DRAFT').length;
assert.equal(restoredDrafts, draftCount, 'Draft lifecycle states were not preserved');
const restoredCustomLines = restoredExport.backup.sales.reduce((count, sale) => count + (sale.items || []).filter((line) => line.isCustom && line.itemId === null).length, 0);
const restoredCustomCustomers = restoredExport.backup.sales.filter((sale) => !sale.customerId && sale.customerName).length;
assert.equal(restoredCustomLines, customLineCount, 'Custom sale lines were not preserved');
assert.equal(restoredCustomCustomers, customCustomerCount, 'Custom customer snapshots were not preserved');
console.log('✓ Backup export/import round trip preserved records, drafts, custom lines, custom customers, and owner credentials.');
