# Database Integration Tomorrow

**Prepared:** 2026-12-12  
**Project:** `C:\Users\hazim\PowerPoint`  
**Database technology already verified:** MongoDB through Prisma 6. Do not substitute PostgreSQL/MySQL or replace the current architecture.

## 1. Current state

- Main local environment: MongoDB 7 single-node replica set, backend `4000`, frontend `3000`, database `power_point_electricals`, persistent Compose volume `mongo_data`.
- Isolated test environment: Compose project `powerpoint-expansion-test`, separate volume, database `power_point_electricals_test`, MongoDB `27018`, backend `4001`, frontend `3001`.
- Existing schema includes `UserSession`, `SalesOrder`, and `PurchaseOrder`. Order editing and partial fulfillment are implemented in source; the newest fulfillment/backup flows still need runtime verification.
- Atlas database `Power-Point` is connected from the root `.env`. The existing `Shop` collection was verified empty before schema initialization; a temporary write/read/cleanup check passed and its final count remained zero.
- The current Prisma schema and indexes were pushed to the confirmed-empty Atlas database. No app seed or business data was added. Other model collections were created for normal application use.
- Starting the backend HTTP server from this shell failed with `listen EACCES` on port 3001, so Docker Compose health still needs confirmation from the host.
- No production deployment or external provider is connected.

## 2. Recommended online database: MongoDB Atlas

Use **MongoDB Atlas** to host the online business database. This project already uses MongoDB with Prisma, and Atlas supplies a managed replica-set deployment needed by the app's Prisma transaction workflows. The backend stores and reads the business records there; the website frontend should never connect to MongoDB directly. Atlas supports AWS, Azure, and Google Cloud, and the Mumbai AWS region (`ap-south-1`) is available. Choose the region closest to the backend host and shop users; the cloud provider/region choice affects latency and cost. [Atlas deployment options](https://www.mongodb.com/docs/atlas/cloud-providers-regions/), [Atlas AWS regions](https://www.mongodb.com/docs/atlas/reference/amazon-aws/), [Prisma MongoDB connector requirements](https://www.prisma.io/docs/orm/v6/overview/databases/mongodb).

The project currently pins Prisma 6.19. Keep the MongoDB connector/version as-is during the cloud connection. Do not upgrade Prisma as part of this setup.

The configured renamed database is `Power-Point`. The Prisma `Shop` model explicitly maps to the existing `Shop` collection; other model collection names retain their existing Prisma mappings. Atlas access was verified after the database-user password was rotated. Keep the root `.env` URI private; never print, share, or commit it.

## 3. Create an Atlas test database first

The existing project documentation supports MongoDB Atlas. Another provider is acceptable only if it supports Prisma's MongoDB connector and replica-set transactions used by sale/purchase/payment workflows.

1. Create an Atlas account/project and a **test cluster** first. AWS Mumbai is a sensible starting region for this India-based shop if the API is hosted in India too.
2. Create two separate databases if migration testing is planned, for example `power_point_test` and `power_point_production`.
3. Create a dedicated database user with read/write access only to the intended application database. Do not use an administrative user.
4. In Atlas **Network Access**, allow only the API host's fixed outbound IP or private network. Do not use `0.0.0.0/0`. Atlas only permits clients on its IP access list; it also requires a database user for application connections. [Atlas IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/), [Atlas connection setup](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/?interface=atlas-ui).
5. Obtain the `mongodb+srv://` connection string. Keep credentials in the backend host's secret manager; do not paste them into chat, source files, screenshots, logs, or `NEXT_PUBLIC_*` variables.
6. Create a provider-native snapshot of any existing database and prove restoration into a different test cluster/database before migration.

## 4. Connect this Docker Compose project to Atlas

Compose now accepts an optional `DATABASE_URL`; when it is absent, local development still uses the included MongoDB replica set. To connect the backend container to Atlas for a **test only**, set `DATABASE_URL` in the ignored root `.env` file:

```text
DATABASE_URL="mongodb+srv://<database-user>:<url-encoded-password>@<cluster-host>/power_point_electricals_test?retryWrites=true&w=majority&appName=PowerPoint"
AUTO_SEED=false
```

