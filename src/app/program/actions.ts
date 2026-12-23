"use server";

import { redirect } from "next/navigation";
import { getUserToken } from "@/lib/auth";
import { HevyError } from "@/lib/hevy";
import { ROUTINES } from "@/lib/program";
import { createRoutines } from "@/lib/routines";

export async function createRoutinesAction(form: FormData) {
  const user = await getUserToken();
  if (!user) redirect("/");
  // A card's button sends its kind; "Create both" sends none.
  const kinds = ROUTINES.map((r) => r.kind).filter((k) => !form.has("kind") || form.get("kind") === k);
  let status: string;
  try {
    const r = await createRoutines(user.userId, user.token, kinds);
    status = r.limitReached ? (r.created.length ? "partial" : "limit") : r.created.length ? "created" : "existed";
  } catch (e) {
    console.error("Creating routines failed", e instanceof HevyError ? `${e.message} ${e.body}` : e);
    status = "failed";
  }
  redirect(`/program?status=${status}`);
}
