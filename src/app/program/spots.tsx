export const FREE_ROUTINES = 4;

/** What fits: Hevy's free plan has 4 routine spots, Pro has no limit. */
export function PlanSpots({ isPro, routines, missing }: { isPro: boolean | null; routines: { id: string; title: string }[]; missing: number }) {
  if (isPro) {
    return (
      <p className="flex items-center gap-2 text-sm text-neutral-500">
        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-600">Hevy Pro</span>
        No routine limit.
      </p>
    );
  }
  const used = Math.min(routines.length, FREE_ROUTINES);
  const free = FREE_ROUTINES - used;
  return (
    <section className="space-y-3 rounded-lg border border-neutral-500/20 p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">
          {used} of {FREE_ROUTINES} routine spots used
        </h2>
        <span className="shrink-0 rounded-full bg-neutral-500/15 px-2 py-0.5 text-xs text-neutral-500">{isPro === null ? "Free plan limit" : "Hevy Free"}</span>
      </div>
      <div className="flex gap-1" aria-hidden>
        {Array.from({ length: FREE_ROUTINES }, (_, i) => (
          <span key={i} className={`h-2 flex-1 rounded-full ${i < used ? "bg-blue-600" : "bg-neutral-500/20"}`} />
        ))}
      </div>
      {free < missing && (
        <>
          <p>
            {free === 0
              ? isPro === null
                ? "That's all the free plan allows. With Hevy Pro you can still create more."
                : "There's no room for a new routine yet."
              : "There's room for one. We suggest Full gym: it gets lighter before matches by itself."}
          </p>
          <details open={free === 0}>
            <summary className="cursor-pointer text-neutral-500">Your routines, and how to make room</summary>
            <ul className="list-disc py-2 pl-5">
              {routines.map((r) => (
                <li key={r.id}>{r.title}</li>
              ))}
            </ul>
            <p className="text-neutral-500">
              Hevy doesn&apos;t let other apps delete routines. Delete one you no longer use in the Hevy app, then{" "}
              <a href="/program" className="text-blue-600 underline">
                check again
              </a>
              . Or get{" "}
              <a href="https://hevy.com/plans" target="_blank" rel="noreferrer" className="text-blue-600 underline">
                Hevy Pro
              </a>
              , which has no limit.
            </p>
          </details>
        </>
      )}
    </section>
  );
}
