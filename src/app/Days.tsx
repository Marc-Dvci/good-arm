import { useState } from "react";
import { fateOf, moveOf, oneArmed, other, titleOf, type Template, type Zone } from "../core/moves";
import { options, type Choice, type Planned, type PlannedDay } from "../core/plan";
import type { Settings } from "./settings";
import { dose, how, many, noteFor, plain, source, weight, type Unit } from "./words";

interface Props {
  days: PlannedDay[];
  settings: Settings;
  unit: Unit;
  custom: Record<string, Template>;
  onChoose: (id: string, choice: Choice | undefined) => void;
}

/** Workouts that are shown, and ticked to be saved, from the start. */
export const MOST = 6;

/** Every usual workout, exercise by exercise, with what one arm does instead. */
export function Days({ days, settings, unit, custom, onChoose }: Props) {
  const [open, setOpen] = useState<string>();
  const [all, setAll] = useState(false);
  const shown = all ? days : days.slice(0, MOST);
  const rest = days.length - shown.length;
  return (
    <>
      {shown.map((d) => (
        <section key={d.key} className="day" aria-label={d.title}>
          <h3>
            {d.title} <small>{d.times === 1 ? "once" : many(d.times, "time")} in four weeks</small>
          </h3>
          <ul>
            {d.lifts.map((l, i) => {
              const key = `${d.key} ${i}`;
              return (
                <Row
                  key={key}
                  lift={l}
                  settings={settings}
                  unit={unit}
                  custom={custom}
                  open={open === key}
                  onOpen={() => setOpen(open === key ? undefined : key)}
                  onChoose={onChoose}
                />
              );
            })}
          </ul>
        </section>
      ))}
      {rest > 0 && (
        <button className="soft more" onClick={() => setAll(true)}>
          Show {many(rest, "more workout")}, {rest === 1 ? "which you did" : "the ones you did"} less often
        </button>
      )}
    </>
  );
}

interface RowProps extends Omit<Props, "days"> {
  lift: Planned;
  open: boolean;
  onOpen: () => void;
}
function Row({ lift: l, settings, unit, custom, open, onOpen, onChoose }: RowProps) {
  const from = source(l, unit);
  return (
    <li className={`row pen-${l.fate}`}>
      <button className="line" aria-expanded={open} onClick={onOpen}>
        <span className="name">
          {l.instead ? (
            <>
              <s>{plain(l.instead)}</s> <span aria-hidden="true">→</span> <b>{l.title}</b>
            </>
          ) : (
            <b>{l.title}</b>
          )}
        </span>
        <span className="how">
          {how(l, settings)}
          {l.mirror && <em>mirror</em>}
        </span>
        <span className="dose">{l.fate === "waits" ? "" : dose(l, unit)}</span>
        <span className="from">{l.guess ? "my guess, change it if it's wrong" : from}</span>
        <svg className="arrow" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" />
        </svg>
      </button>
      {open && <Detail lift={l} settings={settings} unit={unit} custom={custom} onChoose={onChoose} />}
    </li>
  );
}

const CHOICES: { choice: Choice; text: (arm: string) => string }[] = [
  { choice: "stays", text: () => "Leave as it is" },
  { choice: "good", text: (arm) => `${arm} arm only` },
  { choice: "waits", text: () => "Leave it out" },
];

function Detail({ lift: l, settings, unit, custom, onChoose }: Omit<RowProps, "open" | "onOpen">) {
  const note = noteFor(l, settings);
  const arm = other(settings.side) === "left" ? "Left" : "Right";
  const id = l.source;
  const others =
    id && l.fate === "swap"
      ? options(moveOf(id, l.instead ?? l.title, custom).family, settings.zone).filter((o) => o !== l.id)
      : [];
  return (
    <div className="detail">
      {note && (
        <p>
          Hevy shows this note on the exercise: <q>{note}</q>
        </p>
      )}
      {l.pair && (
        <p>
          You logged {weight(l.pair, unit)}, which looks like both arms together, so one arm gets half.{" "}
          <button className="link" onClick={() => onChoose(l.id, "each")}>
            It was for one arm
          </button>
        </p>
      )}
      {settings.choices[l.id] === "each" && (
        <p>
          The weight you log counts as one arm.{" "}
          <button className="link" onClick={() => onChoose(l.id, undefined)}>
            It was for both
          </button>
        </p>
      )}
      {id && others.length > 0 && (
        <div className="actions">
          <span className="quiet">Another stand-in:</span>
          {others.map((o) => (
            <button key={o} className="link" onClick={() => onChoose(id, `use ${o}`)}>
              {titleOf(o)}
            </button>
          ))}
        </div>
      )}
      {id ? (
        <div className="actions">
          <button
            className="soft"
            aria-pressed={!settings.choices[id] || /^(use |each)/.test(settings.choices[id])}
            onClick={() => onChoose(id, undefined)}
          >
            {proposal(id, l, settings.zone, custom)}
          </button>
          {CHOICES.filter(
            ({ choice }) =>
              choice !== fateOf(moveOf(id, l.instead ?? l.title, custom).use, settings.zone) &&
              (choice !== "good" || oneArmed(moveOf(id, l.instead ?? l.title, custom).use)),
          ).map(({ choice, text }) => (
            <button
              key={choice}
              className="soft"
              aria-pressed={settings.choices[id] === choice}
              onClick={() => onChoose(id, choice)}
            >
              {text(arm)}
            </button>
          ))}
        </div>
      ) : (
        <p className="quiet">
          Added so that the muscles in the {settings.zone === "shoulder" ? "sling" : "cast"} are trained about three
          times a week on the other side.
        </p>
      )}
    </div>
  );
}

/** The table's own proposal, as the first of the choices. */
function proposal(id: string, l: Planned, zone: Zone, custom: Record<string, Template>): string {
  const fate = fateOf(moveOf(id, l.instead ?? l.title, custom).use, zone);
  return fate === "stays" ? "Leave as it is" : fate === "good" ? "Good arm only" : "Use a stand-in";
}
