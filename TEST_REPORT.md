# Test Report

**Revalidated:** 2026-12-12  
**Target:** Current source in `C:\Users\hazim\PowerPoint`  
**Data safety:** Mutating tests ran only against the isolated `power_point_electricals_test` database on ports `3001`/`4001`. The main application database was not used for destructive tests.

## Test environments

| Environment | Purpose | State |
|---|---|---|
| Main Compose stack (`3000`, `4000`, `27017`) | Health checks and pre-change UI baseline | Healthy; no destructive test suite run |
| Isolated Compose project `powerpoint-expansion-test` (`3001`, `4001`, `27018`) | Browser/API integration tests with separate MongoDB volume | Built successfully; MongoDB/backend/frontend healthy |

The isolated stack was created from the current source with `AUTO_SEED=true` and a test-only JWT secret. No production/cloud deployment was performed.

## Build, static, and dependency checks

After adding appearance presets, `npm run typecheck` passed for backend/web/mobile and `npm run build` passed for backend/web with all 31 Next.js route entries. Main Docker rebuild and the post-change screenshot comparison remain pending because Docker Desktop's named pipe denied access in this shell.

| Check | Result | Evidence / notes |
|---|---|---|
| `npm run typecheck` | PASS | Backend, web, and mobile all exited 0. |
| `npm run build` | PASS | Backend Prisma generation/TypeScript and Next.js production build completed; 27 route entries emitted. |
| `npm run build:mobile` | PASS | Expo Android Hermes bundle generated successfully. |
| `npm audit` | PASS | 0 reported vulnerabilities. This is not a complete security assessment. |
| `docker compose config --quiet` | PASS | Main Compose configuration valid. |
| Main `/health` and web root | PASS | API and frontend returned HTTP 200. |
| Isolated Docker build/startup | PASS | Separate backend/frontend images built and all three services became healthy. |
| UI baseline capture | PASS | 39 screenshots; no captured browser runtime errors or horizontal overflow. |
| Lockfile preservation check | PASS | Current root `package-lock.json` SHA256 matches the prior verified backup: `7B4710FD5A474EF960ED2040A77E3688D1D1EF686CE4AB339B905435DA60869D`. |

Build notices:

- Next.js reported missing optional SWC lockfile dependencies and patched metadata, then completed successfully. The final lockfile still matches the verified baseline.
- Prisma reports the existing `package.json#prisma` deprecation warning.
- Frontend Docker dependency installation reports that `@zxing/library@0.23.0` requires Node `>=24` while the image uses Node 22. Installation and build passed, but engine alignment remains a deployment-review item.
- The first isolated build command exceeded its 120-second tool limit during frontend finalization. A subsequent 300-second command resumed from cache and completed successfully; this was not counted as an application failure.

## API integration scripts against the isolated database

| Script | Result | Actual finding |
|---|---|---|
| `API_URL=http://localhost:4001/api npm run smoke` | FAIL at login setup | Health passed. Owner login returned user/shop cookie-session data but no bearer `token`, so the script stopped before its read-only endpoint checks. |
| `ALLOW_WORKFLOW_TEST=true ... npm run test:workflow` | FAIL at login setup | `Login must return a token`; no business assertions ran. |
| `ALLOW_CUSTOM_SALE_TEST=true ... npm run test:custom-sale` | FAIL during first authenticated request | Registration created an isolated test tenant, then item creation received 401 because no bearer token was available. No business assertions ran. |
| `ALLOW_BACKUP_TEST=true ... npm run test:backup` | FAIL at login setup | `assert.ok(result.token)` failed; export/import did not run. |

**Classification:** outdated test authentication, not evidence that the business workflows themselves failed. Browser `/auth/login` now intentionally uses an HttpOnly opaque session. Scripts must use `/auth/mobile/login` for bearer-based API testing or implement cookie plus CSRF handling. Approval is required before changing these existing tests.

## Playwright scenarios against the isolated database

The initial full-suite command reached two failing scenarios and was stopped by the 300-second tool timeout during the second scenario. The remaining three scenarios were then run separately. All five overall scenario statuses and causes are recorded below; none is marked passed.

