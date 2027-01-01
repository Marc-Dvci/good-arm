import { DAY, type Best } from "../core/log";
import { other, type Side, type Zone } from "../core/moves";
import type { Count, Planned } from "../core/plan";

export const KG_PER_LB = 0.45359237;
export type Unit = "kg" | "lbs";
export function weight(kg: number, unit: Unit): string {
  const n = unit === "kg" ? kg : kg / KG_PER_LB;
  // The space keeps the number and its unit on one line.
  return `${Number(n.toFixed(n % 1 > 0.04 && n % 1 < 0.96 ? 1 : 0))}\u00a0${unit === "kg" ? "kg" : "lb"}`;
}
/** The smallest jump on most machines, in kilograms. */
export const step = (unit: Unit): number => (unit === "lbs" ? 5 * KG_PER_LB : 2.5);

export function day(ms: number, now = Date.now()): string {
  const far = Math.abs(now - ms) > 300 * DAY;
  return new Date(ms).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    ...(far ? { year: "numeric" } : {}),
  });
}
export const plain = (title: string): string => title.replace(/ \((.*)\)$/, "");
export const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;

export const ZONES: Record<Zone, string> = { hand: "wrist", elbow: "elbow", shoulder: "shoulder" };
export const ZONE_NAMES: Record<Zone, string> = {
  hand: "wrist or hand",
  elbow: "elbow or forearm",
  shoulder: "shoulder",
};
/** What holds the arm. */
export const holds = (zone: Zone): string => (zone === "shoulder" ? "sling" : "cast");

export interface Out {
  side: Side;
  zone: Zone;
}

/** A weight hugged to the chest, or one of two dumbbells. */
const held = (title: string): string => (/weighted/i.test(title) ? "the weight" : "one dumbbell");

/** What to do with an exercise, in a few words, beside its name. */
export function how(l: Planned, { side }: Out): string {
  const arm = other(side);
  if (l.fate === "stays") return "as it is";
  if (l.fate === "waits") return "waits for both arms";
  if (l.arm === "free") return "no arm needed";
  if (l.arm === "holds") return `${held(l.title)}, ${arm} hand`;
  return `${arm} arm`;
}

/** Where the weight comes from. */
export function source(l: Planned, unit: Unit): string {
  const seen = (b: Best) =>
    l.eased
      ? `${l.halved ? "half of " : ""}your last ${weight(b.kg, unit)} × ${b.reps}, ${l.halved ? "and lighter" : "made lighter"} for ${l.sets[0]?.reps} reps`
      : `${l.halved ? "half of " : ""}your last weight for it, ${day(b.start)}`;
  if (l.fate === "waits") return "";
  if (l.weight === "half") return "half of your usual weight";
  if (l.weight === "own" && l.seen) return seen(l.seen);
  if (l.weight === "third") return "about a third of your barbell weight";
  if (l.weight === "open") return "not in your log yet, start light";
  return l.weight === "same" && l.fate === "good" ? "your usual weight" : "";
}

/** Weights and reps in one line: 3 × 10 at 40 kg, or 22.5 to 25 kg. */
export function dose(l: Pick<Planned, "sets" | "fate">, unit: Unit): string {
  const work = l.sets.filter((s) => s.type !== "warmup");
  const reps = work.map((s) => s.reps ?? 0);
  const [low, high] = [Math.min(...reps), Math.max(...reps)];
  const kgs = work.map((s) => s.kg ?? 0);
  const [light, heavy] = [Math.min(...kgs), Math.max(...kgs)];
  const at =
    heavy > 0
      ? weight(light, unit) === weight(heavy, unit)
        ? weight(heavy, unit)
        : `${weight(light, unit).split("\u00a0")[0]} to ${weight(heavy, unit)}`
      : "";
  if (high === 0) return many(work.length, "set");
  return `${work.length} × ${low === high ? low : `${low} to ${high}`}${at ? `, ${at}` : ""}`;
}

/** The note that Hevy shows on the exercise during the workout. */
export function noteFor(l: Planned, out: Out): string {
  const arm = other(out.side);
  const Arm = arm === "left" ? "Left" : "Right";
  const text: string[] = [];
  if (l.fate === "stays") return "";
  if (l.arm === "holds")
    text.push(`${held(l.title) === "one dumbbell" ? "One dumbbell" : "Hold the weight"}, in the ${arm} hand.`);
  if (l.arm === "works") text.push(`${Arm} arm only.`);
  if (l.instead) text.push(`Stands in for ${l.instead}.`);
  if (l.pair) text.push("Half of what you logged, which looks like both arms together.");
  else if (l.weight === "half") text.push("Half of your usual weight.");
  else if (l.halved) text.push("Half of your last weight for it.");
  if (l.eased) text.push(`Lighter than last time, for ${l.sets[0]?.reps} reps.`);
  if (l.weight === "third") text.push("The weight is a first guess, about a third of your barbell. Adjust it.");
  if (l.weight === "open") text.push("Start light.");
  if (l.mirror) text.push(`Mirror set for your ${out.side} ${ZONES[out.zone]}: 3 to 4 seconds on the way down.`);
  return text.join(" ");
}

/** How much of the week is left, and how much of that is another exercise now. When nearly all of it is, nothing was kept. */
export function headline({ total, waits, swap }: Count): string {
  const kept = total - waits;
  if (kept > 0 && swap >= 0.75 * kept)
    return `You can still do ${waits > 0 ? `${kept} of` : "all"} ${many(total, "weekly set")}, ${swap === kept ? "with other exercises" : `${swap} of them with another exercise`}.`;
  const keep =
    waits > 0 ? `You keep ${kept} of ${many(total, "weekly set")}` : `You keep all ${many(total, "weekly set")}`;
  return swap > 0 ? `${keep}, ${swap} with another exercise.` : `${keep}.`;
}
