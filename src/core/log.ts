export const DAY = 86_400_000;

/** The parts of a Hevy workout that matter here. */
export interface WorkSet {
  type: string;
  kg: number | null;
  reps: number | null;
  meters?: number | null;
  seconds?: number | null;
}
export interface Lift {
  /** Hevy's exercise ID. */
  id: string;
  title: string;
  superset: number | null;
  sets: WorkSet[];
}
export interface Workout {
  id: string;
  title: string;
  /** The routine it was started from. */
  routine?: string;
  start: number;
  lifts: Lift[];
}

export interface HevyWorkout {
  id: string;
  title?: string;
  routine_id?: string | null;
  start_time: string;
  exercises: {
    title: string;
    exercise_template_id: string;
    superset_id?: number | null;
    sets: {
      type?: string;
      weight_kg?: number | null;
      reps?: number | null;
      distance_meters?: number | null;
      duration_seconds?: number | null;
    }[];
  }[];
}

export function toWorkout(w: HevyWorkout): Workout {
  return {
    id: w.id,
    title: w.title?.trim() || "Workout",
    ...(w.routine_id ? { routine: w.routine_id } : {}),
    start: Date.parse(w.start_time),
    lifts: w.exercises
      .filter((e) => e.sets.length > 0)
      .map((e) => ({
        id: e.exercise_template_id,
        title: e.title,
        superset: e.superset_id ?? null,
        sets: e.sets.map((s) => ({
          type: s.type ?? "normal",
          kg: s.weight_kg ?? null,
          reps: s.reps ?? null,
          ...(s.distance_meters ? { meters: s.distance_meters } : {}),
          ...(s.duration_seconds ? { seconds: s.duration_seconds } : {}),
        })),
      })),
  };
}

/** Routines saved by this app carry this at the end of their name, so its workouts can be told from the usual ones. */
export const MARK = " · good arm";
export const isOurs = (title: string): boolean => title.trim().toLowerCase().endsWith(MARK.trim());

/** Above this many times the usual weight of a lift, a number is a slip of the thumb: 2400 for 240. */
const SLIP = 2.5;
/** The log with such weights put back to the lifter's own usual one. Three workouts with a lift are needed to know it. */
export function withoutSlips(all: Workout[]): Workout[] {
  const tops = new Map<string, number[]>();
  for (const w of all)
    for (const l of w.lifts) {
      const top = Math.max(0, ...l.sets.map((s) => s.kg ?? 0));
      if (top > 0) tops.set(l.id, [...(tops.get(l.id) ?? []), top]);
    }
  const usual = new Map(
    [...tops].filter(([, t]) => t.length >= 3).map(([id, t]) => [id, t.sort((a, b) => a - b)[t.length >> 1] ?? 0]),
  );
  return all.map((w) => ({
    ...w,
    lifts: w.lifts.map((l) => {
      const kg = usual.get(l.id);
      const slips = kg && l.sets.some((s) => (s.kg ?? 0) > SLIP * kg);
      return slips ? { ...l, sets: l.sets.map((s) => ((s.kg ?? 0) > SLIP * kg ? { ...s, kg } : s)) } : l;
    }),
  }));
}

export const working = (sets: WorkSet[]): WorkSet[] => sets.filter((s) => s.type !== "warmup");

const WINDOW = 28 * DAY;
export interface Weeks {
  /** The usual workouts of the last four weeks of training, the latest first. */
  workouts: Workout[];
  weeks: number;
}

/** The last four weeks of usual training. They end at the latest usual workout, so that weeks of rest after an injury don't count. */
export function lastWeeks(all: Workout[], now: number): Weeks {
  const usual = all.filter((w) => w.start <= now && !isOurs(w.title)).sort((a, b) => b.start - a.start);
  const [latest] = usual;
  if (!latest) return { workouts: [], weeks: 1 };
  const workouts = usual.filter((w) => w.start > latest.start - WINDOW);
  const first = workouts.at(-1) ?? latest;
  const known = workouts.length < usual.length ? 4 : Math.ceil((latest.start - first.start + DAY) / (7 * DAY));
  return { workouts, weeks: Math.min(4, Math.max(1, known)) };
}

export interface DayOf {
  key: string;
  title: string;
  /** The latest workout of that name: what they do now, with today's weights. */
  latest: Workout;
  /** Times in the last four weeks. */
  times: number;
}

/** The different workouts of a week, the most frequent first. */
export function daysOf({ workouts }: Weeks): DayOf[] {
  const days = new Map<string, DayOf>();
  for (const w of workouts) {
    const key = w.title.toLowerCase();
    const seen = days.get(key);
    if (seen) seen.times++;
    else days.set(key, { key, title: w.title, latest: w, times: 1 });
  }
  return [...days.values()].sort((a, b) => b.times - a.times || b.latest.start - a.latest.start);
}

export interface Best {
  kg: number;
  reps: number;
  start: number;
}
/** The heaviest working set of the latest workout with an exercise. */
export function latestBest(all: Workout[], id: string): Best | undefined {
  const last = all
    .filter((w) => w.lifts.some((l) => l.id === id && working(l.sets).some((s) => (s.kg ?? 0) > 0)))
    .sort((a, b) => b.start - a.start)[0];
  const [top] = working(last?.lifts.filter((l) => l.id === id).flatMap((l) => l.sets) ?? []).sort(
    (a, b) => (b.kg ?? 0) - (a.kg ?? 0) || (b.reps ?? 0) - (a.reps ?? 0),
  );
  return last && top?.kg ? { kg: top.kg, reps: top.reps ?? 0, start: last.start } : undefined;
}
