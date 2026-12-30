import { createHash, timingSafeEqual } from "node:crypto";
import { syncAllRoutines } from "@/lib/routines";
import { forgetDisconnected } from "@/lib/users";

// Called by Vercel Schedules (see vercel.json) every 6 hours, so a routine
// gets lighter before a match even if nobody opens the site. Also deletes the
// data of people who disconnected in Hevy.
// Vercel sends CRON_SECRET as a bearer token: https://vercel.com/docs/schedules

const digest = (s: string) => createHash("sha256").update(s).digest();

function authorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false; // not set up: nobody gets in
  return timingSafeEqual(digest(header), digest(`Bearer ${secret}`));
}

export async function POST(request: Request) {
  if (!authorized(request.headers.get("authorization"))) return new Response("Unauthorized", { status: 401 });
  const forgotten = await forgetDisconnected();
  const result = { ...(await syncAllRoutines()), forgotten };
  console.log("Scheduled sync", result);
  // One person's failure is logged and retried next time; the run itself is fine.
  return Response.json(result);
}
