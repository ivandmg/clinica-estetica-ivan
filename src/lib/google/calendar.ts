import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteConfig } from "@/lib/config/site";
import type { CalendarEventInput } from "@/lib/calendar-links";
import { getGoogleAccess, googleFetch, GoogleError } from "./oauth";

/**
 * Sincroniza las citas con el Google Calendar del manager.
 * El cliente se agrega como INVITADO: Google le envía la invitación y la cita
 * aparece en su Google Calendar (y en su celular).
 */

const API = "https://www.googleapis.com/calendar/v3/calendars";

interface SyncBooking {
  id: string;
  customer_email: string | null;
  customer_name: string;
  google_event_id: string | null;
}

function eventBody(event: CalendarEventInput, booking: SyncBooking, colorId?: string) {
  return {
    summary: event.title,
    description: event.description,
    location: event.location,
    start: { dateTime: event.start.toISOString(), timeZone: siteConfig.timeZone },
    end: { dateTime: event.end.toISOString(), timeZone: siteConfig.timeZone },
    attendees: booking.customer_email
      ? [{ email: booking.customer_email, displayName: booking.customer_name }]
      : [],
    reminders: {
      useDefault: false,
      overrides: [
        { method: "popup", minutes: 120 },
        { method: "popup", minutes: 24 * 60 },
      ],
    },
    colorId,
    extendedProperties: { private: { bookingId: booking.id } },
    guestsCanModify: false,
    guestsCanInviteOthers: false,
  };
}

async function check(res: Response, action: string) {
  if (res.ok || res.status === 204) return;
  const body = await res.text();
  throw new GoogleError(`Google Calendar (${action}): HTTP ${res.status} ${body.slice(0, 300)}`, undefined, res.status);
}

async function saveSync(bookingId: string, values: { google_event_id?: string | null; google_sync_error: string | null }) {
  await createAdminClient().from("bookings").update(values).eq("id", bookingId);
}

/** Crea o actualiza el evento. Errores se registran en la cita (no rompen la reserva). */
export async function upsertCalendarEvent(booking: SyncBooking, event: CalendarEventInput, colorId?: string) {
  try {
    const access = await getGoogleAccess();
    if (!access) return;
    const calendar = encodeURIComponent(access.calendarId);
    const body = JSON.stringify(eventBody(event, booking, colorId));
    let res: Response;
    if (booking.google_event_id) {
      res = await googleFetch(`${API}/${calendar}/events/${booking.google_event_id}?sendUpdates=all`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (res.status !== 404 && res.status !== 410) {
        await check(res, "actualizar");
        await saveSync(booking.id, { google_sync_error: null });
        return;
      }
    }
    res = await googleFetch(`${API}/${calendar}/events?sendUpdates=all`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    await check(res, "crear");
    const created = (await res.json()) as { id: string };
    await saveSync(booking.id, { google_event_id: created.id, google_sync_error: null });
  } catch (error) {
    console.error("[google-calendar]", error);
    await saveSync(booking.id, { google_sync_error: (error as Error).message.slice(0, 500) });
  }
}

/** Cancela el evento: Google avisa al cliente y lo quita de su calendario. */
export async function cancelCalendarEvent(booking: SyncBooking) {
  if (!booking.google_event_id) return;
  try {
    const access = await getGoogleAccess();
    if (!access) return;
    const res = await googleFetch(
      `${API}/${encodeURIComponent(access.calendarId)}/events/${booking.google_event_id}?sendUpdates=all`,
      { method: "DELETE" },
    );
    if (res.status !== 404 && res.status !== 410) await check(res, "cancelar");
    await saveSync(booking.id, { google_sync_error: null });
  } catch (error) {
    console.error("[google-calendar]", error);
    await saveSync(booking.id, { google_sync_error: (error as Error).message.slice(0, 500) });
  }
}

/** Colores de eventos de Google Calendar (colorId 1–11) más parecidos al color del profesional */
const GOOGLE_COLORS: Record<string, string> = {
  "1": "#7986cb", "2": "#33b679", "3": "#8e24aa", "4": "#e67c73", "5": "#f6bf26", "6": "#f4511e",
  "7": "#039be5", "8": "#616161", "9": "#3f51b5", "10": "#0b8043", "11": "#d50000",
};

export function closestGoogleColor(hex: string): string {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r, g, b] = rgb(hex);
  let best = "9";
  let bestDist = Infinity;
  for (const [id, c] of Object.entries(GOOGLE_COLORS)) {
    const [r2, g2, b2] = rgb(c);
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = id;
    }
  }
  return best;
}
