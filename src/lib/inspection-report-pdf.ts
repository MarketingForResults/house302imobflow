import { generateDocumentPdf } from "@/lib/pdf-utils";

export interface InspectionReportInput {
  reportNumber: string;
  property: {
    id: string;
    code?: string | null;
    title?: string | null;
    address?: string | null;
    neighborhood?: string | null;
    city?: string | null;
    state?: string | null;
    property_type?: string | null;
    area_m2?: number | string | null;
    bedrooms?: number | null;
    bathrooms?: number | null;
    parking_spaces?: number | null;
    owner_name?: string | null;
    clients?: { full_name?: string | null } | null;
  };
  appointment?: {
    scheduled_at?: string | null;
    purpose?: string | null;
    notes?: string | null;
    rental_contract_id?: string | null;
    sale_contract_id?: string | null;
    contract_code?: string | null;
  } | null;
  brokerName: string;
  inspectorName: string;
  issuedAt: string;
  contactNotes?: string | null;
  technicalNotes: string;
  reviewNotes?: string | null;
  photos: Array<{ image_url: string; alt?: string | null }>;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function paragraph(label: string, value: unknown) {
  return value == null || value === ""
    ? ""
    : `<p><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</p>`;
}

async function imageAsDataUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!blob.type.startsWith("image/")) return null;
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateInspectionReportPdf(input: InspectionReportInput) {
  const property = input.property;
  const appointmentDate = input.appointment?.scheduled_at
    ? new Date(input.appointment.scheduled_at).toLocaleString("pt-BR")
    : "Não informada";
  const issuedAt = new Date(input.issuedAt).toLocaleString("pt-BR");
  const location = [property.address, property.neighborhood, property.city, property.state]
    .filter(Boolean)
    .join(" — ");
  const purposeLabels: Record<string, string> = {
    periodic: "Periódica / aluguel em vigência",
    entry: "Entrada / início de contrato",
    exit: "Saída / encerramento de contrato",
    sale: "Compra e venda",
  };

  const html = [
    "<h2>IDENTIFICAÇÃO DO IMÓVEL</h2>",
    paragraph("Código", property.code),
    paragraph("Imóvel", property.title),
    paragraph("Endereço", location),
    paragraph("Tipo", property.property_type),
    paragraph("Área (m²)", property.area_m2),
    paragraph("Quartos", property.bedrooms),
    paragraph("Banheiros", property.bathrooms),
    paragraph("Vagas", property.parking_spaces),
    paragraph("Proprietário", property.owner_name ?? property.clients?.full_name),
    "<h2>DADOS DA VISTORIA</h2>",
    paragraph("Número do laudo", input.reportNumber),
    paragraph("Data agendada", appointmentDate),
    paragraph("Finalidade", purposeLabels[input.appointment?.purpose ?? ""] ?? input.appointment?.purpose),
    paragraph("Corretor responsável", input.brokerName),
    paragraph("Vistoriador", input.inspectorName),
    paragraph("Registro emitido em", issuedAt),
    paragraph("Contrato", input.appointment?.contract_code ?? (input.appointment?.rental_contract_id ? "Contrato de locação vinculado" : input.appointment?.sale_contract_id ? "Contrato de compra e venda vinculado" : "Sem contrato vinculado")),
    "<h2>REGISTROS DE CONTATO E OBSERVAÇÕES</h2>",
    `<p>${escapeHtml(input.contactNotes || "Não informado").replace(/\n/g, "<br>")}</p>`,
    "<h2>PARECER TÉCNICO</h2>",
    `<p>${escapeHtml(input.technicalNotes).replace(/\n/g, "<br>")}</p>`,
    input.reviewNotes ? "<h2>PARECER ADMINISTRATIVO</h2>" : "",
    input.reviewNotes ? `<p>${escapeHtml(input.reviewNotes).replace(/\n/g, "<br>")}</p>` : "",
    "<h2>REGISTRO FOTOGRÁFICO</h2>",
  ].join("");

  const photoBlocks: string[] = [];
  for (const [index, photo] of input.photos.slice(0, 30).entries()) {
    const dataUrl = await imageAsDataUrl(photo.image_url);
    photoBlocks.push(
      dataUrl
        ? `<p><strong>Foto ${index + 1}</strong></p><img src="${dataUrl}" alt="${escapeHtml(photo.alt || `Foto ${index + 1}`)}">`
        : `<p>Foto ${index + 1}: imagem não incorporada ao PDF; consulte o cadastro digital do imóvel.</p>`,
    );
  }

  const doc = await generateDocumentPdf({
    code: input.reportNumber,
    locator: property.code || property.id,
    title: "Laudo de Vistoria",
    bodyText: "",
    bodyHtml: html + (photoBlocks.length ? photoBlocks.join("") : "<p>Nenhuma fotografia anexada.</p>"),
    parties: [
      { label: "Corretor responsável", name: input.brokerName },
      { label: "Vistoriador", name: input.inspectorName },
      { label: "Proprietário / responsável", name: property.owner_name ?? property.clients?.full_name ?? "Não informado" },
    ],
    footerNote: "House 302 ImobiFlow • Laudo de vistoria • Documento para conferência e assinatura",
  });

  doc.save(`${input.reportNumber}-${property.code || "imovel"}.pdf`);
}
