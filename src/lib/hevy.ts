// Thin client for the Hevy public API (https://developers.hevy.com/docs).
import { env } from "./env";
import type { RoutineExercise } from "./program";

export const HEVY_AUTHORIZE_URL = "https://hevy.com/oauth/authorize";
const HEVY_TOKEN_URL = "https://hevy.com/api/token";
const HEVY_API = "https://api.hevyapp.com";

// ---------- OAuth ----------

export type TokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token: string;
  user_id?: string;
  username?: string;
  profile_pic?: string | null;
};

async function postToken(params: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(HEVY_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      ...params,
      client_id: env.clientId,
      client_secret: env.clientSecret,
    }),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new HevyError(`Token request failed (${res.status})`, res.status, await res.text());
  }
  return res.json();
}

export function exchangeCode(code: string) {
  return postToken({ grant_type: "authorization_code", code });
}

/** Each refresh token works once: always persist the new one right away. */
export function refreshTokens(refreshToken: string) {
  return postToken({ grant_type: "refresh_token", refresh_token: refreshToken });
}

// ---------- API ----------

export class HevyError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: string,
  ) {
    super(message);
  }
}

export async function hevyFetch<T>(
  accessToken: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${HEVY_API}${path}`, {
    ...init,
    headers: {
      ...init.headers,
      Authorization: `Bearer ${accessToken}`,
      ...(typeof init.body === "string" ? { "Content-Type": "application/json" } : {}),
    },
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) {
    throw new HevyError(`Hevy API ${init.method ?? "GET"} ${path} → ${res.status}`, res.status, text);
  }
  return (text ? JSON.parse(text) : undefined) as T;
}

// ---------- Types (subset of the OpenAPI schema) ----------

export type ExerciseType =
  | "weight_reps"
  | "reps_only"
  | "bodyweight_reps"
  | "bodyweight_assisted_reps"
  | "duration"
  | "weight_duration"
  | "distance_duration"
  | "short_distance_weight";

export type ExerciseTemplate = {
  id: string;
  title: string;
  type: ExerciseType | string;
  primary_muscle_group: string;
  secondary_muscle_groups: string[];
  equipment?: string;
  is_custom: boolean;
};

export type WorkoutSet = {
  index: number;
  type: string;
  weight_kg: number | null;
  reps: number | null;
  distance_meters: number | null;
  duration_seconds: number | null;
  rpe: number | null;
};

export type Workout = {
  id: string;
  title: string;
  description: string | null;
  start_time: string;
  end_time: string;
  media?: { type: "image" | "video"; url: string }[];
  exercises: {
    index: number;
    title: string;
    notes?: string | null;
    exercise_template_id: string;
    sets: WorkoutSet[];
  }[];
};

// ---------- Endpoints used so far ----------

/** A new account may have nothing to list: treat "not found" as an empty page. */
async function orEmpty<T>(request: Promise<T>, empty: T): Promise<T> {
  try {
    return await request;
  } catch (e) {
    if (e instanceof HevyError && e.status === 404) return empty;
    throw e;
  }
}

type WorkoutPage = { page: number; page_count: number; workouts: Workout[] };

export function getWorkouts(token: string, page = 1, pageSize = 10): Promise<WorkoutPage> {
  return orEmpty(hevyFetch<WorkoutPage>(token, `/v1/workouts?page=${page}&pageSize=${pageSize}`), {
    page,
    page_count: 0,
    workouts: [],
  });
}

/** The latest workouts, up to 10 pages of 10. */
export async function getLatestWorkouts(token: string, pages = 10): Promise<Workout[]> {
  const first = await getWorkouts(token, 1);
  const count = Math.min(pages, first.page_count);
  const rest = await Promise.all(Array.from({ length: Math.max(0, count - 1) }, (_, i) => getWorkouts(token, i + 2)));
  return [first, ...rest].flatMap((r) => r.workouts);
}

/** All exercise templates on the account (built-in + custom), 100 per page. */
export async function getAllExerciseTemplates(token: string): Promise<ExerciseTemplate[]> {
  const all: ExerciseTemplate[] = [];
  for (let page = 1; ; page++) {
    const res = await hevyFetch<{ page_count: number; exercise_templates: ExerciseTemplate[] }>(
      token,
      `/v1/exercise_templates?page=${page}&pageSize=100`,
    );
    all.push(...res.exercise_templates);
    if (page >= res.page_count) break;
  }
  return all;
}

export function createCustomExercise(
  token: string,
  exercise: {
    title: string;
    exercise_type: ExerciseType;
    equipment_category: string;
    muscle_group: string;
    other_muscles?: string[];
  },
) {
  return hevyFetch<{ id: number | string }>(token, "/v1/exercise_templates", {
    method: "POST",
    body: JSON.stringify({ exercise }),
  });
}

export type NewWorkout = {
  title: string;
  description?: string | null;
  start_time: string;
  end_time: string;
  is_private?: boolean;
  exercises: {
    exercise_template_id: string;
    pinned_notes?: { content: string }[];
    sets: {
      type: "normal" | "warmup" | "failure" | "dropset";
      duration_seconds?: number | null;
      rpe?: number | null;
    }[];
  }[];
};

export async function createWorkout(token: string, workout: NewWorkout): Promise<Workout> {
  const res = await hevyFetch<{ workout: Workout[] }>(token, "/v1/workouts", {
    method: "POST",
    body: JSON.stringify({ workout }),
  });
  return res.workout[0];
}

/** Adds one image after the workout's existing media (3 per workout at most). */
export function uploadWorkoutImage(token: string, workoutId: string, image: Blob) {
  return hevyFetch<unknown>(token, `/v1/workouts/${encodeURIComponent(workoutId)}/images`, {
    method: "POST",
    headers: { "Content-Type": image.type },
    body: image,
  });
}

/** Hevy only accepts these set RPE values. */
const HEVY_RPE = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10];

/** Map a 1–10 session effort to Hevy's set RPE, or null below 6. */
export function toHevyRpe(effort: number | null): number | null {
  if (effort == null || effort < 6) return null;
  return HEVY_RPE.reduce((best, v) => (Math.abs(v - effort) < Math.abs(best - effort) ? v : best));
}

export function getWorkout(token: string, workoutId: string) {
  return hevyFetch<Workout>(token, `/v1/workouts/${encodeURIComponent(workoutId)}`);
}

/**
 * Whether the account has Hevy Pro, or null when Hevy won't say. Profile data
 * needs a permission we may not have, and nothing should break without it.
 */
export async function getIsPro(token: string): Promise<boolean | null> {
  try {
    const res = await hevyFetch<{ data: { is_pro?: boolean } }>(token, "/v1/user/info");
    return res.data.is_pro ?? null;
  } catch (e) {
    if (e instanceof HevyError) return null;
    throw e;
  }
}

// ---------- Routines ----------

export type Routine = {
  id: string;
  title: string;
  folder_id: number | null;
  exercises: RoutineExercise[];
};

export type RoutineBody = {
  title: string;
  folder_id: number | null;
  /** Required: an update without notes erases them, and reading a routine doesn't return them. */
  notes: string;
  exercises: RoutineExercise[];
};

/** Keeps only the fields Hevy accepts back (reads also carry ids and indexes). */
function toRoutineExercise(x: RoutineExercise): RoutineExercise {
  return {
    exercise_template_id: x.exercise_template_id,
    superset_id: x.superset_id ?? null,
    rest_seconds: x.rest_seconds ?? null,
    pinned_notes: (x.pinned_notes ?? []).map((n) => ({ content: n.content })),
    sets: x.sets.map((s) => ({
      type: s.type,
      weight_kg: s.weight_kg ?? null,
      reps: s.reps ?? null,
      distance_meters: s.distance_meters ?? null,
      duration_seconds: s.duration_seconds ?? null,
      custom_metric: s.custom_metric ?? null,
      ...(s.rep_range ? { rep_range: s.rep_range } : {}),
    })),
  };
}

const cleanBody = (r: RoutineBody) => JSON.stringify({ routine: { ...r, exercises: r.exercises.map(toRoutineExercise) } });

/** The docs promise an object here, but creating a workout returns a list, so accept both. */
const one = <T>(v: T | T[]): T => (Array.isArray(v) ? v[0] : v);

export async function getRoutine(token: string, id: string): Promise<Routine> {
  const res = await hevyFetch<{ routine: Routine | Routine[] }>(token, `/v1/routines/${encodeURIComponent(id)}`);
  const r = one(res.routine);
  return { ...r, exercises: r.exercises.map(toRoutineExercise) };
}

export async function getAllRoutines(token: string): Promise<Pick<Routine, "id" | "title">[]> {
  const all: Routine[] = [];
  for (let page = 1; ; page++) {
    const res = await orEmpty(
      hevyFetch<{ page_count: number; routines: Routine[] }>(token, `/v1/routines?page=${page}&pageSize=10`),
      { page_count: 0, routines: [] },
    );
    all.push(...res.routines);
    if (page >= res.page_count) return all;
  }
}

export async function createRoutine(token: string, routine: RoutineBody): Promise<Routine> {
  const res = await hevyFetch<{ routine: Routine | Routine[] }>(token, "/v1/routines", {
    method: "POST",
    body: cleanBody(routine),
  });
  return one(res.routine);
}

export function updateRoutine(token: string, id: string, routine: RoutineBody) {
  return hevyFetch<unknown>(token, `/v1/routines/${encodeURIComponent(id)}`, { method: "PUT", body: cleanBody(routine) });
}

export async function getRoutineFolders(token: string): Promise<{ id: number; title: string }[]> {
  const all: { id: number; title: string }[] = [];
  for (let page = 1; ; page++) {
    const res = await orEmpty(
      hevyFetch<{ page_count: number; routine_folders: { id: number; title: string }[] }>(
        token,
        `/v1/routine_folders?page=${page}&pageSize=10`,
      ),
      { page_count: 0, routine_folders: [] },
    );
    all.push(...res.routine_folders);
    if (page >= res.page_count) return all;
  }
}

export async function createRoutineFolder(token: string, title: string): Promise<{ id: number }> {
  const res = await hevyFetch<{ id: number } | { routine_folder: { id: number } }>(token, "/v1/routine_folders", {
    method: "POST",
    body: JSON.stringify({ routine_folder: { title } }),
  });
  return "routine_folder" in res ? res.routine_folder : res;
}
