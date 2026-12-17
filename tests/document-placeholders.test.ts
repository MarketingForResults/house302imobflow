import { describe, expect, test } from "bun:test";
import { ALL_PLACEHOLDERS, DEFAULT_DOCUMENT_KINDS, analyzeTemplateFields, buildPlaceholderContext, missingTemplateFields, renderTemplate, suggestTemplatePlaceholders, templateGenerationProblems } from "../src/lib/doc-placeholders";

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
  test("reutiliza o mesmo modelo com texto e formatação fixos sem modificar o original", () => {
    const body = "<p><b>CLÁUSULA FIXA</b>: {{owner.full_name}} — {{property.code}}</p><p>Condições padrão permanecem iguais.</p>";
    expect(renderTemplate(body, { owner: { full_name: "Cliente A" }, property: { code: "IMB-A" } })).toBe("<p><b>CLÁUSULA FIXA</b>: Cliente A — IMB-A</p><p>Condições padrão permanecem iguais.</p>");
    expect(renderTemplate(body, { owner: { full_name: "Cliente B" }, property: { code: "IMB-B" } })).toBe("<p><b>CLÁUSULA FIXA</b>: Cliente B — IMB-B</p><p>Condições padrão permanecem iguais.</p>");
    expect(body).toBe("<p><b>CLÁUSULA FIXA</b>: {{owner.full_name}} — {{property.code}}</p><p>Condições padrão permanecem iguais.</p>");
  });
  test("dados variáveis não introduzem marcação no texto padrão", () => {
    expect(renderTemplate("<p>{{owner.full_name}}</p>", { owner: { full_name: "Cliente <teste> & família" } })).toBe("<p>Cliente &lt;teste&gt; &amp; família</p>");
  });
  test("importação sugere somente campos suportados para partes identificadas", () => {
    expect(suggestTemplatePlaceholders("Locador: ____\nInquilino: ____\nCPF do locador: ____\nCorretor: ____\nCondição fixa.")).toBe("Locador: {{owner.full_name}}\nInquilino: {{tenant.full_name}}\nCPF: {{owner.cpf}}\nCorretor: {{broker.full_name}}\nCondição fixa.");
  });
  test("importação não inventa o papel de um cliente genérico", () => {
    expect(suggestTemplatePlaceholders("Cliente: ____\nCPF: ____")).toBe("Cliente: ____\nCPF: ____");
  });
});

describe("Regra comum a todas as modalidades de modelo", () => {
  for (const kind of [...DEFAULT_DOCUMENT_KINDS.map((kind) => kind.id), "modalidade_criada_pelo_usuario"]) {
    test(`${kind}: conserva cláusulas e atualiza somente os campos variáveis`, () => {
      const body = "<p>CLÁUSULA PADRÃO: condições permanecem iguais.</p><p>{{buyer.full_name}} / {{seller.full_name}} / {{property.code}}</p>";
      for (const suffix of ["A", "B"]) {
        const ctx = buildPlaceholderContext({ buyer: { full_name: `Comprador ${suffix}` }, seller: { full_name: `Vendedor ${suffix}` }, property: { code: `IMB-${suffix}` } });
        expect(templateGenerationProblems(body, ctx)).toEqual([]);
        expect(renderTemplate(body, ctx)).toBe(`<p>CLÁUSULA PADRÃO: condições permanecem iguais.</p><p>Comprador ${suffix} / Vendedor ${suffix} / IMB-${suffix}</p>`);
      }
      expect(body).toContain("{{buyer.full_name}}");
    });
  }
  test("reconhece todos os campos oferecidos pelo editor", () => {
    const body = ALL_PLACEHOLDERS.map((path) => `{{${path}}}`).join(" ");
    expect(analyzeTemplateFields(body).invalidFields).toEqual([]);
    expect(analyzeTemplateFields(body).fields.length).toBe(ALL_PLACEHOLDERS.length);
  });
  test("recusa campos desconhecidos, inválidos e sem fechamento", () => {
    expect(templateGenerationProblems("{{client.full_name}} {{owner.nome-inexistente}} {{owner.cpf", {})).toEqual([
      "Campo não reconhecido: {{client.full_name}}", "Campo não reconhecido: {{owner.nome-inexistente}}", "Campo automático sem fechamento }}",
    ]);
  });
  test("impede geração incompleta e permite zero ou modelo inteiramente fixo", () => {
    expect(templateGenerationProblems("{{owner.full_name}}", { owner: { full_name: "   " } })).toEqual(["Sem informação: Nome completo do locador"]);
    expect(templateGenerationProblems("{{values.amount}}", { values: { amount: 0 } })).toEqual([]);
    expect(templateGenerationProblems("Cláusula fixa sem variáveis.", {})).toEqual([]);
  });
  test("preenche valor por extenso e comissão informados", () => {
    const ctx = buildPlaceholderContext({ values: { amount: 0, amount_words: "zero reais", commission_pct: 10 } });
    expect(renderTemplate("{{values.amount}} / {{values.amount_words}} / {{values.commission_pct}}", ctx)).toBe("R$ 0,00 / zero reais / 10%");
  });
});
