import { MARK } from "./log";
import type { Planned, PlannedDay } from "./plan";

/** The folder in Hevy that holds the routines for one arm. */
export const FOLDER = "Good Arm";
export const routineTitle = (day: Pick<PlannedDay, "title">): string => day.title + MARK;

export interface Body {
  title: string;
  notes: string;
  exercises: object[];
}

/** A day of the plan as Hevy takes it. Lifts that wait for both arms are left out, and a superset never ends up with one exercise. */
export function toBody(
  day: PlannedDay,
  note: (lift: Planned) => string,
  notes: string,
  rest: (lift: Planned) => number | null = () => null,
): Body {
  const kept = day.lifts.filter((l) => l.fate !== "waits");
  const alone = (id: number | null) => id === null || kept.filter((l) => l.superset === id).length < 2;
  return {
    title: routineTitle(day),
    notes,
    exercises: kept.map((l) => {
      const text = note(l);
      return {
        exercise_template_id: l.id,
        superset_id: alone(l.superset) ? null : l.superset,
        rest_seconds: rest(l),
        ...(text ? { pinned_notes: [{ content: text }] } : {}),
        sets: l.sets.map((s) => ({
          type: s.type,
          weight_kg: s.kg,
          reps: s.reps,
          distance_meters: s.meters ?? null,
          duration_seconds: s.seconds ?? null,
          custom_metric: null,
        })),
      };
    }),
  };
}
