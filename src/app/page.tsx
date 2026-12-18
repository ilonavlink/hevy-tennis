import Link from "next/link";
import { Suspense } from "react";
import { requireAccessToken } from "@/lib/auth";
import { isConfigured } from "@/lib/env";
import { getWorkouts, HevyError } from "@/lib/hevy";
import { getSession, isLoggedIn } from "@/lib/session";

const ERRORS: Record<string, string> = {
  access_denied: "You declined access in Hevy. Connect again whenever you're ready.",
  invalid_state: "The login link expired or was opened twice. Please try again.",
  token_exchange_failed: "Hevy didn't accept the login. Check the client ID, secret and redirect URI.",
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
  const { error } = await searchParams;

  if (!isConfigured()) {
    return (
      <Shell>
        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          Not configured yet: fill in <code>HEVY_CLIENT_ID</code> and <code>HEVY_CLIENT_SECRET</code> in{" "}
          <code>.env.local</code>, then restart <code>npm run dev</code>.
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
        <p className="text-neutral-500">
          Log your tennis next to your lifts, and get gym advice that knows when your next match is.
        </p>
        <a
          href="/api/auth/login"
          className="inline-block rounded-full bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-500"
        >
          Connect with Hevy
        </a>
      </Shell>
    );
  }

  const token = await requireAccessToken("/");
  let workouts: Awaited<ReturnType<typeof getWorkouts>>["workouts"] = [];
  let apiError: string | null = null;
  try {
    workouts = (await getWorkouts(token, 1, 5)).workouts;
  } catch (e) {
    apiError = e instanceof HevyError ? `${e.message}: ${e.body}` : String(e);
  }

  return (
    <Shell>
      {errorText && <ErrorBox text={errorText} />}
      <div className="flex items-center justify-between">
        <p>
          Connected as <strong>{session.username ?? "Hevy user"}</strong>
        </p>
        <form action="/api/auth/logout" method="post">
          <button className="text-sm text-neutral-500 underline">Disconnect</button>
        </form>
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">Latest workouts</h2>
        {apiError && <ErrorBox text={apiError} />}
        {!apiError && workouts.length === 0 && <p className="text-neutral-500">No workouts yet.</p>}
        <ul className="divide-y divide-neutral-500/20 rounded-lg border border-neutral-500/20">
          {workouts.map((w) => (
            <li key={w.id} className="p-3">
              <div className="font-medium">{w.title}</div>
              <div className="text-sm text-neutral-500">
                {new Date(w.start_time).toLocaleDateString("en-GB", { dateStyle: "medium" })} ·{" "}
                {Math.round((+new Date(w.end_time) - +new Date(w.start_time)) / 60000)} min ·{" "}
                {w.exercises.map((x) => x.title).join(", ")}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <Link href="/explore" className="text-sm text-blue-600 underline">
        Developer: explore exercise templates →
      </Link>
    </Shell>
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
