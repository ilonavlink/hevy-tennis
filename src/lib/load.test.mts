import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  dayKey,
  daysBetween,
  summarize,
  usualTennisWeekdays,
  weekdayOf,
  type Activity,
} from "./load.ts";
import { planWeek, tips } from "./advice.ts";

function act(day: string, kind: Activity["kind"], load: number, extra: Partial<Activity> = {}): Activity {
  return {
    id: `${day}-${kind}-${load}`,
    title: kind,
    start: `${day}T18:00:00Z`,
    day,
    kind,
    tennisType: null,
    minutes: load / 6,
    effort: 6,
    effortEstimated: false,
    load,
    regionSets: {},
    ...extra,
  };
}

test("calendar helpers", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-29", -1), "2026-03-28");
  assert.equal(daysBetween("2026-12-01", "2026-12-19"), 18);
  assert.equal(weekdayOf("2026-12-21"), 0); // Monday
  assert.equal(weekdayOf("2026-12-20"), 6); // Sunday
  // 23:30 UTC on the 18th is already the 19th in Madrid.
  assert.equal(dayKey("2026-12-18T23:30:00Z", "Europe/Madrid"), "2026-12-19");
  assert.equal(dayKey("2026-12-18T23:30:00Z", "UTC"), "2026-12-18");
});

test("acute, chronic and ratio", () => {
  const today = "2026-12-28";
  const list: Activity[] = [];
  // Four weeks of 3 × 500 AU, then a heavy last week.
  for (let w = 1; w < 4; w++) for (const d of [0, 2, 4]) list.push(act(addDays(today, -7 * w - d), "tennis", 500));
  for (const d of [0, 1, 2, 4]) list.push(act(addDays(today, -d), "tennis", 600));
  const s = summarize(list, today);
  assert.equal(s.acute, 2400);
  assert.equal(s.chronic, Math.round((4500 + 2400) / 4));
  assert.equal(s.zone, "rising"); // 2400 / 1725 ≈ 1.39
  assert.equal(s.tennisSessions7, 4);
});

test("no ratio without three weeks of history", () => {
  const s = summarize([act("2026-12-27", "tennis", 500)], "2026-12-28");
  assert.equal(s.ratio, null);
  assert.equal(s.zone, "unknown");
});

test("days since gym and legs", () => {
  const today = "2026-12-19";
  const s = summarize(
    [act("2026-12-02", "gym", 400, { regionSets: { pull: 12 } }), act("2026-11-29", "gym", 300, { regionSets: { legs: 9 } })],
    today,
  );
  assert.equal(s.daysSinceGym, 17);
  assert.equal(s.daysSinceLegs, 20);
});

test("usual tennis weekdays from history", () => {
  const today = "2026-12-19"; // Saturday
  const list: Activity[] = [];
  for (let w = 0; w < 8; w++) {
    list.push(act(addDays("2026-12-14", -7 * w), "tennis", 400)); // Mondays
    list.push(act(addDays("2026-12-18", -7 * w), "tennis", 400)); // Fridays
    if (w < 2) list.push(act(addDays("2026-12-16", -7 * w), "tennis", 400)); // 2 Wednesdays only
  }
  assert.deepEqual(usualTennisWeekdays(list, today), [0, 4]);
});

test("week plan keeps legs away from matches", () => {
  // Mon 21 Dec … Sun 27 Dec, usual tennis Mon + Fri, match on Sat 26.
  const plan = planWeek({ today: "2026-12-21", matches: ["2026-12-26"], tennisWeekdays: [0, 4] });
  const by = Object.fromEntries(plan.map((p) => [p.weekday, p.kind]));
  assert.equal(by.Mon, "tennis");
  assert.equal(by.Tue, "gym-full");
  assert.equal(by.Wed, "gym-full");
  assert.equal(by.Thu, "gym-upper"); // tennis on Friday
  assert.equal(by.Fri, "tennis");
  assert.equal(by.Sat, "match");
  assert.equal(by.Sun, "recovery");
  const rec = plan.filter((p) => p.recommended).map((p) => p.weekday);
  assert.equal(rec.length, 2);
  assert.ok(rec.includes("Tue"));
});

test("tips flag a long gym break and missing shoulder work", () => {
  const today = "2026-12-19";
  const list = [
    act("2026-12-02", "gym", 400, { regionSets: { pull: 12 } }),
    act("2026-12-18", "tennis", 480),
    act("2026-12-15", "tennis", 240),
    act("2026-12-14", "tennis", 540),
  ];
  const s = summarize(list, today);
  const plan = planWeek({ today, matches: [], tennisWeekdays: [0, 1, 4] });
  const titles = tips(s, plan, []).map((t) => t.title);
  assert.ok(titles.includes("No gym for 17 days"));
  assert.ok(titles.includes("Add shoulder prehab"));
  assert.ok(titles.some((t) => t.startsWith("Best gym day")));
});

test("a day that is already done isn't planned again", () => {
  // Wed 23 Dec, match played; usual tennis Mon, Tue, Fri.
  const base = { today: "2026-12-23", matches: ["2026-12-23"], tennisWeekdays: [0, 1, 4] };
  const plan = planWeek({ ...base, doneToday: { tennis: true, match: true, gym: false } });
  assert.equal(plan[0].kind, "done");
  assert.equal(plan[0].label, "Match");
  assert.equal(plan[0].recommended, false);
  assert.equal(plan.filter((p) => p.recommended)[0].weekday, "Sat");
  const titles = tips(summarize([], base.today), plan, base.matches).map((t) => t.title);
  assert.ok(!titles.includes("Match today"));
});

test("gym done today: the next gym day is at least 2 days away", () => {
  const plan = planWeek({ today: "2026-12-23", matches: [], tennisWeekdays: [], doneToday: { tennis: false, match: false, gym: true } });
  assert.equal(plan[0].label, "Gym");
  assert.deepEqual(plan.filter((p) => p.recommended).map((p) => p.weekday), ["Fri", "Sun"]);
});
