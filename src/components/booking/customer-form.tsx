"use client";

import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, CalendarCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createBookingAction, type CreateBookingResult } from "@/app/(public)/reservar/actions";
import { customerSchema } from "@/lib/validation/booking";

const formSchema = customerSchema.extend({
  acceptPolicy: z.boolean().refine((v) => v, "Tenés que aceptar la política de cancelación"),
  website: z.string().optional(),
});
type FormInput = z.input<typeof formSchema>;
type FormOutput = z.output<typeof formSchema>;

export function CustomerForm({
  treatmentId,
  professionalId,
  start,
  cancellationPolicy,
  onBack,
  onConfirmed,
  onSlotTaken,
}: {
  treatmentId: string;
  professionalId: string;
  start: string;
  cancellationPolicy: string;
  onBack: () => void;
  onConfirmed: (result: Extract<CreateBookingResult, { ok: true }>) => void;
  onSlotTaken: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", phone: "", email: "", note: "", acceptPolicy: false, website: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await createBookingAction({
        treatmentId,
        professionalId,
        start,
        name: values.name,
        phone: values.phone,
        email: values.email,
        note: values.note ?? "",
        acceptPolicy: values.acceptPolicy as true,
        website: values.website ?? "",
      });
      if (result.ok) {
        onConfirmed(result);
        return;
      }
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          if (field in formSchema.shape) setError(field as keyof FormInput, { message: messages[0] });
        }
      }
      if (result.code === "SLOT_TAKEN") {
        toast.error(result.error);
        onSlotTaken();
        return;
      }
      setServerError(result.error);
    });
  });

  return (
    <section>
      <div className="mb-6 space-y-2">
        <button
          type="button"
          onClick={onBack}
          className="-ml-1 inline-flex cursor-pointer items-center gap-1 rounded-full px-1 py-1 text-sm font-medium text-brand-700 hover:text-brand-900"
        >
          <ArrowLeft className="size-4" /> Volver
        </button>
        <h2 className="text-3xl font-semibold">Tus datos</h2>
        <p className="text-ink-500">Te enviamos la confirmación por correo. Tus datos solo se usan para tu atención.</p>
      </div>

      <form onSubmit={onSubmit} noValidate className="max-w-xl space-y-5">
        <Field id="name" label="Nombre completo" error={errors.name?.message}>
          <Input id="name" autoComplete="name" placeholder="Ej.: María Fernández" aria-invalid={!!errors.name} {...register("name")} />
        </Field>

        <Field
          id="phone"
          label="Celular / WhatsApp"
          hint="8 dígitos, sin el +591"
          error={errors.phone?.message}
        >
          <div className="flex">
            <span className="inline-flex shrink-0 items-center rounded-l-lg border border-r-0 border-input bg-brand-50 px-3 text-sm whitespace-nowrap text-ink-600">
              +591
            </span>
            <Input
              id="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="70000000"
              className="rounded-l-none"
              aria-invalid={!!errors.phone}
              {...register("phone")}
            />
          </div>
        </Field>

        <Field id="email" label="Correo electrónico" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="tucorreo@gmail.com"
            aria-invalid={!!errors.email}
            {...register("email")}
          />
        </Field>

        <Field id="note" label="Nota (opcional)" hint="¿Algo que debamos saber? Alergias, dudas…" error={errors.note?.message}>
          <Textarea id="note" rows={3} maxLength={500} aria-invalid={!!errors.note} {...register("note")} />
        </Field>

        {/* Honeypot anti-spam: invisible para personas */}
        <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label htmlFor="website">No completar este campo</label>
          <input id="website" type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
        </div>

        <div className="space-y-3 rounded-2xl border bg-brand-50/60 p-4">
          <p className="text-sm font-semibold text-brand-900">Política de cancelación</p>
          <p className="text-sm leading-relaxed text-ink-600">{cancellationPolicy}</p>
          <div className="flex items-start gap-3 pt-1">
            <Controller
              control={control}
              name="acceptPolicy"
              render={({ field }) => (
                <Checkbox
                  id="acceptPolicy"
                  checked={field.value}
                  onCheckedChange={(v) => field.onChange(v === true)}
                  onBlur={field.onBlur}
                  aria-invalid={!!errors.acceptPolicy}
                />
              )}
            />
            <Label htmlFor="acceptPolicy" className="leading-snug font-normal text-ink-700">
              Acepto la política de cancelación y el uso de mis datos para gestionar mi cita.
            </Label>
          </div>
          {errors.acceptPolicy && <p className="text-sm text-destructive">{errors.acceptPolicy.message}</p>}
        </div>

        {serverError && (
          <p role="alert" className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-900">
            {serverError}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <CalendarCheck />}
          {pending ? "Confirmando…" : "Confirmar reserva"}
        </Button>
      </form>
    </section>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-ink-500">{hint}</p>
      )}
    </div>
  );
}
