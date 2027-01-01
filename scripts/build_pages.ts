/** Writes the method and privacy pages from the table and the studies: node scripts/build_pages.ts */
import { readFileSync, writeFileSync } from "node:fs";
import { STUDIES } from "../src/core/evidence.ts";

type Row = [title: string, use: string, family: string];
const table = JSON.parse(readFileSync("data/exercises.json", "utf8")) as { moves: Record<string, Row> };
const rows = Object.values(table.moves);
const many = (use: string) => rows.filter((r) => r[1] === use).length;

const USES: [use: string, what: string, examples: string, then: string][] = [
  ["none", "Nothing, or a handle to steady yourself", "Leg extension, crunch, leg press", "Stays as it is"],
  [
    "reach",
    "No load, but the arms go behind the head, overhead or forward",
    "Crunch, sit-up, hollow rock",
    "Stays, or a stand-in with a shoulder out",
  ],
  [
    "trap",
    "Pads that rest on the shoulders",
    "Hack squat, standing calf raise",
    "Stays, or a stand-in with a shoulder out",
  ],
  ["prone", "Lying on the chest", "Lying leg curl", "Stays, or a stand-in with a shoulder out"],
  ["jolt", "Running", "Treadmill, sprints", "Stays, or a stand-in with a shoulder out"],
  ["jump", "Leaving the ground, where a fall is caught with the arms", "Box jump, jumping lunge", "A stand-in"],
  [
    "pad",
    "A push with the upper arm, without grip",
    "Lateral raise machine",
    "Stays with a wrist out, else the good arm",
  ],
  ["one", "A weight for each arm", "Dumbbell curl, one-arm cable row", "Good arm, same weight"],
  [
    "split",
    "One stack or band for both arms",
    "Lat pulldown, triceps pushdown",
    "Good arm, half the weight, rounded down",
  ],
  [
    "hold",
    "Weights in the hands while the legs or the trunk work",
    "Lunge, Romanian deadlift, weighted crunch",
    "The weight in the good hand",
  ],
  ["both", "Two working arms", "Bench press, pull-up, back squat", "A stand-in for the same muscles"],
];
const sign = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(n)}%`;

const page = (name: string, description: string, body: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${name}, Good Arm</title>
    <meta name="description" content="${description}" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="/page.css" />
  </head>
  <body>
    <header><a href="/">Good Arm</a></header>
    <main>
${body}
    </main>
  </body>
</html>
`;

