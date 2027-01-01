import { describe, expect, it } from "vitest";
import { daysOf, isOurs, lastWeeks } from "../../src/core/log";
import { plan } from "../../src/core/plan";
import { routineTitle, toBody } from "../../src/core/save";
import { dose, headline, how, noteFor, source, step, weight } from "../../src/app/words";
import { id, lift, NOW, set, workout } from "./make";

const w = workout(
  1,
  "Push",
  { ...lift("Bench Press (Barbell)", 3, 80, 5), superset: 1 },
  { ...lift("Lateral Raise (Dumbbell)", 3, 10, 12), superset: 1 },
  { ...lift("Yoga", 1, null), superset: 2 },
  { ...lift("Crunch", 3, null, 20), superset: 2 },
  lift("Triceps Rope Pushdown", 3, 30),
);
const weeks = lastWeeks([w], NOW);
const [day] = plan(daysOf(weeks), 1, { zone: "elbow" }, { history: [w], step: 2.5 });
const out = { side: "left", zone: "elbow" } as const;

describe("a routine for Hevy", () => {
  const body = toBody(
    day!,
    (l) => noteFor(l, out),
    "Until 28 January.",
    (l) => (l.source === id("Lateral Raise (Dumbbell)") ? 90 : null),
  );
  it("has a name that this app recognises later", () => {
    expect(body.title).toBe("Push · good arm");
    expect(isOurs(routineTitle({ title: "Legs" }))).toBe(true);
  });
  it("leaves out what waits, and keeps supersets of two", () => {
    expect(body.exercises).toMatchObject([
      { exercise_template_id: id("Bench Press (Dumbbell)"), superset_id: 1 },
      { exercise_template_id: id("Lateral Raise (Dumbbell)"), superset_id: 1, rest_seconds: 90 },
      { exercise_template_id: id("Crunch"), superset_id: null, rest_seconds: null },
      { exercise_template_id: id("Triceps Rope Pushdown"), superset_id: null },
      { exercise_template_id: id("Bicep Curl (Dumbbell)") },
    ]);
  });
  it("says on each exercise what to do, and nothing on those that stay", () => {
    const notes = (body.exercises as { pinned_notes?: { content: string }[] }[]).map(
      (e) => e.pinned_notes?.[0]?.content,
    );
    expect(notes).toEqual([
      "Right arm only. Stands in for Bench Press (Barbell). The weight is a first guess, about a third of your barbell. Adjust it.",
      "Right arm only.",
      undefined,
      "Right arm only. Half of your usual weight. Mirror set for your left elbow: 3 to 4 seconds on the way down.",
      "Right arm only. Start light. Mirror set for your left elbow: 3 to 4 seconds on the way down.",
    ]);
  });
  it("sends every set with its weight and reps", () => {
    expect((body.exercises[3] as { sets: object[] }).sets[0]).toEqual({
      type: "normal",
      weight_kg: 15,
      reps: 10,
      distance_meters: null,
      duration_seconds: null,
      custom_metric: null,
    });
  });
});

describe("the words on the page", () => {
  const lifts = day!.lifts;
  it("say what the good arm does and where the weight comes from", () => {
    expect(lifts.map((l) => how(l, out))).toEqual([
      "right arm",
      "right arm",
      "waits for both arms",
      "as it is",
      "right arm",
      "right arm",
    ]);
    expect(lifts.map((l) => source(l, "kg"))).toEqual([
      "about a third of your barbell weight",
      "your usual weight",
      "",
      "",
      "half of your usual weight",
      "not in your log yet, start light",
    ]);
  });
  it("give sets, reps and weight in one line", () => {
    const sets = (...s: [number | null, number | null][]) => ({
      fate: "good" as const,
      sets: s.map(([k, r]) => set(k, r)),
    });
    expect(dose(sets([40, 10], [40, 10]), "kg")).toBe("2 × 10, 40\u00a0kg");
    expect(dose(sets([40, 8], [42.5, 6]), "kg")).toBe("2 × 6 to 8, 40 to 42.5\u00a0kg");
    expect(dose(sets([null, 12]), "kg")).toBe("1 × 12");
    expect(dose(sets([null, null], [null, null]), "kg")).toBe("2 sets");
  });
  it("say when a logged weight was halved, or made lighter for more reps", () => {
    const [curl] = lifts.filter((l) => l.title === "Bicep Curl (Dumbbell)");
    const own = { ...curl!, weight: "own" as const, seen: { kg: 44, reps: 5, start: NOW }, sets: [set(17.5, 10)] };
    expect(source({ ...own, halved: true }, "kg")).toMatch(/^half of your last weight for it, \d+ \w+/);
    expect(source({ ...own, eased: true }, "kg")).toBe("your last 44\u00a0kg × 5, made lighter for 10 reps");
    expect(source({ ...own, eased: true, halved: true }, "kg")).toBe(
      "half of your last 44\u00a0kg × 5, and lighter for 10 reps",
    );
    expect(noteFor({ ...own, eased: true, halved: true }, out)).toBe(
      "Right arm only. Half of your last weight for it. Lighter than last time, for 10 reps. Mirror set for your left elbow: 3 to 4 seconds on the way down.",
    );
    expect(noteFor({ ...own, pair: 44 }, out)).toContain(
      "Half of what you logged, which looks like both arms together.",
    );
  });
  it("use the lifter's own unit", () => {
    expect(weight(61.235, "lbs")).toBe("135\u00a0lb");
    expect(weight(step("lbs"), "lbs")).toBe("5\u00a0lb");
    expect(step("kg")).toBe(2.5);
  });
  it("open on the sets that still stand", () => {
    const week = { stays: 16, good: 20, swap: 33, waits: 0, total: 69, mirror: 17 };
    expect(headline(week)).toBe("You keep all 69 weekly sets, 33 with another exercise.");
    expect(headline({ ...week, swap: 25, waits: 8 })).toBe("You keep 61 of 69 weekly sets, 25 with another exercise.");
    expect(headline({ ...week, good: 53, swap: 0 })).toBe("You keep all 69 weekly sets.");
  });
  it("don't say that a week is kept when nearly all of it is replaced", () => {
    const week = { stays: 0, good: 0, swap: 42, waits: 0, total: 42, mirror: 9 };
    expect(headline(week)).toBe("You can still do all 42 weekly sets, with other exercises.");
    expect(headline({ ...week, good: 4, swap: 38 })).toBe(
      "You can still do all 42 weekly sets, 38 of them with another exercise.",
    );
    expect(headline({ ...week, swap: 36, waits: 6 })).toBe(
      "You can still do 36 of 42 weekly sets, with other exercises.",
    );
  });
});
