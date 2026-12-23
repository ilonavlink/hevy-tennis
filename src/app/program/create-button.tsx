"use client";

import { useFormStatus } from "react-dom";

/** Disabled while saving, so a double tap can't create routines twice. */
export function CreateButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className="w-full rounded-full bg-blue-600 py-3 font-medium text-white hover:bg-blue-500 disabled:opacity-60"
    >
      {pending ? "Creating in Hevy…" : label}
    </button>
  );
}
