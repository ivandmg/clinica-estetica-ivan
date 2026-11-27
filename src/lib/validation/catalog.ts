import { z } from "zod";

// Sin eval/new Function: compatible con la política de seguridad (CSP) del sitio.
z.config({ jitless: true });

const slug = z
  .string()
  .trim()
  .min(1, "Requerido")
  .max(80)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Solo minúsculas, números y guiones");

const imageUrl = z
  .union([z.url({ protocol: /^https?$/ }), z.string().regex(/^\/[^\s]*$/), z.literal("")])
  .nullable()
  .transform((v) => v || null);

export const treatmentSchema = z.object({
  name: z.string().trim().min(2, "Ingresá el nombre").max(120),
  slug,
  category_id: z.uuid("Elegí una categoría"),
  short_description: z.string().trim().max(300),
  description: z.string().trim().max(5000),
  benefits: z.array(z.string().trim().min(1).max(200)).max(12),
  recommended_sessions: z.string().trim().max(500),
  aftercare: z.string().trim().max(1500),
  duration_minutes: z.coerce.number().int().min(5, "Mínimo 5 minutos").max(480, "Máximo 8 horas"),
  price: z.coerce.number().min(0).max(1_000_000).nullable(),
  image_url: imageUrl,
  is_featured: z.boolean(),
  is_visible: z.boolean(),
  professional_ids: z.array(z.uuid()),
});
export type TreatmentInput = z.input<typeof treatmentSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Ingresá el nombre").max(80),
  slug,
  description: z.string().trim().max(300).nullable().optional(),
  is_visible: z.boolean(),
});

export const professionalSchema = z.object({
  name: z.string().trim().min(3, "Ingresá el nombre").max(120),
  slug,
  title: z.string().trim().max(120),
  bio: z.string().trim().max(1500),
  photo_url: imageUrl,
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Color inválido"),
  is_active: z.boolean(),
  treatment_ids: z.array(z.uuid()),
});
export type ProfessionalInput = z.input<typeof professionalSchema>;
