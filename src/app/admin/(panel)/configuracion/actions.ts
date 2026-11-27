"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction, refreshPublic } from "@/lib/admin/action";
import { createSessionClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { bookingRulesSchema, businessSchema, contentSchema } from "@/lib/validation/settings";
import { disconnectGoogle, getGoogleConnection } from "@/lib/google/oauth";
import { getEmailProvider } from "@/lib/email/provider";
import { siteConfig } from "@/lib/config/site";

const check = ({ error }: { error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
};

async function updateSettings(values: Record<string, unknown>) {
  const db = await createSessionClient();
  check(await db.from("settings").update(values).eq("id", 1));
  refreshPublic("settings");
  revalidatePath("/admin", "layout");
}

export async function saveBusinessAction(input: unknown) {
  return adminAction(async () => {
    const business = businessSchema.parse(input);
    if (business.whatsapp && !/^\d{8,15}$/.test(business.whatsapp)) throw new Error("WhatsApp: solo números con código de país (ej.: 59165060795).");
    await updateSettings({ business });
  }, "Datos del negocio guardados");
}

export async function saveContentAction(input: unknown) {
  return adminAction(async () => {
    await updateSettings({ content: contentSchema.parse(input) });
  }, "Textos guardados");
}

export async function saveRulesAction(input: unknown) {
  return adminAction(async () => {
    const parsed = bookingRulesSchema.safeParse(input);
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Valores inválidos");
    await updateSettings(parsed.data);
  }, "Reglas de reserva guardadas");
}

/* Testimonios y preguntas frecuentes ----------------------------------------- */

const testimonialSchema = z.object({
  author_name: z.string().trim().min(2).max(80),
  author_detail: z.string().trim().max(120),
  content: z.string().trim().min(10, "Escribí el testimonio").max(800),
  rating: z.number().int().min(1).max(5),
  is_visible: z.boolean(),
});
const faqSchema = z.object({
  question: z.string().trim().min(5, "Escribí la pregunta").max(200),
  answer: z.string().trim().min(5, "Escribí la respuesta").max(2000),
  is_visible: z.boolean(),
});

type ContentTable = "testimonials" | "faqs";

export async function saveContentItemAction(table: ContentTable, id: string | null, input: unknown) {
  return adminAction(async () => {
    const t = z.enum(["testimonials", "faqs"]).parse(table);
    const parsed = (t === "testimonials" ? testimonialSchema : faqSchema).safeParse(input);
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Datos inválidos");
    const db = await createSessionClient();
    if (id) check(await db.from(t).update(parsed.data).eq("id", z.uuid().parse(id)));
    else {
      const { data: last } = await db.from(t).select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
      check(await db.from(t).insert({ ...parsed.data, sort_order: (last?.sort_order ?? 0) + 1 }));
    }
    refreshPublic("content");
    revalidatePath("/admin/configuracion");
  }, "Guardado");
}

export async function deleteContentItemAction(table: ContentTable, id: string) {
  return adminAction(async () => {
    const db = await createSessionClient();
    check(await db.from(z.enum(["testimonials", "faqs"]).parse(table)).delete().eq("id", z.uuid().parse(id)));
    refreshPublic("content");
    revalidatePath("/admin/configuracion");
  }, "Eliminado");
}

export async function reorderContentAction(table: ContentTable, ids: string[]) {
  return adminAction(async () => {
    const t = z.enum(["testimonials", "faqs"]).parse(table);
    const db = await createSessionClient();
    await Promise.all(z.array(z.uuid()).parse(ids).map((id, i) => db.from(t).update({ sort_order: i + 1 }).eq("id", id).then(check)));
    refreshPublic("content");
  }, "Orden guardado");
}

/* Google ---------------------------------------------------------------------- */

export async function disconnectGoogleAction() {
  return adminAction(async () => {
    await disconnectGoogle();
    revalidatePath("/admin", "layout");
  }, "Google desconectado");
}

/** Envía un correo de prueba al manager para verificar la configuración. */
export async function sendTestEmailAction() {
  return adminAction(async () => {
    const to = process.env.MANAGER_EMAIL || siteConfig.managerEmail;
    const google = await getGoogleConnection();
    const db = createAdminClient();
    const subject = "✅ Prueba de correo · panel de la clínica";
    try {
      await getEmailProvider().send({
        to,
        subject,
        text: "Si recibís este correo, el envío de notificaciones funciona correctamente.",
        html: `<p style="font-family:Arial,sans-serif">Si recibís este correo, el envío de notificaciones funciona correctamente.${google ? ` Cuenta conectada: <b>${google.accountEmail}</b>.` : ""}</p>`,
      });
      await db.from("email_logs").insert({ type: "test", recipient: to, subject, status: "sent", attempts: 1, last_attempt_at: new Date().toISOString() });
    } catch (error) {
      await db.from("email_logs").insert({ type: "test", recipient: to, subject, status: "failed", error: (error as Error).message.slice(0, 1000), attempts: 1, last_attempt_at: new Date().toISOString() });
      throw error;
    }
    return { to };
  }, "Correo de prueba enviado. Revisá tu bandeja.");
}
