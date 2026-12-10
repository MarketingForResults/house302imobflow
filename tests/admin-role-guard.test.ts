import { describe, expect, test } from "bun:test";
import { canManageUserRoles } from "../src/lib/admin-role-guard";

describe("admin role escalation guard", () => {
  test("regular admin cannot create or promote a master", () => {
    expect(canManageUserRoles(["admin"], [], "master")).toBe(false);
    expect(canManageUserRoles(["admin"], ["admin"], "master")).toBe(false);
  });

  test("regular admin can manage non-master users", () => {
    expect(canManageUserRoles(["admin"], ["broker"], "manager")).toBe(true);
  });

  test("regular admin cannot modify an existing master account", () => {
    expect(canManageUserRoles(["admin"], ["master", "admin"])).toBe(false);
  });

  test("master can promote, demote and manage master accounts", () => {
    expect(canManageUserRoles(["master", "admin"], [], "master")).toBe(true);
    expect(canManageUserRoles(["master"], ["master", "admin"], "admin")).toBe(true);
  });

  test("non-admin roles cannot manage users", () => {
    expect(canManageUserRoles(["manager"], ["broker"], "tenant")).toBe(false);
    expect(canManageUserRoles(["broker"], [], "owner")).toBe(false);
  });
});
