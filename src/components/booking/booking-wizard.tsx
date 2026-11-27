"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { format, parse } from "date-fns";
import { ArrowLeft, CalendarX2, Check, Clock, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/public/smart-image";
import { formatDuration, formatLocalDateString, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ConfirmedBooking } from "./booking-confirmation";

// Se cargan recién cuando hacen falta (la página inicial pesa menos y abre más rápido)
const Calendar = dynamic(() => import("@/components/ui/calendar").then((m) => m.Calendar), {
  ssr: false,
  loading: () => <Skeleton className="h-96 w-full max-w-md rounded-2xl" />,
});
const CustomerForm = dynamic(() => import("./customer-form").then((m) => m.CustomerForm), {
  ssr: false,
  loading: () => <Skeleton className="h-[28rem] w-full max-w-xl rounded-2xl" />,
});
const BookingConfirmation = dynamic(() => import("./booking-confirmation").then((m) => m.BookingConfirmation), {
  ssr: false,
  loading: () => <Skeleton className="mx-auto h-96 w-full max-w-2xl rounded-3xl" />,
});
import type { WizardBusiness, WizardSlot, WizardTreatment } from "./types";

const STEPS = ["Tratamiento", "Profesional", "Fecha", "Horario", "Tus datos", "Listo"] as const;
type Step = 0 | 1 | 2 | 3 | 4 | 5;

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

export function BookingWizard({
  treatments,
  business,
}: {
  treatments: WizardTreatment[];
  business: WizardBusiness;
}) {
  // La lista de tratamientos se dibuja en el servidor (carga rápida); si la URL trae
  // ?tratamiento=…, se preselecciona apenas carga la página.
  const [step, setStep] = useState<Step>(0);
  const [treatmentId, setTreatmentId] = useState<string | null>(null);
  const [professionalId, setProfessionalId] = useState<string>("any");
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<WizardSlot | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedBooking | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const treatment = treatments.find((t) => t.id === treatmentId) ?? null;

  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("tratamiento");
    const initial = treatments.find((t) => t.slug === slug);
    if (!initial) return;
    /* eslint-disable react-hooks/set-state-in-effect -- inicialización única desde la URL */
    setTreatmentId(initial.id);
    if (initial.professionals.length === 1) {
      setProfessionalId(initial.professionals[0].id);
      setStep(2);
    } else setStep(1);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [treatments]);

  const goTo = useCallback((next: Step) => {
    setStep(next);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, []);

  function chooseTreatment(t: WizardTreatment) {
    setTreatmentId(t.id);
    setDate(null);
    setSlot(null);
    if (t.professionals.length === 1) {
      setProfessionalId(t.professionals[0].id);
      goTo(2);
    } else {
      setProfessionalId("any");
      goTo(1);
    }
  }

  const professionalName = (id: string) =>
    treatment?.professionals.find((p) => p.id === id)?.name ?? "Cualquier profesional";

  const assignedProfessional =
    slot && professionalId === "any"
      ? slot.professionalIds.length === 1
        ? professionalName(slot.professionalIds[0])
        : "Se asigna al confirmar"
      : professionalName(professionalId);

  return (
    <div ref={topRef} className="scroll-mt-24 space-y-8">
      <Progress step={step} />

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          {step === 0 && <TreatmentStep treatments={treatments} selectedId={treatmentId} onSelect={chooseTreatment} />}

          {step === 1 && treatment && (
            <ProfessionalStep
              treatment={treatment}
              selected={professionalId}
              onBack={() => goTo(0)}
              onSelect={(id) => {
                setProfessionalId(id);
                setDate(null);
                setSlot(null);
                goTo(2);
              }}
            />
          )}

          {step === 2 && treatment && (
            <DateStep
              treatmentId={treatment.id}
              professionalId={professionalId}
              selected={date}
              onBack={() => goTo(treatment.professionals.length > 1 ? 1 : 0)}
              onSelect={(d) => {
                setDate(d);
                setSlot(null);
                goTo(3);
              }}
            />
          )}

          {step === 3 && treatment && date && (
            <TimeStep
              treatmentId={treatment.id}
              professionalId={professionalId}
              date={date}
              selected={slot}
              onBack={() => goTo(2)}
              onSelect={(s) => {
                setSlot(s);
                goTo(4);
              }}
            />
          )}

          {step === 4 && treatment && slot && (
            <CustomerForm
              treatmentId={treatment.id}
              professionalId={professionalId}
              start={slot.start}
              cancellationPolicy={business.cancellationPolicy}
              onBack={() => goTo(3)}
              onSlotTaken={() => {
                setSlot(null);
                goTo(3);
              }}
              onConfirmed={(result) => {
                setConfirmed({
                  ...result,
                  treatmentName: treatment.name,
                  professionalName: professionalName(result.professionalId),
                  durationMinutes: treatment.durationMinutes,
                  price: treatment.price,
                });
                goTo(5);
              }}
            />
          )}

          {step === 5 && confirmed && <BookingConfirmation booking={confirmed} business={business} />}
        </div>

        {step < 5 && (
          <Summary
            treatment={treatment}
            professional={treatment ? assignedProfessional : null}
            date={date}
            time={slot?.time ?? null}
            onEdit={(s) => goTo(s)}
          />
        )}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------- */

function Progress({ step }: { step: Step }) {
  return (
    <nav aria-label="Pasos de la reserva">
      <p className="mb-3 text-sm font-medium text-ink-500 sm:hidden">
        Paso {Math.min(step + 1, 6)} de 6 · <span className="text-brand-900">{STEPS[step]}</span>
      </p>
      <ol className="flex items-center gap-1.5 sm:gap-2">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 items-center gap-2" aria-current={i === step ? "step" : undefined}>
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                i < step && "bg-brand-500 text-white",
                i === step && "bg-brand-900 text-white ring-4 ring-brand-100",
                i > step && "bg-brand-50 text-ink-400",
              )}
            >
              {i < step ? <Check className="size-4" /> : i + 1}
            </span>
            <span
              className={cn(
                "hidden text-sm font-medium whitespace-nowrap lg:inline",
                i === step ? "text-brand-900" : "text-ink-400",
              )}
            >
              {label}
            </span>
            {i < STEPS.length - 1 && (
              <span className={cn("h-0.5 flex-1 rounded-full", i < step ? "bg-brand-400" : "bg-brand-100")} />
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function StepHeader({ title, subtitle, onBack }: { title: string; subtitle?: string; onBack?: () => void }) {
  return (
    <div className="mb-6 space-y-2">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="-ml-1 inline-flex cursor-pointer items-center gap-1 rounded-full px-1 py-1 text-sm font-medium text-brand-700 hover:text-brand-900"
        >
          <ArrowLeft className="size-4" /> Volver
        </button>
      )}
      <h2 className="text-3xl font-semibold">{title}</h2>
      {subtitle && <p className="text-ink-500">{subtitle}</p>}
    </div>
  );
}

/* Paso 1 -------------------------------------------------------------------- */

function TreatmentStep({
  treatments,
  selectedId,
  onSelect,
}: {
  treatments: WizardTreatment[];
  selectedId: string | null;
  onSelect: (t: WizardTreatment) => void;
}) {
  const [query, setQuery] = useState("");
  const groups = useMemo(() => {
    const q = normalize(query.trim());
    const filtered = treatments.filter((t) => !q || normalize(`${t.name} ${t.categoryName}`).includes(q));
    const map = new Map<string, WizardTreatment[]>();
    for (const t of filtered) map.set(t.categoryName, [...(map.get(t.categoryName) ?? []), t]);
    return [...map.entries()];
  }, [treatments, query]);

  return (
    <section>
      <StepHeader title="¿Qué tratamiento querés?" subtitle="Si no sabés cuál elegir, empezá con una consulta de valoración." />
      <div className="relative mb-6">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-400" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar tratamiento…"
          aria-label="Buscar tratamiento"
          className="pl-10"
        />
      </div>
      {groups.length === 0 && <p className="py-10 text-center text-ink-500">No encontramos tratamientos con ese nombre.</p>}
      <div className="space-y-8">
        {groups.map(([category, items]) => (
          <div key={category} className="space-y-3">
            <h3 className="font-sans text-xs font-semibold tracking-[0.18em] text-brand-500 uppercase">{category}</h3>
            <ul className="grid gap-3 sm:grid-cols-2">
              {items.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(t)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 rounded-2xl border bg-white p-3 text-left transition-all hover:border-brand-300 hover:shadow-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                      selectedId === t.id && "border-brand-500 ring-2 ring-brand-100",
                    )}
                  >
                    <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-brand-50">
                      <SmartImage src={t.imageUrl} alt="" fill sizes="64px" className="object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-brand-900">{t.name}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-ink-500">
                        <span className="font-semibold text-brand-800">{formatPrice(t.price)}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3.5" />
                          {formatDuration(t.durationMinutes)}
                        </span>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

/* Paso 2 -------------------------------------------------------------------- */

function ProfessionalStep({
  treatment,
  selected,
  onSelect,
  onBack,
}: {
  treatment: WizardTreatment;
  selected: string;
  onSelect: (id: string) => void;
  onBack: () => void;
}) {
  const options = [
    { id: "any", name: "Cualquier profesional disponible", title: "Te mostramos más horarios", photo_url: null },
    ...treatment.professionals,
  ];
  return (
    <section>
      <StepHeader title="¿Con quién te querés atender?" subtitle={treatment.name} onBack={onBack} />
      <ul className="grid gap-3 sm:grid-cols-2">
        {options.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => onSelect(p.id)}
              className={cn(
                "flex h-full w-full cursor-pointer items-center gap-4 rounded-2xl border bg-white p-4 text-left transition-all hover:border-brand-300 hover:shadow-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                selected === p.id && "border-brand-500 ring-2 ring-brand-100",
              )}
            >
              <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-50">
                {p.id === "any" ? (
                  <Users className="size-7 text-brand-600" />
                ) : (
                  <SmartImage src={p.photo_url} alt="" fill sizes="64px" className="object-cover object-top" />
                )}
              </div>
              <div>
                <div className="font-semibold text-brand-900">{p.name}</div>
                <div className="text-sm text-ink-500">{p.title}</div>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* Paso 3 -------------------------------------------------------------------- */

function useAvailability<T>(url: string | null) {
  const [state, setState] = useState<{ url: string | null; data: T | null; error: string | null }>({
    url: null,
    data: null,
    error: null,
  });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    fetch(url, { signal: controller.signal, cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error ?? "No pudimos consultar los horarios. Intentá de nuevo.");
        setState({ url, data: body as T, error: null });
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return;
        const offline = e instanceof TypeError; // sin conexión
        setState({ url, data: null, error: offline ? "Revisá tu conexión a internet e intentá de nuevo." : e.message });
      });
    return () => controller.abort();
  }, [url, reloadKey]);

  const loading = url !== null && state.url !== url;
  return {
    data: loading ? null : state.data,
    error: loading ? null : state.error,
    loading,
    reload: () => {
      setState((s) => ({ ...s, url: null }));
      setReloadKey((k) => k + 1);
    },
  };
}

function DateStep({
  treatmentId,
  professionalId,
  selected,
  onSelect,
  onBack,
}: {
  treatmentId: string;
  professionalId: string;
  selected: string | null;
  onSelect: (date: string) => void;
  onBack: () => void;
}) {
  const url = `/api/availability?treatmentId=${treatmentId}&professionalId=${professionalId}`;
  const { data, error, loading, reload } = useAvailability<{ dates: string[] }>(url);
  const available = useMemo(() => new Set(data?.dates ?? []), [data]);
  const first = data?.dates[0];
  const last = data?.dates.at(-1);
  const toDate = (s: string) => parse(s, "yyyy-MM-dd", new Date());

  return (
    <section>
      <StepHeader title="Elegí el día" subtitle="Solo se pueden elegir los días con horarios libres." onBack={onBack} />
      {loading && <Skeleton className="h-96 w-full max-w-md rounded-2xl" />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && data.dates.length === 0 && (
        <EmptyBox
          title="No hay horarios libres en los próximos días"
          text="Probá con otro profesional o escribinos por WhatsApp y te ayudamos a encontrar un espacio."
        />
      )}
      {data && first && last && (
        <div className="w-fit max-w-full rounded-2xl border bg-white p-3 shadow-sm sm:p-4">
          <Calendar
            mode="single"
            selected={selected ? toDate(selected) : undefined}
            defaultMonth={selected ? toDate(selected) : toDate(first)}
            startMonth={toDate(first)}
            endMonth={toDate(last)}
            disabled={(day) => !available.has(format(day, "yyyy-MM-dd"))}
            onSelect={(day) => day && onSelect(format(day, "yyyy-MM-dd"))}
          />
          <p className="flex items-center gap-2 px-2 pt-3 text-xs text-ink-500">
            <span className="size-3 rounded-full bg-brand-900" /> Seleccionado
            <span className="ml-3 text-ink-300 line-through">12</span> Sin horarios
          </p>
        </div>
      )}
    </section>
  );
}

/* Paso 4 -------------------------------------------------------------------- */

function TimeStep({
  treatmentId,
  professionalId,
  date,
  selected,
  onSelect,
  onBack,
}: {
  treatmentId: string;
  professionalId: string;
  date: string;
  selected: WizardSlot | null;
  onSelect: (slot: WizardSlot) => void;
  onBack: () => void;
}) {
  const url = `/api/availability?treatmentId=${treatmentId}&professionalId=${professionalId}&date=${date}`;
  const { data, error, loading, reload } = useAvailability<{ slots: WizardSlot[] }>(url);
  const groups = useMemo(() => {
    const slots = data?.slots ?? [];
    return [
      { label: "Mañana", items: slots.filter((s) => s.time < "12:00") },
      { label: "Tarde", items: slots.filter((s) => s.time >= "12:00") },
    ].filter((g) => g.items.length > 0);
  }, [data]);

  return (
    <section>
      <StepHeader
        title="Elegí el horario"
        subtitle={formatLocalDateString(date)}
        onBack={onBack}
      />
      {loading && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="h-12 rounded-xl" />
          ))}
        </div>
      )}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && groups.length === 0 && (
        <EmptyBox title="Se ocuparon los horarios de este día" text="Elegí otro día, por favor." action={<Button variant="outline" onClick={onBack}>Elegir otro día</Button>} />
      )}
      <div className="space-y-6">
        {groups.map((g) => (
          <div key={g.label} className="space-y-3">
            <h3 className="font-sans text-xs font-semibold tracking-[0.18em] text-brand-500 uppercase">{g.label}</h3>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {g.items.map((s) => (
                <li key={s.start}>
                  <button
                    type="button"
                    onClick={() => onSelect(s)}
                    aria-pressed={selected?.start === s.start}
                    className={cn(
                      "h-12 w-full cursor-pointer rounded-xl border bg-white text-base font-semibold text-brand-900 tabular-nums transition-all hover:border-brand-400 hover:bg-brand-50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                      selected?.start === s.start && "border-brand-900 bg-brand-900 text-white hover:bg-brand-800",
                    )}
                  >
                    {s.time}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

/* Resumen ------------------------------------------------------------------- */

function Summary({
  treatment,
  professional,
  date,
  time,
  onEdit,
}: {
  treatment: WizardTreatment | null;
  professional: string | null;
  date: string | null;
  time: string | null;
  onEdit: (step: Step) => void;
}) {
  if (!treatment) return null;
  const rows: { label: string; value: string; step: Step }[] = [
    { label: "Tratamiento", value: treatment.name, step: 0 },
    ...(professional ? [{ label: "Profesional", value: professional, step: 1 as Step }] : []),
    ...(date
      ? [{ label: "Fecha", value: formatLocalDateString(date), step: 2 as Step }]
      : []),
    ...(time ? [{ label: "Hora", value: time, step: 3 as Step }] : []),
  ];
  return (
    <aside className="h-fit rounded-2xl border bg-brand-50/60 p-5 lg:sticky lg:top-28" aria-label="Resumen de tu reserva">
      <h2 className="mb-4 font-sans text-sm font-semibold tracking-wider text-brand-900 uppercase">Tu reserva</h2>
      <dl className="space-y-3 text-sm">
        {rows.map((r) => (
          <div key={r.label} className="flex items-start justify-between gap-3">
            <div>
              <dt className="text-ink-500">{r.label}</dt>
              <dd className="font-medium text-brand-900">{r.value}</dd>
            </div>
            {!(r.step === 1 && treatment.professionals.length < 2) && (
              <button type="button" onClick={() => onEdit(r.step)} className="cursor-pointer text-xs font-medium text-brand-600 hover:underline">
                Cambiar
              </button>
            )}
          </div>
        ))}
        <div className="flex justify-between border-t border-brand-100 pt-3">
          <dt className="text-ink-500">Duración</dt>
          <dd className="font-medium text-brand-900">{formatDuration(treatment.durationMinutes)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-500">Precio</dt>
          <dd className="text-lg font-semibold text-brand-900">{formatPrice(treatment.price)}</dd>
        </div>
      </dl>
      <p className="mt-4 text-xs text-ink-500">El pago se realiza en la clínica el día de tu cita.</p>
    </aside>
  );
}

function ErrorBox({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-orange-200 bg-orange-50 p-5 text-orange-900">
      <p>{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Reintentar
      </Button>
    </div>
  );
}

function EmptyBox({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-brand-50/50 px-6 py-12 text-center">
      <CalendarX2 className="size-10 text-brand-300" />
      <p className="font-medium text-brand-900">{title}</p>
      <p className="max-w-sm text-sm text-ink-500">{text}</p>
      {action}
    </div>
  );
}
