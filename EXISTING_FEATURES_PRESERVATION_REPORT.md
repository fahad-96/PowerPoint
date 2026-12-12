# Existing Features Preservation Report

**Revalidated:** 2026-12-12  
**Target:** `C:\Users\hazim\PowerPoint`  
**Rule:** Existing working UI, routes, business logic, records, and integrations must remain intact. New capabilities must be separate modules with only the minimum required navigation entry.

## Baseline captured before new expansion work

A 39-image baseline was captured from the healthy main application before any new expansion code or bug fix:

- `/login`, `/register`, `/offline`, and `/`.
- `/dashboard` in light and dark-system modes.
- Sales, new sale, and a dynamic sale detail.
- Purchases, new purchase, and a dynamic purchase detail.
- Items, new item, customers, and a dynamic customer detail.
- Suppliers, payments, expenses, and settings.
- Reports plus Dashboard, GSTR-1, GSTR-3B, Stock, and Profit & Loss tabs.
- Settings plus Shop Details, Users, Tax & Invoice, and Backup tabs.
- Cash book, day book, stock valuation, stock movements, trade analytics, and active devices.
- 375px mobile dashboard, open mobile navigation, and 768px tablet dashboard.

Artifacts are stored outside the source tree to avoid committing business data:

```text
C:\Users\hazim\AppData\Local\Temp\opencode\powerpoint-ui-baseline-2026-12-12
```

The manifest is `baseline-manifest.json` in that directory. It records routes, filenames, final URLs, viewport/document widths, and runtime errors. **No runtime errors were captured, and document width did not exceed viewport width in the baseline.**

## Existing features left untouched during this revalidation

- Homepage, authentication page layouts, dashboard, and all existing business-page designs.
- Existing colors, typography, spacing, navigation labels/order, buttons, cards, animations, and responsive behavior.
- Sale/purchase creation, draft, edit, cancellation, stock, GST, payment, and customer/supplier logic.
- Item, party, payment, expense, user, settings, report, backup, PDF, barcode, and sharing workflows.
- Current MongoDB business records. Browser login created ordinary session records only; no transactional business data was changed on the main database.
- `C:\Projects\electric-shop-ready`, which remains a read-only old project/reference.

The Appearance settings tab and five selectable design presets are the new requested UI module. Classic remains the default, the light/dark/system color mode is independent, and the CSS styling is excluded from print media. No business workflow or page structure was redesigned. Typecheck and production build pass; post-change screenshot comparison remains pending because Docker Desktop's named pipe is unavailable from this shell.

## Earlier modular additions verified in the current baseline

Prior work added `/cashbook`, `/daybook`, `/stock-valuation`, `/stock-movements`, `/trade-analytics`, `/sessions`, `/offline`, and PWA metadata/assets. These routes are present in the current production build and baseline. Existing navigation remains otherwise intact.

The current source contains `UserSession` and operational basic sales/purchase order models, APIs, services, pages, conversion, and backup coverage. Partial fulfillment and order editing are still pending; do not duplicate the existing order module.

## Test-related preservation findings

The isolated browser tests exposed outdated assumptions, not a reason to redesign or revert current UI:

- Two controls intentionally share the accessible name `Close navigation`; test selection must be scoped rather than renaming either control.
- Supplier and customer options include custom entries; tests must select saved parties explicitly rather than relying on shifted numeric indexes.
- Apply GST can be disabled; tests must set up the intended state instead of forcing a default UI change.
- Current PDF/UI copy uses `No GST / zero rated`; tests should review intentional copy rather than changing the design to match stale uppercase assertions.
- Server-side cookie sessions replace localStorage JWT persistence; expiry tests must use real server-side invalidation.

These repairs require approval and must preserve the current rendered UI.

## Issues requiring approval before any shared-code change

1. Correct saved-customer labels in daybook and stock-movement reports.
2. Reconcile stock-period report fields with actual API data.
3. Provide a full selected-period dashboard series rather than the eight-recent-sale fallback.
4. Repair outdated API and browser tests without reducing their assertions or changing existing UI behavior.

## Comparison procedure for every future implementation checkpoint

1. Build and start an isolated environment from the modified source.
2. Use the same account, viewport, theme, route, tab, and animation-disabled screenshot settings as the baseline.
3. Compare all pre-existing screens affected by shared files; unrelated new pages may be reviewed separately.
4. Record expected differences only for the Appearance settings tab and the selected theme's cross-page surface/background treatment; existing page structure and invoice print/PDF styling should remain unchanged.
5. Run relevant API/browser regression checks against the isolated database, never production data.
6. Update this report with actual results and any remaining unchecked screens.

No post-theme screenshot comparison has been claimed yet. The shell could not connect to Docker Desktop to rebuild the main app. The build and typecheck passed from source; run the 39-screen comparison after the stack is rebuilt.
