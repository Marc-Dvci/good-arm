import {
  DAY,
  isOurs,
  latestBest,
  working,
  type Best,
  type DayOf,
  type Lift,
  type Weeks,
  type Workout,
  type WorkSet,
} from "./log";
import {
  byItself,
  fateOf,
  isoLateral,
  moveOf,
  needsMachine,
  oneArmed,
  standIns,
  titleOf,
  type Family,
  type Fate,
  type Move,
  type Template,
  type Use,
  type Zone,
} from "./moves";

/**
 * What the lifter decided for an exercise, instead of the table: one of the answers, or the stand-in they want. `each`: the weight they log
 * is for one arm.
 */
export type Choice = "stays" | "good" | "waits" | "each" | `use ${string}`;
export interface Injury {
  zone: Zone;
  choices?: Record<string, Choice>;
}
export interface Known {
  /** Every workout, for the weights of the stand-ins. */
  history: Workout[];
  custom?: Record<string, Template>;
  /** The smallest jump on the rack, in kilograms. */
  step: number;
}

/** Where the weight of a set comes from. `third`: of the barbell it stands in for, to start with. `open`: nothing in the log says it, so it is left empty. */
export type WeightFrom = "same" | "half" | "own" | "third" | "open" | "none";
export interface Planned {
  id: string;
  title: string;
  fate: Fate;
  /** The exercise it replaces. */
  instead?: string;
  /** Trains the muscles that are in the cast, on the other side. */
  mirror: boolean;
  /** Not in the usual workout: added for the arm in the cast. */
  added: boolean;
  /** What the good arm does: the whole set, nothing, or holding one dumbbell for the legs. */
  arm: "works" | "free" | "holds";
  guess: boolean;
  weight: WeightFrom;
  /** Where an `own` weight was read. */
  seen?: Best;
  /** An `own` weight that both arms shared, cut in half. */
  halved?: true;
  /** An `own` weight made lighter, because it was logged for fewer reps than asked here. */
  eased?: true;
  /** The logged weight, when it is more than one arm lifts and so was counted as both arms together. */
  pair?: number;
  superset: number | null;
  sets: WorkSet[];
  /** The exercise in the usual workout, which the lifter's choices refer to. */
  source?: string;
}
export interface PlannedDay {
  key: string;
  title: string;
  times: number;
  /** The routine it was started from, for its rest times. */
  routine?: string;
  lifts: Planned[];
}

/**
 * The muscles that a cast or a sling puts to rest, as families of exercises. The studies found the effect only for the muscles that the
 * other arm had trained, and in a sling it was measured on the elbow.
 */
export const MIRROR: Record<Zone, Family[]> = {
  hand: ["wrist", "wrist_back"],
  elbow: ["curl", "triceps"],
  shoulder: ["triceps", "curl"],
};
/** Sessions a week in the studies, and the sets added when the usual workouts don't have them. */
export const SESSIONS = 3;
const ADDED = { sets: 3, reps: 10 };
/** One arm by itself is less steady, so a weight that was logged for fewer reps than this is made lighter. */
const FEWEST = 8;

/** The latest weight with one arm, once the new routines are in use. It is never halved again. */
const oneArm = (id: string, history: Workout[]): Best | undefined =>
  latestBest(
    history.filter((w) => isOurs(w.title)),
    id,
  );

const half = (kg: number, step: number): number => Math.max(step, Math.floor(kg / 2 / step + 1e-9) * step);

/** What a set is worth as a single rep (Epley). Past twelve reps the formula says little. */
const single = (kg: number, reps: number): number => kg * (1 + Math.min(reps || 10, 12) / 30);
/** The weight for more reps than a set had, down to the plate. */
const ease = (kg: number, from: number, to: number, step: number): number =>
  Math.min(kg, Math.max(step, Math.floor(single(kg, from) / (1 + to / 30) / step + 1e-9) * step));

/**
 * Many people log what both arms lift together, where Hevy asks for one. Against the best barbell lift for the same muscles, the logged dumbbell
 * lifts of 68 people fall in two groups: one arm, mostly between 30 and 55%, and both together, from 70% up. Iso-lateral machines are nearly all in the second.
 */
