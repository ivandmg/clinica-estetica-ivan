"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Panel } from "./ui";
import { ImageUpload } from "./image-upload";
import { deleteProfessionalAction, saveProfessionalAction } from "@/app/admin/(panel)/profesionales/actions";
import { slugify } from "@/lib/slug";
import type { Professional } from "@/lib/types";

export function ProfessionalForm({
  professional,
  treatments,
  treatmentIds,
}: {
  professional: Professional | null;
  treatments: { id: string; name: string; category: string }[];
  treatmentIds: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [v, setV] = useState({
    name: professional?.name ?? "",
    title: professional?.title ?? "",
    bio: professional?.bio ?? "",
    photo_url: professional?.photo_url ?? null,
    color: professional?.color ?? "#3479C2",
    is_active: professional?.is_active ?? true,
    treatment_ids: treatmentIds,
  });
  const set = <K extends keyof typeof v>(k: K, value: (typeof v)[K]) => setV((s) => ({ ...s, [k]: value }));
  const categories = [...new Set(treatments.map((t) => t.category))];

  function save() {
    startTransition(async () => {
      const r = await saveProfessionalAction(professional?.id ?? null, { ...v, slug: professional?.slug ?? slugify(v.name) });
      if (r.ok) {
        toast.success("Guardado");
        if (!professional) router.replace(`/admin/profesionales/${r.data?.id}`);
        router.refresh();
      } else toast.error(r.error);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-6">
        <Panel className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Nombre (con título)</Label>
              <Input id="name" placeholder="Dr. Nombre Apellido" value={v.name} onChange={(e) => set("name", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="title">Cargo</Label>
              <Input id="title" placeholder="Médico Estético" value={v.title} onChange={(e) => set("title", e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="bio">Biografía breve</Label>
            <Textarea id="bio" rows={5} value={v.bio} onChange={(e) => set("bio", e.target.value)} />
          </div>
        </Panel>
        <Panel className="space-y-3">
          <h2 className="text-sm font-semibold text-ink-800">Tratamientos que realiza</h2>
          {categories.map((c) => (
            <div key={c} className="space-y-2">
              <p className="text-xs font-semibold tracking-wider text-brand-500 uppercase">{c}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {treatments
                  .filter((t) => t.category === c)
                  .map((t) => (
                    <label key={t.id} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={v.treatment_ids.includes(t.id)}
                        onCheckedChange={(ch) => set("treatment_ids", ch ? [...v.treatment_ids, t.id] : v.treatment_ids.filter((x) => x !== t.id))}
                      />
                      {t.name}
                    </label>
                  ))}
              </div>
            </div>
          ))}
        </Panel>
      </div>
      <div className="space-y-6">
        <Panel className="space-y-4">
          <label className="flex items-center justify-between text-sm font-medium">
            Activo (atiende y se muestra) <Switch checked={v.is_active} onCheckedChange={(c) => set("is_active", c)} />
          </label>
          <label className="flex items-center justify-between text-sm font-medium">
            Color en el calendario
            <input type="color" value={v.color} onChange={(e) => set("color", e.target.value)} className="h-9 w-14 cursor-pointer rounded border" aria-label="Color" />
          </label>
          <Button className="w-full" size="lg" disabled={pending} onClick={save}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />} Guardar
          </Button>
          {professional && (
            <Button
              variant="ghost"
              size="sm"
              className="w-full text-destructive"
              disabled={pending}
              onClick={() =>
                confirm("¿Eliminar este profesional? Si tiene reservas, desactivalo en su lugar.") &&
                startTransition(async () => {
                  const r = await deleteProfessionalAction(professional.id);
                  if (r.ok) router.replace("/admin/profesionales");
                  else toast.error(r.error);
                })
              }
            >
              <Trash2 /> Eliminar
            </Button>
          )}
        </Panel>
        <Panel>
          <ImageUpload value={v.photo_url} onChange={(u) => set("photo_url", u)} folder="profesionales" aspect="aspect-square" />
        </Panel>
        <Link href="/admin/profesionales" className="block text-center text-sm text-brand-700 hover:underline">
          ← Volver
        </Link>
      </div>
    </div>
  );
}
