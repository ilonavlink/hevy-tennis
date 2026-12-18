import type { ExerciseTemplate } from "./hevy";

/**
 * The one custom exercise we create. The session type (match / practice /
 * serves) goes in the workout title, not in separate exercises, because free
 * accounts are limited to 7 custom exercises.
 */
export const TENNIS_EXERCISE = {
  title: "Tennis",
  exercise_type: "duration" as const,
  equipment_category: "other",
  muscle_group: "cardio",
  other_muscles: ["shoulders", "quadriceps", "calves", "abdominals"],
};

const RACKET_WORDS = ["tennis", "padel", "squash", "badminton", "racket", "racquet", "pickleball"];

export function isRacketTemplate(t: Pick<ExerciseTemplate, "title">) {
  const title = t.title.toLowerCase();
  return RACKET_WORDS.some((w) => title.includes(w));
}

/** Prefer a built-in Hevy tennis exercise; fall back to our custom one. */
export function findTennisTemplate(templates: ExerciseTemplate[]) {
  const tennis = templates.filter((t) => t.title.toLowerCase().includes("tennis"));
  return tennis.find((t) => !t.is_custom) ?? tennis.find((t) => t.is_custom) ?? null;
}
