# External integration architecture

**Status:** preparation only. No external transaction provider is connected or marked active.

## Activation rule

`packages/backend/src/integrations/contracts.ts` defines provider interfaces and readiness states. An external provider can be active only after its adapter verifies credentials against the real provider and records the provider identity and verification time. Having environment variables alone yields `credentials_configured`, `active: false`. A test or mock receipt is never a real transaction result.

Provider calls belong in backend adapters. Keep credentials server-side; validate webhook signatures over the raw request body; use provider event IDs and idempotency keys; persist request status and provider references; distinguish accepted, delivered, failed, and unknown outcomes. Retry only idempotent operations. Do not store card data.

## Prepared provider contracts

| Capability | Contract / current implementation | Activation blocker |
|---|---|---|
| WhatsApp Business API | `WhatsAppProvider`: verify and send approved template with idempotency key | Business account, approved templates, consent, adapter, delivery test |
| SMS gateway | `SmsProvider`: verify and send with provider receipt | Provider account, sender registration, consent, adapter, delivery test |
| Email service | `EmailProvider`: verify and send text/optional PDF attachment | Authenticated sender domain, provider account, adapter, delivery test |
| Payment gateway | `PaymentProvider`: signed webhook verification, amount/currency/status receipt | Gateway account, signature verification, idempotency and reconciliation tests |
| E-invoice | `TaxDocumentProvider`: submission result with provider reference | Authorized IRP/GSP credentials, eligibility and real sandbox test |
| E-way bill | `TaxDocumentProvider`: submission result with provider reference | Authorized provider, transport rules and sandbox test |
| Online store | `CommerceProvider`: cursor-based catalogue sync result | Store credentials, mapping, tenant isolation and retry tests |

These contracts are not provider adapters. The UI must continue to describe existing `wa.me`/`mailto:` drafts, manual payments, GST reports, and local PDFs accurately until real provider adapters pass their activation checks.

## Local device and file capabilities

- Barcode decoding uses browser camera APIs and supports keyboard-wedge USB scanners. Camera access requires HTTPS or localhost and still needs device-specific verification.
- Browser print delegates to the system print dialog. No direct thermal-printer protocol or cash-drawer command is active.
- PDF generation is local. CSV import/export exists only in the implemented workflows; XLSX is not represented as ready.
- Payment records are manual. No payment capture or gateway settlement is implemented.

## Secret names reserved for deployment

Use the reserved server-side names in `providerIntegrations` only after choosing a provider. Never place provider secrets in `NEXT_PUBLIC_*`, browser storage, or mobile app bundles. Do not set credentials and call the integration active until a successful provider verification and test transaction/message have been recorded.
