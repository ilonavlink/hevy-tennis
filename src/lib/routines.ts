// Creates the Tennis S&C routines in Hevy and keeps the full one in step with
// the match calendar. The rules themselves are in program.ts.
import {
  createRoutine,
  createRoutineFolder,
  getAllExerciseTemplates,
  getAllRoutines,
  getLatestWorkouts,
  getRoutine,
  getRoutineFolders,
  HevyError,
  updateRoutine,
} from "./hevy";
import { sql } from "./db";
import { dayKey } from "./load";
import {
  buildSnapshot,
  FOLDER_TITLE,
  modeFor,
  pickExercises,
  planChange,
  readHistory,
  routineNotes,
  ROUTINES,
  toLight,
  type Mode,
  type RoutineKind,
  type Snapshot,
} from "./program";
import { getAccessToken, getMatches, getUserTimeZone } from "./users";

export type SavedRoutine = {
  kind: RoutineKind;
  routine_id: string;
  mode: Mode;
  snapshot: Snapshot;
  paused: boolean;
};

export async function getSavedRoutines(userId: string): Promise<SavedRoutine[]> {
  return (await sql()`
    SELECT kind, routine_id, mode, snapshot, paused FROM routines WHERE user_id = ${userId}`) as SavedRoutine[];
}

async function modeToday(userId: string): Promise<Mode> {
  const today = dayKey(new Date(), (await getUserTimeZone(userId)) ?? "UTC");
  return modeFor((await getMatches(userId, today)).map((m) => m.day), today);
}

export type CreateResult = { created: RoutineKind[]; existed: RoutineKind[]; limitReached: boolean };

/** Creates the routines that aren't there yet. Never deletes or replaces any. */
export async function createRoutines(userId: string, token: string, kinds: RoutineKind[]): Promise<CreateResult> {
  const [templates, routines, folders, saved, mode, workouts] = await Promise.all([
    getAllExerciseTemplates(token),
    getAllRoutines(token),
    getRoutineFolders(token),
    getSavedRoutines(userId),
    modeToday(userId),
    getLatestWorkouts(token),
  ]);
  const history = readHistory(workouts);
  const result: CreateResult = { created: [], existed: [], limitReached: false };
  let folderId = folders.find((f) => f.title === FOLDER_TITLE)?.id ?? null;

  for (const def of ROUTINES.filter((r) => kinds.includes(r.kind))) {
    const known = saved.find((s) => s.kind === def.kind);
    if (routines.some((r) => r.id === known?.routine_id || r.title === def.title)) {
      result.existed.push(def.kind);
      continue;
    }
    const snapshot = buildSnapshot(pickExercises(def, templates, history));
    if (!snapshot.exercises.length) continue;
    const startMode: Mode = def.kind === "full" ? mode : "normal";
    try {
      folderId ??= (await createRoutineFolder(token, FOLDER_TITLE)).id;
      const routine = await createRoutine(token, {
        title: def.title,
        folder_id: folderId,
        notes: routineNotes(def.kind),
        exercises: startMode === "light" ? toLight(snapshot) : snapshot.exercises,
      });
      await sql()`
        INSERT INTO routines (user_id, kind, routine_id, mode, snapshot)
        VALUES (${userId}, ${def.kind}, ${routine.id}, ${startMode}, ${JSON.stringify(snapshot)}::jsonb)
        ON CONFLICT (user_id, kind) DO UPDATE SET
          routine_id = EXCLUDED.routine_id, mode = EXCLUDED.mode, snapshot = EXCLUDED.snapshot,
          paused = false, syncing_at = NULL, updated_at = now()`;
      result.created.push(def.kind);
    } catch (e) {
      // Free accounts can have 4 routines.
      if (!(e instanceof HevyError && e.status === 403)) throw e;
      result.limitReached = true;
      break;
    }
  }
  return result;
}

/**
 * Makes the full routine lighter before a match, or restores it afterwards.
 * Cheap when nothing changes: Hevy is only called when the mode is wrong.
 */
export async function syncRoutines(userId: string, getToken: () => Promise<string>): Promise<string> {
  const target = await modeToday(userId);
  // Claim the row, so a webhook and a page visit don't both write.
  const [row] = (await sql()`
    UPDATE routines SET syncing_at = now()
    WHERE user_id = ${userId} AND kind = 'full' AND NOT paused AND mode <> ${target}
      AND (syncing_at IS NULL OR syncing_at < now() - interval '2 minutes')
    RETURNING kind, routine_id, mode, snapshot, paused`) as SavedRoutine[];
  if (!row) return "routine unchanged";

  try {
    const token = await getToken();
    const current = await getRoutine(token, row.routine_id);
    const change = planChange(target, row.snapshot, current.exercises);
    if (change.action === "leave-alone") {
      await sql()`UPDATE routines SET paused = true WHERE user_id = ${userId} AND kind = 'full'`;
      return "routine edited in Hevy, left alone";
    }
    if (change.action === "write") {
      // Snapshot first: if the write below fails, nothing the person set is lost.
      await sql()`
        UPDATE routines SET snapshot = ${JSON.stringify(change.snapshot)}::jsonb
        WHERE user_id = ${userId} AND kind = 'full'`;
      await updateRoutine(token, row.routine_id, {
        title: current.title,
        folder_id: current.folder_id,
        notes: routineNotes(row.kind),
        exercises: change.exercises,
      });
    }
    await sql()`
      UPDATE routines SET mode = ${target}, updated_at = now() WHERE user_id = ${userId} AND kind = 'full'`;
    return `routine now ${target}`;
  } catch (e) {
    if (e instanceof HevyError && e.status === 404) {
      await sql()`DELETE FROM routines WHERE user_id = ${userId} AND kind = 'full'`;
      return "routine deleted in Hevy";
    }
    throw e;
  } finally {
    await sql()`UPDATE routines SET syncing_at = NULL WHERE user_id = ${userId} AND kind = 'full'`;
  }
}

/** For after(): a failed update must not break what the person was doing. */
export async function syncRoutinesQuietly(userId: string, getToken: () => Promise<string>) {
  try {
    await syncRoutines(userId, getToken);
  } catch (e) {
    console.error("Routine sync failed", e instanceof HevyError ? `${e.message} ${e.body}` : e);
  }
}

export type SyncAllResult = { checked: number; changed: number; failed: number };

/** For the schedule: everyone whose full routine we still look after, one by one. */
export async function syncAllRoutines(): Promise<SyncAllResult> {
  const rows = (await sql()`
    SELECT user_id FROM routines WHERE kind = 'full' AND NOT paused ORDER BY user_id`) as { user_id: string }[];
  const result: SyncAllResult = { checked: rows.length, changed: 0, failed: 0 };
  for (const { user_id } of rows) {
    try {
      // The token is only fetched when the routine has to change.
      const outcome = await syncRoutines(user_id, () => getAccessToken(user_id));
      if (outcome.startsWith("routine now")) result.changed++;
    } catch (e) {
      result.failed++;
      console.error("Scheduled sync failed", e instanceof HevyError ? `${e.message} ${e.body}` : e);
    }
  }
  return result;
}
