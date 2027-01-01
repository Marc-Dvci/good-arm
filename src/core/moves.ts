import table from "../../data/exercises.json";

/** What is out: the hand or wrist, the elbow or forearm, or the shoulder. */
export type Zone = "hand" | "elbow" | "shoulder";
export type Side = "left" | "right";
export const other = (side: Side): Side => (side === "left" ? "right" : "left");

/**
 * What an exercise asks of the arms.
 * none: nothing, or a handle to steady yourself. reach: no load on the arms, but they go behind the head, overhead or out in front. trap: pads on the shoulders. pad: a push with the upper arm, without grip.
 * prone: lying on the chest. jolt: running. jump: leaving the ground, where a fall is caught with the arms. one: each arm has its own weight.
 * split: both arms share one stack or band. hold: legs work while the hands hold dumbbells. both: two working arms.
 */
export type Use = "none" | "reach" | "trap" | "pad" | "prone" | "jolt" | "jump" | "one" | "split" | "hold" | "both";
/** What happens to a set: it stays as it is, the good arm does it, another exercise stands in, or it waits for both arms. */
export type Fate = "stays" | "good" | "swap" | "waits";

const FATES: Record<Use, Record<Zone, Exclude<Fate, "waits">>> = {
  none: { hand: "stays", elbow: "stays", shoulder: "stays" },
  reach: { hand: "stays", elbow: "stays", shoulder: "swap" },
  trap: { hand: "stays", elbow: "stays", shoulder: "swap" },
  pad: { hand: "stays", elbow: "good", shoulder: "good" },
  prone: { hand: "stays", elbow: "stays", shoulder: "swap" },
  jolt: { hand: "stays", elbow: "stays", shoulder: "swap" },
  jump: { hand: "swap", elbow: "swap", shoulder: "swap" },
  one: { hand: "good", elbow: "good", shoulder: "good" },
  split: { hand: "good", elbow: "good", shoulder: "good" },
  hold: { hand: "good", elbow: "good", shoulder: "good" },
  both: { hand: "swap", elbow: "swap", shoulder: "swap" },
};
/** Whether one arm could do it at all: nobody squats a barbell with one hand, and a leg extension has no arm in it. */
export const oneArmed = (use: Use): boolean => use === "one" || use === "split" || use === "hold" || use === "pad";
export const fateOf = (use: Use, zone: Zone): Exclude<Fate, "waits"> => FATES[use][zone];

export type Family = keyof typeof table.standIns;
export interface Move {
  title: string;
  use: Use;
  /** Exercises that train the same thing, for the stand-ins. */
  family: Family;
  /** Worked out from the equipment and the muscle, because the lifter made this exercise. */
  guess?: boolean;
}

const MOVES = table.moves as unknown as Record<string, [title: string, use: Use, family: Family]>;

/** An exercise as Hevy describes it. */
export interface Template {
  id: string;
  title: string;
  equipment?: string;
  primary_muscle_group?: string;
  is_custom?: boolean;
}

const BY_MUSCLE: Record<string, Family> = {
  chest: "press",
  lats: "pulldown",
  upper_back: "row",
  shoulders: "overhead",
  biceps: "curl",
  triceps: "triceps",
  forearms: "wrist",
  traps: "shrug",
  quadriceps: "squat",
  hamstrings: "leg_curl",
  glutes: "thrust",
  calves: "calf",
  lower_back: "hinge",
  abdominals: "abs",
  abductors: "glute",
  adductors: "glute",
  cardio: "cardio",
};
const LEGS_OR_TRUNK = new Set<Family>(["squat", "leg_curl", "thrust", "calf", "hinge", "abs", "glute", "cardio"]);

/** One arm, or two hands on one weight, as lifters write it in English, French, Spanish, Portuguese, Italian and German. */
const ONE_ARM =
  /\b(single|one)[ -]arm|unilat[eé]r|\b(un|un seul|1) bras|une main|\bun(a|) (solo |)(brazo|braccio)|una mano|\bum (só |)braço|uma mão|einarmig/i;
const BOTH_HANDS =
  /pull ?-?over|skull|overhead (triceps )?extension|lying triceps|close grip|two.?hand|barre au front|(deux|2) mains|press francés|rompecr[aá]neos|dos manos|franc[eê]s|testa\b|duas mãos|due mani|french press|stirndrücken|überzüge|beidhändig/i;

/** A first guess for an exercise that the lifter made, which they can change on the page. */
export function guess(t: Template): Move {
  const family = BY_MUSCLE[t.primary_muscle_group ?? ""] ?? "wait";
  const below = LEGS_OR_TRUNK.has(family);
  const bothHands = BOTH_HANDS.test(t.title);
  const single = ONE_ARM.test(t.title);
  const use: Use =
    t.equipment === "barbell"
      ? single
        ? "one"
        : "both"
      : t.equipment === "dumbbell" || t.equipment === "kettlebell"
        ? below
          ? "hold"
          : bothHands && !single
            ? "both"
            : "one"
        : t.equipment === "machine" || t.equipment === "resistance_band"
          ? below
            ? "none"
            : single
              ? "one"
              : "split"
          : below
            ? "none"
            : single
              ? "one"
              : "both";
  return { title: t.title, use, family, guess: true };
}

/** What is known about an exercise: from the table, from Hevy's description of a custom one, or from its name alone. */
export function moveOf(id: string, title: string, custom: Record<string, Template> = {}): Move {
  const known = MOVES[id];
  if (known) return { title: known[0], use: known[1], family: known[2] };
  return guess(custom[id] ?? { id, title });
}

/** Exercises that one arm does by itself, so their logged weight is for one arm. */
const BY_ITSELF =
  /concentration|kickback|cross body|pinwheel|landmine|meadows|suitcase|side (bend|plank)|^dumbbell row$/i;
export const byItself = (title: string): boolean => ONE_ARM.test(title) || BY_ITSELF.test(title);
/** Two sides that move apart, and are nearly always logged together. */
export const isoLateral = (title: string): boolean => /iso-?lateral/i.test(title);

/** Done on a machine or a cable, as far as its name tells. */
export const needsMachine = (title: string): boolean => /machine|cable|smith|pulldown|pushdown/i.test(title);

/** The exercises that can stand in for a family, the most common first. */
export const standIns = (family: Family): string[] => table.standIns[family];
export const titleOf = (id: string): string => MOVES[id]?.[0] ?? "";
