import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSnapshot, describeSets, modeFor, pickExercises, planChange, ROUTINES, toLight, type CatalogueItem } from "./program.ts";

const titles: [string, string][] = [
  ["Box Jump", "reps_only"], ["Bulgarian Split Squat", "weight_reps"], ["Single Leg Romanian Deadlift (Dumbbell)", "weight_reps"],
  ["Dumbbell Row", "weight_reps"], ["Face Pull", "weight_reps"], ["Band Pullaparts", "reps_only"], ["Russian Twist (Weighted)", "weight_reps"],
  ["Side Plank", "duration"], ["Plank", "duration"], ["Goblet Squat", "weight_reps"], ["Dead Bug", "reps_only"],
];
const catalogue: CatalogueItem[] = titles.map(([title, type], i) => ({ id: `t${i}`, title, type, is_custom: false }));
const [full, short] = ROUTINES;
const snap = () => buildSnapshot(pickExercises(full, catalogue));

test("every slot finds an exercise, substitutes are marked", () => {
  for (const def of ROUTINES) assert.ok(pickExercises(def, catalogue).every((p) => p.exercise));
  const byName = new Map(pickExercises(full, catalogue).map((p) => [p.slot.name, p]));
  assert.equal(byName.get("Box jump")!.substitute, false);
  assert.equal(byName.get("Shoulder external rotation")!.exercise!.title, "Band Pullaparts");
  assert.equal(byName.get("Trunk rotation")!.substitute, true);
});

test("prefers dumbbells for lunging work, and pull-aparts are not per arm", () => {
  const barbell = { id: "b", title: "Bulgarian Split Squat (Barbell)", type: "weight_reps", is_custom: false };
  const lunge = { id: "l", title: "Reverse Lunge (Dumbbell)", type: "weight_reps", is_custom: false };
  assert.equal(pickExercises(full, [barbell, lunge])[1].exercise!.id, "l");
  assert.equal(pickExercises(full, [barbell])[1].exercise!.id, "b");
  assert.equal(describeSets(pickExercises(full, catalogue)[5]), "2 × 15");
});

test("custom exercises are ignored and missing ones are skipped", () => {
  const picks = pickExercises(short, [{ id: "c", title: "Goblet Squat", type: "weight_reps", is_custom: true }]);
  assert.ok(picks.every((p) => p.exercise === null));
  assert.equal(buildSnapshot(picks).exercises.length, 0);
});

test("timed exercises get seconds, others reps", () => {
  const picks = pickExercises(full, catalogue);
  assert.equal(describeSets(picks.at(-1)!), "2 × 30 s per side");
  assert.equal(describeSets(picks[1]), "3 × 8 per leg");
  assert.equal(snap().exercises.at(-1)!.sets[0].duration_seconds, 30);
  assert.equal(snap().exercises[0].sets[0].reps, 4);
});

test("light from two days before the match until match day", () => {
  assert.deepEqual(
    ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28"].map((d) => modeFor(["2026-12-27"], d)),
    ["normal", "light", "light", "light", "normal"],
  );
  assert.equal(modeFor([], "2026-12-27"), "normal");
});

test("light drops jumps and squats and trims the hinge", () => {
  const light = toLight(snap());
  assert.equal(light.length, 6);
  assert.equal(light[0].sets.length, 2);
});

test("weights survive going light and back", () => {
  const current = structuredClone(snap().exercises);
  current[1].sets.forEach((s) => (s.weight_kg = 10)); // squat, set before
  current[3].sets.forEach((s) => (s.weight_kg = 12)); // row, set before
  const toL = planChange("light", snap(), current);
  assert.equal(toL.action, "write");
  if (toL.action !== "write") return;
  const inHevy = structuredClone(toL.exercises);
  inHevy[1].sets.forEach((s) => (s.weight_kg = 14)); // row, raised while light
  const back = planChange("normal", toL.snapshot, inHevy);
  assert.equal(back.action, "write");
  if (back.action !== "write") return;
  assert.equal(back.exercises.length, 8);
  assert.equal(back.exercises[1].sets[0].weight_kg, 10);
  assert.equal(back.exercises[2].sets.length, 3);
  assert.equal(back.exercises[3].sets[2].weight_kg, 14);
});

test("a routine the person rearranged is left alone; a finished change is not repeated", () => {
  const s = snap();
  assert.equal(planChange("light", s, s.exercises.slice(1)).action, "leave-alone");
  assert.equal(planChange("light", s, toLight(s)).action, "already-there");
});
