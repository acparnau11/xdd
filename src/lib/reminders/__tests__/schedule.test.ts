import { describe, it, expect } from "vitest";
import {
  parseSchedule,
  parseTimes,
  parseDays,
  isDueOn,
  nextDueDate,
  scheduleToText,
  toDateString,
  type ReminderSchedule,
} from "../schedule";

function sched(partial: Partial<ReminderSchedule> = {}): ReminderSchedule {
  return { times: [], days: [], intervalDays: null, ...partial };
}

// Fecha ancla fija: miércoles 2026-12-23 (getDay() = 3)
const ANCHOR = new Date(2026, 11, 23, 9, 0);

describe("parseSchedule — defensivo con jsonb arbitrario", () => {
  it("acepta un schedule válido y normaliza (únicos + ordenados)", () => {
    const s = parseSchedule({ times: ["20:00", "08:00", "08:00"], days: [3, 1, 3, 9], intervalDays: 2 });
    expect(s.times).toEqual(["08:00", "20:00"]);
    expect(s.days).toEqual([1, 3]);
    expect(s.intervalDays).toBe(2);
  });

  it("rechaza horarios con formato inválido y días fuera de rango", () => {
    const s = parseSchedule({ times: ["25:00", "abc", "", "08:00"], days: [-1, 7, 1.5, "2"], intervalDays: 0 });
    expect(s.times).toEqual(["08:00"]);
    expect(s.days).toEqual([]); // "2" como string no es number → descartado
    expect(s.intervalDays).toBeNull();
  });

  it("tolera null/undefined/formas raras sin lanzar", () => {
    for (const raw of [null, undefined, 42, "x", [], { times: "08:00" }]) {
      expect(() => parseSchedule(raw)).not.toThrow();
      const s = parseSchedule(raw);
      expect(Array.isArray(s.times)).toBe(true);
      expect(Array.isArray(s.days)).toBe(true);
    }
  });

  it("intervalDays <= 1 se normaliza a null (modo días de semana)", () => {
    expect(parseSchedule({ intervalDays: 1 }).intervalDays).toBeNull();
    expect(parseSchedule({ intervalDays: -3 }).intervalDays).toBeNull();
  });
});

describe("parseTimes / parseDays", () => {
  it("parseTimes acepta separadores mixtos, deduplica y ordena", () => {
    expect(parseTimes("20:00, 08:00; 08:00\n13:45")).toEqual(["08:00", "13:45", "20:00"]);
  });

  it("parseTimes descarta tokens inválidos pero conserva los válidos", () => {
    expect(parseTimes("08:00, garbage, 7:00pm, 24:00, 09:30")).toEqual(["08:00", "09:30"]);
  });

  it("parseDays acepta string CSV, array y números", () => {
    expect(parseDays("1,3,5")).toEqual([1, 3, 5]);
    expect(parseDays([0, 6, 2])).toEqual([0, 2, 6]);
    expect(parseDays("x, 3, , 5")).toEqual([3, 5]);
  });
});

describe("isDueOn — semántica de vencimiento", () => {
  it("days vacío = vence todos los días", () => {
    expect(isDueOn(sched(), ANCHOR, ANCHOR)).toBe(true);
    expect(isDueOn(sched(), new Date(2027, 0, 1), ANCHOR)).toBe(true);
  });

  it("respeta los días de la semana indicados", () => {
    const s = sched({ days: [1, 3, 5] }); // Lun, Mié, Vie
    expect(isDueOn(s, new Date(2026, 11, 23), ANCHOR)).toBe(true); // Mié
    expect(isDueOn(s, new Date(2026, 11, 24), ANCHOR)).toBe(false); // Jue
    expect(isDueOn(s, new Date(2026, 11, 25), ANCHOR)).toBe(true); // Vie
  });

  it("intervalDays > 1 vence cada N días desde el ancla (ignora days)", () => {
    const s = sched({ intervalDays: 3, days: [1] });
    expect(isDueOn(s, new Date(2026, 11, 23), ANCHOR)).toBe(true); // día 0
    expect(isDueOn(s, new Date(2026, 11, 26), ANCHOR)).toBe(true); // día 3
    expect(isDueOn(s, new Date(2026, 11, 29), ANCHOR)).toBe(true); // día 6
    expect(isDueOn(s, new Date(2026, 11, 27), ANCHOR)).toBe(false); // día 4
  });

  it("fechas anteriores al ancla no vencen en modo intervalo", () => {
    const s = sched({ intervalDays: 2 });
    expect(isDueOn(s, new Date(2026, 11, 22), ANCHOR)).toBe(false);
  });

  it("fechas inválidas → false, nunca lanza", () => {
    expect(isDueOn(sched(), new Date("invalido"), ANCHOR)).toBe(false);
    expect(isDueOn(sched(), ANCHOR, new Date("invalido"))).toBe(false);
  });
});

describe("nextDueDate", () => {
  it("encuentra la próxima fecha de vencimiento en modo días de semana", () => {
    const s = sched({ days: [1, 5] }); // Lun y Vie
    // Desde miércoles 2026-12-23 → el viernes 2026-12-25 vence antes que el lunes 2026-12-28
    expect(nextDueDate(s, ANCHOR, ANCHOR)).toBe("2026-12-25");
  });

  it("si hoy vence, devuelve hoy", () => {
    const s = sched({ days: [3] }); // Mié = día del ancla
    expect(nextDueDate(s, ANCHOR, ANCHOR)).toBe("2026-12-23");
  });

  it("encuentra la próxima fecha en modo intervalo", () => {
    const s = sched({ intervalDays: 5 });
    expect(nextDueDate(s, ANCHOR, ANCHOR)).toBe("2026-12-23"); // día 0
    expect(nextDueDate(s, new Date(2026, 11, 24), ANCHOR)).toBe("2026-12-28"); // día 5
  });

  it("respeta el horizonte (horizonte 0 solo mira hoy)", () => {
    const s = sched({ days: [1] }); // solo lunes
    expect(nextDueDate(s, ANCHOR, ANCHOR, 0)).toBeNull(); //miércoles, horizonte 0
    expect(nextDueDate(s, ANCHOR, ANCHOR, 10)).toBe("2026-12-28");
  });

  it("toDateString genera YYYY-MM-DD con ceros", () => {
    expect(toDateString(new Date(2027, 0, 5))).toBe("2027-01-05");
  });
});

describe("scheduleToText — descripción legible", () => {
  it("vacío = todos los días", () => {
    expect(scheduleToText(sched())).toBe("Todos los días");
  });

  it("7 días = todos los días", () => {
    expect(scheduleToText(sched({ days: [0, 1, 2, 3, 4, 5, 6] }))).toBe("Todos los días");
  });

  it("lista días en orden canónico Dom..Sáb", () => {
    expect(scheduleToText(sched({ days: [5, 1, 1] }))).toBe("Lun, Vie");
  });

  it("incluye horarios cuando existen", () => {
    expect(scheduleToText(sched({ times: ["20:00", "08:00"], days: [3] }))).toBe("Mié · a las 08:00, 20:00");
  });

  it("modo intervalo describe la cadencia", () => {
    expect(scheduleToText(sched({ intervalDays: 3 }))).toBe("Cada 3 días");
  });
});