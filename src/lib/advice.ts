// Turns the load summary and the tennis calendar into a 7-day plan and a few
// plain-language tips. Rules are deliberately simple and explainable:
// every tip carries a "why" the UI shows.
//
// Sources for the rules (general S&C guidance for racket sports):
// - heavy lower-body strength work is best kept ≥ 48 h before a match;
// - the day after a match is for recovery or upper body;
// - a week far above the usual load is worth smoothing out. The ratio only
//   compares weeks: it doesn't predict injuries (Impellizzeri et al., 2020,
//   https://pmc.ncbi.nlm.nih.gov/articles/PMC7534938/), so tips never say so;
// - two short strength sessions a week (legs, rotational core, shoulder
//   prehab) are the usual target for recreational players.

import {
  addDays,
  daysBetween,
  weekdayOf,
  WEEKDAY_NAMES,
  type LoadSummary,
} from "./load.ts";

export type DayPlan = {
  day: string;
  weekday: string;
  kind: "done" | "match" | "tennis" | "gym-full" | "gym-upper" | "recovery" | "rest";
  label: string;
  /** Recommended gym day (the best 1–2 of the week). */
  recommended: boolean;
  reason: string;
};

export type Tip = {
  level: "good" | "info" | "warn";
  title: string;
  why: string;
};

export type PlanInput = {
  today: string;
  /** Upcoming match days (YYYY-MM-DD). */
  matches: string[];
  /** Weekdays (0 = Mon) the person usually plays. */
  tennisWeekdays: number[];
  /** What has already been done today, so we don't plan over it. */
  doneToday?: { tennis: boolean; match: boolean; gym: boolean };
  gymSessionsPerWeek?: number;
};

export function planWeek(input: PlanInput): DayPlan[] {
  const { today, matches, tennisWeekdays, doneToday: done } = input;
  const matchSet = new Set(matches);
  const isMatch = (d: string) => matchSet.has(d);
  const isTennis = (d: string) => isMatch(d) || tennisWeekdays.includes(weekdayOf(d));

  const plan: DayPlan[] = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i);
    const weekday = WEEKDAY_NAMES[weekdayOf(day)];
    const base = { day, weekday, recommended: false };
    if (i === 0 && done && (done.tennis || done.gym)) {
      const tennis = done.match ? "Match" : "Tennis";
      const label = [done.tennis && tennis, done.gym && "Gym"].filter(Boolean).join(" + ");
      return { ...base, kind: "done", label, reason: "Already done today." };
    }
    if (isMatch(day)) return { ...base, kind: "match", label: "Match", reason: "Match day: warm up well, no gym." };
    if (isTennis(day))
      return { ...base, kind: "tennis", label: "Usual tennis", reason: "You usually play on this day." };
    if (isMatch(addDays(day, -1)))
      return {
        ...base,
        kind: "recovery",
        label: "Recovery",
        reason: "Day after a match: easy mobility or upper body only.",
      };
    if (isMatch(addDays(day, 1)) || isMatch(addDays(day, 2)))
      return {
        ...base,
        kind: "gym-upper",
        label: "Gym: upper body + core",
        reason: "Match within 48 h: keep the legs fresh.",
      };
    if (isTennis(addDays(day, 1)))
      return {
        ...base,
        kind: "gym-upper",
        label: "Gym: moderate, light legs",
        reason: "Tennis tomorrow: no heavy squats or lunges today.",
      };
    return { ...base, kind: "gym-full", label: "Gym: full (legs OK)", reason: "No tennis tomorrow and no match within 48 h." };
  });

  // Recommend the best gym days: full days first, spread at least 2 days apart.
  const wanted = Math.max(1, Math.min(input.gymSessionsPerWeek ?? 2, 3));
  const candidates = [
    ...plan.filter((p) => p.kind === "gym-full"),
    ...plan.filter((p) => p.kind === "gym-upper"),
  ];
  const picked: DayPlan[] = [];
  for (const c of candidates) {
    if (picked.length >= wanted) break;
    const gymDays = [...picked.map((p) => p.day), ...(done?.gym ? [today] : [])];
    if (gymDays.every((d) => Math.abs(daysBetween(d, c.day)) >= 2)) picked.push(c);
  }
  for (const p of picked) p.recommended = true;
  return plan;
}

