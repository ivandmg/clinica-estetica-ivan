"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction, refreshPublic } from "@/lib/admin/action";
import { createSessionClient } from "@/lib/supabase/server";
import { categorySchema, treatmentSchema, type TreatmentInput } from "@/lib/validation/catalog";

const done = () => {
  refreshPublic("catalog", "team");
  revalidatePath("/admin/catalogo", "layout");
};

const check = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
  return data;
};

export async function saveTreatmentAction(id: string | null, input: TreatmentInput) {
  return adminAction(async () => {
    const parsed = treatmentSchema.safeParse(input);
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Datos inválidos");
    const { professional_ids, ...values } = parsed.data;
    const db = await createSessionClient();

    let treatmentId = id;
    if (treatmentId) {
      check(await db.from("treatments").update(values).eq("id", treatmentId));
    } else {
      const { data: last } = await db
        .from("treatments")
        .select("sort_order")
        .eq("category_id", values.category_id)
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle();
      const created = check(
        await db.from("treatments").insert({ ...values, sort_order: (last?.sort_order ?? 0) + 1 }).select("id").single(),
      );
      treatmentId = created!.id;
    }
    check(await db.from("treatment_professionals").delete().eq("treatment_id", treatmentId!));
    if (professional_ids.length) {
      check(
        await db
          .from("treatment_professionals")
          .insert(professional_ids.map((professional_id) => ({ treatment_id: treatmentId!, professional_id }))),
      );
    }
    done();
    return { id: treatmentId! };
  }, "Tratamiento guardado");
}

export async function toggleTreatmentAction(id: string, field: "is_visible" | "is_featured", value: boolean) {
  return adminAction(async () => {
    const db = await createSessionClient();
    check(await db.from("treatments").update({ [z.enum(["is_visible", "is_featured"]).parse(field)]: value }).eq("id", z.uuid().parse(id)));
    done();
  });
}

export async function deleteTreatmentAction(id: string) {
  return adminAction(async () => {
    const db = await createSessionClient();
    check(await db.from("treatments").delete().eq("id", z.uuid().parse(id)));
    done();
  }, "Tratamiento eliminado");
}

/** Guarda el orden después de arrastrar y soltar. */
export async function reorderAction(table: "treatments" | "categories" | "professionals", ids: string[]) {
  return adminAction(async () => {
    const t = z.enum(["treatments", "categories", "professionals"]).parse(table);
    const list = z.array(z.uuid()).max(500).parse(ids);
    const db = await createSessionClient();
    await Promise.all(list.map((id, i) => db.from(t).update({ sort_order: i + 1 }).eq("id", id).then(check)));
    done();
  }, "Orden guardado");
}

export async function saveCategoryAction(id: string | null, input: z.input<typeof categorySchema>) {
  return adminAction(async () => {
    const parsed = categorySchema.safeParse(input);
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Datos inválidos");
    const db = await createSessionClient();
    if (id) check(await db.from("categories").update(parsed.data).eq("id", id));
    else {
      const { data: last } = await db.from("categories").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
      check(await db.from("categories").insert({ ...parsed.data, sort_order: (last?.sort_order ?? 0) + 1 }));
    }
    done();
  }, "Categoría guardada");
}

export async function deleteCategoryAction(id: string) {
  return adminAction(async () => {
    const db = await createSessionClient();
    const { count } = await db.from("treatments").select("id", { count: "exact", head: true }).eq("category_id", id);
    if (count) throw new Error("La categoría tiene tratamientos. Movelos o borralos primero.");
    check(await db.from("categories").delete().eq("id", z.uuid().parse(id)));
    done();
  }, "Categoría eliminada");
}
