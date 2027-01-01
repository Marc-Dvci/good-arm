# Good Arm

[![tests](https://github.com/Marc-Dvci/good-arm/actions/workflows/tests.yml/badge.svg)](https://github.com/Marc-Dvci/good-arm/actions/workflows/tests.yml)
[![licence: MIT](https://img.shields.io/badge/licence-MIT-16202b)](LICENSE)
[![open the app](https://img.shields.io/badge/open-good--arm.pages.dev-1b3f9e)](https://good-arm.pages.dev)

[![A plaster cast with felt-tip writing: my left wrist is in a cast until 29 January, you keep all 69 weekly sets, 33 with another exercise, and one tally stroke for each set](docs/images/cast.png)](https://good-arm.pages.dev)

**Good Arm rewrites your Hevy training for the weeks with one arm in a cast or a sling, and adds the sets that help the other arm keep its strength.**

[Open it](https://good-arm.pages.dev) · [Method](https://good-arm.pages.dev/method) · [How it works](#how-it-works) · [Run it](#run-it)

You come home from the hospital with a cast on your wrist and one word of advice: rest. Your bench press is gone for six weeks, none of your routines fit any more, and it feels as if everything else went with it. It didn't. Your legs are fine,
and so is the other arm, which can do more for the one in the cast than you would think. In a [study of 16 volunteers](https://pubmed.ncbi.nlm.nih.gov/29357520/) who each had a forearm in a cast for four weeks,
those who rested lost 21.6% of the strength in that wrist. Those who trained the free hand lost 2.4%.

Say which arm is out, and until when. Good Arm goes through your last four weeks in Hevy and rewrites every workout: what stays, what the good arm does alone, and what stands in for the lifts that need two
hands, with weights from your own log. You read the new routines, press Save, and they are in Hevy, in a folder of their own.

![The plan ready to save: a folder named Good Arm with three routines, and each exercise with what one arm does, the sets and where the weight comes from](docs/images/save.png)

## For judges

| Criterion (Niche solution) | Where it is answered |
|---|---|
| Knows its people | It starts where they are: a cast, a date, and a week of training they don't want to lose. It prints as a list to go through with a physio |
| Speaks their language | Sets, stand-ins, the good arm. The notes in Hevy say "Right arm only. Half of your usual weight." |
| Uses the numbers they care about | Weekly sets they keep, and how many change, one-arm weights from their own log, workouts until the cast comes off, and the weights that wait for both arms ([`src/core/plan.ts`](src/core/plan.ts)) |
| Fit with Hevy | It reads what you did, and gives back routines with notes. Your own routines are never changed ([`src/core/save.ts`](src/core/save.ts)) |

You don't need a cast to try it. Open [good-arm.pages.dev](https://good-arm.pages.dev), press **Connect Hevy**, and see your own week with one arm out. Then change the wrist for a shoulder. The page also opens on an example,
without an account.

## How it works

1. The server signs you in with Hevy and passes your requests on. It stores nothing: the sign-in lives in an encrypted cookie in your browser, and so do your workouts and your injury.
2. The plan starts from the last four weeks of normal training, up to your latest usual workout. Weeks of rest after the injury don't count. Workouts are told apart by their exercises, so it works for someone who leaves every one of them
   named "Evening workout", and for a programme that names each one after its week ([`src/core/log.ts`](src/core/log.ts)).
3. A table says what each of Hevy's 452 built-in exercises asks of the arms: nothing, a weight for each arm, one stack for both, two working hands ([`data/exercises.json`](data/exercises.json)). With the injury, that
   gives the answer. Exercises that you made yourself are sorted by equipment and muscle, and marked as a guess that you can change.
4. A stand-in trains the same muscles, isn't in that workout yet, and is one you have done before if there is one. Its weight and reps come from the last time you did it, made lighter if that was for a few heavy reps. A weight that was logged for both arms together is halved ([`src/core/plan.ts`](src/core/plan.ts)). If your log has none, a dumbbell starts at a third of the barbell it replaces, and any other weight stays empty. Another
   stand-in is one press away, and once you train with one arm, those weights take over.
5. Mirror sets train the muscles that rest in the cast, on the other side, about three times a week as in the studies. Good Arm marks the ones you already do and adds the rest.
6. You read the plan, choose the days and press Save. A later change updates the same routines.

| Hevy API | What it does here |
|---|---|
| OAuth | Connects the account, with read access to workouts and permission to add routines |
| `GET /v1/workouts`, `/v1/workouts/events` | The history once, then only the changes |
| `GET /v1/exercise_templates` | The equipment and muscles of the exercises you made |
| `GET`, `POST /v1/routine_folders` | A folder named Good Arm |
| `GET`, `POST`, `PUT /v1/routines` | The rest times of your own routines, and the new ones, with a note on every exercise that changes |
| `GET /v1/user/info` | Shows weights in your unit |

## Run it

Node 22 or newer.

```sh
npm ci
npm run dev            # the page on the example, no keys: http://localhost:5173
```

With sign-in, create an app at [developers.hevy.com/apps](https://developers.hevy.com/apps) with `http://localhost:8787/auth/callback` as its redirect address and the permissions
`read-workout`, `modify-routine`, `read-exercise` and `read-profile`. Copy `.dev.vars.example` to `.dev.vars`, fill it in, then:

```sh
npm run build
npm start              # http://localhost:8787
```

## Tests

| Kind | Tests | What they cover |
|---|---|---|
| Unit | 104 | The table, the four weeks, the different workouts in them, the plan for one arm, the mirror sets, the weights, the routine for Hevy, the words. For any workout and any injury, nothing is asked of the arm that is out |
| Integration | 24 | Sign-in, the encrypted session, the short list of Hevy calls the server passes on |
| Browser | 31 | The built page at five sizes, saving and saving again, answers lost on the way, Hevy's limit of four routines, a ten-year history, axe-core accessibility rules |

`npm test` runs the first two in a new random order, with the coverage of `src/core`. `npm run test:e2e` runs the third.

## Layout

- `src/core/` from a workout to the plan for one arm and the routine
- `src/app/` the page, `src/hevy/` the calls to Hevy
- `worker/` sign-in and relay, on Cloudflare Pages
- `data/` the table of exercises, `scripts/` the method page built from it

## Licence

[MIT](LICENSE). Good Arm is an independent companion for Hevy.
