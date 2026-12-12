# Existing Project Audit

**Revalidated:** 2026-12-12  
**Expansion target:** `C:\Users\hazim\PowerPoint`  
**Read-only old UI reference:** `C:\Projects\electric-shop-ready` (not inspected or modified for this expansion)  
**Scope:** Current source, running application, isolated test environment, and prior implementation documents. This audit supersedes stale runtime notes in the earlier checkpoint; prior implementation history is retained in `PROJECT_PROGRESS.md`.

## 1. Safety and baseline evidence

- Existing project backup from the prior checkpoint: `C:\Users\hazim\Project_Backup_Before_Changes_12-12-2026`.
- Additional pre-revalidation source archive: `C:\Users\hazim\AppData\Local\Temp\opencode\PowerPoint-pre-expansion-2026-12-12.zip`. Dependencies, builds, test output, and agent runtime files were excluded. The archive is local and may contain environment configuration; do not share it.
- The project root is not a Git repository, so review relies on backups, file-specific reports, and test evidence rather than `git diff`.
- Main stack before revalidation: MongoDB, backend, and frontend healthy at ports `27017`, `4000`, and `3000`.
- Isolated test stack: separate Compose project `powerpoint-expansion-test`, separate MongoDB volume, database `power_point_electricals_test`, and ports `27018`, `4001`, and `3001`. Destructive tests are permitted only here.
- **39 baseline screenshots** were captured from the main application before any new expansion code. They cover public pages, all principal business pages, dynamic sale/purchase/customer details, report and settings tabs, dark mode, mobile navigation, and tablet/mobile layouts.
- Screenshot manifest: `C:\Users\hazim\AppData\Local\Temp\opencode\powerpoint-ui-baseline-2026-12-12\baseline-manifest.json`.
- Baseline result: no browser runtime errors and no page-level horizontal overflow at captured widths. Authentication during screenshot capture created ordinary login-session records; no sale, purchase, item, party, payment, expense, settings, or backup business record was changed on the main database.

## 2. Architecture

| Area | Current implementation and evidence |
|---|---|
| Monorepo | npm workspaces: root, `packages/backend`, `packages/web`, `packages/mobile`; nested install strategy in `.npmrc`. |
| Frontend | Next.js 15 App Router, React 18, TypeScript, Tailwind CSS, Zustand, TanStack Query, React Hook Form, Zod, Framer Motion. See `packages/web/package.json`. |
| Backend | Node.js 20+, Express 5, TypeScript, Prisma 6, Zod, Decimal.js, bcryptjs. See `packages/backend/package.json` and `packages/backend/src/app.ts`. |
| Database | MongoDB through Prisma. Compose runs MongoDB 7 as a single-node replica set for transactions. Atlas is documented for production. |
| Native mobile | Expo/React Native scaffold with login, SecureStore session restoration, shop identity, and sign-out. Full business workflows remain on the web. See `packages/mobile/App.tsx`. |
| Authentication | Opaque server-side `UserSession` records with hashed secrets; HttpOnly browser cookie; per-session CSRF token; native bearer secret in SecureStore. Legacy JWT bearer tokens are rejected. |
| Authorization | Fixed `OWNER`, `MANAGER`, `STAFF`, and `ACCOUNTANT` roles. Web maps `OWNER` to `ADMIN`. Backend role middleware protects routes. |
| Tenant model | Each user and business record belongs to a `shopId`; registration creates a separate shop and owner. There is no account-level multi-company switcher or branch hierarchy. |
| API conventions | `/api` prefix, `{ success, data }` success envelopes, structured errors, Zod validation, paginated list responses. |
| UI system | Existing black/gold design, Anton/Inter/JetBrains Mono fonts, shared cards/tables/forms/modals/tabs/navigation and animation utilities. Key files: `packages/web/src/app/globals.css`, `tailwind.config.ts`, `components/ui.tsx`, `components/app-shell.tsx`. |
| PDF and sharing | jsPDF/autoTable invoice and table PDFs; print windows; WhatsApp `wa.me` drafts; email `mailto:` drafts. PDF attachment is manual. |
| Barcode | Keyboard-wedge/handheld scanner inputs and ZXing camera scanning in item, sale, and purchase workflows. |
| PWA | Manifest, standard and maskable icons, standalone mode, production-only service-worker registration, offline page, and cache rules limited to the offline page, icons, and hashed Next.js static assets. |
| Deployment | Docker Compose, backend/web Dockerfiles, Railway configuration, Vercel/Atlas documentation, and GitHub Actions build workflow. |

