import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CatalogManager } from "@/components/admin/catalog-manager";
import { PageHeader } from "@/components/admin/ui";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Catálogo" };

export default async function CatalogPage() {
  const db = await createSessionClient();
  const [cats, treats, links] = await Promise.all([
    db.from("categories").select("*").order("sort_order"),
    db.from("treatments").select("*").order("sort_order"),
    db.from("treatment_professionals").select("treatment_id"),
  ]);
  const proCount: Record<string, number> = {};
  for (const l of links.data ?? []) proCount[l.treatment_id] = (proCount[l.treatment_id] ?? 0) + 1;
  return (
    <>
      <PageHeader
        title="Catálogo"
        description="Tratamientos y categorías que se muestran en la web."
        actions={
          <Button asChild>
            <Link href="/admin/catalogo/nuevo">
              <Plus /> Nuevo tratamiento
            </Link>
          </Button>
        }
      />
      <CatalogManager categories={cats.data ?? []} treatments={treats.data ?? []} proCount={proCount} />
    </>
  );
}