const ONE_OF_TWO = 0.65;
/** A fly is done with about half the weight of a press. */
const FLY = 0.5;
/** The most that one hand is taken to lift, in kilograms. Below a third of it, nobody needs both. */
const ONE_HAND: Partial<Record<Family, number>> = {
  press: 60,
  row: 60,
  overhead: 45,
  shrug: 70,
  curl: 35,
  triceps: 35,
  raise: 22.5,
  rear: 22.5,
  wrist: 22.5,
  wrist_back: 15,
};
const ONE_SIDE = 90;
/** The same for a dumbbell held during a leg exercise, unless it is one weight by nature. */
const IN_HAND = 50;
const ONE_WEIGHT = /goblet|weighted|sumo|hip thrust|frog|overhead/i;

/** The best lift of every exercise and family, as single reps, out of the workouts with both arms. */
interface Strength {
  lift: Map<string, number>;
  bar: Map<Family, number>;
  stack: Map<Family, number>;
  /** They write down two dumbbells as one weight, as their presses, rows and curls show next to a barbell. */
  pairs: boolean;
}
const isDumbbell = (title: string): boolean => /dumbbell/i.test(title);
/** The lifts that tell how somebody logs, because a barbell does the same. */
const TELLING = new Set<Family>(["press", "row", "overhead", "curl"]);
const strengths = new WeakMap<Workout[], Strength>();
function strength({ history, custom }: Known): Strength {
  const known = strengths.get(history);
  if (known) return known;
  const s: Strength = { lift: new Map(), bar: new Map(), stack: new Map(), pairs: false };
  const votes = new Map<string, Move>();
  const up = <K>(map: Map<K, number>, key: K, kg: number) => map.set(key, Math.max(map.get(key) ?? 0, kg));
  for (const w of history)
    if (!isOurs(w.title))
      for (const l of w.lifts) {
        const best = Math.max(0, ...working(l.sets).map((x) => single(x.kg ?? 0, x.reps ?? 0)));
        if (best === 0) continue;
        const move = moveOf(l.id, l.title, custom);
        up(s.lift, l.id, best);
        if (move.use === "both" && /barbell|smith/i.test(move.title)) up(s.bar, move.family, best);
        if (move.use === "split") up(s.stack, move.family, best);
        if (move.use === "one" && isDumbbell(move.title) && !byItself(move.title) && !/fly|raise/i.test(move.title))
          if (TELLING.has(move.family)) votes.set(l.id, move);
      }
  const both = [...votes].filter(([id, m]) => {
    const bar = s.bar.get(m.family);
    return bar && (s.lift.get(id) ?? 0) > ONE_OF_TWO * bar;
  }).length;
  const each = [...votes].filter(([, m]) => s.bar.has(m.family)).length - both;
  s.pairs = both >= 2 && both >= 2 * each;
  strengths.set(history, s);
  return s;
}

/** Whether the weights logged for an exercise are for both arms together, where one arm is asked for. */
export function forBoth(id: string, move: Move, kg: number, known: Known): boolean {
  const { lift, bar, stack, pairs } = strength(known);
  // A row with one dumbbell is an exercise for one arm, except for somebody who always writes down two.
  if (byItself(move.title) && !(pairs && /^dumbbell row$/i.test(move.title))) return false;
  if (move.use === "hold") return kg > IN_HAND && !ONE_WEIGHT.test(move.title);
  if (move.use !== "one") return false;
  const iso = isoLateral(move.title);
  const most = iso ? ONE_SIDE : (ONE_HAND[move.family] ?? 60);
  if (kg > most) return true;
  if (!iso && kg < most / 3) return false;
  if (pairs && isDumbbell(move.title)) return true;
  const together = bar.get(move.family) ?? (iso ? undefined : stack.get(move.family));
  const share = ONE_OF_TWO * (/\bfl(y|ies)\b/i.test(move.title) ? FLY : 1);
  return together ? (lift.get(id) ?? 0) > share * together : iso;
}

