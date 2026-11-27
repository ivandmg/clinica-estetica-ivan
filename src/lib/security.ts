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

/**
 * Secreto general de la app (APP_SECRET). Se usa para derivar los links de
 * reserva, anonimizar IPs y cifrar la conexión con Google.
 */
export function getAppSecret(): string {
  const secret = process.env.APP_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Falta APP_SECRET (mínimo 16 caracteres) en las variables de entorno.");
  }
  return "secreto-solo-para-desarrollo-local";
}

async function hmacKey(purpose: string) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(`${getAppSecret()}:${purpose}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

/**
 * Token del link /mi-reserva/[token] (256 bits), derivado del id de la reserva
 * con HMAC + APP_SECRET. No se guarda: la base solo tiene su hash. Así cualquier
 * correo (confirmación, recordatorio, reprogramación) puede volver a incluir el link.
 */
export async function bookingToken(bookingId: string): Promise<string> {
  const sig = await crypto.subtle.sign("HMAC", await hmacKey("booking-link"), encoder.encode(bookingId));
  return toBase64Url(new Uint8Array(sig));
}

/** Token aleatorio (para estados OAuth, etc.) */
export function randomToken(bytes = 32): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

/* Cifrado simétrico AES-GCM (para guardar el refresh token de Google) ------- */

async function aesKey() {
  const raw = await crypto.subtle.digest("SHA-256", encoder.encode(`${getAppSecret()}:aes-gcm`));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

export async function encryptSecret(plain: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(), encoder.encode(plain));
  return `v1.${toBase64Url(iv)}.${toBase64Url(new Uint8Array(data))}`;
}

export async function decryptSecret(payload: string): Promise<string> {
  const [version, iv, data] = payload.split(".");
  if (version !== "v1" || !iv || !data) throw new Error("Formato de secreto inválido");
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64Url(iv) as BufferSource },
    await aesKey(),
    fromBase64Url(data) as BufferSource,
  );
  return new TextDecoder().decode(plain);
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
  return (await sha256Hex(`${getAppSecret()}:ip:${ip}`)).slice(0, 32);
}

/** Comparación en tiempo constante (para secretos como CRON_SECRET). */
export function safeEqual(a: string, b: string): boolean {
  const ab = encoder.encode(a);
  const bb = encoder.encode(b);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < Math.max(ab.length, bb.length); i++) diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}
