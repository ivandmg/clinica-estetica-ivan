"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Link2, Link2Off, Loader2, Plus, Save, Send, Star, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Panel } from "./ui";
import { ImageUpload } from "./image-upload";
import { SortableList } from "./sortable-list";
import {
  deleteContentItemAction,
  disconnectGoogleAction,
  reorderContentAction,
  saveBusinessAction,
  saveContentAction,
  saveContentItemAction,
  saveRulesAction,
  sendTestEmailAction,
} from "@/app/admin/(panel)/configuracion/actions";
import type { ActionResult } from "@/lib/admin/action";
import { WHY_US_ICONS, type Business, type BookingRules, type SiteContent } from "@/lib/validation/settings";
import type { Faq, Testimonial } from "@/lib/types";

/* Utilidades de formulario ---------------------------------------------------- */

type Path = (string | number)[];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getIn = (obj: any, path: Path) => path.reduce((o, k) => o?.[k], obj);
function setIn<T>(obj: T, path: Path, value: unknown): T {
  if (path.length === 0) return value as T;
  const [k, ...rest] = path;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const copy: any = Array.isArray(obj) ? [...obj] : { ...obj };
  copy[k] = setIn(copy[k], rest, value);
  return copy;
}

function useDraft<T>(initial: T) {
  const [draft, setDraft] = useState(initial);
  const field = (path: Path) => ({
    value: (getIn(draft, path) ?? "") as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft((d) => setIn(d, path, e.target.value)),
  });
  return { draft, setDraft, field, set: (path: Path, v: unknown) => setDraft((d) => setIn(d, path, v)) };
}

function F({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label>{label}</Label>
      {children}
      {hint && <p className="text-xs text-ink-500">{hint}</p>}
    </div>
  );
}

function SaveBar({ pending, onSave }: { pending: boolean; onSave: () => void }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-1 flex justify-end border-t bg-slate-50/95 px-1 py-3 backdrop-blur">
      <Button onClick={onSave} disabled={pending} size="lg">
        {pending ? <Loader2 className="animate-spin" /> : <Save />} Guardar cambios
      </Button>
    </div>
  );
}

function useSave() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const save = (fn: () => Promise<ActionResult<unknown>>) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(r.message ?? "Guardado");
        router.refresh();
      } else toast.error(r.error);
    });
  return { pending, save };
}

/* Editor principal ------------------------------------------------------------ */

export function SettingsEditor(props: {
  business: Business;
  content: SiteContent;
  rules: BookingRules;
  testimonials: Testimonial[];
  faqs: Faq[];
  google: { accountEmail: string; connectedAt: string } | null;
  googleConfigured: boolean;
  emailProvider: string;
}) {
  const params = useSearchParams();
  return (
    <Tabs defaultValue={params.get("tab") ?? "negocio"}>
      <TabsList className="flex-wrap">
        <TabsTrigger value="negocio">Negocio</TabsTrigger>
        <TabsTrigger value="ubicacion">Ubicación y horarios</TabsTrigger>
        <TabsTrigger value="textos">Textos de la web</TabsTrigger>
        <TabsTrigger value="testimonios">Testimonios</TabsTrigger>
        <TabsTrigger value="faq">Preguntas</TabsTrigger>
        <TabsTrigger value="reglas">Reglas de reserva</TabsTrigger>
        <TabsTrigger value="google">Google y correos</TabsTrigger>
      </TabsList>
      <TabsContent value="negocio">
        <BusinessTab business={props.business} />
      </TabsContent>
      <TabsContent value="ubicacion">
        <LocationTab business={props.business} />
      </TabsContent>
      <TabsContent value="textos">
        <ContentTab content={props.content} />
      </TabsContent>
      <TabsContent value="testimonios">
        <ItemsTab table="testimonials" items={props.testimonials} />
      </TabsContent>
      <TabsContent value="faq">
        <ItemsTab table="faqs" items={props.faqs} />
      </TabsContent>
      <TabsContent value="reglas">
        <RulesTab rules={props.rules} />
      </TabsContent>
      <TabsContent value="google">
        <GoogleTab google={props.google} configured={props.googleConfigured} provider={props.emailProvider} />
      </TabsContent>
    </Tabs>
  );
}

