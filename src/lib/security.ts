/**
 * Utilidades de seguridad con Web Crypto (funcionan en Node y en Cloudflare Workers).
 */

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function sha256Hex(value: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

/** Token aleatorio para el link /mi-reserva/[token] (256 bits). Solo se guarda su hash. */
export function generateToken(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export const hashToken = (token: string) => sha256Hex(`booking-token:${token}`);

/** Código corto legible para el cliente, sin caracteres ambiguos (0/O, 1/I). */
export function generateBookingCode(length = 6): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}

/** IP del visitante (Cloudflare / proxies estándar). */
export function getClientIp(headers: Headers): string {
  return (
    headers.get("cf-connecting-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    headers.get("x-real-ip") ??
    "unknown"
  );
}

/** Hash de la IP con un secreto: sirve para el rate limit sin guardar la IP real. */
export async function hashIp(ip: string): Promise<string> {
  const secret = process.env.IP_HASH_SECRET ?? "cambiar-este-secreto";
  return (await sha256Hex(`${secret}:${ip}`)).slice(0, 32);
}

/** Comparación en tiempo constante (para secretos como CRON_SECRET). */
export function safeEqual(a: string, b: string): boolean {
  const ab = encoder.encode(a);
  const bb = encoder.encode(b);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < Math.max(ab.length, bb.length); i++) diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}
