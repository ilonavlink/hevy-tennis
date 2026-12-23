"use client";

import { setWinner, type SetScore } from "@/lib/tennis-format";

/** What is typed in the boxes, before it becomes a SetScore. */
export type SetDraft = { me: string; them: string; tiebreak: string };

export const EMPTY_SET: SetDraft = { me: "", them: "", tiebreak: "" };
const MAX_SETS = 5;

const isTiebreakSet = (s: SetDraft) =>
  (s.me === "7" && s.them === "6") || (s.me === "6" && s.them === "7");

/** Drops empty rows; returns null when a row has only one side filled in. */
export function draftsToSets(drafts: SetDraft[]): SetScore[] | null {
  const sets: SetScore[] = [];
  for (const d of drafts) {
    if (!d.me && !d.them) continue;
    if (!d.me || !d.them) return null;
    const set: SetScore = { me: Number(d.me), them: Number(d.them) };
    if (isTiebreakSet(d) && d.tiebreak) set.tiebreak = Number(d.tiebreak);
    sets.push(set);
  }
  return sets;
}

/** One row of boxes per set: my games, opponent's games. */
export function ScoreInput({ sets, onChange }: { sets: SetDraft[]; onChange: (sets: SetDraft[]) => void }) {
  const update = (i: number, field: keyof SetDraft, value: string) =>
    onChange(sets.map((s, j) => (j === i ? { ...s, [field]: value.replace(/\D/g, "").slice(0, 2) } : s)));

  const box = (i: number, field: keyof SetDraft, label: string) => (
    <input
      aria-label={`Set ${i + 1}: ${label}`}
      inputMode="numeric"
      autoComplete="off"
      value={sets[i][field]}
      onChange={(e) => update(i, field, e.target.value)}
      onFocus={(e) => e.target.select()}
      className="h-12 w-full rounded-lg border border-neutral-500/30 bg-transparent text-center text-lg"
    />
  );

  const complete = draftsToSets(sets);
  const result = complete?.length ? setWinner(complete) : null;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[3rem_1fr_1fr_2rem] items-center gap-2 text-center text-xs text-neutral-500">
        <span />
        <span>Me</span>
        <span>Opponent</span>
        <span />
      </div>
      {sets.map((s, i) => (
        <div key={i} className="space-y-2">
          <div className="grid grid-cols-[3rem_1fr_1fr_2rem] items-center gap-2">
            <span className="text-sm text-neutral-500">Set {i + 1}</span>
            {box(i, "me", "my games")}
            {box(i, "them", "opponent's games")}
            {sets.length > 1 ? (
              <button
                type="button"
                aria-label={`Remove set ${i + 1}`}
                onClick={() => onChange(sets.filter((_, j) => j !== i))}
                className="h-8 text-neutral-500 hover:text-red-600"
              >
                ✕
              </button>
            ) : (
              <span />
            )}
          </div>
          {isTiebreakSet(s) && (
            <div className="flex items-center justify-end gap-2 pr-10 text-xs text-neutral-500">
              Tiebreak: loser&apos;s points (optional)
              <span className="w-14">{box(i, "tiebreak", "tiebreak, loser's points")}</span>
            </div>
          )}
        </div>
      ))}
      <div className="flex items-center justify-between text-sm">
        {sets.length < MAX_SETS ? (
          <button type="button" onClick={() => onChange([...sets, EMPTY_SET])} className="text-blue-600">
            + Add set
          </button>
        ) : (
          <span />
        )}
        {result && (
          <span className={result === "won" ? "text-green-600" : "text-red-600"}>
            {result === "won" ? "You won" : "You lost"}
          </span>
        )}
      </div>
    </div>
  );
}