function BusinessTab({ business }: { business: Business }) {
  const { draft, field } = useDraft(business);
  const { pending, save } = useSave();
  return (
    <div className="space-y-6">
      <Panel className="grid gap-4 sm:grid-cols-2">
        <F label="Nombre del negocio">
          <Input {...field(["name"])} />
        </F>
        <F label="Frase corta (slogan)">
          <Input {...field(["tagline"])} />
        </F>
        <F label="Descripción (Google y redes sociales)" className="sm:col-span-2">
          <Textarea rows={3} {...field(["description"])} />
        </F>
      </Panel>
      <Panel className="grid gap-4 sm:grid-cols-2">
        <F label="Teléfono" hint="Formato internacional, ej.: +59165060795">
          <Input {...field(["phone"])} />
        </F>
        <F label="WhatsApp" hint="Solo números con código de país, ej.: 59165060795">
          <Input inputMode="numeric" {...field(["whatsapp"])} />
        </F>
        <F label="Correo de contacto (público)">
          <Input type="email" {...field(["email"])} />
        </F>
        <div />
        <F label="Instagram (URL)">
          <Input {...field(["social", "instagram"])} />
        </F>
        <F label="TikTok (URL)">
          <Input {...field(["social", "tiktok"])} />
        </F>
        <F label="Facebook (URL)">
          <Input {...field(["social", "facebook"])} />
        </F>
      </Panel>
      <SaveBar pending={pending} onSave={() => save(() => saveBusinessAction(draft))} />
    </div>
  );
}

