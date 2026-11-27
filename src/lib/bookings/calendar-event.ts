import { getSiteUrl } from "@/lib/config/site";
import type { CalendarEventInput } from "@/lib/calendar-links";
import type { Business } from "@/lib/validation/settings";
import type { Booking } from "@/lib/types";

/** Datos del evento de calendario de una cita (mismos en .ics, Google y correos). */
export function bookingCalendarEvent(
  booking: Pick<Booking, "id" | "code" | "treatment_name" | "starts_at" | "ends_at"> & {
    professional?: { name: string } | null;
  },
  business: Business,
  token?: string,
): CalendarEventInput {
  const site = getSiteUrl();
  const location = [business.name, business.address, business.city].filter(Boolean).join(", ");
  const manage = token ? `${site}/mi-reserva/${token}` : undefined;
  const description = [
    `${booking.treatment_name}${booking.professional ? ` con ${booking.professional.name}` : ""}.`,
    `Código de reserva: ${booking.code}.`,
    business.maps_url ? `Cómo llegar: ${business.maps_url}` : "",
    manage ? `Ver o cancelar: ${manage}` : "",
    business.whatsapp ? `WhatsApp: https://wa.me/${business.whatsapp}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return {
    uid: `${booking.id}@${new URL(site).hostname}`,
    title: `${booking.treatment_name} · ${business.name}`,
    description,
    location,
    start: new Date(booking.starts_at),
    end: new Date(booking.ends_at),
    url: manage,
    organizerName: business.name,
    organizerEmail: business.email || undefined,
  };
}
