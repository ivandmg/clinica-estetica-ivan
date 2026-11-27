import { getBookingByToken } from "@/lib/bookings/service";
import { bookingCalendarEvent } from "@/lib/bookings/calendar-event";
import { buildIcs } from "@/lib/calendar-links";
import { getSettings } from "@/lib/data/public";

export const dynamic = "force-dynamic";

/** Descarga el archivo .ics de una reserva (para iPhone, Outlook, etc.). */
export async function GET(_request: Request, { params }: RouteContext<"/api/reservas/[token]/ics">) {
  const { token } = await params;
  const booking = await getBookingByToken(token);
  if (!booking) return new Response("Reserva no encontrada", { status: 404 });
  const { business } = await getSettings();
  const event = bookingCalendarEvent(booking, business, token);
  const ics = buildIcs({ ...event, method: booking.status === "cancelled" ? "CANCEL" : "PUBLISH" });
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="cita-${booking.code}.ics"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
