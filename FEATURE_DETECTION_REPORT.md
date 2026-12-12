# Feature Detection Report

**Revalidated:** 2026-12-12  
**Target:** `C:\Users\hazim\PowerPoint`  
**Method:** Full source/schema/route review plus the runtime evidence recorded in `TEST_REPORT.md`. “Working” means a real implementation exists and is supported by current or documented test evidence; it does not mean every external provider or production environment has been validated.

## Status key

- **EXISTING AND WORKING:** Leave unchanged unless a new requirement explicitly extends it.
- **EXISTING BUT INCOMPLETE:** Reuse the existing implementation and add only missing capability.
- **EXISTING BUT BUGGY:** Concrete defect identified; approval is required before modification.
- **NOT IMPLEMENTED:** No implementation was found; add separately without duplicating existing modules.
- **REQUIRES EXTERNAL INTEGRATION:** Requires a provider, authorized credentials, hardware, or successful provider testing.
- **REQUIRES CLOUD DATABASE:** Requires the production cloud database, schema rollout, and cloud validation planned for the next phase.

Path abbreviations: `API` = `packages/backend/src`; `WEB` = `packages/web/src`; `SCHEMA` = `packages/backend/prisma/schema.prisma`; `TESTS` = `tests` and `scripts`.

## A. Billing and invoicing

| Requested capability | Status | Existing location / required work |
|---|---|---|
| GST invoices | EXISTING AND WORKING | `API/services/sales.ts`, `API/utils/gst.ts`, `WEB/components/transaction-form.tsx`; preserve. |
| Non-GST invoices | EXISTING AND WORKING | Zero-rate lines and Apply GST off in transaction form/PDF; preserve. |
| Retail invoices | EXISTING AND WORKING | Existing POS sale and A4 invoice flow. |
| Wholesale invoices | EXISTING BUT INCOMPLETE | `Item.wholesalePrice` exists, but no wholesale invoice/pricing workflow; add pricing selection without duplicating Sale. |
| Tax-exclusive pricing | EXISTING AND WORKING | `API/utils/gst.ts` calculates tax on taxable line value. |
| Tax-inclusive pricing | NOT IMPLEMENTED | Add an explicit inclusive-rate mode and reverse-calculation tests; do not alter existing exclusive behavior. |
| Custom invoice numbering | EXISTING BUT INCOMPLETE | Sequential numbers exist; `API/services/common.ts` uses fixed `INV-year-month-seq`; UI prefix is read-only. Add separate configuration if approved. |
| Invoice templates | EXISTING BUT INCOMPLETE | One A4 layout with logo/footer/bank options in `WEB/lib/pdf.ts`; no multiple templates/designer. |
| Quotations and estimates | NOT IMPLEMENTED | Add a separate document lifecycle and convert to Sale without changing invoice tables unnecessarily. |
| Proforma invoices | NOT IMPLEMENTED | Add a separate non-posting proforma document type/workflow. |
| Sales orders | EXISTING BUT INCOMPLETE | Draft/confirmed/cancelled lifecycle, editing before fulfillment, selected-quantity partial fulfillment, linked credit sales, idempotent request IDs, and backup remapping are implemented in source. Isolated runtime and backup round-trip verification remain pending; returns and delivery challans are not implemented. |
| Delivery challans | NOT IMPLEMENTED | Add separate delivery documents linked to orders/invoices. |
| Credit notes | NOT IMPLEMENTED | Add an auditable return/credit-note workflow; generic payment adjustments are not a substitute. |
| Debit notes | NOT IMPLEMENTED | Add a supplier-side debit-note workflow. |
| Sales returns | NOT IMPLEMENTED | Add linked returns that restore stock and reverse balances without deleting invoices. |
| Item-wise discounts | EXISTING AND WORKING | Line `discount` in sale/purchase validation and GST calculations. |
| Overall discounts | EXISTING AND WORKING | `discount`/`orderDiscount` with proportional allocation in `API/utils/gst.ts`. |
| Multiple payment methods | EXISTING AND WORKING | Cash, UPI, card, bank transfer, cheque, adjustment, other in `PaymentMode`; initial split-tender UI is not present. |
| Split tender in one checkout | NOT IMPLEMENTED | Add multiple allocations only if required; do not weaken existing single initial payment. |
| Partial payments | EXISTING AND WORKING | `paidAmount`, `balanceAmount`, `PARTIAL`, linked payment service. |
| Due payments | EXISTING AND WORKING | Outstanding balances and due dates on sales/purchases. |
| Payment reminders | EXISTING BUT INCOMPLETE | User-initiated WhatsApp drafts in `WEB/app/(dashboard)/customers/page.tsx`; no scheduled/provider delivery or complete reminder log. |
| Invoice PDF generation | EXISTING AND WORKING | `WEB/lib/pdf.ts` and invoice PDF browser spec. |
| Invoice printing | EXISTING AND WORKING | `printInvoicePdf` and transaction detail actions. |
| WhatsApp invoice sharing | EXISTING BUT INCOMPLETE | Opens `wa.me` and downloads PDF; user must attach/send. Not Business API delivery. |
| Email invoice sharing | EXISTING BUT INCOMPLETE | Opens `mailto:` and downloads PDF; user must attach/send. |
| Invoice history | EXISTING AND WORKING | Sale register/detail and timestamps. |
| Invoice modification history | NOT IMPLEMENTED | No immutable before/after revision model or API; add audit history rather than changing current invoice retention. |
| Invoice cancellation and reversal | EXISTING AND WORKING | `cancelSale` retains the document and reconciles stock/outstanding state. |

