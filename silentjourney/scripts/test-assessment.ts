import assert from "node:assert/strict";
import { PRESETS, assessIndependence } from "../src/assessment";
import { createActionItems } from "../src/actionItems";
import { runAssessmentWithEngine } from "../src/model";

const wheelchair = assessIndependence(PRESETS[0].profile);
assert.ok(wheelchair.barriers.length >= 4);
assert.ok(wheelchair.score >= 0 && wheelchair.score <= 100);
assert.ok(wheelchair.recommendations.length > 0);

const items = createActionItems(wheelchair);
assert.equal(items.length, wheelchair.barriers.length);
assert.ok(items.every((item) => item.status === "Open"));
assert.ok(items.every((item) => item.beforeScore >= 0 && item.beforeScore <= 100));
assert.ok(items.some((item) => item.beforeScore === 35));

const simple = assessIndependence({
  person: "",
  ageBand: "Under 65",
  mobility: "none",
  vision: "none",
  hearing: "none",
  digitalConfidence: "high",
  stages: ["home"],
  activity: "Relax at home",
});
assert.ok(simple.score >= 80, `expected a high score, got ${simple.score}`);

const simulated = await runAssessmentWithEngine(PRESETS[0].profile, "simulated");
assert.equal(simulated.result.source, "simulated");
assert.equal(simulated.result.model, "local-rules");
assert.equal(simulated.notice, undefined);

console.log(
  `Assessment tests passed: wheelchair ${wheelchair.score} (${wheelchair.barriers.length} barriers), simple ${simple.score}, simulated engine ok.`,
);