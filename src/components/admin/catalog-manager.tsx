"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Eye, EyeOff, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { SmartImage } from "@/components/public/smart-image";
import { SortableList } from "./sortable-list";
import {
  deleteCategoryAction,
  reorderAction,
  saveCategoryAction,
  toggleTreatmentAction,
} from "@/app/admin/(panel)/catalogo/actions";
import type { ActionResult } from "@/lib/admin/action";
import { formatDuration, formatPrice } from "@/lib/format";
import { slugify } from "@/lib/slug";
import type { Category, Treatment } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CatalogManager({
  categories,
  treatments,
  proCount,
}: {
  categories: Category[];
  treatments: Treatment[];
  proCount: Record<string, number>;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [editing, setEditing] = useState<Category | "new" | null>(null);

  const run = (fn: () => Promise<ActionResult<unknown>>, silent = false) =>
    startTransition(async () => {
      const r = await fn();
      if (!r.ok) toast.error(r.error);
      else if (!silent && r.message) toast.success(r.message);
      router.refresh();
    });

  return (
    <Tabs defaultValue="tratamientos">
      <TabsList>
        <TabsTrigger value="tratamientos">Tratamientos ({treatments.length})</TabsTrigger>
        <TabsTrigger value="categorias">Categorías ({categories.length})</TabsTrigger>
      </TabsList>

      <TabsContent value="tratamientos" className="space-y-8">
        <p className="text-sm text-ink-500">Arrastrá ⋮⋮ para cambiar el orden en que aparecen en la web.</p>
        {categories.map((c) => {
          const list = treatments.filter((t) => t.category_id === c.id);
          return (
            <section key={c.id} className="space-y-2">
              <h2 className="flex items-center gap-2 font-sans text-sm font-semibold tracking-wider text-brand-500 uppercase">
                {c.name} {!c.is_visible && <span className="text-xs text-orange-700 normal-case">(categoría oculta)</span>}
              </h2>
              {list.length === 0 ? (
                <p className="rounded-xl border border-dashed bg-white p-4 text-sm text-ink-500">Sin tratamientos.</p>
              ) : (
                <SortableList
                  items={list}
                  onReorder={(ids) => run(() => reorderAction("treatments", ids))}
                  renderItem={(t) => (
                    <div className="flex items-center gap-3">
                      <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-brand-50">
                        <SmartImage src={t.image_url} alt="" fill sizes="48px" className="object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link href={`/admin/catalogo/${t.id}`} className={cn("block truncate font-medium hover:underline", !t.is_visible && "text-ink-400 line-through")}>
                          {t.name}
                        </Link>
                        <span className="text-xs text-ink-500">
                          {formatPrice(t.price === null ? null : Number(t.price))} · {formatDuration(t.duration_minutes)} ·{" "}
                          {proCount[t.id] ?? 0} profesional(es)
                          {!proCount[t.id] && <span className="text-orange-700"> — sin profesional, no se puede reservar</span>}
                        </span>
                      </div>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={t.is_featured ? "Quitar de destacados" : "Destacar"}
                        title="Destacado en la página de inicio"
                        onClick={() => run(() => toggleTreatmentAction(t.id, "is_featured", !t.is_featured))}
                      >
                        <Star className={cn("size-4", t.is_featured ? "fill-amber-400 text-amber-500" : "text-ink-300")} />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={t.is_visible ? "Ocultar" : "Mostrar"}
                        title={t.is_visible ? "Visible en la web" : "Oculto"}
                        onClick={() => run(() => toggleTreatmentAction(t.id, "is_visible", !t.is_visible))}
                      >
                        {t.is_visible ? <Eye className="size-4" /> : <EyeOff className="size-4 text-ink-400" />}
                      </Button>
                      <Button asChild size="icon-sm" variant="ghost" aria-label="Editar">
                        <Link href={`/admin/catalogo/${t.id}`}>
                          <Pencil className="size-4" />
                        </Link>
                      </Button>
                    </div>
                  )}
                />
              )}
            </section>
          );
        })}
      </TabsContent>

      <TabsContent value="categorias" className="space-y-3">
        <div className="flex justify-between">
          <p className="text-sm text-ink-500">Arrastrá para ordenar las categorías del catálogo.</p>
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus /> Nueva categoría
          </Button>
        </div>
        <SortableList
          items={categories}
          onReorder={(ids) => run(() => reorderAction("categories", ids))}
          renderItem={(c) => (
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className={cn("font-medium", !c.is_visible && "text-ink-400")}>{c.name}</div>
                <div className="truncate text-xs text-ink-500">{c.description}</div>
              </div>
              <span className="text-xs text-ink-500">{treatments.filter((t) => t.category_id === c.id).length} trat.</span>
              <Button size="icon-sm" variant="ghost" aria-label="Editar" onClick={() => setEditing(c)}>
                <Pencil className="size-4" />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Eliminar"
                onClick={() => confirm(`¿Eliminar la categoría "${c.name}"?`) && run(() => deleteCategoryAction(c.id))}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          )}
        />
      </TabsContent>

      {editing && (
        <CategoryDialog
          category={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}
    </Tabs>
  );
}

function CategoryDialog({ category, onClose, onSaved }: { category: Category | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [visible, setVisible] = useState(category?.is_visible ?? true);
  const [pending, startTransition] = useTransition();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{category ? "Editar categoría" : "Nueva categoría"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="c-name">Nombre</Label>
          <Input id="c-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="c-desc">Descripción</Label>
          <Textarea id="c-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={visible} onCheckedChange={setVisible} /> Visible en la web
        </label>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const r = await saveCategoryAction(category?.id ?? null, {
                  name,
                  slug: category?.slug ?? slugify(name),
                  description,
                  is_visible: visible,
                });
                if (r.ok) {
                  toast.success("Categoría guardada");
                  onSaved();
                } else toast.error(r.error);
              })
            }
          >
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
