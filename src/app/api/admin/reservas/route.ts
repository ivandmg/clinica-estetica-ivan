import { NextResponse, type NextRequest } from "next/server";
import { getAdminUser } from "@/lib/auth";
import { searchBookings } from "@/lib/admin/queries";
import { formatDateShort, formatTime } from "@/lib/format";
import { STATUS_LABEL } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

/** Exporta reservas a CSV (abre bien en Excel en español: separador ";" y UTF-8 con BOM). */
export async function GET(request: NextRequest) {
  if (!(await getAdminUser())) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const sp = request.nextUrl.searchParams;
  const { rows } = await searchBookings(
    {
      professional: sp.get("profesional") ?? undefined,
      status: sp.get("estado") ?? undefined,
      q: sp.get("q") ?? undefined,
      from: sp.get("desde") ?? undefined,
      to: sp.get("hasta") ?? undefined,
    },
    5000,
  );
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@]/.test(s) && !/^\+\d+$/.test(s)) s = `'${s}`; // evita inyección de fórmulas (salvo teléfonos)
    return `"${s.replace(/"/g, '""')}"`;
  };
  const header = ["Código", "Fecha", "Hora", "Cliente", "Celular", "Correo", "Tratamiento", "Profesional", "Duración (min)", "Precio (Bs)", "Estado", "Origen", "Nota del cliente", "Nota interna"];
  const lines = rows.map((b) =>
    [
      b.code,
      formatDateShort(b.starts_at),
      formatTime(b.starts_at),
      b.customer_name,
      b.customer_phone,
      b.customer_email,
      b.treatment_name,
      b.professional?.name,
      b.duration_minutes,
      b.price,
      STATUS_LABEL[b.status],
      b.source === "web" ? "Web" : "Manual",
      b.customer_note,
      b.internal_note,
    ]
      .map(cell)
      .join(";"),
  );
  const csv = "﻿" + [header.map(cell).join(";"), ...lines].join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="reservas-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
