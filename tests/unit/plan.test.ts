import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import table from "../../data/exercises.json";
import { DAY, daysOf, lastWeeks, toWorkout, type Workout } from "../../src/core/log";
import { fateOf, moveOf, type Zone } from "../../src/core/moves";
import { count, MIRROR, options, plan, rewrite, sessionsUntil, waitingLifts, type Known } from "../../src/core/plan";
import { exampleLog } from "../../src/example/log";
import { id, lift, NOW, set, workout } from "./make";

const known = (...history: Workout[]): Known => ({ history, step: 2.5 });
const one = (w: Workout, zone: Zone = "hand", k = known()) => rewrite(w, { zone }, k);

describe("one workout, for one arm", () => {
  it("leaves legs and trunk as they are, warm-ups included", () => {
    const leg = { ...lift("Leg Extension (Machine)"), sets: [set(20, 12, { type: "warmup" }), set(60, 10)] };
    expect(one(workout(1, "Legs", leg))).toMatchObject([
      { fate: "stays", weight: "same", arm: "free", sets: leg.sets },
    ]);
  });
  it("keeps the weight of a dumbbell, and halves one that both arms shared, down to the plate", () => {
    const w = workout(1, "Pull", lift("Bicep Curl (Dumbbell)", 3, 14), lift("Lat Pulldown (Cable)", 3, 65));
    const [curl, pulldown] = one(w);
    expect(curl).toMatchObject({ fate: "good", weight: "same", sets: [{ kg: 14 }, { kg: 14 }, { kg: 14 }] });
    expect(pulldown).toMatchObject({ fate: "good", weight: "half", sets: [{ kg: 32.5 }, { kg: 32.5 }, { kg: 32.5 }] });
    const light = one(workout(1, "Pull", lift("Lat Pulldown (Cable)", 1, 3)))[0]!;
    expect(light.sets[0]!.kg).toBe(2.5);
  });
  it("puts one dumbbell in the good hand for the legs", () => {
    expect(one(workout(1, "Legs", lift("Lunge (Dumbbell)")))[0]).toMatchObject({ fate: "good", arm: "holds" });
  });
  it("replaces a barbell lift with one the lifter has done, at the weight and reps in their log", () => {
    const old = workout(60, "Push", lift("Iso-Lateral Chest Press (Machine)", 3, 35, 9));
    const now = workout(1, "Push", lift("Bench Press (Barbell)", 4, 80, 5));
    const [bench] = one(now, "hand", known(now, old));
    expect(bench).toMatchObject({
      title: "Iso-Lateral Chest Press (Machine)",
      instead: "Bench Press (Barbell)",
      fate: "swap",
      weight: "own",
      seen: { kg: 35, start: old.start },
    });
    expect(bench!.sets).toEqual(Array.from({ length: 4 }, () => set(35, 9)));
  });
  it("halves the logged weight of a stand-in that both arms used to share", () => {
    const old = workout(60, "Push", lift("Chest Press (Machine)", 3, 70, 9));
    const [bench] = one(workout(1, "Push", lift("Bench Press (Barbell)")), "hand", known(old));
    expect(bench).toMatchObject({ title: "Chest Press (Machine)", weight: "own", sets: [{ kg: 35 }, {}, {}] });
  });
  it("starts a dumbbell at a third of the barbell it stands in for, with reps to find its weight", () => {
    const [bench] = one(workout(1, "Push", lift("Bench Press (Barbell)", 3, 80, 3)));
    expect(bench).toMatchObject({ title: "Bench Press (Dumbbell)", weight: "third" });
    expect(bench!.sets).toEqual(Array.from({ length: 3 }, () => set(22.5, 8)));
    const [eight] = one(workout(1, "Push", lift("Bench Press (Barbell)", 3, 80, 8)));
    expect(eight!.sets[0]).toMatchObject({ kg: 25, reps: 8 });
  });
  it("leaves every other weight empty when the log has none", () => {
    const gym = known(workout(9, "Pull", lift("Lat Pulldown (Cable)")));
    const list = one(
      workout(
        1,
        "Mix",
        lift("Squat (Barbell)", 1, 210, 1),
        lift("Push Up", 3, null, 20),
        lift("Plank", 1, null, null!),
      ),
      "hand",
      gym,
    );
    expect(list.map((l) => [l.weight, l.sets[0]!.kg, l.sets[0]!.reps])).toEqual([
      ["open", null, 8],
      ["open", null, 12],
      ["open", null, 10],
    ]);
  });
  it("gives two barbell lifts two different stand-ins, and none that the workout has already", () => {
    const w = workout(
      1,
      "Push",
      lift("Bench Press (Barbell)"),
      lift("Bench Press (Dumbbell)"),
      lift("Push Up"),
      lift("Bench Press - Wide Grip (Barbell)"),
    );
    const titles = one(w).map((p) => p.title);
    expect(new Set(titles).size).toBe(4);
  });
  it("knows that a leg press needs no arm", () => {
    const squat = workout(1, "Legs", lift("Squat (Barbell)"));
    const gym = known(workout(9, "Pull", lift("Lat Pulldown (Cable)")));
    expect(one(squat, "hand", gym)[0]).toMatchObject({ title: "Leg Press (Machine)", arm: "free" });
  });
  it("sends nobody to a machine who has never logged one", () => {
    const bars = workout(1, "Bars", lift("Squat (Barbell)"), lift("Bench Press (Barbell)"), lift("Deadlift (Barbell)"));
    const titles = one(bars, "hand", known(bars)).map((l) => l.title);
    expect(titles).toEqual(["Squat (Bodyweight)", "Bench Press (Dumbbell)", "Back Extension (Hyperextension)"]);
  });
  it("never gives one arm what takes two, nor an arm to a lift that needs none, whatever was chosen", () => {
    for (const title of ["Squat (Barbell)", "Deadlift (Barbell)", "Leg Extension (Machine)", "Plank"]) {
      const [l] = rewrite(
        workout(1, "Day", lift(title, 3, 100)),
        { zone: "hand", choices: { [id(title)]: "good" } },
        known(),
      );
      expect(l!.fate, title).not.toBe("good");
    }
  });
  it("lets a lift wait when nothing can stand in for it", () => {
    expect(one(workout(1, "Rest", lift("Yoga", 1, null)))[0]).toMatchObject({ fate: "waits", title: "Yoga" });
  });
  it("follows the lifter's own choice over the table", () => {
    const w = workout(1, "Push", lift("Bench Press (Barbell)", 3, 80));
    const choose = (choice: "stays" | "good" | "waits") =>
      rewrite(w, { zone: "hand", choices: { [id("Bench Press (Barbell)")]: choice } }, known())[0];
    expect(choose("stays")).toMatchObject({ fate: "stays", sets: w.lifts[0]!.sets });
    const calf = workout(1, "Legs", lift("Standing Calf Raise (Dumbbell)", 3, 20));
    const held = rewrite(calf, { zone: "hand", choices: { [calf.lifts[0]!.id]: "good" } }, known())[0];
    expect(held).toMatchObject({ fate: "good", arm: "holds" });
    expect(choose("waits")).toMatchObject({ fate: "waits" });
  });
});

