import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, CalendarDays, Pencil, Download, ClipboardCheck } from "lucide-react";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { appointmentDate, appointmentLabels, purposeLabels, canManageInspectionAgenda, useInspectionAppointments } from "@/lib/inspection-agenda";
import { useInspectionReminders } from "@/components/inspection-reminders";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { translatedErrorMessage } from "@/lib/error-messages";

type PropertyOption = { id: string; code: string; title: string | null; address: string | null; broker_id: string | null };
type ContractOption = { id: string; code: string | null; property_id: string; broker_id: string | null; kind: string; status: string };
type Options = { properties: PropertyOption[]; contracts: ContractOption[]; brokers: { id: string; full_name: string }[] };
type Draft = { id?: string; property_id: string; contract: string; broker_id: string; purpose: string; status: "requested" | "scheduled" | "completed" | "cancelled"; date: Date | undefined; time: string; reminder: string; notes: string };
const emptyDraft = (): Draft => ({ property_id: "", contract: "none", broker_id: "", purpose: "periodic", status: "scheduled", date: undefined, time: "09:00", reminder: "60", notes: "" });

export function InspectionAgenda({ onStartInspection }: { onStartInspection?: (appointment: any) => void }) {
  const { user, roles } = useAuth();
  const manager = canManageInspectionAgenda(roles);
  const admin = roles.includes("admin") || roles.includes("master");
  const eligible = manager || roles.includes("owner") || roles.includes("tenant");
  const qc = useQueryClient();
  const appointments = useInspectionAppointments(eligible ? user?.id : undefined);
  const reminders = useInspectionReminders();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [filter, setFilter] = useState("open");
  const options = useQuery({ queryKey: ["inspection-appointment-options", user?.id], enabled: eligible && Boolean(user), queryFn: async () => {
    const { data, error } = await supabase.rpc("inspection_appointment_options");
    if (error) throw error;
    return data as unknown as Options;
  }});
  if (!eligible) return null;
  const property = options.data?.properties.find(p => p.id === draft.property_id);
  const contracts = options.data?.contracts.filter(c => c.property_id === draft.property_id) ?? [];
  const contract = contracts.find(c => `${c.kind}:${c.id}` === draft.contract);
  const brokerId = admin ? draft.broker_id : contract?.broker_id ?? property?.broker_id ?? "";
  const rows = (appointments.data ?? []).filter(row => filter === "all" || (filter === "open" ? ["requested", "scheduled"].includes(row.status) : row.status === filter));

  async function save() {
    if (!user || !draft.date || !draft.property_id || !brokerId) return toast.error("Selecione imóvel, corretor, data e horário.");
    const date = new Date(draft.date);
    const [hours, minutes] = draft.time.split(":").map(Number);
    if (hours === undefined || minutes === undefined || !Number.isFinite(hours) || !Number.isFinite(minutes)) return toast.error("Informe um horário válido.");
    date.setHours(hours, minutes, 0, 0);
    if (!draft.id && date.getTime() <= Date.now()) return toast.error("Escolha uma data futura.");
    setBusy(true);
    const values = { assigned_broker_id: brokerId, purpose: draft.purpose, status: manager ? draft.status : "requested" as const, scheduled_at: date.toISOString(), reminder_minutes: Number(draft.reminder), notes: draft.notes };
    const response = draft.id
      ? await supabase.from("inspection_appointments").update(values).eq("id", draft.id).select("id").single()
      : await supabase.from("inspection_appointments").insert({ ...values, property_id: draft.property_id, rental_contract_id: contract?.kind === "rental" ? contract.id : null, sale_contract_id: contract?.kind === "sale" ? contract.id : null }).select("id").single();
    setBusy(false);
    if (response.error) return toast.error(translatedErrorMessage(response.error, "Não foi possível salvar a vistoria."));
    await qc.invalidateQueries({ queryKey: ["inspection-appointments"] });
    toast.success(manager ? "Agendamento salvo" : "Solicitação enviada ao corretor vinculado");
    setOpen(false);
  }
  function downloadCalendar(row: NonNullable<typeof appointments.data>[number]) {
    const utc = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    const escape = (value: string) => value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[,;]/g, "\\$&");
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//House 302//Vistorias//PT-BR", "BEGIN:VEVENT", `UID:${row.id}@house302`, `DTSTAMP:${utc(new Date())}`, `DTSTART:${utc(new Date(row.scheduled_at))}`, `DTEND:${utc(new Date(new Date(row.scheduled_at).getTime()+3600000))}`, `SUMMARY:${escape(`Vistoria ${row.properties?.code ?? ""}`)}`, `LOCATION:${escape(row.properties?.address ?? "")}`, `DESCRIPTION:${escape(row.notes)}`, ...(row.reminder_minutes > 0 ? ["BEGIN:VALARM", `TRIGGER:-PT${row.reminder_minutes}M`, "ACTION:DISPLAY", "DESCRIPTION:Vistoria House 302", "END:VALARM"] : []), "END:VEVENT", "END:VCALENDAR"];
    const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
    const link = document.createElement("a"); link.href = url; link.download = `vistoria-${row.properties?.code ?? row.id}.ics`; link.click(); URL.revokeObjectURL(url);
  }
  return <section className="mb-8 space-y-4" aria-label="Agenda de vistorias">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">Agendamentos e solicitações</h2>
      <Button disabled={options.isPending || Boolean(options.error)} onClick={() => { setDraft({ ...emptyDraft(), status: manager ? "scheduled" : "requested" }); setOpen(true); }}><CalendarPlus className="mr-2 h-4 w-4" />{manager ? "Agendar vistoria" : "Solicitar vistoria"}</Button>
    </div>
    {reminders.map(row => <div key={row.id} role="alert" className="rounded-md border border-primary bg-accent p-3 text-sm"><strong>Lembrete de vistoria — {row.properties?.code}</strong><div>{appointmentDate(row.scheduled_at)} · {row.brokers?.full_name}</div></div>)}
    <Select value={filter} onValueChange={setFilter}><SelectTrigger className="w-full sm:w-60" aria-label="Filtrar agendamentos"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="open">Agendadas e solicitadas</SelectItem><SelectItem value="all">Todas as vistorias</SelectItem><SelectItem value="completed">Concluídas</SelectItem><SelectItem value="cancelled">Canceladas</SelectItem></SelectContent></Select>
    {(appointments.error || options.error) && <p role="alert" className="text-sm text-destructive">Não foi possível carregar a agenda. <Button variant="link" onClick={() => { void appointments.refetch(); void options.refetch(); }}>Tentar novamente</Button></p>}
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-left text-sm"><thead className="bg-muted text-muted-foreground"><tr>{["Imóvel / contrato", "Tipo", "Data e hora", "Corretor", "Situação", "Ações"].map(label => <th key={label} className="p-3 font-medium">{label}</th>)}</tr></thead><tbody>
      {rows.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">{appointments.isPending ? "Carregando agenda…" : "Nenhuma vistoria neste período."}</td></tr>}
      {rows.map(row => <tr key={row.id} className="border-t"><td className="p-3"><strong>{row.properties?.code ?? "Imóvel vinculado"}</strong><div className="text-xs text-muted-foreground">{row.properties?.title}</div><div className="text-xs">{options.data?.contracts.find(c => c.id === (row.rental_contract_id ?? row.sale_contract_id))?.code ?? (row.rental_contract_id ? "Contrato de aluguel" : row.sale_contract_id ? "Contrato de venda" : "Sem contrato")}</div>{row.notes && <p className="mt-1 max-w-64 whitespace-pre-wrap break-words text-xs">{row.notes}</p>}</td><td className="p-3">{purposeLabels[row.purpose]}</td><td className="whitespace-nowrap p-3">{appointmentDate(row.scheduled_at)}<div className="text-xs text-muted-foreground">{row.reminder_minutes ? `${row.reminder_minutes} min antes` : "Sem lembrete"}</div></td><td className="p-3">{row.brokers?.full_name ?? "Corretor vinculado"}</td><td className="p-3"><Badge variant={row.status === "requested" ? "secondary" : "outline"}>{appointmentLabels[row.status]}</Badge></td><td className="p-3"><div className="flex gap-1">{manager && row.status === "scheduled" && onStartInspection && <Button variant="outline" size="sm" title="Iniciar vistoria técnica" onClick={() => onStartInspection(row)}><ClipboardCheck className="mr-1.5 h-4 w-4" />Iniciar vistoria</Button>}{manager && <Button variant="ghost" size="icon" title="Editar agendamento" aria-label="Editar agendamento" onClick={() => { const date = new Date(row.scheduled_at); setDraft({ id: row.id, property_id: row.property_id, contract: row.rental_contract_id ? `rental:${row.rental_contract_id}` : row.sale_contract_id ? `sale:${row.sale_contract_id}` : "none", broker_id: row.assigned_broker_id, date, time: `${String(date.getHours()).padStart(2,"0")}:${String(date.getMinutes()).padStart(2,"0")}`, purpose: row.purpose, status: row.status as Draft["status"], reminder: String(row.reminder_minutes), notes: row.notes }); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>}{row.status === "scheduled" && <Button variant="ghost" size="icon" title="Baixar calendário com lembrete" aria-label="Baixar calendário com lembrete" onClick={() => downloadCalendar(row)}><Download className="h-4 w-4" /></Button>}</div></td></tr>)}
      </tbody></table>
    </div>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{draft.id ? "Atualizar vistoria" : manager ? "Agendar vistoria" : "Solicitar vistoria"}</DialogTitle></DialogHeader>
      <form className="grid gap-4" onSubmit={e => { e.preventDefault(); void save(); }}>
        <div className="space-y-2"><Label>Imóvel</Label><Select value={draft.property_id} disabled={Boolean(draft.id)} onValueChange={value => { const p = options.data?.properties.find(p => p.id === value); setDraft({ ...draft, property_id: value, contract: "none", broker_id: p?.broker_id ?? "" }); }}><SelectTrigger aria-label="Imóvel da vistoria"><SelectValue placeholder="Selecione o imóvel" /></SelectTrigger><SelectContent>{options.data?.properties.map(p => <SelectItem key={p.id} value={p.id}>{p.code} · {p.title || p.address}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><Label>Contrato</Label><Select value={draft.contract} disabled={Boolean(draft.id) || !property} onValueChange={value => { const c = contracts.find(c => `${c.kind}:${c.id}` === value); setDraft({ ...draft, contract: value, broker_id: c?.broker_id ?? property?.broker_id ?? "", purpose: c?.kind === "sale" ? "sale" : draft.purpose }); }}><SelectTrigger aria-label="Contrato da vistoria"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Sem contrato / novo contrato</SelectItem>{contracts.map(c => <SelectItem key={c.id} value={`${c.kind}:${c.id}`}>{c.kind === "rental" ? "Aluguel" : "Venda"} · {c.code} · {c.status}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><Label>Corretor responsável</Label>{admin ? <Select value={brokerId} onValueChange={value => setDraft({ ...draft, broker_id: value })}><SelectTrigger aria-label="Corretor responsável"><SelectValue placeholder="Selecione o corretor" /></SelectTrigger><SelectContent>{options.data?.brokers.map(b => <SelectItem key={b.id} value={b.id}>{b.full_name}</SelectItem>)}</SelectContent></Select> : <p className="text-sm">{options.data?.brokers.find(b => b.id === brokerId)?.full_name ?? "Selecione um imóvel ou contrato com corretor vinculado"}</p>}</div>
        <div className="space-y-2"><Label>Tipo de vistoria</Label><Select value={draft.purpose} onValueChange={value => setDraft({ ...draft, purpose: value })}><SelectTrigger aria-label="Tipo de vistoria"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(purposeLabels).map(([key,label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select></div>
        <div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>{manager ? "Data" : "Data desejada"}</Label><Popover><PopoverTrigger asChild><Button variant="outline" className="w-full justify-start" aria-label="Selecionar data da vistoria"><CalendarDays className="mr-2 h-4 w-4" />{draft.date?.toLocaleDateString("pt-BR") ?? "Selecionar data"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar className="pointer-events-auto" mode="single" locale={ptBR} selected={draft.date} onSelect={date => setDraft({ ...draft, date })} disabled={day => day < new Date(new Date().setHours(0,0,0,0))} /></PopoverContent></Popover></div><div className="space-y-2"><Label htmlFor="inspection-time">Horário</Label><Input id="inspection-time" type="time" required value={draft.time} onChange={e => setDraft({ ...draft, time: e.target.value })} /></div></div>
        <div className="space-y-2"><Label>Lembrete</Label><Select value={draft.reminder} onValueChange={value => setDraft({ ...draft, reminder: value })}><SelectTrigger aria-label="Lembrete da vistoria"><SelectValue /></SelectTrigger><SelectContent>{[["0","Sem lembrete"],["15","15 minutos antes"],["30","30 minutos antes"],["60","1 hora antes"],["120","2 horas antes"],["1440","1 dia antes"]].map(([value,label]) => value && <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
        {manager && draft.id && <div className="space-y-2"><Label>Situação</Label><Select value={draft.status} onValueChange={value => setDraft({ ...draft, status: value as Draft["status"] })}><SelectTrigger aria-label="Situação da vistoria"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(appointmentLabels).map(([key,label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select></div>}
        <div className="space-y-2"><Label htmlFor="inspection-notes">Observações</Label><Textarea id="inspection-notes" maxLength={4000} value={draft.notes} onChange={e => setDraft({ ...draft, notes: e.target.value })} /></div>
        <Button type="submit" disabled={busy || !brokerId}>{busy ? "Salvando…" : manager ? "Salvar agendamento" : "Enviar solicitação"}</Button>
      </form>
    </DialogContent></Dialog>
  </section>;
}