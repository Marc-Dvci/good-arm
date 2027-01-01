import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Route } from "@playwright/test";
import table from "../../data/exercises.json" with { type: "json" };

const SIZES = [
  { name: "small laptop", width: 1366, height: 650 },
  { name: "720p", width: 1280, height: 720 },
  { name: "laptop", width: 1440, height: 900 },
  { name: "full HD", width: 1920, height: 1080 },
  { name: "phone", width: 390, height: 844 },
];
const DAY = 86_400_000;
const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
/** The sentence on the cast as people see it, without the lists that lie over its words. */
const sentence = (page: Page) =>
  page.locator(".sentence").evaluate((e) => {
    const copy = e.cloneNode(true) as Element;
    for (const s of copy.querySelectorAll("select")) s.remove();
    return copy.textContent;
  });
const row = (page: Page, text: string) => page.locator(".row", { hasText: text });
const id = (title: string) => Object.entries(table.moves).find(([, m]) => m[0] === title)![0];

test.describe("the example", () => {
  test.beforeEach(({ page }) => page.clock.setFixedTime(new Date("2026-12-30T12:00:00Z")));

  for (const size of SIZES)
    test(`fits a ${size.name}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.route("**/api/session", (r) => r.fulfill({ json: { connected: false, signIn: true } }));
      await page.goto("/");
      await expect(page.getByRole("link", { name: "Connect Hevy", exact: true })).toBeVisible();
      expect((await page.locator(".logo").boundingBox())!.height, "the name stays on one line").toBeLessThan(50);
      await expect(h1(page)).toHaveText(/^You keep all \d+ weekly sets, \d+ with another exercise\.$/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
      expect((await page.locator("header").boundingBox())!.height).toBeLessThan(70);
      const tallies = (await page.locator(".tallies").boundingBox())!;
      expect(tallies.y + tallies.height, "every stroke is in the window").toBeLessThan(size.height);
      const tight = await page
        .locator(".line > span, .said, .bar b")
        .evaluateAll((all) =>
          all
            .filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline")
            .map((e) => e.textContent),
        );
      expect(tight).toEqual([]);
    });

  test("leads from the cast to the workouts on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("link", { name: "See the workouts" }).click();
    await expect(page.locator("#week-title")).toBeInViewport();
    await page.setViewportSize({ width: 1366, height: 768 });
    await expect(page.getByRole("link", { name: "See the workouts" })).toBeHidden();
  });

  test("draws one stroke for every set of the week", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".tallies li")).toHaveCount(4);
    const said = await page.locator(".said").allTextContents();
    const strokes = await page
      .locator(".strokes")
      .evaluateAll((all) => all.map((e) => e.querySelectorAll("path").length));
    expect(strokes).toEqual(said.map((s) => Number(/\d+/.exec(s)![0])));
    const total = Number(/\d+/.exec((await h1(page).textContent())!)![0]);
    expect(strokes.slice(0, 3).reduce((a, b) => a + b, 0)).toBe(total);
  });

  test("rewrites the week when another part of the arm is out", async ({ page }) => {
    await page.goto("/");
    expect(await sentence(page)).toBe("My left wrist is in a cast until 27 January.");
    await expect(row(page, "Standing Calf Raise")).toContainText("as it is");
    await page.getByLabel("What is out").selectOption("shoulder");
    await page.getByLabel("Which arm").selectOption("right");
    expect(await sentence(page)).toBe("My right shoulder is in a sling until 27 January.");
    await expect(row(page, "Seated Calf Raise")).toContainText("no arm needed");
    await expect(row(page, "Dumbbell Row")).toContainText("left arm");
    await expect(page.locator(".why")).toContainText("Magnus and others, 2010");
    await page.reload();
    await expect.poll(() => sentence(page)).toContain("My right shoulder");
  });

  test("counts the days to the date that is chosen", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".lead").first()).toContainText("28 days to go, about 16 workouts at your pace.");
    await page.getByLabel("Until when").fill("2027-01-13");
    await expect(page.locator(".sentence")).toContainText("until 13 January.");
    await expect(page.locator(".lead").first()).toContainText("14 days to go, about 8 workouts");
    await page.getByLabel("Until when").fill("2026-12-29");
    await expect(page.locator(".lead").first()).toContainText("The cast is off.");
    await expect(page.locator(".waiting").locator("..")).toContainText("Start below them");
  });

  test("says where each weight comes from", async ({ page }) => {
    await page.goto("/");
    await expect(row(page, "Dumbbell Row")).toContainText("4 × 10, 30\u00a0kg");
    await expect(row(page, "Dumbbell Row")).toContainText("your last weight for it, ");
    await expect(row(page, "Lat Pulldown (Cable)")).toContainText("3 × 10, 32.5\u00a0kg");
    await expect(row(page, "Lat Pulldown (Cable)")).toContainText("half of your usual weight");
    await expect(row(page, "Shoulder Press (Dumbbell)")).toContainText("3 × 8, 15\u00a0kg");
    await expect(row(page, "Shoulder Press (Dumbbell)")).toContainText("about a third of your barbell weight");
    await expect(row(page, "Single Arm Lat Pulldown")).toContainText("not in your log yet, start light");
    await expect(page.locator(".waiting li").first()).toContainText("107.5\u00a0kg × 6");
  });

  test("opens an exercise in place, and follows the lifter's own choice", async ({ page }) => {
    await page.goto("/");
    const bench = row(page, "Bench Press (Dumbbell)").first();
    await bench.getByRole("button").first().click();
    await expect(bench.locator("q")).toHaveText("Right arm only. Stands in for Bench Press (Barbell).");
    await expect(bench.getByRole("button", { name: "Use a stand-in" })).toHaveAttribute("aria-pressed", "true");
    await bench.getByRole("button", { name: "Leave it out" }).click();
    await expect(row(page, "Bench Press (Barbell)")).toContainText("waits for both arms");
    await expect(h1(page)).toHaveText(/^You keep \d+ of \d+ weekly sets/);
    await row(page, "Bench Press (Barbell)").getByRole("button", { name: "Use a stand-in" }).click();
    await expect(h1(page)).toHaveText(/^You keep all/);
  });

  test("offers another stand-in for a gym without the first", async ({ page }) => {
    await page.goto("/");
    const bench = page.locator(".row", { has: page.locator("s", { hasText: /^Bench Press$/ }) });
    await bench.getByRole("button").first().click();
    await bench.getByRole("button", { name: "Chest Press (Machine)", exact: true }).click();
    await expect(bench.locator(".name b")).toHaveText("Chest Press (Machine)");
    await expect(bench.getByRole("button", { name: "Bench Press (Dumbbell)" })).toBeVisible();
    await expect(h1(page)).toHaveText(/^You keep all/);
    await bench.getByRole("button", { name: "Use a stand-in" }).click();
    await expect(bench.locator(".name b")).toHaveText("Bench Press (Dumbbell)");
  });

  test("prints as a list, without buttons", async ({ page }) => {
    await page.goto("/");
    await page.emulateMedia({ media: "print" });
    await expect(page.getByRole("button", { name: "Print it for your physio" })).toBeHidden();
    await expect(row(page, "Dumbbell Row")).toBeVisible();
    await expect(page.locator(".sentence")).toBeVisible();
  });

  test("passes the accessibility rules, closed and open, on every page", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector(".tallies");
    for (const open of [false, true]) {
      if (open) await page.locator(".line").first().click();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => [v.id, v.nodes.map((n) => n.html.slice(0, 90))])).toEqual([]);
    }
    for (const path of ["/method.html", "/privacy.html"]) {
      await page.goto(path);
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
    }
  });

  test("says what happened when Hevy wasn't connected", async ({ page }) => {
    await page.goto("/?sign-in=declined");
    await expect(page.getByRole("alert")).toContainText("access was declined");
    expect(new URL(page.url()).search).toBe("");
  });
});

test.describe("a connected account", () => {
  const now = Date.now();
  type Lift = [title: string, kg: number | null, reps: number];
  const workout = (ago: number, title: string, lifts: Lift[], routine?: string) => ({
    id: `${title}${ago}`,
    title,
    routine_id: routine,
    start_time: new Date(now - ago * DAY).toISOString(),
    exercises: lifts.map(([name, kg, reps]) => ({
      title: name,
      exercise_template_id: name.startsWith("My ") ? name : id(name),
      sets: Array.from({ length: 3 }, () => ({ type: "normal", weight_kg: kg, reps })),
    })),
  });
  const PUSH: Lift[] = [
    ["Bench Press (Barbell)", 80, 5],
    ["Lateral Raise (Dumbbell)", 10, 12],
    ["My chest thing", 50, 10],
  ];
  const LEGS: Lift[] = [
    ["Leg Press (Machine)", 180, 10],
    ["Crunch", null, 20],
  ];
  const log = [0, 1, 2, 3].flatMap((w) => [
    workout(2 + 7 * w, "Push", PUSH, "r-push"),
    workout(4 + 7 * w, "Legs", LEGS),
  ]);
  interface Routine {
    id: string;
    title: string;
    folder_id: number | null;
    notes?: string;
    exercises: { exercise_template_id: string; rest_seconds?: number | null; pinned_notes?: { content: string }[] }[];
  }
  interface Over {
    workouts?: object[];
    routines?: Routine[];
    limit?: number;
    failAfter?: number;
    pages?: number;
    /** Answers a call to Hevy in place of the usual answers, when it returns true. */
    before?: (route: Route) => boolean;
  }

  async function connect(page: Page, over: Over = {}) {
    let connected = true;
    const routines: Routine[] = [
      ...(over.routines ?? [
        {
          id: "r-push",
          title: "Push",
          folder_id: null,
          exercises: [{ exercise_template_id: id("Lateral Raise (Dumbbell)"), rest_seconds: 75 }],
        },
      ]),
    ];
    const folders: { id: number; title: string }[] = [];
    const writes: string[] = [];
    const asked: string[] = [];
    const events: object[] = [];
    await page.route("**/api/session", (r) =>
      r.fulfill({
        json: connected
          ? { connected, signIn: true, username: "ana", until: now + 3.6e6 }
          : { connected, signIn: true },
      }),
    );
    await page.route("**/auth/logout", (r) => ((connected = false), r.fulfill({ json: { connected } })));
    await page.route("**/api/hevy/**", (r) => {
      if (over.before?.(r)) return;
      const url = new URL(r.request().url());
      const method = r.request().method();
      const path = url.pathname.split("/hevy/")[1]!;
      const n = Number(url.searchParams.get("page"));
      const one = { page: 1, page_count: 1 };
      asked.push(`${method} ${path}`);
      if (method !== "GET") {
        writes.push(`${method} ${path}`);
        const body = r.request().postDataJSON() as { routine_folder?: { title: string }; routine?: Routine };
        if (body.routine_folder) {
          folders.push({ id: 7, title: body.routine_folder.title });
          return r.fulfill({ status: 201, json: { id: 7, title: body.routine_folder.title } });
        }
        if (method === "PUT") {
          const old = routines.find((x) => path.endsWith(x.id))!;
          Object.assign(old, body.routine);
          return r.fulfill({ json: {} });
        }
        if (over.limit !== undefined && routines.length >= over.limit)
          return r.fulfill({ status: 403, json: { error: "routine-limit-exceeded", message: "Upgrade" } });
        routines.push({ ...body.routine!, id: `new-${routines.length}` });
        return r.fulfill({ status: 201, json: {} });
      }
      if (path === "workouts") {
        if (over.failAfter && n > over.failAfter) return r.fulfill({ status: 404, json: {} });
        if (over.pages) {
          const workouts = Array.from({ length: 10 }, (_, i) => {
            const k = (n - 1) * 10 + i;
            return { ...workout(1 + k * 2.3, "Push", PUSH), id: `long${k}` };
          });
          return r.fulfill({ json: { page: n, page_count: over.pages, workouts } });
        }
        const all = over.workouts ?? log;
        const page_count = Math.ceil(all.length / 10);
        return r.fulfill({ json: { page: n, page_count, workouts: all.slice((n - 1) * 10, n * 10) } });
      }
      if (path === "workouts/events") return r.fulfill({ json: { ...one, events } });
      if (path === "user/info") return r.fulfill({ json: { data: { weight_unit: "kg" } } });
      if (path === "routines") return r.fulfill({ json: { ...one, routines } });
      if (path === "routine_folders") return r.fulfill({ json: { ...one, routine_folders: folders } });
      return r.fulfill({
        json: {
          ...one,
          exercise_templates: [
            {
              id: "My chest thing",
              title: "My chest thing",
              equipment: "machine",
              primary_muscle_group: "chest",
              is_custom: true,
            },
          ],
        },
      });
    });
    await page.goto("/");
    await expect(page.getByText("ana", { exact: true })).toBeVisible();
    return { routines, folders, writes, asked, events };
  }

  test("rewrites the lifter's own week, and marks what it guessed", async ({ page }) => {
    await connect(page);
    await expect(h1(page)).toHaveText(/^You keep all 15 weekly sets/);
    await expect(row(page, "My chest thing")).toContainText("3 × 10, 25\u00a0kg");
    await expect(row(page, "My chest thing")).toContainText("my guess");
    await expect(row(page, "Leg Press (Machine)")).toContainText("as it is");
    await expect(row(page, "Seated Palms Up Wrist Curl").first()).toContainText("mirror");
  });

  test("saves the new routines in a folder of their own, only after showing them", async ({ page }) => {
    const { routines, folders, writes } = await connect(page);
    await page.getByRole("button", { name: "Save in Hevy" }).click();
    await expect(page.locator(".preview")).toContainText("Push · good arm");
    await expect(page.locator(".preview q")).toHaveText(
      /^For the weeks with my left wrist in a cast, until \d+ \w+\.$/,
    );
    await page.getByText("Read the notes on the exercises").click();
    await expect(page.locator(".preview details li").first()).toHaveText(
      "Bench Press (Dumbbell) Push Right arm only. Stands in for Bench Press (Barbell). The weight is a first guess, about a third of your barbell. Adjust it.",
    );
    expect(writes).toEqual([]);
    await page.getByRole("button", { name: "Save 2 routines" }).click();
    await expect(page.getByRole("status")).toContainText("Saved. 2 routines are in Hevy, in the folder Good Arm.");
    await expect(page.getByRole("link", { name: "See them in Hevy" })).toHaveAttribute(
      "href",
      "https://hevy.com/routines",
    );
    expect(folders).toEqual([{ id: 7, title: "Good Arm" }]);
    expect(routines.map((r) => [r.title, r.folder_id])).toEqual([
      ["Push", null],
      ["Push · good arm", 7],
      ["Legs · good arm", 7],
    ]);
    const push = routines[1]!;
    expect(push.notes).toMatch(/^For the weeks with my left wrist in a cast, until \d+ \w+\.$/);
    expect(push.exercises[0]).toMatchObject({
      exercise_template_id: id("Bench Press (Dumbbell)"),
      pinned_notes: [
        {
          content:
            "Right arm only. Stands in for Bench Press (Barbell). The weight is a first guess, about a third of your barbell. Adjust it.",
        },
      ],
    });
    expect(push.exercises[1]!.rest_seconds, "the rest time of their own routine").toBe(75);
  });

  test("changes the saved routines the second time, instead of adding more", async ({ page }) => {
    const { routines, writes } = await connect(page);
    for (const zone of ["hand", "shoulder"]) {
      await page.getByLabel("What is out").selectOption(zone);
      await page.getByRole("button", { name: "Save in Hevy" }).click();
      await page.getByRole("button", { name: "Save 2 routines" }).click();
      await expect(page.getByRole("status")).toContainText("Saved.");
    }
    expect(routines).toHaveLength(3);
    expect(routines[2]!.notes).toContain("left shoulder in a sling");
    expect(writes.filter((w) => w.startsWith("PUT"))).toHaveLength(2);
  });

  test("saves only the days that are ticked", async ({ page }) => {
    const { routines } = await connect(page);
    await page.getByRole("button", { name: "Save in Hevy" }).click();
    await page.getByLabel("Legs · good arm").uncheck();
    await page.getByRole("button", { name: "Save 1 routine" }).click();
    await expect(page.getByRole("status")).toContainText("1 routine is in Hevy");
    expect(routines.map((r) => r.title)).toEqual(["Push", "Push · good arm"]);
  });

  const one = (name: string): Lift[] => [[name, 40, 10]];
  test("ticks the six most frequent days when there are many", async ({ page }) => {
    const lifts = [
      "Leg Extension",
      "Leg Press",
      "Lying Leg Curl",
      "Crunch",
      "Hack Squat",
      "Hip Abduction",
      "Hip Adduction",
    ];
    const many = ["Seated Leg Curl", "Standing Calf Raise", ...lifts].map((name, i) =>
      workout(1 + 2 * i, `Day ${i + 1}`, one(`${name} (Machine)`)),
    );
    await connect(page, { workouts: many });
    await page.getByRole("button", { name: "Save in Hevy" }).click();
    await expect(page.getByRole("button", { name: "Save 6 routines" })).toBeVisible();
    await expect(page.getByLabel("Day 9 · good arm")).not.toBeChecked();
    await expect(page.locator(".day")).toHaveCount(6);
    await page.getByRole("button", { name: /^Show 3 more workouts/ }).click();
    await expect(page.locator(".day")).toHaveCount(9);
  });

  test("keeps push, pull and legs apart when they all have the name that Hevy gives", async ({ page }) => {
    const title = "Evening workout 🌙";
    await connect(page, {
      workouts: [0, 1].flatMap((w) => [
        workout(1 + 7 * w, title, one("Bench Press (Barbell)")),
        workout(3 + 7 * w, title, one("Deadlift (Barbell)")),
        workout(5 + 7 * w, title, one("Squat (Barbell)")),
      ]),
    });
    await expect(page.locator(".day h3")).toHaveText([
      /^Evening workout 🌙: Bench Press 2 times/,
      /^Evening workout 🌙: Deadlift 2 times/,
      /^Evening workout 🌙: Squat 2 times/,
    ]);
  });

  test("explains Hevy's limit of four routines, and keeps count of what was saved", async ({ page }) => {
    await connect(page, { limit: 2 });
    await page.getByRole("button", { name: "Save in Hevy" }).click();
    await page.getByRole("button", { name: "Save 2 routines" }).click();
    await expect(page.getByRole("alert")).toContainText("Hevy's free plan holds four routines");
    await expect(page.getByRole("alert")).toContainText("1 routine was saved");
  });

  test("counts the workouts done with one arm, without a reload", async ({ page }) => {
    await page.clock.install({ time: now });
    const { events } = await connect(page);
    await expect(page.locator(".lead").first()).not.toContainText("You have done");
    // The first reading has ended once the log is kept.
    await expect.poll(() => page.evaluate(() => localStorage.getItem("good-arm.who"))).toBe("ana");
    events.push({ type: "updated", workout: { ...workout(-0.001, "Push · good arm", LEGS), id: "gym" } });
    await page.clock.fastForward(60_000);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(page.locator(".lead").first()).toContainText("You have done 1 workout with the right arm so far.");
    await expect(h1(page)).toHaveText(/^You keep all 15 weekly sets/);
  });

  test("welcomes an account without workouts, and opens the example", async ({ page }) => {
    await connect(page, { workouts: [] });
    await expect(h1(page)).toHaveText("No workouts yet to rewrite.");
    await page.getByRole("button", { name: "Open the example" }).click();
    await expect(page.locator(".day")).toHaveCount(3);
  });

  test("keeps what it has read when Hevy stops answering, and offers to try again", async ({ page }) => {
    await connect(page, { failAfter: 1, pages: 3 });
    await expect(page.getByRole("alert")).toContainText("Hevy stopped answering");
    await expect(page.locator(".day")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  for (const [what, fail] of [
    [
      "is cut off on the way",
      (r: Route) => r.fulfill({ status: 200, contentType: "application/json", body: '{"page":2,"wor' }),
    ],
    ["never arrives", (r: Route) => r.abort("connectionreset")],
  ] as const)
    test(`asks again when an answer ${what}`, async ({ page }) => {
      let failed = 0;
      await connect(page, {
        pages: 3,
        before: (r) => (r.request().url().includes("workouts?page=2") && failed++ === 0 ? (void fail(r), true) : false),
      });
      await expect(row(page, "My chest thing")).toContainText("my guess");
      await expect.poll(() => page.evaluate(() => localStorage.getItem("good-arm.who"))).toBe("ana");
      await expect(page.getByRole("alert")).toHaveCount(0);
      expect(failed).toBe(2);
    });

  test("waits for Hevy's limit on requests, and says so", async ({ page }) => {
    let refused = 0;
    await connect(page, {
      pages: 3,
      before: (r) =>
        r.request().url().includes("workouts?page=2") && refused++ < 2
          ? (void r.fulfill({ status: 429, json: {} }), true)
          : false,
    });
    await expect(page.getByRole("status")).toContainText("The rest of your history follows by itself");
    await expect(page.getByRole("status")).toHaveCount(0, { timeout: 10_000 });
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(refused).toBe(3);
  });

  test("halves a weight that was logged for both arms, unless the lifter says it was for one", async ({ page }) => {
    const press = "Iso-Lateral Chest Press (Machine)";
    const both: Lift[] = [
      ["Bench Press (Barbell)", 85, 8],
      [press, 140, 3],
    ];
    await connect(page, { workouts: [workout(2, "Push", both), workout(5, "Push", both)] });
    const iso = row(page, press);
    await expect(iso).toContainText("3 × 3, 70\u00a0kg");
    await iso.getByRole("button").first().click();
    await expect(iso).toContainText("You logged 140\u00a0kg, which looks like both arms together");
    await iso.getByRole("button", { name: "It was for one arm" }).click();
    await expect(iso).toContainText("3 × 3, 140\u00a0kg");
    await iso.getByRole("button", { name: "It was for both" }).click();
    await expect(iso).toContainText("3 × 3, 70\u00a0kg");
  });

  test("says that the left wrist is only a start, until the lifter changes it", async ({ page }) => {
    await connect(page);
    await expect(page.locator(".what")).toContainText("It starts with a left wrist.");
    await page.getByLabel("Which arm").selectOption("right");
    await expect(page.locator(".what")).not.toContainText("It starts with");
  });

  test("reads ten years of training, shows the week at once, and keeps it for the next visit", async ({ page }) => {
    const { asked } = await connect(page, { pages: 156 });
    await expect(page.locator(".day")).toHaveCount(1, { timeout: 2000 });
    await expect(page.getByRole("button", { name: "Save in Hevy" })).toBeVisible();
    await expect.poll(() => asked.filter((a) => a === "GET workouts").length, { timeout: 15_000 }).toBe(156);
    await page.waitForTimeout(500);
    asked.length = 0;
    await page.reload();
    await expect(page.locator(".day")).toHaveCount(1, { timeout: 2000 });
    await expect.poll(() => asked).toContain("GET workouts/events");
    expect(asked).not.toContain("GET workouts");
  });

  test("forgets everything on Disconnect, the injury included", async ({ page }) => {
    await connect(page);
    await page.getByLabel("What is out").selectOption("elbow");
    await page.getByRole("button", { name: "Disconnect" }).click();
    await expect(page.getByText("Example", { exact: true })).toBeVisible();
    await expect.poll(() => sentence(page), "the page starts afresh").toContain("My left wrist is in a cast");
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
    const kept = await page.evaluate(
      () =>
        new Promise((done) => {
          const r = indexedDB.open("good-arm");
          r.onsuccess = () => {
            const count = r.result.transaction("kept").objectStore("kept").count();
            count.onsuccess = () => done(count.result);
          };
        }),
    );
    expect(kept).toBe(0);
  });
});
