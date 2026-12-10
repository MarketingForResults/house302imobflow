import { timingSafeEqual } from "node:crypto";

export function isAutentiqueWebhookAuthorized(request: Request, expectedSecret?: string): boolean {
  if (!expectedSecret) return false;
  const url = new URL(request.url);
  const presented = request.headers.get("x-webhook-secret") ?? url.searchParams.get("token");
  if (!presented) return false;

  const expectedBytes = Buffer.from(expectedSecret);
  const presentedBytes = Buffer.from(presented);
  return expectedBytes.length === presentedBytes.length && timingSafeEqual(expectedBytes, presentedBytes);
}
