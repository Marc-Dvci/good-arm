import { useState } from "react";
import { FOLDER, routineTitle, toBody } from "../core/save";
import type { PlannedDay } from "../core/plan";
import * as hevy from "../hevy/client";
import { MOST } from "./Days";
import type { Settings } from "./settings";
import { day, holds, many, noteFor, ZONES } from "./words";
import { time } from "./settings";

type State = { at: "idle" | "preview" | "saving" } | { at: "done" } | { at: "failed"; saved: number; full: boolean };

interface Props {
  days: PlannedDay[];
  settings: Settings;
  connected: boolean;
}

/** The new routines, shown first, then saved in a folder of their own. */
export function Save({ days, settings, connected }: Props) {
  const [state, setState] = useState<State>({ at: "idle" });
  // Someone who names every workout differently has many days. The most frequent ones come first.
  const [unticked, setOut] = useState<string[]>();
  const out = unticked ?? days.slice(MOST).map((d) => d.key);
  const chosen = days.filter((d) => !out.includes(d.key));
  const about = `For the weeks with my ${settings.side} ${ZONES[settings.zone]} in a ${holds(settings.zone)}, until ${day(time(settings.until))}.`;
  const notes = chosen.flatMap((d) =>
    d.lifts
      .filter((l) => l.fate !== "waits")
      .map((l) => ({ day: d.title, title: l.title, note: noteFor(l, settings) })),
  );

  const save = async () => {
    setState({ at: "saving" });
    let saved = 0;
    try {
      const [folders, routines] = await Promise.all([hevy.folders(), hevy.routines()]);
      const folder = folders.find((f) => f.title === FOLDER)?.id ?? (await hevy.addFolder(FOLDER));

      // One after the other, because Hevy lists the routines of a folder in the order they were made.
      for (const d of chosen) {
        const rests = routines.find((r) => r.id === d.routine)?.rests ?? {};
        const body = toBody(
          d,
          (l) => noteFor(l, settings),
          about,
          (l) => rests[l.source ?? ""] ?? null,
        );
        const old = routines.find((r) => r.title === routineTitle(d) && r.folder_id === folder);
        if (old) await hevy.changeRoutine(old.id, body);
        else await hevy.addRoutine({ ...body, folder_id: folder ?? null });
        saved++;
      }
      setState({ at: "done" });
    } catch (e) {
      setState({ at: "failed", saved, full: e instanceof hevy.HevyError && e.code === "routine-limit-exceeded" });
    }
  };

  if (state.at === "idle")
    return (
      <div className="actions">
        {connected ? (
          <button className="main" onClick={() => setState({ at: "preview" })}>
            Save in Hevy
          </button>
        ) : (
          <a className="main" href="/auth/login">
            Connect Hevy to see your week
          </a>
        )}
        <button className="soft" onClick={() => print()}>
          Print it for your physio
        </button>
        {!connected && (
          <p className="quiet asks">
            Good Arm reads your workouts and routines, and adds new routines only when you press Save. Your log stays in
            this browser.
          </p>
        )}
      </div>
    );
  if (state.at === "done")
    return (
      <p role="status">
        Saved. {many(chosen.length, "routine")} {chosen.length === 1 ? "is" : "are"} in Hevy, in the folder {FOLDER}.
        Your own routines are as they were.{" "}
        <a href="https://hevy.com/routines" target="_blank" rel="noreferrer">
          See them in Hevy
        </a>
      </p>
    );
  if (state.at === "failed")
    return (
      <p role="alert">
        {state.full
          ? `Hevy's free plan holds four routines and yours are used up. ${state.saved === 0 ? "None was saved" : `${many(state.saved, "routine")} ${state.saved === 1 ? "was" : "were"} saved`}. Delete one in Hevy, or save fewer.`
          : `Hevy stopped before the end. ${many(state.saved, "routine")} ${state.saved === 1 ? "was" : "were"} saved, and your own are as they were.`}{" "}
        <button className="link" onClick={() => setState({ at: "preview" })}>
          Back
        </button>
      </p>
    );
  return (
    <div className="preview">
      <p>
        Hevy gets a folder named {FOLDER} with these routines. Your own routines stay as they are. Each of the new ones
        says: <q>{about}</q> Saving sends this and the notes to your Hevy account, and nowhere else.
      </p>
      <ul>
        {days.map((d) => (
          <li key={d.key}>
            <label>
              <input
                type="checkbox"
                checked={!out.includes(d.key)}
                onChange={(e) => setOut(e.target.checked ? out.filter((k) => k !== d.key) : [...out, d.key])}
              />
              {routineTitle(d)}
              <small>{many(d.lifts.filter((l) => l.fate !== "waits").length, "exercise")}</small>
            </label>
          </li>
        ))}
      </ul>
      <details>
        <summary>Read the notes on the exercises</summary>
        <ul>
          {notes
            .filter((n) => n.note)
            .map((n, i) => (
              <li key={i}>
                <b>{n.title}</b> <small>{n.day}</small> {n.note}
              </li>
            ))}
        </ul>
      </details>
      <div className="actions">
        <button className="main" disabled={state.at === "saving" || chosen.length === 0} onClick={() => void save()}>
          {state.at === "saving" ? "Saving…" : `Save ${many(chosen.length, "routine")}`}
        </button>
        <button className="soft" onClick={() => setState({ at: "idle" })}>
          Cancel
        </button>
      </div>
    </div>
  );
}
