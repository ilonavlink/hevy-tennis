import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy · Court & Gym for Hevy" };

const ISSUES = "https://github.com/ilonavlink/hevy-tennis/issues";

export default function Privacy() {
  return (
    <main className="mx-auto w-full max-w-xl space-y-6 p-6">
      <Link href="/" className="text-sm text-blue-600 underline">
        ← Back
      </Link>
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">Privacy</h1>
        <p className="text-sm text-neutral-500">Last updated: 30 December 2026</p>
      </header>
      <p>
        Court &amp; Gym is an independent project by{" "}
        <a href="https://github.com/ilonavlink" className="underline">
          ilonavlink
        </a>
        . It works with Hevy, but Hevy doesn&apos;t run or endorse it.
      </p>

      <Section title="What we use from Hevy, and why">
        <li>
          <b>Workouts:</b> to find your tennis and gym sessions, add up your load, and choose exercises you already do. We
          also save the tennis sessions you log here.
        </li>
        <li>
          <b>Routines:</b> to create two tennis routines when you ask, and make one of them lighter before a match.
        </li>
        <li>
          <b>Exercises:</b> to match exercises to muscles, and add a &quot;Tennis&quot; exercise if you don&apos;t have one.
        </li>
        <li>You approve this access on Hevy&apos;s own page. We never see your password.</li>
      </Section>

      <Section title="What we store">
        <li>Your Hevy user ID and username, and encrypted access tokens.</li>
        <li>Your time zone.</li>
        <li>The matches you add, with their notes, and the session types you choose.</li>
        <li>The tennis routines we created for you, so we can restore the full one after a match.</li>
        <li>A short record of each new workout Hevy tells us about: its ID, the time and what we did.</li>
      </Section>

      <Section title="What we don't store">
        <li>Your workout history. We read it from Hevy when we need it.</li>
        <li>Your photos. They pass through our server on the way to Hevy.</li>
      </Section>

      <Section title="What we never do">
        <li>Sell your data, or use it for ads.</li>
        <li>Use it to train AI models, or send it to AI services.</li>
        <li>Show it to other users, or combine it with theirs.</li>
      </Section>

      <Section title="Who handles it for us">
        <li>
          <b>Vercel</b> runs the site, on servers in the United States. It keeps technical request logs, such as IP
          addresses, for a limited time.
        </li>
        <li>
          <b>Neon</b> hosts the database, in Frankfurt, Germany.
        </li>
      </Section>

      <Section title="Cookies">
        <li>One keeps you signed in, for up to 90 days. One remembers your time zone. There are no tracking cookies.</li>
      </Section>

      <Section title="How long we keep it, and how to delete it">
        <li>We keep your data while you&apos;re connected.</li>
        <li>
          <b>Disconnect</b> on the home page deletes it from our database right away.
        </li>
        <li>
          If you disconnect in Hevy instead, we notice at a regular check and delete it then, normally within a day.
        </li>
        <li>Database backups can hold deleted data for a short time before they expire.</li>
        <li>What&apos;s saved in Hevy, such as sessions and routines, stays there until you delete it in Hevy.</li>
      </Section>

      <Section title="Your rights">
        <li>We use your data only to provide the features you asked for. That is our legal basis under the GDPR.</li>
        <li>You can ask for a copy, a correction or deletion, or complain to your data protection authority.</li>
        <li>Court &amp; Gym is for people aged 16 or over.</li>
      </Section>

      <Section title="Contact">
        <li>
          <a href={ISSUES} className="underline">
            Open an issue on GitHub
          </a>
          . Issues are public, so please leave out personal details.
        </li>
      </Section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm">{children}</ul>
    </section>
  );
}
