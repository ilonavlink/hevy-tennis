import Link from "next/link";

const link = "text-blue-600 underline";

/** Shown instead of charts when there is nothing in Hevy to draw them from. */
export function StartHere() {
  return (
    <section className="space-y-3 rounded-xl border border-blue-600/40 bg-blue-600/5 p-4 text-sm">
      <h2 className="text-base font-semibold">Start here</h2>
      <p className="text-neutral-500">
        We found no workouts from the last 8 weeks in your Hevy, so there&apos;s no load to show yet. You can already:
      </p>
      <ol className="list-decimal space-y-2 pl-5">
        <li>
          <Link href="/log" className={link}>
            Log a tennis session
          </Link>
          . It&apos;s saved to your Hevy, and your week appears here.
        </li>
        <li>
          <a href="#matches" className={link}>
            Add your next match
          </a>{" "}
          and see the 7-day plan change around it.
        </li>
        <li>
          <Link href="/program" className={link}>
            Look at the two tennis routines
          </Link>
          . Nothing is created until you tap the button.
        </li>
      </ol>
    </section>
  );
}
