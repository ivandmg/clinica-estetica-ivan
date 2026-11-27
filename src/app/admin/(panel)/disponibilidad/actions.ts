"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/admin/action";
import { createSessionClient } from "@/lib/supabase/server";
import { getBookingRules, getSlotsForDate } from "@/lib/availability/service";
import { localToUtc, addDays, timeToMinutes, toLocalTime } from "@/lib/time";

const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Hora inválida");
const ruleSchema = z.object({ weekday: z.number().int().min(0).max(6), start_time: time, end_time: time });

export async function saveWeeklyScheduleAction(professionalId: string, rules: z.input<typeof ruleSchema>[]) {
  return adminAction(async () => {
    const list = z.array(ruleSchema).max(50).parse(rules);
    for (const r of list) {
      if (timeToMinutes(r.end_time) <= timeToMinutes(r.start_time)) throw new Error("Cada bloque debe terminar después de empezar.");
    }
    for (let d = 0; d < 7; d++) {
      const day = list.filter((r) => r.weekday === d).sort((a, b) => a.start_time.localeCompare(b.start_time));
      for (let i = 1; i < day.length; i++) {
        if (timeToMinutes(day[i].start_time) < timeToMinutes(day[i - 1].end_time)) {
          throw new Error("Hay bloques que se superponen el mismo día.");
        }
      }
    }
    const db = await createSessionClient();
    const { error } = await db.rpc("replace_availability_rules", { p_professional_id: z.uuid().parse(professionalId), p_rules: list });
    if (error) throw new Error(error.message);
    revalidatePath("/admin/disponibilidad");
  }, "Horario guardado");
}

const blockSchema = z.object({
  professionalId: z.union([z.uuid(), z.literal("all")]),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  allDay: z.boolean(),
  startTime: time.optional(),
  endTime: time.optional(),
  reason: z.string().trim().max(200),
});

export async function addBlockAction(input: z.input<typeof blockSchema>) {
  return adminAction(async () => {
    const b = blockSchema.parse(input);
    if (b.toDate < b.fromDate) throw new Error("La fecha final debe ser igual o posterior a la inicial.");
    let starts: Date;
    let ends: Date;
    if (b.allDay) {
      starts = localToUtc(b.fromDate, "00:00");
      ends = localToUtc(addDays(b.toDate, 1), "00:00");
    } else {
      if (!b.startTime || !b.endTime || b.endTime <= b.startTime) throw new Error("Revisá las horas del bloqueo.");
      starts = localToUtc(b.fromDate, b.startTime);
      ends = localToUtc(b.fromDate, b.endTime);
    }
    const db = await createSessionClient();
    const { error } = await db.from("availability_blocks").insert({
      professional_id: b.professionalId === "all" ? null : b.professionalId,
      starts_at: starts.toISOString(),
      ends_at: ends.toISOString(),
      reason: b.reason,
    });
    if (error) throw new Error(error.message);
    // ¿Hay citas confirmadas que caen dentro del bloqueo? Avisamos (no se cancelan solas).
    let q = db
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("status", "confirmed")
      .lt("starts_at", ends.toISOString())
      .gt("ends_at", starts.toISOString());
    if (b.professionalId !== "all") q = q.eq("professional_id", b.professionalId);
    const { count } = await q;
    revalidatePath("/admin/disponibilidad");
    return { conflicts: count ?? 0 };
  }, "Bloqueo agregado");
}

export async function deleteBlockAction(id: string) {
  return adminAction(async () => {
    const db = await createSessionClient();
    const { error } = await db.from("availability_blocks").delete().eq("id", z.uuid().parse(id));
    if (error) throw new Error(error.message);
    revalidatePath("/admin/disponibilidad");
  }, "Bloqueo eliminado");
}

/** Vista previa: lo que verá el cliente (con anticipación mínima) para una fecha y duración. */
export async function previewSlotsAction(professionalId: string, date: string, durationMinutes: number) {
  return adminAction(async () => {
    const rules = await getBookingRules();
    const { slots } = await getSlotsForDate({
      professionalIds: [z.uuid().parse(professionalId)],
      durationMinutes: z.number().int().min(5).max(480).parse(durationMinutes),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(date),
      rules,
    });
    return slots.map((s) => toLocalTime(s.start));
  });
}
