import type { DayPlan } from "@/lib/advice";

const STYLE: Record<DayPlan["kind"], string> = {
  done: "bg-green-600/15 text-green-600",
  match: "bg-yellow-400/20 text-yellow-700 dark:text-yellow-300",
  tennis: "bg-lime-500/15 text-lime-700 dark:text-lime-300",
  "gym-full": "bg-blue-600/15 text-blue-600",
  "gym-upper": "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300",
  recovery: "bg-neutral-500/15 text-neutral-500",
  rest: "bg-neutral-500/15 text-neutral-500",
};

const SHORT: Record<Exclude<DayPlan["kind"], "done">, string> = {
  match: "🏆 Match",
  tennis: "🎾 Tennis",
  "gym-full": "🏋️ Full gym",
  "gym-upper": "💪 Light gym",
  recovery: "🧘 Recover",
  rest: "Rest",
};

export function PlanGrid({ plan }: { plan: DayPlan[] }) {
  return (
    <ul className="grid grid-cols-7 gap-1 text-center text-[10px] sm:text-xs">
      {plan.map((p) => (
        <li
          key={p.day}
          title={p.reason}
          className={`flex flex-col gap-1 rounded-lg px-0.5 py-1.5 ${STYLE[p.kind]} ${p.recommended ? "ring-2 ring-blue-600" : p.kind.startsWith("gym") ? "opacity-50" : ""}`}
        >
          <span className="font-semibold">{p.weekday}</span>
          <span className="leading-tight">{p.kind === "done" ? `✓ ${p.label}` : SHORT[p.kind]}</span>
        </li>
      ))}
    </ul>
  );
}