describe("a weight for one arm", () => {
  const bench = workout(20, "Bars", lift("Bench Press (Barbell)", 3, 85, 8), lift("Bicep Curl (Barbell)", 3, 45, 8));
  const first = (title: string, kg: number, reps = 8, k = known(bench), choices = {}) => {
    const w = workout(1, "Day", lift(title, 3, kg, reps));
    return rewrite(w, { zone: "hand", choices }, { ...k, history: [w, ...k.history] })[0]!;
  };
  it("is half of a machine with two sides, logged for both", () => {
    expect(first("Iso-Lateral Chest Press (Machine)", 140)).toMatchObject({
      weight: "half",
      pair: 140,
      sets: [{ kg: 70 }, {}, {}],
    });
    expect(first("Iso-Lateral Chest Press (Machine)", 140, 8, known()).sets[0]!.kg).toBe(70);
    const each = first("Iso-Lateral Chest Press (Machine)", 40);
    expect(each).toMatchObject({ weight: "same", sets: [{ kg: 40 }, {}, {}] });
    expect(each.pair).toBeUndefined();
  });
  it("is half of two dumbbells logged together, and all of one", () => {
    expect(first("Bicep Curl (Dumbbell)", 34)).toMatchObject({ pair: 34, sets: [{ kg: 17 }, {}, {}] });
    expect(first("Bicep Curl (Dumbbell)", 18)).toMatchObject({ weight: "same", sets: [{ kg: 18 }, {}, {}] });
    expect(first("Incline Bench Press (Dumbbell)", 76, 8, known())).toMatchObject({
      pair: 76,
      sets: [{ kg: 38 }, {}, {}],
    });
    expect(first("Romanian Deadlift (Dumbbell)", 80)).toMatchObject({
      arm: "holds",
      pair: 80,
      sets: [{ kg: 40 }, {}, {}],
    });
  });
  it("is the logged one when the exercise takes one arm, when it is light, or when the lifter says so", () => {
    expect(first("Single Arm Cable Row", 60).weight).toBe("same");
    expect(first("Concentration Curl", 30).weight).toBe("same");
    expect(first("Goblet Squat", 60).weight).toBe("same");
    const light = known(workout(20, "Bars", lift("Bicep Curl (Barbell)", 3, 10, 8)));
    expect(first("Bicep Curl (Dumbbell)", 9, 8, light).weight).toBe("same");
    const press = "Iso-Lateral Chest Press (Machine)";
    expect(first(press, 140, 8, known(bench), { [id(press)]: "each" })).toMatchObject({
      weight: "same",
      sets: [{ kg: 140 }, {}, {}],
    });
  });
  it("is half of every dumbbell for someone who logs them in pairs, a fly and a raise included", () => {
    const pairs = known(
      workout(20, "All", lift("Bench Press (Barbell)", 3, 60, 8), lift("Bicep Curl (Barbell)", 3, 30, 8)),
      workout(21, "Pairs", lift("Bench Press (Dumbbell)", 3, 44, 10), lift("Bicep Curl (Dumbbell)", 3, 28, 10)),
    );
    expect(first("Chest Fly (Dumbbell)", 28, 10, pairs)).toMatchObject({ pair: 28, sets: [{ kg: 14 }, {}, {}] });
    expect(first("Lateral Raise (Dumbbell)", 18, 12, pairs)).toMatchObject({ pair: 18, sets: [{ kg: 9 }, {}, {}] });
    expect(first("Dumbbell Row", 44, 10, pairs)).toMatchObject({ pair: 44, sets: [{ kg: 22 }, {}, {}] });
    expect(first("Single Arm Cable Row", 30, 10, pairs).pair).toBeUndefined();
    // The same weights are for one arm when the presses and curls are.
    const singles = known(
      workout(20, "All", lift("Bench Press (Barbell)", 3, 100, 8), lift("Bicep Curl (Barbell)", 3, 50, 8)),
      workout(21, "One", lift("Bench Press (Dumbbell)", 3, 40, 10), lift("Bicep Curl (Dumbbell)", 3, 20, 10)),
    );
    expect(first("Lateral Raise (Dumbbell)", 18, 12, singles).weight).toBe("same");
    expect(first("Dumbbell Row", 44, 10, singles).weight).toBe("same");
  });
  it("is half of a fly that weighs as much as a fly with two", () => {
    expect(first("Chest Fly (Dumbbell)", 36, 10)).toMatchObject({ pair: 36, sets: [{ kg: 18 }, {}, {}] });
    expect(first("Chest Fly (Dumbbell)", 20, 10).weight).toBe("same");
  });
  it("gets lighter for a stand-in that was only done for a few heavy reps", () => {
    const old = workout(60, "Push", lift("Iso-Lateral Chest Press (Machine)", 3, 140, 3));
    const w = workout(1, "Push", lift("Bench Press (Barbell)", 3, 85, 5));
    const [l] = rewrite(w, { zone: "hand" }, known(w, old));
    expect(l).toMatchObject({ weight: "own", halved: true, eased: true, pair: 140, seen: { kg: 140, reps: 3 } });
    // 70 kg for three is worth about 60 for eight.
    expect(l!.sets).toEqual(Array.from({ length: 3 }, () => set(60, 8)));
  });
});

