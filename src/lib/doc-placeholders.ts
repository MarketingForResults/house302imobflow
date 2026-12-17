// Placeholder substitution for document templates.
// Syntax: {{group.field}} — e.g. {{property.code}}, {{client.full_name}}.

import { formatContractInsurance } from "@/lib/contract-insurance";
import { inspectionPhotoFolderName, inspectionPhotosUrl } from "@/lib/inspection-photos";

export const PLACEHOLDER_GROUPS = {
  Imóvel: [
    "property.code",
    "property.title",
    "property.description",
    "property.type",
    "property.status",
    "property.address",
    "property.neighborhood",
    "property.city",
    "property.state",
    "property.area_m2",
    "property.total_area_m2",
    "property.width_m",
    "property.length_m",
    "property.lot_number",
    "property.block_number",
    "property.registry_office",
    "property.registry_number",
    "property.registry_book",
    "property.registry_pages",
    "property.registry_issue_date",
    "property.registry_region",
    "property.bedrooms",
    "property.bathrooms",
    "property.suites",
    "property.parking_spaces",
    "property.price",
  ],
  Locador: [
    "owner.full_name",
    "owner.cpf",
    "owner.email",
    "owner.phone",
    "owner.address",
    "owner.zip_code",
    "owner.street",
    "owner.number",
    "owner.complement",
    "owner.neighborhood",
    "owner.city",
    "owner.state",
    "owner.birth_date",
    "owner.marital_status",
    "owner.nationality",
    "owner.profession",
    "owner.father_name",
    "owner.mother_name",
    "owner.bank_name",
    "owner.bank_agency",
    "owner.bank_account",
    "owner.pix_key",
  ],
  Inquilino: [
    "tenant.full_name",
    "tenant.cpf",
    "tenant.email",
    "tenant.phone",
    "tenant.address",
    "tenant.zip_code",
    "tenant.street",
    "tenant.number",
    "tenant.complement",
    "tenant.neighborhood",
    "tenant.city",
    "tenant.state",
    "tenant.birth_date",
    "tenant.marital_status",
    "tenant.nationality",
    "tenant.profession",
    "tenant.father_name",
    "tenant.mother_name",
    "tenant.bank_name",
    "tenant.bank_agency",
    "tenant.bank_account",
    "tenant.pix_key",
  ],
  Comprador: [
    "buyer.full_name",
    "buyer.cpf",
    "buyer.email",
    "buyer.phone",
    "buyer.address",
    "buyer.zip_code",
    "buyer.street",
    "buyer.number",
    "buyer.complement",
    "buyer.neighborhood",
    "buyer.city",
    "buyer.state",
    "buyer.birth_date",
    "buyer.marital_status",
    "buyer.nationality",
    "buyer.profession",
    "buyer.father_name",
    "buyer.mother_name",
    "buyer.bank_name",
    "buyer.bank_agency",
    "buyer.bank_account",
    "buyer.pix_key",
  ],
  Vendedor: [
    "seller.full_name",
    "seller.cpf",
    "seller.email",
    "seller.phone",
    "seller.address",
    "seller.zip_code",
    "seller.street",
    "seller.number",
    "seller.complement",
    "seller.neighborhood",
    "seller.city",
    "seller.state",
    "seller.birth_date",
    "seller.marital_status",
    "seller.nationality",
    "seller.profession",
    "seller.father_name",
    "seller.mother_name",
    "seller.bank_name",
    "seller.bank_agency",
    "seller.bank_account",
    "seller.pix_key",
  ],
  Corretor: [
    "broker.full_name",
    "broker.cpf",
    "broker.creci",
    "broker.registration_status",
    "broker.email",
    "broker.phone",
    "broker.address",
    "broker.birth_date",
    "broker.marital_status",
    "broker.nationality",
    "broker.profession",
  ],
  Fiador: [
    "guarantor.full_name",
    "guarantor.cpf",
    "guarantor.email",
    "guarantor.phone",
    "guarantor.address",
    "guarantor.zip_code",
    "guarantor.street",
    "guarantor.number",
    "guarantor.complement",
    "guarantor.neighborhood",
    "guarantor.city",
    "guarantor.state",
    "guarantor.birth_date",
    "guarantor.marital_status",
    "guarantor.nationality",
    "guarantor.profession",
  ],
  Testemunhas: ["witness1.name", "witness1.cpf", "witness2.name", "witness2.cpf"],
  Institucional: [
    "company.person_type",
    "company.document_type",
    "company.legal_name",
    "company.trade_name",
    "company.cnpj",
    "company.creci",
    "company.address",
    "company.zip_code",
    "company.street",
    "company.number",
    "company.complement",
    "company.neighborhood",
    "company.city",
    "company.state",
    "company.phone",
    "company.email",
  ],
  Contratos: ["contract.rental_notes", "contract.sale_notes"],
  Aluguel: [
    "rental.code",
    "rental.kind",
    "rental.status",
    "rental.monthly_rent",
    "rental.gross_monthly_rent",
    "rental.discount_type",
    "rental.discount_value",
    "rental.discount_amount",
    "rental.deposit_amount",
    "rental.start_date",
    "rental.end_date",
    "rental.due_day",
    "rental.contract_insurance_modalities",
    "rental.guarantor_name",
  ],
  Vistoria: [
    "inspection.scheduled_at",
    "inspection.status",
    "inspection.assigned_broker_name",
    "inspection.contact_notes",
    "inspection.technical_notes",
    "inspection.review_notes",
    "inspection.report_released_at",
    "inspection.photos_folder",
    "inspection.photos_count",
    "inspection.photos_url",
    "inspection.photos_links",
  ],
  Datas: ["date.today", "date.today_long"],
  Valores: [
    "values.amount",
    "values.amount_words",
    "values.gross_amount",
    "values.discount_type",
    "values.discount_value",
    "values.discount_amount",
    "values.amount_after_discount",
    "values.deadline_days",
    "values.commission_pct",
  ],
} as const;

