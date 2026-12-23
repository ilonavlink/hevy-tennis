// How tennis details live inside a Hevy workout.
//
// Hevy has no fields for score, aces or double faults, so we write them into
// the workout description as short, human-readable lines:
//
//   🎾 Match
//   Score: 6-4 3-6 7-5 · Won
//   Aces: 4 · Double faults: 2
//   Effort: 7/10
//
//   <free notes>
//
// The same parser also reads what people type by hand in Hevy ("6-4 6-2,
// 3 aces, rpe 8"), in English or Russian, so sessions logged directly in Hevy
// count too. This file has no imports so it can be unit-tested with plain Node.

export const SESSION_TYPES = ["match", "practice", "lesson", "serves"] as const;
export type SessionType = (typeof SESSION_TYPES)[number];

export const SESSION_LABELS: Record<SessionType, string> = {
  match: "Match",
  practice: "Practice",
  lesson: "Lesson",
  serves: "Serves",
};

/** One set: games for me, games for the opponent, optional tiebreak points. */
export type SetScore = { me: number; them: number; tiebreak?: number };

export type TennisDetails = {
  type: SessionType | null;
  sets: SetScore[];
  result: "won" | "lost" | null;
  aces: number | null;
  doubleFaults: number | null;
  /** Session effort on a 1–10 scale (session RPE). */
  effort: number | null;
  notes: string;
};

export const TENNIS_MARK = "🎾";

/** Who took more sets; null when level. */
export function setWinner(sets: SetScore[]): "won" | "lost" | null {
  const won = sets.filter((s) => s.me > s.them).length;
  const lost = sets.filter((s) => s.me < s.them).length;
  return won === lost ? null : won > lost ? "won" : "lost";
}

// ---------- Writing ----------

export function formatSets(sets: SetScore[]): string {
  return sets.map((s) => `${s.me}-${s.them}${s.tiebreak != null ? `(${s.tiebreak})` : ""}`).join(" ");
}

export function formatDescription(d: TennisDetails): string {
  const lines: string[] = [];
  lines.push(`${TENNIS_MARK} ${d.type ? SESSION_LABELS[d.type] : "Tennis"}`);
  if (d.sets.length) {
    const result = d.result ? ` · ${d.result === "won" ? "Won" : "Lost"}` : "";
    lines.push(`Score: ${formatSets(d.sets)}${result}`);
  }
  const shots: string[] = [];
  if (d.aces != null) shots.push(`Aces: ${d.aces}`);
  if (d.doubleFaults != null) shots.push(`Double faults: ${d.doubleFaults}`);
  if (shots.length) lines.push(shots.join(" · "));
  if (d.effort != null) lines.push(`Effort: ${d.effort}/10`);
  const notes = d.notes.trim();
  return notes ? `${lines.join("\n")}\n\n${notes}` : lines.join("\n");
}

// ---------- Reading ----------

const TYPE_WORDS: [SessionType, RegExp][] = [
  // Order matters: a match note that mentions serves is still a match;
  // "serve practice" is serves.
  ["match", /\b(match|matches|tournament|league)\b|матч|турнир/i],
  ["lesson", /\b(lesson|coach|coaching)\b|урок|тренер/i],
  ["serves", /\b(serves?|serving)\b|подач/i],
  ["practice", /\b(practice|drills?|training|hitting|rally|sparring)\b|тренировк|отработк|спарринг|бой с тенью/i],
];

function detectType(text: string): SessionType | null {
  // Our own first line ("🎾 Match") wins over keywords anywhere else.
  const own = text.match(new RegExp(`^${TENNIS_MARK}\\s*(\\w+)`, "mu"));
  if (own) {
    const label = own[1].toLowerCase();
    const found = SESSION_TYPES.find((t) => SESSION_LABELS[t].toLowerCase() === label);
    if (found) return found;
  }
  for (const [type, re] of TYPE_WORDS) if (re.test(text)) return type;
  return null;
}