describe("the lifter's own stand-in", () => {
  const w = workout(1, "Push", lift("Bench Press (Barbell)"), lift("Bench Press - Wide Grip (Barbell)"));
  const use = (title: string) =>
    rewrite(w, { zone: "hand", choices: { [id("Bench Press (Barbell)")]: `use ${id(title)}` } }, known());
  it("takes the place of the first one, and the next lift gets another", () => {
    expect(use("Chest Press (Machine)").map((p) => p.title)).toEqual([
      "Chest Press (Machine)",
      "Bench Press (Dumbbell)",
    ]);
  });
  it("is offered only when one arm can do it", () => {
    for (const zone of ["hand", "elbow", "shoulder"] as const)
      for (const one of options("squat", zone)) expect(fateOf(moveOf(one, "").use, zone)).not.toBe("swap");
    expect(options("press", "hand")).toContain(id("Chest Press (Machine)"));
  });
});

describe("the weeks with one arm", () => {
  const ours = (ago: number, ...lifts: ReturnType<typeof lift>[]) => workout(ago, "Pull · good arm", ...lifts);
  it("give the weights from then on, never halved again", () => {
    const usual = workout(20, "Pull", lift("Lat Pulldown (Cable)", 3, 65), lift("Pull Up", 3, null, 8));
    const done = ours(2, lift("Lat Pulldown (Cable)", 3, 35, 9), lift("Single Arm Lat Pulldown", 3, 30, 11));
    const [pulldown, pullUp] = rewrite(usual, { zone: "hand" }, known(done, usual));
    expect(pulldown).toMatchObject({
      fate: "good",
      weight: "own",
      seen: { kg: 35 },
      sets: [{ kg: 35, reps: 9 }, {}, {}],
    });
    expect(pullUp).toMatchObject({
      title: "Single Arm Lat Pulldown",
      weight: "own",
      sets: [{ kg: 30, reps: 11 }, {}, {}],
    });
  });
  it("don't halve a machine twice when it stands in for a barbell lift", () => {
    const usual = workout(20, "Push", lift("Bench Press (Barbell)", 3, 80));
    const done = workout(2, "Push · good arm", lift("Chest Press (Machine)", 3, 40, 10));
    expect(rewrite(usual, { zone: "hand" }, known(done, usual))[0]).toMatchObject({
      title: "Chest Press (Machine)",
      sets: [{ kg: 40 }, {}, {}],
    });
  });
});

