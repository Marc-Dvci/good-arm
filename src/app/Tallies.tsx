import type { Fate } from "../core/moves";
import type { Count } from "../core/plan";

/** The same small slips of the hand on every visit. */
const slip = (n: number, range: number) =>
  ((((Math.sin(n * 127.1 + 11.7) * 43758.5453) % 1) + 1) % 1) * range - range / 2;

/** Strokes in fives, the way sets are counted on paper: four upright and one across. */
function Strokes({ n, seed }: { n: number; seed: number }) {
  return Array.from({ length: Math.ceil(n / 5) }, (_, g) => {
    const here = Math.min(5, n - g * 5);
    const s = seed + g * 17;
    return (
      <svg key={g} className="five" viewBox="0 0 46 40" aria-hidden="true">
        {Array.from({ length: Math.min(4, here) }, (_, i) => {
          const x = 8 + i * 9 + slip(s + i, 2.4);
          const lean = slip(s + i + 40, 4);
          return (
            <path
              key={i}
              d={`M${x + lean} ${6 + slip(s + i + 9, 3)}q${slip(s + i + 3, 2.4)} 14 ${-lean} ${28 + slip(s + i + 5, 3)}`}
            />
          );
        })}
        {here === 5 && (
          <path
            d={`M${2 + slip(s, 2)} ${29 + slip(s + 1, 4)}Q22 ${19 + slip(s + 2, 3)} ${43 + slip(s + 3, 2)} ${9 + slip(s + 4, 4)}`}
          />
        )}
      </svg>
    );
  });
}

const LABELS: Record<Fate, string> = {
  stays: "as they are",
  good: "for the good arm",
  swap: "with a stand-in",
  waits: "wait for both arms",
};
const ORDER: Fate[] = ["stays", "good", "swap", "waits"];

/** Every set of an average week, one stroke each, by what happens to it. */
export function Tallies({ count, side }: { count: Count; side: string }) {
  const groups = [
    ...ORDER.map((f) => ({ key: f, n: count[f], label: LABELS[f] })),
    { key: "mirror", n: count.mirror, label: `mirror sets, for the strength of the ${side} arm` },
  ].filter((g) => g.n > 0);
  return (
    <ul className="tallies" aria-label="Your sets in an average week">
      {groups.map((g, i) => (
        <li key={g.key} className={`pen-${g.key}`}>
          <span className="strokes">
            <Strokes n={g.n} seed={i * 101 + 3} />
          </span>
          <span className="said">
            {g.key === "mirror" ? "+" : ""}
            {g.n} {g.label}
          </span>
        </li>
      ))}
    </ul>
  );
}
