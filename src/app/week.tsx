import type { DayPlan, Tip } from "@/lib/advice";
import { addDays, WEEKDAY_NAMES, weekdayOf, type LoadSummary } from "@/lib/load";
import { addMatchAction, removeMatchAction } from "./actions";
import { PlanGrid } from "./plan-grid";

const ZONE: Record<LoadSummary["zone"], { label: string; className: string }> = {
  low: { label: "Lighter than usual", className: "bg-sky-500/15 text-sky-600" },
  steady: { label: "Steady", className: "bg-green-600/15 text-green-600" },
  rising: { label: "Climbing", className: "bg-amber-500/15 text-amber-600" },
  spike: { label: "Spike", className: "bg-red-600/15 text-red-600" },
  unknown: { label: "Not enough history yet", className: "bg-neutral-500/15 text-neutral-500" },
};

const TIP_ICON: Record<Tip["level"], string> = { good: "✅", info: "💡", warn: "⚠️" };

export function WeekSection({
  summary: s,
  plan,
  tips,
  tennisWeekdays,
  matches,
  today,
  empty,
}: {
  summary: LoadSummary;
  plan: DayPlan[];
  tips: Tip[];
  tennisWeekdays: number[];
  matches: { day: string; note: string | null }[];
  today: string;
  /** No workouts at all: leave out the chart and tips, keep the plan. */
  empty: boolean;
}) {
  const max = Math.max(1, ...s.days.map((d) => d.tennis + d.gym + d.other));
  const zone = ZONE[s.zone];

  return (
    <section className="space-y-5 rounded-xl border border-neutral-500/20 p-4">
      {!empty && (
        <>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold">Last 7 days</h2>
              <p className="text-sm text-neutral-500">
                {s.tennisSessions7} tennis ({s.tennisMinutes7} min) · {s.gymSessions7} gym
              </p>
            </div>
            <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-medium ${zone.className}`}>{zone.label}</span>
          </div>

          {/* Daily load bars */}
          <div>
            <div className="flex h-24 items-end gap-2">
              {s.days.map((d) => {
                const total = d.tennis + d.gym + d.other;
                const h = (v: number) => `${(v / max) * 100}%`;
                return (
                  <div key={d.day} className="flex h-full flex-1 flex-col justify-end" title={`Load ${total}`}>
                    <div className="bg-neutral-400" style={{ height: h(d.other) }} />
                    <div className="bg-blue-600" style={{ height: h(d.gym) }} />
                    <div className="rounded-t bg-lime-500" style={{ height: h(d.tennis) }} />
                  </div>
                );
              })}
            </div>
            <div className="mt-1 flex gap-2 text-center text-xs text-neutral-500">
              {s.days.map((d) => (
                <div key={d.day} className="flex-1">
                  {WEEKDAY_NAMES[weekdayOf(d.day)]}
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-neutral-500">
              <Legend color="bg-lime-500" label="Tennis" />
              <Legend color="bg-blue-600" label="Gym" />
              <Legend color="bg-neutral-400" label="Other" />
              <span className="ml-auto">
                {s.ratio != null
                  ? `Load ${s.acute} this week · ${s.chronic} weekly avg · ratio ${s.ratio.toFixed(2)}`
                  : `Load ${s.acute} this week`}
              </span>
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              Load = minutes × effort (1–10).
              {s.ratio == null && " After about 3 weeks of workouts we can compare it with your usual level."}
            </p>
          </div>

          {/* Tips */}
          <ul className="space-y-2">
            {tips.map((t) => (
              <li key={t.title} className="text-sm">
                <details>
                  <summary className="cursor-pointer list-none">
                    <span className="mr-1">{TIP_ICON[t.level]}</span>
                    <span className="font-medium">{t.title}</span>
                    <span className="ml-1 text-neutral-400">· why?</span>
                  </summary>
                  <p className="mt-1 pl-6 text-neutral-500">{t.why}</p>
                </details>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Next 7 days */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Next 7 days</h3>
        <PlanGrid plan={plan} />
        <p className="text-xs text-neutral-500">
          {tennisWeekdays.length
            ? `Usual tennis days, from your history: ${tennisWeekdays.map((d) => WEEKDAY_NAMES[d]).join(", ")}. `
            : "We learn your usual tennis days after a few weeks of play. Until then, add your matches below. "}
          Outlined = best gym days, faded = also possible.
        </p>
      </div>

      {/* Match calendar */}
      <div id="matches" className="space-y-2">
        <h3 className="text-sm font-semibold">Upcoming matches</h3>
        {matches.length > 0 && (
          <ul className="space-y-1 text-sm">
            {matches.map((m) => (
              <li key={m.day} className="flex items-center justify-between gap-2">
                <span>
                  🏆 {WEEKDAY_NAMES[weekdayOf(m.day)]} {formatDay(m.day)}
                  {m.note && <span className="text-neutral-500"> · {m.note}</span>}
                </span>
                <form action={removeMatchAction.bind(null, m.day)}>
                  <button className="text-xs text-neutral-500 underline">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={addMatchAction} className="flex flex-wrap items-center gap-2 text-sm">
          <input
            type="date"
            name="day"
            required
            min={today}
            max={addDays(today, 365)}
            className="rounded-lg border border-neutral-500/30 bg-transparent px-2 py-1"
          />
          <input
            name="note"
            placeholder="vs Sam, league…"
            maxLength={100}
            className="min-w-0 flex-1 basis-40 rounded-lg border border-neutral-500/30 bg-transparent px-2 py-1"
          />
          <button className="rounded-full border border-blue-600 px-3 py-1 text-blue-600">Add match</button>
        </form>
        <p className="text-xs text-neutral-500">Matches shape the plan: heavy legs stay 48 h away from them.</p>
      </div>
    </section>
  );
}

function formatDay(day: string) {
  const [, m, d] = day.split("-").map(Number);
  return `${d} ${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][m - 1]}`;
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className={`inline-block h-2 w-2 rounded-sm ${color}`} /> {label}
    </span>
  );
}
