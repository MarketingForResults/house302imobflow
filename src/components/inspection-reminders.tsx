import { useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { appointmentDate, isInspectionReminderDue, useInspectionAppointments } from "@/lib/inspection-agenda";

export function useInspectionReminders() {
  const { user, roles } = useAuth();
  const eligible = roles.some(role => ["master", "admin", "broker", "owner", "tenant"].includes(role));
  const query = useInspectionAppointments(eligible ? user?.id : undefined);
  const reminders = (query.data ?? []).filter(row => isInspectionReminderDue(row));
  useEffect(() => {
    for (const row of reminders) {
      const key = `inspection-reminder:${user?.id}:${row.id}:${row.scheduled_at}:${row.reminder_minutes}`;
      if (sessionStorage.getItem(key)) continue;
      sessionStorage.setItem(key, "shown");
      const title = `Lembrete de vistoria ${row.properties?.code ?? ""}`;
      const description = appointmentDate(row.scheduled_at);
      // Native browser alert when the user has already granted permission;
      // otherwise keep the in-app toast as the reliable fallback.
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        const notification = new Notification(title, {
          body: `${description} · Corretor: ${row.brokers?.full_name ?? "responsável vinculado"}`,
          tag: key,
          requireInteraction: true,
        });
        notification.onclick = () => {
          window.focus();
          notification.close();
        };
      }
      toast.info(title, { description, duration: 15_000 });
    }
  }, [reminders, user?.id]);
  return reminders;
}