Then run the Compose stack from `C:\Users\hazim\PowerPoint` as usual. The backend receives the Atlas URI; the frontend never receives it. Keep `AUTO_SEED=false` so app startup cannot seed the cloud database. The compose file still starts local MongoDB for the existing local workflow, but the backend uses Atlas when this override is present.

For production, deploy the backend separately and set the same `DATABASE_URL` in the host's secret manager. Do not use the test URI or production URI on a developer laptop for normal app use.

To undo the override and return to local MongoDB, remove `DATABASE_URL` from `.env` and restart Compose.

## 5. Backend environment variables

Set these on the API service (for example Railway), not in the web frontend:

```text
NODE_ENV=production
PORT=4000
DATABASE_URL=mongodb+srv://<username>:<url-encoded-password>@<cluster-host>/<database>?retryWrites=true&w=majority&appName=PowerPoint
FRONTEND_URL=https://<exact-frontend-origin>
COOKIE_SECURE=true
AUTO_SEED=false
```

Notes:

- Atlas supplies replica-set behavior; do not copy the local `replicaSet=rs0&directConnection=true` parameters to Atlas unless Atlas explicitly provides them.
- The current app uses revocable opaque sessions and no longer requires a JWT signing secret. Existing clients holding old JWTs must sign in again.
- `FRONTEND_URL` accepts a comma-separated origin list in current config. Include only exact HTTPS origins.
- `AUTO_SEED=false` is mandatory outside a disposable demo database.

For local testing against Atlas, place the URI only in `packages/backend/.env` (ignored by Git) and never share that file.

## 6. Frontend and mobile environment variables

For the Next.js build:

```text
NEXT_PUBLIC_API_URL=https://<api-domain>/api
```

Rebuild/redeploy the web app after changing this value because Next.js embeds it at build time.

For Expo:

```text
EXPO_PUBLIC_API_URL=https://<api-domain>/api
EXPO_PUBLIC_WEB_URL=https://<frontend-domain>
```

`EXPO_PUBLIC_WEB_URL` allows root-relative shop logos to resolve. Use HTTPS and the machine's LAN address only for local device development, never for production.

## 7. Required schema review before connection

Current schema already contains 17 models. Do not recreate them. In particular:

- `UserSession` is required for current login and must exist before authentication traffic.
- `SalesOrder`, `SalesOrderItem`, `PurchaseOrder`, and `PurchaseOrderItem` have tested routes/UI and backup coverage. Their conversion links intentionally use nonunique tenant-scoped indexes plus an atomic conversion guard, not optional unique fields.
- Monetary fields remain `Float`; fixed-precision conversion is a separate reviewed migration, not part of simply connecting Atlas.
- No destructive migration is required to connect an empty test database.

The backend Docker entrypoint currently runs `prisma db push --skip-generate` automatically. **Do not point that entrypoint at a populated cloud database until the exact schema diff and rollout plan have been reviewed.** For production, introduce a controlled migration/release step rather than relying on an unreviewed startup push.

## 8. Safe connection and migration sequence

1. **Confirm target:** empty cloud test database, or identify existing records that must be preserved. Never begin with production.
2. **Snapshot:** create a provider-native backup and test restoration into another database. A source ZIP is not a MongoDB backup.
3. **Review schema:** compare `packages/backend/prisma/schema.prisma` with the target. Reuse existing collections and indexes.
4. **Apply to test only:** use the normal backend container against the test URI, or run from `packages/backend`:

   ```powershell
   npx prisma generate
   npx prisma db push --skip-generate
   ```

   Run this only after confirming that `DATABASE_URL` refers to the disposable test database.
5. **Verify health:** call `GET /health` and require both `status: ok` and `database: connected`.
6. **Run read-only checks:** verify expected shop, item, sale, purchase, payment, report, and session reads without creating production records.
7. **Run integration tests only on the test database:** repair the currently outdated test authentication first, then run workflow/custom/backup/browser suites. Do not run seed/reset scripts on cloud production.
8. **Reconcile data:** if migrating existing local data, compare counts and representative financial totals per shop before and after migration, including invoice totals, stock, party balances, and report totals.
9. **Obtain approval:** present the test results, exact schema diff, downtime requirement, and rollback plan before any production schema/data change.
10. **Deploy only after approval:** keep the local MongoDB volume available as rollback until production acceptance is complete.

