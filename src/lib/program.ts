// The "Tennis S&C" routines: what is in them, how each slot finds an exercise
// in Hevy's catalogue, and how the full routine gets lighter before a match.
// Tennis decides which movements are in; the person's own Hevy history decides
// which exercise fills each one.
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
  /** Same movement: if the person already does one of these, that one wins. */
  same: RegExp;
  /** Other ways to train it, best first: used only if they do it and nothing from `same`. */
  near?: RegExp[];
  sets: number;
  /** Seconds are used instead when the exercise is timed. */
  reps: number;
  seconds?: number;
  per?: "leg" | "arm" | "side";
  /** When only some variants are one-sided ("per arm" is wrong for a barbell row). */
  perIf?: RegExp;
  /** Meant to stay light, so don't fill in a working weight. */
  light?: boolean;
  rest: number;
  note?: string;
  /** For substitutes done with both arms: no "per arm", and other wording. */
  twoArmed?: { match: RegExp; why: string; note: string };
};

export type RoutineDef = { kind: RoutineKind; title: string; about: string; slots: Slot[] };

const ROW: RegExp[] = [/^dumbbell row$/i, /row.*\(dumbbell\)/i, /seated.*row/i];
const FACE_PULL: RegExp[] = [/^face pull/i, /rear delt/i];
const ROTATION: RegExp[] = [/external rotation/i, /rotator cuff/i, /band pull.?apart/i, /rear delt.*(cable|dumbbell)/i];
const ONE_ARM = /dumbbell|single.?arm|one.?arm/i;
const ONE_LEG = /single.?leg|one.?leg/i;
const SAME_ROW = /^(?!.*(upright|rowing)).*\brows?\b/i;
const SAME_FACE_PULL = /face pull|rear delt|reverse fly/i;
const SAME_ROTATION = /external rotation|rotator cuff|pull.?apart/i;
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
      { name: "Box jump", why: "Explosive first step", role: "jump", same: /box jump|jump squat|broad jump|jumping lunge/i, match: [/^box jump/i, /^jump squat/i, /broad jump/i], sets: 3, reps: 4, rest: 90, note: "Step down, don't jump down. Every rep fast." },
      { name: "Split squat", why: "Strength for lunging to the ball", role: "squat", same: /split squat|lunge(?!.*jump)|step.?up/i, near: [/single leg (press|squat)|pistol/i], match: [/^bulgarian split squat( \(dumbbell\))?$/i, /split squat.*dumbbell/i, /lunge \(dumbbell\)/i, /split squat/i, /lunge/i], sets: 3, reps: 8, per: "leg", rest: 90 },
      { name: "Single-leg deadlift", why: "Hamstrings and balance", role: "hinge", same: /(single|one).?leg.*deadlift/i, near: [/romanian deadlift|good morning/i, /hip thrust|back extension|glute bridge/i], perIf: ONE_LEG, match: [/single leg romanian deadlift \(dumbbell\)/i, /single leg romanian deadlift/i, /romanian deadlift \(dumbbell\)/i], sets: 3, reps: 8, per: "leg", rest: 90 },
      { name: "Row", why: "Back strength to slow the arm after a serve", role: "other", same: SAME_ROW, perIf: ONE_ARM, match: ROW, sets: 3, reps: 10, per: "arm", rest: 60 },
      { name: "Face pull", why: "Back of the shoulder, posture", role: "other", same: SAME_FACE_PULL, match: FACE_PULL, sets: 3, reps: 15, rest: 60 },
      { name: "Shoulder external rotation", why: "Rotator cuff", role: "other", same: SAME_ROTATION, match: ROTATION, sets: 2, reps: 15, per: "arm", rest: 45, note: "Light and slow, elbow at your side.", twoArmed: PULL_APART },
      { name: "Trunk rotation", why: "Rotation for groundstrokes", role: "other", same: /cable twist|wood ?chop|pallof|torso rotation|russian twist/i, match: [/cable twist/i, /wood ?chop/i, /pallof/i, /torso rotation/i, /russian twist/i], sets: 3, reps: 10, per: "side", rest: 45 },
      { name: "Side plank", why: "A stable trunk", role: "other", same: /side plank/i, near: [/^plank/i], perIf: /side/i, match: SIDE_PLANK, sets: 2, reps: 10, seconds: 30, per: "side", rest: 30 },
    ],
  },
  {
    kind: "short",
    title: "Tennis: Match week",
    about: "About 25 minutes. No jumps or heavy legs, so it fits the days before a match.",
    slots: [
      { name: "Goblet squat", why: "Keeps the legs moving", role: "squat", light: true, same: /goblet squat/i, near: [/^(?!.*(jump|split|pistol|single)).*(squat|leg press)/i], match: [/^goblet squat/i, /squat \(dumbbell\)/i, /squat \(bodyweight\)/i], sets: 2, reps: 8, rest: 60, note: "Light: stop well before it gets hard." },
      { name: "Row", why: "Back strength", role: "other", same: SAME_ROW, perIf: ONE_ARM, match: ROW, sets: 2, reps: 10, per: "arm", rest: 60 },
      { name: "Face pull", why: "Back of the shoulder", role: "other", same: SAME_FACE_PULL, match: FACE_PULL, sets: 2, reps: 15, rest: 45 },
      { name: "Shoulder external rotation", why: "Rotator cuff", role: "other", same: SAME_ROTATION, match: ROTATION, sets: 2, reps: 15, per: "arm", rest: 45, note: "Light and slow, elbow at your side.", twoArmed: PULL_APART },
      { name: "Dead bug", why: "Trunk control", role: "other", same: /dead ?bug|bird ?dog|hollow/i, near: [/leg raise|crunch|ab wheel/i], match: [/^dead ?bug/i, /bird ?dog/i, /hollow/i], sets: 2, reps: 10, seconds: 30, rest: 30 },
      { name: "Side plank", why: "A stable trunk", role: "other", same: /side plank/i, near: [/^plank/i], perIf: /side/i, match: SIDE_PLANK, sets: 2, reps: 10, seconds: 30, per: "side", rest: 30 },
    ],
  },
];

