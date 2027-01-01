import { describe, expect, it } from "vitest";
import table from "../../data/exercises.json";
import { fateOf, guess, moveOf, other, standIns, titleOf, type Family, type Zone } from "../../src/core/moves";
import { MIRROR } from "../../src/core/plan";
import { id } from "./make";

const ZONES: Zone[] = ["hand", "elbow", "shoulder"];
const fates = (title: string) => ZONES.map((z) => fateOf(moveOf(id(title), title).use, z));

describe("what each exercise asks of the arms", () => {
  it.each([
    ["Leg Extension (Machine)", ["stays", "stays", "stays"]],
    ["Bench Press (Barbell)", ["swap", "swap", "swap"]],
    ["Bicep Curl (Dumbbell)", ["good", "good", "good"]],
    ["Lat Pulldown (Cable)", ["good", "good", "good"]],
    ["Lunge (Dumbbell)", ["good", "good", "good"]],
    ["Crunch", ["stays", "stays", "swap"]],
    ["Hollow Rock", ["stays", "stays", "swap"]],
    ["Crunch (Weighted)", ["good", "good", "good"]],
    ["Squat (Suspension)", ["swap", "swap", "swap"]],
    ["Squat (Barbell)", ["swap", "swap", "swap"]],
    ["Hack Squat (Machine)", ["stays", "stays", "swap"]],
    ["Lying Leg Curl (Machine)", ["stays", "stays", "swap"]],
    ["Lateral Raise (Machine)", ["stays", "good", "good"]],
    ["Running", ["stays", "stays", "swap"]],
    ["Box Jump", ["swap", "swap", "swap"]],
    ["Plank", ["swap", "swap", "swap"]],
    ["Push Up", ["swap", "swap", "swap"]],
  ])("%s with a wrist, an elbow or a shoulder out: %j", (title, expected) => expect(fates(title)).toEqual(expected));

  it("covers every built-in exercise once, with a known use and family", () => {
    const moves = Object.values(table.moves);
    expect(moves.length).toBe(452);
    for (const [title, use, family] of moves as [string, string, string][]) {
      expect(
        ["none", "reach", "trap", "pad", "prone", "jolt", "jump", "one", "split", "hold", "both"],
        title,
      ).toContain(use);
      expect(Object.keys(table.standIns), title).toContain(family);
    }
  });
  it("has no barbell lift with two hands that one arm is told to do", () => {
    const wrong = (Object.values(table.moves) as [string, string, string][]).filter(
      ([title, use]) => /barbell|smith/i.test(title) && !/single arm|meadows/i.test(title) && use !== "both",
    );
    expect(wrong).toEqual([]);
  });
  it("names stand-ins that exist and that one arm can do, for every injury", () => {
    for (const [family, ids] of Object.entries(table.standIns)) {
      for (const one of ids) expect(titleOf(one), `${family} ${one}`).not.toBe("");
      if (ids.length === 0) continue;
      for (const zone of ZONES)
        expect(
          ids.some((one) => fateOf(moveOf(one, "").use, zone) !== "swap"),
          `${family} with a ${zone} out`,
        ).toBe(true);
    }
  });
  it("never sends someone with an arm out to a jump", () => {
    for (const ids of Object.values(table.standIns))
      for (const one of ids) expect(["jump", "jolt"], titleOf(one)).not.toContain(moveOf(one, "").use);
  });
  it("always has an exercise for the muscles in the cast", () => {
    for (const zone of ZONES)
      for (const family of MIRROR[zone]) expect(standIns(family as Family).length).toBeGreaterThan(0);
  });
  it("knows the other side", () => expect([other("left"), other("right")]).toEqual(["right", "left"]));
});

describe("an exercise that the lifter made", () => {
  const custom = (title: string, equipment: string, primary_muscle_group: string) =>
    guess({ id: "x", title, equipment, primary_muscle_group });
  it.each([
    ["My bar row", "barbell", "upper_back", "both", "row"],
    ["Landmine row, one arm", "barbell", "upper_back", "one", "row"],
    ["Pinky curl", "dumbbell", "biceps", "one", "curl"],
    ["My dumbbell pullover", "dumbbell", "chest", "both", "press"],
    ["Single arm pullover", "dumbbell", "chest", "one", "press"],
    ["Step over", "dumbbell", "quadriceps", "hold", "squat"],
    ["Hammer chest", "machine", "chest", "split", "press"],
    ["Unilateral pulley", "machine", "lats", "one", "pulldown"],
    ["Old leg press", "machine", "quadriceps", "none", "squat"],
    ["Bench dips on rings", "none", "triceps", "both", "triceps"],
    ["Single Arm Row", "other", "upper_back", "one", "row"],
    ["Rowing à un bras", "other", "upper_back", "one", "row"],
    ["Remo con un brazo", "none", "upper_back", "one", "row"],
    ["Remada com um braço", "machine", "upper_back", "one", "row"],
    ["Rematore con un braccio", "other", "upper_back", "one", "row"],
    ["Einarmiges Rudern", "machine", "upper_back", "one", "row"],
    ["Barre au front", "dumbbell", "triceps", "both", "triceps"],
    ["Überzüge", "dumbbell", "chest", "both", "press"],
    ["Frog crunch", "none", "abdominals", "none", "abs"],
    ["Something", "other", "other", "both", "wait"],
  ])("%s (%s, %s) is %s, %s", (title, equipment, muscle, use, family) =>
    expect(custom(title, equipment, muscle)).toMatchObject({ use, family, guess: true }),
  );
  it("is taken as needing both arms when Hevy says nothing about it", () => {
    expect(moveOf("unknown", "Mystery lift")).toMatchObject({ title: "Mystery lift", use: "both", guess: true });
  });
});
