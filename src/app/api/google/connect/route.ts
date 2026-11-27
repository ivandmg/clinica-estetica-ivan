import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAdminUser } from "@/lib/auth";
import { buildGoogleAuthUrl, isGoogleConfigured } from "@/lib/google/oauth";
import { getSiteUrl } from "@/lib/config/site";
import { randomToken } from "@/lib/security";

export const dynamic = "force-dynamic";

/** Inicia la conexión con Google (solo el manager). */
export async function GET() {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.redirect(`${getSiteUrl()}/admin/login`);
  if (!isGoogleConfigured()) {
    return NextResponse.redirect(`${getSiteUrl()}/admin/configuracion?tab=google&google=sin-claves`);
  }
  const state = randomToken(24);
  (await cookies()).set("google_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/google",
    maxAge: 600,
  });
  return NextResponse.redirect(buildGoogleAuthUrl(state));
}