type Own = Pick<Planned, "seen" | "halved" | "eased" | "pair"> & { kg: number; reps: number; seen: Best };
/** The weight of an exercise from the lifter's own log, for one arm: from a workout done with one arm, or else from a usual one. */
function own(id: string, known: Known, choices: Injury["choices"] = {}): Own | undefined {
  const since = oneArm(id, known.history);
  if (since) return { kg: since.kg, reps: since.reps, seen: since };
  const seen = latestBest(known.history, id);
  if (!seen) return undefined;
  const move = moveOf(id, titleOf(id));
  const pair = choices[id] !== "each" && forBoth(id, move, seen.kg, known);
  const found = { reps: seen.reps, seen, ...(pair ? { pair: seen.kg } : {}) };
  return pair || move.use === "split"
    ? { ...found, kg: pair ? seen.kg / 2 : half(seen.kg, known.step), halved: true }
    : { ...found, kg: seen.kg };
}
/** The same weight, or a lighter one for so many reps if it was logged for a few heavy ones. */
function forReps(found: Own, reps: number, step: number): Own {
  if (!found.reps || found.reps >= FEWEST) return found;
  const kg = ease(found.kg, found.reps, reps, step);
  return { ...found, reps, kg, ...(kg < found.kg ? { eased: true } : {}) };
}
const origin = ({ seen, halved, eased, pair }: Own): Partial<Planned> => ({
  seen,
  ...(halved ? { halved } : {}),
  ...(eased ? { eased } : {}),
  ...(pair ? { pair } : {}),
});

/** The exercises that can stand in for a family with this injury. */
export const options = (family: Family, zone: Zone): string[] =>
  standIns(family).filter((id) => fateOf(moveOf(id, titleOf(id)).use, zone) !== "swap");

/** The first exercise of a family that is still free: those the lifter has done before, then those that need no machine for someone who has never logged one. */
function pick(family: Family, taken: Set<string>, zone: Zone, known: Known): string | undefined {
  const free = options(family, zone).filter((id) => !taken.has(id));
  const done = new Set(known.history.flatMap((w) => w.lifts.map((l) => l.id)));
  const machines = known.history.some((w) => w.lifts.some((l) => needsMachine(l.title)));
  return (
    free.find((id) => done.has(id)) ?? (machines ? undefined : free.find((id) => !needsMachine(titleOf(id)))) ?? free[0]
  );
}

const armFor = (use: Use): Planned["arm"] => (use === "hold" ? "holds" : "works");
const wanted = (choice: Choice | undefined): string | undefined =>
  choice?.startsWith("use ") ? choice.slice(4) : undefined;
const fateFor = (move: Move, choice: Choice | undefined, zone: Zone): Fate => {
  // Kept from an earlier visit, or from a table that has changed since: one arm never gets what only two can do.
  if (!choice || choice === "each" || (choice === "good" && !oneArmed(move.use))) return fateOf(move.use, zone);
  return choice === "stays" || choice === "good" || choice === "waits" ? choice : "swap";
};

