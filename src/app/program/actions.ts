"use server";

import { redirect } from "next/navigation";
import { getUserToken } from "@/lib/auth";
import { HevyError } from "@/lib/hevy";
import { createRoutines } from "@/lib/routines";

export async function createRoutinesAction() {
  const user = await getUserToken();
  if (!user) redirect("/");
  let status: string;
  try {
    const r = await createRoutines(user.userId, user.token);
    status = r.limitReached ? (r.created.length ? "partial" : "limit") : r.created.length ? "created" : "existed";
  } catch (e) {
    console.error("Creating routines failed", e instanceof HevyError ? `${e.message} ${e.body}` : e);
    status = "failed";
  }
  redirect(`/program?status=${status}`);
}