## B. Inventory management

| Requested capability | Status | Existing location / required work |
|---|---|---|
| Product management | EXISTING AND WORKING | `Item` model, item routes/forms. |
| Service management | EXISTING BUT INCOMPLETE | One-off custom sale services exist; no persisted product/service type or service catalogue. |
| Product categories | EXISTING AND WORKING | String category, category endpoint/filter. |
| Product variants | NOT IMPLEMENTED | No parent/variant model or option matrix. |
| SKU management | EXISTING AND WORKING | `Item.sku`, scoped duplicate check and search. |
| Barcode generation | NOT IMPLEMENTED | No barcode image/label generation. |
| Barcode scanning | EXISTING AND WORKING | `WEB/lib/barcode-scanner.ts`, scanner inputs in item/transaction screens. |
| Units of measurement | EXISTING AND WORKING | `Unit` enum and item/line fields. |
| Stock tracking | EXISTING AND WORKING | Atomic stock deltas in `API/services/common.ts`. |
| Opening stock | EXISTING BUT INCOMPLETE | `openingStock` initializes current stock only; no dated opening-stock ledger entry. |
| Closing stock history | EXISTING BUT INCOMPLETE | Current stock exists; no historical as-of balance. |
| Stock adjustments | EXISTING BUT INCOMPLETE | Bulk SET/INCREMENT/DECREMENT exists; reason is accepted but no durable stock-adjustment event is stored. |
| Stock transfers | NOT IMPLEMENTED | No source/destination warehouse transfer lifecycle. |
| Multiple warehouses/godowns | NOT IMPLEMENTED | `Item.location` is only free text; no warehouse model or scoped stock. |
| Low-stock alerts | EXISTING AND WORKING | Threshold fields, endpoints, dashboard/list indicators. |
| Out-of-stock alerts | EXISTING AND WORKING | `outOfStock` query and stock displays. |
| Current inventory valuation | EXISTING AND WORKING | `stockReport` uses quantity × current purchase price and retail value. |
| Historical/batch valuation | NOT IMPLEMENTED | Requires lot/cost layers or an explicitly documented valuation method. |
| Batch tracking | NOT IMPLEMENTED | No batch model. |
| Expiry-date tracking | NOT IMPLEMENTED | No expiry model/alerts. |
| Serial-number tracking | NOT IMPLEMENTED | No serialized unit model/workflow. |
| Inventory movement history | EXISTING BUT INCOMPLETE | `/stock-movements` derives sales/purchases only; no persisted manual/transfer/return/as-of ledger. |
| Purchase/sales stock synchronization | EXISTING AND WORKING | Transactional sale/purchase create/edit/cancel services. |

## C. Purchase management

| Requested capability | Status | Existing location / required work |
|---|---|---|
| Purchase bills | EXISTING AND WORKING | `API/services/purchases.ts`, purchase pages. |
| Purchase orders | EXISTING BUT INCOMPLETE | Draft/confirmed/cancelled lifecycle, editing before fulfillment, selected-quantity partial fulfillment, linked credit purchases, idempotent request IDs, and backup remapping are implemented in source. Isolated runtime and backup round-trip verification remain pending; returns and attachments are not implemented. |
| Purchase returns | NOT IMPLEMENTED | Add linked return/debit-note workflow with stock and payable reversal. |
| Supplier invoices | EXISTING AND WORKING | Supplier bill and `supplierBillNumber` fields. |
| Supplier payments | EXISTING AND WORKING | Payment service and supplier ledger. |
| Partial payments | EXISTING AND WORKING | Purchase paid/balance/payment status. |
| Purchase discounts | EXISTING AND WORKING | Line and order discount fields/calculation. |
| Purchase tax calculations | EXISTING AND WORKING | Shared GST calculator with purchase persistence. |
| Outstanding purchase amounts | EXISTING AND WORKING | Supplier and purchase outstanding balances. |
| Purchase history | EXISTING AND WORKING | Purchase register/detail/timestamps. |
| Supplier-wise purchase reports | EXISTING BUT INCOMPLETE | Filters and trade analytics exist; no dedicated supplier-wise export/report suite. |
| Purchase bill attachments | NOT IMPLEMENTED | No attachment metadata, upload pipeline, or secure file storage. |

