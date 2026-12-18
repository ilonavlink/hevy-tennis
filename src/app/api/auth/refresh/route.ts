import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { applyTokens, safeNext } from "@/lib/auth";
import { HevyError, refreshTokens } from "@/lib/hevy";
import { getSession, isLoggedIn } from "@/lib/session";

// Server Components can't write cookies, so they bounce here when the
// one-hour access token has expired, then come back to `next`.
export async function GET(request: NextRequest) {
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  const s = await getSession();
  if (!isLoggedIn(s)) redirect("/");

  let ok = true;
  try {
    applyTokens(s, await refreshTokens(s.refreshToken!));
    await s.save();
  } catch (e) {
    console.error("Hevy token refresh failed", e instanceof HevyError ? e.body : e);
    ok = false;
    s.destroy(); // refresh token is dead: ask the user to connect again
  }
  redirect(ok ? next : "/?error=session_expired");
}
