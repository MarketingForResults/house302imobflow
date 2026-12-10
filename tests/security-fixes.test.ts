import { describe, expect, test } from "bun:test";
import { sanitizeSpreadsheetCell, sanitizeSpreadsheetRow } from "../src/lib/spreadsheet-security";
import { isAutentiqueWebhookAuthorized } from "../src/lib/autentique/webhook-auth";

describe("spreadsheet export safety", () => {
  test.each(["=1+1", "+SUM(A1:A2)", "-2+3", "@cmd", "  =HYPERLINK(\"https://example.test\")"])(
    "neutralizes formula-leading cell %s",
    (value) => expect(sanitizeSpreadsheetCell(value)).toBe(`'${value}`),
  );
  test("keeps ordinary text and numeric amounts unchanged", () => {
    expect(sanitizeSpreadsheetCell("Aluguel de abril")).toBe("Aluguel de abril");
    expect(sanitizeSpreadsheetCell(-1250.5)).toBe(-1250.5);
  });
  test("sanitizes every text cell in an exported row", () => {
    expect(sanitizeSpreadsheetRow({ Titulo: "=1+1", Valor: 100 }).Titulo).toBe("'=1+1");
  });
});

describe("Autentique webhook authentication", () => {
  const secret = "test-only-shared-secret";
  test("accepts the configured secret in the provider header", () => {
    const request = new Request("https://app.example/api/autentique/webhook", {
      headers: { "x-webhook-secret": secret },
    });
    expect(isAutentiqueWebhookAuthorized(request, secret)).toBe(true);
  });
  test("accepts the configured secret in the callback token", () => {
    const request = new Request(`https://app.example/api/autentique/webhook?token=${secret}`);
    expect(isAutentiqueWebhookAuthorized(request, secret)).toBe(true);
  });
  test("rejects missing and incorrect credentials", () => {
    expect(isAutentiqueWebhookAuthorized(new Request("https://app.example/api/autentique/webhook"), secret)).toBe(false);
    expect(isAutentiqueWebhookAuthorized(new Request("https://app.example/api/autentique/webhook?token=wrong"), secret)).toBe(false);
  });
  test("denies every request while the shared secret is not configured", () => {
    const request = new Request(`https://app.example/api/autentique/webhook?token=${secret}`);
    expect(isAutentiqueWebhookAuthorized(request)).toBe(false);
  });
});
