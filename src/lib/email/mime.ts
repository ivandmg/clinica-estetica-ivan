/** Armado de correos MIME (RFC 2045/2047). Sin dependencias: funciona en Workers. */

export interface EmailAttachment {
  filename: string;
  contentType: string;
  content: string; // texto (se codifica en base64)
}

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}

export const utf8Base64 = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};
const wrap76 = (s: string) => s.replace(/(.{76})/g, "$1\r\n");
const encodeHeader = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${utf8Base64(s)}?=`);
const safeHeader = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

export function buildMime(message: EmailMessage, from: string, fromName: string): string {
  const mixed = `mixed_${crypto.randomUUID()}`;
  const alt = `alt_${crypto.randomUUID()}`;
  const lines = [
    `From: ${encodeHeader(fromName)} <${from}>`,
    `To: ${safeHeader(message.to)}`,
    `Subject: ${encodeHeader(safeHeader(message.subject))}`,
    ...(message.replyTo ? [`Reply-To: ${safeHeader(message.replyTo)}`] : []),
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${mixed}"`,
    "",
    `--${mixed}`,
    `Content-Type: multipart/alternative; boundary="${alt}"`,
    "",
    `--${alt}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(utf8Base64(message.text)),
    `--${alt}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(utf8Base64(message.html)),
    `--${alt}--`,
  ];
  for (const a of message.attachments ?? []) {
    lines.push(
      `--${mixed}`,
      `Content-Type: ${a.contentType}; name="${a.filename}"`,
      `Content-Disposition: attachment; filename="${a.filename}"`,
      "Content-Transfer-Encoding: base64",
      "",
      wrap76(utf8Base64(a.content)),
    );
  }
  lines.push(`--${mixed}--`, "");
  return lines.join("\r\n");
}

export const toBase64Url = (s: string) => utf8Base64(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
