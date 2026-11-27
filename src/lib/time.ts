import { TZDate } from "@date-fns/tz";
import { siteConfig } from "@/lib/config/site";

/**
 * Utilidades de fecha/hora en la zona horaria del negocio (America/La_Paz).
 * Regla de oro: en la base todo es UTC (timestamptz); las fechas "locales" se
 * representan como texto "YYYY-MM-DD" y las horas como "HH:MM".
 */
export const TZ = siteConfig.timeZone;

const pad = (n: number) => String(n).padStart(2, "0");

/** "2026-11-10" + "09:30" (hora local) → instante UTC */
export function localToUtc(date: string, time: string, tz: string = TZ): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new Date(new TZDate(y, m - 1, d, hh, mm, 0, tz).getTime());
}

/** Instante → "YYYY-MM-DD" en la zona del negocio */
export function toLocalDate(instant: Date, tz: string = TZ): string {
  const z = new TZDate(instant.getTime(), tz);
  return `${z.getFullYear()}-${pad(z.getMonth() + 1)}-${pad(z.getDate())}`;
}

/** Instante → "HH:MM" en la zona del negocio */
export function toLocalTime(instant: Date, tz: string = TZ): string {
  const z = new TZDate(instant.getTime(), tz);
  return `${pad(z.getHours())}:${pad(z.getMinutes())}`;
}

/** Día de la semana de una fecha local "YYYY-MM-DD" (0 = domingo … 6 = sábado) */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Suma días a una fecha local "YYYY-MM-DD" */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Lista de fechas locales desde `from` hasta `to` inclusive */
export function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** "09:00:00" o "09:00" → minutos desde medianoche */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export const isValidLocalDate = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && addDays(s, 0) === s;
