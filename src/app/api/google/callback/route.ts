import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getAdminUser } from "@/lib/auth";
import { completeGoogleConnection } from "@/lib/google/oauth";
import { getSiteUrl } from "@/lib/config/site";
import { safeEqual } from "@/lib/security";

export const dynamic = "force-dynamic";

/** Google vuelve aquí después de que el manager autoriza. */
export async function GET(request: NextRequest) {
  const back = (status: string) =>
    NextResponse.redirect(`${getSiteUrl()}/admin/configuracion?tab=google&google=${status}`);

  const admin = await getAdminUser();
  if (!admin) return NextResponse.redirect(`${getSiteUrl()}/admin/login`);

  const cookieStore = await cookies();
  const expected = cookieStore.get("google_oauth_state")?.value ?? "";
  cookieStore.delete({ name: "google_oauth_state", path: "/api/google" });
  const state = request.nextUrl.searchParams.get("state") ?? "";
  if (!expected || !safeEqual(state, expected)) return back("error-estado");

  if (request.nextUrl.searchParams.get("error")) return back("cancelado");
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return back("error");

  try {
    await completeGoogleConnection(code);
    return back("conectado");
  } catch (error) {
    console.error("[google] callback", error);
    return back(`error&detalle=${encodeURIComponent((error as Error).message.slice(0, 200))}`);
  }
}