/** A real tennis set: 6-0…6-4, 7-5, 7-6, or a match tiebreak like 10-8. */
export function isValidSet(a: number, b: number): boolean {
  const [hi, lo] = a >= b ? [a, b] : [b, a];
  if (hi === 6) return lo <= 4;
  if (hi === 7) return lo === 5 || lo === 6;
  if (hi >= 10) return hi - lo >= 2 && (hi === 10 || hi - lo === 2); // match tiebreak
  return false;
}

// "6-4", "6–4" or "6:4". A colon could also be a clock time, but times like
// 18:30 aren't valid sets, and a leading zero ("7:05") is rejected below.
const SET_RE = /(?<![\d:/.])(\d{1,2})\s*[-–—:]\s*(\d{1,2})(?:\s*\((\d{1,2})\))?(?![\d:/])/g;

export function parseSets(text: string): SetScore[] {
  // If there is a "Score:" / "Счёт:" line, read only that line.
  const scoreLine = text.match(/^.*\b(score|сч[её]т)\b.*$/imu)?.[0];
  const source = scoreLine ?? text;
  const sets: SetScore[] = [];
  for (const m of source.matchAll(SET_RE)) {
    if (/^0\d/.test(m[2])) continue; // 7:05 is a time, not a set
    const me = Number(m[1]);
    const them = Number(m[2]);
    // On a score line trust the numbers: a set can stop early, like 5-3.
    if (!scoreLine && !isValidSet(me, them)) continue;
    sets.push(m[3] != null ? { me, them, tiebreak: Number(m[3]) } : { me, them });
  }
  return sets;
}

function resultFrom(text: string, sets: SetScore[], type: SessionType | null): TennisDetails["result"] {
  // Win/loss only makes sense for a match or when there is a score.
  // ("The wall won" after a practice is a joke, not a result.)
  if (type !== "match" && !sets.length) return null;
  const won = sets.filter((s) => s.me > s.them).length;
  const lost = sets.filter((s) => s.me < s.them).length;
  if (won !== lost) return won > lost ? "won" : "lost";
  if (/\b(won|win|victory)\b|🏆|побед|выиграл/iu.test(text)) return "won";
  if (/\b(lost|loss|lose)\b|поражен|проиграл/i.test(text)) return "lost";
  return null;
}

function numberNear(text: string, word: string): number | null {
  const after = text.match(new RegExp(`(?:${word})\\s*[:=]?\\s*(\\d{1,3})`, "iu"));
  if (after) return Number(after[1]);
  const before = text.match(new RegExp(`(\\d{1,3})\\s*(?:${word})`, "iu"));
  return before ? Number(before[1]) : null;
}

function parseEffort(text: string): number | null {
  const m = text.match(/(?:effort|s?rpe|усили[ея]|нагрузка)\s*[:=]?\s*(\d{1,2}(?:[.,]5)?)(?:\s*\/\s*10)?/iu);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  return n >= 1 && n <= 10 ? n : null;
}

/** Remove the lines our formatter writes, leaving the person's own notes. */
function stripOwnLines(text: string): string {
  return text
    .split("\n")
    .filter(
      (l) =>
        !new RegExp(`^${TENNIS_MARK}\\s`, "u").test(l) &&
        !/^(Score|Aces|Double faults|Effort):/i.test(l.trim()),
    )
    .join("\n")
    .trim();
}

/**
 * Reads tennis details from free text: the workout title, description and the
 * tennis exercise's notes, joined together.
 */
/** `knownType` is the type the user picked; it wins over keywords in the text. */
export function parseDetails(text: string, knownType?: SessionType): TennisDetails {
  const sets = parseSets(text);
  const type = knownType ?? detectType(text);
  return {
    type,
    sets,
    result: resultFrom(text, sets, type),
    aces: numberNear(text, "aces?|эйс\\p{L}*"),
    doubleFaults: numberNear(text, "double faults?|df|двойн\\p{L}*"),
    effort: parseEffort(text),
    notes: stripOwnLines(text),
  };
}

/** Was this description written by Court & Gym? */
export function isOwnDescription(description: string | null | undefined): boolean {
  if (!description) return false;
  const first = description.split("\n")[0];
  return new RegExp(`^${TENNIS_MARK}\\s`, "u").test(first);
}
