import { describe, expect, test } from "bun:test";
import { buildPlaceholderContext, missingTemplateFields, renderTemplate } from "../src/lib/doc-placeholders";

describe("Preenchimento de documentos com os cadastros selecionados", () => {
  test("atualiza cliente e imóvel sem reaproveitar o conteúdo da seleção anterior", () => {
    const body = "{{owner.full_name}} | {{tenant.full_name}} | {{property.code}}";
    const first = buildPlaceholderContext({ owner: { full_name: "Proprietário A" }, tenant: { full_name: "Inquilino A" }, property: { code: "IMB-A" } });
    const next = buildPlaceholderContext({ owner: { full_name: "Proprietário B" }, tenant: { full_name: "Inquilino B" }, property: { code: "IMB-B" } });
    expect(renderTemplate(body, first)).toBe("Proprietário A | Inquilino A | IMB-A");
    expect(renderTemplate(body, next)).toBe("Proprietário B | Inquilino B | IMB-B");
  });
  test("carrega os campos de matrícula e pareceres fornecidos pelo cadastro", () => {
    const ctx = buildPlaceholderContext({ property: { registry_number: "12345", block_number: "J", lot_number: "103" }, inspection: { technical_notes: "Parecer atual", review_notes: "Revisão atual" } });
    expect(renderTemplate("{{property.registry_number}} {{property.block_number}} {{property.lot_number}} {{inspection.technical_notes}} {{inspection.review_notes}}", ctx)).toBe("12345 J 103 Parecer atual Revisão atual");
  });
  test("informa campos vazios sem considerar zero como ausente nem repetir campos", () => {
    expect(missingTemplateFields("{{owner.cpf}} {{owner.cpf}} {{property.bedrooms}} {{tenant.full_name}}", { owner: { cpf: "" }, property: { bedrooms: 0 } })).toEqual(["owner.cpf", "tenant.full_name"]);
  });
  test("preserva textos fixos e preenche apenas os campos automáticos", () => {
    expect(renderTemplate("Apartamento 104: {{tenant.full_name}}", { tenant: { full_name: "Cliente selecionado" } })).toBe("Apartamento 104: Cliente selecionado");
  });
});