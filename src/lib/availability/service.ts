import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseSettings, type BookingRules } from "@/lib/validation/settings";
import { addDays, dateRange, localToUtc, toLocalDate } from "@/lib/time";
import {
  getProfessionalSlots,
  mergeSlots,
  type EngineSettings,
  type MergedSlot,
  type RangeInput,
  type RuleInput,
} from "./engine";

/**
 * Datos frescos (sin caché) para calcular disponibilidad. Usa la service_role
 * porque necesita leer citas y bloqueos, que no son públicos. Solo devuelve
 * horarios, nunca datos de otros clientes.
 */

export interface BookableTreatment {
  id: string;
  slug: string;
  name: string;
  duration_minutes: number;
  price: number | null;
}

export interface BookableProfessional {
  id: string;
  name: string;
  title: string;
  photo_url: string | null;
  sort_order: number;
}

export async function getBookingRules(): Promise<BookingRules> {
  const { data, error } = await createAdminClient().from("settings").select("*").eq("id", 1).maybeSingle();
  if (error) throw error;
  return parseSettings(data).rules;
}

export const toEngineSettings = (r: BookingRules): EngineSettings => ({
  bufferMinutes: r.buffer_minutes,
  slotIntervalMinutes: r.slot_interval_minutes,
  minAdvanceMinutes: r.min_advance_minutes,
  maxAdvanceDays: r.max_advance_days,
});

/** Tratamiento visible + profesionales activos que lo realizan. */
export async function getBookableTreatment(
  treatmentId: string,
): Promise<{ treatment: BookableTreatment; professionals: BookableProfessional[] } | null> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("treatments")
    .select(
      `id, slug, name, duration_minutes, price, is_visible,
       category:categories!inner ( is_visible ),
       treatment_professionals ( professional:professionals ( id, name, title, photo_url, sort_order, is_active ) )`,
    )
    .eq("id", treatmentId)
    .maybeSingle();
  if (error) throw error;
  type Row = {
    id: string;
    slug: string;
    name: string;
    duration_minutes: number;
    price: number | string | null;
    is_visible: boolean;
    category: { is_visible: boolean };
    treatment_professionals: { professional: (BookableProfessional & { is_active: boolean }) | null }[];
  };
  const row = data as unknown as Row | null;
  if (!row || !row.is_visible || !row.category?.is_visible) return null;
  const professionals = row.treatment_professionals
    .map((tp) => tp.professional)
    .filter((p): p is BookableProfessional & { is_active: boolean } => !!p && p.is_active)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((p) => ({ id: p.id, name: p.name, title: p.title, photo_url: p.photo_url, sort_order: p.sort_order }));
  return {
    treatment: {
      id: row.id,
      slug: row.slug,
      name: row.name,
      duration_minutes: row.duration_minutes,
      price: row.price === null ? null : Number(row.price),
    },
    professionals,
  };
}

interface ScheduleData {
  rules: Record<string, RuleInput[]>;
  blocks: Record<string, RangeInput[]>;
  bookings: Record<string, RangeInput[]>;
  bookingCountByDay: Record<string, Record<string, number>>;
}

