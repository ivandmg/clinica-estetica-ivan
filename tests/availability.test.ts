import { describe, expect, it } from "vitest";
import {
  getProfessionalSlots,
  mergeSlots,
  pickProfessional,
  type ProfessionalDayInput,
} from "@/lib/availability/engine";
import { addDays, localToUtc, toLocalDate, toLocalTime, weekdayOf } from "@/lib/time";

// Lunes 16/11/2026 en Santa Cruz (America/La_Paz = UTC-4)
const MONDAY = "2026-11-16";
const SATURDAY = "2026-11-21";
const SUNDAY = "2026-11-22";

const WEEK_RULES = [1, 2, 3, 4, 5].map((weekday) => ({
  weekday,
  start_time: "09:00:00",
  end_time: "19:00:00",
}));
const RULES = [...WEEK_RULES, { weekday: 6, start_time: "09:00:00", end_time: "13:00:00" }];

const SETTINGS = {
  bufferMinutes: 15,
  slotIntervalMinutes: 30,
  minAdvanceMinutes: 120,
  maxAdvanceDays: 60,
};

// "Ahora" = una semana antes, para que la anticipación no influya
const NOW = localToUtc("2026-11-09", "08:00");

function slots(overrides: Partial<ProfessionalDayInput> = {}) {
  return getProfessionalSlots({
    date: MONDAY,
    durationMinutes: 60,
    rules: RULES,
    blocks: [],
    bookings: [],
    settings: SETTINGS,
    now: NOW,
    ...overrides,
  }).map((s) => toLocalTime(s.start));
}

