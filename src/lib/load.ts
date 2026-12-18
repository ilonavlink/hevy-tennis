// Training load: tennis and gym on one scale.
//
// We use session RPE load (Foster): minutes × effort (1–10), in arbitrary
// units (AU). It is simple, well studied in racket sports, and works for
// both a 90-minute match and a 60-minute gym session. Where the effort was
// never logged we estimate it and say so in the UI.
//
// No imports except types, so this file is unit-testable with plain Node.

import type { SessionType } from "./tennis-format.ts";

export type Region = "legs" | "shoulders" | "push" | "pull" | "core";
export const REGIONS: Region[] = ["legs", "shoulders", "push", "pull", "core"];

const MUSCLE_REGION: Record<string, Region | undefined> = {
  quadriceps: "legs",
  hamstrings: "legs",
  glutes: "legs",
  calves: "legs",
  adductors: "legs",
  abductors: "legs",
  shoulders: "shoulders",
  chest: "push",
  triceps: "push",
  lats: "pull",
  upper_back: "pull",
  traps: "pull",
  biceps: "pull",
  forearms: "pull",
  lower_back: "core",
  abdominals: "core",
};

export function regionOf(muscle: string | undefined): Region | null {
  return (muscle && MUSCLE_REGION[muscle]) || null;
}

export type ActivityKind = "tennis" | "gym" | "other";

export type Activity = {
  id: string;
  title: string;
  start: string; // ISO
  /** Local calendar day, YYYY-MM-DD, in the user's time zone. */
  day: string;
  kind: ActivityKind;
  tennisType: SessionType | null;
  minutes: number;
  effort: number;
  effortEstimated: boolean;
  load: number;
  /** Working sets per body region (gym only). */
  regionSets: Partial<Record<Region, number>>;
};

/** Typical effort when none was logged. Matches are hardest, serve practice easiest. */
export function estimatedTennisEffort(type: SessionType | null): number {
  switch (type) {
    case "match":
      return 7;
    case "practice":
      return 6;
    case "lesson":
      return 5;
    case "serves":
      return 4;
    default:
      return 6;
  }
}

export const ESTIMATED_GYM_EFFORT = 6;
export const ESTIMATED_OTHER_EFFORT = 6;

// ---------- Calendar helpers (time-zone aware, no libraries) ----------

/** YYYY-MM-DD of an instant in a time zone. */
export function dayKey(date: Date | string, timeZone: string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
  return parts; // en-CA formats as YYYY-MM-DD
}

/** Add days to a YYYY-MM-DD key (calendar arithmetic, DST-safe). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayOf(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export const WEEKDAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

// ---------- Summaries ----------

export type LoadSummary = {
  today: string;
  /** Load in the last 7 days, today included. */
  acute: number;
  /** Average weekly load over the last 28 days. */
  chronic: number;
  /** acute / chronic; null without enough history. */
  ratio: number | null;
  zone: "low" | "steady" | "rising" | "spike" | "unknown";
  tennisMinutes7: number;
  tennisSessions7: number;
  gymSessions7: number;
  regionSets7: Record<Region, number>;
  regionSets14: Record<Region, number>;
  daysSinceGym: number | null;
  daysSinceLegs: number | null;
  anyEstimated7: boolean;
  /** Last 7 days, oldest first. */
  days: { day: string; tennis: number; gym: number; other: number }[];
};

function emptyRegions(): Record<Region, number> {
  return { legs: 0, shoulders: 0, push: 0, pull: 0, core: 0 };
}

export function summarize(activities: Activity[], today: string): LoadSummary {
  const inLast = (a: Activity, n: number) => {
    const age = daysBetween(a.day, today);
    return age >= 0 && age < n;
  };
  const last7 = activities.filter((a) => inLast(a, 7));
  const last14 = activities.filter((a) => inLast(a, 14));
  const last28 = activities.filter((a) => inLast(a, 28));
  const acute = last7.reduce((s, a) => s + a.load, 0);
  const chronic = last28.reduce((s, a) => s + a.load, 0) / 4;

  // Need roughly three weeks of history before the ratio means anything.
  const oldest = activities.reduce<string | null>((o, a) => (!o || a.day < o ? a.day : o), null);
  const enoughHistory = oldest != null && daysBetween(oldest, today) >= 21;
  const ratio = enoughHistory && chronic > 0 ? acute / chronic : null;
  const zone: LoadSummary["zone"] =
    ratio == null ? "unknown" : ratio < 0.8 ? "low" : ratio <= 1.3 ? "steady" : ratio <= 1.5 ? "rising" : "spike";

  const regionSets = (list: Activity[]) => {
    const r = emptyRegions();
    for (const a of list) for (const k of REGIONS) r[k] += a.regionSets[k] ?? 0;
    return r;
  };

  const since = (pred: (a: Activity) => boolean) => {
    const last = activities.filter((a) => pred(a) && a.day <= today).map((a) => a.day).sort().at(-1);
    return last ? daysBetween(last, today) : null;
  };

  const days = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    const on = activities.filter((a) => a.day === day);
    const sum = (k: ActivityKind) => on.filter((a) => a.kind === k).reduce((s, a) => s + a.load, 0);
    return { day, tennis: sum("tennis"), gym: sum("gym"), other: sum("other") };
  });

  return {
    today,
    acute: Math.round(acute),
    chronic: Math.round(chronic),
    ratio: ratio == null ? null : Math.round(ratio * 100) / 100,
    zone,
    tennisMinutes7: last7.filter((a) => a.kind === "tennis").reduce((s, a) => s + a.minutes, 0),
    tennisSessions7: last7.filter((a) => a.kind === "tennis").length,
    gymSessions7: last7.filter((a) => a.kind === "gym").length,
    regionSets7: regionSets(last7),
    regionSets14: regionSets(last14),
    daysSinceGym: since((a) => a.kind === "gym"),
    daysSinceLegs: since((a) => (a.regionSets.legs ?? 0) > 0),
    anyEstimated7: last7.some((a) => a.effortEstimated),
    days,
  };
}

/**
 * Weekdays the person usually plays: played on that weekday in at least
 * 40% of the weeks of the last 8 weeks (and at least 3 times).
 */
export function usualTennisWeekdays(activities: Activity[], today: string): number[] {
  const counts = new Array(7).fill(0);
  const seen = new Set<string>();
  for (const a of activities) {
    const age = daysBetween(a.day, today);
    if (a.kind !== "tennis" || age < 0 || age >= 56 || seen.has(a.day)) continue;
    seen.add(a.day);
    counts[weekdayOf(a.day)]++;
  }
  return counts.flatMap((c, wd) => (c >= 3 && c / 8 >= 0.4 ? [wd] : []));
}
