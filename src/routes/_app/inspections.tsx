import { pageMetadata } from "@/lib/page-metadata";
import { InspectionAgenda } from "@/components/inspection-agenda";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Download,
  ExternalLink,
  ImagePlus,
  Pencil,
  Save,
  Trash2,
  XCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  inspectionPhotoFolderName,
  safeInspectionPhotoFolderSegment,
  inspectionPhotosUrl,
} from "@/lib/inspection-photos";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { translatedErrorMessage } from "@/lib/error-messages";
import { generateInspectionReportPdf } from "@/lib/inspection-report-pdf";

export const Route = createFileRoute("/_app/inspections")({
  head: () => pageMetadata("Vistorias", "Agendamento e registro dos pareceres de vistoria House 302."), component: InspectionsPage });

const WORKFLOW_LABEL: Record<string, string> = {
  inspection_pending: "Aguardando agendamento",
  inspection_scheduled: "Vistoria agendada",
  awaiting_inspection_review: "Aguardando aprovação",
  ready_to_publish: "Apto para divulgação",
  rejected: "Reprovado",
};
const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  inspection_pending: "secondary",
  inspection_scheduled: "outline",
  awaiting_inspection_review: "secondary",
  ready_to_publish: "default",
  rejected: "destructive",
};
const PURPOSE_LABEL: Record<string, string> = {
  sale: "Venda",
  rent: "Aluguel",
  sale_rent: "Venda e aluguel",
};

