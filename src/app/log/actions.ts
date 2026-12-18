"use server";

import { redirect } from "next/navigation";
import { getUserToken } from "@/lib/auth";
import { createWorkout, HevyError, toHevyRpe, type Workout } from "@/lib/hevy";
import { getSession } from "@/lib/session";
import { resolveTennisExercise } from "@/lib/tennis";
import {
  formatDescription,
  parseSets,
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
    const score = String(form.get("score") ?? "").trim();
    sets = score ? parseSets(score) : [];
    if (score && !sets.length) return fail('Couldn\'t read the score. Write your games first, like "6-4 3-6 7-6(5)".');
    const a = optionalInt(form.get("aces"), 99);
    const d = optionalInt(form.get("doubleFaults"), 99);
    if (a === "bad" || d === "bad") return fail("Aces and double faults should be whole numbers.");
    aces = a;
    doubleFaults = d;
  }

  const won = sets.filter((s) => s.me > s.them).length;
  const lost = sets.length - won;
  const details: TennisDetails = {
    type,
    sets,
    result: won === lost ? null : won > lost ? "won" : "lost",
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

  redirect(`/?logged=${encodeURIComponent(SESSION_LABELS[type])}`);
}
