"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarOff, Copy, Eye, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Panel } from "./ui";
import {
  addBlockAction,
  deleteBlockAction,
  previewSlotsAction,
  saveWeeklyScheduleAction,
} from "@/app/admin/(panel)/disponibilidad/actions";
import { formatDateTime, formatLocalDateString } from "@/lib/format";
import { toLocalDate } from "@/lib/time";
import type { AvailabilityBlock, AvailabilityRule, Professional } from "@/lib/types";
import { cn } from "@/lib/utils";

const DAYS = [
  { n: 1, label: "Lunes" },
  { n: 2, label: "Martes" },
  { n: 3, label: "Miércoles" },
  { n: 4, label: "Jueves" },
  { n: 5, label: "Viernes" },
  { n: 6, label: "Sábado" },
  { n: 0, label: "Domingo" },
];

type Block = { start: string; end: string };
const hhmm = (t: string) => t.slice(0, 5);

function toWeek(rules: AvailabilityRule[]): Record<number, Block[]> {
  const week: Record<number, Block[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  for (const r of rules) week[r.weekday].push({ start: hhmm(r.start_time), end: hhmm(r.end_time) });
  for (const d of Object.keys(week)) week[+d].sort((a, b) => a.start.localeCompare(b.start));
  return week;
}

export function AvailabilityEditor({
  professionals,
  selectedId,
  rulesByProfessional,
  blocks,
  treatments,
}: {
  professionals: Professional[];
  selectedId: string;
  rulesByProfessional: Record<string, AvailabilityRule[]>;
  blocks: AvailabilityBlock[];
  treatments: { id: string; name: string; duration: number }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [week, setWeek] = useState(() => toWeek(rulesByProfessional[selectedId] ?? []));
  const [pending, startTransition] = useTransition();
  const [copyFrom, setCopyFrom] = useState("");
  const selected = professionals.find((p) => p.id === selectedId)!;

  const update = (day: number, fn: (b: Block[]) => Block[]) => setWeek((w) => ({ ...w, [day]: fn(w[day]) }));

  function save() {
    const rules = Object.entries(week).flatMap(([d, list]) =>
      list.map((b) => ({ weekday: Number(d), start_time: b.start, end_time: b.end })),
    );
    startTransition(async () => {
      const r = await saveWeeklyScheduleAction(selectedId, rules);
      if (r.ok) {
        toast.success("Horario guardado");
        router.refresh();
      } else toast.error(r.error);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {professionals.map((p) => (
          <Button
            key={p.id}
            variant={p.id === selectedId ? "default" : "outline"}
            onClick={() => router.push(`${pathname}?profesional=${p.id}`)}
          >
            <span className="size-2.5 rounded-full" style={{ background: p.color }} /> {p.name}
          </Button>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-sans text-lg font-semibold text-brand-900">Horario semanal de {selected.name}</h2>
            <Button onClick={save} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : <Save />} Guardar horario
            </Button>
          </div>
          <ul className="divide-y">
            {DAYS.map(({ n, label }) => (
              <li key={n} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
                <span className="w-28 pt-2 text-sm font-medium">{label}</span>
                <div className="flex-1 space-y-2">
                  {week[n].length === 0 && <p className="pt-2 text-sm text-ink-400">Cerrado</p>}
                  {week[n].map((b, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Input
                        type="time"
                        step={900}
                        className="h-9 w-32"
                        value={b.start}
                        aria-label={`${label} desde`}
                        onChange={(e) => update(n, (l) => l.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))}
                      />
                      <span className="text-ink-400">a</span>
                      <Input
                        type="time"
                        step={900}
                        className="h-9 w-32"
                        value={b.end}
                        aria-label={`${label} hasta`}
                        onChange={(e) => update(n, (l) => l.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))}
                      />
                      <Button size="icon-sm" variant="ghost" aria-label="Quitar bloque" onClick={() => update(n, (l) => l.filter((_, j) => j !== i))}>
                        <X className="size-4" />
                      </Button>
                    </div>
                  ))}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    update(n, (l) => [...l, l.length ? { start: "15:00", end: "19:00" } : { start: "09:00", end: "13:00" }])
                  }
                >
                  <Plus /> Bloque
                </Button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2 border-t pt-4">
            <span className="text-sm text-ink-600">Copiar horario de:</span>
            <Select value={copyFrom} onValueChange={setCopyFrom}>
              <SelectTrigger size="sm" className="w-56">
                <SelectValue placeholder="Elegí profesional" />
              </SelectTrigger>
              <SelectContent>
                {professionals
                  .filter((p) => p.id !== selectedId)
                  .map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant="outline"
              disabled={!copyFrom}
              onClick={() => {
                setWeek(toWeek(rulesByProfessional[copyFrom] ?? []));
                toast.info("Horario copiado. Revisalo y tocá “Guardar horario”.");
              }}
            >
              <Copy /> Copiar
            </Button>
          </div>
        </Panel>

        <div className="space-y-6">
          <BlocksPanel blocks={blocks} professionals={professionals} selectedId={selectedId} />
          <PreviewPanel professionalId={selectedId} treatments={treatments} />
        </div>
      </div>
    </div>
  );
}

function BlocksPanel({ blocks, professionals, selectedId }: { blocks: AvailabilityBlock[]; professionals: Professional[]; selectedId: string }) {
  const router = useRouter();
  const today = toLocalDate(new Date());
  const [form, setForm] = useState({ scope: selectedId, fromDate: today, toDate: today, allDay: true, startTime: "13:00", endTime: "14:00", reason: "" });
  const [pending, startTransition] = useTransition();
  const name = (id: string | null) => (id ? professionals.find((p) => p.id === id)?.name ?? "—" : "Toda la clínica");
  const visible = blocks.filter((b) => b.professional_id === null || b.professional_id === selectedId);

  return (
    <Panel className="space-y-4">
      <h2 className="flex items-center gap-2 font-sans text-lg font-semibold text-brand-900">
        <CalendarOff className="size-5 text-brand-500" /> Bloqueos (feriados, vacaciones, almuerzo)
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <Label>Aplica a</Label>
          <Select value={form.scope} onValueChange={(v) => setForm({ ...form, scope: v })}>
            <SelectTrigger size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={selectedId}>{name(selectedId)}</SelectItem>
              <SelectItem value="all">Toda la clínica (todos los profesionales)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <Checkbox checked={form.allDay} onCheckedChange={(v) => setForm({ ...form, allDay: v === true })} /> Día(s) completo(s)
        </label>
        <div className="space-y-1">
          <Label htmlFor="b-from">{form.allDay ? "Desde" : "Fecha"}</Label>
          <Input id="b-from" type="date" className="h-9" value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value, toDate: e.target.value > form.toDate ? e.target.value : form.toDate })} />
        </div>
        {form.allDay ? (
          <div className="space-y-1">
            <Label htmlFor="b-to">Hasta</Label>
            <Input id="b-to" type="date" className="h-9" value={form.toDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} />
          </div>
        ) : (
          <div className="flex items-end gap-2">
            <Input type="time" step={900} className="h-9" aria-label="Desde" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
            <Input type="time" step={900} className="h-9" aria-label="Hasta" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
          </div>
        )}
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="b-reason">Motivo</Label>
          <Input id="b-reason" className="h-9" placeholder="Ej.: Feriado, vacaciones, congreso" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        </div>
      </div>
      <Button
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await addBlockAction({
              professionalId: form.scope,
              fromDate: form.fromDate,
              toDate: form.allDay ? form.toDate : form.fromDate,
              allDay: form.allDay,
              startTime: form.startTime,
              endTime: form.endTime,
              reason: form.reason,
            });
            if (r.ok) {
              toast.success("Bloqueo agregado");
              if (r.data?.conflicts) {
                toast.warning(`Atención: hay ${r.data.conflicts} cita(s) confirmada(s) en ese período. Reprogramalas o cancelalas desde Reservas.`, { duration: 10000 });
              }
              router.refresh();
            } else toast.error(r.error);
          })
        }
      >
        <Plus /> Agregar bloqueo
      </Button>

      <ul className="divide-y text-sm">
        {visible.length === 0 && <li className="py-2 text-ink-500">No hay bloqueos próximos.</li>}
        {visible.map((b) => (
          <li key={b.id} className="flex items-start justify-between gap-2 py-2">
            <div>
              <div className="font-medium">{b.reason || "Bloqueo"}</div>
              <div className="text-xs text-ink-500">
                {formatDateTime(b.starts_at)} → {formatDateTime(b.ends_at)} · {name(b.professional_id)}
              </div>
            </div>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Eliminar bloqueo"
              onClick={() =>
                startTransition(async () => {
                  const r = await deleteBlockAction(b.id);
                  if (!r.ok) toast.error(r.error);
                  router.refresh();
                })
              }
            >
              <Trash2 className="size-4" />
            </Button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function PreviewPanel({ professionalId, treatments }: { professionalId: string; treatments: { id: string; name: string; duration: number }[] }) {
  const [date, setDate] = useState(toLocalDate(new Date()));
  const [duration, setDuration] = useState(String(treatments[0]?.duration ?? 60));
  const [slots, setSlots] = useState<string[] | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <Panel className="space-y-3">
      <h2 className="flex items-center gap-2 font-sans text-lg font-semibold text-brand-900">
        <Eye className="size-5 text-brand-500" /> Vista previa para el cliente
      </h2>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input type="date" className="h-9" value={date} aria-label="Fecha" onChange={(e) => setDate(e.target.value)} />
        <Select value={duration} onValueChange={setDuration}>
          <SelectTrigger size="sm" aria-label="Tratamiento">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[...new Map(treatments.map((t) => [t.duration, t])).values()]
              .sort((a, b) => a.duration - b.duration)
              .map((t) => (
                <SelectItem key={t.duration} value={String(t.duration)}>
                  {t.duration} min (ej.: {t.name})
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </div>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await previewSlotsAction(professionalId, date, Number(duration));
            if (r.ok) setSlots(r.data ?? []);
            else toast.error(r.error);
          })
        }
      >
        {pending && <Loader2 className="animate-spin" />} Ver horarios
      </Button>
      {slots && (
        <div>
          <p className="mb-2 text-xs text-ink-500">{formatLocalDateString(date)} · {slots.length} horario(s)</p>
          <div className={cn("flex flex-wrap gap-1.5", slots.length === 0 && "text-sm text-ink-500")}>
            {slots.length === 0
              ? "Sin horarios (cerrado, bloqueado, ocupado o fuera de la anticipación permitida)."
              : slots.map((s) => (
                  <span key={s} className="rounded-lg border bg-brand-50 px-2 py-1 text-xs font-medium tabular-nums">
                    {s}
                  </span>
                ))}
          </div>
        </div>
      )}
      <p className="text-xs text-ink-500">Guardá el horario antes de usar la vista previa.</p>
    </Panel>
  );
}
