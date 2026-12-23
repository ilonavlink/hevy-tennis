import { describeSets, type Pick } from "@/lib/program";

export function PickRow({ pick }: { pick: Pick }) {
  const { slot, exercise, substitute, workouts, weightKg } = pick;
  const origin = !exercise
    ? "Not in Hevy's list, will be skipped"
    : workouts > 0
      ? `You did it in ${workouts} workout${workouts === 1 ? "" : "s"}`
      : substitute
        ? `Not in your recent workouts · closest match for ${slot.name.toLowerCase()}`
        : "Not in your recent workouts";
  return (
    <li className="flex items-start justify-between gap-3 py-2">
      <div>
        <div className={exercise ? "" : "text-neutral-500 line-through"}>{exercise?.title ?? slot.name}</div>
        <div className="text-xs text-neutral-500">{slot.why}</div>
        <div className={`text-xs ${workouts > 0 ? "text-green-600" : "text-neutral-500"}`}>{origin}</div>
      </div>
      {exercise && (
        <div className="shrink-0 text-right text-neutral-500">
          {describeSets(pick)}
          {weightKg != null && <div className="text-xs">last {Math.round(weightKg * 10) / 10} kg</div>}
        </div>
      )}
    </li>
  );
}
