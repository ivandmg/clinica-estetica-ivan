"use client";

import Link from "next/link";
import { CalendarPlus, CheckCircle2, Download, ExternalLink, MapPin, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/public/social-icons";
import { googleCalendarUrl } from "@/lib/calendar-links";
import { formatDateLong, formatDuration, formatPrice, formatTime } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";
import type { WizardBusiness } from "./types";

export interface ConfirmedBooking {
  token: string;
  code: string;
  professionalId: string;
  start: string;
  end: string;
  treatmentName: string;
  professionalName: string;
  durationMinutes: number;
  price: number | null;
}

export function BookingConfirmation({
  booking,
  business,
}: {
  booking: ConfirmedBooking;
  business: WizardBusiness;
}) {
  const location = [business.name, business.address, business.city].filter(Boolean).join(", ");
  const manageUrl = `/mi-reserva/${booking.token}`;
  const gcal = googleCalendarUrl({
    title: `${booking.treatmentName} · ${business.name}`,
    description: `Con ${booking.professionalName}. Código de reserva: ${booking.code}.\nVer o cancelar: ${typeof window !== "undefined" ? window.location.origin : ""}${manageUrl}`,
    location,
    start: new Date(booking.start),
    end: new Date(booking.end),
  });

  return (
    <section className="mx-auto max-w-2xl animate-fade-up">
      <div className="rounded-3xl border bg-white p-6 text-center shadow-sm sm:p-10">
        <span className="mx-auto mb-5 flex size-16 items-center justify-center rounded-full bg-green-50 text-green-700">
          <CheckCircle2 className="size-9" />
        </span>
        <h2 className="text-3xl font-semibold sm:text-4xl">¡Tu cita está confirmada!</h2>
        <p className="mt-2 text-ink-500">
          Código de reserva <span className="font-mono font-semibold tracking-wider text-brand-900">{booking.code}</span>
        </p>

        <dl className="mt-8 grid gap-4 rounded-2xl bg-brand-50/70 p-5 text-left sm:grid-cols-2">
          <Item label="Tratamiento" value={booking.treatmentName} />
          <Item label="Profesional" value={booking.professionalName} />
          <Item label="Fecha" value={formatDateLong(booking.start)} />
          <Item label="Hora" value={`${formatTime(booking.start)} (${formatDuration(booking.durationMinutes)})`} />
          <Item label="Precio" value={formatPrice(booking.price)} />
          <Item label="Dirección" value={location} />
        </dl>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <Button asChild size="lg">
            <a href={gcal} target="_blank" rel="noopener noreferrer">
              <CalendarPlus /> Agregar a Google Calendar
            </a>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href={`/api/reservas/${booking.token}/ics`}>
              <Download /> Agregar a iPhone / Outlook
            </a>
          </Button>
          {business.mapsUrl && (
            <Button asChild size="lg" variant="outline">
              <a href={business.mapsUrl} target="_blank" rel="noopener noreferrer">
                <Navigation /> Cómo llegar
              </a>
            </Button>
          )}
          {business.whatsapp && (
            <Button asChild size="lg" variant="whatsapp">
              <a
                href={whatsappLink(business.whatsapp, `Hola, reservé ${booking.treatmentName} (código ${booking.code}).`)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon className="size-5" /> WhatsApp
              </a>
            </Button>
          )}
        </div>

        <div className="mt-8 space-y-2 text-sm text-ink-500">
          {business.confirmationNote && <p>{business.confirmationNote}</p>}
          <p>
            Guardá este link para ver o cancelar tu cita:{" "}
            <Link href={manageUrl} className="inline-flex items-center gap-1 font-medium text-brand-700 underline">
              Mi reserva <ExternalLink className="size-3.5" />
            </Link>
          </p>
          <p className="flex items-center justify-center gap-1.5">
            <MapPin className="size-4" /> Te pedimos llegar 10 minutos antes.
          </p>
        </div>
      </div>
    </section>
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