describe("the sets for the arm in the cast", () => {
  const legs = (ago: number) => workout(ago, "Legs", lift("Leg Extension (Machine)"));
  const arms = (ago: number) => workout(ago, "Arms", lift("Bicep Curl (Dumbbell)"), lift("Triceps Rope Pushdown"));
  const make = (log: Workout[], zone: Zone) => {
    const weeks = lastWeeks(log, NOW);
    const k = known(...log);
    const days = plan(daysOf(weeks), weeks.weeks, { zone }, k);
    return { days, tally: count(weeks, days, { zone }, k) };
  };
  const everyWeek = (day: (ago: number) => Workout, first: number) => [0, 1, 2, 3].map((w) => day(first + 7 * w));

  it("are the ones already there, when they train the muscles that rest", () => {
    const { days } = make([...everyWeek(arms, 1), ...everyWeek(arms, 3), ...everyWeek(arms, 5)], "elbow");
    expect(days[0]!.lifts.map((l) => [l.mirror, l.added])).toEqual([
      [true, false],
      [true, false],
    ]);
  });
  it("are added until each muscle gets three sessions a week, and no more", () => {
    const machines = ["Leg Extension", "Leg Press", "Lying Leg Curl", "Standing Calf Raise", "Crunch"];
    const five = machines.flatMap((m, d) =>
      everyWeek((ago) => workout(ago, `Day ${d}`, lift(`${m} (Machine)`)), d + 1),
    );
    const { days, tally } = make(five, "hand");
    const added = days.map((d) => d.lifts.filter((l) => l.added).length);
    expect(added.reduce((a, b) => a + b, 0)).toBe(6);
    expect(added.filter((n) => n === 2)).toHaveLength(3);
    expect(tally.mirror).toBe(18);
  });
  it("train the elbow on both sides in a cast above it, and in a sling", () => {
    for (const zone of ["elbow", "shoulder"] as const) {
      const { days } = make(everyWeek(legs, 1), zone);
      expect(days[0]!.lifts.filter((l) => l.mirror).map((l) => l.title)).toHaveLength(2);
      expect(MIRROR[zone]).toEqual(expect.arrayContaining(["curl", "triceps"]));
    }
  });
  it("take their weight from the log too", () => {
    const curls = workout(40, "Old", lift("Seated Palms Up Wrist Curl", 3, 12, 15));
    const { days } = make([...everyWeek(legs, 1), curls], "hand");
    const added = days[0]!.lifts.find((l) => l.title === "Seated Palms Up Wrist Curl");
    expect(added).toMatchObject({ added: true, weight: "own", sets: [{ kg: 12, reps: 10 }, {}, {}] });
  });
  it("never ask for ten slow reps with a weight that was done for five", () => {
    const heavy = workout(40, "Old", lift("Bicep Curl (Dumbbell)", 3, 44, 5));
    const { days } = make([...everyWeek(legs, 1), heavy], "elbow");
    const curl = days[0]!.lifts.find((l) => l.title === "Bicep Curl (Dumbbell)")!;
    expect(curl).toMatchObject({ added: true, halved: true, eased: true, pair: 44 });
    expect(curl.sets).toEqual(Array.from({ length: 3 }, () => set(17.5, 10)));
  });
});

