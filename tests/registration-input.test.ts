import { describe, expect, test } from "bun:test";
import { normalizeRegistrationInput } from "../src/lib/registration-input";

describe("registration normalization", () => {
  test("optional dates are null, not invalid empty dates", () => {
    expect(normalizeRegistrationInput({ birth_date: "", registry_issue_date: "" })).toEqual({ birth_date: null, registry_issue_date: null });
  });
  test("international phones preserve their country code", () => {
    expect(normalizeRegistrationInput({ phone: "+1 202 555 0123" }).phone).toBe("+12025550123");
    expect(normalizeRegistrationInput({ owner_phone: "+44 20 7946 0018" }).owner_phone).toBe("+442079460018");
  });
  test("existing Brazilian numbers are normalized", () => {
    expect(normalizeRegistrationInput({ phone: "(35) 99677-5825" }).phone).toBe("+5535996775825");
  });
  test("invalid phone is rejected before submission", () => {
    expect(() => normalizeRegistrationInput({ phone: "+123" })).toThrow();
  });
  test("invalid email is rejected", () => {
    expect(() => normalizeRegistrationInput({ email: "not-an-email" })).toThrow();
  });
  test("optional fields and registry data are preserved", () => {
    expect(normalizeRegistrationInput({ phone: "", registry_number: "12345", total_area_m2: 240, reminder_minutes: 30 })).toEqual({ phone: "", registry_number: "12345", total_area_m2: 240, reminder_minutes: 30 });
  });
});