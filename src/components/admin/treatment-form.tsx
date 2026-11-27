"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ExternalLink, Loader2, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Panel } from "./ui";
import { ImageUpload } from "./image-upload";
import { deleteTreatmentAction, saveTreatmentAction } from "@/app/admin/(panel)/catalogo/actions";
import { slugify } from "@/lib/slug";
import type { Category, Professional, Treatment } from "@/lib/types";

export function TreatmentForm({
  treatment,
  professionalIds,
  categories,
  professionals,
}: {
  treatment: Treatment | null;
  professionalIds: string[];
  categories: Category[];
  professionals: Professional[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [v, setV] = useState({
    name: treatment?.name ?? "",
    slug: treatment?.slug ?? "",
    category_id: treatment?.category_id ?? categories[0]?.id ?? "",
    short_description: treatment?.short_description ?? "",
    description: treatment?.description ?? "",
    benefits: (treatment?.benefits ?? []).join("\n"),
    recommended_sessions: treatment?.recommended_sessions ?? "",
    aftercare: treatment?.aftercare ?? "",
    duration_minutes: String(treatment?.duration_minutes ?? 60),
    price: treatment?.price === null || treatment?.price === undefined ? "" : String(treatment.price),
    askPrice: treatment ? treatment.price === null : false,
    image_url: treatment?.image_url ?? null,
    is_featured: treatment?.is_featured ?? false,
    is_visible: treatment?.is_visible ?? true,
    professional_ids: professionalIds,
  });
  const [slugTouched, setSlugTouched] = useState(!!treatment);
  const set = <K extends keyof typeof v>(k: K, value: (typeof v)[K]) => setV((s) => ({ ...s, [k]: value }));

  function save() {
    startTransition(async () => {
      const r = await saveTreatmentAction(treatment?.id ?? null, {
        name: v.name,
        slug: v.slug || slugify(v.name),
        category_id: v.category_id,
        short_description: v.short_description,
        description: v.description,
        benefits: v.benefits.split("\n").map((b) => b.trim()).filter(Boolean),
        recommended_sessions: v.recommended_sessions,
        aftercare: v.aftercare,
        duration_minutes: v.duration_minutes,
        price: v.askPrice || v.price === "" ? null : v.price,
        image_url: v.image_url,
        is_featured: v.is_featured,
        is_visible: v.is_visible,
        professional_ids: v.professional_ids,
      });
      if (r.ok) {
        toast.success("Tratamiento guardado");
        if (!treatment) router.replace(`/admin/catalogo/${r.data?.id}`);
        router.refresh();
      } else toast.error(r.error);
    });
  }

  function remove() {
    if (!treatment || !confirm(`¿Eliminar "${treatment.name}"? Si tiene reservas, mejor ocultalo.`)) return;
    startTransition(async () => {
      const r = await deleteTreatmentAction(treatment.id);
      if (r.ok) {
        toast.success("Eliminado");
        router.replace("/admin/catalogo");
      } else toast.error(r.error);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-6">
        <Panel className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="name">Nombre</Label>
              <Input
                id="name"
                value={v.name}
                onChange={(e) => {
                  set("name", e.target.value);
                  if (!slugTouched) set("slug", slugify(e.target.value));
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">URL</Label>
              <div className="flex items-center rounded-lg border border-input bg-white pl-3 text-sm text-ink-500">
                /tratamientos/
                <Input
                  id="slug"
                  className="border-0 pl-0.5 shadow-none focus-visible:ring-0"
                  value={v.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set("slug", slugify(e.target.value));
                  }}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Categoría</Label>
              <Select value={v.category_id} onValueChange={(c) => set("category_id", c)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="duration">Duración (minutos)</Label>
              <Input id="duration" type="number" min={5} step={5} value={v.duration_minutes} onChange={(e) => set("duration_minutes", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="price">Precio (Bs)</Label>
              <Input id="price" type="number" min={0} step={10} disabled={v.askPrice} value={v.askPrice ? "" : v.price} onChange={(e) => set("price", e.target.value)} />
              <label className="flex items-center gap-2 text-xs text-ink-600">
                <Checkbox checked={v.askPrice} onCheckedChange={(c) => set("askPrice", c === true)} /> Mostrar “Consultar precio”
              </label>
            </div>
          </div>
        </Panel>

        <Panel className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="short">Descripción corta (tarjetas y buscadores)</Label>
            <Textarea id="short" rows={2} maxLength={300} value={v.short_description} onChange={(e) => set("short_description", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="desc">¿En qué consiste?</Label>
            <Textarea id="desc" rows={5} value={v.description} onChange={(e) => set("description", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="benefits">Beneficios (uno por línea)</Label>
            <Textarea id="benefits" rows={4} value={v.benefits} onChange={(e) => set("benefits", e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="sessions">Sesiones recomendadas</Label>
              <Textarea id="sessions" rows={3} value={v.recommended_sessions} onChange={(e) => set("recommended_sessions", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="aftercare">Cuidados posteriores</Label>
              <Textarea id="aftercare" rows={3} value={v.aftercare} onChange={(e) => set("aftercare", e.target.value)} />
            </div>
          </div>
        </Panel>
      </div>

      <div className="space-y-6">
        <Panel className="space-y-4">
          <label className="flex items-center justify-between gap-2 text-sm font-medium">
            Visible en la web <Switch checked={v.is_visible} onCheckedChange={(c) => set("is_visible", c)} />
          </label>
          <label className="flex items-center justify-between gap-2 text-sm font-medium">
            Destacado en inicio <Switch checked={v.is_featured} onCheckedChange={(c) => set("is_featured", c)} />
          </label>
          <Button className="w-full" size="lg" disabled={pending} onClick={save}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />} Guardar
          </Button>
          {treatment && (
            <div className="flex justify-between">
              <Button asChild variant="ghost" size="sm">
                <a href={`/tratamientos/${treatment.slug}`} target="_blank">
                  <ExternalLink /> Ver en la web
                </a>
              </Button>
              <Button variant="ghost" size="sm" className="text-destructive" disabled={pending} onClick={remove}>
                <Trash2 /> Eliminar
              </Button>
            </div>
          )}
        </Panel>
        <Panel>
          <ImageUpload value={v.image_url} onChange={(url) => set("image_url", url)} folder="tratamientos" />
        </Panel>
        <Panel className="space-y-3">
          <h2 className="text-sm font-semibold text-ink-800">¿Quién lo realiza?</h2>
          {professionals.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={v.professional_ids.includes(p.id)}
                onCheckedChange={(c) =>
                  set("professional_ids", c ? [...v.professional_ids, p.id] : v.professional_ids.filter((x) => x !== p.id))
                }
              />
              {p.name} {!p.is_active && <span className="text-xs text-ink-400">(inactivo)</span>}
            </label>
          ))}
          {v.professional_ids.length === 0 && (
            <p className="text-xs text-orange-700">Sin profesionales no se puede reservar online.</p>
          )}
        </Panel>
        <Link href="/admin/catalogo" className="block text-center text-sm text-brand-700 hover:underline">
          ← Volver al catálogo
        </Link>
      </div>
    </div>
  );
}
