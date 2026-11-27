import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Download, List, Plus, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BookingsCalendar } from "@/components/admin/bookings-calendar";
import { BookingDetail } from "@/components/admin/booking-detail";
import { BookingsFilters } from "@/components/admin/bookings-filters";
import { EmptyState, PageHeader, StatusBadge } from "@/components/admin/ui";
import {
  PAGE_SIZE,
  getAdminBooking,
  getAllProfessionals,
  getAllTreatmentsForAdmin,
  getEmailLogsForBooking,
  listBookingsBetween,
  searchBookings,
  type BookingFilters,
} from "@/lib/admin/queries";
import { formatDateMedium, formatPhone, formatPrice, formatTime } from "@/lib/format";
import { addDays, isValidLocalDate, localToUtc, toLocalDate, weekdayOf } from "@/lib/time";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Reservas" };

function calendarRange(date: string, mode: string): [string, string] {
  if (mode === "dia") return [date, addDays(date, 1)];
  if (mode === "mes") {
    const first = `${date.slice(0, 8)}01`;
    const start = addDays(first, -((weekdayOf(first) + 6) % 7));
    return [start, addDays(start, 42)];
  }
  const monday = addDays(date, -((weekdayOf(date) + 6) % 7));
  return [monday, addDays(monday, 7)];
}

export default async function BookingsPage({ searchParams }: PageProps<"/admin/reservas">) {
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const view = get("vista") === "lista" ? "lista" : "calendario";
  const today = toLocalDate(new Date());
  const date = get("fecha") && isValidLocalDate(get("fecha")!) ? get("fecha")! : today;
  const mode = ["dia", "semana", "mes"].includes(get("modo") ?? "") ? get("modo")! : "semana";
  const selectedId = get("id");

  const filters: BookingFilters = {
    professional: get("profesional"),
    status: get("estado"),
    q: get("q"),
    from: get("desde"),
    to: get("hasta"),
    page: Number(get("pagina") ?? 1) || 1,
  };

  const [professionals, treatments, selected] = await Promise.all([
    getAllProfessionals(),
    getAllTreatmentsForAdmin(),
    selectedId ? getAdminBooking(selectedId) : Promise.resolve(null),
  ]);
  const emails = selected ? await getEmailLogsForBooking(selected.id) : [];

  let calendarBookings: Awaited<ReturnType<typeof listBookingsBetween>> = [];
  let list: Awaited<ReturnType<typeof searchBookings>> | null = null;
  if (view === "calendario") {
    const [from, to] = calendarRange(date, mode);
    calendarBookings = (
      await listBookingsBetween(localToUtc(from, "00:00").toISOString(), localToUtc(to, "00:00").toISOString())
    ).filter((b) => get("canceladas") === "1" || b.status !== "cancelled");
  } else {
    list = await searchBookings(filters);
  }

  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string") p.set(k, v);
    for (const [k, v] of Object.entries(extra)) p.set(k, v);
    p.delete("id");
    return `?${p.toString()}`;
  };
  const csvQs = new URLSearchParams(
    Object.entries({ profesional: filters.professional, estado: filters.status, q: filters.q, desde: filters.from, hasta: filters.to }).filter(
      (e): e is [string, string] => !!e[1],
    ),
  ).toString();

  return (
    <>
      <PageHeader
        title="Reservas"
        actions={
          <>
            <div className="flex rounded-full border bg-white p-1">
              <Link
                href={qs({ vista: "calendario" })}
                className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium", view === "calendario" ? "bg-brand-900 text-white" : "text-ink-600")}
              >
                <CalendarDays className="size-4" /> Calendario
              </Link>
              <Link
                href={qs({ vista: "lista" })}
                className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium", view === "lista" ? "bg-brand-900 text-white" : "text-ink-600")}
              >
                <List className="size-4" /> Lista
              </Link>
            </div>
            <Button asChild variant="outline">
              <a href={`/api/admin/reservas?${csvQs}`}>
                <Download /> CSV
              </a>
            </Button>
            <Button asChild>
              <Link href="/admin/reservas/nueva">
                <Plus /> Nueva
              </Link>
            </Button>
          </>
        }
      />

      {view === "calendario" ? (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-4 text-sm">
            {professionals
              .filter((p) => p.is_active)
              .map((p) => (
                <span key={p.id} className="flex items-center gap-1.5">
                  <span className="size-3 rounded-full" style={{ background: p.color }} /> {p.name}
                </span>
              ))}
            <Link href={qs({ canceladas: get("canceladas") === "1" ? "0" : "1" })} className="ml-auto text-xs text-brand-700 hover:underline">
              {get("canceladas") === "1" ? "Ocultar canceladas" : "Mostrar canceladas"}
            </Link>
          </div>
          <BookingsCalendar bookings={calendarBookings} professionals={professionals} date={date} mode={mode} />
        </>
      ) : (
        <>
          <BookingsFilters professionals={professionals.map((p) => ({ id: p.id, name: p.name }))} />
          {list && list.rows.length === 0 ? (
            <EmptyState icon={SearchX} title="No hay reservas con esos filtros" />
          ) : (
            list && (
              <div className="overflow-hidden rounded-2xl border bg-white">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Cliente</TableHead>
                      <TableHead className="hidden md:table-cell">Tratamiento</TableHead>
                      <TableHead className="hidden lg:table-cell">Profesional</TableHead>
                      <TableHead className="hidden sm:table-cell">Precio</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {list.rows.map((b) => (
                      <TableRow key={b.id} className="cursor-pointer">
                        <TableCell className="whitespace-nowrap">
                          <Link href={qs({}) + `&id=${b.id}`} className="block font-medium text-brand-900 capitalize">
                            {formatDateMedium(b.starts_at)}
                            <span className="block text-xs text-ink-500">{formatTime(b.starts_at)}</span>
                          </Link>
                        </TableCell>
                        <TableCell>
                          <Link href={qs({}) + `&id=${b.id}`} className="block">
                            <span className="font-medium">{b.customer_name}</span>
                            <span className="block text-xs text-ink-500">{formatPhone(b.customer_phone)}</span>
                          </Link>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">{b.treatment_name}</TableCell>
                        <TableCell className="hidden lg:table-cell">
                          <span className="flex items-center gap-1.5">
                            <span className="size-2.5 rounded-full" style={{ background: b.professional?.color }} />
                            {b.professional?.name}
                          </span>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">{formatPrice(b.price === null ? null : Number(b.price))}</TableCell>
                        <TableCell>
                          <StatusBadge status={b.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="flex items-center justify-between border-t p-3 text-sm text-ink-500">
                  <span>
                    {list.total} reserva(s) · página {list.page} de {Math.max(1, Math.ceil(list.total / PAGE_SIZE))}
                  </span>
                  <div className="flex gap-2">
                    {list.page > 1 && (
                      <Button asChild size="sm" variant="outline">
                        <Link href={qs({ pagina: String(list.page - 1) })}>Anterior</Link>
                      </Button>
                    )}
                    {list.page * PAGE_SIZE < list.total && (
                      <Button asChild size="sm" variant="outline">
                        <Link href={qs({ pagina: String(list.page + 1) })}>Siguiente</Link>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )
          )}
        </>
      )}

      {selected && (
        <BookingDetail
          key={selected.id + selected.updated_at}
          booking={selected}
          emails={emails}
          professionals={professionals}
          treatmentProfessionalIds={treatments.find((t) => t.id === selected.treatment_id)?.professionalIds ?? []}
        />
      )}
    </>
  );
}
