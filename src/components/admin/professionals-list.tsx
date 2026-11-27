"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Clock, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SmartImage } from "@/components/public/smart-image";
import { SortableList } from "./sortable-list";
import { reorderAction } from "@/app/admin/(panel)/catalogo/actions";
import type { Professional } from "@/lib/types";

export function ProfessionalsList({ professionals, counts }: { professionals: Professional[]; counts: Record<string, number> }) {
  const router = useRouter();
  return (
    <SortableList
      items={professionals}
      onReorder={async (ids) => {
        const r = await reorderAction("professionals", ids);
        if (!r.ok) toast.error(r.error);
        router.refresh();
      }}
      renderItem={(p) => (
        <div className="flex items-center gap-3">
          <div className="relative size-12 shrink-0 overflow-hidden rounded-full bg-brand-50">
            <SmartImage src={p.photo_url} alt="" fill sizes="48px" className="object-cover object-top" />
          </div>
          <div className="min-w-0 flex-1">
            <Link href={`/admin/profesionales/${p.id}`} className="flex items-center gap-2 font-medium hover:underline">
              <span className="size-2.5 rounded-full" style={{ background: p.color }} /> {p.name}
            </Link>
            <span className="text-xs text-ink-500">
              {p.title} · {counts[p.id] ?? 0} tratamientos
            </span>
          </div>
          {!p.is_active && <Badge variant="muted">Inactivo</Badge>}
          <Button asChild size="icon-sm" variant="ghost" aria-label="Horario">
            <Link href={`/admin/disponibilidad?profesional=${p.id}`}>
              <Clock className="size-4" />
            </Link>
          </Button>
          <Button asChild size="icon-sm" variant="ghost" aria-label="Editar">
            <Link href={`/admin/profesionales/${p.id}`}>
              <Pencil className="size-4" />
            </Link>
          </Button>
        </div>
      )}
    />
  );
}