export function tips(s: LoadSummary, plan: DayPlan[], matches: string[]): Tip[] {
  const out: Tip[] = [];
  const ratio = s.ratio != null ? s.ratio.toFixed(2) : null;

  if (s.zone === "spike")
    out.push({
      level: "warn",
      title: "Load spike: make the next gym session light",
      why: `This week's load (${s.acute} AU) is ${ratio}× your 4-week average (${s.chronic} AU). That is a big jump from what you are used to; keep tennis as planned and drop gym volume by about a third. The ratio compares weeks, it does not predict injuries.`,
    });
  else if (s.zone === "rising")
    out.push({
      level: "info",
      title: "Load is climbing",
      why: `This week is ${ratio}× your 4-week average. Fine for a week or two; avoid adding extra sessions on top.`,
    });
  else if (s.zone === "low")
    out.push({
      level: "info",
      title: "Lighter week than usual",
      why: `This week is ${ratio}× your 4-week average. A good week for a solid gym session.`,
    });
  else if (s.zone === "steady")
    out.push({
      level: "good",
      title: "Load is steady",
      why: `This week is ${ratio}× your 4-week average, so close to what you are used to. How you feel still matters more than the number.`,
    });

  if (s.daysSinceGym == null || s.daysSinceGym >= 10)
    out.push({
      level: "warn",
      title: s.daysSinceGym == null ? "No gym sessions found" : `No gym for ${s.daysSinceGym} days`,
      why: "Even one 40-minute strength session a week (legs, back, shoulders) is a useful addition: resistance training has been shown to raise serve speed a little.",
    });
  else if (s.daysSinceLegs == null || s.daysSinceLegs >= 14)
    out.push({
      level: "info",
      title: "No leg work in 2+ weeks",
      why: "Tennis is played on the legs: single-leg strength and calves help with lunges, split steps and change of direction.",
    });

  if (s.tennisSessions7 >= 3 && s.regionSets14.shoulders < 6)
    out.push({
      level: "info",
      title: "Add shoulder prehab",
      why: `${s.tennisSessions7} tennis sessions this week and only ${s.regionSets14.shoulders} shoulder sets in 2 weeks. Players with a history of shoulder pain tend to have weaker external rotation, so a few sets twice a week are worth the time.`,
    });

  // A match that has been played today is no longer the next one.
  const playedToday = plan[0]?.kind === "done" && plan[0].label.startsWith("Match");
  const next = matches.filter((m) => (playedToday ? m > s.today : m >= s.today)).sort()[0];
  if (next) {
    const inDays = daysBetween(s.today, next);
    const when = inDays === 0 ? "today" : inDays === 1 ? "tomorrow" : `in ${inDays} days`;
    const before = plan.find((p) => p.day === addDays(next, -1));
    out.push({
      level: "info",
      title: `Match ${when}`,
      why:
        inDays <= 1
          ? "No heavy legs now. Sleep, fuel and a proper warm-up matter more than any session."
          : `Keep heavy leg work at least 48 h before it${before ? `; ${before.weekday} is for upper body or rest` : ""}.`,
    });
  }

  const best = plan.filter((p) => p.recommended);
  if (best.length)
    out.push({
      level: "good",
      title: `Best gym day${best.length > 1 ? "s" : ""}: ${best.map((p) => p.weekday).join(" and ")}`,
      why: best.map((p) => `${p.weekday}: ${p.reason}`).join(" "),
    });

  if (s.anyEstimated7)
    out.push({
      level: "info",
      title: "Some effort values are estimated",
      why: "Sessions without a logged effort count as 6/10 (matches 7, lessons 5, serves 4). Logging effort makes these numbers more accurate.",
    });

  return out;
}