## D. Customer and supplier management

| Requested capability | Status | Existing location / required work |
|---|---|---|
| Customer profiles | EXISTING AND WORKING | Customer model/CRUD/pages. |
| Supplier profiles | EXISTING AND WORKING | Supplier model/CRUD/pages. |
| Contact details | EXISTING AND WORKING | Phone/email/contact person fields. |
| Billing address | EXISTING AND WORKING | Single party address/city/state/pincode set. |
| Separate shipping addresses | NOT IMPLEMENTED | No separate shipping address model or selection. |
| GSTIN information | EXISTING AND WORKING | Party/shop GSTIN fields and format validation. |
| Customer credit limits | EXISTING AND WORKING | `creditLimit` and completed-sale enforcement in `API/services/sales.ts`. |
| Customer outstanding balances | EXISTING AND WORKING | Customer `balance` and statements. |
| Supplier outstanding balances | EXISTING AND WORKING | Supplier `balance` and statements. |
| Transaction history | EXISTING AND WORKING | Sale/purchase/payment lists and party statements. |
| Customer groups | NOT IMPLEMENTED | No group model or assignment. |
| Supplier groups | NOT IMPLEMENTED | No group model or assignment. |
| Customer statements | EXISTING AND WORKING | `API/services/statements.ts`, customer detail exports. |
| Supplier statements | EXISTING AND WORKING | Same statement service and supplier exports. |
| Payment reminders | EXISTING BUT INCOMPLETE | Manual customer WhatsApp drafts; no supplier reminder flow, scheduler, or provider delivery log. |

## E. GST and tax management

| Requested capability | Status | Existing location / required work |
|---|---|---|
| GST calculations | EXISTING AND WORKING | Decimal-based shared calculator. |
| CGST/SGST/IGST | EXISTING AND WORKING | Intra/inter GST behavior in `API/utils/gst.ts`. |
| Local GSTIN format validation | EXISTING AND WORKING | Zod GSTIN patterns in validations. |
| Live GSTIN verification | REQUIRES EXTERNAL INTEGRATION | No authorized GSTN/GSP provider; do not claim live verification. |
| HSN codes | EXISTING AND WORKING | Item/line HSN fields and local suggestion table. |
| SAC handling | EXISTING BUT INCOMPLETE | Custom service code uses the same numeric field; no distinct SAC metadata/rate catalogue. |
| Configurable tax rates | EXISTING AND WORKING | Backend accepts 0–100 with line defaults and common UI rates. |
| GST reports | EXISTING AND WORKING | GSTR-1, GSTR-3B, HSN summary preparation endpoints. |
| Sales tax summaries | EXISTING AND WORKING | GSTR-1 and sales financials. |
| Purchase tax summaries | EXISTING AND WORKING | GSTR-3B input-tax aggregation. |
| Input tax credit records | EXISTING BUT INCOMPLETE | Computed from completed purchases; no eligibility adjustments/document review register. |
| GSTR-related preparation | EXISTING AND WORKING | Reports explicitly remain management aids, not filed returns. |
| Official GST filing | REQUIRES EXTERNAL INTEGRATION | No authorized integration; never claim filing. |
| E-invoice | REQUIRES EXTERNAL INTEGRATION | Requires eligible authorized IRP/GSP integration and testing. |
| E-way bill | REQUIRES EXTERNAL INTEGRATION | Requires authorized provider integration and testing. |
| Tax liability reports | EXISTING AND WORKING | GSTR-3B net liability summary with review note. |

## F. Accounting and financial management

