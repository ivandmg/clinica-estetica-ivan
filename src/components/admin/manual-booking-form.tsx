"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Panel } from "@/components/admin/ui";
import { adminSlotsAction, createManualBookingAction } from "@/app/admin/(panel)/reservas/actions";
import { formatDuration, formatPrice } from "@/lib/format";
import { toLocalDate } from "@/lib/time";

interface T {
  id: string;
  name: string;
  durationMinutes: number;
  price: number | null;
  professionalIds: string[];
}

export function ManualBookingForm({ treatments, professionals }: { treatments: T[]; professionals: { id: string; name: string }[] }) {
  const router = useRouter();
  const [treatmentId, setTreatmentId] = useState("");
  const [professionalId, setProfessionalId] = useState("any");
  const [date, setDate] = useState(toLocalDate(new Date()));
  const [slots, setSlots] = useState<{ start: string; time: string; professionalIds: string[] }[] | null>(null);
  const [start, setStart] = useState("");
  const [notify, setNotify] = useState(true);
  const [loadingSlots, startSlots] = useTransition();
  const [saving, startSave] = useTransition();

  const treatment = treatments.find((t) => t.id === treatmentId);
  const pros = professionals.filter((p) => treatment?.professionalIds.includes(p.id));

  function load(t = treatmentId, p = professionalId, d = date) {
    setStart("");
    setSlots(null);
    if (!t || !d) return;
    startSlots(async () => {
      const r = await adminSlotsAction({ treatmentId: t, professionalId: p, date: d });
      if (r.ok) setSlots(r.data ?? []);
      else toast.error(r.error);
    });
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!start) return toast.error("Elegí un horario");
    startSave(async () => {
      const r = await createManualBookingAction({
        treatmentId,
        professionalId,
        start,
        name: String(f.get("name") ?? ""),
        phone: String(f.get("phone") ?? ""),
        email: String(f.get("email") ?? ""),
        note: String(f.get("note") ?? ""),
        internalNote: String(f.get("internalNote") ?? ""),
        notifyCustomer: notify,
      });
      if (r.ok) {
        toast.success("Reserva creada");
        router.push(`/admin/reservas?vista=calendario&modo=dia&fecha=${toLocalDate(new Date(start))}&id=${r.data?.id}`);
      } else toast.error(r.error);
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-2">
      <Panel className="space-y-4">
        <h2 className="font-sans text-lg font-semibold text-brand-900">1. Cita</h2>
        <div className="space-y-2">
          <Label>Tratamiento</Label>
          <Select
            value={treatmentId}
            onValueChange={(v) => {
              setTreatmentId(v);
              setProfessionalId("any");
              load(v, "any");
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Elegí un tratamiento" />
            </SelectTrigger>
            <SelectContent>
              {treatments.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name} · {formatDuration(t.durationMinutes)} · {formatPrice(t.price)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Profesional</Label>
            <Select
              value={professionalId}
              onValueChange={(v) => {
                setProfessionalId(v);
                load(treatmentId, v);
              }}
              disabled={!treatment}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Cualquiera disponible</SelectItem>
                {pros.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="date">Fecha</Label>
            <Input
              id="date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                load(treatmentId, professionalId, e.target.value);
              }}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label>Horario</Label>
          {!treatment && <p className="text-sm text-ink-500">Elegí un tratamiento para ver los horarios.</p>}
          {loadingSlots && <Loader2 className="size-5 animate-spin text-brand-600" />}
          {slots && slots.length === 0 && <p className="text-sm text-ink-500">No hay horarios libres ese día.</p>}
          {slots && slots.length > 0 && (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {slots.map((s) => (
                <Button key={s.start} type="button" size="sm" variant={start === s.start ? "default" : "outline"} onClick={() => setStart(s.start)}>
                  {s.time}
                </Button>
              ))}
            </div>
          )}
        </div>
      </Panel>

      <Panel className="space-y-4">
        <h2 className="font-sans text-lg font-semibold text-brand-900">2. Cliente</h2>
        <div className="space-y-2">
          <Label htmlFor="name">Nombre y apellido</Label>
          <Input id="name" name="name" required minLength={3} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="phone">Celular</Label>
            <Input id="phone" name="phone" type="tel" placeholder="70000000" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Correo (opcional)</Label>
            <Input id="email" name="email" type="email" />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="note">Nota del cliente</Label>
          <Textarea id="note" name="note" rows={2} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="internalNote">Nota interna</Label>
          <Textarea id="internalNote" name="internalNote" rows={2} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={notify} onCheckedChange={(v) => setNotify(v === true)} /> Enviar confirmación al cliente (si tiene correo)
        </label>
        <Button type="submit" size="lg" className="w-full" disabled={saving || !start}>
          {saving ? <Loader2 className="animate-spin" /> : <Save />} Crear reserva
        </Button>
      </Panel>
    </form>
  );
}
