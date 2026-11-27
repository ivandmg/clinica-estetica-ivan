"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  CalendarClock,
  CalendarSync,
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  RotateCcw,
  Send,
  UserX,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { WhatsAppIcon } from "@/components/public/social-icons";
import { StatusBadge } from "@/components/admin/ui";
import {
  adminSlotsAction,
  cancelAction,
  rescheduleAction,
  resendConfirmationAction,
  resyncCalendarAction,
  saveInternalNoteAction,
  setStatusAction,
} from "@/app/admin/(panel)/reservas/actions";
import type { ActionResult } from "@/lib/admin/action";
import type { AdminBooking } from "@/lib/admin/queries";
import { formatDateLong, formatDateTime, formatDuration, formatPhone, formatPrice, formatTime } from "@/lib/format";
import { localToUtc, toLocalDate } from "@/lib/time";
import { whatsappLink } from "@/lib/whatsapp";
import type { Professional } from "@/lib/types";

const EMAIL_LABEL: Record<string, string> = {
  booking_confirmed_customer: "Confirmación al cliente",
  booking_confirmed_manager: "Aviso de nueva reserva",
  booking_cancelled_customer: "Cancelación al cliente",
  booking_cancelled_manager: "Aviso de cancelación",
  booking_rescheduled_customer: "Reprogramación al cliente",
  booking_reminder_customer: "Recordatorio",
};

export interface DetailBooking extends AdminBooking {
  treatment: { id: string; slug: string } | null;
}