function money(value: number | null | undefined) {
  return value == null
    ? "—"
    : Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const REMINDER_OPTIONS = [
  { value: "0", label: "Sem lembrete" },
  { value: "15", label: "15 minutos antes" },
  { value: "30", label: "30 minutos antes" },
  { value: "60", label: "1 hora antes" },
  { value: "120", label: "2 horas antes" },
  { value: "1440", label: "1 dia antes" },
];

function calendarRange(datetimeLocal?: string) {
  if (!datetimeLocal) return null;
  const start = new Date(datetimeLocal);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const fmt = (date: Date) =>
    date
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");
  return { start, end, text: `${fmt(start)}/${fmt(end)}` };
}

function calendarTitle(property: any) {
  return `Vistoria tecnica - ${property?.code ?? "imovel"}`;
}

function calendarDetails(property: any, inspection: any) {
  return [
    property?.title,
    inspection?.contact_notes ? `Contato: ${inspection.contact_notes}` : null,
    inspection?.reminder_minutes ? `Lembrete: ${inspection.reminder_minutes} minutos antes` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

function googleCalendarUrl(property: any, inspection: any) {
  const range = calendarRange(inspection?.scheduled_at);
  if (!range) return "";
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: calendarTitle(property),
    dates: range.text,
    details: calendarDetails(property, inspection),
    location: property?.address ?? "",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function outlookCalendarUrl(property: any, inspection: any) {
  const range = calendarRange(inspection?.scheduled_at);
  if (!range) return "";
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: calendarTitle(property),
    startdt: range.start.toISOString(),
    enddt: range.end.toISOString(),
    body: calendarDetails(property, inspection),
    location: property?.address ?? "",
  });
  return `https://outlook.office.com/calendar/0/deeplink/compose?${params.toString()}`;
}

function downloadIcs(property: any, inspection: any) {
  const range = calendarRange(inspection?.scheduled_at);
  if (!range) {
    toast.error("Informe a data e hora da vistoria antes de gerar a agenda.");
    return;
  }
  const escapeValue = (value: string) =>
    value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,");
  const alarmMinutes = Number(inspection?.reminder_minutes ?? 60);
  const alarm =
    alarmMinutes > 0
      ? [
          "BEGIN:VALARM",
          `TRIGGER:-PT${alarmMinutes}M`,
          "ACTION:DISPLAY",
          `DESCRIPTION:${escapeValue(calendarTitle(property))}`,
          "END:VALARM",
        ]
      : [];
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//House302//ImobFlow//PT-BR",
    "BEGIN:VEVENT",
    `UID:${property?.id ?? crypto.randomUUID()}@house302`,
    `DTSTAMP:${new Date()
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z")}`,
    `DTSTART:${range.text.split("/")[0]}`,
    `DTEND:${range.text.split("/")[1]}`,
    `SUMMARY:${escapeValue(calendarTitle(property))}`,
    `DESCRIPTION:${escapeValue(calendarDetails(property, inspection))}`,
    `LOCATION:${escapeValue(property?.address ?? "")}`,
    ...alarm,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${property?.code ?? "vistoria"}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}

async function upsertInspection(
  payload: Record<string, unknown>,
  options: { select?: boolean } = {},
) {
  const run = async (currentPayload: Record<string, unknown>) => {
    const query = (supabase as any)
      .from("property_inspections")
      .upsert(currentPayload, { onConflict: "property_id" });
    return options.select ? await query.select("*").maybeSingle() : await query;
  };

  return await run(payload);
}
function InspectionsPage() {
  const qc = useQueryClient();
  const { roles } = useAuth();
  const isAdmin = roles.includes("admin");
  const [editing, setEditing] = useState<any | null>(null);
  const [inspection, setInspection] = useState<any>({});
  const [activeAppointment, setActiveAppointment] = useState<any | null>(null);
  const [uploading, setUploading] = useState(false);
  const [issuingReport, setIssuingReport] = useState(false);

  const { data: properties = [] } = useQuery({
    queryKey: ["properties-inspection-pipeline"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("properties")
        .select(
          "*, brokers(full_name), clients(full_name, phone, email), capture_partners(full_name, phone), property_images(*), property_inspections(*)",
        )
        .in("workflow_status", [
          "inspection_pending",
          "inspection_scheduled",
          "awaiting_inspection_review",
          "ready_to_publish",
          "rejected",
        ])
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: brokers = [] } = useQuery({
    queryKey: ["brokers-inspection-options"],
    queryFn: async () =>
      (await supabase.from("brokers").select("id, full_name").eq("active", true).order("full_name"))
        .data ?? [],
  });

  const { data: reportHistory = [], refetch: refetchReportHistory } = useQuery({
    queryKey: ["inspection-reports", editing?.id],
    enabled: Boolean(editing?.id),
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("inspection_reports")
        .select("id, report_number, issued_at, report_data, appointment_id")
        .eq("property_id", editing.id)
        .order("issued_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  function normalizeInspection(property: any, existing?: any) {
    return {
      ...(existing ?? {}),
      property_id: property.id,
      assigned_broker_id: existing?.assigned_broker_id ?? property.broker_id ?? "none",
      scheduled_at: existing?.scheduled_at?.slice(0, 16) ?? "",
      reminder_minutes: existing?.reminder_minutes ?? 60,
    };
  }

  function embeddedInspection(property: any) {
    const raw = property.property_inspections;
    return Array.isArray(raw) ? raw[0] : raw;
  }

  function updateCachedInspection(propertyId: string, inspectionRow: any, propertyPatch = {}) {
    qc.setQueryData(["properties-inspection-pipeline"], (current: any) =>
      Array.isArray(current)
        ? current.map((property) =>
            property.id === propertyId
              ? { ...property, ...propertyPatch, property_inspections: [inspectionRow] }
              : property,
          )
        : current,
    );
  }

  async function open(property: any, appointment?: any) {
    const existing = embeddedInspection(property);
    setActiveAppointment(appointment ?? null);
    setEditing(property);
    const appointmentDate = appointment ? new Date(appointment.scheduled_at) : null;
    const appointmentLocalDate = appointmentDate && !Number.isNaN(appointmentDate.getTime())
      ? `${appointmentDate.getFullYear()}-${String(appointmentDate.getMonth() + 1).padStart(2, "0")}-${String(appointmentDate.getDate()).padStart(2, "0")}T${String(appointmentDate.getHours()).padStart(2, "0")}:${String(appointmentDate.getMinutes()).padStart(2, "0")}`
      : "";
    setInspection({
      ...normalizeInspection(property, existing),
      ...(appointment ? {
        assigned_broker_id: appointment.assigned_broker_id,
        scheduled_at: appointmentLocalDate,
        reminder_minutes: appointment.reminder_minutes,
        contact_notes: existing?.contact_notes ?? appointment.notes ?? "",
      } : {}),
    });

    const { data, error } = await supabase
      .from("property_inspections")
      .select("*")
      .eq("property_id", property.id)
      .maybeSingle();

    if (error) {
      toast.error(translatedErrorMessage(error, "Nao foi possivel carregar a vistoria salva."));
      return;
    }
    if (data) {
      setInspection({
        ...normalizeInspection(property, data),
        ...(appointment ? {
          assigned_broker_id: appointment.assigned_broker_id,
          scheduled_at: appointmentLocalDate,
          reminder_minutes: appointment.reminder_minutes,
          contact_notes: data.contact_notes ?? appointment.notes ?? "",
        } : {}),
      });
      setEditing((current: any) =>
        current?.id === property.id ? { ...current, property_inspections: [data] } : current,
      );
      updateCachedInspection(property.id, data);
    }
  }

  async function startScheduledInspection(appointment: any) {
    const { data, error } = await supabase
      .from("properties")
      .select("*, brokers(full_name), clients(full_name, phone, email), capture_partners(full_name, phone), property_images(*), property_inspections(*)")
      .eq("id", appointment.property_id)
      .maybeSingle();
    if (error || !data) {
      toast.error(translatedErrorMessage(error, "Não foi possível carregar o imóvel para iniciar a vistoria."));
      return;
    }
    await open(data, appointment);
  }

  function refresh() {
    qc.invalidateQueries({ queryKey: ["properties-inspection-pipeline"] });
  }

  function inspectionStatusForSave() {
    if (activeAppointment) return "scheduled";
    if (["completed", "approved", "rejected"].includes(inspection.status)) {
      return inspection.status;
    }
    if (editing?.workflow_status === "awaiting_inspection_review") return "completed";
    if (editing?.workflow_status === "ready_to_publish") return "approved";
    if (editing?.workflow_status === "rejected") return "rejected";
    return inspection.scheduled_at ? "scheduled" : "pending";
  }

  function workflowStatusForSave(status: string) {
    if (editing?.workflow_status === "awaiting_inspection_review") {
      return "awaiting_inspection_review";
    }
    if (editing?.workflow_status === "ready_to_publish") return "ready_to_publish";
    if (editing?.workflow_status === "rejected") return "rejected";
    if (status === "completed") return "awaiting_inspection_review";
    return status === "scheduled" ? "inspection_scheduled" : "inspection_pending";
  }

  async function save() {
    const status = inspectionStatusForSave();
    const payload = {
      property_id: editing.id,
      assigned_broker_id:
        inspection.assigned_broker_id === "none" ? null : inspection.assigned_broker_id,
      scheduled_at: inspection.scheduled_at || null,
      reminder_minutes: Number(inspection.reminder_minutes ?? 60),
      contact_notes: inspection.contact_notes || null,
      technical_notes: inspection.technical_notes || null,
      review_notes: inspection.review_notes || null,
      status,
    };
    const { data, error } = await upsertInspection(payload, { select: true });
    if (error)
      return toast.error(translatedErrorMessage(error, "Nao foi possivel salvar a vistoria."));
    const workflow_status = activeAppointment ? editing.workflow_status : workflowStatusForSave(payload.status);
    if (!activeAppointment) {
      const { error: propertyError } = await supabase
        .from("properties")
        .update({ workflow_status, broker_id: payload.assigned_broker_id })
        .eq("id", editing.id);
      if (propertyError) {
        return toast.error(
          translatedErrorMessage(propertyError, "Nao foi possivel atualizar a etapa do imovel."),
        );
      }
    }
    if (data) {
      setInspection(normalizeInspection(editing, data));
      setEditing({
        ...editing,
        ...(activeAppointment ? {} : {
          workflow_status,
          broker_id: payload.assigned_broker_id,
        }),
        property_inspections: [data],
      });
      updateCachedInspection(editing.id, data, activeAppointment ? {} : {
        workflow_status,
        broker_id: payload.assigned_broker_id,
      });
    } else if (!activeAppointment) {
      setEditing({ ...editing, workflow_status, broker_id: payload.assigned_broker_id });
    }
    toast.success("Vistoria salva");
    await qc.invalidateQueries({ queryKey: ["properties-inspection-pipeline"] });
  }

  async function deleteInspection() {
    if (!editing?.id) return;
    if (!confirm("Excluir o registro de vistoria deste imovel?")) return;
    const { error } = await (supabase as any)
      .from("property_inspections")
      .delete()
      .eq("property_id", editing.id);
    if (error)
      return toast.error(translatedErrorMessage(error, "Nao foi possivel excluir a vistoria."));
    await supabase
      .from("properties")
      .update({ workflow_status: "inspection_pending" })
      .eq("id", editing.id);
    toast.success("Registro de vistoria excluido");
    setEditing(null);
    refresh();
  }

  async function completeInspection() {
    if (!inspection.technical_notes?.trim())
      return toast.error("Registre o parecer técnico antes de concluir");
    const payload = {
      property_id: editing.id,
      assigned_broker_id:
        inspection.assigned_broker_id === "none" ? null : inspection.assigned_broker_id,
      scheduled_at: inspection.scheduled_at || null,
      reminder_minutes: Number(inspection.reminder_minutes ?? 60),
      contact_notes: inspection.contact_notes || null,
      technical_notes: inspection.technical_notes,
      review_notes: inspection.review_notes || null,
      status: "completed",
    };
    const { data, error } = await upsertInspection(payload, { select: true });
    if (error)
      return toast.error(translatedErrorMessage(error, "Nao foi possivel concluir a vistoria."));
    if (activeAppointment) {
      const { error: appointmentError } = await supabase
        .from("inspection_appointments")
        .update({ status: "completed" })
        .eq("id", activeAppointment.id);
      if (appointmentError) {
        return toast.error(translatedErrorMessage(appointmentError, "O laudo foi salvo, mas não foi possível concluir o agendamento."));
      }
      if (data) updateCachedInspection(editing.id, data);
      toast.success("Vistoria concluída e agendamento atualizado");
    } else {
      const { error: propertyError } = await supabase
        .from("properties")
        .update({
          workflow_status: "awaiting_inspection_review",
          broker_id: payload.assigned_broker_id,
        })
        .eq("id", editing.id);
      if (propertyError) {
        return toast.error(
          translatedErrorMessage(propertyError, "Nao foi possivel atualizar a etapa do imovel."),
        );
      }
      if (data) {
        updateCachedInspection(editing.id, data, {
          workflow_status: "awaiting_inspection_review",
          broker_id: payload.assigned_broker_id,
        });
      }
      toast.success("Vistoria concluída e enviada para aprovação");
    }
    setEditing(null);
    setActiveAppointment(null);
    await qc.invalidateQueries({ queryKey: ["properties-inspection-pipeline"] });
    await qc.invalidateQueries({ queryKey: ["inspection-appointments"] });
  }

  async function issueInspectionReport() {
    if (!editing?.id) return;
    if (!inspection.technical_notes?.trim()) {
      toast.error("Registre o parecer técnico antes de emitir o laudo.");
      return;
    }
    const brokerId = inspection.assigned_broker_id === "none"
      ? activeAppointment?.assigned_broker_id ?? editing.broker_id
      : inspection.assigned_broker_id;
    if (!brokerId) {
      toast.error("Defina o corretor responsável antes de emitir o laudo.");
      return;
    }
    setIssuingReport(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw authError ?? new Error("Sessão não encontrada.");
      const brokerName = brokers.find((broker: any) => broker.id === brokerId)?.full_name
        ?? editing.brokers?.full_name
        ?? "Corretor responsável";
      const inspectorName = authData.user.user_metadata?.full_name
        ?? authData.user.email
        ?? "Usuário autenticado";
      let contractCode: string | null = null;
      if (activeAppointment?.rental_contract_id) {
        const { data, error } = await supabase
          .from("rental_contracts")
          .select("code")
          .eq("id", activeAppointment.rental_contract_id)
          .maybeSingle();
        if (error) throw error;
        contractCode = data?.code ?? null;
      } else if (activeAppointment?.sale_contract_id) {
        const { data, error } = await supabase
          .from("sale_contracts")
          .select("code")
          .eq("id", activeAppointment.sale_contract_id)
          .maybeSingle();
        if (error) throw error;
        contractCode = data?.code ?? null;
      }
      const issuedAt = new Date().toISOString();
      const reportData = {
        property: {
          id: editing.id,
          code: editing.code,
          title: editing.title,
          address: editing.address,
          neighborhood: editing.neighborhood,
          city: editing.city,
          state: editing.state,
          property_type: editing.property_type,
          area_m2: editing.area_m2,
          bedrooms: editing.bedrooms,
          bathrooms: editing.bathrooms,
          parking_spaces: editing.parking_spaces,
          owner_name: editing.owner_name,
          clients: editing.clients,
        },
        appointment: activeAppointment ? {
          scheduled_at: activeAppointment.scheduled_at,
          purpose: activeAppointment.purpose,
          notes: activeAppointment.notes,
          rental_contract_id: activeAppointment.rental_contract_id,
          sale_contract_id: activeAppointment.sale_contract_id,
          contract_code: contractCode,
        } : {
          scheduled_at: inspection.scheduled_at,
          purpose: null,
          notes: inspection.contact_notes,
        },
        brokerName,
        inspectorName,
        issuedAt,
        contactNotes: inspection.contact_notes ?? "",
        technicalNotes: inspection.technical_notes,
        reviewNotes: inspection.review_notes ?? "",
        photos: (editing.property_images ?? []).map((photo: any) => ({
          image_url: photo.image_url,
          alt: photo.caption ?? editing.code,
        })),
      };
      const { data: savedReport, error: saveError } = await (supabase as any)
        .from("inspection_reports")
        .insert({
          property_id: editing.id,
          appointment_id: activeAppointment?.id ?? null,
          assigned_broker_id: brokerId,
          created_by: authData.user.id,
          report_data: reportData,
        })
        .select("id, report_number, report_data")
        .single();
      if (saveError) throw saveError;
      const immutableSnapshot = {
        ...savedReport.report_data,
        reportNumber: savedReport.report_number,
      };
      await generateInspectionReportPdf(immutableSnapshot);
      toast.success(`Laudo ${savedReport.report_number} emitido e registrado no histórico.`);
      await refetchReportHistory();
    } catch (error: any) {
      toast.error(translatedErrorMessage(error, "Não foi possível emitir o laudo de vistoria."));
    } finally {
      setIssuingReport(false);
    }
  }

  async function downloadSavedInspectionReport(report: any) {
    try {
      await generateInspectionReportPdf({ ...report.report_data, reportNumber: report.report_number });
    } catch (error: any) {
      toast.error(translatedErrorMessage(error, "Não foi possível gerar novamente o PDF."));
    }
  }

  async function review(approved: boolean) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const status = approved ? "approved" : "rejected";
    const workflow_status = approved ? "ready_to_publish" : "rejected";
    const { data, error } = await upsertInspection({
      property_id: editing.id,
      assigned_broker_id:
        inspection.assigned_broker_id === "none" ? null : inspection.assigned_broker_id,
      scheduled_at: inspection.scheduled_at || null,
      reminder_minutes: Number(inspection.reminder_minutes ?? 60),
      contact_notes: inspection.contact_notes || null,
      technical_notes: inspection.technical_notes || null,
      review_notes: inspection.review_notes || null,
      status,
      reviewed_by: user?.id,
      reviewed_at: new Date().toISOString(),
    }, { select: true });
    if (error)
      return toast.error(translatedErrorMessage(error, "Nao foi possivel revisar a vistoria."));
    const { error: propertyError } = await supabase
      .from("properties")
      .update({ workflow_status })
      .eq("id", editing.id);
    if (propertyError) {
      return toast.error(
        translatedErrorMessage(propertyError, "Nao foi possivel atualizar a etapa do imovel."),
      );
    }
    if (data) updateCachedInspection(editing.id, data, { workflow_status });
    toast.success(approved ? "Imóvel liberado para divulgação" : "Vistoria reprovada");
    setEditing(null);
    await qc.invalidateQueries({ queryKey: ["properties-inspection-pipeline"] });
  }

  async function uploadImages(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    let success = 0;
    for (const [index, file] of Array.from(files).entries()) {
      const folderName = inspectionPhotoFolderName(editing);
      const fileName = safeInspectionPhotoFolderSegment(file.name);
      const path = `${folderName}/inspection-${Date.now()}-${index}-${fileName}`;
      const { error: uploadError } = await supabase.storage
        .from("property-images")
        .upload(path, file, { contentType: file.type || "application/octet-stream" });
      if (uploadError) {
        toast.error(
          `${file.name}: ${translatedErrorMessage(uploadError, "Nao foi possivel enviar a foto.")}`,
        );
        continue;
      }
      const {
        data: { publicUrl },
      } = supabase.storage.from("property-images").getPublicUrl(path);
      const { error } = await supabase.from("property_images").insert({
        property_id: editing.id,
        image_url: publicUrl,
        is_cover: (editing.property_images?.length ?? 0) === 0 && success === 0,
        sort_order: (editing.property_images?.length ?? 0) + success,
      });
      if (error) {
        await supabase.storage.from("property-images").remove([path]);
        toast.error(
          `${file.name}: ${translatedErrorMessage(error, "Nao foi possivel registrar a foto no imovel.")}`,
        );
        continue;
      }
      success++;
    }
    const { data } = await supabase
      .from("properties")
      .select(
        "*, brokers(full_name), clients(full_name, phone, email), capture_partners(full_name, phone), property_images(*), property_inspections(*)",
      )
      .eq("id", editing.id)
      .maybeSingle();
    setEditing(data ?? editing);
    setUploading(false);
    if (success) toast.success(`${success} foto(s) adicionada(s) ao imóvel. Link da galeria atualizado.`);
    refresh();
  }

  async function deleteImage(id: string) {
    const { error } = await supabase.from("property_images").delete().eq("id", id);
    if (error)
      return toast.error(translatedErrorMessage(error, "Nao foi possivel excluir a foto."));
    setEditing({
      ...editing,
      property_images: editing.property_images.filter((image: any) => image.id !== id),
    });
    refresh();
  }

  const phone = editing?.owner_phone || editing?.clients?.phone;

  return (
    <div>
      <PageHeader
        title="Vistorias"
        description="Execução técnica dos imóveis aprovados na etapa de cadastro"
      />


      <div className="p-4 md:p-8">
        <InspectionAgenda onStartInspection={startScheduledInspection} />
        <h2 className="mb-4 text-lg font-semibold">Vistorias técnicas de captação</h2>
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Imóvel</th>
                <th className="px-4 py-3">Proprietário</th>
                <th className="px-4 py-3">Contato</th>
                <th className="px-4 py-3">Corretor</th>
                <th className="px-4 py-3">Fotos</th>
                <th className="px-4 py-3">Etapa</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {properties.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                    Nenhum imóvel aguardando vistoria.
                  </td>
                </tr>
              )}
              {properties.map((property: any) => (
                <tr key={property.id} className="border-t">
                  <td className="px-4 py-3">
                    <div className="font-medium">{property.code}</div>
                    <div className="text-xs text-muted-foreground">
                      {property.title || property.address}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {property.owner_name || property.clients?.full_name || "—"}
                  </td>
                  <td className="px-4 py-3">
                    {property.owner_phone || property.clients?.phone || "—"}
                  </td>
                  <td className="px-4 py-3">{property.brokers?.full_name || "Não atribuído"}</td>
                  <td className="px-4 py-3">{property.property_images?.length ?? 0}</td>
                  <td className="px-4 py-3">
                    <Badge variant={STATUS_VARIANT[property.workflow_status] ?? "outline"}>
                      {WORKFLOW_LABEL[property.workflow_status] ?? property.workflow_status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => open(property)}
                      title="Abrir vistoria"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog
        open={!!editing}
        onOpenChange={(value) => {
          if (!value) { setEditing(null); setActiveAppointment(null); }
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{activeAppointment ? "Executar vistoria agendada" : "Vistoria técnica"} {editing?.code}</DialogTitle>
          </DialogHeader>
          {editing && (() => {
            const inspectionPhotoCount = editing.property_images?.length ?? 0;
            const inspectionPhotoFolder = inspectionPhotoFolderName(editing);
            const inspectionPhotoUrl = inspectionPhotosUrl(editing);
            return (
            <div className="space-y-4">
              <section className="rounded-md border bg-muted/10 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{editing.title || editing.address}</h3>
                    <p className="text-xs text-muted-foreground">
                      {[editing.address, editing.neighborhood, editing.city, editing.state]
                        .filter(Boolean)
                        .join(" - ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={save}>
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                      Salvar edição
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <Link to="/properties/$id" params={{ id: editing.id }}>
                        <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                        Abrir cadastro completo
                      </Link>
                    </Button>
                  </div>
                </div>
                <div className="mt-3 grid gap-2 text-sm md:grid-cols-3">
                  <div>
                    <span className="text-muted-foreground">Proprietário:</span>{" "}
                    {editing.owner_name || editing.clients?.full_name || "—"}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Telefone:</span> {phone || "—"}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Parceiro indicador:</span>{" "}
                    {editing.capture_partners?.full_name || "Captação direta"}
                  </div>
                </div>
                <div className="mt-3 grid gap-2 text-sm md:grid-cols-3">
                  <div>
                    <span className="text-muted-foreground">Finalidade:</span>{" "}
                    {PURPOSE_LABEL[editing.listing_purpose] ?? editing.listing_purpose}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Venda proposta:</span>{" "}
                    {money(editing.sale_min_price)} a {money(editing.sale_max_price)}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Aluguel proposto:</span>{" "}
                    {money(editing.rental_min_price)} a {money(editing.rental_max_price)}
                  </div>
                </div>
                {phone && (
                  <Button size="sm" variant="outline" className="mt-3" asChild>
                    <a
                      href={`https://wa.me/55${String(phone).replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir conversa no WhatsApp
                    </a>
                  </Button>
                )}
              </section>

              <section className="rounded-md border p-4">
                <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold">
                  <CalendarClock className="h-4 w-4" />
                  Atendimento e agendamento
                </h3>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Profissional responsável">
                    <Select
                      value={inspection.assigned_broker_id ?? "none"}
                      onValueChange={(value) =>
                        setInspection({ ...inspection, assigned_broker_id: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Não atribuído</SelectItem>
                        {brokers.map((broker: any) => (
                          <SelectItem key={broker.id} value={broker.id}>
                            {broker.full_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Data e hora da vistoria">
                    <Input
                      type="datetime-local"
                      value={inspection.scheduled_at ?? ""}
                      onChange={(e) =>
                        setInspection({ ...inspection, scheduled_at: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Lembrete">
                    <Select
                      value={String(inspection.reminder_minutes ?? 60)}
                      onValueChange={(value) =>
                        setInspection({ ...inspection, reminder_minutes: Number(value) })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {REMINDER_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!inspection.scheduled_at}
                    asChild={!!inspection.scheduled_at}
                  >
                    {inspection.scheduled_at ? (
                      <a
                        href={googleCalendarUrl(editing, inspection)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <CalendarPlus className="mr-1.5 h-4 w-4" />
                        Google Agenda
                      </a>
                    ) : (
                      <span>Google Agenda</span>
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!inspection.scheduled_at}
                    asChild={!!inspection.scheduled_at}
                  >
                    {inspection.scheduled_at ? (
                      <a
                        href={outlookCalendarUrl(editing, inspection)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink className="mr-1.5 h-4 w-4" />
                        Outlook
                      </a>
                    ) : (
                      <span>Outlook</span>
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!inspection.scheduled_at}
                    onClick={() => downloadIcs(editing, inspection)}
                  >
                    <Download className="mr-1.5 h-4 w-4" />
                    Baixar .ics
                  </Button>
                </div>
                <div className="mt-3">
                  <Field label="Registros de contato">
                    <Textarea
                      rows={3}
                      value={inspection.contact_notes ?? ""}
                      onChange={(e) =>
                        setInspection({ ...inspection, contact_notes: e.target.value })
                      }
                    />
                  </Field>
                </div>
              </section>

              <section className="rounded-md border p-4">
                <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                  <div>
                    <h3 className="text-sm font-semibold">
                      Fotos do imóvel ({inspectionPhotoCount})
                    </h3>
                    <p className="text-xs text-muted-foreground">Pasta: {inspectionPhotoFolder}</p>
                  </div>
                  <Button size="sm" variant="outline" asChild disabled={!inspectionPhotoCount}>
                    <a
                      href={inspectionPhotoUrl || "#"}
                      target="_blank"
                      rel="noreferrer"
                      aria-disabled={!inspectionPhotoCount}
                      onClick={(event) => {
                        if (!inspectionPhotoCount) event.preventDefault();
                      }}
                    >
                      <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                      Abrir link das fotos
                    </a>
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                  {(editing.property_images ?? []).map((image: any) => (
                    <div
                      key={image.id}
                      className="group relative aspect-square overflow-hidden rounded-md border"
                    >
                      <img src={image.image_url} alt="" className="h-full w-full object-cover" />
                      <button
                        onClick={() => deleteImage(image.id)}
                        className="absolute right-1 top-1 rounded bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100"
                        title="Excluir foto"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs text-muted-foreground hover:bg-muted">
                    <ImagePlus className="h-5 w-5" />
                    {uploading ? "Enviando..." : "Adicionar fotos"}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      disabled={uploading}
                      onChange={(e) => {
                        uploadImages(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </section>

              <section className="rounded-md border p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold">Laudos emitidos</h3>
                    <p className="text-xs text-muted-foreground">Cada emissão fica registrada como documento independente e não substitui laudos anteriores.</p>
                  </div>
                  <Button size="sm" onClick={issueInspectionReport} disabled={issuingReport || !inspection.technical_notes?.trim()}>
                    <Download className="mr-1.5 h-4 w-4" />
                    {issuingReport ? "Emitindo..." : "Emitir laudo PDF"}
                  </Button>
                </div>
                <div className="mt-3 space-y-2">
                  {reportHistory.length === 0 && <p className="text-sm text-muted-foreground">Nenhum laudo emitido para este imóvel.</p>}
                  {reportHistory.map((report: any) => (
                    <div key={report.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm">
                      <div>
                        <strong>{report.report_number}</strong>
                        <div className="text-xs text-muted-foreground">{new Date(report.issued_at).toLocaleString("pt-BR")}</div>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => downloadSavedInspectionReport(report)}>
                        <Download className="mr-1.5 h-4 w-4" /> Baixar novamente
                      </Button>
                    </div>
                  ))}
                </div>
              </section>
              <section className="rounded-md border p-4">
                <Field label="Parecer técnico da vistoria">
                  <Textarea
                    rows={5}
                    value={inspection.technical_notes ?? ""}
                    onChange={(e) =>
                      setInspection({ ...inspection, technical_notes: e.target.value })
                    }
                  />
                </Field>
                {isAdmin && (
                  <div className="mt-3">
                    <Field label="Parecer administrativo final">
                      <Textarea
                        rows={3}
                        value={inspection.review_notes ?? ""}
                        onChange={(e) =>
                          setInspection({ ...inspection, review_notes: e.target.value })
                        }
                      />
                    </Field>
                  </div>
                )}
              </section>
            </div>
            );
          })()}
          <DialogFooter className="mt-3 flex-wrap">
            <Button variant="outline" onClick={() => { setEditing(null); setActiveAppointment(null); }}>
              Fechar
            </Button>
            {!activeAppointment && <Button variant="destructive" onClick={deleteInspection}>
              <Trash2 className="mr-1.5 h-4 w-4" />
              Excluir vistoria
            </Button>}
            <Button variant="outline" onClick={save}>
              <Save className="mr-1.5 h-4 w-4" />
              Salvar edição
            </Button>
            {isAdmin && !activeAppointment && editing?.workflow_status === "awaiting_inspection_review" && (
              <Button variant="destructive" onClick={() => review(false)}>
                <XCircle className="mr-1.5 h-4 w-4" />
                Reprovar
              </Button>
            )}
            {isAdmin && !activeAppointment && editing?.workflow_status === "awaiting_inspection_review" && (
              <Button onClick={() => review(true)}>
                <CheckCircle2 className="mr-1.5 h-4 w-4" />
                Aprovar para divulgação
              </Button>
            )}
            {(activeAppointment || !["awaiting_inspection_review", "ready_to_publish", "rejected"].includes(
              editing?.workflow_status,
            )) && <Button onClick={completeInspection}>{activeAppointment ? "Concluir vistoria agendada" : "Concluir vistoria"}</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label className="mb-1.5 block text-xs">{label}</Label>
      {children}
    </div>
  );
}