## 9. Optional local-data preservation/export

The application has **Settings → Backup → JSON export**, suitable for shop-level logical backup. It excludes user password hashes and session records. Sales/purchase orders and converted links are included. It is not a substitute for a provider-native full-database snapshot.

For a complete local MongoDB backup, use `mongodump` against the local Compose MongoDB container and store the archive securely outside the project. Example (verify the container/database names first):

```powershell
docker exec power-point-electricals-mongo-1 mongodump --db power_point_electricals --archive=/tmp/power-point-pre-cloud.archive
docker cp power-point-electricals-mongo-1:/tmp/power-point-pre-cloud.archive C:\Users\hazim\AppData\Local\Temp\opencode\power-point-pre-cloud.archive
```

Do not run `mongorestore`, application backup import, Prisma reset, or `prisma:seed` against the cloud production database without an explicit approved restoration plan. Backup files contain financial and personal data and must be encrypted/restricted.

## 10. Session storage and multi-device verification

`UserSession` is the shared persistent session store. Browser secrets are in HttpOnly cookies; native secrets are in SecureStore; MongoDB stores only hashes.

After deploying against the isolated cloud test database:

1. Sign in in two independent browser profiles/devices and confirm both appear under **Active devices**.
2. Confirm default expiry is seven days and Remember Me off is 12 hours.
3. Reload/reopen each client and verify `/auth/me` restores the correct user/shop without a localStorage token.
4. Revoke device A from device B; device A must receive 401 on its next API request while device B remains authenticated.
5. Test logout-all from a third session; all sessions must receive 401 afterward.
6. Verify a cookie mutation without `X-CSRF-Token` or with a wrong token receives 403, and a valid token succeeds.
7. Verify password change/reset and user deactivation revoke relevant sessions.
8. Confirm native logout invalidates the server session, not only the SecureStore copy.
9. Verify browser, native bearer, and CSRF behavior after legacy JWT retirement; old JWT-only clients must reauthenticate.

## 11. Cloud deployment checks

- Railway/API: use `packages/backend/Dockerfile`, production environment variables above, port `4000`, and `/health` health check.
- Vercel/web: root `packages/web`, normal Next.js build, and `NEXT_PUBLIC_API_URL` at build time.
- HTTPS is required on both origins for production cookie behavior.
- CORS must contain the exact frontend origin.
- Configure provider/host error monitoring without logging cookies, authorization headers, database URIs, passwords, backup contents, or personal financial records.
- Do not deploy to production without explicit user approval.

## 12. Connection-day acceptance checklist

- [ ] Provider, region, test/production targets, and least-privilege database user confirmed.
- [ ] Cloud snapshot and isolated restore test passed.
- [ ] Environment variables and HTTPS/CORS/cookie settings reviewed without exposing secrets.
- [ ] Exact Prisma schema diff reviewed; no destructive operation planned.
- [ ] `/health` and read-only connectivity checks passed against the intended test database.
- [ ] Repaired existing integration/browser suites passed against isolated test data.
- [ ] Record counts and representative GST/payment/stock/balance totals reconciled.
- [ ] Two-device login, individual revocation, logout-all, CSRF, and native restoration tests passed.
- [ ] Provider backup and restoration procedures passed before production traffic.
- [ ] Rollback path and local volume retained until user acceptance.
- [ ] Production switch performed only after explicit approval.

## Current blockers

- Atlas account, cluster, database user, backend hosting choice, and the connection URI are still needed from the user before anyone can actually connect it. Never send the database password in chat.
- Docker Desktop is currently unavailable to this Codex shell, so no Atlas or local test connection has been made.
- Partial fulfillment and backup history remapping are source implemented; run those workflows against a test database before production use.
- Fixed-precision monetary storage and broader feature migrations remain separate reviewed projects.