## 3. Database schema

Authoritative schema: `packages/backend/prisma/schema.prisma`.

### Models present

1. `Shop`
2. `User`
3. `UserSession`
4. `Item`
5. `Customer`
6. `Supplier`
7. `Sale`
8. `SaleItem`
9. `Purchase`
10. `PurchaseItem`
11. `Payment`
12. `Expense`
13. `Settings`
14. `SalesOrder`
15. `SalesOrderItem`
16. `PurchaseOrder`
17. `PurchaseOrderItem`

Enums cover roles, GST type, units, sale/purchase/order status, payment status/type/mode/direction, party type, expense category, and backup frequency.

### Important observations

- Sale, purchase, payment, and order records are shop-scoped. Sales/purchases/payments have shop-scoped unique number and sequence constraints; order models have analogous constraints.
- `SalesOrder` and `PurchaseOrder` now have services, registered routes, six UI pages, `Shop` order-sequence counters, one-time atomic conversion, and backup coverage. Partial fulfillment and order editing UI remain incomplete. Conversion links use nonunique tenant-scoped indexes plus an atomic guard to avoid optional-unique draft conflicts.
- `UserSession` is live in the current application, contrary to the earlier checkpoint. The main app restores cookie sessions and displays active devices. The isolated test database was schema-applied by the existing Docker entrypoint; no schema command was run against the main database during this revalidation.
- Calculations use `Decimal.js` before persistence, but Prisma monetary and quantity fields use `Float`. A data-preserving fixed-precision strategy is still required for strict long-term financial storage.
- No general ledger/account/journal, warehouse, stock-transfer, batch/expiry/serial, return document, manufacturing, price-list, branch, custom-role, generalized audit-event, login-history, or communication-provider models exist.
- App backup currently exports the original business collections, users, shop, and settings. It does not include sessions, sales orders, or purchase orders. Restore is intentionally destructive within one shop and owner-confirmed.

## 4. Authentication and sessions

Evidence: `packages/backend/src/routes/auth.ts`, `middleware/auth.ts`, `services/sessions.ts`, `packages/web/src/lib/{api,store,services}.ts`, `packages/mobile/App.tsx`.

- Browser login/registration creates an opaque random session secret; MongoDB stores only its SHA-256 hash.
- Browser cookie is HttpOnly. Production configuration sets Secure and SameSite=None; development uses SameSite=Lax.
- Default duration is seven days. Remember Me off uses 12 hours.
- Cookie-authenticated mutations require `X-CSRF-Token`, compared using a timing-safe check.
- Current web persisted Zustand state excludes the token. The placeholder `cookie-session` is not an authorization credential. CSRF data is held in memory and restored through `/auth/me`.
- Active-device listing, individual revocation, revoke-all, logout, password-change/reset revocation, and deactivation revocation are implemented.
- Legacy JWT tokens have been retired so supported sessions are individually server-revocable. JWT-only clients must sign in again.
- Native mobile uses `/auth/mobile/login` and SecureStore.
- Login activity is limited to `lastLoginAt` and session metadata; there is no immutable login-history log or scheduled expired-session cleanup.

## 5. Existing frontend routes

### Public and system

- `/`, `/login`, `/register`, `/offline`, `/manifest.webmanifest`, `/sw.js`, and framework error/not-found routes.

### Main application

