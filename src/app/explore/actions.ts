"use server";

import { redirect } from "next/navigation";
import { getUserToken } from "@/lib/auth";
import { createCustomExercise, HevyError } from "@/lib/hevy";
import { TENNIS_EXERCISE } from "@/lib/tennis";

// Creates the single custom "Tennis" exercise on the user's account.
// Free Hevy accounts allow only 7 custom exercises, so we create just one.
export async function createTennisExercise() {
  const user = await getUserToken();
  if (!user) redirect("/");
  const { token } = user;

  let target = "/explore?created=1";
  try {
    await createCustomExercise(token, TENNIS_EXERCISE);
  } catch (e) {
    const msg = e instanceof HevyError ? `${e.status}: ${e.body}` : String(e);
    target = `/explore?createError=${encodeURIComponent(msg)}`;
  }
  redirect(target);
}
