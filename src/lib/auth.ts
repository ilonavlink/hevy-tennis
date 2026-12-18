import { redirect } from "next/navigation";
import { getSession, isLoggedIn } from "./session";
import { getAccessToken, NotConnectedError } from "./users";

/**
 * For pages: the signed-in user and a valid Hevy access token. Sends the
 * visitor home when not connected, or when Hevy revoked the connection.
 */
export async function requireUser(): Promise<{ userId: string; token: string }> {
  const s = await getSession();
  if (!isLoggedIn(s)) redirect("/");
  let token: string | null = null;
  try {
    token = await getAccessToken(s.userId);
  } catch (e) {
    if (!(e instanceof NotConnectedError)) throw e;
  }
  // Pages can't clear cookies, so a route handler does it.
  if (!token) redirect("/api/auth/expired");
  return { userId: s.userId, token };
}

/** For Server Actions: same as requireUser, but returns null instead of redirecting. */
export async function getUserToken(): Promise<{ userId: string; token: string } | null> {
  const s = await getSession();
  if (!isLoggedIn(s)) return null;
  try {
    return { userId: s.userId, token: await getAccessToken(s.userId) };
  } catch (e) {
    if (e instanceof NotConnectedError) return null;
    throw e;
  }
}
