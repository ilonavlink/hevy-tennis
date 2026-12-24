import { planWeek } from "@/lib/advice";
import { PlanGrid } from "./plan-grid";

const FEATURES = [
  {
    icon: "🎾",
    title: "Log tennis to Hevy",
    text: "Match, practice, lesson or serves, with the score, effort and photos. Tennis you log in Hevy itself shows up here too.",
  },
  {
    icon: "📊",
    title: "See tennis and gym load together",
    text: "One weekly view, compared with what you're used to, and gym days that fit around your matches.",
  },
  {
    icon: "🏋️",
    title: "Get gym routines for tennis",
    text: "Two routines in your Hevy, using exercises you already do where they fit. The full one gets lighter before a match.",
  },
];

const ACCESS = [
  ["Workouts", "to find your tennis and gym sessions, and save the ones you log here"],
  ["Routines", "to add two tennis routines when you tap the button, and make one lighter before matches"],
  ["Exercises", "to add a “Tennis” exercise if your account doesn't have one"],
];

// A made-up week, planned by the same rules as a real one: tennis on Monday,
// a match on Saturday.
const EXAMPLE = planWeek({ today: "2026-01-05", matches: ["2026-01-10"], tennisWeekdays: [0] });

export function Landing() {
  return (
    <>
      <div className="space-y-4">
        <p className="text-lg">For tennis players who also train in the gym with Hevy.</p>
        <a
          href="/api/auth/login"
          className="block rounded-full bg-blue-600 px-6 py-3 text-center font-medium text-white hover:bg-blue-500"
        >
          Connect with Hevy
        </a>
        <p className="text-center text-xs text-neutral-500">Works with a free Hevy account. You log in on Hevy&apos;s own page.</p>
      </div>

      <ul className="space-y-4">
        {FEATURES.map((f) => (
          <li key={f.title} className="flex gap-3">
            <span aria-hidden className="text-xl">
              {f.icon}
            </span>
            <div>
              <h2 className="font-semibold">{f.title}</h2>
              <p className="text-sm text-neutral-500">{f.text}</p>
            </div>
          </li>
        ))}
      </ul>

      <section className="space-y-3 rounded-xl border border-neutral-500/20 p-4">
        <h2 className="text-sm font-semibold">Example: a week with a match on Saturday</h2>
        <PlanGrid plan={EXAMPLE} />
        <p className="text-xs text-neutral-500">
          Heavy legs early in the week, lighter days before the match. Outlined = best gym days, faded = also possible.
        </p>
      </section>

      <section className="space-y-2 text-sm">
        <h2 className="font-semibold">What we ask Hevy for</h2>
        <ul className="space-y-1 text-neutral-500">
          {ACCESS.map(([name, why]) => (
            <li key={name}>
              <strong className="font-medium text-foreground">{name}</strong> {why}.
            </li>
          ))}
        </ul>
        <p className="text-neutral-500">
          We never change or delete workouts you already have. Disconnect any time: that deletes everything we store about
          you. What&apos;s in Hevy stays there.
        </p>
      </section>
    </>
  );
}
