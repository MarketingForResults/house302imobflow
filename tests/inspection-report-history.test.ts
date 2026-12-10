import { describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";

const migration = new URL(
  "../supabase/migrations/20261210000200_inspection_report_history.sql",
  import.meta.url,
);
const pdfUtility = new URL("../src/lib/inspection-report-pdf.ts", import.meta.url);

describe("inspection report history", () => {
  test("stores each issued report independently and links optional appointments", async () => {
    const sql = await readFile(migration, "utf8");
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.inspection_reports");
    expect(sql).toContain("appointment_id uuid REFERENCES public.inspection_appointments(id)");
    expect(sql).toContain("report_data jsonb NOT NULL");
    expect(sql).toContain("ON public.inspection_reports(property_id, issued_at DESC)");
  });

  test("restricts report access to authenticated users linked to the property and broker", async () => {
    const sql = await readFile(migration, "utf8");
    expect(sql).toContain("REVOKE ALL ON public.inspection_reports FROM PUBLIC, anon");
    expect(sql).toContain("public.can_schedule_inspection(property_id, assigned_broker_id)");
    expect(sql).toContain("created_by = (select auth.uid())");
  });

  test("issued reports cannot be overwritten or deleted", async () => {
    const sql = await readFile(migration, "utf8");
    expect(sql).toContain("BEFORE UPDATE OR DELETE ON public.inspection_reports");
    expect(sql).toContain("Laudos emitidos são imutáveis");
    expect(sql).not.toContain("GRANT UPDATE, DELETE ON public.inspection_reports TO authenticated");
  });

  test("PDF generator includes property, technical opinion and photo evidence", async () => {
    const source = await readFile(pdfUtility, "utf8");
    expect(source).toContain("IDENTIFICAÇÃO DO IMÓVEL");
    expect(source).toContain("PARECER TÉCNICO");
    expect(source).toContain("REGISTRO FOTOGRÁFICO");
    expect(source).toContain("generateDocumentPdf");
    expect(source).toContain("doc.save");
  });
});
