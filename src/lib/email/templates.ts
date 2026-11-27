/**
 * ⭐ PLANTILLAS DE CORREO
 * HTML con tablas y estilos en línea (compatible con Gmail móvil, Outlook, Apple Mail).
 * Colores tomados de siteConfig.colors; logo PNG en /public/brand/logo-email.png.
 */
import { getSiteUrl, siteConfig } from "@/lib/config/site";
import { formatDateLong, formatDuration, formatPhone, formatPrice, formatTime } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";
import type { Business } from "@/lib/validation/settings";

const C = siteConfig.colors;

export interface EmailBooking {
  id: string;
  code: string;
  treatmentName: string;
  professionalName: string;
  startsAt: string;
  durationMinutes: number;
  price: number | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerNote: string | null;
  source: "web" | "manual";
}

export interface EmailLinks {
  manageUrl?: string;
  googleCalendarUrl?: string;
  adminUrl?: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const absolute = (url: string) => (url.startsWith("/") ? `${getSiteUrl()}${url}` : url);

/* Piezas ------------------------------------------------------------------- */

function button(href: string, label: string, variant: "primary" | "outline" | "whatsapp" = "primary") {
  const styles = {
    primary: { bg: C.primary, color: "#ffffff", border: C.primary },
    outline: { bg: "#ffffff", color: C.primary, border: "#BCD6F1" },
    whatsapp: { bg: "#0B7A55", color: "#ffffff", border: "#0B7A55" },
  }[variant];
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0;width:100%"><tr>
<td align="center" bgcolor="${styles.bg}" style="border-radius:999px;border:1px solid ${styles.border}">
<a href="${esc(href)}" target="_blank" style="display:block;padding:13px 22px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;color:${styles.color};text-decoration:none;border-radius:999px">${esc(label)}</a>
</td></tr></table>`;
}

function detailsTable(rows: [string, string][]) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${C.light};border-radius:14px;margin:20px 0">
${rows
  .map(
    ([label, value], i) => `<tr><td style="padding:${i === 0 ? "16px" : "6px"} 18px ${i === rows.length - 1 ? "16px" : "6px"};font-family:Arial,Helvetica,sans-serif">
<div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${C.muted}">${esc(label)}</div>
<div style="font-size:15px;font-weight:bold;color:${C.primary};margin-top:2px">${esc(value)}</div>
</td></tr>`,
  )
  .join("")}
</table>`;
}

function paragraph(text: string, style = "") {
  return `<p style="margin:0 0 14px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:${C.text};${style}">${text}</p>`;
}

function notice(title: string, text: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border:1px solid #DCEAF8;border-radius:14px;margin:20px 0"><tr><td style="padding:14px 18px;font-family:Arial,Helvetica,sans-serif">
<div style="font-size:13px;font-weight:bold;color:${C.primary};margin-bottom:4px">${esc(title)}</div>
<div style="font-size:13px;line-height:1.55;color:${C.text}">${esc(text)}</div>
</td></tr></table>`;
}

function layout(business: Business, preheader: string, title: string, body: string) {
  const site = getSiteUrl();
  const socials = [
    business.social.instagram && `<a href="${esc(business.social.instagram)}" style="color:${C.accent};text-decoration:none">Instagram</a>`,
    business.social.tiktok && `<a href="${esc(business.social.tiktok)}" style="color:${C.accent};text-decoration:none">TikTok</a>`,
    business.social.facebook && `<a href="${esc(business.social.facebook)}" style="color:${C.accent};text-decoration:none">Facebook</a>`,
    business.whatsapp && `<a href="${esc(whatsappLink(business.whatsapp))}" style="color:${C.accent};text-decoration:none">WhatsApp</a>`,
  ]
    .filter(Boolean)
    .join(" &nbsp;·&nbsp; ");
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#F3F7FB">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#F3F7FB"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden">
<tr><td style="height:6px;background:${C.primary};font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td align="center" style="padding:26px 24px 6px"><a href="${site}" target="_blank"><img src="${site}/brand/logo-email.png" width="203" height="61" alt="${esc(business.name)}" style="display:block;border:0;width:203px;height:auto"></a></td></tr>
<tr><td style="padding:12px 28px 28px">
<h1 style="margin:8px 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;font-weight:normal;color:${C.primary};text-align:center">${esc(title)}</h1>
${body}
</td></tr>
<tr><td style="padding:20px 28px;background:${C.light};font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:${C.muted};text-align:center">
<strong style="color:${C.primary}">${esc(business.name)}</strong><br>
${esc([business.address, business.city].filter(Boolean).join(", "))}<br>
${business.phone ? `${esc(formatPhone(business.phone))}<br>` : ""}
${socials}
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

const when = (b: EmailBooking) => `${formatDateLong(b.startsAt)} a las ${formatTime(b.startsAt)}`;

function bookingRows(b: EmailBooking, business: Business): [string, string][] {
  return [
    ["Tratamiento", b.treatmentName],
    ["Profesional", b.professionalName],
    ["Fecha", formatDateLong(b.startsAt)],
    ["Hora", `${formatTime(b.startsAt)} (${formatDuration(b.durationMinutes)})`],
    ["Precio", formatPrice(b.price)],
    ["Dirección", [business.address, business.city].filter(Boolean).join(", ")],
    ["Código de reserva", b.code],
  ];
}

const textRows = (rows: [string, string][]) => rows.map(([l, v]) => `${l}: ${v}`).join("\n");

function customerButtons(b: EmailBooking, business: Business, links: EmailLinks, withCalendar = true) {
  return [
    business.maps_url && button(business.maps_url, "📍 Cómo llegar"),
    withCalendar && links.googleCalendarUrl && button(links.googleCalendarUrl, "📅 Agregar a Google Calendar", "outline"),
    links.manageUrl && button(links.manageUrl, "Ver o cancelar mi reserva", "outline"),
    business.whatsapp &&
      button(
        whatsappLink(business.whatsapp, `Hola, tengo una reserva (código ${b.code}) de ${b.treatmentName}.`),
        "Escribinos por WhatsApp",
        "whatsapp",
      ),
  ]
    .filter(Boolean)
    .join("");
}

/* Plantillas ---------------------------------------------------------------- */

export function customerConfirmedEmail(
  b: EmailBooking,
  business: Business,
  links: EmailLinks,
  cancellationPolicy: string,
): RenderedEmail {
  const rows = bookingRows(b, business);
  const firstName = b.customerName.split(" ")[0];
  const html = layout(
    business,
    `${b.treatmentName} · ${when(b)}`,
    "¡Tu cita está confirmada!",
    paragraph(`Hola ${esc(firstName)}, ¡gracias por elegirnos! Te esperamos en la fecha y hora indicadas.`, "text-align:center") +
      detailsTable(rows) +
      customerButtons(b, business, links) +
      notice("Política de cancelación", cancellationPolicy) +
      paragraph("Te pedimos llegar 10 minutos antes. Adjuntamos el archivo de calendario (.ics) para tu iPhone u Outlook.", `font-size:13px;color:${C.muted};text-align:center`),
  );
  const text = `¡Tu cita está confirmada!\n\nHola ${firstName}, te esperamos:\n\n${textRows(rows)}\n\n${
    business.maps_url ? `Cómo llegar: ${business.maps_url}\n` : ""
  }${links.manageUrl ? `Ver o cancelar: ${links.manageUrl}\n` : ""}\nPolítica de cancelación: ${cancellationPolicy}\n\n${business.name}`;
  return { subject: `✅ Cita confirmada: ${b.treatmentName} · ${formatDateLong(b.startsAt)} ${formatTime(b.startsAt)}`, html, text };
}

export function managerNewBookingEmail(b: EmailBooking, business: Business, links: EmailLinks): RenderedEmail {
  const rows: [string, string][] = [
    ["Cliente", b.customerName],
    ["Celular", formatPhone(b.customerPhone)],
    ["Correo", b.customerEmail],
    ...(b.customerNote ? ([["Nota", b.customerNote]] as [string, string][]) : []),
    ["Tratamiento", b.treatmentName],
    ["Profesional", b.professionalName],
    ["Fecha y hora", when(b)],
    ["Precio", formatPrice(b.price)],
    ["Origen", b.source === "web" ? "Reserva online" : "Reserva manual (panel)"],
  ];
  const wa = whatsappLink(
    b.customerPhone,
    `Hola ${b.customerName.split(" ")[0]}, te escribimos de ${business.name} por tu cita de ${b.treatmentName} el ${when(b)}.`,
  );
  const html = layout(
    business,
    `${b.customerName} · ${b.treatmentName} · ${when(b)}`,
    "Nueva reserva",
    detailsTable(rows) +
      (links.adminUrl ? button(links.adminUrl, "Ver en el panel") : "") +
      button(wa, "Escribir por WhatsApp", "whatsapp"),
  );
  const text = `Nueva reserva\n\n${textRows(rows)}\n\n${links.adminUrl ? `Panel: ${links.adminUrl}\n` : ""}WhatsApp: ${wa}`;
  return { subject: `🗓️ Nueva reserva: ${b.customerName} · ${b.treatmentName} · ${formatDateLong(b.startsAt)} ${formatTime(b.startsAt)}`, html, text };
}

export function customerCancelledEmail(
  b: EmailBooking,
  business: Business,
  by: "customer" | "manager",
  reason?: string | null,
): RenderedEmail {
  const intro =
    by === "customer"
      ? "Confirmamos la cancelación de tu cita. ¡Esperamos verte pronto!"
      : "Lamentamos informarte que tuvimos que cancelar tu cita. Escribinos por WhatsApp para encontrar otro horario que te quede cómodo.";
  const rows = bookingRows(b, business).filter(([l]) => l !== "Dirección" && l !== "Precio");
  const html = layout(
    business,
    `Cita cancelada · ${b.treatmentName}`,
    "Tu cita fue cancelada",
    paragraph(`Hola ${esc(b.customerName.split(" ")[0])}. ${esc(intro)}`, "text-align:center") +
      (reason ? notice("Motivo", reason) : "") +
      detailsTable(rows) +
      button(absolute("/reservar"), "Reservar un nuevo horario") +
      (business.whatsapp
        ? button(whatsappLink(business.whatsapp, `Hola, mi cita (código ${b.code}) fue cancelada y quiero reprogramar.`), "Escribinos por WhatsApp", "whatsapp")
        : ""),
  );
  const text = `Tu cita fue cancelada\n\n${intro}\n${reason ? `Motivo: ${reason}\n` : ""}\n${textRows(rows)}\n\nReservar de nuevo: ${absolute("/reservar")}`;
  return { subject: `Cita cancelada: ${b.treatmentName} · ${formatDateLong(b.startsAt)}`, html, text };
}

export function managerCancelledEmail(
  b: EmailBooking,
  business: Business,
  by: "customer" | "manager",
  links: EmailLinks,
): RenderedEmail {
  const rows: [string, string][] = [
    ["Cancelada por", by === "customer" ? "El cliente (desde su link)" : "El panel"],
    ["Cliente", `${b.customerName} · ${formatPhone(b.customerPhone)}`],
    ["Tratamiento", b.treatmentName],
    ["Profesional", b.professionalName],
    ["Fecha y hora", when(b)],
  ];
  const html = layout(
    business,
    `${b.customerName} canceló · ${when(b)}`,
    "Reserva cancelada",
    paragraph("El horario quedó libre para otras reservas.", "text-align:center") +
      detailsTable(rows) +
      (links.adminUrl ? button(links.adminUrl, "Ver en el panel") : ""),
  );
  return {
    subject: `❌ Cancelada: ${b.customerName} · ${b.treatmentName} · ${formatDateLong(b.startsAt)} ${formatTime(b.startsAt)}`,
    html,
    text: `Reserva cancelada\n\n${textRows(rows)}`,
  };
}

export function customerRescheduledEmail(
  b: EmailBooking,
  business: Business,
  previousStart: string,
  links: EmailLinks,
): RenderedEmail {
  const rows = bookingRows(b, business);
  const html = layout(
    business,
    `Nuevo horario: ${when(b)}`,
    "Tu cita fue reprogramada",
    paragraph(
      `Hola ${esc(b.customerName.split(" ")[0])}, cambiamos tu cita. <span style="text-decoration:line-through;color:${C.muted}">${esc(when({ ...b, startsAt: previousStart }))}</span>`,
      "text-align:center",
    ) +
      paragraph(`<strong>Nuevo horario: ${esc(when(b))}</strong>`, `text-align:center;color:${C.primary}`) +
      detailsTable(rows) +
      customerButtons(b, business, links) +
      paragraph("Si el nuevo horario no te queda bien, escribinos por WhatsApp.", `font-size:13px;color:${C.muted};text-align:center`),
  );
  const text = `Tu cita fue reprogramada\n\nAntes: ${when({ ...b, startsAt: previousStart })}\nAhora: ${when(b)}\n\n${textRows(rows)}\n\n${links.manageUrl ? `Ver o cancelar: ${links.manageUrl}` : ""}`;
  return { subject: `🔄 Cita reprogramada: ${b.treatmentName} · ${formatDateLong(b.startsAt)} ${formatTime(b.startsAt)}`, html, text };
}

export function customerReminderEmail(b: EmailBooking, business: Business, links: EmailLinks): RenderedEmail {
  const rows = bookingRows(b, business);
  const html = layout(
    business,
    `Mañana ${formatTime(b.startsAt)} · ${b.treatmentName}`,
    "¡Te esperamos mañana!",
    paragraph(
      `Hola ${esc(b.customerName.split(" ")[0])}, te recordamos tu cita de <strong>${esc(b.treatmentName)}</strong> mañana a las <strong>${esc(formatTime(b.startsAt))}</strong>.`,
      "text-align:center",
    ) +
      detailsTable(rows) +
      customerButtons(b, business, links, false) +
      paragraph("Te pedimos llegar 10 minutos antes. Si no podés asistir, avisanos por WhatsApp para liberar el horario.", `font-size:13px;color:${C.muted};text-align:center`),
  );
  const text = `¡Te esperamos mañana!\n\n${textRows(rows)}\n\n${business.maps_url ? `Cómo llegar: ${business.maps_url}\n` : ""}${links.manageUrl ? `Mi reserva: ${links.manageUrl}` : ""}`;
  return { subject: `⏰ Recordatorio: mañana ${formatTime(b.startsAt)} · ${b.treatmentName}`, html, text };
}
