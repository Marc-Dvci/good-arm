import { DAY } from "../core/log";
import type { Side, Zone } from "../core/moves";
import type { Choice } from "../core/plan";

/** What is out, until when, and what the lifter decided for single exercises. It stays on this device. */
export interface Settings {
  side: Side;
  zone: Zone;
  /** The day the cast comes off, as year-month-day. */
  until: string;
  choices: Record<string, Choice>;
}
const KEY = "good-arm.settings";

export const iso = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
/** Noon of that day, so that no time zone moves it to the day before. */
export const time = (date: string): number => new Date(`${date}T12:00:00`).getTime();

const first = (): Settings => ({ side: "left", zone: "hand", until: iso(Date.now() + 28 * DAY), choices: {} });

/** Whether the lifter has said which arm it is. Until then the page starts from an example. */
export const hasSaid = (): boolean => localStorage.getItem(KEY) !== null;

export function readSettings(): Settings {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Settings> | null;
    return { ...first(), ...kept };
  } catch {
    return first();
  }
}
export function keepSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // It is asked again next time.
  }
}
export const forgetSettings = (): void => localStorage.removeItem(KEY);