export function BookingDetail({
  booking,
  emails,
  professionals,
  treatmentProfessionalIds,
}: {
  booking: DetailBooking;
  emails: { id: string; type: string; status: string; created_at: string; error: string | null }[];
  professionals: Professional[];
  treatmentProfessionalIds: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState(booking.internal_note ?? "");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);

  function close() {
    const sp = new URLSearchParams(params.toString());
    sp.delete("id");
    router.push(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false });
  }

  function run(action: () => Promise<ActionResult<unknown>>, after?: () => void) {
    startTransition(async () => {
      const r = await action();
      if (r.ok) {
        toast.success(r.message ?? "Listo");
        after?.();
        router.refresh();
      } else toast.error(r.error);
    });
  }

  const isActive = booking.status === "confirmed";
  const wa = whatsappLink(
    booking.customer_phone,
    `Hola ${booking.customer_name.split(" ")[0]}, te escribimos por tu cita de ${booking.treatment_name} el ${formatDateLong(booking.starts_at)} a las ${formatTime(booking.starts_at)}.`,
  );

  return (
    <Sheet open onOpenChange={(o) => !o && close()}>
      <SheetContent side="right" className="w-full max-w-md gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b pr-12">
          <div className="flex items-center gap-2">
            <StatusBadge status={booking.status} />
            <span className="font-mono text-xs text-ink-500">#{booking.code}</span>
            {booking.source === "manual" && <span className="text-xs text-ink-500">· manual</span>}
          </div>
          <SheetTitle className="font-serif text-2xl">{booking.customer_name}</SheetTitle>
          <SheetDescription>
            {booking.treatment_name} · {formatPrice(booking.price === null ? null : Number(booking.price))}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Info label="Fecha" value={formatDateLong(booking.starts_at)} wide />
            <Info label="Hora" value={`${formatTime(booking.starts_at)} – ${formatTime(booking.ends_at)}`} />
            <Info label="Duración" value={formatDuration(booking.duration_minutes)} />
            <Info
              label="Profesional"
              value={
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full" style={{ background: booking.professional?.color }} />
                  {booking.professional?.name}
                </span>
              }
              wide
            />
          </dl>

          <div className="space-y-2 rounded-xl bg-brand-50/60 p-4 text-sm">
            <a href={`tel:${booking.customer_phone}`} className="flex items-center gap-2 font-medium text-brand-900">
              <Phone className="size-4" /> {formatPhone(booking.customer_phone)}
            </a>
            {booking.customer_email && (
              <a href={`mailto:${booking.customer_email}`} className="flex items-center gap-2 break-all text-brand-900">
                <Mail className="size-4 shrink-0" /> {booking.customer_email}
              </a>
            )}
            {booking.customer_note && <p className="border-t border-brand-100 pt-2 text-ink-600">“{booking.customer_note}”</p>}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button asChild variant="whatsapp" className="col-span-2">
              <a href={wa} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon className="size-5" /> Escribir por WhatsApp
              </a>
            </Button>
            {isActive && (
              <>
                <Button variant="outline" disabled={pending} onClick={() => setRescheduleOpen(true)}>
                  <CalendarClock /> Reprogramar
                </Button>
                <Button variant="outline" disabled={pending} onClick={() => setCancelOpen(true)}>
                  <XCircle /> Cancelar
                </Button>
                <Button variant="outline" disabled={pending} onClick={() => run(() => setStatusAction(booking.id, "completed"))}>
                  <CheckCircle2 /> Completada
                </Button>
                <Button variant="outline" disabled={pending} onClick={() => run(() => setStatusAction(booking.id, "no_show"))}>
                  <UserX /> No asistió
                </Button>
              </>
            )}
            {!isActive && (
              <Button variant="outline" className="col-span-2" disabled={pending} onClick={() => run(() => setStatusAction(booking.id, "confirmed"))}>
                <RotateCcw /> Volver a confirmada
              </Button>
            )}
          </div>

          {booking.status === "cancelled" && booking.cancellation_reason && (
            <p className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-900">
              Motivo de cancelación: {booking.cancellation_reason}
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="internal-note">Nota interna (solo la ve el equipo)</Label>
            <Textarea id="internal-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            <Button size="sm" variant="secondary" disabled={pending || note === (booking.internal_note ?? "")} onClick={() => run(() => saveInternalNoteAction(booking.id, note))}>
              Guardar nota
            </Button>
          </div>

          <div className="space-y-2">
            <h3 className="font-sans text-sm font-semibold text-brand-900">Google Calendar</h3>
            <p className="text-xs text-ink-500">
              {booking.google_sync_error
                ? `⚠️ Error: ${booking.google_sync_error}`
                : booking.google_event_id
                  ? "✓ Sincronizada con tu Google Calendar"
                  : "Sin sincronizar (conectá Google en Configuración)."}
            </p>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => resyncCalendarAction(booking.id))}>
              <CalendarSync /> Sincronizar
            </Button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-sans text-sm font-semibold text-brand-900">Correos</h3>
              {booking.customer_email && isActive && (
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => resendConfirmationAction(booking.id))}>
                  <Send /> Reenviar confirmación
                </Button>
              )}
            </div>
            {emails.length === 0 && <p className="text-xs text-ink-500">Sin correos registrados.</p>}
            <ul className="space-y-1.5 text-xs">
              {emails.map((e) => (
                <li key={e.id} className="flex items-start justify-between gap-2">
                  <span>
                    {EMAIL_LABEL[e.type] ?? e.type}
                    <span className="block text-ink-400">{formatDateTime(e.created_at)}</span>
                  </span>
                  <span className={e.status === "sent" ? "text-green-700" : e.status === "failed" ? "text-orange-700" : "text-ink-500"} title={e.error ?? undefined}>
                    {e.status === "sent" ? "Enviado" : e.status === "failed" ? "Falló" : "Pendiente"}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-ink-400">Creada el {formatDateTime(booking.created_at)}</p>
        </div>

        {pending && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/50">
            <Loader2 className="size-6 animate-spin text-brand-700" />
          </div>
        )}
      </SheetContent>

      <CancelDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        hasEmail={!!booking.customer_email}
        onConfirm={(reason, notify) => run(() => cancelAction(booking.id, reason, notify), () => setCancelOpen(false))}
        pending={pending}
      />
      {rescheduleOpen && (
        <RescheduleDialog
          booking={booking}
          professionals={professionals.filter((p) => treatmentProfessionalIds.includes(p.id) || p.id === booking.professional_id)}
          onClose={() => setRescheduleOpen(false)}
          onDone={() => {
            setRescheduleOpen(false);
            router.refresh();
          }}
        />
      )}
    </Sheet>
  );
}

function Info({ label, value, wide }: { label: string; value: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : undefined}>
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className="font-medium text-brand-900">{value}</dd>
    </div>
  );
}