export const ALL_PLACEHOLDERS = Object.values(PLACEHOLDER_GROUPS).flat();

// Shared by every document modality, including user-created kinds.
export function analyzeTemplateFields(body: string) {
  const fields = [...new Set(Array.from(body.matchAll(/\{\{([^{}]*)\}\}/g), (match) => match[1]!.trim()))];
  const supported = new Set<string>(ALL_PLACEHOLDERS);
  const invalidFields = fields.filter((field) => !supported.has(field));
  const unclosedField = body.replace(/\{\{[^{}]*\}\}/g, "").includes("{{");
  return { fields, invalidFields, unclosedField };
}

export function templateGenerationProblems(body: string, ctx: Record<string, any>): string[] {
  const analysis = analyzeTemplateFields(body);
  return [
    ...analysis.invalidFields.map((field) => `Campo não reconhecido: {{${field}}}`),
    ...(analysis.unclosedField ? ["Campo automático sem fechamento }}"] : []),
    ...missingTemplateFields(body, ctx)
      .filter((field) => !analysis.invalidFields.includes(field))
      .map((field) => `Sem informação: ${PLACEHOLDER_LABELS[field] ?? field}`),
  ];
}

// Infer only explicit parties; a generic "cliente" does not identify its role.
export function suggestTemplatePlaceholders(value: string): string {
  let result = value;
  const parties = [
    ["proprietário|proprietario|locador", "owner"],
    ["inquilino|locatário|locatario", "tenant"],
    ["comprador", "buyer"],
    ["vendedor", "seller"],
    ["fiador", "guarantor"],
    ["corretor", "broker"],
  ];
  for (const [names, group] of parties) {
    result = result.replace(new RegExp(`cpf d[oa] (?:${names})\\s*:\\s*[_ .]{3,}`, "gi"), `CPF: {{${group}.cpf}}`);
    result = result.replace(new RegExp(`(nome(?: completo)? d[oa] (?:${names})|${names})\\s*:\\s*[_ .]{3,}`, "gi"), `$1: {{${group}.full_name}}`);
  }
  return result
    .replace(/(endere[cç]o do im[oó]vel|im[oó]vel)\s*:\s*[_ .]{3,}/gi, "$1: {{property.address}}")
    .replace(/(c[oó]digo do im[oó]vel)\s*:\s*[_ .]{3,}/gi, "$1: {{property.code}}")
    .replace(/creci\s*:\s*[_ .]{3,}/gi, "CRECI: {{broker.creci}}")
    .replace(/(data|data atual)\s*:\s*[_ ./-]{3,}/gi, "$1: {{date.today}}");
}