/** One workout, rewritten for one arm. */
export function rewrite(workout: Workout, { zone, choices = {} }: Injury, known: Known): Planned[] {
  const moves = workout.lifts.map((l) => moveOf(l.id, l.title, known.custom));
  const taken = new Set(workout.lifts.map((l) => l.id));
  return workout.lifts.map((lift, i): Planned => {
    const move = moves[i] as Move;
    const base = { source: lift.id, added: false, mirror: false, guess: !!move.guess, superset: lift.superset };
    const as = (fate: Fate, weight: WeightFrom, sets: WorkSet[], arm: Planned["arm"]): Planned => ({
      ...base,
      id: lift.id,
      title: lift.title,
      fate,
      weight,
      sets,
      arm,
    });
    const loaded = lift.sets.some((s) => (s.kg ?? 0) > 0);
    const fate = fateFor(move, choices[lift.id], zone);
    if (fate === "stays") return as("stays", loaded ? "same" : "none", lift.sets, "free");
    if (fate === "waits") return as("waits", "none", lift.sets, "free");
    const since = fate === "good" ? oneArm(lift.id, known.history) : undefined;
    if (since && loaded) {
      const sets = working(lift.sets).map((s) => ({ ...s, kg: since.kg, reps: since.reps || s.reps }));
      return { ...as("good", "own", sets, armFor(move.use)), seen: since };
    }
    if (fate === "good") {
      const top = Math.max(0, ...lift.sets.map((s) => s.kg ?? 0));
      const pair = loaded && choices[lift.id] !== "each" && forBoth(lift.id, move, top, known);
      const shared = pair || move.use === "split";
      // Two dumbbells, or two sides with plates, come apart into equal halves. A stack goes down to the next plate.
      const cut = (kg: number) => (pair ? kg / 2 : half(kg, known.step));
      const sets = shared ? lift.sets.map((s) => ({ ...s, kg: s.kg ? cut(s.kg) : s.kg })) : lift.sets;
      const planned = as("good", !loaded ? "none" : shared ? "half" : "same", sets, armFor(move.use));
      return pair ? { ...planned, pair: top } : planned;
    }
    const asked = wanted(choices[lift.id]);
    const id = asked && !taken.has(asked) ? asked : pick(move.family, taken, zone, known);
    if (!id) return as("waits", "none", lift.sets, "free");
    taken.add(id);
    const stand = moveOf(id, titleOf(id));
    const arm = fateOf(stand.use, zone) === "stays" ? "free" : armFor(stand.use);
    const logged = own(id, known, choices);
    const found = logged && arm === "works" ? forReps(logged, FEWEST, known.step) : logged;
    const start = found ? undefined : third(lift, move.family, stand, known.step);
    return {
      ...base,
      id,
      title: stand.title,
      fate: "swap",
      instead: lift.title,
      arm,
      weight: found ? "own" : start ? "third" : "open",
      ...(found ? origin(found) : {}),
      // The reps come from the same logged set as the weight: five heavy ones are not fourteen.
      sets: working(lift.sets).map((s) => ({
        type: "normal",
        kg: found?.kg ?? start ?? null,
        reps: found?.reps || firstReps(s.reps),
      })),
    };
  });
}

/** Reps to find a first weight with. A single or a set of 20 says nothing about another exercise. */
const firstReps = (reps: number | null): number => Math.min(12, Math.max(8, reps || 10));

/** Lifts for which a dumbbell does in one hand what a barbell does in two. */
const SHARED = new Set<Family>(["press", "overhead", "row", "curl"]);
/**
 * A first weight for one dumbbell, from the barbell it stands in for. In two studies each dumbbell of a pair came to between 41 and 52% of the
 * barbell. A third is on the light side, because one arm alone is less steady. A heavy triple first becomes what it is worth for the longer set (Epley).
 */
function third(lift: Lift, family: Family, stand: Move, step: number): number | undefined {
  const worth = ({ kg, reps }: WorkSet) =>
    single(kg ?? 0, Math.min(reps || 10, firstReps(reps))) / (1 + firstReps(reps) / 30);
  const top = Math.max(0, ...working(lift.sets).map(worth));
  const fits =
    SHARED.has(family) && /barbell|smith/i.test(lift.title) && /dumbbell/i.test(stand.title) && stand.use === "one";
  const kg = Math.floor(top / 3 / step + 1e-9) * step;
  return fits && kg > 0 ? kg : undefined;
}

const familyOf = (p: Planned, known: Known): Family => moveOf(p.id, p.title, known.custom).family;

