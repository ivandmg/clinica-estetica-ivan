import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProfessionalForm } from "@/components/admin/professional-form";
import { PageHeader } from "@/components/admin/ui";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Profesional" };

export default async function ProfessionalEditPage({ params }: PageProps<"/admin/profesionales/[id]">) {
  const { id } = await params;
  const isNew = id === "nuevo";
  const db = await createSessionClient();
  const [pro, treats, links] = await Promise.all([
    isNew ? Promise.resolve({ data: null }) : db.from("professionals").select("*").eq("id", id).maybeSingle(),
    db.from("treatments").select("id, name, sort_order, category:categories ( name, sort_order )").order("sort_order"),
    isNew ? Promise.resolve({ data: [] }) : db.from("treatment_professionals").select("treatment_id").eq("professional_id", id),
  ]);
  if (!isNew && !pro.data) notFound();
  type Row = { id: string; name: string; category: { name: string; sort_order: number } };
  const treatments = ((treats.data ?? []) as unknown as Row[])
    .sort((a, b) => a.category.sort_order - b.category.sort_order)
    .map((t) => ({ id: t.id, name: t.name, category: t.category.name }));
  return (
    <>
      <PageHeader title={isNew ? "Nuevo profesional" : pro.data!.name} />
      <ProfessionalForm
        professional={pro.data}
        treatments={treatments}
        treatmentIds={(links.data ?? []).map((l: { treatment_id: string }) => l.treatment_id)}
      />
    </>
  );
}
