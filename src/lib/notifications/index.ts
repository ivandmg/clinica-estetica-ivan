import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteUrl, siteConfig } from "@/lib/config/site";
import { getSettings } from "@/lib/data/public";
import { getBookingById, type BookingDetails } from "@/lib/bookings/service";
import { bookingCalendarEvent } from "@/lib/bookings/calendar-event";
import { buildIcs, googleCalendarUrl } from "@/lib/calendar-links";
import { getEmailProvider, type EmailAttachment } from "@/lib/email/provider";
import {
  customerCancelledEmail,
  customerConfirmedEmail,
  customerReminderEmail,
  customerRescheduledEmail,
  managerCancelledEmail,
  managerNewBookingEmail,
  type EmailBooking,
  type RenderedEmail,
} from "@/lib/email/templates";
import { cancelCalendarEvent, closestGoogleColor, upsertCalendarEvent } from "@/lib/google/calendar";
import { bookingToken } from "@/lib/security";
import { addDays, localToUtc, toLocalDate } from "@/lib/time";

export type EmailType =
  | "booking_confirmed_customer"
  | "booking_confirmed_manager"
  | "booking_cancelled_customer"
  | "booking_cancelled_manager"
  | "booking_rescheduled_customer"
  | "booking_reminder_customer";

export interface EmailPayload {
  by?: "customer" | "manager";
  reason?: string | null;
  previousStart?: string;
}

const managerEmail = () => process.env.MANAGER_EMAIL || siteConfig.managerEmail;

function toEmailBooking(b: BookingDetails): EmailBooking {
  return {
    id: b.id,
    code: b.code,
    treatmentName: b.treatment_name,
    professionalName: b.professional?.name ?? "—",
    startsAt: b.starts_at,
    durationMinutes: b.duration_minutes,
    price: b.price === null ? null : Number(b.price),
    customerName: b.customer_name,
    customerPhone: b.customer_phone,
    customerEmail: b.customer_email ?? "—",
    customerNote: b.customer_note,
    source: b.source,
  };
}

/** Arma el correo de un tipo dado con los datos ACTUALES de la reserva. */
async function renderBookingEmail(
  type: EmailType,
  booking: BookingDetails,
  payload: EmailPayload,
): Promise<{ to: string; email: RenderedEmail; attachments?: EmailAttachment[] }> {
  const { business, content } = await getSettings();
  const token = await bookingToken(booking.id);
  const site = getSiteUrl();
  const event = bookingCalendarEvent(booking, business, token);
  const links = {
    manageUrl: `${site}/mi-reserva/${token}`,
    googleCalendarUrl: googleCalendarUrl(event),
    adminUrl: `${site}/admin/reservas?id=${booking.id}`,
  };
  const b = toEmailBooking(booking);
  const ics = (method: "PUBLISH" | "CANCEL", sequence = 0): EmailAttachment => ({
    filename: `cita-${booking.code}.ics`,
    contentType: `text/calendar; charset=UTF-8; method=${method}`,
    content: buildIcs({ ...event, method, sequence }),
  });
  const sequence = Math.floor(new Date(booking.updated_at).getTime() / 1000) % 100000;

  switch (type) {
    case "booking_confirmed_customer":
      return {
        to: booking.customer_email ?? "",
        email: customerConfirmedEmail(b, business, links, content.booking.cancellation_policy),
        attachments: [ics("PUBLISH")],
      };
    case "booking_confirmed_manager":
      return { to: managerEmail(), email: managerNewBookingEmail(b, business, links) };
    case "booking_cancelled_customer":
      return {
        to: booking.customer_email ?? "",
        email: customerCancelledEmail(b, business, payload.by ?? "manager", payload.reason),
        attachments: [ics("CANCEL", sequence)],
      };
    case "booking_cancelled_manager":
      return { to: managerEmail(), email: managerCancelledEmail(b, business, payload.by ?? "customer", links) };
    case "booking_rescheduled_customer":
      return {
        to: booking.customer_email ?? "",
        email: customerRescheduledEmail(b, business, payload.previousStart ?? booking.starts_at, links),
        attachments: [ics("PUBLISH", sequence)],
      };
    case "booking_reminder_customer":
      return { to: booking.customer_email ?? "", email: customerReminderEmail(b, business, links) };
  }
}

/**
 * Envía un correo de una reserva y lo registra en email_logs.
 * Si `logId` viene, es un reintento de un envío anterior.
 */
