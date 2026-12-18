import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { HEVY_AUTHORIZE_URL } from "@/lib/hevy";
import { getSession } from "@/lib/session";

// Step 1 of OAuth: send the user to Hevy's consent screen.
export async function GET() {
  const s = await getSession();
  s.oauthState = randomBytes(16).toString("hex");
  await s.save();

  const url = new URL(HEVY_AUTHORIZE_URL);
  url.searchParams.set("client_id", env.clientId);
  url.searchParams.set("redirect_uri", env.redirectUri);
  url.searchParams.set("state", s.oauthState);
  redirect(url.toString());
}
