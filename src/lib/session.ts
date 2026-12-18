import { io } from "next/cache";
import { cookies } from "next/headers";
import { getIronSession, type SessionOptions } from "iron-session";
import { env } from "./env";

// For now the Hevy tokens live in an encrypted, http-only cookie.
// Once webhooks arrive (stage 3) they move to the database, because the
// server then needs them without the user's browser.
export type SessionData = {
  oauthState?: string;
  accessToken?: string;
  refreshToken?: string;
  /** Unix ms when the access token expires */
  expiresAt?: number;
  userId?: string;
  username?: string;
  profilePic?: string | null;
  /** Cached id of the exercise we log tennis with (see resolveTennisExercise). */
  tennisTemplateId?: string;
};

function options(): SessionOptions {
  return {
    password: env.sessionSecret,
    cookieName: "court_gym_session",
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 60, // 60 days
    },
  };
}

export async function getSession() {
  const store = await cookies();
  // iron-session reads the clock to check cookie expiry: mark it as request-time IO.
  await io();
  return getIronSession<SessionData>(store, options());
}

export function isLoggedIn(s: SessionData): boolean {
  return Boolean(s.accessToken && s.refreshToken);
}

/** True when the access token is gone or expires within a minute. */
export function needsRefresh(s: SessionData): boolean {
  return !s.expiresAt || s.expiresAt - Date.now() < 60_000;
}