| Scenario | Overall result | What was actually verified / failure cause |
|---|---|---|
| `login, live reports, ledger, PDF, theme, and responsive layout` | FAIL | Login, dashboard, sale PDF download, report tabs, settings tabs, customer statement, and theme steps completed before the responsive step failed: `getByRole('button', { name: 'Close navigation' })` matches both the overlay and sidebar close button. Selector ambiguity needs correction. |
| `expired sessions preserve and restore the requested destination` | FAIL / TIMEOUT | The test writes an invalid token into the old Zustand localStorage shape and waits for an expiry redirect. Current authentication uses an HttpOnly server session, so that action does not revoke/invalidate the cookie session. The test remained on the dashboard until timeout. |
| `POS and purchase forms create cash, credit, and server-draft documents` | FAIL / TIMEOUT | Cash sale, credit sale, and server-draft steps completed. Purchase setup selected `Custom supplier — enter name` because the test uses option index 1 after the custom option was inserted. Completion correctly stopped for the missing custom supplier name. Select a saved supplier explicitly instead of by index. |
| `custom customer, custom item, GST toggle, and dropdown interactions` | FAIL | Dropdown dismissal steps completed. The custom-item GST select was disabled because Apply GST was off; the test attempted to select 18% before enabling it. Test setup must establish the intended initial GST state without changing existing UI defaults. |
| `browser invoice PDF supports light multipage zero-GST and normal GST layouts` | FAIL | A non-empty four-page PDF was generated. The first failed assertion expected uppercase `NO GST / ZERO RATED`; current intentional PDF/UI text is `No GST / zero rated`. Later assertions did not execute and are not claimed as passed. Review remaining legacy copy expectations when repairing the test. |

Preserved initial failure artifacts are under `C:\Users\hazim\AppData\Local\Temp\opencode\powerpoint-baseline-test-failures`; current Playwright failure artifacts/traces are under `test-results`.

## Source-level issues not modified

These are documented for approval rather than silently fixed:

1. Daybook and stock-movement report party labels can show `Walk-in customer` for sales linked to saved customers because they read `Sale.customerName` without the customer relation.
2. The stock report UI reads period fields (`openingStock`, `stockIn`, `stockOut`) that `/api/reports/stock` does not provide, causing zero/empty values instead of a true period movement report.
3. Dashboard web fallback constructs its performance series from only eight `recentSales` rows, not the full selected period.
4. Existing test authentication/selectors/GST setup/PDF copy expectations are outdated as detailed above.

## Tests not yet performed

- Repaired full API workflow, backup round-trip, and custom-sale suites.
- Repaired complete Playwright suite.
- Explicit two-device login, individual revocation, revoke-all, CSRF acceptance/rejection, and legacy JWT rejection integration tests.
- Forced-offline service-worker navigation, iOS/Android installation, and real-device PWA checks.
- Stock transfers, returns, manufacturing, distributor, multi-company, custom permissions, and other unimplemented features.
- Formal Lighthouse or OWASP ZAP scans.
- Cloud database migration, connection, backup, restoration, and production multi-device tests.
- Production external-provider delivery tests for WhatsApp Business, SMS, email, payment, GST, e-invoice, e-way bill, online store, or thermal hardware.

## Conclusion

The project builds and the prior isolated test infrastructure was available during earlier checks. The currently documented automated suites are **not all green** and must not be represented as passing. The latest order fulfillment integration cases were added but could not run in this shell because Docker Desktop's named pipe is unavailable. Once the isolated stack is reachable, run the guarded order suite and address failures before relying on the feature.

## Phase 8–11 checkpoint (2026-12-12)

- `npm run test:security`: PASS, 3 checks executed (exact mutation origin matching, safe image asset validation, and no automatic provider activation from credentials alone).
- `npm run typecheck`: PASS for backend, web, and mobile.
- `npm run build`: PASS for backend and web; 39 routes generated.
- Legacy JWT acceptance/issuance and the unused JWT dependency were removed; opaque browser/native session flows remain supported. JWT-only clients must sign in again.
- `docker compose -f docker-compose.test.yml -p powerpoint-isolated-tests config --quiet`: PASS.
- Starting the isolated test stack in this session: BLOCKED before startup because Docker Desktop pipe access returned `permission denied` for `npipe:////./pipe/dockerDesktopLinuxEngine`. No API, browser, mutating, or production database tests ran in this checkpoint.
- Test stack definition is now `docker-compose.test.yml`; its database and volume are independent of root `.env` and the main Compose stack.
- Production deployment was not attempted.

See `TEST_PLAN.md` for commands and coverage. The three security tests are unit tests, not a substitute for the pending cookie/session/API integration tests.

## Order fulfillment implementation checkpoint

- Added `scripts/order-test.mjs` scenarios for order edits, partial sales/purchase fulfillment, duplicate request retries, over-fulfillment rejection, fulfillment history, stock/balance totals, and backup restore ID remapping.
- Prisma validation/client generation, backend/web typechecks, and backend/web production builds passed after the source changes; the web build emitted 39 routes.
- The new order integration script has **not** been executed. Docker Desktop's named pipe is unavailable in the current shell, and no live database was substituted.
- Required next command from the host with isolated Compose running: `ALLOW_ORDER_TEST=true API_URL=http://localhost:4001/api npm run test:orders`.
- The user has asked to defer testing while implementation continues. Do not run tests until they ask to resume that phase.
