import { timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { exchangeCode, HevyError } from "@/lib/hevy";
import { getSession } from "@/lib/session";
import { saveTokens } from "@/lib/users";

function sameString(a: string, b: string) {
  return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

// Step 2 of OAuth: Hevy sends the user back with ?code=…&state=…
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const s = await getSession();
  const expectedState = s.oauthState;
  s.oauthState = undefined;

  if (params.get("error")) {
    await s.save();
    redirect(`/?error=${encodeURIComponent(params.get("error")!)}`);
  }

  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state || !expectedState || !sameString(state, expectedState)) {
    // No values here, only what is missing: enough to debug from the logs.
    console.warn("OAuth state check failed", {
      code: Boolean(code),
      state: Boolean(state),
      cookieState: Boolean(expectedState),
    });
    await s.save();
    redirect("/?error=invalid_state");
  }

  let failed: string | null = null;
  try {
    const tokens = await exchangeCode(code);
    if (!tokens.user_id) throw new Error("Token response has no user_id");
    await saveTokens(tokens.user_id, tokens);
    s.userId = tokens.user_id;
    s.username = tokens.username;
    s.tennisTemplateId = undefined;
  } catch (e) {
    console.error("Hevy token exchange failed", e instanceof HevyError ? e.body : e);
    failed = "token_exchange_failed";
  }
  await s.save();
  redirect(failed ? `/?error=${failed}` : "/");
}
