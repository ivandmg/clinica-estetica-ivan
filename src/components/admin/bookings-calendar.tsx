"use client";

import "react-big-calendar/lib/css/react-big-calendar.css";
import { useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Calendar, dateFnsLocalizer, type View } from "react-big-calendar";
import { format, getDay, parse, startOfWeek } from "date-fns";
import { es } from "date-fns/locale";
import { TZDate } from "@date-fns/tz";
import { TZ } from "@/lib/time";
import type { AdminBooking } from "@/lib/admin/queries";
import type { Professional } from "@/lib/types";

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: (d: Date) => startOfWeek(d, { weekStartsOn: 1 }),
  getDay,
  locales: { es },
});

const MESSAGES = {
  today: "Hoy",
  previous: "‹",
  next: "›",
  month: "Mes",
  week: "Semana",
  day: "Día",
  agenda: "Agenda",
  date: "Fecha",
  time: "Hora",
  event: "Cita",
  noEventsInRange: "No hay citas en este período.",
  showMore: (n: number) => `+${n} más`,
};

const VIEW_PARAM: Record<string, View> = { dia: "day", semana: "week", mes: "month" };
const PARAM_VIEW: Record<string, string> = { day: "dia", week: "semana", month: "mes" };

/** Convierte un instante a una fecha "de pared" en hora de Bolivia (para dibujar el calendario). */
function wall(iso: string): Date {
  const z = new TZDate(new Date(iso).getTime(), TZ);
  return new Date(z.getFullYear(), z.getMonth(), z.getDate(), z.getHours(), z.getMinutes());
}

interface CalEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  resourceId: string;
  color: string;
  status: AdminBooking["status"];
}

export function BookingsCalendar({
  bookings,
  professionals,
  date,
  mode,
}: {
  bookings: AdminBooking[];
  professionals: Professional[];
  date: string;
  mode: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const view = VIEW_PARAM[mode] ?? "week";
  const [y, m, d] = date.split("-").map(Number);
  const current = new Date(y, m - 1, d);

  const events = useMemo<CalEvent[]>(
    () =>
      bookings.map((b) => ({
        id: b.id,
        title: `${b.customer_name} · ${b.treatment_name}`,
        start: wall(b.starts_at),
        end: wall(b.ends_at),
        resourceId: b.professional_id,
        color: b.professional?.color ?? "#3479C2",
        status: b.status,
      })),
    [bookings],
  );

  const resources = professionals.filter((p) => p.is_active).map((p) => ({ id: p.id, title: p.name }));

  function update(next: Record<string, string>) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) sp.set(k, v);
    sp.delete("id");
    router.push(`${pathname}?${sp.toString()}`, { scroll: false });
  }

  return (
    <div className="admin-calendar h-[72vh] min-h-[560px] rounded-2xl border bg-white p-2 sm:p-3">
      <Calendar<CalEvent, { id: string; title: string }>
        localizer={localizer}
        culture="es"
        messages={MESSAGES}
        events={events}
        view={view}
        views={["day", "week", "month"]}
        date={current}
        onView={(v) => update({ modo: PARAM_VIEW[v] ?? "semana" })}
        onNavigate={(d) => update({ fecha: format(d, "yyyy-MM-dd") })}
        onSelectEvent={(e) => {
          const sp = new URLSearchParams(params.toString());
          sp.set("id", e.id);
          router.push(`${pathname}?${sp.toString()}`, { scroll: false });
        }}
        onDrillDown={(d) => update({ fecha: format(d, "yyyy-MM-dd"), modo: "dia" })}
        resources={view === "day" ? resources : undefined}
        resourceIdAccessor="id"
        resourceTitleAccessor="title"
        min={new Date(1970, 0, 1, 7, 0)}
        max={new Date(1970, 0, 1, 21, 0)}
        step={15}
        timeslots={4}
        popup
        formats={{
          timeGutterFormat: (d: Date) => format(d, "HH:mm"),
          eventTimeRangeFormat: ({ start }: { start: Date }) => format(start, "HH:mm"),
          dayHeaderFormat: (d: Date) => format(d, "EEEE d 'de' MMMM", { locale: es }),
          dayRangeHeaderFormat: ({ start, end }: { start: Date; end: Date }) =>
            `${format(start, "d MMM", { locale: es })} – ${format(end, "d MMM yyyy", { locale: es })}`,
          monthHeaderFormat: (d: Date) => format(d, "MMMM yyyy", { locale: es }),
          weekdayFormat: (d: Date) => format(d, "EEE", { locale: es }),
          dayFormat: (d: Date) => format(d, "EEE d", { locale: es }),
        }}
        eventPropGetter={(e) => ({
          style: {
            backgroundColor: e.status === "cancelled" ? "#f1f5f9" : e.color,
            color: e.status === "cancelled" ? "#64748b" : "#fff",
            border: `1px solid ${e.color}`,
            textDecoration: e.status === "cancelled" ? "line-through" : undefined,
            opacity: e.status === "no_show" ? 0.6 : 1,
            borderRadius: 8,
            fontSize: 12,
          },
        })}
      />
    </div>
  );
}
