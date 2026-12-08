import assert from "node:assert/strict";
import {
  assessAccessibility,
  type ImageStats,
} from "../src/accessibility";
import { computeImageStats } from "../src/imageStats";

const goodStats: ImageStats = {
  width: 1200,
  height: 800,
  meanLuma: 140,
  contrast: 60,
  blurScore: 200,
  saturation: 0.2,
  edgeDensity: 0.1,
};

const wheelchair = (result: ReturnType<typeof assessAccessibility>) =>
  result.groups.find((group) => group.group === "wheelchair")!;

const stairResult = assessAccessibility({
  stats: goodStats,
  sceneLabels: [{ label: "stairway", probability: 0.7 }],
});

assert.equal(stairResult.overallConfidence > 80, true);
assert.equal(stairResult.groups.every((group) => group.risk >= 0 && group.risk <= 100), true);
assert.ok(wheelchair(stairResult).risk > 68);
assert.equal(wheelchair(stairResult).level, "high");
assert.ok(
  wheelchair(stairResult).signals.some((signal) => signal.id === "step-geometry"),
);
assert.ok(
  stairResult.suggestions.some(
    (suggestion) => suggestion.title === "Check step-free access",
  ),
);

const lowConfidence = assessAccessibility({
  stats: {
    ...goodStats,
    width: 400,
    height: 300,
    meanLuma: 30,
    contrast: 10,
    blurScore: 10,
  },
  sceneLabels: [],
});

assert.ok(lowConfidence.overallConfidence < 35);
assert.equal(lowConfidence.overallHeadline, "Can't tell reliably");
assert.ok(lowConfidence.groups.every((group) => group.level === "unknown"));

const noCue = assessAccessibility({
  stats: goodStats,
  sceneLabels: [{ label: "zebra", probability: 0.5 }],
});

assert.equal(noCue.overallHeadline, "No clear accessibility cue");
assert.equal(noCue.cues.length, 0);
assert.ok(noCue.groups.every((group) => group.level === "unknown"));

const crowded = assessAccessibility({
  stats: goodStats,
  sceneLabels: [
    { label: "stairway", probability: 0.6 },
    { label: "kiosk", probability: 0.2 },
    { label: "traffic light", probability: 0.1 },
    { label: "bus", probability: 0.08 },
    { label: "bench", probability: 0.05 },
    { label: "dock", probability: 0.04 },
    { label: "door", probability: 0.03 },
  ],
});

assert.ok(crowded.groups.every((group) => group.risk >= 0 && group.risk <= 100));
assert.ok(wheelchair(crowded).risk >= 80);
assert.equal(crowded.quality.good, true);

const fakeImageData = {
  data: new Uint8ClampedArray([
    0, 0, 0, 255, 255, 255, 255, 255,
    0, 0, 0, 255, 255, 255, 255, 255,
  ]),
  width: 2,
  height: 2,
} as unknown as ImageData;

const stats = computeImageStats(fakeImageData, 2, 2);
assert.ok(Math.abs(stats.meanLuma - 127.5) < 0.01);
assert.ok(stats.contrast > 0);
assert.equal(stats.blurScore, 0);
assert.equal(stats.edgeDensity, 0);

console.log("All accessibility tests passed.");