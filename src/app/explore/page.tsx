import Link from "next/link";
import { Suspense } from "react";
import { requireAccessToken } from "@/lib/auth";
import { getAllExerciseTemplates, HevyError, type ExerciseTemplate } from "@/lib/hevy";
import { findTennisTemplate, isRacketTemplate } from "@/lib/tennis";
import { createTennisExercise } from "./actions";

// Developer page for stage 0: what does this Hevy account already have, and
// what would we need to create? Nothing here writes to Hevy unless the
// button is pressed.
export default function Explore(props: PageProps<"/explore">) {
  return (
    <Suspense fallback={<main className="p-6 text-sm text-neutral-500">Loading templates…</main>}>
      <ExploreContent {...props} />
    </Suspense>
  );
}

async function ExploreContent({ searchParams }: PageProps<"/explore">) {
  const { created, createError } = await searchParams;
  const token = await requireAccessToken("/explore");

  let templates: ExerciseTemplate[] = [];
  let apiError: string | null = null;
  try {
    templates = await getAllExerciseTemplates(token);
  } catch (e) {
    apiError = e instanceof HevyError ? `${e.message}: ${e.body}` : String(e);
  }

  const custom = templates.filter((t) => t.is_custom);
  const racket = templates.filter(isRacketTemplate);
  const cardio = templates.filter((t) => t.primary_muscle_group === "cardio" && !isRacketTemplate(t));
  const tennis = findTennisTemplate(templates);
  const typeCounts = Object.entries(
    templates.reduce<Record<string, number>>((acc, t) => ((acc[t.type] = (acc[t.type] ?? 0) + 1), acc), {}),
  ).sort((a, b) => b[1] - a[1]);

  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 p-6 text-sm">
      <Link href="/" className="text-blue-600 underline">
        ← Home
      </Link>
      <h1 className="text-2xl font-bold">Explore exercise templates</h1>
      {apiError && <p className="rounded bg-red-500/10 p-3 break-words">{apiError}</p>}
      {created && <p className="rounded bg-green-500/10 p-3">Created the Tennis exercise ✔</p>}
      {typeof createError === "string" && (
        <p className="rounded bg-red-500/10 p-3 break-words">Couldn&apos;t create: {createError}</p>
      )}

      <Section title="Summary">
        <ul className="list-disc pl-5">
          <li>{templates.length} templates on this account</li>
          <li>{custom.length} custom (free accounts can have 7)</li>
          <li>Tennis exercise to use: {tennis ? `${tennis.title} (${tennis.is_custom ? "custom" : "built-in"}, type ${tennis.type}, id ${tennis.id})` : "none yet"}</li>
          <li>Exercise types: {typeCounts.map(([t, n]) => `${t} ${n}`).join(", ")}</li>
        </ul>
      </Section>

      {!tennis && (
        <form action={createTennisExercise}>
          <button className="rounded-full bg-blue-600 px-5 py-2 font-medium text-white hover:bg-blue-500">
            Create custom &quot;Tennis&quot; exercise (duration) in my Hevy
          </button>
        </form>
      )}

      <TemplateList title="Racket sports" items={racket} />
      <TemplateList title="Custom exercises" items={custom} />
      <TemplateList title="Other cardio" items={cardio} />
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function TemplateList({ title, items }: { title: string; items: ExerciseTemplate[] }) {
  return (
    <Section title={`${title} (${items.length})`}>
      {items.length === 0 ? (
        <p className="text-neutral-500">None</p>
      ) : (
        <table className="w-full text-left">
          <tbody>
            {items.map((t) => (
              <tr key={t.id} className="border-t border-neutral-500/20">
                <td className="py-1 pr-2">{t.title}</td>
                <td className="pr-2 text-neutral-500">{t.type}</td>
                <td className="pr-2 text-neutral-500">{t.primary_muscle_group}</td>
                <td className="font-mono text-xs text-neutral-500">{t.id}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Section>
  );
}
