import { STUDIES } from "../core/evidence";

import type { Settings } from "./settings";
import { holds } from "./words";

const percent = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(n)}%`;

/** The study that fits the injury, as two bars that share a zero line. */
export function Why({ settings }: { settings: Settings }) {
  const s = STUDIES[settings.zone];

  const low = Math.min(0, s.rest, s.trained);
  const high = Math.max(0, s.rest, s.trained);
  const at = (n: number) => ((n - low) / (high - low)) * 100;
  const bar = (n: number) => ({ left: `${at(Math.min(0, n))}%`, width: `${(Math.abs(n) / (high - low)) * 100}%` });
  return (
    <section className="why" aria-labelledby="why-title">
      <h2 id="why-title">Why the good arm works for both</h2>
      <div className="two">
        <div>
          <p>
            When one arm trains, the other gains some strength too, even though it doesn't move. In a{" "}
            {holds(settings.zone)}, that saves part of the strength that would be lost. In the studies the free arm
            trained three times a week, often by lowering a weight slowly. In the first of them, only the muscles that
            were trained were spared on the other side. So Good Arm looks for the ones that rest in your{" "}
            {holds(settings.zone)}, and marks their sets <em className="mirror">mirror</em>.
          </p>
          <p>
            Another study tried it on real fractures. Of 39 women with a broken wrist, those who trained the other hand
            had a stronger grip in the broken one at 12 weeks, 17.3&nbsp;kg against 11.8. At 9 and at 26 weeks both
            groups were level. <a href="/method.html">The studies, and how the plan is made</a>
          </p>
        </div>
        <figure>
          <figcaption>
            The {s.what} after {s.who}. One group rested both arms. The other did {s.how}, three times a week.
          </figcaption>
          {[
            { name: "The other arm rested too", n: s.rest, kind: "rest" },
            { name: "The other arm trained", n: s.trained, kind: "trained" },
          ].map(({ name, n, kind }) => (
            <div key={kind} className={`bar ${kind}`}>
              <span className="bar-name">{name}</span>
              <span className="track">
                <span className="fill" style={bar(n)} />
                <span className="zero" style={{ left: `${at(0)}%` }} />
              </span>
              <b>{percent(n)}</b>
            </div>
          ))}
          <p className="quiet">
            Measured by <a href={s.url}>{s.title}</a>.
          </p>
        </figure>
      </div>
    </section>
  );
}
