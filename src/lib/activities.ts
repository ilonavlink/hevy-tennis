import { cookies } from "next/headers";
import { getAllExerciseTemplates, getWorkouts, type ExerciseTemplate, type Workout } from "./hevy";
import {
  dayKey,
  ESTIMATED_GYM_EFFORT,
  ESTIMATED_OTHER_EFFORT,
  estimatedTennisEffort,
  regionOf,
  type Activity,
  type Region,
} from "./load";
import { tennisSessionFrom } from "./tennis";
import type { SessionType } from "./tennis-format";

/** The browser's time zone (set by <TimeZoneCookie />), or UTC. */
export async function userTimeZone(): Promise<string> {
  const tz = (await cookies()).get("tz")?.value;
  if (tz) {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return tz;
    } catch {
      /* invalid zone: fall through */
    }
  }
  return "UTC";
}

/** Workouts newer than `days` days (Hevy returns newest first, 10 per page). */
export async function getWorkoutsSince(token: string, days: number, maxPages = 12): Promise<Workout[]> {
  const cutoff = Date.now() - days * 86_400_000;
  const out: Workout[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const res = await getWorkouts(token, page, 10);
    out.push(...res.workouts);
    const oldest = res.workouts.at(-1);
    if (page >= res.page_count || !oldest || +new Date(oldest.start_time) < cutoff) break;
  }
  return out.filter((w) => +new Date(w.start_time) >= cutoff);
}

const minutesOf = (w: Workout) => Math.max(1, Math.round((+new Date(w.end_time) - +new Date(w.start_time)) / 60000));

export function toActivity(
  w: Workout,
  templates: Map<string, ExerciseTemplate>,
  tz: string,
  typeOverride?: SessionType,
): Activity {
  const base = { id: w.id, title: w.title, start: w.start_time, day: dayKey(w.start_time, tz) };

  const tennis = tennisSessionFrom(w, typeOverride);
  if (tennis) {
    const effort = tennis.effort ?? estimatedTennisEffort(tennis.type);
    return {
      ...base,
      kind: "tennis",
      tennisType: tennis.type,
      minutes: tennis.durationMin,
      effort,
      effortEstimated: tennis.effort == null,
      load: tennis.durationMin * effort,
      regionSets: {},
    };
  }

  // Count working sets per body region, by each exercise's primary muscle.
  const regionSets: Partial<Record<Region, number>> = {};
  const rpes: number[] = [];
  for (const x of w.exercises) {
    const region = regionOf(templates.get(x.exercise_template_id)?.primary_muscle_group);
    const working = x.sets.filter((s) => s.type !== "warmup");
    for (const s of working) if (s.rpe != null) rpes.push(s.rpe);
    if (region) regionSets[region] = (regionSets[region] ?? 0) + working.length;
  }
  const isGym = Object.keys(regionSets).length > 0;
  const minutes = minutesOf(w);
  const loggedEffort = rpes.length ? rpes.reduce((a, b) => a + b, 0) / rpes.length : null;
  const effort = Math.round((loggedEffort ?? (isGym ? ESTIMATED_GYM_EFFORT : ESTIMATED_OTHER_EFFORT)) * 10) / 10;
  return {
    ...base,
    kind: isGym ? "gym" : "other",
    tennisType: null,
    minutes,
    effort,
    effortEstimated: loggedEffort == null,
    load: Math.round(minutes * effort),
    regionSets,
  };
}

/** Everything the dashboard needs from Hevy, in one go. */
export async function loadActivities(
  token: string,
  tz: string,
  types: Map<string, SessionType> = new Map(),
  days = 56,
) {
  const [workouts, templates] = await Promise.all([
    getWorkoutsSince(token, days),
    getAllExerciseTemplates(token),
  ]);
  const byId = new Map(templates.map((t) => [t.id, t]));
  return { workouts, activities: workouts.map((w) => toActivity(w, byId, tz, types.get(w.id))) };
}
