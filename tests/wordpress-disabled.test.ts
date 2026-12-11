import { describe, expect, test } from "bun:test";
import { assertIntegrationAvailable } from "../src/lib/integrations/availability";

describe("WordPress disabled until an official site exists", () => {
  test("blocks WordPress actions", () => {
    expect(() => assertIntegrationAvailable("wordpress")).toThrow();
  });
  test("does not block other services", () => {
    expect(() => assertIntegrationAvailable("autentique")).not.toThrow();
    expect(() => assertIntegrationAvailable("whatsapp")).not.toThrow();
  });
});