describe("utilidades de fecha", () => {
  it("las fechas de prueba caen en el día correcto", () => {
    expect(weekdayOf(MONDAY)).toBe(1);
    expect(weekdayOf(SATURDAY)).toBe(6);
    expect(weekdayOf(SUNDAY)).toBe(0);
  });

  it("convierte hora local de Bolivia a UTC (UTC-4)", () => {
    expect(localToUtc(MONDAY, "09:00").toISOString()).toBe("2026-11-16T13:00:00.000Z");
    expect(toLocalDate(new Date("2026-11-17T02:30:00Z"))).toBe(MONDAY); // 22:30 del lunes en Bolivia
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("cálculo de horarios disponibles", () => {
  it("día completo: cada 30 min de 9:00 a 18:00 para 60 min", () => {
    const s = slots();
    expect(s[0]).toBe("09:00");
    expect(s.at(-1)).toBe("18:00");
    expect(s).toHaveLength(19);
  });

  it("el tratamiento debe terminar antes del cierre", () => {
    expect(slots({ durationMinutes: 45 }).at(-1)).toBe("18:00"); // 18:30 + 45 = 19:15 ✗
    expect(slots({ durationMinutes: 30 }).at(-1)).toBe("18:30");
  });

  it("sábado medio día y domingo cerrado", () => {
    expect(slots({ date: SATURDAY })).toEqual([
      "09:00",
      "09:30",
      "10:00",
      "10:30",
      "11:00",
      "11:30",
      "12:00",
    ]);
    expect(slots({ date: SUNDAY })).toEqual([]);
  });

  it("varios bloques por día (almuerzo de 13:00 a 15:00)", () => {
    const rules = [
      { weekday: 1, start_time: "09:00", end_time: "13:00" },
      { weekday: 1, start_time: "15:00", end_time: "19:00" },
    ];
    const s = slots({ rules });
    expect(s).toContain("12:00");
    expect(s).not.toContain("12:30"); // terminaría 13:30
    expect(s).not.toContain("13:00");
    expect(s).not.toContain("14:30");
    expect(s).toContain("15:00");
  });

  it("respeta citas existentes y el intervalo de 15 min entre citas", () => {
    // Cita 10:00–11:00 → ocupa hasta 11:15
    const booking = { start: localToUtc(MONDAY, "10:00"), end: localToUtc(MONDAY, "11:15") };
    const s = slots({ bookings: [booking] });
    expect(s).not.toContain("09:00"); // 9:00–10:00 + 15 min choca con la cita de las 10:00
    expect(s).not.toContain("10:00");
    expect(s).not.toContain("11:00"); // la cita anterior ocupa hasta 11:15
    expect(s[0]).toBe("11:30");
  });

  it("con 30 min de tratamiento entra justo antes de otra cita (con intervalo)", () => {
    const booking = { start: localToUtc(MONDAY, "10:00"), end: localToUtc(MONDAY, "11:15") };
    const s = slots({ durationMinutes: 30, bookings: [booking] });
    expect(s).toContain("09:00"); // 9:00–9:30 + 15 = 9:45 ≤ 10:00
    expect(s).not.toContain("09:30"); // 9:30–10:00 + 15 = 10:15 > 10:00
  });

  it("respeta bloqueos (almuerzo, feriado)", () => {
    const lunch = { start: localToUtc(MONDAY, "13:00"), end: localToUtc(MONDAY, "14:00") };
    const s = slots({ blocks: [lunch] });
    expect(s).toContain("12:00"); // 12:00–13:00 termina justo al empezar el bloqueo
    expect(s).not.toContain("12:30");
    expect(s).not.toContain("13:30");
    expect(s).toContain("14:00");

    const holiday = { start: localToUtc(MONDAY, "00:00"), end: localToUtc(addDays(MONDAY, 1), "00:00") };
    expect(slots({ blocks: [holiday] })).toEqual([]);
  });

  it("anticipación mínima de 2 horas", () => {
    const now = localToUtc(MONDAY, "10:10");
    const s = slots({ now });
    expect(s[0]).toBe("12:30"); // 10:10 + 2 h = 12:10 → primer horario 12:30
  });

  it("anticipación máxima de 60 días y nada en el pasado", () => {
    const now = localToUtc(MONDAY, "08:00");
    expect(slots({ now, date: addDays(MONDAY, 59) })).not.toEqual([]); // miércoles
    expect(slots({ now, date: addDays(MONDAY, 60) })).not.toEqual([]); // lunes + 60 = jueves
    expect(slots({ now, date: addDays(MONDAY, 61) })).toEqual([]);
    expect(slots({ now, date: addDays(MONDAY, -1) })).toEqual([]);
  });

  it("los horarios se devuelven en UTC correctos", () => {
    const first = getProfessionalSlots({
      date: MONDAY,
      durationMinutes: 60,
      rules: RULES,
      blocks: [],
      bookings: [],
      settings: SETTINGS,
      now: NOW,
    })[0];
    expect(first.start.toISOString()).toBe("2026-11-16T13:00:00.000Z");
    expect(first.end.toISOString()).toBe("2026-11-16T14:00:00.000Z");
  });

  it("bloques con horario no alineado empiezan en el siguiente horario redondo", () => {
    const s = slots({ rules: [{ weekday: 1, start_time: "09:10", end_time: "12:00" }] });
    expect(s[0]).toBe("09:30");
  });
});

describe("cualquier profesional disponible", () => {
  const a = [{ start: localToUtc(MONDAY, "09:00"), end: localToUtc(MONDAY, "10:00") }];
  const b = [
    { start: localToUtc(MONDAY, "09:00"), end: localToUtc(MONDAY, "10:00") },
    { start: localToUtc(MONDAY, "09:30"), end: localToUtc(MONDAY, "10:30") },
  ];

  it("junta los horarios y lista quién atiende cada uno", () => {
    const merged = mergeSlots({ ivan: a, carolina: b });
    expect(merged).toHaveLength(2);
    expect(merged[0].professionalIds.sort()).toEqual(["carolina", "ivan"]);
    expect(merged[1].professionalIds).toEqual(["carolina"]);
  });

  it("asigna al profesional con menos citas ese día", () => {
    expect(pickProfessional(["ivan", "carolina"], { ivan: 4, carolina: 1 }, ["ivan", "carolina"])).toBe(
      "carolina",
    );
    // Empate → orden del equipo
    expect(pickProfessional(["carolina", "ivan"], {}, ["ivan", "carolina"])).toBe("ivan");
    expect(pickProfessional([], {}, [])).toBeNull();
  });
});
