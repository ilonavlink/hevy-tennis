import { redirect } from "next/navigation";
import { refreshTokens, type TokenResponse } from "./hevy";
import { getSession, isLoggedIn, needsRefresh, type SessionData } from "./session";

export function applyTokens(s: SessionData, t: TokenResponse) {
  s.accessToken = t.access_token;
  s.refreshToken = t.refresh_token;
  s.expiresAt = Date.now() + t.expires_in * 1000;
  // Refresh responses don't include the profile fields: keep the old ones.
  if (t.user_id) s.userId = t.user_id;
  if (t.username) s.username = t.username;
  if (t.profile_pic !== undefined) s.profilePic = t.profile_pic;
}

/**
 * For Server Components (which can't write cookies): returns a valid access
 * token, or redirects to the refresh route / home page.
 */
export async function requireAccessToken(returnTo: string): Promise<string> {
  const s = await getSession();
  if (!isLoggedIn(s)) redirect("/");
  if (needsRefresh(s)) redirect(`/api/auth/refresh?next=${encodeURIComponent(returnTo)}`);
  return s.accessToken!;
}

/** For Server Actions / Route Handlers (which can write cookies). */
export async function getFreshAccessToken(): Promise<string | null> {
  const s = await getSession();
  if (!isLoggedIn(s)) return null;
  if (needsRefresh(s)) {
    applyTokens(s, await refreshTokens(s.refreshToken!));
    await s.save();
  }
  return s.accessToken!;
}

/** Only allow redirects back into this app. */
export function safeNext(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}
