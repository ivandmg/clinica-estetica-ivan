import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProfessionalsList } from "@/components/admin/professionals-list";
import { PageHeader } from "@/components/admin/ui";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Profesionales" };

export default async function ProfessionalsPage() {
  const db = await createSessionClient();
  const [pros, links] = await Promise.all([
    db.from("professionals").select("*").order("sort_order"),
    db.from("treatment_professionals").select("professional_id"),
  ]);
  const counts: Record<string, number> = {};
  for (const l of links.data ?? []) counts[l.professional_id] = (counts[l.professional_id] ?? 0) + 1;
  return (
    <>
      <PageHeader
        title="Profesionales"
        description="El orden es el que se muestra en la web."
        actions={
          <Button asChild>
            <Link href="/admin/profesionales/nuevo">
              <Plus /> Nuevo profesional
            </Link>
          </Button>
        }
      />
      <ProfessionalsList professionals={pros.data ?? []} counts={counts} />
    </>
  );
}