- `/dashboard`
- `/sales`, `/sales/new`, `/sales/[id]`, `/sales/[id]/edit`
- `/purchases`, `/purchases/new`, `/purchases/[id]`, `/purchases/[id]/edit`
- `/items`, `/items/new`, `/items/[id]/edit`
- `/customers`, `/customers/[id]`
- `/suppliers`
- `/payments`
- `/expenses`
- `/reports`
- `/cashbook`
- `/daybook`
- `/stock-valuation`
- `/stock-movements`
- `/trade-analytics`
- `/sessions`
- `/settings`

No quotation, proforma, delivery-challan, order-management, return, warehouse, manufacturing, general-ledger, branch, custom-role, or company-switching page exists.

### Reusable UI and workflows

Shared primitives are in `packages/web/src/components/ui.tsx`; shell/navigation in `app-shell.tsx`; sale/purchase workflows in `transaction-form.tsx` and `transaction-detail.tsx`; item, party, payment, expense, and custom-item forms have separate components. New modules must reuse these rather than introducing a parallel design system.

## 6. Existing API surface

Mounted groups in `packages/backend/src/app.ts`:

- `/api/auth`: register, login, mobile login, me, refresh, logout, change password, sessions list/revoke/revoke-all.
- `/api/shop`: profile and stats.
- `/api/items`: CRUD/deactivation, categories, low/out-of-stock filtering, HSN suggestion, bulk stock updates.
- `/api/customers` and `/api/suppliers`: CRUD/deactivation, statement, credit limit, credit adjustment.
- `/api/sales`: list/create/detail/update/cancel, next number, HSN summary, linked payments.
- `/api/purchases`: list/create/detail/update/cancel, next number, linked payments.
- `/api/payments`: list/create/detail/update/delete and summary.
- `/api/expenses`: list/create/detail/update/delete and category summary.
- `/api/reports`: dashboard, GSTR-1, GSTR-3B, stock/valuation, profit/loss, sales-purchase analytics, daybook, stock movements, cashbook.
- `/api/users`: owner-only administration and password reset.
- `/api/settings`: read/update.
- `/api/backup`: export and owner-confirmed destructive restore.
- `/health` and `/api/health`.

There are no registered sales-order or purchase-order routes despite their Prisma models.

## 7. Existing business logic

- GST/non-GST sale invoices and purchase bills; intra-state CGST/SGST and inter-state IGST.
- Per-line and order-level discounts, round-off, sequential shop-scoped invoice/bill/payment numbers.
- Draft and completed states; completed sales decrement stock, purchases increment stock; edits and cancellation reconcile stock and outstanding balances transactionally.
- Custom sale lines and one-off customer snapshots; custom suppliers are created through the existing supplier service before purchase creation.
- Cash/immediate and credit workflows, partial payments, multiple payment-mode records, party balances and credit-limit enforcement on completed sales.
- Customer and supplier statements with running Dr/Cr balances.
- Expense categories, payment summaries, current stock valuation, derived sale/purchase stock movements, daybook, cashbook, trade analytics, GSTR preparation, and operational P&L.
- JSON backup export/import with credential preservation.
- Current invoice/statement/report PDF, CSV in selected reports, print, and user-initiated WhatsApp/email drafts.

## 8. Testing and deployment assets

- Playwright: `tests/web/acceptance.spec.ts` and `tests/web/invoice-pdf.spec.ts`.
- Node integration scripts: smoke, guarded workflow, guarded backup round-trip, and guarded custom-sale/backup test.
- CI: `.github/workflows/ci.yml` runs install, audit, Prisma generation, backend/web build, all-package typecheck, mobile bundle, and Compose validation. It does not run the mutating integration suites.
- Docker entrypoint applies Prisma schema with `db push`; this is not a versioned, data-preserving migration system and must not be used as an unreviewed production migration.
- Deployment guidance: `README.md`, `DEPLOYMENT_GUIDE.md`, `DATABASE_INTEGRATION_TOMORROW.md`, `railway.json`.

