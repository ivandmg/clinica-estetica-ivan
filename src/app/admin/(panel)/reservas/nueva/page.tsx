import type { Metadata } from "next";
import { ManualBookingForm } from "@/components/admin/manual-booking-form";
import { PageHeader } from "@/components/admin/ui";
import { getAllProfessionals, getAllTreatmentsForAdmin } from "@/lib/admin/queries";

export const metadata: Metadata = { title: "Nueva reserva" };

export default async function NewBookingPage() {
  const [treatments, professionals] = await Promise.all([getAllTreatmentsForAdmin(), getAllProfessionals()]);
  return (
    <>
      <PageHeader title="Nueva reserva" description="Para clientes que reservan por teléfono o WhatsApp. Queda confirmada al instante." />
      <ManualBookingForm
        treatments={treatments.filter((t) => t.isVisible && t.professionalIds.length > 0)}
        professionals={professionals.filter((p) => p.is_active).map((p) => ({ id: p.id, name: p.name }))}
      />
    </>
  );
}
