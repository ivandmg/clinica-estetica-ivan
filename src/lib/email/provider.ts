import "server-only";
import { siteConfig } from "@/lib/config/site";
import { googleFetch, getGoogleAccess } from "@/lib/google/oauth";
import { buildMime, toBase64Url, utf8Base64 } from "./mime";

/**
 * ⭐ INTERFAZ DE ENVÍO DE CORREOS
 * Para cambiar de proveedor, definí EMAIL_PROVIDER:
 *   - "gmail"  (por defecto) → API de Gmail con la cuenta conectada en el panel
 *   - "resend" → https://resend.com (requiere dominio propio y RESEND_API_KEY)
 *   - "log"    → no envía, solo muestra en consola (desarrollo)
 */

import type { EmailMessage } from "./mime";
export type { EmailAttachment, EmailMessage } from "./mime";

export interface EmailProvider {
  name: string;
  send(message: EmailMessage): Promise<{ id?: string }>;
}

const fromName = () => process.env.EMAIL_FROM_NAME || siteConfig.name;

/* Proveedores ---------------------------------------------------------------- */

const gmailProvider: EmailProvider = {
  name: "gmail",
  async send(message) {
    const access = await getGoogleAccess();
    if (!access) {
      throw new Error("Google no está conectado. Conectalo en Panel → Configuración → Google.");
    }
    const from = process.env.EMAIL_FROM_ADDRESS || access.email;
    const res = await googleFetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raw: toBase64Url(buildMime(message, from, fromName())) }),
    });
    if (!res.ok) throw new Error(`Gmail: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
    const json = (await res.json()) as { id?: string };
    return { id: json.id };
  },
};

const resendProvider: EmailProvider = {
  name: "resend",
  async send(message) {
    const key = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM_ADDRESS;
    if (!key || !from) throw new Error("Faltan RESEND_API_KEY o EMAIL_FROM_ADDRESS.");
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: `${fromName()} <${from}>`,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
        reply_to: message.replyTo,
        attachments: message.attachments?.map((a) => ({
          filename: a.filename,
          content: utf8Base64(a.content),
          content_type: a.contentType,
        })),
      }),
    });
    if (!res.ok) throw new Error(`Resend: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
    return (await res.json()) as { id?: string };
  },
};

const logProvider: EmailProvider = {
  name: "log",
  async send(message) {
    console.info(`[correo] → ${message.to} | ${message.subject}`);
    return { id: "log" };
  },
};

export function getEmailProvider(): EmailProvider {
  switch ((process.env.EMAIL_PROVIDER ?? "gmail").toLowerCase()) {
    case "resend":
      return resendProvider;
    case "log":
      return logProvider;
    default:
      return gmailProvider;
  }
}
