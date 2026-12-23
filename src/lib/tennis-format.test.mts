// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatDescription,
  isOwnDescription,
  isValidSet,
  parseDetails,
  parseSets,
  setWinner,
  type TennisDetails,
} from "./tennis-format.ts";

test("valid and invalid set scores", () => {
  for (const [a, b] of [[6, 0], [6, 4], [4, 6], [7, 5], [7, 6], [6, 7], [10, 8], [12, 10]]) {
    assert.ok(isValidSet(a, b), `${a}-${b} should be valid`);
  }
  for (const [a, b] of [[6, 5], [5, 3], [7, 3], [8, 6], [10, 9], [3, 4]]) {
    assert.ok(!isValidSet(a, b), `${a}-${b} should be invalid`);
  }
});

test("parses sets with tiebreaks and ignores times and dates", () => {
  assert.deepEqual(parseSets("6-4 3-6 7-6(5)"), [
    { me: 6, them: 4 },
    { me: 3, them: 6 },
    { me: 7, them: 6, tiebreak: 5 },
  ]);
  assert.deepEqual(parseSets("Court booked 18:30-20:00, 3-4 drills"), []);
  assert.deepEqual(parseSets("12/12-2026 then 6-2"), [{ me: 6, them: 2 }]);
});

test("a Score line wins over other numbers", () => {
  assert.deepEqual(parseSets("Warmup 6-0 lol\nScore: 7-5 6-3"), [
    { me: 7, them: 5 },
    { me: 6, them: 3 },
  ]);
});

test("round-trips our own format", () => {
  const d: TennisDetails = {
    type: "match",
    sets: [{ me: 6, them: 4 }, { me: 3, them: 6 }, { me: 10, them: 7 }],
    result: "won",
    aces: 4,
    doubleFaults: 2,
    effort: 7,
    notes: "Windy. Second serve felt better.",
  };
  const text = formatDescription(d);
  assert.ok(isOwnDescription(text));
  assert.deepEqual(parseDetails(text), d);
});

test("reads hand-written notes in English", () => {
  const d = parseDetails("Rainy tennis\nmatch vs Sam 6-4 6-2, 3 aces, 5 df, rpe 8");
  assert.equal(d.type, "match");
  assert.equal(d.result, "won");
  assert.equal(d.aces, 3);
  assert.equal(d.doubleFaults, 5);
  assert.equal(d.effort, 8);
});

test("reads hand-written notes in Russian", () => {
  const d = parseDetails("Матч, счёт 4-6 2-6. Эйсов 2, двойных 4. Нагрузка 9");
  assert.equal(d.type, "match");
  assert.equal(d.result, "lost");
  assert.equal(d.aces, 2);
  assert.equal(d.doubleFaults, 4);
  assert.equal(d.effort, 9);
});

test("unknown details stay null instead of guessing", () => {
  const d = parseDetails("Tennis 🧚🏻‍♀️");
  assert.equal(d.type, null);
  assert.deepEqual(d.sets, []);
  assert.equal(d.result, null);
  assert.equal(d.aces, null);
  assert.equal(d.effort, null);
});

test("session type keywords", () => {
  assert.equal(parseDetails("Serve practice").type, "serves");
  assert.equal(parseDetails("Lesson with coach").type, "lesson");
  assert.equal(parseDetails("Бой с тенью").type, "practice");
  assert.equal(parseDetails("Drills and hitting").type, "practice");
});

test("real titles from Hevy", () => {
  const trophy = parseDetails("Tennis 🎾 🏆6:4 6:3");
  assert.deepEqual(trophy.sets, [{ me: 6, them: 4 }, { me: 6, them: 3 }]);
  assert.equal(trophy.result, "won");

  const wall = parseDetails("Бой с тенью\nСтенка выиграла");
  assert.equal(wall.type, "practice");
  assert.equal(wall.result, null);
});

test("clock times with a colon are not sets", () => {
  assert.deepEqual(parseSets("Court 7:05 to 8:30"), []);
  assert.deepEqual(parseSets("Started 18:30"), []);
});

test("a type picked by the user unlocks the result in the notes", () => {
  const text = "Tennis 🎾 5-3\nLost, but still enjoyed";
  assert.equal(parseDetails(text).result, null);
  assert.equal(parseDetails(text, "match").type, "match");
  assert.equal(parseDetails(text, "match").result, "lost");
  assert.equal(parseDetails("Match, won", "practice").result, null);
});

test("an unfinished set survives the round trip through our score line", () => {
  const sets = [{ me: 5, them: 3 }];
  const text = formatDescription({
    type: "match", sets, result: setWinner(sets), aces: null, doubleFaults: null, effort: 6, notes: "",
  });
  assert.match(text, /Score: 5-3 · Won/);
  assert.deepEqual(parseDetails(text).sets, sets);
  assert.equal(parseDetails(text).result, "won");
  assert.deepEqual(parseSets("Played 5-3 hours"), []); // still strict in free text
});

test("level sets have no winner", () => {
  assert.equal(setWinner([{ me: 6, them: 4 }, { me: 3, them: 6 }]), null);
  assert.equal(setWinner([{ me: 4, them: 4 }]), null);
});
