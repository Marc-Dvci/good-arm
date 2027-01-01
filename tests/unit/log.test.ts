import { describe, expect, it } from "vitest";
import { daysOf, isOurs, lastWeeks, latestBest, toWorkout, working, withoutSlips } from "../../src/core/log";
import { exampleLog } from "../../src/example/log";
import { titleOf } from "../../src/core/moves";
import { id, lift, NOW, set, workout } from "./make";

const push = (ago: number) => workout(ago, "Push", lift("Bench Press (Barbell)"));
const pull = (ago: number) => workout(ago, "Pull", lift("Pull Up"));

describe("a workout from Hevy", () => {
  it("keeps what the plan needs, and drops exercises without sets", () => {
    const w = toWorkout({
      id: "1",
      title: "  Push ",
      routine_id: "r",
      start_time: "2026-12-28T17:30:00Z",
      exercises: [
        { title: "Plank", exercise_template_id: "P", superset_id: 1, sets: [{ type: "normal", duration_seconds: 60 }] },
        { title: "Empty", exercise_template_id: "E", sets: [] },
        { title: "Sled Push", exercise_template_id: "S", sets: [{ weight_kg: 60, distance_meters: 20 }] },
      ],
    });
    expect(w).toMatchObject({ title: "Push", routine: "r", start: Date.parse("2026-12-28T17:30:00Z") });
    expect(w.lifts).toEqual([
      { id: "P", title: "Plank", superset: 1, sets: [{ type: "normal", kg: null, reps: null, seconds: 60 }] },
      { id: "S", title: "Sled Push", superset: null, sets: [{ type: "normal", kg: 60, reps: null, meters: 20 }] },
    ]);
    expect(toWorkout({ id: "2", start_time: "2026-12-28T17:30:00Z", exercises: [] }).title).toBe("Workout");
  });
  it("counts working sets without the warm-ups", () => {
    expect(working([set(20, 10, { type: "warmup" }), set(40, 10), set(40, 6, { type: "failure" })])).toHaveLength(2);
  });
});

describe("the last four weeks", () => {
  it("end at the latest usual workout, so that weeks of rest after an injury don't count", () => {
    const log = [push(40), pull(42), push(60), push(70)];
    expect(lastWeeks(log, NOW).workouts.map((w) => w.id)).toEqual(["Push 40", "Pull 42", "Push 60"]);
    expect(lastWeeks(log, NOW).weeks).toBe(4);
  });
  it("leave out the workouts done with one arm, and those still to come", () => {
    const one = { ...push(2), title: "Push · good arm" };
    expect(isOurs(one.title)).toBe(true);
    expect(isOurs("Push")).toBe(false);
    expect(lastWeeks([one, push(-1), push(10)], NOW).workouts.map((w) => w.id)).toEqual(["Push 10"]);
  });
  it("are fewer for someone who has just started, and never less than one", () => {
    expect(lastWeeks([push(1), push(8)], NOW).weeks).toBe(2);
    expect(lastWeeks([push(1)], NOW).weeks).toBe(1);
    expect(lastWeeks([], NOW)).toEqual({ workouts: [], weeks: 1 });
  });
  it("give each workout once by its name, the latest version, the most frequent first", () => {
    const days = daysOf(lastWeeks([pull(1), push(2), { ...push(5), title: "PUSH" }, pull(9), push(12)], NOW));
    expect(days.map((d) => [d.title, d.times, d.latest.id])).toEqual([
      ["Push", 3, "Push 2"],
      ["Pull", 2, "Pull 1"],
    ]);
  });
});

describe("the weight an exercise was last done with", () => {
  it("is the heaviest working set of its latest workout", () => {
    const bench = id("Bench Press (Barbell)");
    const mixed = {
      ...lift("Bench Press (Barbell)"),
      sets: [set(100, 3, { type: "warmup" }), set(60, 10), set(70, 5)],
    };
    const log = [push(9), workout(3, "Push", mixed), workout(1, "Push", lift("Bench Press (Barbell)", 3, null))];
    expect(latestBest(log, bench)).toEqual({ kg: 70, reps: 5, start: log[1]!.start });
    expect(latestBest(log, id("Pull Up"))).toBeUndefined();
  });
});

describe("the example", () => {
  it("uses Hevy's own exercises under their own names", () => {
    for (const w of exampleLog(NOW)) for (const e of w.exercises) expect(titleOf(e.exercise_template_id)).toBe(e.title);
  });
  it("ends two days ago", () => {
    expect(exampleLog(NOW)[0]!.start_time.slice(0, 10)).toBe("2026-12-28");
  });
});

describe("a slip of the thumb", () => {
  const press = (ago: number, kg: number) => workout(ago, "Legs", lift("Leg Press (Machine)", 2, kg));
  it("goes back to the usual weight of that lift", () => {
    const [first] = withoutSlips([press(1, 2400), press(4, 240), press(8, 230), press(12, 220)]);
    expect(first!.lifts[0]!.sets.map((s) => s.kg)).toEqual([240, 240]);
  });
  it("leaves progress and short logs alone", () => {
    const log = [press(1, 260), press(4, 240), press(8, 200), press(12, 120)];
    expect(withoutSlips(log)).toEqual(log);
    const short = [press(1, 2400), press(4, 240)];
    expect(withoutSlips(short)).toEqual(short);
  });
});
