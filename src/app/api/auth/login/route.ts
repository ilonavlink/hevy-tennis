import { randomBytes } from "node:crypto";
import { env } from "@/lib/env";
import { HEVY_AUTHORIZE_URL } from "@/lib/hevy";
import { getSession } from "@/lib/session";

// Step 1 of OAuth: send the user to Hevy's consent screen.
//
// This is a small page rather than a redirect on purpose. On iPhone the
// authorize link opens the Hevy app, and the cookie set by a redirect response
// was missing when Hevy sent people back to Safari. A page that loads normally
// gets its cookie stored before we move on.
export async function GET() {
  const s = await getSession();
  s.oauthState = randomBytes(16).toString("hex");
  await s.save();

  const url = new URL(HEVY_AUTHORIZE_URL);
  url.searchParams.set("client_id", env.clientId);
  url.searchParams.set("redirect_uri", env.redirectUri);
  url.searchParams.set("state", s.oauthState);

  const href = url.toString().replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Connecting to Hevy…</title>
<style>
:root { color-scheme: light dark }
body { font-family: system-ui, sans-serif; margin: 0; padding: 4rem 1.5rem; text-align: center }
a { display: inline-block; margin-top: 1rem; padding: .75rem 1.5rem; border-radius: 999px; background: #2563eb; color: #fff; text-decoration: none }
</style>
</head>
<body>
<p>Opening Hevy…</p>
<a id="go" href="${href}">Continue to Hevy</a>
<script>addEventListener("load", () => setTimeout(() => location.replace(document.getElementById("go").href), 100));</script>
</body>
</html>`;
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