/** Carga horarios, bloqueos y citas de los profesionales en un rango de fechas locales. */
async function loadSchedule(
  professionalIds: string[],
  fromDate: string,
  toDate: string,
  excludeBookingId?: string,
): Promise<ScheduleData> {
  const db = createAdminClient();
  const rangeStart = localToUtc(fromDate, "00:00").toISOString();
  const rangeEnd = localToUtc(addDays(toDate, 1), "00:00").toISOString();

  let bookingsQuery = db
    .from("bookings")
    .select("id, professional_id, starts_at, blocked_until")
    .in("professional_id", professionalIds)
    .neq("status", "cancelled")
    .lt("starts_at", rangeEnd)
    .gt("blocked_until", rangeStart);
  if (excludeBookingId) bookingsQuery = bookingsQuery.neq("id", excludeBookingId);

  const [rulesRes, blocksRes, bookingsRes] = await Promise.all([
    db
      .from("availability_rules")
      .select("professional_id, weekday, start_time, end_time")
      .in("professional_id", professionalIds),
    db
      .from("availability_blocks")
      .select("professional_id, starts_at, ends_at")
      .or(`professional_id.is.null,professional_id.in.(${professionalIds.join(",")})`)
      .lt("starts_at", rangeEnd)
      .gt("ends_at", rangeStart),
    bookingsQuery,
  ]);
  if (rulesRes.error) throw rulesRes.error;
  if (blocksRes.error) throw blocksRes.error;
  if (bookingsRes.error) throw bookingsRes.error;

  const data: ScheduleData = { rules: {}, blocks: {}, bookings: {}, bookingCountByDay: {} };
  for (const id of professionalIds) {
    data.rules[id] = [];
    data.blocks[id] = [];
    data.bookings[id] = [];
  }
  for (const r of rulesRes.data) data.rules[r.professional_id]?.push(r);
  for (const b of blocksRes.data) {
    const range = { start: new Date(b.starts_at), end: new Date(b.ends_at) };
    const targets = b.professional_id ? [b.professional_id] : professionalIds;
    for (const id of targets) data.blocks[id]?.push(range);
  }
  for (const b of bookingsRes.data) {
    data.bookings[b.professional_id]?.push({ start: new Date(b.starts_at), end: new Date(b.blocked_until) });
    const day = toLocalDate(new Date(b.starts_at));
    data.bookingCountByDay[day] ??= {};
    data.bookingCountByDay[day][b.professional_id] =
      (data.bookingCountByDay[day][b.professional_id] ?? 0) + 1;
  }
  return data;
}

export interface SlotsResult {
  slots: MergedSlot[];
  bookingCountByProfessional: Record<string, number>;
}

/** Horarios libres de un día para uno o varios profesionales. */
export async function getSlotsForDate(params: {
  professionalIds: string[];
  durationMinutes: number;
  date: string;
  rules: BookingRules;
  now?: Date;
  /** Al reprogramar, ignorar la propia cita */
  excludeBookingId?: string;
  /** El manager puede ignorar la anticipación mínima */
  ignoreMinAdvance?: boolean;
}): Promise<SlotsResult> {
  const { professionalIds, durationMinutes, date, rules } = params;
  if (professionalIds.length === 0) return { slots: [], bookingCountByProfessional: {} };
  const now = params.now ?? new Date();
  const settings = toEngineSettings(rules);
  if (params.ignoreMinAdvance) settings.minAdvanceMinutes = 0;
  const schedule = await loadSchedule(professionalIds, date, date, params.excludeBookingId);
  const byProfessional = Object.fromEntries(
    professionalIds.map((id) => [
      id,
      getProfessionalSlots({
        date,
        durationMinutes,
        rules: schedule.rules[id],
        blocks: schedule.blocks[id],
        bookings: schedule.bookings[id],
        settings,
        now,
      }),
    ]),
  );
  return {
    slots: mergeSlots(byProfessional),
    bookingCountByProfessional: schedule.bookingCountByDay[date] ?? {},
  };
}

/** Días (desde hoy hasta la anticipación máxima) que tienen al menos un horario libre. */
export async function getAvailableDates(params: {
  professionalIds: string[];
  durationMinutes: number;
  rules: BookingRules;
  now?: Date;
}): Promise<string[]> {
  const { professionalIds, durationMinutes, rules } = params;
  if (professionalIds.length === 0) return [];
  const now = params.now ?? new Date();
  const settings = toEngineSettings(rules);
  const from = toLocalDate(now);
  const to = addDays(from, rules.max_advance_days);
  const schedule = await loadSchedule(professionalIds, from, to);
  return dateRange(from, to).filter((date) =>
    professionalIds.some(
      (id) =>
        getProfessionalSlots({
          date,
          durationMinutes,
          rules: schedule.rules[id],
          blocks: schedule.blocks[id],
          bookings: schedule.bookings[id],
          settings,
          now,
        }).length > 0,
    ),
  );
}
