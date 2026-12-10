/** Verify Autentique's X-Autentique-Signature HMAC-SHA256 header over the exact raw body. */
export async function verifyAutentiqueWebhookSignature(
  rawBody: string,
  signature: string | null,
  secret: string | undefined,
): Promise<boolean> {
  if (!secret || !signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const digest = new Uint8Array(
      await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody)),
    );
    const expected = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
    const supplied = signature.toLowerCase();

    // Constant-time comparison for equal-length hexadecimal signatures.
    let difference = 0;
    for (let index = 0; index < expected.length; index += 1) {
      difference |= expected.charCodeAt(index) ^ supplied.charCodeAt(index);
    }
    return difference === 0;
  } catch {
    return false;
  }
}
