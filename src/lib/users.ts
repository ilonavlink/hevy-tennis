import { decrypt, encrypt } from "./crypto";
import { sql } from "./db";
import { HevyError, refreshTokens, type TokenResponse } from "./hevy";
import type { SessionType } from "./tennis-format";

type UserRow = {
  id: string;
  username: string | null;
  access_token: string;
  refresh_token: string;
  expires_at: string | Date;
  time_zone: string | null;
};

export async function saveTokens(userId: string, t: TokenResponse) {
  const expires = new Date(Date.now() + t.expires_in * 1000);
  await sql()`
    INSERT INTO users (id, username, access_token, refresh_token, expires_at)
    VALUES (${userId}, ${t.username ?? null}, ${encrypt(t.access_token)}, ${encrypt(t.refresh_token)}, ${expires})
    ON CONFLICT (id) DO UPDATE SET
      username = COALESCE(EXCLUDED.username, users.username),
      access_token = EXCLUDED.access_token,
      refresh_token = EXCLUDED.refresh_token,
      expires_at = EXCLUDED.expires_at,
      updated_at = now()`;
}

async function getRow(userId: string): Promise<UserRow | null> {
  const rows = (await sql()`SELECT * FROM users WHERE id = ${userId}`) as UserRow[];
  return rows[0] ?? null;
}

export class NotConnectedError extends Error {}
/** Hevy says the refresh token is dead: revoked in Hevy, or already used. */
export class ConnectionEndedError extends NotConnectedError {}

/**
 * A valid access token for the user, refreshing it when it expires within a
 * minute. Hevy refresh tokens work once, so the new pair is saved with a
 * compare-and-swap: if two requests refresh at the same time, the loser
 * simply re-reads the winner's token.
 */
export async function getAccessToken(userId: string): Promise<string> {
  const row = await getRow(userId);
  if (!row) throw new NotConnectedError("User not connected");
  if (new Date(row.expires_at).getTime() - Date.now() > 60_000) return decrypt(row.access_token);

  let fresh: TokenResponse;
  try {
    fresh = await refreshTokens(decrypt(row.refresh_token));
  } catch (e) {
    // Someone else may have refreshed with this token a moment ago.
    const again = await getRow(userId);
    if (again && again.refresh_token !== row.refresh_token) return decrypt(again.access_token);
    if (e instanceof HevyError && e.status === 400 && e.body.includes("invalid_grant")) {
      throw new ConnectionEndedError("Hevy connection ended");
    }
    if (e instanceof HevyError && e.status >= 400 && e.status < 500) {
      throw new NotConnectedError("Hevy refresh token rejected");
    }
    throw e;
  }
  const expires = new Date(Date.now() + fresh.expires_in * 1000);
  const updated = await sql()`
    UPDATE users SET access_token = ${encrypt(fresh.access_token)},
                     refresh_token = ${encrypt(fresh.refresh_token)},
                     expires_at = ${expires}, updated_at = now()
    WHERE id = ${userId} AND refresh_token = ${row.refresh_token}
    RETURNING id`;
  if (!updated.length) {
    const again = await getRow(userId);
    if (again) return decrypt(again.access_token);
  }
  return fresh.access_token;
}

export async function setUserTimeZone(userId: string, tz: string) {
  await sql()`UPDATE users SET time_zone = ${tz} WHERE id = ${userId} AND time_zone IS DISTINCT FROM ${tz}`;
}

export async function getUserTimeZone(userId: string): Promise<string | null> {
  const rows = (await sql()`SELECT time_zone FROM users WHERE id = ${userId}`) as { time_zone: string | null }[];
  return rows[0]?.time_zone ?? null;
}

export async function deleteUser(userId: string) {
  // Not tied to the users table, so it doesn't go with it.
  await sql()`DELETE FROM webhook_events WHERE user_id = ${userId}`;
  await sql()`DELETE FROM users WHERE id = ${userId}`;
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * For the schedule: delete everything about people who disconnected in Hevy
 * itself. Hevy doesn't tell us, so we try to renew each expired token.
 *
 * A dead token can also mean another request is renewing it this very moment.
 * So we wait, and only delete if the stored token is still the same one.
 * Any other failure (Hevy down, wrong app secret) deletes nothing.
 */
export async function forgetDisconnected(waitMs = 10_000): Promise<number> {
  const rows = (await sql()`
    SELECT id, refresh_token FROM users WHERE expires_at < now()`) as Pick<UserRow, "id" | "refresh_token">[];
  let forgotten = 0;
  for (const row of rows) {
    try {
      await getAccessToken(row.id);
    } catch (e) {
      if (!(e instanceof ConnectionEndedError)) {
        console.error("Connection check failed", e instanceof HevyError ? e.message : e);
        continue;
      }
      await pause(waitMs);
      const gone = await sql()`
        DELETE FROM users WHERE id = ${row.id} AND refresh_token = ${row.refresh_token} RETURNING id`;
      if (!gone.length) continue;
      await sql()`DELETE FROM webhook_events WHERE user_id = ${row.id}`;
      forgotten++;
    }
  }
  return forgotten;
}

// ---------- Matches ----------

const toDay = (d: string | Date) => (typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10));

export async function getMatches(userId: string, fromDay: string): Promise<{ day: string; note: string | null }[]> {
  const rows = (await sql()`
    SELECT to_char(day, 'YYYY-MM-DD') AS day, note FROM matches
    WHERE user_id = ${userId} AND day >= ${fromDay}::date ORDER BY day`) as { day: string; note: string | null }[];
  return rows.map((r) => ({ day: toDay(r.day), note: r.note }));
}

export async function addMatch(userId: string, day: string, note: string | null) {
  await sql()`
    INSERT INTO matches (user_id, day, note) VALUES (${userId}, ${day}::date, ${note})
    ON CONFLICT (user_id, day) DO UPDATE SET note = EXCLUDED.note`;
}

export async function removeMatch(userId: string, day: string) {
  await sql()`DELETE FROM matches WHERE user_id = ${userId} AND day = ${day}::date`;
}

// ---------- Session type overrides ----------

export async function getSessionTypes(userId: string): Promise<Map<string, SessionType>> {
  const rows = (await sql()`SELECT workout_id, type FROM session_types WHERE user_id = ${userId}`) as {
    workout_id: string;
    type: SessionType;
  }[];
  return new Map(rows.map((r) => [r.workout_id, r.type]));
}

export async function setSessionType(userId: string, workoutId: string, type: SessionType) {
  await sql()`
    INSERT INTO session_types (user_id, workout_id, type) VALUES (${userId}, ${workoutId}, ${type})
    ON CONFLICT (user_id, workout_id) DO UPDATE SET type = EXCLUDED.type, updated_at = now()`;
}
