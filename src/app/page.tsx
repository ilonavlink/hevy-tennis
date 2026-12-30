import Link from "next/link";
import { after } from "next/server";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { isConfigured } from "@/lib/env";
import { HevyError } from "@/lib/hevy";
import { loadActivities, userTimeZone } from "@/lib/activities";
import { planWeek, tips } from "@/lib/advice";
import { dayKey, summarize, usualTennisWeekdays } from "@/lib/load";
import { syncRoutinesQuietly } from "@/lib/routines";
import { tennisSessionFrom, type TennisSession } from "@/lib/tennis";
import { getMatches, getSessionTypes, setUserTimeZone } from "@/lib/users";
import { Landing } from "./landing";
import { SetTypeButtons } from "./session-type";
import { StartHere } from "./start-here";
import { WeekSection } from "./week";
import { formatSets, SESSION_LABELS } from "@/lib/tennis-format";
import { getSession, isLoggedIn } from "@/lib/session";

const ERRORS: Record<string, string> = {
  access_denied: "You declined access in Hevy. Connect again whenever you're ready.",
  invalid_state: "One more tap: Hevy brought you back to a different browser than the one you started in. Tap Connect with Hevy again here to finish. If that doesn't help, open this page in a regular (not private) Safari or Chrome tab.",
  token_exchange_failed: "Hevy didn't complete the login. Please try again in a minute.",
  session_expired: "Your Hevy connection expired. Please connect again.",
};

export default function Home(props: PageProps<"/">) {
  return (
    <Suspense fallback={<Shell><p className="text-neutral-500">Loading…</p></Shell>}>
      <HomeContent {...props} />
    </Suspense>
  );
}

