"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { syncRoutinesQuietly } from "@/lib/routines";
import { getSession, isLoggedIn } from "@/lib/session";
import { SESSION_TYPES, type SessionType } from "@/lib/tennis-format";
import { addMatch, getAccessToken, removeMatch, setSessionType } from "@/lib/users";

async function currentUserId() {
  const s = await getSession();
  if (!isLoggedIn(s)) throw new Error("Not connected");
  return s.userId;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Tag a session logged directly in Hevy (stored here, Hevy is not modified). */
export async function setTypeAction(workoutId: string, type: SessionType) {
  if (!SESSION_TYPES.includes(type) || !/^[\w-]{1,64}$/.test(workoutId)) return;
  await setSessionType(await currentUserId(), workoutId, type);
  revalidatePath("/");
}

export async function addMatchAction(form: FormData) {
  const day = String(form.get("day") ?? "");
  if (!DAY_RE.test(day)) return;
  const note = String(form.get("note") ?? "").trim().slice(0, 100) || null;
  const userId = await currentUserId();
  await addMatch(userId, day, note);
  after(() => syncRoutinesQuietly(userId, () => getAccessToken(userId)));
  revalidatePath("/");
}

export async function removeMatchAction(day: string) {
  if (!DAY_RE.test(day)) return;
  const userId = await currentUserId();
  await removeMatch(userId, day);
  after(() => syncRoutinesQuietly(userId, () => getAccessToken(userId)));
  revalidatePath("/");
}
