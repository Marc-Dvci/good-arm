import { useMemo, useState } from "react";
import { daysOf, isOurs, lastWeeks, withoutSlips, working } from "../core/log";
import { other } from "../core/moves";
import { count, plan, sessionsUntil, waitingLifts, type Choice } from "../core/plan";
import { Days } from "./Days";
import { Save } from "./Save";
import { Sentence } from "./Sentence";
import { keepSettings, readSettings, time, type Settings } from "./settings";
import { Tallies } from "./Tallies";
import { useLog, type Log } from "./useLog";
import { Why } from "./Why";
import { day, headline, holds, many, plain, step, weight, ZONES } from "./words";

const NOTICES: Record<string, string> = {
  declined: "Hevy wasn't connected, because access was declined. You can connect at any time.",
  failed: "Hevy didn't confirm the sign-in. Please try once more.",
  off: "This copy of Good Arm has no Hevy sign-in. The example works in full.",
};
/** What happened on the way back from Hevy, read once and cleared from the address. */
function signInNotice(): string | undefined {
  const why = new URLSearchParams(location.search).get("sign-in");
  if (why) history.replaceState(null, "", location.pathname);
  return why ? NOTICES[why] : undefined;
}

export function App() {
  const { log, leave, retry, showExample } = useLog();
  const [notice] = useState(signInNotice);
  const [now] = useState(() => Date.now());
  const [settings, setSettings] = useState(readSettings);
  const change = (part: Partial<Settings>) => {
    const next = { ...settings, ...part };
    setSettings(next);
    keepSettings(next);
  };
  const choose = (id: string, choice: Choice | undefined) => {
    const others = Object.entries(settings.choices).filter(([key]) => key !== id);
    change({ choices: Object.fromEntries(choice ? [...others, [id, choice]] : others) });
  };

  const { custom, unit } = log;
  const workouts = useMemo(() => withoutSlips(log.workouts), [log.workouts]);
  const { side, zone, until } = settings;
  const weeks = useMemo(() => lastWeeks(workouts, now), [workouts, now]);
  const made = useMemo(() => {
    const known = { history: workouts, custom, step: step(unit) };
    const injury = { zone, choices: settings.choices };
    const days = plan(daysOf(weeks), weeks.weeks, injury, known);
    return { days, tally: count(weeks, days, injury, known), waiting: waitingLifts(weeks, injury, known) };
  }, [workouts, custom, unit, zone, settings.choices, weeks]);
  const mirrored = useMemo(
    () => workouts.filter((w) => isOurs(w.title) && w.lifts.some((l) => working(l.sets).length > 0)).length,
    [workouts],
  );

  const reads = log.progress !== undefined;
  const { total } = made.tally;
  const ends = time(until);
  const left = Math.max(0, Math.ceil((ends - now) / 86_400_000));
  const arm = other(side);

  return (
    <>
      <header>
        <a className="logo" href="/">
          Good Arm
        </a>
        <Account log={log} onLeave={() => void leave().finally(() => setSettings(readSettings()))} />
      </header>
      <main>
        {log.waiting ? (
          <p className="quiet">Opening your log…</p>
        ) : (
          <>
            {notice && !log.mine && <p role="alert">{notice}</p>}
            {log.failed && (
              <p role="alert">
                Hevy stopped answering before the end of your history.{" "}
                <button className="link" onClick={retry}>
                  Try again
                </button>
              </p>
            )}
            <div className="cast">
              <div className="ink">
                <Sentence settings={settings} onChange={change} />
                <h1 aria-live="polite">
                  {total > 0
                    ? headline(made.tally)
                    : reads
                      ? `Reading your workouts, ${Math.round((log.progress ?? 0) * 100)}%`
                      : "No workouts yet to rewrite."}
                </h1>
                {total > 0 && <Tallies count={made.tally} side={side} />}
              </div>
            </div>
            {total === 0 && !reads && log.mine && (
              <button className="main start" onClick={showExample}>
                Open the example
              </button>
            )}
            {total > 0 && (
              <>
                <section aria-labelledby="week-title">
                  <h2 id="week-title">
                    {log.mine ? "Your week" : "The example week"}, with the {arm} arm
                  </h2>
                  <p className="lead">
                    {left > 0
                      ? `${many(left, "day")} to go, about ${many(sessionsUntil(weeks, ends, now), "workout")} at your pace.`
                      : `The ${holds(zone)} is off. Your own routines are in Hevy as you left them.`}
                    {mirrored > 0 &&
                      ` You have done ${many(mirrored, "workout")} with the ${arm} arm so far. The studies had twelve in four weeks.`}
                  </p>
                  <Save key={JSON.stringify(settings)} days={made.days} settings={settings} connected={log.mine} />
                  <Days days={made.days} settings={settings} unit={unit} custom={custom} onChoose={choose} />
                </section>
                <Why settings={settings} />
                {made.waiting.length > 0 && (
                  <section aria-labelledby="waiting-title">
                    <h2 id="waiting-title">Waiting for both arms</h2>
                    <p className="lead">
                      These have a stand-in or a rest for now. Here are the weights you left them at, for the day your{" "}
                      {ZONES[zone]} is back.
                    </p>
                    <ul className="waiting">
                      {made.waiting.map((w) => (
                        <li key={w.id}>
                          <b>{plain(w.title)}</b>
                          <span className="big">
                            {weight(w.kg, unit)} × {w.reps}
                          </span>
                          <span className="quiet">{day(w.start)}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}
          </>
        )}
      </main>
      <footer>
        <a href="/method.html">Method</a>
        <a href="/privacy.html">Privacy</a>
        <a href="https://github.com/Marc-Dvci/good-arm">Source code</a>
        <span>An independent companion for Hevy.</span>
      </footer>
    </>
  );
}

function Account({ log, onLeave }: { log: Log; onLeave: () => void }) {
  return (
    <div className="account">
      <span className={log.mine ? undefined : "is-example"}>{log.mine ? log.username : "Example"}</span>
      {log.mine ? (
        <button className="soft" onClick={onLeave}>
          Disconnect
        </button>
      ) : (
        log.signIn && (
          <a className="main" href="/auth/login">
            Connect Hevy
          </a>
        )
      )}
    </div>
  );
}