describe("the count of a week", () => {
  const log = exampleLog(NOW).map(toWorkout);
  const weeks = lastWeeks(log, NOW);
  it.each(["hand", "elbow", "shoulder"] as const)("adds up for the example with a %s out", (zone) => {
    const days = plan(daysOf(weeks), weeks.weeks, { zone }, known(...log));
    const c = count(weeks, days, { zone }, known(...log));
    expect(c.stays + c.good + c.swap + c.waits).toBe(c.total);
    expect(c.total).toBe(Math.round(weeks.workouts.flatMap((w) => w.lifts.flatMap((l) => l.sets)).length / 4));
    expect(c.stays).toBeGreaterThan(3);
  });
  it("has fewer sets that stay with a shoulder out than with a wrist", () => {
    const stays = (zone: Zone) => count(weeks, [], { zone }, known(...log)).stays;
    expect(stays("shoulder")).toBeLessThan(stays("hand"));
  });
  it("leaves cardio out", () => {
    const w = [workout(1, "Run", lift("Running", 1, null), lift("Crunch", 3, null))];
    expect(count({ workouts: w, weeks: 1 }, [], { zone: "hand" }, known()).total).toBe(3);
  });
});

describe("the lifts that wait", () => {
  it("are the ones for two arms, with the weight to come back to, the heaviest first", () => {
    const w = [
      workout(2, "Push", lift("Bench Press (Barbell)", 3, 80, 5), lift("Pull Up", 3, null), lift("Plank", 1, null)),
      workout(9, "Legs", lift("Squat (Barbell)", 3, 120, 5), lift("Leg Press (Machine)", 3, 200)),
      workout(16, "Push", lift("Bench Press (Barbell)", 3, 90, 2)),
    ];
    const list = waitingLifts({ workouts: w, weeks: 4 }, { zone: "hand" }, known(...w));
    expect(list.map((l) => [l.title, l.kg, l.reps])).toEqual([
      ["Squat (Barbell)", 120, 5],
      ["Bench Press (Barbell)", 80, 5],
    ]);
  });
  it("come back after a number of workouts at the usual pace", () => {
    const w = Array.from({ length: 12 }, (_, i) => workout(1 + 2 * i, "Any"));
    expect(sessionsUntil({ workouts: w, weeks: 4 }, NOW + 28 * DAY, NOW)).toBe(12);
    expect(sessionsUntil({ workouts: w, weeks: 4 }, NOW - DAY, NOW)).toBe(0);
  });
});

describe("any workout, for any injury", () => {
  const ids = Object.keys(table.moves);
  const lifts = fc.uniqueArray(fc.constantFrom(...ids), { minLength: 1, maxLength: 9 });
  it("never asks anything of the arm that is out, never repeats an exercise, and never adds weight", () => {
    fc.assert(
      fc.property(lifts, fc.constantFrom<Zone>("hand", "elbow", "shoulder"), (chosen, zone) => {
        const w: Workout = {
          ...workout(1, "Any"),
          lifts: chosen.map((x) => ({ id: x, title: moveOf(x, "").title, superset: null, sets: [set(40, 8)] })),
        };
        const out = rewrite(w, { zone }, known(w));
        const done = out.filter((p) => p.fate !== "waits");
        expect(out).toHaveLength(chosen.length);
        for (const p of done) expect(fateOf(moveOf(p.id, p.title).use, zone), p.title).not.toBe("swap");
        expect(new Set(done.map((p) => p.id)).size).toBe(done.length);
        for (const p of done) for (const s of p.sets) expect(s.kg ?? 0).toBeLessThanOrEqual(40);
      }),
      { numRuns: 400 },
    );
  });
});
