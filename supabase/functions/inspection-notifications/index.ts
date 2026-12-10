/// House302 ImobFlow — dispatch notifications for inspection appointments.
/// Configure secrets in Supabase Edge Functions:
/// INTERNAL_NOTIFICATIONS_SECRET, RESEND_API_KEY, RESEND_FROM_EMAIL,
/// META_WHATSAPP_TOKEN, META_WHATSAPP_PHONE_NUMBER_ID,
/// META_WHATSAPP_TEMPLATE_NAME, META_WHATSAPP_TEMPLATE_LANGUAGE (e.g. pt_BR).
/// WhatsApp templates must be approved in Meta Business Manager.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

type EventKind = "scheduled" | "reminder" | "rescheduled" | "cancelled";
type Recipient = {
  name?: string;
  email?: string;
  phone?: string; // E.164 digits, e.g. 5531999999999
  role?: "admin" | "broker" | "tenant" | "owner";
};
type Payload = {
  event: EventKind;
  appointment: {
    property_code: string;
    property_address?: string;
    scheduled_at: string; // ISO 8601 with timezone
    broker_name?: string;
    notes?: string;
  };
  recipients: Recipient[];
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const eventLabels: Record<EventKind, string> = {
  scheduled: "Vistoria agendada",
  reminder: "Lembrete de vistoria",
  rescheduled: "Vistoria reagendada",
  cancelled: "Vistoria cancelada",
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function dateLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("scheduled_at inválido");
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

async function sendEmail(recipient: Recipient, payload: Payload) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM_EMAIL");
  if (!apiKey || !from || !recipient.email) return { skipped: true, channel: "email" };

  const appointment = payload.appointment;
  const subject = `${eventLabels[payload.event]} — ${appointment.property_code}`;
  const details = [
    `Imóvel: ${appointment.property_code}`,
    appointment.property_address ? `Endereço: ${appointment.property_address}` : "",
    `Data e horário: ${dateLabel(appointment.scheduled_at)}`,
    appointment.broker_name ? `Corretor responsável: ${appointment.broker_name}` : "",
    appointment.notes ? `Observações: ${appointment.notes}` : "",
  ].filter(Boolean).join("\\n");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [recipient.email],
      subject,
      text: `Olá ${recipient.name ?? ""}!\\n\\n${eventLabels[payload.event]}.\\n\\n${details}\\n\\nHouse302 ImobFlow`,
    }),
  });
  if (!response.ok) throw new Error(`Resend falhou (${response.status}): ${await response.text()}`);
  return { channel: "email", sent: true };
}

async function sendWhatsApp(recipient: Recipient, payload: Payload) {
  const token = Deno.env.get("META_WHATSAPP_TOKEN");
  const phoneNumberId = Deno.env.get("META_WHATSAPP_PHONE_NUMBER_ID");
  const templateName = Deno.env.get("META_WHATSAPP_TEMPLATE_NAME");
  const language = Deno.env.get("META_WHATSAPP_TEMPLATE_LANGUAGE") ?? "pt_BR";
  if (!token || !phoneNumberId || !templateName || !recipient.phone) {
    return { skipped: true, channel: "whatsapp" };
  }

  const appointment = payload.appointment;
  // The approved template is expected to have 4 body placeholders:
  // event label, property code, localized date/time, broker name.
  const parameters = [
    eventLabels[payload.event],
    appointment.property_code,
    dateLabel(appointment.scheduled_at),
    appointment.broker_name ?? "Equipe House302",
  ].map((text) => ({ type: "text", text }));

  const response = await fetch(`https://graph.facebook.com/v22.0/${phoneNumberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: recipient.phone.replace(/\\D/g, ""),
      type: "template",
      template: {
        name: templateName,
        language: { code: language },
        components: [{ type: "body", parameters }],
      },
    }),
  });
  if (!response.ok) throw new Error(`Meta WhatsApp falhou (${response.status}): ${await response.text()}`);
  return { channel: "whatsapp", sent: true };
}

serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Método não permitido" });

  const secret = Deno.env.get("INTERNAL_NOTIFICATIONS_SECRET");
  if (!secret || request.headers.get("Authorization") !== `Bearer ${secret}`) {
    return json(401, { error: "Não autorizado" });
  }

  let payload: Payload;
  try {
    payload = await request.json();
    if (!["scheduled", "reminder", "rescheduled", "cancelled"].includes(payload.event)) {
      return json(400, { error: "Evento inválido" });
    }
    if (!payload.appointment?.property_code || !payload.appointment?.scheduled_at || !Array.isArray(payload.recipients)) {
      return json(400, { error: "Payload de agendamento incompleto" });
    }
    dateLabel(payload.appointment.scheduled_at);
  } catch {
    return json(400, { error: "JSON inválido ou data de agendamento inválida" });
  }

  const results = [];
  for (const recipient of payload.recipients) {
    const channels = [];
    for (const send of [sendEmail, sendWhatsApp]) {
      try {
        channels.push(await send(recipient, payload));
      } catch (error) {
        channels.push({ channel: send === sendEmail ? "email" : "whatsapp", error: String(error) });
      }
    }
    results.push({ role: recipient.role ?? "recipient", channels });
  }
  return json(200, { event: payload.event, results });
});
