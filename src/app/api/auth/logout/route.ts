import { redirect } from "next/navigation";
import { getSession, isLoggedIn } from "@/lib/session";
import { deleteUser } from "@/lib/users";

// Disconnect: delete the stored tokens and everything we keep for this
// account (matches, session types), then clear the cookie.
export async function POST() {
  const s = await getSession();
  if (isLoggedIn(s)) await deleteUser(s.userId);
  s.destroy();
  redirect("/");
}
