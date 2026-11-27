import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, Download, Navigation } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/public/social-icons";
import { CancelBookingButton } from "@/components/booking/cancel-booking-button";
import { getBookingRules } from "@/lib/availability/service";
import { canCustomerCancel, customerCancellationDeadline, getBookingByToken } from "@/lib/bookings/service";
import { bookingCalendarEvent } from "@/lib/bookings/calendar-event";
import { googleCalendarUrl } from "@/lib/calendar-links";
import { getSettings } from "@/lib/data/public";
import { formatDateLong, formatDateTime, formatDuration, formatPrice, formatTime } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";
import type { BookingStatus } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mi reserva", robots: { index: false, follow: false } };

const STATUS: Record<BookingStatus, { label: string; variant: "success" | "destructive" | "muted" | "warning" }> = {
  confirmed: { label: "Confirmada", variant: "success" },
  cancelled: { label: "Cancelada", variant: "destructive" },
  completed: { label: "Completada", variant: "muted" },
  no_show: { label: "No asistió", variant: "warning" },
};

export default async function MyBookingPage({ params }: PageProps<"/mi-reserva/[token]">) {
  const { token } = await params;
  const [booking, rules, { business }] = await Promise.all([
    getBookingByToken(token),
    getBookingRules(),
    getSettings(),
  ]);
  if (!booking) notFound();

  const status = STATUS[booking.status];
  const isFuture = new Date(booking.starts_at) > new Date();
  const canCancel = canCustomerCancel(booking, rules);
  const deadline = customerCancellationDeadline(booking, rules);
  const event = bookingCalendarEvent(booking, business, token);
  const wa = business.whatsapp
    ? whatsappLink(
        business.whatsapp,
        `Hola, tengo una reserva (código ${booking.code}) de ${booking.treatment_name} el ${formatDateLong(booking.starts_at)} a las ${formatTime(booking.starts_at)} y quisiera hacer un cambio.`,
      )
    : null;

  return (
    <div className="bg-gradient-to-b from-brand-50 to-white to-[16rem]">
      <div className="container-page max-w-2xl space-y-6 py-10 sm:py-14">
        <header className="space-y-2">
          <p className="eyebrow">Mi reserva</p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-4xl font-semibold">{booking.treatment_name}</h1>
            <Badge variant={status.variant}>{status.label}</Badge>
          </div>
          <p className="text-ink-500">
            Código <span className="font-mono font-semibold tracking-wider text-brand-900">{booking.code}</span>
          </p>
        </header>

        <dl className="grid gap-4 rounded-2xl border bg-white p-6 shadow-sm sm:grid-cols-2">
          <Item label="Fecha" value={formatDateLong(booking.starts_at)} />
          <Item label="Hora" value={`${formatTime(booking.starts_at)} (${formatDuration(booking.duration_minutes)})`} />
          <Item label="Profesional" value={booking.professional?.name ?? "—"} />
          <Item label="Precio" value={formatPrice(booking.price)} />
          <Item label="Nombre" value={booking.customer_name} />
          <Item label="Dirección" value={[business.address, business.city].filter(Boolean).join(", ")} />
        </dl>

        {booking.status === "confirmed" && isFuture && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Button asChild variant="outline">
              <a href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer">
                <CalendarPlus /> Agregar a Google Calendar
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={`/api/reservas/${token}/ics`}>
                <Download /> Agregar a iPhone / Outlook
              </a>
            </Button>
            {business.maps_url && (
              <Button asChild variant="outline">
                <a href={business.maps_url} target="_blank" rel="noopener noreferrer">
                  <Navigation /> Cómo llegar
                </a>
              </Button>
            )}
          </div>
        )}

        {booking.status === "confirmed" && isFuture && (
          <section className="space-y-3 rounded-2xl border bg-brand-50/60 p-6">
            <h2 className="font-sans text-lg font-semibold text-brand-900">¿Necesitás cancelar?</h2>
            {canCancel ? (
              <>
                <p className="text-sm text-ink-600">
                  Podés cancelar online hasta el <strong>{formatDateTime(deadline)}</strong> ({rules.cancellation_hours} h
                  antes de tu cita).
                </p>
                <CancelBookingButton token={token} />
              </>
            ) : (
              <>
                <p className="text-sm text-ink-600">
                  Faltan menos de {rules.cancellation_hours} horas para tu cita, por eso ya no se puede cancelar online.{" "}
                  <strong>Para cambios, escribinos por WhatsApp.</strong>
                </p>
                <Button disabled variant="outline">Cancelar reserva</Button>
              </>
            )}
            {wa && (
              <Button asChild variant="whatsapp" className="ml-0 sm:ml-2">
                <a href={wa} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon className="size-5" /> Escribinos por WhatsApp
                </a>
              </Button>
            )}
          </section>
        )}

        {booking.status === "cancelled" && (
          <section className="space-y-3 rounded-2xl border p-6">
            <p className="text-ink-600">Esta reserva fue cancelada. Si querés, podés reservar un nuevo horario.</p>
            <Button asChild>
              <Link href={`/reservar${booking.treatment ? `?tratamiento=${booking.treatment.slug}` : ""}`}>
                Reservar de nuevo
              </Link>
            </Button>
          </section>
        )}
      </div>
      <Toaster />
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-ink-500 uppercase">{label}</dt>
      <dd className="mt-0.5 font-medium text-brand-900">{value}</dd>
    </div>
  );
}