export const PLACEHOLDER_LABELS: Record<string, string> = {
  "property.code": "Código do imóvel",
  "property.title": "Título do imóvel",
  "property.description": "Descrição do imóvel",
  "property.type": "Tipo do imóvel",
  "property.status": "Status do imóvel",
  "property.address": "Endereço do imóvel",
  "property.neighborhood": "Bairro do imóvel",
  "property.city": "Cidade do imóvel",
  "property.state": "Estado (UF) do imóvel",
  "property.area_m2": "Área do imóvel (m²)",
  "property.total_area_m2": "Área total do imóvel (m²)",
  "property.width_m": "Largura do imóvel (m)",
  "property.length_m": "Comprimento do imóvel (m)",
  "property.lot_number": "Lote do imóvel",
  "property.block_number": "Quadra do imóvel",
  "property.registry_office": "Cartório do registro",
  "property.registry_number": "Número de matrícula",
  "property.registry_book": "Livro do registro",
  "property.registry_pages": "Folhas do registro",
  "property.registry_issue_date": "Data de expedição do registro",
  "property.registry_region": "Região do cartório de registro",
  "property.bedrooms": "Quantidade de quartos",
  "property.bathrooms": "Quantidade de banheiros",
  "property.suites": "Quantidade de suítes",
  "property.parking_spaces": "Vagas de garagem",
  "property.price": "Preço do imóvel",
  "inspection.scheduled_at": "Data e hora da vistoria",
  "inspection.status": "Status da vistoria",
  "inspection.assigned_broker_name": "Profissional da vistoria",
  "inspection.contact_notes": "Registros de contato",
  "inspection.technical_notes": "Parecer técnico da vistoria",
  "inspection.review_notes": "Parecer administrativo final",
  "inspection.report_released_at": "Data de liberação do laudo",
  "inspection.photos_folder": "Pasta das fotos da vistoria",
  "inspection.photos_count": "Quantidade de fotos da vistoria",
  "inspection.photos_url": "Link das fotos da vistoria",
  "inspection.photos_links": "Links individuais das fotos",
  "owner.full_name": "Nome completo do locador",
  "owner.cpf": "CPF do locador",
  "owner.email": "E-mail do locador",
  "owner.phone": "Telefone do locador",
  "owner.address": "Endereço do locador",
  "owner.zip_code": "CEP do locador",
  "owner.street": "Rua do locador",
  "owner.number": "Numero do endereco do locador",
  "owner.complement": "Complemento do endereco do locador",
  "owner.neighborhood": "Bairro do locador",
  "owner.city": "Cidade do locador",
  "owner.state": "Estado (UF) do locador",
  "owner.birth_date": "Data de nascimento do locador",
  "tenant.full_name": "Nome completo do inquilino",
  "tenant.cpf": "CPF do inquilino",
  "tenant.email": "E-mail do inquilino",
  "tenant.phone": "Telefone do inquilino",
  "tenant.address": "Endereço do inquilino",
  "tenant.zip_code": "CEP do inquilino",
  "tenant.street": "Rua do inquilino",
  "tenant.number": "Numero do endereco do inquilino",
  "tenant.complement": "Complemento do endereco do inquilino",
  "tenant.neighborhood": "Bairro do inquilino",
  "tenant.city": "Cidade do inquilino",
  "tenant.state": "Estado (UF) do inquilino",
  "tenant.birth_date": "Data de nascimento do inquilino",
  "buyer.full_name": "Nome completo do comprador",
  "buyer.cpf": "CPF do comprador",
  "buyer.email": "E-mail do comprador",
  "buyer.phone": "Telefone do comprador",
  "buyer.address": "Endereço do comprador",
  "buyer.zip_code": "CEP do comprador",
  "buyer.street": "Rua do comprador",
  "buyer.number": "Numero do endereco do comprador",
  "buyer.complement": "Complemento do endereco do comprador",
  "buyer.neighborhood": "Bairro do comprador",
  "buyer.city": "Cidade do comprador",
  "buyer.state": "Estado (UF) do comprador",
  "buyer.birth_date": "Data de nascimento do comprador",
  "seller.full_name": "Nome completo do vendedor",
  "seller.cpf": "CPF do vendedor",
  "seller.email": "E-mail do vendedor",
  "seller.phone": "Telefone do vendedor",
  "seller.address": "Endereço do vendedor",
  "seller.zip_code": "CEP do vendedor",
  "seller.street": "Rua do vendedor",
  "seller.number": "Numero do endereco do vendedor",
  "seller.complement": "Complemento do endereco do vendedor",
  "seller.neighborhood": "Bairro do vendedor",
  "seller.city": "Cidade do vendedor",
  "seller.state": "Estado (UF) do vendedor",
  "seller.birth_date": "Data de nascimento do vendedor",
  "broker.full_name": "Nome completo do corretor",
  "broker.cpf": "CPF do corretor",
  "broker.creci": "CRECI do corretor",
  "broker.registration_status": "Situação profissional do corretor",
  "broker.email": "E-mail do corretor",
  "broker.phone": "Telefone do corretor",
  "broker.address": "Endereço do corretor",
  "broker.birth_date": "Data de nascimento do corretor",
  "broker.marital_status": "Estado civil do corretor",
  "broker.nationality": "Nacionalidade do corretor",
  "broker.profession": "Profissão do corretor",
  "guarantor.full_name": "Nome completo do fiador",
  "guarantor.cpf": "CPF do fiador",
  "guarantor.email": "E-mail do fiador",
  "guarantor.phone": "Telefone do fiador",
  "guarantor.address": "Endereco do fiador",
  "guarantor.zip_code": "CEP do fiador",
  "guarantor.street": "Rua do fiador",
  "guarantor.number": "Numero do endereco do fiador",
  "guarantor.complement": "Complemento do endereco do fiador",
  "guarantor.neighborhood": "Bairro do fiador",
  "guarantor.city": "Cidade do fiador",
  "guarantor.state": "Estado (UF) do fiador",
  "guarantor.birth_date": "Data de nascimento do fiador",
  "guarantor.marital_status": "Estado civil do fiador",
  "guarantor.nationality": "Nacionalidade do fiador",
  "guarantor.profession": "Profissao do fiador",
  "witness1.name": "Nome da testemunha 1",
  "witness1.cpf": "CPF da testemunha 1",
  "witness2.name": "Nome da testemunha 2",
  "witness2.cpf": "CPF da testemunha 2",
  "owner.marital_status": "Estado civil do locador",
  "owner.nationality": "Nacionalidade do locador",
  "owner.profession": "Profissão do locador",
  "owner.father_name": "Nome do pai do locador",
  "owner.mother_name": "Nome da mãe do locador",
  "owner.bank_name": "Banco do locador",
  "owner.bank_agency": "Agência do locador",
  "owner.bank_account": "Conta bancária do locador",
  "owner.pix_key": "Chave Pix do locador",
  "tenant.marital_status": "Estado civil do inquilino",
  "tenant.nationality": "Nacionalidade do inquilino",
  "tenant.profession": "Profissão do inquilino",
  "tenant.father_name": "Nome do pai do inquilino",
  "tenant.mother_name": "Nome da mãe do inquilino",
  "tenant.bank_name": "Banco do inquilino",
  "tenant.bank_agency": "Agência do inquilino",
  "tenant.bank_account": "Conta bancária do inquilino",
  "tenant.pix_key": "Chave Pix do inquilino",
  "buyer.marital_status": "Estado civil do comprador",
  "buyer.nationality": "Nacionalidade do comprador",
  "buyer.profession": "Profissão do comprador",
  "buyer.father_name": "Nome do pai do comprador",
  "buyer.mother_name": "Nome da mãe do comprador",
  "buyer.bank_name": "Banco do comprador",
  "buyer.bank_agency": "Agência do comprador",
  "buyer.bank_account": "Conta bancária do comprador",
  "buyer.pix_key": "Chave Pix do comprador",
  "seller.marital_status": "Estado civil do vendedor",
  "seller.nationality": "Nacionalidade do vendedor",
  "seller.profession": "Profissão do vendedor",
  "seller.father_name": "Nome do pai do vendedor",
  "seller.mother_name": "Nome da mãe do vendedor",
  "seller.bank_name": "Banco do vendedor",
  "seller.bank_agency": "Agência do vendedor",
  "seller.bank_account": "Conta bancária do vendedor",
  "seller.pix_key": "Chave Pix do vendedor",
  "company.person_type": "Tipo de cadastro institucional",
  "company.document_type": "Tipo de documento institucional",
  "company.legal_name": "Razão social ou nome completo",
  "company.trade_name": "Nome fantasia ou nome profissional",
  "company.cnpj": "CNPJ ou CPF",
  "company.creci": "CRECI institucional",
  "company.address": "Endereço institucional",
  "company.zip_code": "CEP institucional",
  "company.street": "Rua institucional",
  "company.number": "Número institucional",
  "company.complement": "Complemento institucional",
  "company.neighborhood": "Bairro institucional",
  "company.city": "Cidade institucional",
  "company.state": "UF institucional",
  "company.phone": "Telefone institucional",
  "company.email": "E-mail institucional",
  "contract.rental_notes": "Cláusulas padrão para aluguel",
  "contract.sale_notes": "Cláusulas padrão para compra e venda",
  "rental.code": "Código do contrato de aluguel",
  "rental.kind": "Tipo do contrato de aluguel",
  "rental.status": "Status do contrato de aluguel",
  "rental.monthly_rent": "Aluguel mensal",
  "rental.gross_monthly_rent": "Aluguel bruto",
  "rental.discount_type": "Tipo de desconto do aluguel",
  "rental.discount_value": "Valor informado do desconto do aluguel",
  "rental.discount_amount": "Desconto calculado do aluguel",
  "rental.deposit_amount": "Caução / depósito",
  "rental.start_date": "Início do contrato de aluguel",
  "rental.end_date": "Fim do contrato de aluguel",
  "rental.due_day": "Dia de vencimento do aluguel",
  "rental.contract_insurance_modalities": "Modalidade de seguro contratual",
  "rental.guarantor_name": "Fiador vinculado ao aluguel",
  "date.today": "Data atual",
  "date.today_long": "Data atual por extenso",
  "values.amount": "Valor informado",
  "values.amount_words": "Valor por extenso",
  "values.gross_amount": "Valor bruto",
  "values.discount_type": "Tipo de desconto",
  "values.discount_value": "Valor do desconto informado",
  "values.discount_amount": "Desconto calculado",
  "values.amount_after_discount": "Valor final com desconto",
  "values.deadline_days": "Prazo em dias",
  "values.commission_pct": "Percentual de comissão",
};

