#!/usr/bin/env node
/**
 * Isolated multi-device/session integration test.
 * ALLOW_SESSION_TEST=true API_URL=http://localhost:4001/api node scripts/session-test.mjs
 */
import assert from 'node:assert/strict';

const api = (process.env.API_URL ?? 'http://localhost:4001/api').replace(/\/$/, '');
const origin = process.env.TEST_ORIGIN ?? 'http://localhost:3001';
if (process.env.ALLOW_SESSION_TEST !== 'true' || !['localhost', '127.0.0.1', '::1'].includes(new URL(api).hostname)) {
  console.error('Use a disposable localhost database and set ALLOW_SESSION_TEST=true.');
  process.exit(1);
}

const email = process.env.DEMO_EMAIL ?? 'owner@powerpoint.local';
const password = process.env.DEMO_PASSWORD ?? 'Demo@123';
let checks = 0;

async function request(path, { method = 'GET', body, session, expected = [200], csrf = true, csrfOverride } = {}) {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      ...(session?.cookie ? { Cookie: session.cookie } : {}),
      ...(csrf && session?.csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)
        ? { 'X-CSRF-Token': csrfOverride ?? session.csrfToken }
        : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json();
  if (!expected.includes(response.status) || (response.ok && payload?.success === false)) {
    throw new Error(`${method} ${path}: expected ${expected.join('/')}, received ${response.status}: ${payload?.error?.message || JSON.stringify(payload)}`);
  }
  return { data: payload?.data ?? payload, setCookie: response.headers.get('set-cookie') };
}

async function check(label, task) {
  await task();
  checks += 1;
  console.log(`✓ ${label}`);
}

async function login(rememberMe = true) {
  const { data, setCookie } = await request('/auth/login', {
    method: 'POST',
    body: { email, password, rememberMe },
  });
  const cookie = setCookie?.split(';')[0];
  assert.ok(cookie?.startsWith('token='), 'Browser login must set an HttpOnly session cookie');
  assert.ok(data.csrfToken, 'Browser login must return a session CSRF token');
  assert.equal(data.token, undefined, 'Browser login must not return a bearer secret');
  return {
    id: data.session.id,
    cookie,
    csrfToken: data.csrfToken,
    createdAt: data.session.createdAt,
    expiresAt: data.session.expiresAt,
  };
}

await check('Unauthenticated business API access is rejected', async () => {
  await request('/items', { expected: [401] });
  const legacy = await fetch(`${api}/auth/me`, { headers: { Authorization: 'Bearer legacy.jwt.token' } });
  assert.equal(legacy.status, 401, 'Legacy JWT tokens must be rejected so supported sessions are revocable');
});

let sessionA;
let sessionB;
await check('Two independent browser sessions receive opaque cookies and seven-day expiry', async () => {
  sessionA = await login(true);
  sessionB = await login(true);
  assert.notEqual(sessionA.id, sessionB.id);
  assert.notEqual(sessionA.cookie, sessionB.cookie);
  assert.notEqual(sessionA.csrfToken, sessionB.csrfToken);
  for (const session of [sessionA, sessionB]) {
    const duration = Date.parse(session.expiresAt) - Date.parse(session.createdAt);
    assert.ok(Math.abs(duration - 7 * 24 * 60 * 60 * 1000) < 2000);
  }
});

await check('Both sessions restore independently and appear in active-device management', async () => {
  for (const session of [sessionA, sessionB]) {
    const { data } = await request('/auth/me', { session });
    assert.equal(data.user.email, email);
    assert.ok(data.csrfToken);
  }
  const { data } = await request('/auth/sessions', { session: sessionA });
  for (const session of [sessionA, sessionB]) {
    const listed = data.sessions.find((entry) => entry.id === session.id);
    assert.ok(listed, `Independent session ${session.id} must be listed; received ${JSON.stringify(data.sessions.map((entry) => entry.id))}`);
    assert.equal(listed.secretHash, undefined);
    assert.equal(listed.csrfToken, undefined);
  }
  assert.equal(data.sessions.find((entry) => entry.id === sessionA.id).isCurrent, true);
  assert.equal(data.sessions.find((entry) => entry.id === sessionB.id).isCurrent, false);
});

await check('Missing and incorrect CSRF tokens are rejected without revoking the session', async () => {
  await request('/auth/logout', { method: 'POST', session: sessionB, csrf: false, expected: [403] });
  await request('/auth/logout', { method: 'POST', session: sessionB, csrfOverride: 'definitely-wrong', expected: [403] });
  const crossOrigin = await fetch(`${api}/auth/logout`, { method: 'POST', headers: { Cookie: sessionB.cookie, Origin: 'https://attacker.example', 'X-CSRF-Token': sessionB.csrfToken } });
  assert.equal(crossOrigin.status, 403, 'Disallowed cookie mutation origin must be rejected');
  await request('/auth/me', { session: sessionB });
});

await check('Individual device revocation invalidates only the selected session', async () => {
  await request(`/auth/sessions/${sessionB.id}`, { method: 'DELETE', session: sessionA });
  await request('/auth/me', { session: sessionB, expected: [401] });
  await request('/auth/me', { session: sessionA });
  const { data } = await request('/auth/sessions', { session: sessionA });
  assert.ok(!data.sessions.some((entry) => entry.id === sessionB.id));
});

let shortSession;
await check('Remember Me off creates a 12-hour independent session', async () => {
  shortSession = await login(false);
  const duration = Date.parse(shortSession.expiresAt) - Date.parse(shortSession.createdAt);
  assert.ok(Math.abs(duration - 12 * 60 * 60 * 1000) < 2000);
  await request('/auth/me', { session: shortSession });
});

await check('Revoke-all invalidates every remaining device session', async () => {
  await request('/auth/sessions/revoke-all', { method: 'POST', session: sessionA });
  await request('/auth/me', { session: sessionA, expected: [401] });
  await request('/auth/me', { session: shortSession, expected: [401] });
});

await check('Valid CSRF logout revokes the current session server-side', async () => {
  const session = await login(true);
  await request('/auth/logout', { method: 'POST', session });
  await request('/auth/me', { session, expected: [401] });
});

console.log(`\n${checks} isolated session and security checks passed.`);
