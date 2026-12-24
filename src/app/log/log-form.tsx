"use client";

import { useActionState, useState } from "react";
import { SESSION_LABELS, SESSION_TYPES, type SessionType } from "@/lib/tennis-format";
import { PhotoInput, type Photo } from "./photo-input";
import { draftsToSets, EMPTY_SET, ScoreInput, type SetDraft } from "./score-input";
import { logTennis, type LogState } from "./actions";

const DURATIONS = [45, 60, 90, 120];
const EFFORT_WORDS: Record<number, string> = {
  1: "Very easy",
  2: "Easy",
  3: "Easy",
  4: "Moderate",
  5: "Moderate",
  6: "Somewhat hard",
  7: "Hard",
  8: "Very hard",
  9: "Very hard",
  10: "All out",
};

/** "2026-12-18T19:30" for a datetime-local input, in the browser's time zone. */
function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function LogForm() {
  const [state, formAction, pending] = useActionState<LogState, FormData>(logTennis, {});
  const v = state.values ?? {};
  const [type, setType] = useState<SessionType>((v.type as SessionType) ?? "match");
  const [minutes, setMinutes] = useState(v.minutes ?? "90");
  const [effort, setEffort] = useState(Number(v.effort ?? 6));
  const [endedNow, setEndedNow] = useState(v.when !== "custom");
  const [endedAt, setEndedAt] = useState(v.endedAt ?? "");

  const [sets, setSets] = useState<SetDraft[]>([EMPTY_SET]);
  const [photos, setPhotos] = useState<Photo[]>([]);

  // The browser knows the local time zone; the server doesn't.
  function submit(form: FormData) {
    const end = endedNow || !endedAt ? new Date() : new Date(endedAt);
    form.set("endIso", end.toISOString());
    // Half-filled rows are sent as "null", which the server explains.
    form.set("sets", JSON.stringify(draftsToSets(sets)));
    photos.forEach((p, i) => form.append("photos", p.blob, `photo-${i + 1}.jpg`));
    formAction(form);
  }

  return (
    <form action={submit} className="space-y-6">
      <Field label="Session">
        <div className="grid grid-cols-4 gap-2">
          {SESSION_TYPES.map((t) => (
            <label
              key={t}
              className={`cursor-pointer rounded-lg border py-2 text-center text-sm ${
                type === t ? "border-blue-600 bg-blue-600 text-white" : "border-neutral-500/30"
              }`}
            >
              <input
                type="radio"
                name="type"
                value={t}
                checked={type === t}
                onChange={() => setType(t)}
                className="sr-only"
              />
              {SESSION_LABELS[t]}
            </label>
          ))}
        </div>
      </Field>

      <Field label="Duration (minutes)">
        <div className="flex flex-wrap items-center gap-2">
          {DURATIONS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setMinutes(String(d))}
              className={`rounded-full border px-3 py-1 text-sm ${
                minutes === String(d) ? "border-blue-600 text-blue-600" : "border-neutral-500/30"
              }`}
            >
              {d}
            </button>
          ))}
          <input
            name="minutes"
            type="number"
            inputMode="numeric"
            min={5}
            max={600}
            required
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            className="w-20 rounded-lg border border-neutral-500/30 bg-transparent px-2 py-1"
          />
        </div>
      </Field>

      <Field label="When did it end?">
        <input type="hidden" name="when" value={endedNow ? "now" : "custom"} />
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-1">
            <input type="radio" checked={endedNow} onChange={() => setEndedNow(true)} /> Just now
          </label>
          <label className="flex items-center gap-1">
            <input
              type="radio"
              checked={!endedNow}
              onChange={() => {
                setEndedNow(false);
                if (!endedAt) setEndedAt(toLocalInput(new Date()));
              }}
            />{" "}
            Earlier
          </label>
          {!endedNow && (
            <input
              type="datetime-local"
              name="endedAt"
              value={endedAt}
              onChange={(e) => setEndedAt(e.target.value)}
              className="rounded-lg border border-neutral-500/30 bg-transparent px-2 py-1"
            />
          )}
        </div>
      </Field>

      <Field label={`Effort: ${effort}/10 · ${EFFORT_WORDS[effort]}`}>
        <input
          type="range"
          name="effort"
          min={1}
          max={10}
          value={effort}
          onChange={(e) => setEffort(Number(e.target.value))}
          className="w-full"
        />
      </Field>

      {type === "match" && (
        <>
          <Field label="Score (games in each set)">
            <ScoreInput sets={sets} onChange={setSets} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Aces">
              <input
                name="aces"
                type="number"
                inputMode="numeric"
                min={0}
                defaultValue={v.aces}
                className="w-full rounded-lg border border-neutral-500/30 bg-transparent px-3 py-2"
              />
            </Field>
            <Field label="Double faults">
              <input
                name="doubleFaults"
                type="number"
                inputMode="numeric"
                min={0}
                defaultValue={v.doubleFaults}
                className="w-full rounded-lg border border-neutral-500/30 bg-transparent px-3 py-2"
              />
            </Field>
          </div>
        </>
      )}

      <Field label="Notes (optional)">
        <textarea
          name="notes"
          rows={3}
          defaultValue={v.notes}
          placeholder="Windy, second serve felt better…"
          className="w-full rounded-lg border border-neutral-500/30 bg-transparent px-3 py-2"
        />
      </Field>

      <Field label="Photos (optional, up to 3)">
        <PhotoInput photos={photos} onChange={setPhotos} />
      </Field>

      <details className="text-sm">
        <summary className="cursor-pointer text-neutral-500">More options</summary>
        <div className="mt-3 space-y-3">
          <Field label="Workout title in Hevy">
            <input
              name="title"
              defaultValue={v.title}
              placeholder="Tennis match"
              className="w-full rounded-lg border border-neutral-500/30 bg-transparent px-3 py-2"
            />
          </Field>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="private" defaultChecked={v.private === "on"} /> Hide from my
            Hevy followers
          </label>
          <p className="text-xs text-neutral-500">
            Sessions saved here go to your Hevy profile, but Hevy may not show them in the Home feed. If the feed matters
            to you, log the session in Hevy instead: we&apos;ll pick it up from there.
          </p>
        </div>
      </details>

      {state.error && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm">
          {state.error}
        </p>
      )}

      <button
        disabled={pending}
        className="w-full rounded-full bg-blue-600 py-3 font-medium text-white hover:bg-blue-500 disabled:opacity-60"
      >
        {pending ? "Saving to Hevy…" : "Save to Hevy"}
      </button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="text-sm font-medium">{label}</div>
      {children}
    </div>
  );
}
