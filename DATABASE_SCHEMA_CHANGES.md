# Database Schema Changes

**Revalidated:** 2026-12-12  
**Authoritative schema:** `packages/backend/prisma/schema.prisma`

## Changes made in the current source checkpoint

- `SalesOrder` and `PurchaseOrder` now contain `fulfilledDiscount`, `fulfillmentCount`, and optional JSON `fulfillments` history.
- `SalesOrderItem` and `PurchaseOrderItem` now contain `fulfilledQuantity` and `fulfilledDiscount`, with defaults of zero so existing orders remain unfulfilled.
- Prisma schema validation and client generation passed with a placeholder, local-only MongoDB URL. No database connection, `db push`, migration, or production data modification was performed. Runtime behavior against the isolated MongoDB remains to be verified.

## Existing schema from prior work

### `UserSession`

Prior implementation added opaque server-side sessions with:

- Shop/user relations.
- SHA-256 session-secret hash (unique).
- Per-session CSRF token.
- Device name, user agent, IP address, Remember Me.
- Expiry, revocation, creation, and last-used timestamps.
- Indexes for shop/user/expiry, user/revocation, and expiry.

This model is now live in the main app: cookie login, `/auth/me`, and the active-device page work. The isolated test database also received the existing schema through the project's normal Docker entrypoint. No schema push was run against the main database during this revalidation.

### `SalesOrder` / `SalesOrderItem`

Existing fields include shop/customer/creator relations, order number and sequence, dates, status, GST/totals, notes, and line snapshots with item/name/HSN/unit/quantity/rate/discount/GST/tax totals. Shop-scoped unique number/sequence and query indexes exist.

**Additive changes in this module:**
- `Shop.salesOrderSequence` provides atomic `SO-000001` numbering.
- `orderDiscount` preserves the order-level discount separately from the total discount.
- `convertedSaleId` links a fulfilled order to its sale. It uses a nonunique tenant-scoped index; the inverse relation is `Sale.convertedFromOrders` because Prisma requires uniqueness for a one-to-one relation, and an optional unique field would incorrectly allow only one unconverted order across tenants.
- `fulfilledQuantity` and `fulfilledDiscount` on each line track partial delivery; the order-level fields track discount allocation and fulfillment count. JSON history records request IDs, generated document links, dates, and per-line quantities for idempotent retries and display.
- Fulfillment persists its selected quantities and linked sale using an atomic MongoDB transaction. A compare-and-set on order status and `updatedAt` prevents concurrent stale requests from overwriting fulfillment history; duplicate request IDs return the prior transaction document.
- Registered `/api/sales-orders` services/routes and list/new/detail/edit pages exist. The `/:id/fulfill` API creates each linked sale and updates fulfilled quantities transactionally. Backup source remaps history references; isolated round-trip verification remains pending.

### `PurchaseOrder` / `PurchaseOrderItem`

Existing fields mirror the purchasing side with supplier/creator relations, order number and sequence, expected date, status, GST/totals, notes, and item snapshots. Shop-scoped unique constraints and indexes exist.

**Additive changes in this module:**
- `Shop.purchaseOrderSequence` provides atomic `PO-000001` numbering.
- `orderDiscount` preserves the order-level discount.
- `convertedPurchaseId` links a fulfilled order to its purchase with a nonunique tenant-scoped index; the inverse relation is `Purchase.convertedFromOrders` for the same draft-safety reason.
- Fulfilled quantities/discount allocations and JSON fulfillment history mirror the sales-order implementation.
- Conversion uses the equivalent atomic guard.
- Registered `/api/purchase-orders` services/routes and list/new/detail/edit pages exist. The `/:id/fulfill` API creates each linked purchase and updates fulfilled quantities transactionally. Backup source remaps history references; isolated round-trip verification remains pending.

## Current model inventory

`Shop`, `User`, `UserSession`, `Item`, `Customer`, `Supplier`, `Sale`, `SaleItem`, `Purchase`, `PurchaseItem`, `Payment`, `Expense`, `Settings`, `SalesOrder`, `SalesOrderItem`, `PurchaseOrder`, and `PurchaseOrderItem`.

Existing records use `shopId` for isolation. Sales, purchases, payments, and order models have shop-scoped unique document number/sequence constraints.

## Data safety and test schema application

- The main business database was not migrated, reset, seeded, exported, restored, or destructively tested.
- Browser screenshots required normal login and therefore created session records only.
- A separate Compose project and MongoDB volume were created for tests: `powerpoint-expansion-test`, database `power_point_electricals_test`.
- The existing backend Docker entrypoint ran `prisma db push --skip-generate` only in that isolated environment. This validated schema compatibility, not production migration safety.
- A fresh Atlas database named `Power-Point` is connected and its Prisma schema/indexes are in sync. The existing `Shop` collection was empty before initialization; temporary read/write verification passed and left it empty. Production deployment remains separate and pending.

## Pending schema design work

Before adding any new model/field/index, reinspect the schema and determine whether the capability can reuse existing structures. Pending areas include:

- Immutable invoice modification/audit history and login history.
- Durable stock adjustment/transfer/return movements and opening/as-of balances.
- Warehouses/branches, variants, batches, expiry, and serial numbers.
- Returns/credit/debit notes, quotations, proformas, and delivery challans.
- General-ledger accounts, journals, contra entries, bank reconciliation, and financial-year closing.
- Price lists/customer pricing, groups, loyalty/campaigns, and engagement history.
- Manufacturing/BOM/production/WIP/wastage.
- Company/branch membership and configurable roles/permissions.
- Attachment metadata and secure storage references.
- Module entitlements and external-provider delivery logs.

## Financial precision constraint

Business calculations use `Decimal.js`, but persisted Prisma money/quantity fields currently use `Float`. Do not perform a blanket type replacement. A future precision migration must include:

1. A full database snapshot and restoration drill.
2. A record-by-record reconciliation strategy and explicit rounding policy.
3. Prisma/MongoDB-compatible target representation.
4. A versioned, reviewed migration rather than an unreviewed production `db push`.
5. Tests for invoices, GST, payments, balances, reports, backup/restore, and concurrent numbering.
6. Rollback and customer-communication plan approved by the user.

## Backup compatibility

The app backup now includes `SalesOrder` and `PurchaseOrder` data, converted document links, and order sequence counters. The guarded order suite verifies a full export/import round trip, including remapped converted links and subsequent `SO`/`PO` numbering. Older backups without order arrays remain accepted. `UserSession` records remain intentionally excluded, and user credentials remain unchanged during restore.