export function richTextToPlainText(body: string): string {
  if (!body) return "";
  if (!/<[a-z][\s\S]*>/i.test(body)) return body;

  const container = document.createElement("div");
  container.innerHTML = body;
  container.querySelectorAll("br").forEach((element) => element.replaceWith("\n"));
  container.querySelectorAll("p, div, li, h1, h2, h3, h4, h5, h6").forEach((element) => {
    element.insertAdjacentText("beforeend", "\n");
  });
  return (container.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function sanitizeRichTextHtml(body: string): string {
  if (!body || !/<[a-z][\s\S]*>/i.test(body)) return body;

  const container = document.createElement("div");
  container.innerHTML = body;
  const allowedTags = new Set([
    "P",
    "BR",
    "DIV",
    "SPAN",
    "STRONG",
    "B",
    "EM",
    "I",
    "U",
    "A",
    "IMG",
    "TABLE",
    "THEAD",
    "TBODY",
    "TR",
    "TH",
    "TD",
    "OL",
    "UL",
    "LI",
    "H1",
    "H2",
    "H3",
    "H4",
  ]);

  for (const element of Array.from(container.querySelectorAll("*"))) {
    if (!allowedTags.has(element.tagName)) {
      if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED"].includes(element.tagName))
        element.remove();
      else element.replaceWith(...Array.from(element.childNodes));
      continue;
    }

    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      const value = attribute.value;
      const isSafeUrl = /^(https?:|mailto:|tel:|data:image\/)/i.test(value);
      const keep =
        name === "style" ||
        (element.tagName === "A" && name === "href" && isSafeUrl) ||
        (element.tagName === "IMG" &&
          ["src", "alt"].includes(name) &&
          (name === "alt" || isSafeUrl)) ||
        (["TD", "TH"].includes(element.tagName) && ["colspan", "rowspan"].includes(name));
      if (!keep) element.removeAttribute(attribute.name);
    }
    if (element.tagName === "A") {
      element.setAttribute("target", "_blank");
      element.setAttribute("rel", "noreferrer");
    }
    const style = (element as HTMLElement).style;
    const textAlign = style.textAlign;
    const fontWeight = style.fontWeight;
    const fontStyle = style.fontStyle;
    const textDecoration = style.textDecorationLine || style.textDecoration;
    element.removeAttribute("style");
    if (["left", "center", "right", "justify"].includes(textAlign))
      (element as HTMLElement).style.textAlign = textAlign;
    if (
      fontWeight === "bold" ||
      fontWeight === "bolder" ||
      Number.parseInt(fontWeight, 10) >= 600
    ) {
      (element as HTMLElement).style.fontWeight = "700";
    }
    if (fontStyle === "italic") (element as HTMLElement).style.fontStyle = "italic";
    if (textDecoration.includes("underline"))
      (element as HTMLElement).style.textDecoration = "underline";
  }
  return container.innerHTML;
}
function personCtx(p: any, fmtDate: (v: any) => string) {
  return {
    full_name: p?.full_name ?? "",
    cpf: p?.cpf ?? "",
    email: p?.email ?? "",
    phone: p?.phone ?? "",
    address: p?.address ?? "",
    zip_code: p?.zip_code ?? "",
    street: p?.street ?? "",
    number: p?.number ?? "",
    complement: p?.complement ?? "",
    neighborhood: p?.neighborhood ?? "",
    city: p?.city ?? "",
    state: p?.state ?? "",
    birth_date: fmtDate(p?.birth_date),
    marital_status: p?.marital_status ?? "",
    nationality: p?.nationality ?? "",
    profession: p?.profession ?? "",
    father_name: p?.father_name ?? "",
    mother_name: p?.mother_name ?? "",
    bank_name: p?.bank_name ?? "",
    bank_agency: p?.bank_agency ?? "",
    bank_account: p?.bank_account ?? "",
    pix_key: p?.pix_key ?? "",
  };
}

export function buildPlaceholderContext(input: {
  property?: any;
  owner?: any;
  tenant?: any;
  buyer?: any;
  seller?: any;
  broker?: any;
  guarantor?: any;
  rentalContract?: any;
  inspection?: any;
  inspectionImages?: any[];
  inspectionPhotosUrl?: string;
  inspectionBroker?: any;
  witness1?: { name?: string; cpf?: string };
  witness2?: { name?: string; cpf?: string };
  settings?: any;
  values?: {
    amount?: number;
    amount_words?: string;
    gross_amount?: number;
    discount_type?: string;
    discount_value?: number;
    discount_amount?: number;
    amount_after_discount?: number;
    deadline_days?: number;
    commission_pct?: number;
  };
}) {
  const fmtMoney = (v: any) =>
    v == null || v === ""
      ? ""
      : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const fmtDate = (v: any) => {
    if (!v) return "";
    const [year, month, day] = String(v).slice(0, 10).split("-");
    return day && month && year ? `${day}/${month}/${year}` : String(v);
  };
  const fmtDateTime = (v: any) => {
    if (!v) return "";
    const date = new Date(v);
    if (Number.isNaN(date.getTime())) return fmtDate(v);
    return date.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };
  const today = new Date();
  const todayLong = today.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const companyIsIndividual = input.settings?.company_person_type === "fisica";
  const inspectionImages = input.inspectionImages ?? input.property?.property_images ?? [];
  const photoUrls = inspectionImages.map((image: any) => image?.image_url).filter(Boolean);
  const photoGalleryUrl = input.inspectionPhotosUrl || inspectionPhotosUrl(input.property);

  return {
    property: {
      code: input.property?.code ?? "",
      title: input.property?.title ?? "",
      description: input.property?.description ?? "",
      type: input.property?.type ?? "",
      status: input.property?.status ?? "",
      address: input.property?.address ?? "",
      neighborhood: input.property?.neighborhood ?? "",
      city: input.property?.city ?? "",
      state: input.property?.state ?? "",
      area_m2: input.property?.area_m2 ?? "",
      total_area_m2: input.property?.total_area_m2 ?? "",
      width_m: input.property?.width_m ?? "",
      length_m: input.property?.length_m ?? "",
      lot_number: input.property?.lot_number ?? "",
      block_number: input.property?.block_number ?? "",
      registry_office: input.property?.registry_office ?? "",
      registry_number: input.property?.registry_number ?? "",
      registry_book: input.property?.registry_book ?? "",
      registry_pages: input.property?.registry_pages ?? "",
      registry_issue_date: fmtDate(input.property?.registry_issue_date),
      registry_region: input.property?.registry_region ?? "",
      bedrooms: input.property?.bedrooms ?? "",
      bathrooms: input.property?.bathrooms ?? "",
      suites: input.property?.suites ?? "",
      parking_spaces: input.property?.parking_spaces ?? "",
      price: fmtMoney(input.property?.price),
    },
    owner: personCtx(input.owner, fmtDate),
    tenant: personCtx(input.tenant, fmtDate),
    buyer: personCtx(input.buyer, fmtDate),
    seller: personCtx(input.seller, fmtDate),
    guarantor: personCtx(input.guarantor, fmtDate),
    witness1: {
      name: input.witness1?.name ?? "",
      cpf: input.witness1?.cpf ?? "",
    },
    witness2: {
      name: input.witness2?.name ?? "",
      cpf: input.witness2?.cpf ?? "",
    },
    broker: {
      full_name: input.broker?.full_name ?? "",
      cpf: input.broker?.cpf ?? "",
      creci: input.broker?.creci ?? "",
      registration_status:
        input.broker?.registration_status === "irregular"
          ? "Corretor sem registro profissional (Autônomo)"
          : "Corretor regular com registro profissional",
      email: input.broker?.email ?? "",
      phone: input.broker?.phone ?? "",
      address: input.broker?.address ?? "",
      birth_date: fmtDate(input.broker?.birth_date),
      marital_status: input.broker?.marital_status ?? "",
      nationality: input.broker?.nationality ?? "",
      profession: input.broker?.profession ?? "",
    },
    company: {
      person_type: companyIsIndividual ? "Pessoa física" : "Pessoa jurídica",
      document_type: companyIsIndividual ? "CPF" : "CNPJ",
      legal_name: input.settings?.company_legal_name ?? "",
      trade_name: input.settings?.company_trade_name ?? "",
      cnpj: input.settings?.company_cnpj ?? "",
      creci: input.settings?.company_creci ?? "",
      address: input.settings?.company_address ?? "",
      zip_code: input.settings?.company_zip_code ?? "",
      street: input.settings?.company_street ?? "",
      number: input.settings?.company_number ?? "",
      complement: input.settings?.company_complement ?? "",
      neighborhood: input.settings?.company_neighborhood ?? "",
      city: input.settings?.company_city ?? "",
      state: input.settings?.company_state ?? "",
      phone: input.settings?.company_phone ?? "",
      email: input.settings?.company_email ?? "",
    },
    contract: {
      rental_notes: input.settings?.rental_contract_notes ?? "",
      sale_notes: input.settings?.sale_contract_notes ?? "",
    },
    inspection: {
      scheduled_at: fmtDateTime(input.inspection?.scheduled_at),
      status: input.inspection?.status ?? "",
      assigned_broker_name:
        input.inspectionBroker?.full_name ?? input.inspection?.brokers?.full_name ?? "",
      contact_notes: input.inspection?.contact_notes ?? "",
      technical_notes: input.inspection?.technical_notes ?? "",
      review_notes: input.inspection?.review_notes ?? "",
      report_released_at: fmtDateTime(input.inspection?.report_released_at),
      photos_folder: inspectionPhotoFolderName(input.property),
      photos_count: photoUrls.length,
      photos_url: photoGalleryUrl,
      photos_links: photoUrls.join("\n"),
    },
    rental: {
      code: input.rentalContract?.code ?? "",
      kind:
        input.rentalContract?.kind === "commercial"
          ? "Comercial"
          : input.rentalContract?.kind === "residential"
            ? "Residencial"
            : (input.rentalContract?.kind ?? ""),
      status: input.rentalContract?.status ?? "",
      monthly_rent: fmtMoney(input.rentalContract?.monthly_rent),
      gross_monthly_rent: fmtMoney(input.rentalContract?.gross_monthly_rent),
      discount_type:
        input.rentalContract?.discount_type === "percent"
          ? "Percentual"
          : input.rentalContract?.discount_type === "amount"
            ? "Valor fixo"
            : input.rentalContract?.discount_type === "none"
              ? "Sem desconto"
              : "",
      discount_value:
        input.rentalContract?.discount_type === "percent"
          ? input.rentalContract?.discount_value != null
            ? `${input.rentalContract.discount_value}%`
            : ""
          : fmtMoney(input.rentalContract?.discount_value),
      discount_amount: fmtMoney(input.rentalContract?.discount_amount),
      deposit_amount: fmtMoney(input.rentalContract?.deposit_amount),
      start_date: fmtDate(input.rentalContract?.start_date),
      end_date: fmtDate(input.rentalContract?.end_date),
      due_day: input.rentalContract?.due_day ?? "",
      contract_insurance_modalities: formatContractInsurance(
        input.rentalContract?.contract_insurance_modalities,
      ),
      guarantor_name: input.guarantor?.full_name ?? "",
    },
    date: {
      today: `${today.getDate()}/${today.getMonth() + 1}/${String(today.getFullYear()).slice(-2)}`,
      today_long: todayLong,
    },
    values: {
      amount: fmtMoney(input.values?.amount),
      amount_words: input.values?.amount_words ?? "",
      gross_amount: fmtMoney(input.values?.gross_amount),
      discount_type:
        input.values?.discount_type === "percent"
          ? "Percentual"
          : input.values?.discount_type === "amount"
            ? "Valor fixo"
            : "",
      discount_value:
        input.values?.discount_type === "percent"
          ? input.values?.discount_value != null
            ? `${input.values.discount_value}%`
            : ""
          : fmtMoney(input.values?.discount_value),
      discount_amount: fmtMoney(input.values?.discount_amount),
      amount_after_discount: fmtMoney(input.values?.amount_after_discount),
      deadline_days: input.values?.deadline_days ?? "",
      commission_pct: input.values?.commission_pct != null ? `${input.values.commission_pct}%` : "",
    },
  };
}

export function missingTemplateFields(body: string, ctx: Record<string, any>): string[] {
  const paths = Array.from(body.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g), (match) => match[1]!);
  return [...new Set(paths)].filter((path) => {
    const value = path.split(".").reduce<any>((current, key) => current?.[key], ctx);
    return value == null || (typeof value === "string" && value.trim() === "");
  });
}

export function renderTemplate(body: string, ctx: Record<string, any>): string {
  const shouldEscapeHtml = /<[a-z][\s\S]*>/i.test(body);
  return body.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, path: string) => {
    const parts = path.split(".");
    let v: any = ctx;
    for (const p of parts) v = v?.[p];
    const value = v == null || v === "" ? `[${path}]` : String(v);
    return shouldEscapeHtml ? escapeHtml(value) : value;
  });
}

export const DOCUMENT_KIND_LABEL: Record<string, string> = {
  visit_form: "Ficha de visita",
  inspection_report: "Laudo de vistoria",
  sale_contract: "Contrato de compra e venda",
  sale_authorization: "Autorização de venda (sem exclusividade)",
  sale_authorization_exclusive: "Autorização de venda com exclusividade",
  brokerage_authorization: "Autorização de intermediação",
  rental_residential: "Contrato de locação residencial",
  rental_commercial: "Contrato de locação comercial",
  custom: "Personalizado",
};

export const DEFAULT_DOCUMENT_KINDS = Object.entries(DOCUMENT_KIND_LABEL).map(
  ([id, label], index) => ({
    id,
    label,
    active: true,
    system_kind: true,
    sort_order: (index + 1) * 10,
  }),
);
