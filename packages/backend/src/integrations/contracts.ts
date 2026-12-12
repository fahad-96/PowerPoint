/** Shared provider contracts. Implementations must return provider receipts and never fabricate delivery. */
export type ProviderVerification = { verifiedAt: Date; provider: string; accountReference?: string };
export type ProviderReadiness =
  | { status: "not_configured"; active: false }
  | { status: "credentials_configured"; active: false }
  | { status: "verified"; active: true; verifiedAt: Date; provider: string; accountReference?: string };

export function readiness(credentialsConfigured: boolean, verification?: ProviderVerification): ProviderReadiness {
  if (!credentialsConfigured) return { status: "not_configured", active: false };
  if (!verification || Number.isNaN(verification.verifiedAt.getTime())) return { status: "credentials_configured", active: false };
  return { status: "verified", active: true, ...verification };
}

export interface MessageReceipt { providerMessageId: string; acceptedAt: Date; status: "accepted" | "delivered" | "failed" }
export interface WhatsAppProvider {
  verifyCredentials(): Promise<ProviderVerification>;
  sendTemplate(input: { to: string; template: string; parameters: string[]; idempotencyKey: string }): Promise<MessageReceipt>;
}
export interface SmsProvider {
  verifyCredentials(): Promise<ProviderVerification>;
  send(input: { to: string; text: string; idempotencyKey: string }): Promise<MessageReceipt>;
}
export interface EmailProvider {
  verifyCredentials(): Promise<ProviderVerification>;
  send(input: { to: string; subject: string; text: string; attachment?: { fileName: string; content: Buffer }; idempotencyKey: string }): Promise<MessageReceipt>;
}
export interface PaymentProvider {
  verifyCredentials(): Promise<ProviderVerification>;
  verifyWebhook(input: { rawBody: Buffer; signature: string }): Promise<{ eventId: string; paymentReference: string; amountMinor: number; currency: string; status: "succeeded" | "failed" }>;
}
export interface TaxDocumentProvider {
  verifyCredentials(): Promise<ProviderVerification>;
  submit(input: { document: unknown; idempotencyKey: string }): Promise<{ providerReference: string; status: "accepted" | "rejected"; documentNumber?: string; signedPayload?: string }>;
}
export interface CommerceProvider {
  verifyCredentials(): Promise<ProviderVerification>;
  syncCatalog(input: { shopId: string; cursor?: string }): Promise<{ nextCursor?: string; syncedCount: number }>;
}

export const localCapabilities = [
  { key: "barcode_scanner", status: "local_available", active: true, notes: "Camera decoding and USB keyboard-wedge scanners; device testing still required." },
  { key: "pdf_generation", status: "local_available", active: true, notes: "PDF generation runs in the app; provider not required." },
  { key: "csv_import_export", status: "local_available", active: true, notes: "CSV flows are available where implemented; native XLSX remains separate." },
  { key: "browser_printing", status: "local_available", active: true, notes: "Browser print dialog; no direct thermal-printer protocol is configured." },
] as const;

export const providerIntegrations = [
  { key: "whatsapp_business", credentialNames: ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_NUMBER_ID"] },
  { key: "sms_gateway", credentialNames: ["SMS_GATEWAY_API_KEY"] },
  { key: "email_service", credentialNames: ["EMAIL_SERVICE_API_KEY"] },
  { key: "payment_gateway", credentialNames: ["PAYMENT_GATEWAY_SECRET"] },
  { key: "einvoice_provider", credentialNames: ["EINVOICE_PROVIDER_API_KEY"] },
  { key: "eway_bill_provider", credentialNames: ["EWAY_BILL_PROVIDER_API_KEY"] },
  { key: "online_store", credentialNames: ["ONLINE_STORE_ACCESS_TOKEN"] },
] as const;

/** Never returns secret values; credential presence alone never activates a provider. */
export function integrationReadiness(env: NodeJS.ProcessEnv = process.env) {
  return {
    local: localCapabilities,
    providers: providerIntegrations.map(({ key, credentialNames }) => {
      const configured = credentialNames.every((name) => Boolean(env[name]?.trim()));
      return { key, status: configured ? "credentials_configured" as const : "not_configured" as const, active: false as const };
    }),
  };
}
