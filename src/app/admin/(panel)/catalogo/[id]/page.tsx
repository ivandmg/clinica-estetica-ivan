import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TreatmentForm } from "@/components/admin/treatment-form";
import { PageHeader } from "@/components/admin/ui";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Tratamiento" };

export default async function TreatmentEditPage({ params }: PageProps<"/admin/catalogo/[id]">) {
  const { id } = await params;
  const isNew = id === "nuevo";
  const db = await createSessionClient();
  const [cats, pros, treatment, links] = await Promise.all([
    db.from("categories").select("*").order("sort_order"),
    db.from("professionals").select("*").order("sort_order"),
    isNew ? Promise.resolve({ data: null }) : db.from("treatments").select("*").eq("id", id).maybeSingle(),
    isNew ? Promise.resolve({ data: [] }) : db.from("treatment_professionals").select("professional_id").eq("treatment_id", id),
  ]);
  if (!isNew && !treatment.data) notFound();
  return (
    <>
      <PageHeader title={isNew ? "Nuevo tratamiento" : treatment.data!.name} />
      <TreatmentForm
        treatment={treatment.data}
        professionalIds={(links.data ?? []).map((l: { professional_id: string }) => l.professional_id)}
        categories={cats.data ?? []}
        professionals={pros.data ?? []}
      />
    </>
  );
}
