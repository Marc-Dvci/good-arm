import { DAY, type HevyWorkout } from "../core/log";

/** The example: four months of one lifter's training, written as Hevy would return it, ending two days ago. */
type Row = [id: string, title: string, sets: number, reps: number, from: number, to: number, step: number];
const BENCH: Row = ["79D0BB3A", "Bench Press (Barbell)", 4, 6, 72.5, 82.5, 2.5];
const ROW: Row = ["55E6546F", "Bent Over Row (Barbell)", 4, 8, 60, 70, 2.5];
const SQUAT: Row = ["D04AC939", "Squat (Barbell)", 4, 6, 90, 107.5, 2.5];
const CURL: Row = ["A5AC6449", "Bicep Curl (Barbell)", 3, 10, 27.5, 32.5, 2.5];
const PLAN: Record<string, Row[]> = {
  Push: [
    BENCH,
    ["07B38369", "Incline Bench Press (Dumbbell)", 3, 10, 22, 26, 2],
    ["7B8D84E8", "Overhead Press (Barbell)", 3, 8, 40, 47.5, 2.5],
    ["422B08F1", "Lateral Raise (Dumbbell)", 3, 12, 8, 10, 1],
    ["94B7239B", "Triceps Rope Pushdown", 3, 12, 25, 32.5, 2.5],
  ],
  Pull: [
    ["1B2B1E7C", "Pull Up", 3, 8, 0, 0, 1],
    ROW,
    ["6A6C31A5", "Lat Pulldown (Cable)", 3, 10, 55, 65, 5],
    ["BE640BA0", "Face Pull", 3, 15, 20, 25, 2.5],
    CURL,
  ],
  Legs: [
    SQUAT,
    ["2B4B7310", "Romanian Deadlift (Barbell)", 3, 8, 80, 95, 5],
    ["75A4F6C4", "Leg Extension (Machine)", 3, 12, 50, 60, 5],
    ["B8127AD1", "Lying Leg Curl (Machine)", 3, 12, 35, 45, 5],
    ["E05C2C38", "Standing Calf Raise (Machine)", 4, 12, 70, 90, 5],
    ["EB43ADD4", "Crunch (Machine)", 3, 15, 35, 45, 5],
  ],
};
/** In the first two months, other versions of the barbell lifts: the weights of their stand-ins come from here. */
const BEFORE = new Map<Row, Row>([
  [BENCH, ["3601968B", "Bench Press (Dumbbell)", 4, 8, 26, 30, 2]],
  [ROW, ["F1E57334", "Dumbbell Row", 4, 10, 28, 32, 2]],
  [SQUAT, ["C7973E0E", "Leg Press (Machine)", 4, 10, 140, 180, 10]],
  [CURL, ["37FCC2BB", "Bicep Curl (Dumbbell)", 3, 10, 12, 16, 1]],
]);

const TOTAL = 17 * 4;
export function exampleLog(now: number): HevyWorkout[] {
  const d = new Date(now);
  const today = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const names = Object.keys(PLAN);
  return Array.from({ length: TOTAL }, (_, i): HevyWorkout => {
    const back = Math.floor(((TOTAL - 1 - i) * 7) / 4) + 2;
    const name = names[i % 3] ?? "Legs";
    const early = i < TOTAL / 2;
    return {
      id: `example-${back}`,
      title: name,
      start_time: new Date(today - back * DAY + 17.5 * 3_600_000).toISOString(),
      exercises: (PLAN[name] ?? []).map((row) => {
        const [id, title, sets, reps, from, to, step] = (early && BEFORE.get(row)) || row;
        const kg = Math.round((from + ((to - from) * i) / (TOTAL - 1)) / step) * step;
        return {
          title,
          exercise_template_id: id,
          sets: Array.from({ length: sets }, () => ({ type: "normal", weight_kg: kg || null, reps })),
        };
      }),
    };
  }).reverse();
}
