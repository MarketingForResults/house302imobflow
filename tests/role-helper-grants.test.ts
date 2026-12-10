import { describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL(
  "../supabase/migrations/20261210000100_restrict_role_helper_execution.sql",
  import.meta.url,
);

describe("role helper function grants", () => {
  test("revokes anonymous execution from role inspection helpers", async () => {
    const sql = await readFile(migrationUrl, "utf8");
    for (const signature of [
      "public.has_role(uuid, public.app_role)",
      "public.is_staff(uuid)",
      "public.is_operational_user(uuid)",
      "public.has_any_role(uuid, text[])",
      "public.is_security_operator(uuid)",
      "public.is_master_operator(uuid)",
    ]) {
      expect(sql).toContain(`REVOKE EXECUTE ON FUNCTION ${signature} FROM PUBLIC, anon`);
    }
  });

  test("preserves execution for authenticated RLS evaluation", async () => {
    const sql = await readFile(migrationUrl, "utf8");
    expect(sql.match(/TO authenticated/g)?.length).toBe(6);
  });
});
