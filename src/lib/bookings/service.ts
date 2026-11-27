import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getBookableTreatment,
  getBookingRules,
  getSlotsForDate,
} from "@/lib/availability/service";
import { pickProfessional } from "@/lib/availability/engine";
import { bookingToken, generateBookingCode, hashToken } from "@/lib/security";
import { localToUtc, toLocalDate } from "@/lib/time";
import type { BookingRules } from "@/lib/validation/settings";
import type { Booking } from "@/lib/types";

export type BookingErrorCode =
  | "INVALID"
  | "TREATMENT_UNAVAILABLE"
  | "SLOT_TAKEN"
  | "DAILY_LIMIT"
  | "RATE_LIMIT"
  | "NOT_FOUND"
  | "CANNOT_CANCEL"
  | "SERVER";

export class BookingError extends Error {
  constructor(
    public code: BookingErrorCode,
    message: string,
  ) {
    super(message);
  }
}

const EXCLUSION_VIOLATION = "23P01";

export interface CreateBookingParams {
  treatmentId: string;
  professionalId: string | "any";
  start: Date;
  customer: { name: string; phone: string; email: string | null; note: string | null };
  source: "web" | "manual";
  ipHash?: string | null;
  internalNote?: string | null;
  /** El manager puede reservar sin anticipación mínima ni límite diario */
  asManager?: boolean;
}

/** Rate limit atómico en Postgres. Devuelve true si está permitido. */
export async function hitRateLimit(key: string, limit: number, windowSeconds: number) {
  const { data, error } = await createAdminClient().rpc("hit_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("[rate-limit]", error.message);
    return true; // ante un error, no bloquear reservas legítimas
  }
  return data === true;
}

/**
 * Crea una reserva CONFIRMADA si el horario sigue libre.
 * - Recalcula la disponibilidad en el servidor (nunca confía en el navegador).
 * - La base de datos garantiza que no haya choques aun con pedidos simultáneos.
 */
export async function createBooking(params: CreateBookingParams): Promise<{ booking: Booking; token: string }> {
  const db = createAdminClient();
  const bookable = await getBookableTreatment(params.treatmentId);
  if (!bookable || bookable.professionals.length === 0) {
    throw new BookingError("TREATMENT_UNAVAILABLE", "Este tratamiento no está disponible para reservar online.");
  }
  const { treatment, professionals } = bookable;
  const rules = await getBookingRules();

  const allowedIds = professionals.map((p) => p.id);
  if (params.professionalId !== "any" && !allowedIds.includes(params.professionalId)) {
    throw new BookingError("INVALID", "Ese profesional no realiza este tratamiento.");
  }
  const candidateIds = params.professionalId === "any" ? allowedIds : [params.professionalId];

  // Límite de reservas por contacto por día (anti-spam)
  if (!params.asManager) {
    const todayStart = localToUtc(toLocalDate(new Date()), "00:00").toISOString();
    const { count, error } = await db
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .gte("created_at", todayStart)
      .or(
        params.customer.email
          ? `customer_phone.eq."${params.customer.phone}",customer_email.eq."${params.customer.email}"`
          : `customer_phone.eq."${params.customer.phone}"`,
      );
    if (error) throw new BookingError("SERVER", "No pudimos verificar tu reserva. Intentá de nuevo.");
    if ((count ?? 0) >= rules.max_daily_bookings_per_contact) {
      throw new BookingError(
        "DAILY_LIMIT",
        `Alcanzaste el máximo de ${rules.max_daily_bookings_per_contact} reservas por día. Si necesitás más, escribinos por WhatsApp.`,
      );
    }
  }

  // ¿El horario sigue libre? (recalculado con datos frescos)
  const date = toLocalDate(params.start);
  const { slots, bookingCountByProfessional } = await getSlotsForDate({
    professionalIds: candidateIds,
    durationMinutes: treatment.duration_minutes,
    date,
    rules,
    ignoreMinAdvance: params.asManager,
  });
  const slot = slots.find((s) => s.start.getTime() === params.start.getTime());
  if (!slot) {
    throw new BookingError("SLOT_TAKEN", "Ese horario ya no está disponible. Por favor elegí otro.");
  }

  // Orden de intento: el profesional pedido, o el más libre si es "cualquiera"
  const order = professionals.map((p) => p.id);
  const tryOrder: string[] = [];
  if (params.professionalId === "any") {
    const remaining = [...slot.professionalIds];
    while (remaining.length) {
      const next = pickProfessional(remaining, bookingCountByProfessional, order)!;
      tryOrder.push(next);
      remaining.splice(remaining.indexOf(next), 1);
    }
  } else {
    tryOrder.push(params.professionalId);
  }

  const start = params.start;
  const end = new Date(start.getTime() + treatment.duration_minutes * 60_000);
  const blockedUntil = new Date(end.getTime() + rules.buffer_minutes * 60_000);

  for (const professionalId of tryOrder) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const id = crypto.randomUUID();
      const token = await bookingToken(id);
      const { data, error } = await db
        .from("bookings")
        .insert({
          id,
          code: generateBookingCode(),
          treatment_id: treatment.id,
          professional_id: professionalId,
          starts_at: start.toISOString(),
          ends_at: end.toISOString(),
          blocked_until: blockedUntil.toISOString(),
          status: "confirmed",
          treatment_name: treatment.name,
          duration_minutes: treatment.duration_minutes,
          price: treatment.price,
          customer_name: params.customer.name,
          customer_phone: params.customer.phone,
          customer_email: params.customer.email,
          customer_note: params.customer.note,
          token_hash: await hashToken(token),
          source: params.source,
          ip_hash: params.ipHash ?? null,
          internal_note: params.internalNote ?? null,
        })
        .select("*")
        .single();

      if (!error) return { booking: data as Booking, token };
      if (error.code === EXCLUSION_VIOLATION) break; // otro ganó el horario → probar siguiente profesional
      if (error.code === "23505" && error.message.includes("code")) continue; // código repetido → reintentar
      console.error("[reservas] error al crear", error);
      throw new BookingError("SERVER", "No pudimos guardar tu reserva. Intentá de nuevo en unos segundos.");
    }
  }
  throw new BookingError(
    "SLOT_TAKEN",
    "Alguien acaba de reservar ese horario. Por favor elegí otro.",
  );
}