async function HomeContent({ searchParams }: PageProps<"/">) {
  const { error, logged, photosFailed } = await searchParams;

  if (!isConfigured()) {
    return (
      <Shell>
        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          Not configured yet: fill in <code>HEVY_CLIENT_ID</code>, <code>HEVY_CLIENT_SECRET</code> and{" "}
          <code>DATABASE_URL</code> in <code>.env.local</code>, run <code>npm run db:migrate</code>, then restart{" "}
          <code>npm run dev</code>.
        </p>
      </Shell>
    );
  }

  const session = await getSession();
  const errorText = typeof error === "string" ? (ERRORS[error] ?? `Error: ${error}`) : null;

  if (!isLoggedIn(session)) {
    return (
      <Shell>
        {errorText && <ErrorBox text={errorText} />}
        <Landing />
      </Shell>
    );
  }

  const { userId, token } = await requireUser();
  const tz = await userTimeZone();
  const today = dayKey(new Date(), tz);
  const [types, upcoming] = await Promise.all([
    getSessionTypes(userId),
    getMatches(userId, today),
    setUserTimeZone(userId, tz), // webhooks need it when no browser is around
  ]);
  // A match can come within 48 h without anything being saved: check on visits too.
  after(() => syncRoutinesQuietly(userId, async () => token));
  let data: Awaited<ReturnType<typeof loadActivities>> = { workouts: [], activities: [] };
  let apiError = false;
  try {
    data = await loadActivities(token, tz, types);
  } catch (e) {
    apiError = true;
    console.error("Loading workouts failed", e instanceof HevyError ? `${e.message}: ${e.body}` : e);
  }
  const tennis = data.workouts
    .map((w) => tennisSessionFrom(w, types.get(w.id)))
    .filter((t): t is TennisSession => t !== null)
    .slice(0, 10);
  const tennisIds = new Set(data.activities.filter((a) => a.kind === "tennis").map((a) => a.id));
  const other = data.workouts.filter((w) => !tennisIds.has(w.id)).slice(0, 5);

  const empty = data.workouts.length === 0;
  const summary = summarize(data.activities, today);
  const tennisWeekdays = usualTennisWeekdays(data.activities, today);
  const matches = upcoming.map((m) => m.day);
  const todays = data.activities.filter((a) => a.day === today);
  const doneToday = {
    tennis: todays.some((a) => a.kind === "tennis"),
    match: todays.some((a) => a.tennisType === "match"),
    gym: todays.some((a) => a.kind === "gym"),
  };
  const plan = planWeek({ today, matches, tennisWeekdays, doneToday });
  const advice = tips(summary, plan, matches);
  const fmt = (iso: string) => formatDate(iso, tz);

  return (
    <Shell>
      {/* Login started in another browser, but this one is already connected: nothing to fix. */}
      {errorText && error !== "invalid_state" && <ErrorBox text={errorText} />}
      {typeof logged === "string" && (
        <p className="rounded-lg border border-green-500/40 bg-green-500/10 p-3 text-sm">
          ✔ {logged} saved to Hevy. You&apos;ll find it on your Hevy profile; it may not show up in the Home feed.
        </p>
      )}
      {typeof photosFailed === "string" && (
        <ErrorBox text="Some photos didn't upload. The session itself is saved: you can add them to the workout in Hevy." />
      )}
      <div className="flex items-center justify-between">
        <p>
          Connected as <strong>{session.username ?? "Hevy user"}</strong>
        </p>
        <form action="/api/auth/logout" method="post">
          <button className="text-sm text-neutral-500 underline">Disconnect</button>
        </form>
      </div>

      <Link
        href="/log"
        className="block rounded-full bg-blue-600 py-3 text-center font-medium text-white hover:bg-blue-500"
      >
        + Log tennis
      </Link>
      <Link
        href="/program"
        className="block rounded-full border border-blue-600 py-3 text-center font-medium text-blue-600 hover:bg-blue-600/10"
      >
        Gym routines for tennis
      </Link>

      {apiError && (
        <ErrorBox text="Couldn't load your workouts from Hevy. Please reload the page in a minute. Nothing in Hevy was changed." />
      )}
      {!apiError && empty && <StartHere />}
      {!apiError && (
        <WeekSection
          summary={summary}
          plan={plan}
          tips={advice}
          tennisWeekdays={tennisWeekdays}
          matches={upcoming}
          today={today}
          empty={empty}
        />
      )}

      {!apiError && !empty && (
        <section className="space-y-2">
          <h2 className="font-semibold">Recent tennis</h2>
          {tennis.length === 0 ? (
            <p className="text-sm text-neutral-500">
              No tennis in the last 8 weeks. Log a session here, or in Hevy with an exercise called “Tennis”.
            </p>
          ) : (
            <ul className="divide-y divide-neutral-500/20 rounded-lg border border-neutral-500/20">
              {tennis.map((t) => (
                <TennisRow key={t.workoutId} s={t} fmt={fmt} />
              ))}
            </ul>
          )}
        </section>
      )}

      {other.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Other workouts</h2>
          <ul className="divide-y divide-neutral-500/20 rounded-lg border border-neutral-500/20 text-sm">
            {other.map((w) => (
              <li key={w.id} className="p-3">
                <div className="font-medium">{w.title}</div>
                <div className="text-neutral-500">
                  {fmt(w.start_time)} ·{" "}
                  {Math.round((+new Date(w.end_time) - +new Date(w.start_time)) / 60000)} min ·{" "}
                  {w.exercises.map((x) => x.title).join(", ")}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Shell>
  );
}

function formatDate(iso: string, timeZone: string) {
  return new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone });
}

function TennisRow({ s, fmt }: { s: TennisSession; fmt: (iso: string) => string }) {
  const facts = [
    `${s.durationMin} min`,
    s.effort != null ? `effort ${s.effort}/10` : null,
    s.sets.length ? formatSets(s.sets) : null,
    s.aces != null ? `${s.aces} aces` : null,
    s.doubleFaults != null ? `${s.doubleFaults} DF` : null,
  ].filter(Boolean);
  return (
    <li className="space-y-1 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{s.title}</span>
        <span className="shrink-0 text-xs text-neutral-500">{fmt(s.start)}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span
          className={`rounded-full px-2 py-0.5 text-xs ${
            s.type ? "bg-blue-600/15 text-blue-600" : "bg-neutral-500/15 text-neutral-500"
          }`}
        >
          {s.type ? SESSION_LABELS[s.type] : "Type not set"}
        </span>
        {s.result && (
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              s.result === "won" ? "bg-green-600/15 text-green-600" : "bg-red-600/15 text-red-600"
            }`}
          >
            {s.result === "won" ? "Won" : "Lost"}
          </span>
        )}
        <span className="text-neutral-500">{facts.join(" · ")}</span>
      </div>
      {s.notes && <p className="line-clamp-2 text-sm text-neutral-500">{s.notes}</p>}
      {s.photos.length > 0 && (
        <div className="flex gap-2">
          {s.photos.map((url, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- already resized by Hevy
            <img
              key={url}
              src={url}
              alt={`${s.title}, photo ${i + 1}`}
              loading="lazy"
              className="h-20 w-20 rounded-lg object-cover"
            />
          ))}
        </div>
      )}
      {!s.type && <SetTypeButtons workoutId={s.workoutId} />}
      {s.type && s.source === "hevy" && (
        // The key closes the panel once a new type is saved.
        <details key={s.type} className="text-xs text-neutral-500">
          <summary className="cursor-pointer">Change type</summary>
          <div className="pt-1">
            <SetTypeButtons workoutId={s.workoutId} />
          </div>
        </details>
      )}
      <div className="text-xs text-neutral-400">
        {s.source === "app" ? "Logged with Court & Gym" : "Logged in Hevy"}
      </div>
    </li>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-6 p-6">
      <h1 className="text-2xl font-bold">🎾 Court &amp; Gym</h1>
      {children}
    </main>
  );
}

function ErrorBox({ text }: { text: string }) {
  return (
    <p className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm break-words">{text}</p>
  );
}
