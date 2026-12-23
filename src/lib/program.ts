// The "Tennis S&C" routines: what is in them, how each slot finds an exercise
// in Hevy's catalogue, and how the full routine gets lighter before a match.
// Pure functions only (no network), so everything here is unit-tested.

import { daysBetween } from "./load.ts";

export const FOLDER_TITLE = "Tennis S&C";

export type RoutineKind = "full" | "short";
export type Mode = "normal" | "light";

/** Jumps and squats go away before a match, hinges lose a set, the rest stays. */
export type Role = "jump" | "squat" | "hinge" | "other";

export type CatalogueItem = { id: string; title: string; type: string; is_custom: boolean };

type Slot = {
  name: string;
  why: string;
  role: Role;
  /** Tried in order; the first pattern that matches a built-in exercise wins. */
  match: RegExp[];
  sets: number;
  /** Seconds are used instead when the exercise is timed. */
  reps: number;
  seconds?: number;
  per?: "leg" | "arm" | "side";
  rest: number;
  note?: string;
  /** For substitutes done with both arms: no "per arm", and other wording. */
  twoArmed?: { match: RegExp; why: string; note: string };
};

export type RoutineDef = { kind: RoutineKind; title: string; about: string; slots: Slot[] };

const ROW: RegExp[] = [/^dumbbell row$/i, /row.*\(dumbbell\)/i, /seated.*row/i];
const FACE_PULL: RegExp[] = [/^face pull/i, /rear delt/i];
const ROTATION: RegExp[] = [/external rotation/i, /rotator cuff/i, /band pull.?apart/i, /rear delt.*(cable|dumbbell)/i];
// Pull-aparts train the back of the shoulder with both arms at once.
const PULL_APART = {
  match: /pull.?apart|rear delt/i,
  why: "Back of the shoulder, next to the rotator cuff",
  note: "Light band, arms straight, slow on the way back.",
};
const SIDE_PLANK: RegExp[] = [/^side plank$/i, /side plank/i, /^plank$/i];

export const ROUTINES: RoutineDef[] = [
  {
    kind: "full",
    title: "Tennis: Full gym",
    about: "About 50 minutes, for days without a match in the next 48 hours.",
    slots: [
      { name: "Box jump", why: "Explosive first step", role: "jump", match: [/^box jump/i, /^jump squat/i, /broad jump/i], sets: 3, reps: 4, rest: 90, note: "Step down, don't jump down. Every rep fast." },
      { name: "Split squat", why: "Strength for lunging to the ball", role: "squat", match: [/^bulgarian split squat( \(dumbbell\))?$/i, /split squat.*dumbbell/i, /lunge \(dumbbell\)/i, /split squat/i, /lunge/i], sets: 3, reps: 8, per: "leg", rest: 90 },
      { name: "Single-leg deadlift", why: "Hamstrings and balance", role: "hinge", match: [/single leg romanian deadlift \(dumbbell\)/i, /single leg romanian deadlift/i, /romanian deadlift \(dumbbell\)/i], sets: 3, reps: 8, per: "leg", rest: 90 },
      { name: "Row", why: "Back strength to slow the arm after a serve", role: "other", match: ROW, sets: 3, reps: 10, per: "arm", rest: 60 },
      { name: "Face pull", why: "Back of the shoulder, posture", role: "other", match: FACE_PULL, sets: 3, reps: 15, rest: 60 },
      { name: "Shoulder external rotation", why: "Rotator cuff", role: "other", match: ROTATION, sets: 2, reps: 15, per: "arm", rest: 45, note: "Light and slow, elbow at your side.", twoArmed: PULL_APART },
      { name: "Trunk rotation", why: "Rotation for groundstrokes", role: "other", match: [/cable twist/i, /wood ?chop/i, /pallof/i, /torso rotation/i, /russian twist/i], sets: 3, reps: 10, per: "side", rest: 45 },
      { name: "Side plank", why: "A stable trunk", role: "other", match: SIDE_PLANK, sets: 2, reps: 10, seconds: 30, per: "side", rest: 30 },
    ],
  },
  {
    kind: "short",
    title: "Tennis: Match week",
    about: "About 25 minutes. No jumps or heavy legs, so it fits the days before a match.",
    slots: [
      { name: "Goblet squat", why: "Keeps the legs moving", role: "squat", match: [/^goblet squat/i, /squat \(dumbbell\)/i, /squat \(bodyweight\)/i], sets: 2, reps: 8, rest: 60, note: "Light: stop well before it gets hard." },
      { name: "Row", why: "Back strength", role: "other", match: ROW, sets: 2, reps: 10, per: "arm", rest: 60 },
      { name: "Face pull", why: "Back of the shoulder", role: "other", match: FACE_PULL, sets: 2, reps: 15, rest: 45 },
      { name: "Shoulder external rotation", why: "Rotator cuff", role: "other", match: ROTATION, sets: 2, reps: 15, per: "arm", rest: 45, note: "Light and slow, elbow at your side.", twoArmed: PULL_APART },
      { name: "Dead bug", why: "Trunk control", role: "other", match: [/^dead ?bug/i, /bird ?dog/i, /hollow/i], sets: 2, reps: 10, seconds: 30, rest: 30 },
      { name: "Side plank", why: "A stable trunk", role: "other", match: SIDE_PLANK, sets: 2, reps: 10, seconds: 30, per: "side", rest: 30 },
    ],
  },
];

