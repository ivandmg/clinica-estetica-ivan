import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";
import { EmailLogs, type EmailLogRow } from "@/components/admin/email-logs";
import { EmptyState, PageHeader } from "@/components/admin/ui";
import { createSessionClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Correos" };

export default async function EmailsPage({ searchParams }: PageProps<"/admin/correos">) {
  const sp = await searchParams;
  const status = sp.estado === "failed" || sp.estado === "sent" ? sp.estado : undefined;
  const db = await createSessionClient();
  let q = db.from("email_logs").select("*").order("created_at", { ascending: false }).limit(200);
  if (status) q = q.eq("status", status);
  const { data } = await q;
  const tabs = [
    { label: "Todos", href: "/admin/correos", active: !status },
    { label: "Fallidos", href: "/admin/correos?estado=failed", active: status === "failed" },
    { label: "Enviados", href: "/admin/correos?estado=sent", active: status === "sent" },
  ];
  return (
    <>
      <PageHeader title="Correos" description="Historial de los últimos 200 correos enviados por el sistema." />
      <div className="mb-4 flex gap-2">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} className={cn("rounded-full border px-3 py-1.5 text-sm", t.active ? "border-brand-900 bg-brand-900 text-white" : "bg-white")}>
            {t.label}
          </Link>
        ))}
      </div>
      {data && data.length > 0 ? <EmailLogs rows={data as EmailLogRow[]} /> : <EmptyState icon={Mail} title="No hay correos registrados" />}
    </>
  );
}