| Requested capability | Status | Existing location / required work |
|---|---|---|
| Cash book | EXISTING BUT INCOMPLETE | `/cashbook` report exists; opening cash balance is not configured and movement starts at zero. |
| Bank book | EXISTING BUT INCOMPLETE | Payment-mode filtering exists, but there are no bank accounts or bank-specific books. |
| Account ledger | EXISTING BUT INCOMPLETE | Customer/supplier ledgers exist; no chart-of-accounts ledger. |
| General ledger | NOT IMPLEMENTED | No double-entry account/journal models. |
| Journal entries | NOT IMPLEMENTED | Add balanced journal workflow with debit=credit enforcement. |
| Payment entries | EXISTING AND WORKING | Payment model/routes/services. |
| Receipt entries | EXISTING AND WORKING | Receipt direction and linked balances. |
| Contra entries | NOT IMPLEMENTED | No cash/bank transfer journal. |
| Expense management | EXISTING AND WORKING | Expense CRUD/categories/reports. |
| Income management | EXISTING BUT INCOMPLETE | Sales revenue exists; no separate other-income account/entry workflow. |
| Accounts payable | EXISTING AND WORKING | Supplier outstanding data. |
| Accounts receivable | EXISTING AND WORKING | Customer outstanding data. |
| Outstanding payments | EXISTING AND WORKING | Sale/purchase/party outstanding reports and filters. |
| Profit and loss statement | EXISTING AND WORKING | Operational P&L from sales COGS and expenses; not a full GL statement. |
| Balance sheet | NOT IMPLEMENTED | Requires complete account balances and double-entry books. |
| Trial balance | NOT IMPLEMENTED | Requires balanced general-ledger entries. |
| Cash flow statement | EXISTING BUT INCOMPLETE | Cashbook shows movements; no formal operating/investing/financing statement. |
| Day book | EXISTING AND WORKING | `/daybook` remains an operational event register, not a GL ledger. Saved-customer labels are corrected and covered by workflow assertions. |
| Bank reconciliation | NOT IMPLEMENTED | No bank statement import, matching, or reconciliation model. |
| Financial year management | EXISTING BUT INCOMPLETE | `financialYearStart` exists; no year selection/close/reopen controls. |
| Party opening balances | EXISTING AND WORKING | Customer/supplier `openingBalance` and statement initialization. |
| Cash/bank opening and closing balances | NOT IMPLEMENTED | Add account-level opening balances and closing history before presenting a true cash/bank balance. |
| Fixed-precision currency storage | EXISTING BUT INCOMPLETE | Decimal calculations exist; Prisma persists `Float`. Requires reviewed data-preserving migration. |

## G. Business reports and analytics

| Requested capability | Status | Existing location / required work |
|---|---|---|
| Sales reports | EXISTING AND WORKING | Dashboard, register, sales-purchase analytics. |
| Purchase reports | EXISTING AND WORKING | Dashboard, register, sales-purchase analytics. |
| Current stock report | EXISTING AND WORKING | `/api/reports/stock` current snapshot. |
| Period stock report columns | EXISTING BUT INCOMPLETE | `/reports/stock` now returns reconstructed opening/in/out/closing values with tests. Manual adjustments/transfers/returns and historical price changes remain outside the reconstruction basis. |
| Inventory valuation | EXISTING AND WORKING | `/stock-valuation` current cost/retail valuation. |
| Profit and loss reports | EXISTING AND WORKING | `/reports/profit-loss`. |
| GST reports | EXISTING AND WORKING | GSTR-1/GSTR-3B/HSN summary. |
| Expense reports | EXISTING AND WORKING | Category summary and P&L breakdown. |
| Customer reports | EXISTING AND WORKING | Statements and trade analytics. |
| Supplier reports | EXISTING AND WORKING | Statements and trade analytics. |
| Outstanding payment reports | EXISTING AND WORKING | Balances in dashboard/shop/party/document data. |
| Cash flow reports | EXISTING BUT INCOMPLETE | Cashbook only; no formal cash-flow statement. |
| Item-wise sales reports | EXISTING AND WORKING | `salesPurchaseAnalytics` item aggregation. |
| Category-wise sales reports | NOT IMPLEMENTED | Add category aggregation from actual sale lines/items. |
| Daily reports | EXISTING AND WORKING | Date filters and day-level series/grouping where supplied. |
| Weekly reports | EXISTING BUT INCOMPLETE | Custom ranges work; no explicit weekly grouping/preset. |
| Monthly reports | EXISTING AND WORKING | Month presets and month-to-date dashboard. |
| Yearly reports | EXISTING AND WORKING | Year and financial-year presets. |
| Date-range filters | EXISTING AND WORKING | `dateQuery` and report screens. |
| Dashboard statistics | EXISTING AND WORKING | Actual shop-scoped aggregates. |
| Dashboard full-period revenue series | EXISTING AND WORKING | Backend `dailyRevenueSeries` now uses all selected-period completed sales and reconciles to dashboard totals in workflow tests. |
| PDF export | EXISTING AND WORKING | Invoice, statements, and current report tables. |
| CSV export | EXISTING AND WORKING | Available in selected reports/statements/pages. |
| Excel export | NOT IMPLEMENTED | CSV is not a native Excel workbook; add XLSX only where needed. |

## H. Retail and POS

| Requested capability | Status | Existing location / required work |
|---|---|---|
| POS billing | EXISTING AND WORKING | `/sales/new` and sale service. |
| Fast checkout | EXISTING AND WORKING | F2 search, barcode add, live totals, save/print. |
| Barcode-based billing | EXISTING AND WORKING | Handheld and camera scanner flow. |
| Thermal printer support | REQUIRES EXTERNAL INTEGRATION | Browser A4 print exists; direct thermal format/device bridge requires target hardware testing. |
| Multiple payment methods | EXISTING AND WORKING | Existing payment-mode choices and payment records. |
| Cash register management | NOT IMPLEMENTED | No register/cash-drawer model. |
| Shift opening and closing | NOT IMPLEMENTED | No shift/cash-count lifecycle. |
| Counter-wise sales | EXISTING BUT INCOMPLETE | `createdById` exists, but no counter entity/assignment/report. |
| Retail stock management | EXISTING AND WORKING | Existing stock synchronization and alerts. |
| Returns and exchanges | NOT IMPLEMENTED | No POS return/exchange workflow. |
| Retail sales reports | EXISTING AND WORKING | Sales register/dashboard/analytics. |

