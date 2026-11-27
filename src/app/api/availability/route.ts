import { NextResponse, type NextRequest } from "next/server";
import { getAvailableDates, getBookableTreatment, getBookingRules, getSlotsForDate } from "@/lib/availability/service";
import { hitRateLimit } from "@/lib/bookings/service";
import { getClientIp, hashIp } from "@/lib/security";
import { availabilityQuerySchema } from "@/lib/validation/booking";
import { toLocalTime } from "@/lib/time";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * GET /api/availability?treatmentId=…&professionalId=any|uuid          → días con horarios libres
 * GET /api/availability?treatmentId=…&professionalId=…&date=YYYY-MM-DD → horarios libres de ese día
 */
export async function GET(request: NextRequest) {
  const parsed = availabilityQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return json({ error: "Parámetros inválidos" }, 400);

  try {
    const ip = await hashIp(getClientIp(request.headers));
    if (!(await hitRateLimit(`availability:${ip}`, 120, 600))) {
      return json({ error: "Demasiadas consultas. Esperá unos minutos." }, 429);
    }

    const { treatmentId, professionalId, date } = parsed.data;
    const bookable = await getBookableTreatment(treatmentId);
    if (!bookable) return json({ error: "Tratamiento no disponible" }, 404);
    const ids = bookable.professionals.map((p) => p.id);
    const professionalIds = professionalId === "any" ? ids : ids.filter((id) => id === professionalId);
    if (professionalIds.length === 0) return json({ error: "Profesional no disponible" }, 404);

    const rules = await getBookingRules();
    const durationMinutes = bookable.treatment.duration_minutes;

    if (date) {
      const { slots } = await getSlotsForDate({ professionalIds, durationMinutes, date, rules });
      return json({
        date,
        slots: slots.map((s) => ({
          start: s.start.toISOString(),
          time: toLocalTime(s.start),
          professionalIds: s.professionalIds,
        })),
      });
    }
    const dates = await getAvailableDates({ professionalIds, durationMinutes, rules });
    return json({ dates });
  } catch (error) {
    console.error("[availability]", error);
    return json({ error: "No pudimos consultar los horarios. Intentá de nuevo." }, 500);
  }
}
