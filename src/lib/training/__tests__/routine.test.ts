import { describe, it, expect } from "vitest";
import { groupByDay, nextDayOrder, buildRoutineSnapshot, formatTargets } from "../routine";

describe("groupByDay", () => {
  it("agrupa por día, ordena grupos por day_order y ejercicios por order_index", () => {
    const rows = [
      { day_name: "Legs", day_order: 2, order_index: 0 },
      { day_name: "Push", day_order: 1, order_index: 1 },
      { day_name: null, day_order: null, order_index: 2 },
      { day_name: "Push", day_order: 1, order_index: 0 },
      { day_name: "Legs", day_order: 2, order_index: 3 },
    ];
    const groups = groupByDay(rows);
    expect(groups.map((g) => g.day)).toEqual(["Push", "Legs", ""]);
    expect(groups[0].items.map((i) => i.order_index)).toEqual([0, 1]);
    expect(groups[1].items.map((i) => i.order_index)).toEqual([0, 3]);
  });

  it("vacío → []", () => {
    expect(groupByDay([])).toEqual([]);
  });
});

describe("nextDayOrder", () => {
  it("día nuevo recibe el siguiente ordinal (1-based)", () => {
    const existing = [
      { day_name: "Push", day_order: 1 },
      { day_name: "Legs", day_order: 2 },
    ];
    expect(nextDayOrder(existing, "Pull")).toBe(3);
  });

  it("reutiliza el day_order si el día ya existe (tolerante a mayúsculas/espacios)", () => {
    const existing = [{ day_name: "Push A", day_order: 1 }];
    expect(nextDayOrder(existing, " push a ")).toBe(1);
  });

  it("día vacío/null → null", () => {
    expect(nextDayOrder([], "")).toBeNull();
    expect(nextDayOrder([], null)).toBeNull();
    expect(nextDayOrder([], "   ")).toBeNull();
  });
});

describe("buildRoutineSnapshot", () => {
  const row = (over: Record<string, unknown>) => ({
    exercise_id: "e1",
    exercise_name: "Press banca",
    primary_muscle: "chest",
    day_name: "Push",
    day_order: 1,
    order_index: 0,
    target_sets: 4,
    target_reps: "8-12",
    target_rir: 2,
    ...over,
  });

  it("ordena por day_order (nulls al final) y order_index", () => {
    const snap = buildRoutineSnapshot([
      row({ order_index: 1, day_name: "Legs", day_order: 2 }),
      row({ order_index: 0, day_name: null, day_order: null }),
      row({ order_index: 2 }),
    ]);
    expect(snap.map((s) => [s.day_name, s.order_index])).toEqual([
      ["Push", 2],
      ["Legs", 1],
      [null, 0],
    ]);
  });

  it("conserva los campos del objetivo", () => {
    const [entry] = buildRoutineSnapshot([row({ target_sets: 3, target_reps: "5", target_rir: 0 })]);
    expect(entry).toMatchObject({ target_sets: 3, target_reps: "5", target_rir: 0, name: "Press banca" });
  });
});

describe("formatTargets", () => {
  it("series × reps @RIR", () => {
    expect(formatTargets({ target_sets: 4, target_reps: "8-12", target_rir: 2 })).toBe("4×8-12 @RIR 2");
  });
  it("solo reps", () => {
    expect(formatTargets({ target_sets: null, target_reps: "12", target_rir: null })).toBe("12");
  });
  it("sin objetivo → vacío", () => {
    expect(formatTargets({ target_sets: null, target_reps: null, target_rir: null })).toBe("");
  });
});