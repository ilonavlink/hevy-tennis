import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getAllExerciseTemplates, getAllRoutines, getIsPro, HevyError } from "@/lib/hevy";
import { describeSets, FOLDER_TITLE, pickExercises, ROUTINES } from "@/lib/program";
import { getSavedRoutines } from "@/lib/routines";
import { createRoutinesAction } from "./actions";
import { CreateButton } from "./create-button";
import { FREE_ROUTINES, PlanSpots } from "./spots";
import { WhyThisWay } from "./why";

const STATUS: Record<string, { ok: boolean; text: string }> = {
  created: { ok: true, text: `Created in Hevy. Open Workout → Routines → ${FOLDER_TITLE}.` },
  existed: { ok: true, text: "Your routines are already in Hevy, nothing was changed." },
  partial: { ok: false, text: "Created one routine. The other didn't fit in Hevy's free plan." },
  limit: { ok: false, text: "Hevy says there's no room for another routine. Delete one in the Hevy app, then try again." },
  failed: { ok: false, text: "Something went wrong while creating the routines. Check Hevy before trying again." },
};

export default function ProgramPage(props: PageProps<"/program">) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-6 p-6">
      <Link href="/" className="text-sm text-blue-600 underline">
        ← Back
      </Link>
      <h1 className="text-2xl font-bold">Gym routines for tennis</h1>
      <Suspense fallback={<p className="text-neutral-500">Loading…</p>}>
        <Program {...props} />
      </Suspense>
      <WhyThisWay />
      <p className="text-xs text-neutral-500">General training guidance, not medical advice. Skip anything that hurts.</p>
    </main>
  );
}

async function Program({ searchParams }: PageProps<"/program">) {
  const { status } = await searchParams;
  const { userId, token } = await requireUser();
  const message = typeof status === "string" ? STATUS[status] : undefined;

  let loaded;
  try {
    loaded = await Promise.all([
      getAllExerciseTemplates(token),
      getAllRoutines(token),
      getSavedRoutines(userId),
      getIsPro(token),
    ]);
  } catch (e) {
    if (!(e instanceof HevyError)) throw e;
    return <Note ok={false} text={`Couldn't load your exercises from Hevy (${e.status}). Please try again.`} />;
  }
  const [templates, routines, saved, isPro] = loaded;

  const programs = ROUTINES.map((def) => {
    const mine = saved.find((s) => s.kind === def.kind);
    const inHevy = routines.some((r) => r.id === mine?.routine_id || r.title === def.title);
    return { def, picks: pickExercises(def, templates), inHevy, saved: inHevy ? mine : undefined };
  });
  const missing = programs.filter((p) => !p.inHevy).length;
  const room = isPro ? Infinity : FREE_ROUTINES - routines.length;
  // Without knowing the plan, let people try: Hevy refuses safely if it is full.
  const canCreate = room > 0 || isPro === null;
  const createBoth = missing === ROUTINES.length && room >= missing;

  return (
    <>
      {message && <Note {...message} />}
      <p className="text-sm text-neutral-500">
        Two routines for your Hevy, in a folder called {FOLDER_TITLE}. Weights are up to you. When a match is within 48
        hours, the full routine drops the jumps and split squats, and gets them back afterwards. If you add, remove or
        reorder exercises in Hevy, it&apos;s yours and stays as you left it.
      </p>

      {missing > 0 && <PlanSpots isPro={isPro} routines={routines} missing={missing} />}

      {programs.map(({ def, picks, inHevy, saved }) => (
        <section key={def.kind} className="space-y-3 rounded-lg border border-neutral-500/20 p-4">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-semibold">{def.title}</h2>
            {inHevy && (
              <span className="shrink-0 rounded-full bg-green-600/15 px-2 py-0.5 text-xs text-green-600">
                {saved?.paused ? "In Hevy, edited by you" : saved?.mode === "light" ? "In Hevy, light for your match" : "In Hevy"}
              </span>
            )}
          </div>
          <p className="text-sm text-neutral-500">{def.about}</p>
          <ul className="divide-y divide-neutral-500/20 text-sm">
            {picks.map((p) => (
              <li key={p.slot.name} className="flex items-start justify-between gap-3 py-2">
                <div>
                  <div className={p.exercise ? "" : "text-neutral-500 line-through"}>{p.exercise?.title ?? p.slot.name}</div>
                  <div className="text-xs text-neutral-500">
                    {!p.exercise
                      ? "Not in Hevy's list, will be skipped"
                      : p.substitute
                        ? `${p.slot.why} · closest match for ${p.slot.name.toLowerCase()}`
                        : p.slot.why}
                  </div>
                </div>
                {p.exercise && <span className="shrink-0 text-neutral-500">{describeSets(p)}</span>}
              </li>
            ))}
          </ul>
          {!inHevy && !createBoth && canCreate && (
            <form action={createRoutinesAction}>
              <input type="hidden" name="kind" value={def.kind} />
              <CreateButton label="Create this one in my Hevy" />
            </form>
          )}
        </section>
      ))}

      {createBoth && (
        <form action={createRoutinesAction}>
          <CreateButton label="Create both in my Hevy" />
        </form>
      )}
    </>
  );
}

function Note({ ok, text }: { ok: boolean; text: string }) {
  return (
    <p
      role="status"
      className={`rounded-lg border p-3 text-sm ${ok ? "border-green-500/40 bg-green-500/10" : "border-amber-500/40 bg-amber-500/10"}`}
    >
      {text}
    </p>
  );
}