/** The usual workouts of a week for one arm, with the sets that train the resting muscles on the other side three times a week. */
export function plan(days: DayOf[], weeks: number, injury: Injury, known: Known): PlannedDay[] {
  const out = days.map((d): PlannedDay => ({
    key: d.key,
    title: d.title,
    times: d.times,
    ...(d.latest.routine ? { routine: d.latest.routine } : {}),
    lifts: rewrite(d.latest, injury, known),
  }));
  for (const family of MIRROR[injury.zone]) {
    let sessions = 0;
    const without: PlannedDay[] = [];
    for (const day of out) {
      const there = day.lifts.filter((l) => (l.fate === "good" || l.fate === "swap") && familyOf(l, known) === family);
      for (const l of there) l.mirror = true;
      if (there.length > 0) sessions += day.times / weeks;
      // Nobody takes dumbbells along on a run.
      else if (day.lifts.some((l) => familyOf(l, known) !== "cardio")) without.push(day);
    }
    for (const day of without) {
      if (sessions >= SESSIONS - 0.25) break;
      const id = pick(family, new Set(day.lifts.map((l) => l.id)), injury.zone, known);
      if (!id) continue;
      const logged = own(id, known, injury.choices);
      const found = logged && forReps(logged, ADDED.reps, known.step);
      day.lifts.push({
        id,
        title: titleOf(id),
        fate: "good",
        mirror: true,
        added: true,
        arm: "works",
        guess: false,
        superset: null,
        weight: found ? "own" : "open",
        ...(found ? origin(found) : {}),
        sets: Array.from({ length: ADDED.sets }, () => ({ type: "normal", kg: found?.kg ?? null, reps: ADDED.reps })),
      });
      sessions += day.times / weeks;
    }
  }
  return out;
}

export type Tally = Record<Fate, number>;
export interface Count extends Tally {
  total: number;
  /** Sets added for the arm in the cast. */
  mirror: number;
}

/** Whole numbers with the same sum as the rounded total: the largest remainders round up. */
function whole(parts: Tally): Tally {
  const keys = Object.keys(parts) as Fate[];
  const down = Object.fromEntries(keys.map((k) => [k, Math.floor(parts[k])])) as Tally;
  let left = Math.round(keys.reduce((n, k) => n + parts[k], 0)) - keys.reduce((n, k) => n + down[k], 0);
  for (const k of [...keys].sort((a, b) => (parts[b] % 1) - (parts[a] % 1)))
    if (left > 0) {
      down[k]++;
      left--;
    }
  return down;
}

/** The working sets of an average week, by what happens to them. Cardio is left out. */
export function count({ workouts, weeks }: Weeks, days: PlannedDay[], injury: Injury, known: Known): Count {
  const sum: Tally = { stays: 0, good: 0, swap: 0, waits: 0 };
  for (const w of workouts)
    rewrite(w, injury, known).forEach((p, i) => {
      const lift = w.lifts[i];
      if (!lift || moveOf(lift.id, lift.title, known.custom).family === "cardio") return;
      sum[p.fate] += working(lift.sets).length / weeks;
    });
  const tally = whole(sum);
  const mirror = days.reduce(
    (n, d) => n + (d.times / weeks) * d.lifts.filter((l) => l.added).reduce((m, l) => m + l.sets.length, 0),
    0,
  );
  return { ...tally, total: tally.stays + tally.good + tally.swap + tally.waits, mirror: Math.round(mirror) };
}

export interface WaitingLift extends Best {
  id: string;
  title: string;
}
/** The lifts that need both arms, with the weight to come back to, the heaviest first. */
export function waitingLifts({ workouts }: Weeks, { zone, choices = {} }: Injury, known: Known): WaitingLift[] {
  const seen = new Map<string, WaitingLift>();
  for (const w of workouts)
    for (const l of w.lifts) {
      const move = moveOf(l.id, l.title, known.custom);
      const fate = fateFor(move, choices[l.id], zone);
      if (seen.has(l.id) || (fate !== "swap" && fate !== "waits") || move.use !== "both") continue;
      const best = latestBest(workouts, l.id);
      if (best) seen.set(l.id, { id: l.id, title: l.title, ...best });
    }
  return [...seen.values()].sort((a, b) => b.kg - a.kg);
}

/** Workouts still to come until a date, at the pace of the last four weeks. */
export const sessionsUntil = ({ workouts, weeks }: Weeks, until: number, now: number): number =>
  Math.max(0, Math.round((workouts.length / weeks) * ((until - now) / (7 * DAY))));
