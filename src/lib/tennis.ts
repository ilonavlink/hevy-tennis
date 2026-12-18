import {
  createCustomExercise,
  getAllExerciseTemplates,
  getWorkouts,
  HevyError,
  type ExerciseTemplate,
  type Workout,
} from "./hevy";
import { isOwnDescription, parseDetails, type TennisDetails } from "./tennis-format";

/**
 * The one custom exercise we create when the account has no tennis exercise.
 * The session type (match / practice / …) goes in the description, not in
 * separate exercises, because free accounts are limited to 7 custom ones.
 */
export const TENNIS_EXERCISE = {
  title: "Tennis",
  exercise_type: "duration" as const,
  equipment_category: "other",
  muscle_group: "cardio",
  other_muscles: ["shoulders", "quadriceps", "calves", "abdominals"],
};

const RACKET_WORDS = ["tennis", "padel", "squash", "badminton", "racket", "racquet", "pickleball"];
const TENNIS_RE = /tennis|теннис/i;

export function isRacketTemplate(t: Pick<ExerciseTemplate, "title">) {
  const title = t.title.toLowerCase();
  return RACKET_WORDS.some((w) => title.includes(w));
}

/** Prefer a built-in tennis exercise, then the user's own duration-based one. */
export function findTennisTemplate(templates: ExerciseTemplate[]) {
  const tennis = templates.filter((t) => TENNIS_RE.test(t.title) && !/table/i.test(t.title));
  const timed = (t: ExerciseTemplate) => t.type === "duration";
  return (
    tennis.find((t) => !t.is_custom && timed(t)) ??
    tennis.find((t) => t.is_custom && timed(t)) ??
    tennis[0] ??
    null
  );
}

export type TennisExerciseChoice = {
  templateId: string;
  title: string;
  /** How we got it: already on the account, created now, or a fallback. */
  source: "existing" | "created" | "fallback";
};

/**
 * Finds the exercise to log tennis with, creating "Tennis" if needed.
 * If the free 7-custom-exercise limit is reached, falls back to the built-in
 * "HIIT" (duration) exercise; the 🎾 description still marks it as tennis.
 */
export async function resolveTennisExercise(token: string): Promise<TennisExerciseChoice> {
  const templates = await getAllExerciseTemplates(token);
  const found = findTennisTemplate(templates);
  if (found) return { templateId: found.id, title: found.title, source: "existing" };

  try {
    await createCustomExercise(token, TENNIS_EXERCISE);
  } catch (e) {
    if (e instanceof HevyError && e.status === 403) {
      const hiit = templates.find((t) => !t.is_custom && t.title === "HIIT" && t.type === "duration");
      if (hiit) return { templateId: hiit.id, title: hiit.title, source: "fallback" };
    }
    throw e;
  }
  // The create response only has a numeric id; read the template back.
  const created = findTennisTemplate(await getAllExerciseTemplates(token));
  if (!created) throw new Error("Created the Tennis exercise but couldn't find it afterwards.");
  return { templateId: created.id, title: created.title, source: "created" };
}

// ---------- Reading tennis sessions from Hevy workouts ----------

export type TennisSession = TennisDetails & {
  workoutId: string;
  title: string;
  start: string;
  durationMin: number;
  /** "app" = logged with Court & Gym; "hevy" = logged by hand in Hevy. */
  source: "app" | "hevy";
};

/** A workout is tennis if it has a tennis exercise or our 🎾 description. */
export function tennisSessionFrom(w: Workout): TennisSession | null {
  const tennisExercises = w.exercises.filter((x) => TENNIS_RE.test(x.title));
  const own = isOwnDescription(w.description);
  if (!tennisExercises.length && !own) return null;

  const fromSets = tennisExercises
    .flatMap((x) => x.sets)
    .reduce((sum, s) => sum + (s.duration_seconds ?? 0), 0);
  const fromClock = (+new Date(w.end_time) - +new Date(w.start_time)) / 1000;
  const seconds = fromSets > 0 ? fromSets : fromClock;

  const text = [
    w.description ?? "",
    w.title,
    ...tennisExercises.map((x) => x.notes ?? ""),
  ]
    .filter(Boolean)
    .join("\n");
  const details = parseDetails(text);
  // Our own description is authoritative; keep the title out of the notes.
  if (own) details.notes = parseDetails(w.description ?? "").notes;
  else details.notes = details.notes.replace(w.title, "").trim();

  // Fall back to the set RPE Hevy stores (6–10) when the text has no effort.
  if (details.effort == null) {
    const rpe = tennisExercises.flatMap((x) => x.sets).find((s) => s.rpe != null)?.rpe;
    if (rpe != null) details.effort = rpe;
  }

  return {
    ...details,
    workoutId: w.id,
    title: w.title,
    start: w.start_time,
    durationMin: Math.round(seconds / 60),
    source: own ? "app" : "hevy",
  };
}

/** Recent workouts (Hevy pages are 10 long) and the tennis among them. */
export async function getRecentWorkouts(token: string, pages = 3) {
  const workouts: Workout[] = [];
  for (let page = 1; page <= pages; page++) {
    const res = await getWorkouts(token, page, 10);
    workouts.push(...res.workouts);
    if (page >= res.page_count) break;
  }
  const tennis = workouts.map(tennisSessionFrom).filter((s): s is TennisSession => s !== null);
  return { workouts, tennis };
}
