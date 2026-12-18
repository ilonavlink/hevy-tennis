import { io } from "next/cache";
import { cookies } from "next/headers";
import { getIronSession, type SessionOptions } from "iron-session";
import { env } from "./env";

// The cookie only says who you are. Hevy tokens live encrypted in the
// database, because webhooks need them when your browser isn't around.
export type SessionData = {
  oauthState?: string;
  userId?: string;
  username?: string;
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
      maxAge: 60 * 60 * 24 * 90, // 90 days
    },
  };
}

export async function getSession() {
  const store = await cookies();
  // iron-session reads the clock to check cookie expiry: mark it as request-time IO.
  await io();
  return getIronSession<SessionData>(store, options());
}

export function isLoggedIn<T extends SessionData>(s: T): s is T & { userId: string } {
  return Boolean(s.userId);
}