## I. Distributor and wholesale

| Requested capability | Status | Existing location / required work |
|---|---|---|
| Wholesale pricing | EXISTING BUT INCOMPLETE | `Item.wholesalePrice` exists but is not selected by a pricing workflow. |
| Customer-specific pricing | NOT IMPLEMENTED | No customer-price override model. |
| Multiple price lists | NOT IMPLEMENTED | No price-list model or effective-date rules. |
| Bulk product management | EXISTING BUT INCOMPLETE | Bulk stock updates exist; no bulk product import/editor for all fields. |
| Bulk sales orders | EXISTING BUT INCOMPLETE | Order APIs/UI now work with up to 200 lines per order and pagination. No spreadsheet/bulk-import workflow yet. |
| Distributor stock management | EXISTING BUT INCOMPLETE | Single-shop stock works; no distributor warehouse allocation. |
| Godown management | NOT IMPLEMENTED | No godown/warehouse module. |
| Stock transfers | NOT IMPLEMENTED | No transfer lifecycle. |
| Delivery management | NOT IMPLEMENTED | No delivery assignment/status/challan. |
| Credit sales | EXISTING AND WORKING | Existing credit sale and party balance. |
| Customer credit limits | EXISTING AND WORKING | Backend sale enforcement. |
| Salesperson management | EXISTING BUT INCOMPLETE | `createdById` tracks creator; no dedicated salesperson role, assignment, target, or commission. |
| Distributor reports | EXISTING BUT INCOMPLETE | Generic reports exist; no dedicated distributor/territory/reporting suite. |

## J. Manufacturing

All capabilities below are **NOT IMPLEMENTED** unless noted otherwise. No manufacturing model, route, or UI was found. Add them as a separate optional module after inventory/order foundations are stable.

| Requested capability | Status | Required work |
|---|---|---|
| Raw material management | NOT IMPLEMENTED | Reuse Item with a future item-type/material classification; do not duplicate inventory. |
| Finished goods management | NOT IMPLEMENTED | Add finished-good classification and stock semantics. |
| Bill of Materials (BOM) | NOT IMPLEMENTED | Add versioned BOM header/components. |
| Production orders | NOT IMPLEMENTED | Add production lifecycle separate from sales/purchase orders. |
| Production planning | NOT IMPLEMENTED | Add schedule/quantity/status planning. |
| Material consumption | NOT IMPLEMENTED | Add transactional raw-material stock consumption. |
| Manufacturing cost calculations | NOT IMPLEMENTED | Add material/labour/overhead cost ledger. |
| Work-in-progress tracking | NOT IMPLEMENTED | Add WIP status and valuation policy. |
| Finished-goods stock updates | NOT IMPLEMENTED | Add atomic output stock posting linked to production. |
| Production wastage | NOT IMPLEMENTED | Add reasoned wastage quantities and audit history. |
| Manufacturing reports | NOT IMPLEMENTED | Add actual-record production/cost/wastage reports. |

## K. Marketing and customer retention

| Requested capability | Status | Existing location / required work |
|---|---|---|
| Customer loyalty points | NOT IMPLEMENTED | Add rules, ledger, earn/redeem posting. |
| Customer rewards | NOT IMPLEMENTED | Add reward catalog/redemption linked to loyalty ledger. |
| Discount campaigns | NOT IMPLEMENTED | Add campaign rules without overwriting normal invoice discounts. |
| Promotional offers | NOT IMPLEMENTED | Add scoped offers and eligibility tracking. |
| Customer groups | NOT IMPLEMENTED | No group model; also required for targeted campaigns. |
| WhatsApp chat drafts | EXISTING BUT INCOMPLETE | `wa.me` user-initiated links only. |
| WhatsApp Business integration | REQUIRES EXTERNAL INTEGRATION | Provider, templates, consent, credentials, delivery/error logs required. |
| SMS integration | REQUIRES EXTERNAL INTEGRATION | No SMS gateway or credentials. |
| Email communication | EXISTING BUT INCOMPLETE | `mailto:` drafts; provider-sent email and attachments need an email service. |
| Provider-sent email service | REQUIRES EXTERNAL INTEGRATION | Configure authorized provider and test actual delivery. |
| Payment reminders | EXISTING BUT INCOMPLETE | Manual drafts exist; no scheduled provider sends or complete communication history. |
| Customer engagement history | EXISTING BUT INCOMPLETE | Transaction history exists; communications/reminder engagement is not logged centrally. |
| Online product catalogue | NOT IMPLEMENTED | Add a public read-only catalogue only after privacy/tenant publication rules are designed. |
| Online store integration | REQUIRES EXTERNAL INTEGRATION | No store provider, mapping, order sync, or credentials. |

