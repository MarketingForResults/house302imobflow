import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const appointmentLabels: Record<string, string> = { requested: "Solicitada", scheduled: "Agendada", completed: "Concluída", cancelled: "Cancelada" };
export const purposeLabels: Record<string, string> = { periodic: "Periódica / aluguel em vigência", entry: "Entrada / novo aluguel", exit: "Saída / encerramento", sale: "Compra e venda" };
export function canManageInspectionAgenda(roles: readonly string[]) {
  return roles.some(role => ["master", "admin", "broker"].includes(role));
}
export function isInspectionReminderDue(appointment: { status: string; scheduled_at: string; reminder_minutes: number }, now = Date.now()) {
  const start = new Date(appointment.scheduled_at).getTime();
  return appointment.status === "scheduled" && appointment.reminder_minutes > 0 && now >= start - appointment.reminder_minutes * 60_000 && now < start + 60 * 60_000;
}
export function useInspectionAppointments(userId?: string) {
  return useQuery({
    queryKey: ["inspection-appointments", userId], enabled: Boolean(userId), refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("inspection_appointments")
        .select("*, properties(code,title,address), brokers(full_name)")
        .order("scheduled_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });
}
export function appointmentDate(value: string) {
  return new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}