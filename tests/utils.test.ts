import { describe, expect, it } from "vitest";
import { normalizeBolivianMobile, bookingRequestSchema } from "@/lib/validation/booking";
import { bookingToken, decryptSecret, encryptSecret, hashToken, safeEqual } from "@/lib/security";
import { buildIcs, googleCalendarUrl } from "@/lib/calendar-links";
import { buildMime } from "@/lib/email/mime";
import { formatPrice, formatLocalDateString } from "@/lib/format";

describe("celular de Bolivia", () => {
  it.each([
    ["71234567", "+59171234567"],
    ["712 345 67", "+59171234567"],
    ["+591 65060795", "+59165060795"],
    ["59165060795", "+59165060795"],
    ["0059165060795", "+59165060795"],
  ])("acepta %s", (input, expected) => expect(normalizeBolivianMobile(input)).toBe(expected));

  it.each(["3345678", "33456789", "8123456", "712345678", "abc"])("rechaza %s", (input) =>
    expect(normalizeBolivianMobile(input)).toBeNull(),
  );
});

describe("formulario de reserva", () => {
  const valid = {
    treatmentId: "6a2f6bd2-6c7c-4f0e-9a5a-1b2c3d4e5f60",
    professionalId: "any",
    start: "2026-11-28T13:00:00.000Z",
    name: "María Fernández",
    phone: "71234567",
    email: "Maria@Example.com ",
    acceptPolicy: true as const,
  };
  it("valida y normaliza", () => {
    const r = bookingRequestSchema.parse(valid);
    expect(r.phone).toBe("+59171234567");
    expect(r.email).toBe("maria@example.com");
    expect(r.note).toBeNull();
  });
  it("rechaza sin aceptar la política, honeypot completo o nombre sin apellido", () => {
    expect(bookingRequestSchema.safeParse({ ...valid, acceptPolicy: false }).success).toBe(false);
    expect(bookingRequestSchema.safeParse({ ...valid, website: "spam" }).success).toBe(false);
    expect(bookingRequestSchema.safeParse({ ...valid, name: "María" }).success).toBe(false);
  });
});

describe("seguridad", () => {
  it("el token de reserva es estable por reserva y distinto entre reservas", async () => {
    const a1 = await bookingToken("id-1");
    expect(a1).toBe(await bookingToken("id-1"));
    expect(a1).not.toBe(await bookingToken("id-2"));
    expect(a1).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await hashToken(a1)).toHaveLength(64);
  });

  it("cifra y descifra secretos (AES-GCM)", async () => {
    const enc = await encryptSecret("1//refresh-token");
    expect(enc).not.toContain("refresh");
    expect(await decryptSecret(enc)).toBe("1//refresh-token");
    const tampered = enc.slice(0, -2) + (enc.endsWith("A") ? "BB" : "AA");
    await expect(decryptSecret(tampered)).rejects.toThrow();
  });

  it("comparación segura", () => {
    expect(safeEqual("Bearer abc", "Bearer abc")).toBe(true);
    expect(safeEqual("Bearer abc", "Bearer abd")).toBe(false);
    expect(safeEqual("Bearer", "Bearer abc")).toBe(false);
  });
});

describe("calendario", () => {
  const event = {
    uid: "x@clinica",
    title: "Hidrafacial · Clínica Estética Ivan",
    description: "Con Dr. Ivan, código ABC; ver: https://x.y/mi-reserva/tok",
    location: "Av. San Martín 155, Santa Cruz",
    start: new Date("2026-11-28T13:00:00Z"),
    end: new Date("2026-11-28T14:00:00Z"),
  };
  it("genera un .ics válido", () => {
    const ics = buildIcs(event);
    expect(ics).toContain("DTSTART:20261128T130000Z");
    expect(ics).toContain("SUMMARY:Hidrafacial · Clínica Estética Ivan");
    expect(ics).toContain("\; ver"); // escapa ;
    expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    expect(buildIcs({ ...event, method: "CANCEL" })).toContain("STATUS:CANCELLED");
  });
  it("link de Google Calendar", () => {
    const url = new URL(googleCalendarUrl(event));
    expect(url.searchParams.get("dates")).toBe("20261128T130000Z/20261128T140000Z");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
  });
});

describe("correo MIME", () => {
  it("codifica asunto UTF-8 y adjuntos, y evita inyección de cabeceras", () => {
    const mime = buildMime(
      {
        to: "a@b.com\r\nBcc: evil@x.com",
        subject: "Cita confirmada ✅",
        html: "<p>Hola</p>",
        text: "Hola",
        attachments: [{ filename: "cita.ics", contentType: "text/calendar", content: "BEGIN:VCALENDAR" }],
      },
      "clinica@gmail.com",
      "Clínica Estética Ivan",
    );
    expect(mime).toMatch(/^From: =\?UTF-8\?B\?/);
    expect(mime).toContain("Subject: =?UTF-8?B?");
    expect(mime).not.toMatch(/\r\nBcc:/);
    expect(mime).toContain('filename="cita.ics"');
  });
});

describe("formato", () => {
  it("precio en bolivianos", () => {
    expect(formatPrice(1800)).toBe("Bs 1.800");
    expect(formatPrice(100)).toBe("Bs 100");
    expect(formatPrice(null)).toBe("Consultar precio");
  });
  it("fecha local sin corrimiento de día", () => {
    expect(formatLocalDateString("2026-11-28")).toBe("Sábado, 28 de noviembre de 2026");
  });
});
