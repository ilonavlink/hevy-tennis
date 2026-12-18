import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

export async function POST() {
  const s = await getSession();
  s.destroy();
  redirect("/");
}