## L. Multi-company and multi-branch

| Requested capability | Status | Existing location / required work |
|---|---|---|
| Multiple business profiles | EXISTING BUT INCOMPLETE | Separate shop registrations exist, but one user belongs to one shop. |
| Multiple companies under one account | NOT IMPLEMENTED | Requires account/company membership model and authorization redesign. |
| Multiple branches | NOT IMPLEMENTED | No branch model or branch-scoped records. |
| Separate company settings | EXISTING BUT INCOMPLETE | Each Shop has settings, but there is no company switch/membership UI. |
| Separate invoice numbering per shop | EXISTING AND WORKING | Shop-scoped unique sequences/constraints. |
| Separate financial records per shop | EXISTING AND WORKING | Business records are shop-scoped. |
| Branch-wise reports | NOT IMPLEMENTED | Requires branch assignment and scoped reports. |
| Company switching | NOT IMPLEMENTED | No membership selection or switch flow. |
| Role-based company access | EXISTING BUT INCOMPLETE | Role is enforced within the user’s single shop; no per-company role membership. |
| Data isolation between companies | EXISTING AND WORKING | Existing shop scoping and prior tenant-isolation test evidence; reverify after any membership redesign. |
| Production multi-company cloud synchronization | REQUIRES CLOUD DATABASE | Requires cloud schema rollout, isolation tests, backup, and deployment. |

## M. Employee and permission management

| Requested capability | Status | Existing location / required work |
|---|---|---|
| Owner | EXISTING AND WORKING | `OWNER`, mapped to `ADMIN` in web. |
| Administrator | EXISTING AND WORKING | Same owner/admin administration path; do not create a duplicate role without a requirement distinction. |
| Manager | EXISTING AND WORKING | Fixed role and backend checks. |
| Accountant | EXISTING AND WORKING | Fixed role and finance/report permissions. |
| Salesperson | NOT IMPLEMENTED | Generic STAFF sells, but no dedicated salesperson role/commissions. |
| Cashier | NOT IMPLEMENTED | Generic STAFF exists, but no POS/cashier-specific permission set. |
| Custom roles | NOT IMPLEMENTED | No role/permission editor or dynamic policy storage. |
| Module-level permissions | EXISTING BUT INCOMPLETE | Fixed backend role checks exist; no customizable module/action grants. |
| Read-only access | EXISTING BUT INCOMPLETE | GET routes are broadly available to roles, but no explicit read-only role/policy. |
| Employee activity history | EXISTING BUT INCOMPLETE | `createdById` and timestamps exist; no comprehensive activity audit trail. |
| Login history | EXISTING BUT INCOMPLETE | `lastLoginAt` and sessions exist; no immutable login-attempt history. |
| Audit logs | NOT IMPLEMENTED | Add append-only actor/action/entity/before-after records for sensitive mutations. |
| Backend-enforced permissions | EXISTING AND WORKING | `requireAuth` and `requireRole` are on API routes, not only UI hiding. |

## N. Advanced and Pro-level capabilities

| Requested capability | Status | Existing location / required work |
|---|---|---|
| Advanced inventory | EXISTING BUT INCOMPLETE | Basic stock works; variants/lots/serials/warehouses are missing. |
| Multiple godowns | NOT IMPLEMENTED | Add warehouse module with scoped stock. |
| Advanced stock reports | EXISTING BUT INCOMPLETE | Current valuation and derived movements exist; no complete persistent movement ledger. |
| Advanced analytics | EXISTING BUT INCOMPLETE | Trade analytics exists; no full-period trends, custom dashboards, or scheduled analysis. |
| Custom invoice configuration | EXISTING BUT INCOMPLETE | Fixed template/number format; logo/footer/bank options exist. |
| Advanced customer/supplier management | EXISTING BUT INCOMPLETE | Core CRM works; groups, price lists, shipping, engagement are missing. |
| Advanced accounting reports | EXISTING BUT INCOMPLETE | Operational reports exist; GL, balance sheet, trial balance are missing. |
| Employee permission management | EXISTING BUT INCOMPLETE | Fixed roles only. |
| Business backup | EXISTING AND WORKING | Authenticated JSON export with sensitive-data warnings. |
| Business restoration | EXISTING AND WORKING | Owner-confirmed transactional restore; use only on an explicitly selected target. |
| Scheduled automatic backup | NOT IMPLEMENTED | Frequency setting has no scheduler or verified remote backup target. |
| Multi-device synchronization | REQUIRES CLOUD DATABASE | Local shared MongoDB works; production multi-device cloud synchronization needs Atlas/deployment testing. |
| Advanced sales workflows | EXISTING BUT INCOMPLETE | Basic sales orders, editing, and partial fulfillment are implemented in source; isolated runtime verification, returns, quotations, and challans remain. |
| Advanced purchase workflows | EXISTING BUT INCOMPLETE | Basic purchase orders, editing, and partial fulfillment are implemented in source; isolated runtime verification, returns, and attachments remain. |
| Advanced exports | EXISTING BUT INCOMPLETE | PDF/CSV coverage varies; native XLSX and scheduled exports missing. |
| Distributor workflows | EXISTING BUT INCOMPLETE | Basic wholesale field/credit only. |
| Manufacturing workflows | NOT IMPLEMENTED | Entire optional manufacturing module pending. |
| Configurable modules/entitlements | NOT IMPLEMENTED | Add module flags/entitlements without claiming equivalence to Vyapar subscriptions. |