export async function sendBookingEmail(
  type: EmailType,
  bookingId: string,
  payload: EmailPayload = {},
  logId?: string,
): Promise<boolean> {
  const db = createAdminClient();
  const booking = await getBookingById(bookingId);
  if (!booking) return false;
  // Reservas manuales sin correo: no hay a quién enviar al cliente
  if (type.endsWith("_customer") && !booking.customer_email) return false;

  let rendered: Awaited<ReturnType<typeof renderBookingEmail>>;
  try {
    rendered = await renderBookingEmail(type, booking, payload);
  } catch (error) {
    console.error("[correo] no se pudo generar", type, error);
    return false;
  }

  let id = logId;
  if (!id) {
    const { data } = await db
      .from("email_logs")
      .insert({
        booking_id: bookingId,
        type,
        recipient: rendered.to,
        subject: rendered.email.subject,
        status: "pending",
        payload: payload as Record<string, unknown>,
      })
      .select("id")
      .single();
    id = data?.id;
  }

  const { data: current } = id
    ? await db.from("email_logs").select("attempts").eq("id", id).maybeSingle()
    : { data: null };
  const attempts = (current?.attempts ?? 0) + 1;

  try {
    await getEmailProvider().send({
      to: rendered.to,
      subject: rendered.email.subject,
      html: rendered.email.html,
      text: rendered.email.text,
      attachments: rendered.attachments,
      replyTo: type.endsWith("_customer") ? managerEmail() : undefined,
    });
    if (id) {
      await db
        .from("email_logs")
        .update({ status: "sent", error: null, attempts, last_attempt_at: new Date().toISOString(), recipient: rendered.to })
        .eq("id", id);
    }
    return true;
  } catch (error) {
    console.error("[correo] falló", type, error);
    if (id) {
      await db
        .from("email_logs")
        .update({
          status: "failed",
          error: (error as Error).message.slice(0, 1000),
          attempts,
          last_attempt_at: new Date().toISOString(),
        })
        .eq("id", id);
    }
    return false;
  }
}

/** Reintenta un correo registrado (botón "Reintentar" del panel). */
export async function retryEmailLog(logId: string): Promise<boolean> {
  const { data: log } = await createAdminClient()
    .from("email_logs")
    .select("id, type, booking_id, payload")
    .eq("id", logId)
    .maybeSingle();
  if (!log?.booking_id) return false;
  return sendBookingEmail(log.type as EmailType, log.booking_id, (log.payload ?? {}) as EmailPayload, log.id);
}

async function syncCalendar(booking: BookingDetails) {
  const { business } = await getSettings();
  const token = await bookingToken(booking.id);
  const { data: pro } = await createAdminClient()
    .from("professionals")
    .select("color")
    .eq("id", booking.professional_id)
    .maybeSingle();
  await upsertCalendarEvent(
    booking,
    bookingCalendarEvent(booking, business, token),
    pro?.color ? closestGoogleColor(pro.color) : undefined,
  );
}

/* Eventos de reservas -------------------------------------------------------- */

export async function onBookingCreated(bookingId: string) {
  const booking = await getBookingById(bookingId);
  if (!booking) return;
  await Promise.allSettled([
    sendBookingEmail("booking_confirmed_customer", bookingId),
    sendBookingEmail("booking_confirmed_manager", bookingId),
    syncCalendar(booking),
  ]);
}

export async function onBookingCancelled(
  bookingId: string,
  by: "customer" | "manager",
  options: { reason?: string | null; notifyCustomer?: boolean } = {},
) {
  const booking = await getBookingById(bookingId);
  if (!booking) return;
  await Promise.allSettled([
    options.notifyCustomer === false
      ? Promise.resolve()
      : sendBookingEmail("booking_cancelled_customer", bookingId, { by, reason: options.reason }),
    sendBookingEmail("booking_cancelled_manager", bookingId, { by }),
    cancelCalendarEvent(booking),
  ]);
}

export async function onBookingRescheduled(bookingId: string, previousStart: string, notifyCustomer = true) {
  const booking = await getBookingById(bookingId);
  if (!booking) return;
  await Promise.allSettled([
    notifyCustomer ? sendBookingEmail("booking_rescheduled_customer", bookingId, { previousStart }) : Promise.resolve(),
    syncCalendar(booking),
  ]);
}

/** Vuelve a sincronizar una cita con Google Calendar (botón del panel). */
export async function resyncBookingCalendar(bookingId: string) {
  const booking = await getBookingById(bookingId);
  if (!booking) return;
  if (booking.status === "cancelled") await cancelCalendarEvent(booking);
  else await syncCalendar(booking);
}

/**
 * Recordatorios: envía un correo a cada cliente con cita confirmada MAÑANA
 * (hora de Bolivia) que todavía no recibió recordatorio.
 */
export async function sendTomorrowReminders(now = new Date()) {
  const tomorrow = addDays(toLocalDate(now), 1);
  const from = localToUtc(tomorrow, "00:00").toISOString();
  const to = localToUtc(addDays(tomorrow, 1), "00:00").toISOString();
  const db = createAdminClient();
  const { data, error } = await db
    .from("bookings")
    .select("id")
    .eq("status", "confirmed")
    .is("reminder_sent_at", null)
    .gte("starts_at", from)
    .lt("starts_at", to);
  if (error) throw error;

  let sent = 0;
  let failed = 0;
  for (const { id } of data ?? []) {
    const ok = await sendBookingEmail("booking_reminder_customer", id);
    if (ok) {
      sent++;
      await db.from("bookings").update({ reminder_sent_at: new Date().toISOString() }).eq("id", id);
    } else {
      failed++;
    }
  }
  return { date: tomorrow, total: data?.length ?? 0, sent, failed };
}