/** The routine's own description in Hevy. */
export function routineNotes(kind: RoutineKind): string {
  const { about } = ROUTINES.find((r) => r.kind === kind)!;
  return `${about} Leave 2–3 reps in the tank. Made with Court & Gym.`;
}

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

/** What the last workouts say about one exercise. */
export type Use = {
  /** In how many workouts it appears. */
  workouts: number;
  /** Working sets of the latest workout that has it. */
  lastSets: { reps: number | null; weight_kg: number | null }[];
};
export type History = Map<string, Use>;

type PastWorkout = {
  start_time: string;
  exercises: {
    exercise_template_id: string;
    sets: { type: string; reps: number | null; weight_kg: number | null }[];
  }[];
};

export function readHistory(workouts: PastWorkout[]): History {
  const history: History = new Map();
  const newestFirst = [...workouts].sort((a, b) => +new Date(b.start_time) - +new Date(a.start_time));
  for (const w of newestFirst) {
    for (const id of new Set(w.exercises.map((x) => x.exercise_template_id))) {
      const known = history.get(id);
      if (known) {
        known.workouts++;
        continue;
      }
      const lastSets = w.exercises
        .filter((x) => x.exercise_template_id === id)
        .flatMap((x) => x.sets)
        .filter((s) => s.type !== "warmup")
        .map((s) => ({ reps: s.reps, weight_kg: s.weight_kg }));
      history.set(id, { workouts: 1, lastSets });
    }
  }
  return history;
}

/** Days since the last workout with weights in it; null if there is none. */
export function daysSinceWeights(workouts: PastWorkout[], now = Date.now()): number | null {
  const last = workouts
    .filter((w) => w.exercises.some((x) => x.sets.some((s) => (s.weight_kg ?? 0) > 0)))
    .map((w) => +new Date(w.start_time));
  return last.length ? Math.floor((now - Math.max(...last)) / 86_400_000) : null;
}

