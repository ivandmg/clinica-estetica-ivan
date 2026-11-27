import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteUrl } from "@/lib/config/site";
import { decryptSecret, encryptSecret } from "@/lib/security";

/**
 * Conexión OAuth con la cuenta de Google del manager.
 * Permisos: crear/editar eventos de calendario y enviar correos desde su Gmail.
 */
export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/gmail.send",
];

export function isGoogleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export const googleRedirectUri = () => `${getSiteUrl()}/api/google/callback`;

export function buildGoogleAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: googleRedirectUri(),
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
}

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      ...body,
    }),
  });
  const json = (await res.json()) as TokenResponse;
  if (!res.ok || json.error) {
    throw new GoogleError(json.error_description ?? json.error ?? `HTTP ${res.status}`, json.error);
  }
  return json;
}

export class GoogleError extends Error {
  constructor(
    message: string,
    public code?: string,
    public status?: number,
  ) {
    super(message);
  }
}

/** Intercambia el código de autorización y guarda la conexión (cifrada). */
export async function completeGoogleConnection(code: string): Promise<string> {
  const tokens = await tokenRequest({
    code,
    grant_type: "authorization_code",
    redirect_uri: googleRedirectUri(),
  });
  if (!tokens.refresh_token) {
    throw new GoogleError("Google no devolvió un permiso permanente. Volvé a conectar la cuenta.");
  }
  const missing = GOOGLE_SCOPES.filter((s) => s.startsWith("https") && !tokens.scope?.includes(s));
  if (missing.length) {
    throw new GoogleError(
      "Faltan permisos. Al conectar, marcá las casillas de Calendar y Gmail en la pantalla de Google.",
    );
  }
  const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  }).then((r) => r.json() as Promise<{ email?: string }>);

  const { error } = await createAdminClient()
    .from("integrations")
    .upsert({
      provider: "google",
      account_email: info.email ?? "",
      refresh_token_encrypted: await encryptSecret(tokens.refresh_token),
      scopes: tokens.scope ?? "",
      calendar_id: "primary",
    });
  if (error) throw error;
  cachedToken = null;
  return info.email ?? "";
}

export interface GoogleConnection {
  accountEmail: string;
  calendarId: string;
  connectedAt: string;
}

export async function getGoogleConnection(): Promise<GoogleConnection | null> {
  const { data } = await createAdminClient()
    .from("integrations")
    .select("account_email, calendar_id, connected_at")
    .eq("provider", "google")
    .maybeSingle();
  return data
    ? { accountEmail: data.account_email, calendarId: data.calendar_id, connectedAt: data.connected_at }
    : null;
}

export async function disconnectGoogle() {
  const db = createAdminClient();
  const { data } = await db.from("integrations").select("refresh_token_encrypted").eq("provider", "google").maybeSingle();
  if (data) {
    try {
      const token = await decryptSecret(data.refresh_token_encrypted);
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" });
    } catch {
      // si falla la revocación igual borramos la conexión
    }
  }
  await db.from("integrations").delete().eq("provider", "google");
  cachedToken = null;
}

let cachedToken: { value: string; expiresAt: number; calendarId: string; email: string } | null = null;

/** Access token vigente (se renueva solo). Devuelve null si Google no está conectado. */
export async function getGoogleAccess(): Promise<{ token: string; calendarId: string; email: string } | null> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return { token: cachedToken.value, calendarId: cachedToken.calendarId, email: cachedToken.email };
  }
  if (!isGoogleConfigured()) return null;
  const { data } = await createAdminClient()
    .from("integrations")
    .select("*")
    .eq("provider", "google")
    .maybeSingle();
  if (!data) return null;
  const refreshToken = await decryptSecret(data.refresh_token_encrypted);
  const tokens = await tokenRequest({ refresh_token: refreshToken, grant_type: "refresh_token" });
  cachedToken = {
    value: tokens.access_token,
    expiresAt: Date.now() + tokens.expires_in * 1000,
    calendarId: data.calendar_id,
    email: data.account_email,
  };
  return { token: cachedToken.value, calendarId: data.calendar_id, email: data.account_email };
}

export async function googleFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const access = await getGoogleAccess();
  if (!access) throw new GoogleError("Google no está conectado", "not_connected");
  const res = await fetch(url, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${access.token}` },
  });
  if (res.status === 401) cachedToken = null;
  return res;
}