function CancelDialog({
  open,
  onOpenChange,
  onConfirm,
  hasEmail,
  pending,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onConfirm: (reason: string, notify: boolean) => void;
  hasEmail: boolean;
  pending: boolean;
}) {
  const [reason, setReason] = useState("");
  const [notify, setNotify] = useState(true);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancelar reserva</DialogTitle>
          <DialogDescription>El horario quedará libre. Se quitará de tu Google Calendar.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="reason">Motivo (opcional, lo ve el cliente)</Label>
          <Textarea id="reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        {hasEmail && (
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={notify} onCheckedChange={(v) => setNotify(v === true)} /> Avisar al cliente por correo
          </label>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Volver
          </Button>
          <Button variant="destructive" disabled={pending} onClick={() => onConfirm(reason, hasEmail && notify)}>
            {pending && <Loader2 className="animate-spin" />} Cancelar reserva
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RescheduleDialog({
  booking,
  professionals,
  onClose,
  onDone,
}: {
  booking: DetailBooking;
  professionals: Professional[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [date, setDate] = useState(toLocalDate(new Date(booking.starts_at)));
  const [professionalId, setProfessionalId] = useState(booking.professional_id);
  const [slots, setSlots] = useState<{ start: string; time: string }[] | null>(null);
  const [start, setStart] = useState("");
  const [manualTime, setManualTime] = useState("");
  const [force, setForce] = useState(false);
  const [notify, setNotify] = useState(true);
  const [pending, startTransition] = useTransition();

  function loadSlots(d: string, p: string) {
    setSlots(null);
    setStart("");
    if (!booking.treatment) return;
    startTransition(async () => {
      const r = await adminSlotsAction({
        treatmentId: booking.treatment!.id,
        professionalId: p,
        date: d,
        excludeBookingId: booking.id,
        durationMinutes: booking.duration_minutes,
      });
      if (r.ok) setSlots(r.data ?? []);
      else toast.error(r.error);
    });
  }

  function submit() {
    const iso = force
      ? manualTime && localToUtc(date, manualTime).toISOString()
      : start;
    if (!iso) return toast.error("Elegí un horario");
    startTransition(async () => {
      const r = await rescheduleAction({ bookingId: booking.id, start: iso, professionalId, force, notifyCustomer: notify });
      if (r.ok) {
        toast.success(r.message ?? "Reprogramada");
        onDone();
      } else toast.error(r.error);
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reprogramar</DialogTitle>
          <DialogDescription>
            Actual: {formatDateLong(booking.starts_at)} {formatTime(booking.starts_at)}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="r-date">Nueva fecha</Label>
            <Input
              id="r-date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (e.target.value && !force) loadSlots(e.target.value, professionalId);
              }}
            />
          </div>
          <div className="space-y-2">
            <Label>Profesional</Label>
            <Select
              value={professionalId}
              onValueChange={(v) => {
                setProfessionalId(v);
                if (!force) loadSlots(date, v);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {professionals.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {!force && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Horarios libres</Label>
              {slots === null && !pending && (
                <Button size="sm" variant="ghost" onClick={() => loadSlots(date, professionalId)}>
                  Ver horarios
                </Button>
              )}
            </div>
            {pending && slots === null && <Loader2 className="size-5 animate-spin text-brand-600" />}
            {slots && slots.length === 0 && <p className="text-sm text-ink-500">No hay horarios libres ese día.</p>}
            {slots && slots.length > 0 && (
              <div className="grid max-h-48 grid-cols-4 gap-2 overflow-y-auto">
                {slots.map((s) => (
                  <Button key={s.start} size="sm" variant={start === s.start ? "default" : "outline"} onClick={() => setStart(s.start)}>
                    {s.time}
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        <label className="flex items-start gap-2 text-sm">
          <Checkbox checked={force} onCheckedChange={(v) => setForce(v === true)} className="mt-0.5" />
          <span>
            Elegir hora libremente (fuera del horario de atención)
            <span className="block text-xs text-ink-500">Igual se impide superponer con otra cita del profesional.</span>
          </span>
        </label>
        {force && <Input type="time" step={300} value={manualTime} onChange={(e) => setManualTime(e.target.value)} aria-label="Hora" />}
        {booking.customer_email && (
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={notify} onCheckedChange={(v) => setNotify(v === true)} /> Avisar al cliente por correo
          </label>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Volver
          </Button>
          <Button disabled={pending} onClick={submit}>
            {pending && <Loader2 className="animate-spin" />} Reprogramar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
