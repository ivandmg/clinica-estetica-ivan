import "server-only";
import { createSessionClient } from "@/lib/supabase/server";
import { addDays, localToUtc, toLocalDate } from "@/lib/time";
import type { Booking, Professional } from "@/lib/types";

/** Lecturas del panel (con la sesión del manager; RLS exige que sea admin). */

export type AdminBooking = Booking & {
  professional: { id: string; name: string; color: string } | null;
};

const SELECT = "*, professional:professionals ( id, name, color )";

export async function listBookingsBetween(fromIso: string, toIso: string): Promise<AdminBooking[]> {
  const db = await createSessionClient();
  const { data, error } = await db
    .from("bookings")
    .select(SELECT)
    .gte("starts_at", fromIso)
    .lt("starts_at", toIso)
    .order("starts_at");
  if (error) throw error;
  return (data ?? []) as AdminBooking[];
}

export async function getAllProfessionals(): Promise<Professional[]> {
  const db = await createSessionClient();
  const { data, error } = await db.from("professionals").select("*").order("sort_order").order("name");
  if (error) throw error;
  return data ?? [];
}

export async function getDashboardData(now = new Date()) {
  const db = await createSessionClient();
  const today = toLocalDate(now);
  const monthStart = `${today.slice(0, 8)}01`;
  const nextMonth = (() => {
    const [y, m] = today.split("-").map(Number);
    return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  })();

  const [todayBookings, upcoming, month, professionals, failedEmails, google] = await Promise.all([
    listBookingsBetween(localToUtc(today, "00:00").toISOString(), localToUtc(addDays(today, 1), "00:00").toISOString()),
    listBookingsBetween(localToUtc(addDays(today, 1), "00:00").toISOString(), localToUtc(addDays(today, 8), "00:00").toISOString()),
    db
      .from("bookings")
      .select("status, price, treatment_name")
      .gte("starts_at", localToUtc(monthStart, "00:00").toISOString())
      .lt("starts_at", localToUtc(nextMonth, "00:00").toISOString()),
    getAllProfessionals(),
    db.from("email_logs").select("id", { count: "exact", head: true }).eq("status", "failed"),
    import("@/lib/google/oauth").then((m) => m.getGoogleConnection()),
  ]);

  const monthRows = month.data ?? [];
  const active = monthRows.filter((b) => b.status !== "cancelled");
  const byTreatment = new Map<string, number>();
  for (const b of active) byTreatment.set(b.treatment_name, (byTreatment.get(b.treatment_name) ?? 0) + 1);

  return {
    today,
    professionals: professionals.filter((p) => p.is_active),
    todayBookings: todayBookings.filter((b) => b.status !== "cancelled"),
    upcoming: upcoming.filter((b) => b.status === "confirmed"),
    month: {
      total: active.length,
      confirmed: monthRows.filter((b) => b.status === "confirmed").length,
      completed: monthRows.filter((b) => b.status === "completed").length,
      cancelled: monthRows.filter((b) => b.status === "cancelled").length,
      noShow: monthRows.filter((b) => b.status === "no_show").length,
      revenue: active
        .filter((b) => b.status !== "no_show")
        .reduce((sum, b) => sum + (b.price === null ? 0 : Number(b.price)), 0),
    },
    topTreatments: [...byTreatment.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
    failedEmails: failedEmails.count ?? 0,
    google,
  };
}

export interface BookingFilters {
  professional?: string;
  status?: string;
  q?: string;
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
  page?: number;
}

export const PAGE_SIZE = 50;

/** Lista filtrada (vista lista y exportación CSV). */
export async function searchBookings(filters: BookingFilters, limit = PAGE_SIZE) {
  const db = await createSessionClient();
  let q = db.from("bookings").select(SELECT, { count: "exact" });
  if (filters.professional) q = q.eq("professional_id", filters.professional);
  if (filters.status) q = q.eq("status", filters.status);
  if (filters.from) q = q.gte("starts_at", localToUtc(filters.from, "00:00").toISOString());
  if (filters.to) q = q.lt("starts_at", localToUtc(addDays(filters.to, 1), "00:00").toISOString());
  if (filters.q) {
    const term = filters.q.replace(/[%,()"\\]/g, " ").trim();
    if (term) {
      q = q.or(
        `customer_name.ilike.%${term}%,customer_phone.ilike.%${term}%,customer_email.ilike.%${term}%,code.ilike.%${term}%,treatment_name.ilike.%${term}%`,
      );
    }
  }
  const page = Math.max(1, filters.page ?? 1);
  const { data, count, error } = await q
    .order("starts_at", { ascending: false })
    .range((page - 1) * limit, page * limit - 1);
  if (error) throw error;
  return { rows: (data ?? []) as AdminBooking[], total: count ?? 0, page };
}

export async function getAdminBooking(id: string) {
  const db = await createSessionClient();
  const { data, error } = await db
    .from("bookings")
    .select(`${SELECT}, treatment:treatments ( id, slug )`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as (AdminBooking & { treatment: { id: string; slug: string } | null }) | null;
}

export async function getEmailLogsForBooking(id: string) {
  const db = await createSessionClient();
  const { data } = await db
    .from("email_logs")
    .select("id, type, recipient, status, error, created_at")
    .eq("booking_id", id)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function getAllTreatmentsForAdmin() {
  const db = await createSessionClient();
  const { data, error } = await db
    .from("treatments")
    .select("id, name, duration_minutes, price, is_visible, treatment_professionals ( professional_id )")
    .order("name");
  if (error) throw error;
  return (data ?? []).map((t) => ({
    id: t.id as string,
    name: t.name as string,
    durationMinutes: t.duration_minutes as number,
    price: t.price === null ? null : Number(t.price),
    isVisible: t.is_visible as boolean,
    professionalIds: (t.treatment_professionals as { professional_id: string }[]).map((x) => x.professional_id),
  }));
}
