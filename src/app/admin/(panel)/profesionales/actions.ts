"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction, refreshPublic } from "@/lib/admin/action";
import { createSessionClient } from "@/lib/supabase/server";
import { professionalSchema, type ProfessionalInput } from "@/lib/validation/catalog";

const check = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
  return data;
};

export async function saveProfessionalAction(id: string | null, input: ProfessionalInput) {
  return adminAction(async () => {
    const parsed = professionalSchema.safeParse(input);
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Datos inválidos");
    const { treatment_ids, ...values } = parsed.data;
    const db = await createSessionClient();
    let proId = id;
    if (proId) check(await db.from("professionals").update(values).eq("id", proId));
    else {
      const { data: last } = await db.from("professionals").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
      const created = check(await db.from("professionals").insert({ ...values, sort_order: (last?.sort_order ?? 0) + 1 }).select("id").single());
      proId = created!.id;
      // Horario inicial: copia del primer profesional (se edita en Disponibilidad)
      const { data: other } = await db.from("professionals").select("id").neq("id", proId).order("sort_order").limit(1).maybeSingle();
      if (other) {
        const { data: rules } = await db.from("availability_rules").select("weekday, start_time, end_time").eq("professional_id", other.id);
        if (rules?.length) await db.from("availability_rules").insert(rules.map((r) => ({ ...r, professional_id: proId! })));
      }
    }
    check(await db.from("treatment_professionals").delete().eq("professional_id", proId!));
    if (treatment_ids.length) {
      check(await db.from("treatment_professionals").insert(treatment_ids.map((treatment_id) => ({ treatment_id, professional_id: proId! }))));
    }
    refreshPublic("team", "catalog");
    revalidatePath("/admin", "layout");
    return { id: proId! };
  }, "Profesional guardado");
}

export async function deleteProfessionalAction(id: string) {
  return adminAction(async () => {
    const db = await createSessionClient();
    check(await db.from("professionals").delete().eq("id", z.uuid().parse(id)));
    refreshPublic("team", "catalog");
    revalidatePath("/admin", "layout");
  }, "Profesional eliminado");
}
