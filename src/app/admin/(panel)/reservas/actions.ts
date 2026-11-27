"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { adminAction } from "@/lib/admin/action";
import {
  BookingError,
  cancelBooking,
  createBooking,
  getBookingById,
  rescheduleBooking,
  setBookingStatus,
} from "@/lib/bookings/service";
import { getBookableTreatment, getBookingRules, getSlotsForDate } from "@/lib/availability/service";
import { onBookingCancelled, onBookingCreated, onBookingRescheduled, resyncBookingCalendar, sendBookingEmail } from "@/lib/notifications";
import { createAdminClient } from "@/lib/supabase/admin";
import { toLocalTime } from "@/lib/time";
import { customerSchema, phoneSchema } from "@/lib/validation/booking";

const id = z.uuid();
const done = () => revalidatePath("/admin", "layout");

const unwrap = (e: unknown) => {
  throw new Error(e instanceof BookingError ? e.message : (e as Error).message);
};

export async function setStatusAction(bookingId: string, status: "confirmed" | "completed" | "no_show") {
  return adminAction(async () => {
    await setBookingStatus(id.parse(bookingId), z.enum(["confirmed", "completed", "no_show"]).parse(status)).catch(unwrap);
    done();
  }, "Estado actualizado");
}

export async function cancelAction(bookingId: string, reason: string, notifyCustomer: boolean) {
  return adminAction(async () => {
    const booking = await cancelBooking(id.parse(bookingId), "manager", z.string().max(500).parse(reason) || null).catch(unwrap);
    after(() => onBookingCancelled(booking!.id, "manager", { reason, notifyCustomer }));
    done();
  }, "Reserva cancelada");
}

export async function rescheduleAction(input: {
  bookingId: string;
  start: string;
  professionalId: string;
  force: boolean;
  notifyCustomer: boolean;
}) {
  return adminAction(async () => {
    const data = z
      .object({ bookingId: z.uuid(), start: z.iso.datetime({ offset: true }), professionalId: z.uuid(), force: z.boolean(), notifyCustomer: z.boolean() })
      .parse(input);
    const result = await rescheduleBooking({
      bookingId: data.bookingId,
      start: new Date(data.start),
      professionalId: data.professionalId,
      force: data.force,
    }).catch(unwrap);
    after(() => onBookingRescheduled(result!.booking.id, result!.previousStart, data.notifyCustomer));
    done();
  }, "Reserva reprogramada");
}

export async function saveInternalNoteAction(bookingId: string, note: string) {
  return adminAction(async () => {
    const { error } = await createAdminClient()
      .from("bookings")
      .update({ internal_note: z.string().max(2000).parse(note) || null })
      .eq("id", id.parse(bookingId));
    if (error) throw error;
    done();
  }, "Nota guardada");
}

export async function resendConfirmationAction(bookingId: string) {
  return adminAction(async () => {
    const booking = await getBookingById(id.parse(bookingId));
    if (!booking?.customer_email) throw new Error("La reserva no tiene correo del cliente.");
    const ok = await sendBookingEmail("booking_confirmed_customer", booking.id);
    if (!ok) throw new Error("No se pudo enviar. Revisá Correos para ver el detalle.");
  }, "Correo reenviado");
}

export async function resyncCalendarAction(bookingId: string) {
  return adminAction(async () => {
    await resyncBookingCalendar(id.parse(bookingId));
    const booking = await getBookingById(bookingId);
    if (booking?.google_sync_error) throw new Error(`Google Calendar: ${booking.google_sync_error}`);
    done();
  }, "Sincronizado con Google Calendar");
}

/** Horarios libres para el panel (sin anticipación mínima). */
export async function adminSlotsAction(input: {
  treatmentId: string;
  professionalId: string;
  date: string;
  excludeBookingId?: string;
  durationMinutes?: number;
}) {
  return adminAction(async () => {
    const data = z
      .object({
        treatmentId: z.uuid(),
        professionalId: z.union([z.uuid(), z.literal("any")]),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        excludeBookingId: z.uuid().optional(),
        durationMinutes: z.number().int().positive().optional(),
      })
      .parse(input);
    const bookable = await getBookableTreatment(data.treatmentId);
    const professionals = bookable?.professionals ?? [];
    const ids =
      data.professionalId === "any" ? professionals.map((p) => p.id) : [data.professionalId];
    const rules = await getBookingRules();
    const { slots } = await getSlotsForDate({
      professionalIds: ids,
      durationMinutes: data.durationMinutes ?? bookable?.treatment.duration_minutes ?? 30,
      date: data.date,
      rules,
      excludeBookingId: data.excludeBookingId,
      ignoreMinAdvance: true,
    });
    return slots.map((s) => ({ start: s.start.toISOString(), time: toLocalTime(s.start), professionalIds: s.professionalIds }));
  });
}

const manualSchema = customerSchema.extend({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(160)
    .refine((v) => v === "" || z.email().safeParse(v).success, "Correo inválido")
    .transform((v) => v || null),
  phone: phoneSchema,
  treatmentId: z.uuid(),
  professionalId: z.union([z.uuid(), z.literal("any")]),
  start: z.iso.datetime({ offset: true }),
  internalNote: z.string().max(2000).optional(),
  notifyCustomer: z.boolean(),
});

export async function createManualBookingAction(input: z.input<typeof manualSchema>) {
  return adminAction(async () => {
    const parsed = manualSchema.safeParse(input);
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Datos inválidos");
    const d = parsed.data;
    const { booking } = await createBooking({
      treatmentId: d.treatmentId,
      professionalId: d.professionalId,
      start: new Date(d.start),
      customer: { name: d.name, phone: d.phone, email: d.email, note: d.note },
      source: "manual",
      internalNote: d.internalNote || null,
      asManager: true,
    }).catch(unwrap)!;
    after(async () => {
      if (d.notifyCustomer) await onBookingCreated(booking.id);
      else {
        // Igual se agenda en Google Calendar y se avisa al manager
        await Promise.allSettled([sendBookingEmail("booking_confirmed_manager", booking.id), resyncBookingCalendar(booking.id)]);
      }
    });
    done();
    return { id: booking.id };
  }, "Reserva creada");
}
