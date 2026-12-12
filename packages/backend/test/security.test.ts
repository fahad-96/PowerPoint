import assert from "node:assert/strict";
import { test } from "node:test";
import { isAllowedMutationOrigin, isSafeImageAsset } from "../src/security/assets";
import { integrationReadiness, readiness } from "../src/integrations/contracts";
import { shopUpdateSchema } from "../src/validations/shop";

const png = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]).toString("base64")}`;

test("cookie mutation origins require an exact allowed origin", () => {
  assert.equal(isAllowedMutationOrigin("https://shop.example", ["https://shop.example"]), true);
  assert.equal(isAllowedMutationOrigin("https://shop.example.attacker.test", ["https://shop.example"]), false);
  assert.equal(isAllowedMutationOrigin(undefined, ["https://shop.example"]), false);
});

test("logo and QR assets reject protocol-relative, insecure, malformed, and non-PNG data", () => {
  assert.equal(isSafeImageAsset("https://cdn.example/logo.png"), true);
  assert.equal(isSafeImageAsset("/assets/logo.png"), true);
  assert.equal(isSafeImageAsset(png), true);
  assert.equal(isSafeImageAsset("http://cdn.example/logo.png"), false);
  assert.equal(isSafeImageAsset("//attacker.example/logo.png"), false);
  assert.equal(isSafeImageAsset("data:image/png;base64,not-an-image"), false);
  assert.equal(shopUpdateSchema.safeParse({ logoUrl: png }).success, true);
});

test("provider credentials alone never make an external integration active", () => {
  const status = integrationReadiness({ WHATSAPP_ACCESS_TOKEN: "present", WHATSAPP_PHONE_NUMBER_ID: "present" } as NodeJS.ProcessEnv);
  const whatsapp = status.providers.find((entry) => entry.key === "whatsapp_business");
  assert.deepEqual(whatsapp, { key: "whatsapp_business", status: "credentials_configured", active: false });
  assert.deepEqual(readiness(true), { status: "credentials_configured", active: false });
  assert.equal(readiness(true, { provider: "example", verifiedAt: new Date() }).active, true);
  assert.equal(JSON.stringify(status).includes("present"), false);
});