writeFileSync(
  "public/method.html",
  page(
    "Method",
    "How a week of training is rewritten for one arm, and the studies behind the sets for the arm in the cast.",
    `      <h1>How a week is rewritten for one arm</h1>
      <p>Good Arm starts from what you really did: your workouts of the last four weeks of normal training. Two workouts with mostly the same exercises are one, whatever they are
      called, and the plan takes the latest. So it makes no difference if all of them are named "Evening workout", or each one after its week in a programme. Every exercise in them gets one of four
      answers. It stays, the good arm does it alone, another exercise stands in for it, or it waits.</p>
      <h2>What each exercise asks of the arms</h2>
      <p>The answer comes from a table of Hevy's ${rows.length} built-in exercises. Each one is there under what it asks of the arms, and that decides what happens to it with a wrist, an elbow or a shoulder out.</p>
      <div class="wide"><table>
        <thead><tr><th scope="col">What it asks</th><th scope="col">Exercises</th><th scope="col">For example</th><th scope="col">With one arm</th></tr></thead>
        <tbody>
${USES.map(([use, what, examples, then]) => `          <tr><th scope="row"><b>${what}</b></th><td>${many(use)}</td><td>${examples}</td><td>${then}</td></tr>`).join("\n")}
        </tbody>
      </table></div>
      <p>An exercise that you made yourself is sorted by its equipment and muscle, and the page marks it as a guess. You can change the answer for any exercise, or pick another stand-in if your gym doesn't have the first. Where two answers were possible, the table has the
      one that is easier on the arm in the cast. Whoever set your cast knows what your injury allows, so the page also prints as a list to go through together.</p>
      <h2>Where the weights come from</h2>
      <p>From your own log, always. A dumbbell keeps its weight. A stack that both arms shared is cut in half and rounded down to the next plate. A stand-in takes the weight and reps from the last time you did that
      exercise, and those you have done before are chosen first. If that was for fewer than 8 reps, the weight comes down to what it is worth for 8, or for the 10 slow ones of a mirror set (Epley formula). When a dumbbell stands in for a barbell you press, row or curl, and your log has no weight for it, the plan starts at a third of the barbell.
      That is on the light side: in studies of the <a href="https://pubmed.ncbi.nlm.nih.gov/21225489/">bench press</a> and the <a href="https://pubmed.ncbi.nlm.nih.gov/23096062/">shoulder press</a>, lifters managed 83 and 93% of their barbell weight with two dumbbells, so more than 40% in each
      hand.</p>
      <p>Many people log what both arms lift together, on machines with two sides and with pairs of dumbbells. I compared such weights with the best barbell lift for the same muscles in 68 logs that lifters have put on GitHub. They fall in two groups: one arm, mostly 30 to 55% of the
      barbell, and both arms, from 70% up. So above 65%, or above what one hand can hold, one arm gets half. Flies are compared with half a press. And when most of your dumbbell presses, rows and curls are pairs, your raises and flies count as pairs too, because people log the same way everywhere. The page says when it has done that, and one press puts the weight back if it was for one arm.</p>
      <p>For everything else the weight stays empty and the note says to start light, with sets of 8 to 12 to find it. Once you train with the new routines, the weights of
      your last one-arm workout take over.</p>
      <h2>Mirror sets</h2>
      <p>When one arm trains, the other gains strength too. Physiologists call it cross-education, and have measured it for more than a century. In a cast it works as a brake on what would be lost. A
      <a href="https://pubmed.ncbi.nlm.nih.gov/42141765/">2026 review</a> brought together eight controlled studies, with 189 volunteers who each had one arm immobilised: those who trained the free arm
      lost less strength in the other. These are the three that Good Arm shows, one for each kind of injury.</p>
      <div class="wide"><table>
        <thead><tr><th scope="col">Study</th><th scope="col">What was measured</th><th scope="col">Both arms rested</th><th scope="col">The free arm trained</th></tr></thead>
        <tbody>
${Object.values(STUDIES)
  .map(
    (s) =>
      `          <tr><th scope="row"><a href="${s.url}">${s.title}</a></th><td>${s.what[0]?.toUpperCase()}${s.what.slice(1)}, after ${s.who}</td><td><b>${sign(s.rest)}</b></td><td><b>${sign(s.trained)}</b></td></tr>`,
  )
  .join("\n")}
        </tbody>
      </table></div>
      <p>The gain in the sling study is at the high end. Across the eight studies, the review found a moderate effect.</p>
      <p>In the wrist study the free hand trained only the muscles on the palm side of the forearm, and only those were spared on the other. So the mirror sets go to each muscle that rests: both sides of the
      forearm for a wrist, the biceps and the triceps for an elbow. In a sling they go to the biceps and the triceps as well, which is what the sling study trained. The resting triceps kept its strength there and both muscles kept their size, while the gain in strength was clear for the triceps only. The studies trained three times a week, and the
      elbow one did three to six sets of ten. Good Arm marks the sets of your own week that already do this, and adds three sets of ten until each muscle has about three sessions a week.</p>
      <p>The slow way down comes from the wrist and elbow studies. In the second, the group that only lowered heavy weights did better than the one that lifted and lowered. The sling study used hard holds, and Good
      Arm asks for the slow way down there too, because it fits in a normal set.</p>
      <p>It has also been tried on people with a real fracture. In a <a href="https://pubmed.ncbi.nlm.nih.gov/23529145/">trial with 39 women who had broken a wrist</a>, those who trained the other hand from the start had a
      stronger grip in the broken one at 12 weeks, 17.3 kg against 11.8, and moved it further. At 9 and at 26 weeks the two groups were level.</p>
      <h2>What gets saved in Hevy</h2>
      <p>A folder named Good Arm, with one routine for each of your usual workouts, and a note on every exercise that changes, saying what to do. Your own routines are never changed. When the cast is off they are where you
      left them, and the page keeps the weights that wait for you.</p>`,
  ),
);

writeFileSync(
  "public/privacy.html",
  page(
    "Privacy",
    "What Good Arm reads from Hevy, where it goes and how to remove it.",
    `      <h1>Your injury stays on your device</h1>
      <p>Good Arm is an independent companion for Hevy, run by Marc Donovici in France. It is not made or endorsed by Hevy.</p>
      <h2>Which arm, what is out, and until when</h2>
      <p>This is information about your health, so it is kept in your own browser. It leaves your device in one case: when you press Save, the notes and names of the new routines go to your Hevy account, as you can read
      them on the page before. They pass through my server, which doesn't keep them. That happens with your consent, and only then.</p>
      <h2>What it reads from Hevy, and why</h2>
      <ul>
        <li><b>Workouts</b>, to know your usual week and your weights.</li>
        <li><b>Exercises</b>, to sort the ones that you made yourself.</li>
        <li><b>Routines and folders</b>, to keep your rest times, and to find the routines it saved before. It adds and changes only those in its own folder, when you press Save.</li>
        <li><b>Your username and weight unit</b>, to show them.</li>
      </ul>
      <h2>Where it is kept</h2>
      <p>The plan is worked out in your browser, and your workouts are stored there so that the next visit is quick. The server signs you in and passes your requests to Hevy without storing them. Your sign-in is
      kept in an encrypted cookie that only this server can read, for 90 days after your last visit.</p>
      <p>There are no ads, no analytics and no artificial intelligence service. Nothing is shared with anyone, and data from different people is never put together. The site runs on Cloudflare.</p>
      <h2>How to remove it</h2>
      <p>Press Disconnect. That deletes the workouts, the injury and your choices from this browser, and the sign-in cookie. You can also end the access from Hevy, under Settings, in Apps and AI plugins. Routines
      that you saved stay in Hevy until you delete them there.</p>
      <h2>Your rights</h2>
      <p>Good Arm relies on your consent, which you give when you connect and take back when you disconnect. For a question or a request under the GDPR, write through
      <a href="https://github.com/Marc-Dvci">GitHub</a>. You can also complain to the <a href="https://www.cnil.fr/en">CNIL</a>.</p>`,
  ),
);
console.log("method.html, privacy.html");
