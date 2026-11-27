import type { Metadata } from "next";
import { AvailabilityEditor } from "@/components/admin/availability-editor";
import { PageHeader } from "@/components/admin/ui";
import { createSessionClient } from "@/lib/supabase/server";
import type { AvailabilityRule } from "@/lib/types";

export const metadata: Metadata = { title: "Disponibilidad" };

export default async function AvailabilityPage({ searchParams }: PageProps<"/admin/disponibilidad">) {
  const sp = await searchParams;
  const db = await createSessionClient();
  const [pros, rules, blocks, treats] = await Promise.all([
    db.from("professionals").select("*").order("sort_order"),
    db.from("availability_rules").select("*"),
    db.from("availability_blocks").select("*").gte("ends_at", new Date().toISOString()).order("starts_at"),
    db.from("treatments").select("id, name, duration_minutes").order("duration_minutes"),
  ]);
  const professionals = pros.data ?? [];
  if (professionals.length === 0) return <PageHeader title="Disponibilidad" description="Primero creá un profesional." />;
  const selectedId =
    typeof sp.profesional === "string" && professionals.some((p) => p.id === sp.profesional) ? sp.profesional : professionals[0].id;
  const rulesByProfessional: Record<string, AvailabilityRule[]> = {};
  for (const r of rules.data ?? []) (rulesByProfessional[r.professional_id] ??= []).push(r);

  return (
    <>
      <PageHeader title="Disponibilidad" description="Horarios de atención por profesional. Los cambios se reflejan al instante en las reservas online." />
      <AvailabilityEditor
        key={selectedId}
        professionals={professionals}
        selectedId={selectedId}
        rulesByProfessional={rulesByProfessional}
        blocks={blocks.data ?? []}
        treatments={(treats.data ?? []).map((t) => ({ id: t.id, name: t.name, duration: t.duration_minutes }))}
      />
    </>
  );
}
