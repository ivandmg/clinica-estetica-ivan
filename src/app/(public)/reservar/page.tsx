import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingWizard } from "@/components/booking/booking-wizard";
import type { WizardTreatment } from "@/components/booking/types";
import { Skeleton } from "@/components/ui/skeleton";
import { getSettings, getTreatments } from "@/lib/data/public";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Reservar cita",
  description: "Reservá tu cita online en minutos: elegí tratamiento, profesional, día y horario. Confirmación inmediata.",
  alternates: { canonical: "/reservar" },
};

export default async function BookingPage() {
  const [treatments, { business, content }] = await Promise.all([getTreatments(), getSettings()]);
  const bookable: WizardTreatment[] = treatments
    .filter((t) => t.professionals.length > 0)
    .map((t) => ({
      id: t.id,
      slug: t.slug,
      name: t.name,
      categoryName: t.category.name,
      durationMinutes: t.duration_minutes,
      price: t.price,
      imageUrl: t.image_url,
      professionals: t.professionals.map((p) => ({ id: p.id, name: p.name, title: p.title, photo_url: p.photo_url })),
    }));

  return (
    <div className="bg-gradient-to-b from-brand-50 to-white to-[16rem]">
      <div className="container-page space-y-8 py-10 sm:py-14">
        <header className="space-y-2">
          <p className="eyebrow">Reserva online</p>
          <h1 className="text-4xl font-semibold sm:text-5xl">Reservá tu cita</h1>
          <p className="text-ink-500">Confirmación inmediata. Sin crear cuenta.</p>
        </header>
        <Suspense fallback={<Skeleton className="h-[30rem] w-full rounded-2xl" />}>
          <BookingWizard
            treatments={bookable}
            business={{
              name: business.name,
              address: business.address,
              city: business.city,
              mapsUrl: business.maps_url,
              whatsapp: business.whatsapp,
              cancellationPolicy: content.booking.cancellation_policy,
              confirmationNote: content.booking.confirmation_note,
            }}
          />
        </Suspense>
      </div>
    </div>
  );
}
