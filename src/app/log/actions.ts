"use server";

import { redirect } from "next/navigation";
import { getUserToken } from "@/lib/auth";
import { createWorkout, HevyError, toHevyRpe, uploadWorkoutImage, type Workout } from "@/lib/hevy";
import { MAX_PHOTOS } from "@/lib/photos";
import { getSession } from "@/lib/session";
import { resolveTennisExercise } from "@/lib/tennis";
import {
  formatDescription,
  setWinner,
  SESSION_LABELS,
  SESSION_TYPES,
  type SessionType,
  type TennisDetails,
} from "@/lib/tennis-format";

export type LogState = { error?: string; values?: Record<string, string> };

const DEFAULT_TITLES: Record<SessionType, string> = {
  match: "Tennis match",
  practice: "Tennis practice",
  lesson: "Tennis lesson",
  serves: "Serve practice",
};

function optionalInt(v: FormDataEntryValue | null, max: number): number | null | "bad" {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : "bad";
}

/** Reads the sets the score boxes send as JSON; null if they don't make sense. */
function readSets(v: FormDataEntryValue | null): TennisDetails["sets"] | null {
  if (!v) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(String(v));
  } catch {
    return null;
  }
  const games = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 99;
  if (!Array.isArray(raw) || raw.length > 5) return null;
  const sets: TennisDetails["sets"] = [];
  for (const s of raw) {
    if (!games(s?.me) || !games(s?.them) || (s.tiebreak !== undefined && !games(s.tiebreak))) return null;
    sets.push({ me: s.me, them: s.them, ...(s.tiebreak !== undefined ? { tiebreak: s.tiebreak } : {}) });
  }
  return sets;
}

export async function logTennis(_prev: LogState, form: FormData): Promise<LogState> {
  const values = Object.fromEntries(
    [...form.entries()].filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;
  const fail = (error: string): LogState => ({ error, values });

  // ---- validate ----
  const type = String(form.get("type")) as SessionType;
  if (!SESSION_TYPES.includes(type)) return fail("Pick a session type.");

  const minutes = Number(form.get("minutes"));
  if (!Number.isFinite(minutes) || minutes < 5 || minutes > 600) {
    return fail("Duration should be between 5 and 600 minutes.");
  }

  const end = new Date(String(form.get("endIso")));
  if (Number.isNaN(+end)) return fail("Couldn't read when the session ended.");
  if (+end > Date.now() + 5 * 60_000) return fail("The session can't end in the future.");
  const start = new Date(+end - minutes * 60_000);

  const effort = Number(form.get("effort"));
  if (!Number.isInteger(effort) || effort < 1 || effort > 10) return fail("Effort should be 1–10.");

  let sets: TennisDetails["sets"] = [];
  let aces: number | null = null;
  let doubleFaults: number | null = null;
  if (type === "match") {
    const score = readSets(form.get("sets"));
    if (!score) return fail("Fill in both boxes for each set, or leave both empty.");
    sets = score;
    const a = optionalInt(form.get("aces"), 99);
    const d = optionalInt(form.get("doubleFaults"), 99);
    if (a === "bad" || d === "bad") return fail("Aces and double faults should be whole numbers.");
    aces = a;
    doubleFaults = d;
  }

  const photos = form.getAll("photos").filter((p): p is File => p instanceof File && p.size > 0);
  if (photos.length > MAX_PHOTOS || photos.some((p) => p.type !== "image/jpeg")) {
    return fail(`Add up to ${MAX_PHOTOS} photos.`);
  }

  const details: TennisDetails = {
    type,
    sets,
    result: setWinner(sets),
    aces,
    doubleFaults,
    effort,
    notes: String(form.get("notes") ?? "").slice(0, 2000),
  };
  const title = String(form.get("title") ?? "").trim().slice(0, 100) || DEFAULT_TITLES[type];

  // ---- save to Hevy ----
  const user = await getUserToken();
  if (!user) redirect("/");
  const { token } = user;
  const session = await getSession();

  const post = (templateId: string) =>
    createWorkout(token, {
      title,
      description: formatDescription(details),
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      is_private: form.get("private") === "on",
      exercises: [
        {
          exercise_template_id: templateId,
          sets: [{ type: "normal", duration_seconds: minutes * 60, rpe: toHevyRpe(effort) }],
        },
      ],
    });

  let saved: Workout | null = null;
  let error: string | null = null;
  try {
    let templateId = session.tennisTemplateId;
    if (!templateId) {
      templateId = (await resolveTennisExercise(token)).templateId;
      session.tennisTemplateId = templateId;
      await session.save();
    }
    try {
      saved = await post(templateId);
    } catch (e) {
      // The cached exercise may have been deleted in Hevy: look it up again once.
      if (!(e instanceof HevyError && e.status < 500)) throw e;
      templateId = (await resolveTennisExercise(token)).templateId;
      session.tennisTemplateId = templateId;
      await session.save();
      saved = await post(templateId);
    }
  } catch (e) {
    console.error("Logging tennis failed", e instanceof HevyError ? `${e.message} ${e.body}` : e);
    error =
      e instanceof HevyError
        ? `Hevy didn't accept the session (${e.status}). Please try again.`
        : "Something went wrong while saving to Hevy. Please try again.";
  }
  if (error || !saved) return fail(error ?? "Hevy didn't return the saved workout.");

  // The workout is saved by now, so a failed photo must not fail the form:
  // trying again would save the session twice. One at a time keeps the order.
  let photosFailed = 0;
  for (const photo of photos) {
    try {
      await uploadWorkoutImage(token, saved.id, photo);
    } catch (e) {
      photosFailed++;
      console.error("Photo upload failed", e instanceof HevyError ? `${e.message} ${e.body}` : e);
    }
  }

  const query = new URLSearchParams({ logged: SESSION_LABELS[type] });
  if (photosFailed) query.set("photosFailed", String(photosFailed));
  redirect(`/?${query}`);
}
