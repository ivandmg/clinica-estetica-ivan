import { z } from "zod";

// Sin eval/new Function: compatible con la política de seguridad (CSP) del sitio.
z.config({ jitless: true });
import { siteConfig } from "@/lib/config/site";

/**
 * Celular de Bolivia: 8 dígitos que empiezan con 6 o 7 (se acepta con o sin +591,
 * espacios o guiones). Se guarda como "+591XXXXXXXX".
 */
export function normalizeBolivianMobile(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  const cc = siteConfig.phoneCountryCode;
  if (digits.startsWith("00" + cc)) digits = digits.slice(2 + cc.length);
  else if (digits.startsWith(cc) && digits.length === cc.length + 8) digits = digits.slice(cc.length);
  return /^[67]\d{7}$/.test(digits) ? `+${cc}${digits}` : null;
}

export const phoneSchema = z
  .string()
  .trim()
  .min(1, "Ingresá tu celular")
  .transform((v, ctx) => {
    const normalized = normalizeBolivianMobile(v);
    if (!normalized) {
      ctx.addIssue({
        code: "custom",
        message: "Ingresá un celular de Bolivia válido (8 dígitos, empieza con 6 o 7)",
      });
      return z.NEVER;
    }
    return normalized;
  });

export const customerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Ingresá tu nombre completo")
    .max(120, "El nombre es demasiado largo")
    .refine((v) => v.split(/\s+/).length >= 2, "Ingresá nombre y apellido"),
  phone: phoneSchema,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Ingresá tu correo")
    .max(160)
    .pipe(z.email("Ingresá un correo válido")),
  note: z
    .string()
    .trim()
    .max(500, "Máximo 500 caracteres")
    .optional()
    .transform((v) => v || null),
});

/** Formulario público de reserva (se valida igual en el navegador y en el servidor). */
export const bookingRequestSchema = customerSchema.extend({
  treatmentId: z.uuid("Elegí un tratamiento"),
  professionalId: z.union([z.uuid(), z.literal("any")]),
  start: z.iso.datetime({ offset: true, message: "Elegí un horario" }),
  acceptPolicy: z.literal(true, { message: "Tenés que aceptar la política de cancelación" }),
  /** Honeypot: campo invisible que solo completan los bots */
  website: z.string().max(0).optional().default(""),
});

export type BookingRequestInput = z.input<typeof bookingRequestSchema>;
export type BookingRequest = z.output<typeof bookingRequestSchema>;

export const availabilityQuerySchema = z.object({
  treatmentId: z.uuid(),
  professionalId: z.union([z.uuid(), z.literal("any")]).default("any"),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});
