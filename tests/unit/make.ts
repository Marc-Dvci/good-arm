import table from "../../data/exercises.json";
import { DAY, type Lift, type WorkSet, type Workout } from "../../src/core/log";

export const NOW = Date.parse("2026-12-30T12:00:00Z");
const IDS = new Map(Object.entries(table.moves).map(([id, m]) => [m[0] as string, id]));
/** Hevy's ID of a built-in exercise. */
export const id = (title: string): string => {
  const found = IDS.get(title);
  if (!found) throw new Error(`No exercise is called ${title}`);
  return found;
};
export const set = (kg: number | null, reps: number | null, more: Partial<WorkSet> = {}): WorkSet => ({
  type: "normal",
  kg,
  reps,
  ...more,
});
export const lift = (title: string, sets = 3, kg: number | null = 40, reps = 10): Lift => ({
  id: id(title),
  title,
  superset: null,
  sets: Array.from({ length: sets }, () => set(kg, reps)),
});
/** A workout some days ago. */
export const workout = (ago: number, title: string, ...lifts: Lift[]): Workout => ({
  id: `${title} ${ago}`,
  title,
  start: NOW - ago * DAY,
  lifts,
});
