/**
 * Links y archivos para agregar una cita al calendario del cliente:
 *   - Google Calendar (link "Agregar a Google Calendar")
 *   - Archivo .ics (iPhone, Outlook, Android con otras apps)
 */

export interface CalendarEventInput {
  uid: string;
  title: string;
  description: string;
  location: string;
  start: Date;
  end: Date;
  url?: string;
  organizerName?: string;
  organizerEmail?: string;
  /** Si es "CANCEL", el .ics cancela el evento previamente agregado */
  method?: "PUBLISH" | "REQUEST" | "CANCEL";
  sequence?: number;
}

/** 2026-11-16T13:00:00.000Z → 20261116T130000Z */
const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function googleCalendarUrl(e: Omit<CalendarEventInput, "uid">): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${icsDate(e.start)}/${icsDate(e.end)}`,
    details: e.description,
    location: e.location,
    ctz: "America/La_Paz",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

const escapeIcs = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Las líneas de un .ics no deben superar 75 octetos */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let current = "";
  let size = 0;
  for (const ch of line) {
    const len = new TextEncoder().encode(ch).length;
    if (size + len > (out.length ? 74 : 75)) {
      out.push(current);
      current = "";
      size = 0;
    }
    current += ch;
    size += len;
  }
  out.push(current);
  return out.join("\r\n ");
}

export function buildIcs(e: CalendarEventInput): string {
  const method = e.method ?? "PUBLISH";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Clinica Estetica//Reservas//ES",
    "CALSCALE:GREGORIAN",
    `METHOD:${method}`,
    "BEGIN:VEVENT",
    `UID:${e.uid}`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(e.start)}`,
    `DTEND:${icsDate(e.end)}`,
    `SUMMARY:${escapeIcs(e.title)}`,
    `DESCRIPTION:${escapeIcs(e.description)}`,
    `LOCATION:${escapeIcs(e.location)}`,
    ...(e.url ? [`URL:${e.url}`] : []),
    ...(e.organizerEmail
      ? [`ORGANIZER;CN=${escapeIcs(e.organizerName ?? "")}:mailto:${e.organizerEmail}`]
      : []),
    `SEQUENCE:${e.sequence ?? 0}`,
    `STATUS:${method === "CANCEL" ? "CANCELLED" : "CONFIRMED"}`,
    ...(method === "CANCEL"
      ? []
      : [
          "BEGIN:VALARM",
          "ACTION:DISPLAY",
          "DESCRIPTION:Recordatorio de tu cita",
          "TRIGGER:-PT2H",
          "END:VALARM",
        ]),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