export interface BookingDetails extends Booking {
  professional: { id: string; name: string; title: string; photo_url: string | null } | null;
  treatment: { slug: string } | null;
}

const DETAILS_SELECT =
  "*, professional:professionals ( id, name, title, photo_url ), treatment:treatments ( slug )";

export async function getBookingById(id: string): Promise<BookingDetails | null> {
  const { data, error } = await createAdminClient()
    .from("bookings")
    .select(DETAILS_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as BookingDetails | null;
}

export async function getBookingByToken(token: string): Promise<BookingDetails | null> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const { data, error } = await createAdminClient()
    .from("bookings")
    .select(DETAILS_SELECT)
    .eq("token_hash", await hashToken(token))
    .maybeSingle();
  if (error) throw error;
  return data as BookingDetails | null;
}

/** ¿El cliente todavía puede cancelar por su cuenta? */
export function customerCancellationDeadline(booking: Pick<Booking, "starts_at">, rules: BookingRules) {
  return new Date(new Date(booking.starts_at).getTime() - rules.cancellation_hours * 3_600_000);
}

export function canCustomerCancel(
  booking: Pick<Booking, "starts_at" | "status">,
  rules: BookingRules,
  now = new Date(),
) {
  return booking.status === "confirmed" && now < customerCancellationDeadline(booking, rules);
}

export async function cancelBooking(
  id: string,
  by: "customer" | "manager",
  reason?: string | null,
): Promise<Booking> {
  const { data, error } = await createAdminClient()
    .from("bookings")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancelled_by: by,
      cancellation_reason: reason ?? null,
    })
    .eq("id", id)
    .eq("status", "confirmed")
    .select("*")
    .maybeSingle();
  if (error) throw new BookingError("SERVER", "No se pudo cancelar la reserva.");
  if (!data) throw new BookingError("CANNOT_CANCEL", "La reserva ya no está activa.");
  return data as Booking;
}

export async function cancelBookingByToken(token: string): Promise<Booking> {
  const booking = await getBookingByToken(token);
  if (!booking) throw new BookingError("NOT_FOUND", "No encontramos tu reserva.");
  const rules = await getBookingRules();
  if (!canCustomerCancel(booking, rules)) {
    throw new BookingError(
      "CANNOT_CANCEL",
      `Las cancelaciones online se permiten hasta ${rules.cancellation_hours} horas antes. Para cambios, escribinos por WhatsApp.`,
    );
  }
  return cancelBooking(booking.id, "customer");
}

/**
 * Reprograma una cita (panel). Verifica disponibilidad salvo `force`; aun
 * forzando, la base de datos impide superponer citas del mismo profesional.
 */
export async function rescheduleBooking(params: {
  bookingId: string;
  start: Date;
  professionalId: string;
  force?: boolean;
}): Promise<{ booking: Booking; previousStart: string }> {
  const db = createAdminClient();
  const current = await getBookingById(params.bookingId);
  if (!current) throw new BookingError("NOT_FOUND", "La reserva no existe.");
  if (current.status === "cancelled") throw new BookingError("INVALID", "No se puede reprogramar una reserva cancelada.");
  const rules = await getBookingRules();

  if (!params.force) {
    const { slots } = await getSlotsForDate({
      professionalIds: [params.professionalId],
      durationMinutes: current.duration_minutes,
      date: toLocalDate(params.start),
      rules,
      excludeBookingId: current.id,
      ignoreMinAdvance: true,
    });
    if (!slots.some((s) => s.start.getTime() === params.start.getTime())) {
      throw new BookingError("SLOT_TAKEN", "Ese horario no está disponible para ese profesional.");
    }
  }

  const end = new Date(params.start.getTime() + current.duration_minutes * 60_000);
  const { data, error } = await db
    .from("bookings")
    .update({
      starts_at: params.start.toISOString(),
      ends_at: end.toISOString(),
      blocked_until: new Date(end.getTime() + rules.buffer_minutes * 60_000).toISOString(),
      professional_id: params.professionalId,
      status: "confirmed",
      reminder_sent_at: null,
    })
    .eq("id", current.id)
    .select("*")
    .single();
  if (error) {
    if (error.code === EXCLUSION_VIOLATION) {
      throw new BookingError("SLOT_TAKEN", "Ese horario se superpone con otra cita del mismo profesional.");
    }
    throw new BookingError("SERVER", "No se pudo reprogramar.");
  }
  return { booking: data as Booking, previousStart: current.starts_at };
}

export async function setBookingStatus(id: string, status: "confirmed" | "completed" | "no_show") {
  const { data, error } = await createAdminClient()
    .from("bookings")
    .update({ status, ...(status === "confirmed" ? { cancelled_at: null, cancelled_by: null, cancellation_reason: null } : {}) })
    .eq("id", id)
    .select("*")
    .single();
  if (error) {
    if (error.code === EXCLUSION_VIOLATION) {
      throw new BookingError("SLOT_TAKEN", "No se puede reactivar: el horario ya fue ocupado por otra cita.");
    }
    throw new BookingError("SERVER", "No se pudo actualizar el estado.");
  }
  return data as Booking;
}
