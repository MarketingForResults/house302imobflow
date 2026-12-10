import { describe, expect, test } from "bun:test";
import { canManageInspectionAgenda, isInspectionReminderDue } from "../src/lib/inspection-agenda";

describe("inspection agenda", () => {
  test("administrators can schedule", () => { expect(canManageInspectionAgenda(["admin"])).toBe(true); expect(canManageInspectionAgenda(["master"])).toBe(true); });
  test("brokers can schedule", () => expect(canManageInspectionAgenda(["broker"])).toBe(true));
  test("tenants request instead of scheduling", () => expect(canManageInspectionAgenda(["tenant"])).toBe(false));
  test("owners request instead of scheduling", () => expect(canManageInspectionAgenda(["owner"])).toBe(false));
  test("other staff cannot schedule", () => expect(canManageInspectionAgenda(["manager", "financial"])).toBe(false));
  test("one-hour reminder activates at the selected deadline", () => {
    const row = { status: "scheduled", scheduled_at: "2026-12-11T10:00:00Z", reminder_minutes: 60 };
    expect(isInspectionReminderDue(row, Date.parse("2026-12-11T08:59:59Z"))).toBe(false);
    expect(isInspectionReminderDue(row, Date.parse("2026-12-11T09:00:00Z"))).toBe(true);
  });
  test("requested inspections do not issue confirmed reminders", () => expect(isInspectionReminderDue({ status: "requested", scheduled_at: "2026-12-11T10:00:00Z", reminder_minutes: 60 }, Date.parse("2026-12-11T09:30:00Z"))).toBe(false));
  test("disabled reminders stay off", () => expect(isInspectionReminderDue({ status: "scheduled", scheduled_at: "2026-12-11T10:00:00Z", reminder_minutes: 0 }, Date.parse("2026-12-11T10:00:00Z"))).toBe(false));
});