// ---------- Shapes shared with the Hevy API ----------

export type RoutineSet = {
  type: string;
  weight_kg?: number | null;
  reps?: number | null;
  distance_meters?: number | null;
  duration_seconds?: number | null;
  custom_metric?: number | null;
  rep_range?: { start?: number | null; end?: number | null } | null;
};

export type RoutineExercise = {
  exercise_template_id: string;
  superset_id: number | null;
  rest_seconds: number | null;
  pinned_notes: { content: string }[];
  sets: RoutineSet[];
};

/** What we remember about a routine: its normal version, and who plays which role. */
export type Snapshot = { exercises: RoutineExercise[]; roles: Record<string, Role> };

// ---------- Choosing exercises ----------

export type Pick = { slot: Slot; exercise: CatalogueItem | null; substitute: boolean };

export function pickExercises(def: RoutineDef, catalogue: CatalogueItem[]): Pick[] {
  const builtIn = catalogue.filter((t) => !t.is_custom);
  const used = new Set<string>();
  return def.slots.map((slot) => {
    for (const [i, re] of slot.match.entries()) {
      const exercise = builtIn.find((t) => re.test(t.title) && !used.has(t.id));
      if (exercise) {
        used.add(exercise.id);
        const two = slot.twoArmed?.match.test(exercise.title) ? slot.twoArmed : null;
        const adjusted = two ? { ...slot, why: two.why, note: two.note, per: undefined } : slot;
        return { slot: adjusted, exercise, substitute: i > 0 };
      }
    }
    return { slot, exercise: null, substitute: false };
  });
}

const isTimed = (t: CatalogueItem) => /duration/.test(t.type);

/** "3 × 8 per leg" or "2 × 30 s per side" */
export function describeSets({ slot, exercise }: Pick): string {
  const amount = exercise && isTimed(exercise) ? `${slot.seconds ?? 30} s` : String(slot.reps);
  return `${slot.sets} × ${amount}${slot.per ? ` per ${slot.per}` : ""}`;
}

export function buildSnapshot(picks: Pick[]): Snapshot {
  const roles: Snapshot["roles"] = {};
  const exercises: RoutineExercise[] = [];
  for (const { slot, exercise } of picks) {
    if (!exercise) continue;
    roles[exercise.id] = slot.role;
    const notes = [slot.per ? `Reps are per ${slot.per}.` : null, slot.note].filter(Boolean).join(" ");
    const set: RoutineSet = isTimed(exercise)
      ? { type: "normal", duration_seconds: slot.seconds ?? 30 }
      : { type: "normal", reps: slot.reps };
    exercises.push({
      exercise_template_id: exercise.id,
      superset_id: null,
      rest_seconds: slot.rest,
      pinned_notes: notes ? [{ content: isTimed(exercise) ? notes.replace("Reps are", "Time is") : notes }] : [],
      sets: Array.from({ length: slot.sets }, () => ({ ...set })),
    });
  }
  return { exercises, roles };
}

// ---------- Lighter before a match ----------

/** Match today, tomorrow or the day after: the same 48 h rule as the weekly plan. */
export function modeFor(matches: string[], today: string): Mode {
  return matches.some((m) => {
    const days = daysBetween(today, m);
    return days >= 0 && days <= 2;
  })
    ? "light"
    : "normal";
}

export function toLight({ exercises, roles }: Snapshot): RoutineExercise[] {
  return exercises
    .filter((x) => !["jump", "squat"].includes(roles[x.exercise_template_id]))
    .map((x) => (roles[x.exercise_template_id] === "hinge" ? { ...x, sets: x.sets.slice(0, 2) } : x));
}

/** Same exercises, same order, same number of sets. Weights and reps may differ. */
export function sameStructure(a: RoutineExercise[], b: RoutineExercise[]): boolean {
  const shape = (xs: RoutineExercise[]) => xs.map((x) => `${x.exercise_template_id}:${x.sets.length}`).join("|");
  return shape(a) === shape(b);
}

/** Keeps weights, reps and notes changed in Hevy while the routine was light. */
export function mergeBack(normal: RoutineExercise[], light: RoutineExercise[]): RoutineExercise[] {
  return normal.map((x) => {
    const edited = light.find((l) => l.exercise_template_id === x.exercise_template_id);
    if (!edited) return x;
    return { ...edited, sets: x.sets.map((s, i) => edited.sets[i] ?? s) };
  });
}

export type Change =
  | { action: "write"; exercises: RoutineExercise[]; snapshot: Snapshot }
  | { action: "already-there" }
  | { action: "leave-alone" };

/**
 * What to do with a routine that should change mode, given what is in Hevy now.
 * If the person added, removed or reordered exercises, it is theirs: we stop.
 */
export function planChange(target: Mode, snapshot: Snapshot, current: RoutineExercise[]): Change {
  const light = toLight(snapshot);
  const [from, to] = target === "light" ? [snapshot.exercises, light] : [light, snapshot.exercises];
  if (sameStructure(current, to)) return { action: "already-there" };
  if (!sameStructure(current, from)) return { action: "leave-alone" };
  if (target === "light") {
    const updated = { ...snapshot, exercises: current };
    return { action: "write", exercises: toLight(updated), snapshot: updated };
  }
  const exercises = mergeBack(snapshot.exercises, current);
  return { action: "write", exercises, snapshot: { ...snapshot, exercises } };
}
