type Source = { label: string; url: string };

const pmc = (id: string) => `https://pmc.ncbi.nlm.nih.gov/articles/${id}/`;
const pubmed = (id: string) => `https://pubmed.ncbi.nlm.nih.gov/${id}/`;

// Each text says no more than the abstract of its source does. Keep it that
// way when editing: no promises about preventing injuries.
const REASONS: { title: string; text: string; sources: Source[] }[] = [
  {
    title: "Jumps first",
    text: "In a review of 12 studies, jump training improved tennis players' serve speed, sprint, leg power and agility. The certainty of that evidence ranged from very low to moderate. We put jumps first, while you're fresh.",
    sources: [{ label: "Deng et al., 2022", url: pmc("PMC9729950") }],
  },
  {
    title: "Strength for legs and back",
    text: "Across 16 trials with tennis players, resistance training gave a small but real gain in serve speed. Mixed programs did a little better, so these routines combine jumps, strength and trunk work.",
    sources: [{ label: "Deng et al., 2024", url: pmc("PMC11747802") }],
  },
  {
    title: "Back of the shoulder",
    text: "Elite players with a history of shoulder pain had weaker external rotation in their playing arm. That shows a link, not a cause. Pull-aparts and face pulls work this area, but don't fully replace external rotation exercises.",
    sources: [
      { label: "Moreno-Pérez et al., 2018", url: pmc("PMC5808012") },
      { label: "Cools et al., 2015", url: pmc("PMC4647145") },
    ],
  },
  {
    title: "Trunk rotation",
    text: "Turning the hips and trunk is one of the main sources of racket speed in the forehand. Core training on its own hasn't clearly raised serve speed, so here it's a supplement.",
    sources: [
      { label: "Reid et al., 2013", url: pmc("PMC3761830") },
      { label: "Deng et al., 2024", url: pmc("PMC11747802") },
    ],
  },
  {
    title: "Lighter within 48 hours of a match",
    text: "After hard squat sessions, muscle function stayed lower for at least 48 hours, and in one of the studies for 72. There, women's jump height came back more slowly than men's. If your legs still feel heavy after two days, leave three.",
    sources: [
      { label: "Thomas et al., 2018", url: pubmed("30067591") },
      { label: "Davies et al., 2018", url: pmc("PMC6206044") },
    ],
  },
  {
    title: "Stop 2–3 reps before failure",
    text: "Sets taken to failure slowed recovery by up to 24–48 hours compared with stopping earlier. With tennis several times a week, that matters.",
    sources: [{ label: "Morán-Navarro et al., 2017", url: pubmed("28965198") }],
  },
];

export function WhyThisWay() {
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">Why it&apos;s built this way</h2>
      <div className="divide-y divide-neutral-500/20 rounded-lg border border-neutral-500/20">
        {REASONS.map((r) => (
          <details key={r.title} className="p-3 text-sm">
            <summary className="cursor-pointer font-medium">{r.title}</summary>
            <p className="pt-2">{r.text}</p>
            <p className="pt-2 text-xs text-neutral-500">
              {r.sources.map((s, i) => (
                <span key={s.url}>
                  {i > 0 && " · "}
                  <a href={s.url} target="_blank" rel="noreferrer" className="text-blue-600 underline">
                    {s.label}
                  </a>
                </span>
              ))}
            </p>
          </details>
        ))}
      </div>
      <p className="text-xs text-neutral-500">
        The studies back the ideas, not this exact list. The exercises, sets and reps are our own choice, and no study has
        tested these two routines.
      </p>
    </section>
  );
}
