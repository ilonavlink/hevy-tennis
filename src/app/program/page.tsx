import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getAllExerciseTemplates, getAllRoutines, getIsPro, getLatestWorkouts, HevyError } from "@/lib/hevy";
import { daysSinceWeights, describeSaved, FOLDER_TITLE, pickExercises, readHistory, ROUTINES, toLight } from "@/lib/program";
import { getSavedRoutines } from "@/lib/routines";
import { createRoutinesAction } from "./actions";
import { CreateButton } from "./create-button";
import { PickRow } from "./pick-row";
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
      getLatestWorkouts(token),
    ]);
  } catch (e) {
    if (!(e instanceof HevyError)) throw e;
    return <Note ok={false} text={`Couldn't load your exercises from Hevy (${e.status}). Please try again.`} />;
  }
  const [templates, routines, saved, isPro, workouts] = loaded;
  const history = readHistory(workouts);
  const titles = new Map(templates.map((t) => [t.id, t.title]));
  const away = daysSinceWeights(workouts);

  const programs = ROUTINES.map((def) => {
    const mine = saved.find((s) => s.kind === def.kind);
    const inHevy = routines.some((r) => r.id === mine?.routine_id || r.title === def.title);
    return { def, picks: pickExercises(def, templates, history), inHevy, saved: inHevy ? mine : undefined };
  });
  const knownCount = new Set(programs.flatMap((p) => p.picks).filter((p) => p.workouts > 0).map((p) => p.exercise!.id)).size;
  const missing = programs.filter((p) => !p.inHevy).length;
  const room = isPro ? Infinity : FREE_ROUTINES - routines.length;
  // Without knowing the plan, let people try: Hevy refuses safely if it is full.
  const canCreate = room > 0 || isPro === null;
  const createBoth = missing === ROUTINES.length && room >= missing;

  return (
    <>
      {message && <Note {...message} />}
      <p className="text-sm text-neutral-500">
        Two routines for your Hevy, in a folder called {FOLDER_TITLE}. Tennis decides the
        movements, and your Hevy history decides the exercises: if you already do one that fits, we use it. When a match is within 48
        hours, the full routine drops the jumps and split squats, and gets them back afterwards. If you add, remove or
        reorder exercises in Hevy, it&apos;s yours and stays as you left it.
      </p>

      {missing > 0 && (
        <p className="rounded-lg border border-neutral-500/20 p-3 text-sm">
          {knownCount > 0
            ? `From your last ${workouts.length} workouts: ${knownCount} exercise${knownCount === 1 ? "" : "s"} you already do. `
            : "We found no matching gym exercises in your recent workouts, so these are our tennis defaults. Weights are left empty: start light. "}
          {away != null && away >= 14 && `Your last session with weights was ${away} days ago, so start lighter than last time.`}
        </p>
      )}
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
            {saved
              ? (saved.mode === "light" ? toLight(saved.snapshot) : saved.snapshot.exercises).map((x) => (
                  <li key={x.exercise_template_id} className="flex items-start justify-between gap-3 py-2">
                    <span>{titles.get(x.exercise_template_id) ?? "Exercise"}</span>
                    <span className="shrink-0 text-neutral-500">{describeSaved(x)}</span>
                  </li>
                ))
              : picks.map((p) => <PickRow key={p.slot.name} pick={p} />)}
          </ul>
          {saved?.mode === "light" && !saved.paused && (
            <p className="text-xs text-neutral-500">Jumps and split squats are out for now. They come back after the match.</p>
          )}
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
