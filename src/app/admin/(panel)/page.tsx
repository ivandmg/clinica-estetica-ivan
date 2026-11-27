import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CalendarCheck, CalendarDays, CheckCircle2, Plus, TrendingUp, Wallet, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { getDashboardData } from "@/lib/admin/queries";
import { formatDateMedium, formatLocalDateString, formatPrice, formatTime } from "@/lib/format";

export const metadata: Metadata = { title: "Inicio" };

export default async function DashboardPage() {
  const d = await getDashboardData();
  const max = Math.max(1, ...d.topTreatments.map(([, n]) => n));

  return (
    <>
      <PageHeader
        title="Hola 👋"
        description={formatLocalDateString(d.today)}
        actions={
          <Button asChild>
            <Link href="/admin/reservas/nueva">
              <Plus /> Nueva reserva
            </Link>
          </Button>
        }
      />

      <div className="mb-6 space-y-3">
        {!d.google && (
          <Alert href="/admin/configuracion?tab=google" text="Conectá tu cuenta de Google para que las citas se agreguen a tu calendario y se envíen los correos." />
        )}
        {d.failedEmails > 0 && (
          <Alert href="/admin/correos?estado=failed" text={`Hay ${d.failedEmails} correo(s) que no se pudieron enviar. Revisalos y reintentá.`} />
        )}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={CalendarCheck} label="Citas este mes" value={String(d.month.total)} />
        <Stat icon={CheckCircle2} label="Completadas" value={String(d.month.completed)} />
        <Stat icon={XCircle} label="Canceladas / no asistió" value={`${d.month.cancelled} / ${d.month.noShow}`} />
        <Stat icon={Wallet} label="Facturación estimada" value={formatPrice(d.month.revenue)} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Panel>
          <h2 className="mb-4 font-sans text-lg font-semibold text-brand-900">Citas de hoy</h2>
          {d.todayBookings.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No hay citas para hoy" />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {d.professionals.map((p) => {
                const list = d.todayBookings.filter((b) => b.professional_id === p.id);
                return (
                  <div key={p.id} className="space-y-2">
                    <h3 className="flex items-center gap-2 font-sans text-sm font-semibold text-ink-700">
                      <span className="size-3 rounded-full" style={{ background: p.color }} /> {p.name}
                      <span className="text-ink-400">({list.length})</span>
                    </h3>
                    {list.length === 0 && <p className="text-sm text-ink-400">Sin citas</p>}
                    {list.map((b) => (
                      <Link
                        key={b.id}
                        href={`/admin/reservas?id=${b.id}`}
                        className="flex items-center gap-3 rounded-xl border p-3 transition hover:border-brand-300 hover:bg-brand-50/50"
                        style={{ borderLeft: `4px solid ${p.color}` }}
                      >
                        <span className="font-semibold text-brand-900 tabular-nums">{formatTime(b.starts_at)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{b.customer_name}</span>
                          <span className="block truncate text-xs text-ink-500">{b.treatment_name}</span>
                        </span>
                        <StatusBadge status={b.status} />
                      </Link>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel>
          <h2 className="mb-4 flex items-center gap-2 font-sans text-lg font-semibold text-brand-900">
            <TrendingUp className="size-5 text-brand-500" /> Más reservados del mes
          </h2>
          {d.topTreatments.length === 0 ? (
            <p className="text-sm text-ink-500">Todavía no hay reservas este mes.</p>
          ) : (
            <ul className="space-y-3">
              {d.topTreatments.map(([name, count]) => (
                <li key={name} className="space-y-1">
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="truncate">{name}</span>
                    <span className="font-semibold text-brand-900">{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-brand-50">
                    <div className="h-2 rounded-full bg-brand-500" style={{ width: `${(count / max) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel className="mt-6">
        <h2 className="mb-4 font-sans text-lg font-semibold text-brand-900">Próximos 7 días ({d.upcoming.length})</h2>
        {d.upcoming.length === 0 ? (
          <p className="text-sm text-ink-500">No hay citas en los próximos días.</p>
        ) : (
          <ul className="divide-y">
            {d.upcoming.slice(0, 20).map((b) => (
              <li key={b.id}>
                <Link href={`/admin/reservas?id=${b.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:bg-brand-50/40">
                  <span className="w-36 text-sm font-medium text-brand-900 capitalize">
                    {formatDateMedium(b.starts_at)} · {formatTime(b.starts_at)}
                  </span>
                  <span className="flex-1 text-sm">
                    {b.customer_name} <span className="text-ink-500">· {b.treatment_name}</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-ink-500">
                    <span className="size-2.5 rounded-full" style={{ background: b.professional?.color }} />
                    {b.professional?.name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

function Stat({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-white p-4 shadow-xs">
      <Icon className="mb-2 size-5 text-brand-500" />
      <div className="text-2xl font-semibold text-brand-900">{value}</div>
      <div className="text-xs text-ink-500">{label}</div>
    </div>
  );
}

function Alert({ href, text }: { href: string; text: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 hover:bg-amber-100">
      <AlertTriangle className="size-5 shrink-0" /> {text}
    </Link>
  );
}
