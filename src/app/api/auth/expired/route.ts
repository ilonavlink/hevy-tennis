import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

// Hevy no longer accepts our tokens (revoked or expired): forget the
// session and ask the person to connect again.
export async function GET() {
  const s = await getSession();
  s.destroy();
  redirect("/?error=session_expired");
}
