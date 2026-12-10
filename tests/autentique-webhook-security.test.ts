import { describe, expect, test } from "bun:test";
import { verifyAutentiqueWebhookSignature } from "../src/lib/autentique/webhook-security";

async function sign(body: string, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

describe("Autentique webhook HMAC verification", () => {
  test("accepts a valid signature for the exact raw body", async () => {
    const body = '{"event":{"type":"document.finished"}}';
    const secret = "test-webhook-secret";
    expect(await verifyAutentiqueWebhookSignature(body, await sign(body, secret), secret)).toBe(true);
  });

  test("rejects a signature for a modified body", async () => {
    const secret = "test-webhook-secret";
    const signature = await sign('{"ok":true}', secret);
    expect(await verifyAutentiqueWebhookSignature('{"ok":false}', signature, secret)).toBe(false);
  });

  test("rejects missing secret, missing signature and malformed signature", async () => {
    expect(await verifyAutentiqueWebhookSignature("body", null, "secret")).toBe(false);
    expect(await verifyAutentiqueWebhookSignature("body", "aabb", "secret")).toBe(false);
    expect(await verifyAutentiqueWebhookSignature("body", "a".repeat(64), undefined)).toBe(false);
  });

  test("rejects signatures generated with another secret", async () => {
    const body = '{"event":"signature.accepted"}';
    expect(await verifyAutentiqueWebhookSignature(body, await sign(body, "secret-a"), "secret-b")).toBe(false);
  });
});
