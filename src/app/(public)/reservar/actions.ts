"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { BookingError, cancelBookingByToken, createBooking, hitRateLimit } from "@/lib/bookings/service";
import { onBookingCancelled, onBookingCreated } from "@/lib/bookings/notifications";
import { getClientIp, hashIp } from "@/lib/security";
import { bookingRequestSchema, type BookingRequestInput } from "@/lib/validation/booking";

export type CreateBookingResult =
  | {
      ok: true;
      token: string;
      code: string;
      professionalId: string;
      start: string;
      end: string;
    }
  | { ok: false; error: string; code?: string; fieldErrors?: Record<string, string[]> };

export async function createBookingAction(input: BookingRequestInput): Promise<CreateBookingResult> {
  const parsed = bookingRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Revisá los datos del formulario.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]>,
    };
  }
  const data = parsed.data;

  const ip = await hashIp(getClientIp(await headers()));
  // Anti-spam: máximo 10 intentos de reserva por hora por IP
  if (!(await hitRateLimit(`booking:${ip}`, 10, 3600))) {
    return { ok: false, code: "RATE_LIMIT", error: "Demasiados intentos. Probá de nuevo más tarde." };
  }

  try {
    const { booking, token } = await createBooking({
      treatmentId: data.treatmentId,
      professionalId: data.professionalId,
      start: new Date(data.start),
      customer: { name: data.name, phone: data.phone, email: data.email, note: data.note },
      source: "web",
      ipHash: ip,
    });
    after(() => onBookingCreated(booking.id));
    return {
      ok: true,
      token,
      code: booking.code,
      professionalId: booking.professional_id,
      start: booking.starts_at,
      end: booking.ends_at,
    };
  } catch (error) {
    if (error instanceof BookingError) return { ok: false, code: error.code, error: error.message };
    console.error("[reservas]", error);
    return { ok: false, error: "Ocurrió un error inesperado. Intentá de nuevo o escribinos por WhatsApp." };
  }
}

export async function cancelBookingAction(token: string): Promise<{ ok: boolean; error?: string }> {
  const ip = await hashIp(getClientIp(await headers()));
  if (!(await hitRateLimit(`cancel:${ip}`, 20, 3600))) {
    return { ok: false, error: "Demasiados intentos. Probá más tarde." };
  }
  try {
    const booking = await cancelBookingByToken(token);
    after(() => onBookingCancelled(booking.id, "customer"));
    return { ok: true };
  } catch (error) {
    if (error instanceof BookingError) return { ok: false, error: error.message };
    console.error("[reservas] cancelar", error);
    return { ok: false, error: "No pudimos cancelar la reserva. Escribinos por WhatsApp." };
  }
}