export type Pick = {
  slot: Slot;
  exercise: CatalogueItem | null;
  /** Not the exercise we'd choose first, and not one they know either. */
  substitute: boolean;
  /** In how many recent workouts they did it; 0 = new to them. */
  workouts: number;
  /** Their last weight for at least this many reps, if we know one. */
  weightKg: number | null;
};

function lastWeight(slot: Slot, exercise: CatalogueItem, use: Use | undefined): number | null {
  // On assisted exercises the "weight" is help, not load.
  if (!use || slot.light || /assisted/.test(exercise.type)) return null;
  const weights = use.lastSets.filter((s) => (s.reps ?? 0) >= slot.reps && (s.weight_kg ?? 0) > 0).map((s) => s.weight_kg!);
  return weights.length ? Math.max(...weights) : null;
}

export function pickExercises(def: RoutineDef, catalogue: CatalogueItem[], history: History = new Map()): Pick[] {
  const taken = new Set<string>();
  const usable = catalogue.filter((t) => !/distance/.test(t.type));

  // Own exercises count here too: someone may have added a rotation Hevy lacks.
  const mostUsed = (re: RegExp) =>
    usable
      .filter((t) => history.has(t.id) && !taken.has(t.id) && re.test(t.title))
      .sort((a, b) => history.get(b.id)!.workouts - history.get(a.id)!.workouts)[0];
  const firstChoice = (slot: Slot) => {
    for (const [i, re] of slot.match.entries()) {
      const t = usable.find((c) => !c.is_custom && !taken.has(c.id) && re.test(c.title));
      if (t) return { t, substitute: i > 0 };
    }
    return null;
  };

  return def.slots.map((slot) => {
    const known = [slot.same, ...(slot.near ?? [])].map(mostUsed).find(Boolean);
    const choice = known ? { t: known, substitute: false } : firstChoice(slot);
    if (!choice) return { slot, exercise: null, substitute: false, workouts: 0, weightKg: null };
    const { t: exercise, substitute } = choice;
    taken.add(exercise.id);
    const two = slot.twoArmed?.match.test(exercise.title) ? slot.twoArmed : null;
    const oneSided = !two && (!slot.perIf || slot.perIf.test(exercise.title));
    const use = history.get(exercise.id);
    return {
      slot: { ...slot, ...(two ? { why: two.why, note: two.note } : {}), per: oneSided ? slot.per : undefined },
      exercise,
      substitute,
      workouts: use?.workouts ?? 0,
      weightKg: lastWeight(slot, exercise, use),
    };
  });
}

const isTimed = (t: CatalogueItem) => /duration/.test(t.type);

/** The same for a routine that already exists, read from its snapshot. */
export function describeSaved(x: RoutineExercise): string {
  const s = x.sets[0];
  if (!s) return "";
  return `${x.sets.length} × ${s.duration_seconds ? `${s.duration_seconds} s` : (s.reps ?? s.rep_range?.start ?? "?")}`;
}

/** "3 × 8 per leg" or "2 × 30 s per side" */
export function describeSets({ slot, exercise }: Pick): string {
  const amount = exercise && isTimed(exercise) ? `${slot.seconds ?? 30} s` : String(slot.reps);
  return `${slot.sets} × ${amount}${slot.per ? ` per ${slot.per}` : ""}`;
}

export function buildSnapshot(picks: Pick[]): Snapshot {
  const roles: Snapshot["roles"] = {};
  const exercises: RoutineExercise[] = [];
  for (const { slot, exercise, weightKg } of picks) {
    if (!exercise) continue;
    roles[exercise.id] = slot.role;
    const notes = [slot.per ? `Reps are per ${slot.per}.` : null, slot.note].filter(Boolean).join(" ");
    const set: RoutineSet = isTimed(exercise)
      ? { type: "normal", duration_seconds: slot.seconds ?? 30 }
      : { type: "normal", reps: slot.reps, weight_kg: weightKg };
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