## Phase 4: Multi-device login and session management

| Requested capability | Status | Existing location / required work |
|---|---|---|
| Persistent server-side sessions | EXISTING AND WORKING | `UserSession` is live; browser session restoration and active-device page render in the running app. |
| Secure HttpOnly cookies | EXISTING AND WORKING | `setSessionCookies`; browser authentication works without a persisted token. |
| HTTPS Secure cookies in production | EXISTING BUT INCOMPLETE | Production code sets Secure; actual HTTPS production behavior remains undeployed/untested. |
| Configurable session expiry | EXISTING BUT INCOMPLETE | Seven-day and 12-hour values are constants, not environment/admin configurable. |
| Seven-day default | EXISTING AND WORKING | `sessionExpiresInSeconds = 7 * 24 * 60 * 60`. |
| Remember Me | EXISTING AND WORKING | Login UI and short-session branch exist. |
| Multiple simultaneous sessions | EXISTING AND WORKING | New record per login and active-device list; no single-session restriction. |
| Active device management | EXISTING AND WORKING | `/sessions` page and `/auth/sessions` API render live data. |
| Individual device logout | EXISTING AND WORKING | Isolated test revokes one device, returns 401 for that device only, and preserves the other session. |
| Logout from all devices | EXISTING AND WORKING | Isolated revoke-all test invalidates every remaining session. |
| Session revocation | IMPLEMENTED FOR SUPPORTED SESSIONS | Opaque sessions check revocation; legacy JWT tokens are rejected and JWT-only clients must reauthenticate. |
| Login activity history | EXISTING BUT INCOMPLETE | Last login/session metadata only; no immutable login-attempt log. |
| Automatic authentication restoration | EXISTING AND WORKING | `/auth/me`, cookie, and app shell restoration are live. |
| No session secrets in localStorage | EXISTING AND WORKING | Zustand `partialize` excludes token; browser uses cookie. Business drafts remain separate non-token data. |
| Shared persistent session store | EXISTING AND WORKING | MongoDB `UserSession` collection. |
| Server-enforced revocation | IMPLEMENTED FOR SUPPORTED SESSIONS | Database checks cover supported opaque sessions; runtime revocation tests are pending. |
| CSRF protection | EXISTING AND WORKING | Isolated tests confirm missing/wrong tokens receive 403 and valid logout succeeds. |

## Phase 5: PWA and mobile support

| Requested capability | Status | Existing location / required work |
|---|---|---|
| Web app manifest | EXISTING AND WORKING | `WEB/app/manifest.ts`; emitted as `/manifest.webmanifest`. |
| App name and icons | EXISTING AND WORKING | Manifest and four icon assets in `WEB/public/icons`. |
| Standalone display | EXISTING AND WORKING | Manifest `display: standalone`; installation itself still needs device testing. |
| Service worker | EXISTING AND WORKING | Isolated production browser test confirms `/sw.js` registration and safe cache behavior; physical install/update testing remains separate. |
| Offline fallback | EXISTING AND WORKING | Forced-offline navigation test returns the cached offline page without private data. |
| iPhone Home Screen installation | EXISTING BUT INCOMPLETE | Apple icon/manifest exist; no physical iOS verification. |
| Android installation | EXISTING BUT INCOMPLETE | Manifest/icons exist; no physical Android install verification. |
| Responsive new modules | EXISTING AND WORKING | Baseline includes 375px mobile and 768px tablet with no captured overflow. |
| Safe authentication restoration | EXISTING AND WORKING | Cookie `/auth/me`; no cached private API response required. |
| Network disconnection handling | EXISTING BUT INCOMPLETE | Offline fallback and query error states exist; full offline/browser failure tests pending. |
| No sensitive public SW caches | EXISTING AND WORKING | Worker caches only icons/offline page/hash-addressed static assets; API/private HTML excluded. |
| Full native business app | EXISTING BUT INCOMPLETE | Expo currently provides authentication and shop identity, not complete business workflows. |

