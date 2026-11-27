/**
 * ⭐ MOTOR DE DISPONIBILIDAD (funciones puras, sin base de datos)
 *
 * Calcula los horarios libres de un profesional para una fecha según:
 *   - su horario semanal (varios bloques por día),
 *   - bloqueos (feriados, vacaciones, almuerzo),
 *   - citas existentes (incluido el intervalo entre citas),
 *   - la duración del tratamiento,
 *   - la anticipación mínima y máxima,
 *   - el intervalo de los horarios ofrecidos (cada 30 min).
 *
 * La misma regla de choque que usa la base de datos (exclusion constraint):
 *   una cita ocupa [inicio, fin + intervalo).
 */
import { addDays, localToUtc, timeToMinutes, toLocalDate, weekdayOf, minutesToTime } from "@/lib/time";

export interface RuleInput {
  weekday: number;
  start_time: string;
  end_time: string;
}

export interface RangeInput {
  start: Date;
  end: Date;
}

export interface EngineSettings {
  bufferMinutes: number;
  slotIntervalMinutes: number;
  minAdvanceMinutes: number;
  maxAdvanceDays: number;
}

export interface ProfessionalDayInput {
  date: string; // "YYYY-MM-DD" en hora local
  durationMinutes: number;
  rules: RuleInput[];
  /** Bloqueos que afectan a este profesional (propios o generales) */
  blocks: RangeInput[];
  /** Citas activas del profesional: start = inicio, end = blocked_until (fin + intervalo) */
  bookings: RangeInput[];
  settings: EngineSettings;
  now: Date;
  timeZone?: string;
}

export interface Slot {
  start: Date;
  end: Date;
}

const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) =>
  aStart < bEnd && bStart < aEnd;

/** ¿La fecha está dentro de la ventana de reservas (hoy … hoy + máx. días)? */
export function isDateBookable(date: string, now: Date, maxAdvanceDays: number, tz?: string) {
  const today = toLocalDate(now, tz);
  return date >= today && date <= addDays(today, maxAdvanceDays);
}

export function getProfessionalSlots(input: ProfessionalDayInput): Slot[] {
  const { date, durationMinutes, settings, now, timeZone } = input;
  if (durationMinutes <= 0) return [];
  if (!isDateBookable(date, now, settings.maxAdvanceDays, timeZone)) return [];

  const weekday = weekdayOf(date);
  const earliest = now.getTime() + settings.minAdvanceMinutes * 60_000;
  const step = Math.max(5, settings.slotIntervalMinutes);
  const durationMs = durationMinutes * 60_000;
  const bufferMs = settings.bufferMinutes * 60_000;

  const slots: Slot[] = [];
  const seen = new Set<number>();
  const rules = input.rules
    .filter((r) => r.weekday === weekday)
    .sort((a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time));

  for (const rule of rules) {
    const ruleStart = timeToMinutes(rule.start_time);
    const ruleEnd = timeToMinutes(rule.end_time);
    // Primer horario alineado al intervalo (ej. :00 y :30) dentro del bloque
    const first = Math.ceil(ruleStart / step) * step;

    for (let m = first; m + durationMinutes <= ruleEnd; m += step) {
      const start = localToUtc(date, minutesToTime(m), timeZone);
      const s = start.getTime();
      if (s < earliest || seen.has(s)) continue;
      const e = s + durationMs;

      const blocked = input.blocks.some((b) => overlaps(s, e, b.start.getTime(), b.end.getTime()));
      if (blocked) continue;

      const busy = input.bookings.some((b) =>
        overlaps(s, e + bufferMs, b.start.getTime(), b.end.getTime()),
      );
      if (busy) continue;

      seen.add(s);
      slots.push({ start, end: new Date(e) });
    }
  }
  return slots.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export interface MergedSlot {
  start: Date;
  end: Date;
  professionalIds: string[];
}

/** Junta los horarios de varios profesionales ("Cualquier profesional disponible"). */
export function mergeSlots(byProfessional: Record<string, Slot[]>): MergedSlot[] {
  const map = new Map<number, MergedSlot>();
  for (const [professionalId, slots] of Object.entries(byProfessional)) {
    for (const slot of slots) {
      const key = slot.start.getTime();
      const existing = map.get(key);
      if (existing) existing.professionalIds.push(professionalId);
      else map.set(key, { start: slot.start, end: slot.end, professionalIds: [professionalId] });
    }
  }
  return [...map.values()].sort((a, b) => a.start.getTime() - b.start.getTime());
}

/**
 * Elige profesional para "Cualquier profesional": el que tenga menos citas
 * ese día; a igualdad, el primero según el orden del equipo.
 */
export function pickProfessional(
  candidates: string[],
  bookingsCountByProfessional: Record<string, number>,
  order: string[],
): string | null {
  if (candidates.length === 0) return null;
  return [...candidates].sort((a, b) => {
    const diff = (bookingsCountByProfessional[a] ?? 0) - (bookingsCountByProfessional[b] ?? 0);
    if (diff !== 0) return diff;
    return order.indexOf(a) - order.indexOf(b);
  })[0];
}
