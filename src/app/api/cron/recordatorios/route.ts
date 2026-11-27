import { NextResponse } from "next/server";
import { sendTomorrowReminders } from "@/lib/notifications";
import { safeEqual } from "@/lib/security";

export const dynamic = "force-dynamic";

/**
 * Recordatorios del día siguiente. Lo llama GitHub Actions todos los días a las
 * 9:00 (hora de Bolivia) con el header: Authorization: Bearer <CRON_SECRET>.
 * Ver .github/workflows/recordatorios.yml
 */
async function handle(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const result = await sendTomorrowReminders();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("[cron]", error);
    return NextResponse.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