## Phase 8: External integrations

| Requested capability | Status | Existing location / required work |
|---|---|---|
| WhatsApp Business API | REQUIRES EXTERNAL INTEGRATION | Existing chat links are not API delivery. |
| SMS gateway | REQUIRES EXTERNAL INTEGRATION | No provider configured. |
| Email service | REQUIRES EXTERNAL INTEGRATION | Existing `mailto:` is not provider delivery. |
| Barcode scanners | EXISTING AND WORKING | Keyboard-wedge and browser camera support; no special service required for current flow. |
| Thermal printers | REQUIRES EXTERNAL INTEGRATION | Needs device-specific bridge/format and successful hardware test. |
| PDF generation | EXISTING AND WORKING | Local jsPDF generation, no external provider. |
| Excel import/export | NOT IMPLEMENTED | CSV exists; native workbook workflows are missing. |
| CSV import/export | EXISTING BUT INCOMPLETE | Selected exports exist; no general safe CSV import/mapping workflow. |
| Payment gateway | REQUIRES EXTERNAL INTEGRATION | Manual payment records only; no gateway transaction claimed. |
| E-invoice provider | REQUIRES EXTERNAL INTEGRATION | No credentials or tested IRP/GSP connection. |
| E-way bill provider | REQUIRES EXTERNAL INTEGRATION | No credentials or tested connection. |
| Online store | REQUIRES EXTERNAL INTEGRATION | No store provider/order sync. |

## Phase 9: Security inspection

| Check | Status | Evidence / required work |
|---|---|---|
| Session fixation resistance | IMPLEMENTED FOR SUPPORTED FLOWS | New random opaque secret per login and refresh; legacy JWT tokens are rejected. Runtime session tests remain pending. |
| Secure cookies | EXISTING AND WORKING | HttpOnly plus production Secure/SameSite configuration; HTTPS deployment test pending separately. |
| CSRF | EXISTING BUT INCOMPLETE | Implemented for cookie mutations; test missing/wrong/valid tokens. |
| XSS-related risks | EXISTING AND WORKING | React output escaping; only static theme script uses `dangerouslySetInnerHTML`. Continue avoiding raw user HTML. |
| Password hashing | EXISTING AND WORKING | bcrypt cost 12. |
| Unauthorized API access | EXISTING AND WORKING | `requireAuth` on business groups; auth-negative tests must be kept in isolated suite. |
| Cross-company leakage | EXISTING AND WORKING | Shop-scoped queries and prior isolation test evidence; test every new module. |
| Missing API authorization | EXISTING AND WORKING | Fixed writer/admin role middleware exists; custom permissions not implemented separately. |
| Weak login protection | EXISTING AND WORKING | Rate limits, generic credential failure, strong password schema for registration/reset. |
| Rate limiting | EXISTING AND WORKING | General API and stricter auth limiter. |
| CORS configuration | EXISTING AND WORKING | Credential-enabled explicit origin list. |
| Sensitive data in logs | EXISTING AND WORKING | Production errors are masked; Prisma logs errors only. Do not add request/secret logging. |
| File upload validation | EXISTING BUT INCOMPLETE | Logo/QR client conversion and backend string checks exist; no generic attachment scanner/storage validation. |
| Environment variable security | EXISTING AND WORKING | `.env` ignored, examples only, production required-variable checks. Actual secret contents were not inspected or disclosed. |
| Session revocation | EXISTING BUT INCOMPLETE | Opaque implementation exists; runtime tests and legacy-token migration pending. |
| Cloud database access permissions | REQUIRES CLOUD DATABASE | Least-privilege user/network rules must be configured with the provider tomorrow. |

## Completed repair and validation checkpoint

The approved repairs are implemented: modern API test authentication, robust browser selectors/setup, real server-session expiry, current PDF assertions, saved-customer report labels, reconstructed stock-period values, and full selected-period dashboard series. A separately approved active-session null/unset filter fix and 320px decorative-overflow fix are also verified.

Basic sales/purchase order modules and the newer editing/partial fulfillment flows are implemented in source. The earlier order suite covered drafts, one-time atomic conversion, tenant isolation, backup/restore of converted links, and 375px layouts. The expanded partial fulfillment and backup-history scenarios still need runtime execution.

Current verification: all read-only smoke checks, 14 workflow checks, 8 session/security checks, 8 order API/backup checks, custom-sale checks, guarded backup restoration, and all 10 browser/PWA scenarios pass. See `TEST_REPORT.md` for actual commands and remaining untested areas.

External integrations and cloud-only work remain pending until credentials/database access and successful isolated tests are available.
