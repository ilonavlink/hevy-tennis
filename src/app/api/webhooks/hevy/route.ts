import { createHmac, timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { sql } from "@/lib/db";
import { env } from "@/lib/env";
import { getWorkout, HevyError } from "@/lib/hevy";
import { syncRoutines } from "@/lib/routines";
import { tennisSessionFrom } from "@/lib/tennis";
import { getAccessToken } from "@/lib/users";

// Hevy POSTs here when a connected user saves a new workout.
// Docs: https://developers.hevy.com/authentication (App webhooks)

function validSignature(rawBody: string, header: string | null): boolean {
  if (!header) return false;
  const expected = "sha256=" + createHmac("sha256", env.clientSecret).update(rawBody).digest("hex");
  return header.length === expected.length && timingSafeEqual(Buffer.from(header), Buffer.from(expected));
}

type WebhookBody = { type?: string; workoutId?: string; userId?: string };

export async function POST(request: Request) {
  const raw = await request.text(); // verify over the raw body, before parsing
  if (!validSignature(raw, request.headers.get("hevy-signature"))) {
    return new Response("Invalid signature", { status: 401 });
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  const { workoutId, userId } = body;
  if (body.type !== "workout.created" || !workoutId || !userId) return new Response("Ignored", { status: 200 });

  // Hevy retries, so the same workout can arrive twice: record it once.
  const inserted = await sql()`
    INSERT INTO webhook_events (user_id, workout_id) VALUES (${userId}, ${workoutId})
    ON CONFLICT DO NOTHING RETURNING workout_id`;
  if (!inserted.length) return new Response("Duplicate", { status: 200 });

  // Hevy wants a 200 within 5 seconds: do the work after responding.
  after(() => processWorkout(userId, workoutId));
  return new Response("OK", { status: 200 });
}

async function processWorkout(userId: string, workoutId: string) {
  let result: string;
  try {
    const token = await getAccessToken(userId);
    const workout = await getWorkout(token, workoutId);
    const tennis = tennisSessionFrom(workout);
    result = tennis
      ? `tennis ${tennis.type ?? "untyped"} ${tennis.durationMin} min`
      : `other: ${workout.exercises.length} exercises`;
    // Every saved workout is also a chance to catch up with the calendar.
    result += `; ${await syncRoutines(userId, async () => token)}`;
  } catch (e) {
    result = `error: ${e instanceof HevyError ? e.status : e instanceof Error ? e.message : "unknown"}`;
    console.error("Webhook processing failed", userId, workoutId, e);
  }
  await sql()`
    UPDATE webhook_events SET processed_at = now(), result = ${result}
    WHERE user_id = ${userId} AND workout_id = ${workoutId}`;
}
