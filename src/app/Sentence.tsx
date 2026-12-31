import type { ReactNode } from "react";
import type { Side, Zone } from "../core/moves";
import { time, type Settings } from "./settings";
import { day, holds, ZONE_NAMES, ZONES } from "./words";

interface PickProps<T extends string> {
  label: string;
  value: T;
  shown: string;
  options: Record<T, string>;
  onPick: (value: T) => void;
}
/** A word of the sentence that opens a list. The real control lies over the word, so it works like any other. */
function Pick<T extends string>({ label, value, shown, options, onPick }: PickProps<T>) {
  return (
    <span className="word">
      <span aria-hidden="true">{shown}</span>
      <select aria-label={label} value={value} onChange={(e) => onPick(e.target.value as T)}>
        {(Object.entries(options) as [T, string][]).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </span>
  );
}

const SIDES: Record<Side, string> = { left: "left", right: "right" };

interface Props {
  settings: Settings;
  onChange: (change: Partial<Settings>) => void;
  children?: ReactNode;
}
/** The sentence on the cast: which arm, what, and until when. */
export function Sentence({ settings, onChange, children }: Props) {
  const { side, zone, until } = settings;
  return (
    <p className="sentence">
      My <Pick label="Which arm" value={side} shown={side} options={SIDES} onPick={(v) => onChange({ side: v })} />{" "}
      <Pick<Zone>
        label="What is out"
        value={zone}
        shown={ZONES[zone]}
        options={ZONE_NAMES}
        onPick={(v) => onChange({ zone: v })}
      />{" "}
      is in a {holds(zone)} until{" "}
      <span className="word">
        <span aria-hidden="true">{day(time(until))}</span>
        <input
          type="date"
          aria-label="Until when"
          value={until}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker();
            } catch {
              // The browser opens it by itself, or takes the date from the keyboard.
            }
          }}
          onChange={(e) => e.target.value && onChange({ until: e.target.value })}
        />
      </span>
      .{children}
    </p>
  );
}
