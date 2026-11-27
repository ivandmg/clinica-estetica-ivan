"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, RotateCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { retryAllFailedAction, retryEmailAction } from "@/app/admin/(panel)/correos/actions";
import { formatDateTime } from "@/lib/format";

const LABEL: Record<string, string> = {
  booking_confirmed_customer: "Confirmación (cliente)",
  booking_confirmed_manager: "Nueva reserva (manager)",
  booking_cancelled_customer: "Cancelación (cliente)",
  booking_cancelled_manager: "Cancelación (manager)",
  booking_rescheduled_customer: "Reprogramación (cliente)",
  booking_reminder_customer: "Recordatorio (cliente)",
  test: "Prueba",
};

export interface EmailLogRow {
  id: string;
  type: string;
  recipient: string;
  subject: string;
  status: "pending" | "sent" | "failed";
  error: string | null;
  attempts: number;
  booking_id: string | null;
  created_at: string;
}

export function EmailLogs({ rows }: { rows: EmailLogRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const failed = rows.filter((r) => r.status === "failed" && r.booking_id);

  return (
    <div className="space-y-3">
      {failed.length > 0 && (
        <Button
          variant="outline"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const r = await retryAllFailedAction(failed.map((f) => f.id));
              if (r.ok) toast.success(`Reenviados ${r.data?.ok} de ${r.data?.total}`);
              else toast.error(r.error);
              router.refresh();
            })
          }
        >
          {pending ? <Loader2 className="animate-spin" /> : <RotateCw />} Reintentar todos los fallidos ({failed.length})
        </Button>
      )}
      <div className="overflow-hidden rounded-2xl border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="hidden md:table-cell">Para</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="text-xs whitespace-nowrap">{formatDateTime(r.created_at)}</TableCell>
                <TableCell>
                  <div className="text-sm font-medium">{LABEL[r.type] ?? r.type}</div>
                  <div className="max-w-xs truncate text-xs text-ink-500">{r.subject}</div>
                  {r.error && <div className="mt-1 max-w-md text-xs break-words text-orange-800">{r.error}</div>}
                </TableCell>
                <TableCell className="hidden text-sm md:table-cell">{r.recipient}</TableCell>
                <TableCell>
                  <Badge variant={r.status === "sent" ? "success" : r.status === "failed" ? "destructive" : "muted"}>
                    {r.status === "sent" ? "Enviado" : r.status === "failed" ? "Falló" : "Pendiente"}
                  </Badge>
                  {r.attempts > 1 && <div className="mt-1 text-xs text-ink-400">{r.attempts} intentos</div>}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {r.booking_id && (
                    <Button asChild size="sm" variant="ghost">
                      <Link href={`/admin/reservas?id=${r.booking_id}`}>Reserva</Link>
                    </Button>
                  )}
                  {r.status !== "sent" && r.booking_id && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await retryEmailAction(r.id);
                          if (res.ok) toast.success("Reenviado");
                          else toast.error(res.error);
                          router.refresh();
                        })
                      }
                    >
                      <RotateCw /> Reintentar
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