function LocationTab({ business }: { business: Business }) {
  const { draft, field, set } = useDraft(business);
  const { pending, save } = useSave();
  return (
    <div className="space-y-6">
      <Panel className="grid gap-4 sm:grid-cols-2">
        <F label="Dirección">
          <Input {...field(["address"])} />
        </F>
        <F label="Ciudad / país">
          <Input {...field(["city"])} />
        </F>
        <F label="Link “Cómo llegar”" hint="Google Maps → tu ubicación → Compartir → Copiar vínculo" className="sm:col-span-2">
          <Input {...field(["maps_url"])} />
        </F>
        <F
          label="Mapa embebido (URL del iframe)"
          hint='Google Maps → Compartir → "Insertar un mapa" → copiá solo lo que está entre comillas después de src="…"'
          className="sm:col-span-2"
        >
          <Input
            value={draft.maps_embed_url}
            onChange={(e) => {
              const v = e.target.value.trim();
              const m = v.match(/src="([^"]+)"/);
              set(["maps_embed_url"], m ? m[1] : v);
            }}
          />
        </F>
        {draft.maps_embed_url && (
          <iframe src={draft.maps_embed_url} title="Vista previa del mapa" className="h-56 w-full rounded-xl border sm:col-span-2" loading="lazy" />
        )}
      </Panel>
      <Panel className="space-y-3">
        <h3 className="font-sans font-semibold text-brand-900">Horarios que se muestran en la web</h3>
        <p className="text-xs text-ink-500">Solo informativo. Los horarios reales para reservar se configuran en Disponibilidad.</p>
        {draft.opening_hours.map((_, i) => (
          <div key={i} className="flex gap-2">
            <Input aria-label="Días" placeholder="Lunes a viernes" {...field(["opening_hours", i, "label"])} />
            <Input aria-label="Horario" placeholder="9:00 – 19:00" {...field(["opening_hours", i, "value"])} />
            <Button size="icon" variant="ghost" aria-label="Quitar" onClick={() => set(["opening_hours"], draft.opening_hours.filter((__, j) => j !== i))}>
              <X className="size-4" />
            </Button>
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => set(["opening_hours"], [...draft.opening_hours, { label: "", value: "" }])}>
          <Plus /> Agregar fila
        </Button>
      </Panel>
      <SaveBar pending={pending} onSave={() => save(() => saveBusinessAction(draft))} />
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="font-sans text-base font-semibold text-brand-900 sm:col-span-2">{children}</h3>;
}

function ContentTab({ content }: { content: SiteContent }) {
  const { draft, field, set } = useDraft(content);
  const { pending, save } = useSave();
  const header = (key: "treatments" | "team" | "testimonials" | "faq" | "location", title: string) => (
    <Panel className="grid gap-4 sm:grid-cols-2">
      <SectionTitle>{title}</SectionTitle>
      <F label="Etiqueta superior">
        <Input {...field([key, "eyebrow"])} />
      </F>
      <F label="Título">
        <Input {...field([key, "title"])} />
      </F>
      <F label="Subtítulo" className="sm:col-span-2">
        <Textarea rows={2} {...field([key, "subtitle"])} />
      </F>
    </Panel>
  );
  return (
    <div className="space-y-6">
      <Panel className="grid gap-4 sm:grid-cols-2">
        <SectionTitle>Portada (hero)</SectionTitle>
        <div className="space-y-4">
          <F label="Etiqueta superior">
            <Input {...field(["hero", "eyebrow"])} />
          </F>
          <F label="Título principal">
            <Textarea rows={2} {...field(["hero", "title"])} />
          </F>
          <F label="Texto">
            <Textarea rows={4} {...field(["hero", "subtitle"])} />
          </F>
        </div>
        <ImageUpload label="Imagen de fondo" value={draft.hero.image_url || null} onChange={(u) => set(["hero", "image_url"], u ?? "")} folder="sitio" aspect="aspect-video" />
      </Panel>

      <Panel className="grid gap-4 sm:grid-cols-2">
        <SectionTitle>Sobre nosotros</SectionTitle>
        <div className="space-y-4">
          <F label="Etiqueta superior">
            <Input {...field(["about", "eyebrow"])} />
          </F>
          <F label="Título">
            <Input {...field(["about", "title"])} />
          </F>
          <F label="Texto" hint="Separá párrafos con una línea en blanco.">
            <Textarea rows={8} {...field(["about", "body"])} />
          </F>
        </div>
        <div className="space-y-4">
          <ImageUpload label="Foto" value={draft.about.image_url || null} onChange={(u) => set(["about", "image_url"], u ?? "")} folder="sitio" aspect="aspect-[4/5]" />
          <Label>Cifras destacadas</Label>
          {draft.about.highlights.map((_, i) => (
            <div key={i} className="flex gap-2">
              <Input className="w-24" aria-label="Cifra" {...field(["about", "highlights", i, "value"])} />
              <Input aria-label="Texto" {...field(["about", "highlights", i, "label"])} />
              <Button size="icon" variant="ghost" aria-label="Quitar" onClick={() => set(["about", "highlights"], draft.about.highlights.filter((__, j) => j !== i))}>
                <X className="size-4" />
              </Button>
            </div>
          ))}
          {draft.about.highlights.length < 4 && (
            <Button size="sm" variant="outline" onClick={() => set(["about", "highlights"], [...draft.about.highlights, { value: "", label: "" }])}>
              <Plus /> Cifra
            </Button>
          )}
        </div>
      </Panel>

      {header("treatments", "Sección: tratamientos destacados")}
      {header("team", "Sección: equipo")}

      <Panel className="space-y-4">
        <SectionTitle>Por qué elegirnos</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Etiqueta superior">
            <Input {...field(["why_us", "eyebrow"])} />
          </F>
          <F label="Título">
            <Input {...field(["why_us", "title"])} />
          </F>
        </div>
        {draft.why_us.items.map((item, i) => (
          <div key={i} className="grid gap-2 rounded-xl border p-3 sm:grid-cols-[10rem_1fr_auto]">
            <Select value={item.icon} onValueChange={(v) => set(["why_us", "items", i, "icon"], v)}>
              <SelectTrigger size="sm" aria-label="Ícono">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WHY_US_ICONS.map((ic) => (
                  <SelectItem key={ic} value={ic}>
                    {ic}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="space-y-2">
              <Input aria-label="Título" {...field(["why_us", "items", i, "title"])} />
              <Textarea rows={2} aria-label="Texto" {...field(["why_us", "items", i, "text"])} />
            </div>
            <Button size="icon" variant="ghost" aria-label="Quitar" onClick={() => set(["why_us", "items"], draft.why_us.items.filter((__, j) => j !== i))}>
              <X className="size-4" />
            </Button>
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => set(["why_us", "items"], [...draft.why_us.items, { icon: "sparkles", title: "", text: "" }])}>
          <Plus /> Agregar punto
        </Button>
      </Panel>

      <Panel className="space-y-4">
        <SectionTitle>Cómo reservar (pasos)</SectionTitle>
        <F label="Título">
          <Input {...field(["how_to_book", "title"])} />
        </F>
        {draft.how_to_book.steps.map((_, i) => (
          <div key={i} className="flex gap-2">
            <span className="pt-2 font-semibold text-brand-700">{i + 1}.</span>
            <div className="flex-1 space-y-2">
              <Input aria-label="Título del paso" {...field(["how_to_book", "steps", i, "title"])} />
              <Textarea rows={2} aria-label="Texto del paso" {...field(["how_to_book", "steps", i, "text"])} />
            </div>
            <Button size="icon" variant="ghost" aria-label="Quitar" onClick={() => set(["how_to_book", "steps"], draft.how_to_book.steps.filter((__, j) => j !== i))}>
              <X className="size-4" />
            </Button>
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => set(["how_to_book", "steps"], [...draft.how_to_book.steps, { title: "", text: "" }])}>
          <Plus /> Agregar paso
        </Button>
      </Panel>

      {header("testimonials", "Sección: testimonios")}
      {header("faq", "Sección: preguntas frecuentes")}
      {header("location", "Sección: ubicación")}

      <Panel className="grid gap-4 sm:grid-cols-2">
        <SectionTitle>Llamado final y reservas</SectionTitle>
        <F label="Título del llamado final">
          <Input {...field(["cta", "title"])} />
        </F>
        <F label="Texto del llamado final">
          <Input {...field(["cta", "text"])} />
        </F>
        <F label="Política de cancelación" hint="Se muestra al reservar y en los correos." className="sm:col-span-2">
          <Textarea rows={3} {...field(["booking", "cancellation_policy"])} />
        </F>
        <F label="Nota en la confirmación" className="sm:col-span-2">
          <Textarea rows={2} {...field(["booking", "confirmation_note"])} />
        </F>
      </Panel>

      <Panel className="space-y-4">
        <SectionTitle>Páginas legales</SectionTitle>
        <p className="text-xs text-ink-500">Usá “## ” al inicio de una línea para títulos y “- ” para listas.</p>
        <F label="Política de privacidad">
          <Textarea rows={10} {...field(["legal", "privacy"])} />
        </F>
        <F label="Términos y condiciones">
          <Textarea rows={10} {...field(["legal", "terms"])} />
        </F>
      </Panel>

      <SaveBar pending={pending} onSave={() => save(() => saveContentAction(draft))} />
    </div>
  );
}

function ItemsTab({ table, items }: { table: "testimonials" | "faqs"; items: (Testimonial | Faq)[] }) {
  const { save } = useSave();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const isT = table === "testimonials";
  const blank = isT
    ? { author_name: "", author_detail: "", content: "", rating: 5, is_visible: true }
    : { question: "", answer: "", is_visible: true };
  return (
    <div className="space-y-4">
      <div className="flex justify-between gap-2">
        <p className="text-sm text-ink-500">Arrastrá para ordenar. Los ocultos no se muestran en la web.</p>
        <Button size="sm" onClick={() => setEditing("new")}>
          <Plus /> Agregar
        </Button>
      </div>
      {editing === "new" && <ItemForm table={table} id={null} initial={blank} onDone={() => setEditing(null)} />}
      <SortableList
        items={items}
        onReorder={(ids) => save(() => reorderContentAction(table, ids))}
        renderItem={(item) =>
          editing === item.id ? (
            <ItemForm table={table} id={item.id} initial={{ ...item }} onDone={() => setEditing(null)} />
          ) : (
            <button type="button" className="w-full cursor-pointer text-left" onClick={() => setEditing(item.id)}>
              <span className={`block font-medium ${item.is_visible ? "" : "text-ink-400 line-through"}`}>
                {"question" in item ? item.question : `${item.author_name} · ${"★".repeat(item.rating)}`}
              </span>
              <span className="line-clamp-1 text-xs text-ink-500">{"answer" in item ? item.answer : item.content}</span>
            </button>
          )
        }
      />
    </div>
  );
}

function ItemForm({
  table,
  id,
  initial,
  onDone,
}: {
  table: "testimonials" | "faqs";
  id: string | null;
  initial: Record<string, unknown>;
  onDone: () => void;
}) {
  const { draft, field, set } = useDraft(initial);
  const { pending, save } = useSave();
  const isT = table === "testimonials";
  return (
    <div className="space-y-3 rounded-xl border bg-brand-50/40 p-4">
      {isT ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <F label="Nombre">
              <Input {...field(["author_name"])} />
            </F>
            <F label="Detalle (ej.: Paciente de hidrafacial)">
              <Input {...field(["author_detail"])} />
            </F>
          </div>
          <F label="Testimonio">
            <Textarea rows={3} {...field(["content"])} />
          </F>
          <div className="flex gap-1" role="radiogroup" aria-label="Calificación">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-label={`${n} estrellas`} onClick={() => set(["rating"], n)} className="cursor-pointer">
                <Star className={n <= (draft.rating as number) ? "size-5 fill-amber-400 text-amber-400" : "size-5 text-ink-300"} />
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <F label="Pregunta">
            <Input {...field(["question"])} />
          </F>
          <F label="Respuesta">
            <Textarea rows={4} {...field(["answer"])} />
          </F>
        </>
      )}
      <label className="flex items-center gap-2 text-sm">
        <Switch checked={draft.is_visible as boolean} onCheckedChange={(v) => set(["is_visible"], v)} /> Visible
      </label>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={pending}
          onClick={() => {
            const { id: _id, sort_order: _s, created_at: _c, ...values } = draft as Record<string, unknown>;
            void _id;
            void _s;
            void _c;
            save(async () => {
              const r = await saveContentItemAction(table, id, values);
              if (r.ok) onDone();
              return r;
            });
          }}
        >
          <Save /> Guardar
        </Button>
        <Button size="sm" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        {id && (
          <Button size="sm" variant="ghost" className="ml-auto text-destructive" onClick={() => confirm("¿Eliminar?") && save(() => deleteContentItemAction(table, id))}>
            <Trash2 /> Eliminar
          </Button>
        )}
      </div>
    </div>
  );
}

function RulesTab({ rules }: { rules: BookingRules }) {
  const { draft, field } = useDraft(Object.fromEntries(Object.entries(rules).map(([k, v]) => [k, String(v)])));
  const { pending, save } = useSave();
  const n = (label: string, key: string, hint: string, suffix: string) => (
    <F label={label} hint={hint}>
      <div className="flex items-center gap-2">
        <Input type="number" className="w-28" {...field([key])} />
        <span className="text-sm text-ink-500">{suffix}</span>
      </div>
    </F>
  );
  return (
    <div className="space-y-6">
      <Panel className="grid gap-6 sm:grid-cols-2">
        {n("Anticipación mínima", "min_advance_minutes", "Tiempo mínimo entre la reserva y la cita (120 = 2 horas).", "minutos")}
        {n("Anticipación máxima", "max_advance_days", "Hasta cuántos días adelante se puede reservar.", "días")}
        {n("Intervalo entre citas", "buffer_minutes", "Tiempo libre después de cada cita (limpieza, preparación).", "minutos")}
        {n("Horarios cada", "slot_interval_minutes", "Cada cuánto se ofrecen horarios: 10, 15, 20, 30 o 60.", "minutos")}
        {n("Cancelación online hasta", "cancellation_hours", "El cliente puede cancelar desde su link hasta estas horas antes.", "horas antes")}
        {n("Máximo de reservas por día", "max_daily_bookings_per_contact", "Por mismo celular o correo (anti-spam).", "reservas")}
      </Panel>
      <SaveBar pending={pending} onSave={() => save(() => saveRulesAction(draft))} />
    </div>
  );
}

function GoogleTab({
  google,
  configured,
  provider,
}: {
  google: { accountEmail: string; connectedAt: string } | null;
  configured: boolean;
  provider: string;
}) {
  const params = useSearchParams();
  const { pending, save } = useSave();
  const status = params.get("google");
  const messages: Record<string, string> = {
    conectado: "✓ Cuenta de Google conectada.",
    cancelado: "Cancelaste la conexión con Google.",
    "sin-claves": "Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en las variables de entorno (ver README).",
    "error-estado": "La conexión expiró. Probá de nuevo.",
    error: `No se pudo conectar: ${params.get("detalle") ?? "error desconocido"}`,
  };
  return (
    <div className="space-y-6">
      {status && messages[status] && (
        <p className={`rounded-xl border p-3 text-sm ${status === "conectado" ? "border-green-200 bg-green-50 text-green-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
          {messages[status]}
        </p>
      )}
      <Panel className="space-y-4">
        <h3 className="font-sans text-lg font-semibold text-brand-900">Google Calendar + Gmail</h3>
        <p className="text-sm text-ink-600">
          Al conectar tu cuenta de Google: cada reserva se agrega a <strong>tu Google Calendar</strong> (la ves en tu celular),
          el cliente queda <strong>invitado</strong> y la cita aparece en su calendario, y los correos de confirmación,
          cancelación y recordatorio se envían <strong>desde tu Gmail</strong>.
        </p>
        {!configured && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            Primero hay que crear las credenciales en Google Cloud y cargarlas como variables de entorno (README → “Conectar Google”).
          </p>
        )}
        {google ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-2 rounded-full bg-green-50 px-3 py-1.5 text-sm font-medium text-green-800">
              <CheckCircle2 className="size-4" /> Conectado: {google.accountEmail}
            </span>
            <Button variant="outline" asChild>
              <a href="/api/google/connect">
                <Link2 /> Reconectar
              </a>
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => confirm("¿Desconectar Google? Las nuevas citas no se agendarán y no se enviarán correos.") && save(disconnectGoogleAction)}>
              <Link2Off /> Desconectar
            </Button>
          </div>
        ) : (
          <Button asChild size="lg" disabled={!configured}>
            <a href={configured ? "/api/google/connect" : undefined} aria-disabled={!configured}>
              <Link2 /> Conectar con Google
            </a>
          </Button>
        )}
      </Panel>
      <Panel className="space-y-3">
        <h3 className="font-sans text-lg font-semibold text-brand-900">Probar correos</h3>
        <p className="text-sm text-ink-600">
          Proveedor de correo: <strong>{provider}</strong>. Enviá un correo de prueba a la dirección del manager.
        </p>
        <Button variant="outline" disabled={pending} onClick={() => save(sendTestEmailAction)}>
          {pending ? <Loader2 className="animate-spin" /> : <Send />} Enviar correo de prueba
        </Button>
      </Panel>
    </div>
  );
}
