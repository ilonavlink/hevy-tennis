"use client";

import { useTransition } from "react";
import { SESSION_LABELS, SESSION_TYPES } from "@/lib/tennis-format";
import { setTypeAction } from "./actions";

/** One tap to say what a session logged in Hevy was. */
export function SetTypeButtons({ workoutId }: { workoutId: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-1 text-xs">
      <span className="text-neutral-500">What was it?</span>
      {SESSION_TYPES.map((t) => (
        <button
          key={t}
          disabled={pending}
          onClick={() => start(() => setTypeAction(workoutId, t))}
          className="rounded-full border border-neutral-500/30 px-2 py-0.5 hover:border-blue-600 hover:text-blue-600 disabled:opacity-50"
        >
          {SESSION_LABELS[t]}
        </button>
      ))}
    </div>
  );
}
