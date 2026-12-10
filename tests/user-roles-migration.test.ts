import { describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL(
  "../supabase/migrations/20261210000000_harden_user_roles_mutations.sql",
  import.meta.url,
);

describe("user_roles database hardening migration", () => {
  test("removes the broad admin mutation policy", async () => {
    const sql = await readFile(migrationUrl, "utf8");
    expect(sql).toContain('DROP POLICY IF EXISTS "roles admin manage" ON public.user_roles');
  });

  test("revokes direct role mutations from authenticated clients", async () => {
    const sql = await readFile(migrationUrl, "utf8");
    expect(sql).toContain("REVOKE INSERT, UPDATE, DELETE ON TABLE public.user_roles FROM authenticated");
    expect(sql).toContain("GRANT SELECT ON TABLE public.user_roles TO authenticated");
  });

  test("does not replace the policy with another client-side write policy", async () => {
    const sql = await readFile(migrationUrl, "utf8");
    expect(sql).not.toMatch(/CREATE POLICY[\s\S]{0,500}ON public\.user_roles[\s\S]{0,500}FOR ALL/i);
    expect(sql).not.toMatch(/CREATE POLICY[\s\S]{0,500}ON public\.user_roles[\s\S]{0,500}FOR (INSERT|UPDATE|DELETE)/i);
  });
});