## 9. Revalidation results

- `npm run typecheck`: **PASS** for backend, web, and mobile.
- `npm run build`: **PASS** for backend and web; 27 Next.js route entries emitted. Next.js patched missing optional SWC lockfile metadata and requested an npm install to normalize it.
- `npm run build:mobile`: **PASS**; Android Hermes bundle generated.
- `npm audit`: **PASS**, 0 reported vulnerabilities.
- `docker compose config --quiet`: **PASS**.
- Main runtime health and 39-screen baseline: **PASS**; no captured runtime errors.
- Isolated test Docker stack build and health: **PASS**.
- Existing `npm run smoke` against isolated API: **FAIL** because the script requires a bearer token from browser `/auth/login`, which now correctly returns cookie-session data rather than a bearer secret.
- Guarded workflow, backup, and custom-sale scripts: **FAIL at authentication setup for the same outdated token assumption**; business assertions did not run.
- Existing browser suite: first scenario failed on an ambiguous `Close navigation` selector; expiry scenario timed out because it tries to invalidate an obsolete localStorage JWT. Other scenarios were run separately; see `TEST_REPORT.md` for final results.
- Docker build notice: `@zxing/library` declares Node `>=24`, while the current frontend Docker image uses Node 22. Installation/build succeeded, but engine alignment needs review before production dependency changes.

## 10. Security observations

Positive controls include bcrypt, opaque hashed sessions, CSRF checks, backend role checks, shop scoping, Helmet, origin-restricted CORS, API/auth rate limits, Zod validation, secure production cookie settings, environment validation, and production error masking.

Remaining limitations:

- Legacy JWTs are no longer accepted. Reauthentication is required for clients that stored them.
- No general audit log, login-history retention policy, or custom permission system exists.
- LocalStorage contains non-secret user/shop/theme/cart state and device recovery drafts. It does not contain the browser auth token; recovery drafts may still contain business/customer data and need an explicit privacy decision.
- Logo/QR image input is converted to PNG client-side and constrained by string length in backend validation. Generic bill attachments and a hardened server-side file-upload pipeline do not exist.
- JSON body limit is 50 MB for backup support; backup restore is privileged and destructive and must remain isolated from tests/production unless explicitly approved.
- Service-worker code excludes API responses and private navigation HTML from cache.
- No authorized GST, messaging, payment, online-store, or printer-device provider is configured.

## 11. Existing issues requiring approval before modification

The following are documented here rather than silently fixed:

1. **Outdated integration-test authentication:** smoke/workflow/backup/custom-sale scripts expect `/auth/login` to return a bearer token. They need to use `/auth/mobile/login` or explicit cookie+CSRF handling.
2. **Outdated browser tests:** the mobile navigation selector is ambiguous, and the expiry scenario manipulates an obsolete localStorage token instead of revoking a server session.
3. **Party labels in daybook/stock movements:** backend report rows use `Sale.customerName` without including the related customer, so sales linked to saved customers can appear as `Walk-in customer` (`services/reports.ts`).
4. **Stock report movement columns:** the UI reads `openingStock`, `stockIn`, and `stockOut`, but `GET /reports/stock` returns a current snapshot without those fields, causing zero/empty values rather than a true period movement report.
5. **Dashboard performance series:** the web fallback builds its series from only the eight `recentSales` rows returned by the dashboard endpoint, not the full selected-period dataset.

These issues do not block adding separate, genuinely missing modules, but they must not be changed without the user's approval as required by the master prompt.

## 12. Audit conclusion

Phase 1 inspection is complete for the current target. Feature-level classifications are in `FEATURE_DETECTION_REPORT.md`; test evidence is in `TEST_REPORT.md`; UI baseline and preservation rules are in `EXISTING_FEATURES_PRESERVATION_REPORT.md`. Existing working modules must remain untouched. Incomplete order schemas should be completed only through their intended modules, not duplicated. Cloud production integration, external providers, and unapproved bug fixes remain pending.
