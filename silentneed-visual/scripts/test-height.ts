import assert from "node:assert/strict";
import { assessHeight, estimateHeight } from "../src/height";

const estimate = estimateHeight({
  machinePixels: 200,
  referencePixels: 435,
  referenceHeightM: 1.7,
  referenceKind: "person",
});

assert.equal(estimate.method, "reference-ratio");
assert.ok(Math.abs(estimate.heightM - (200 / 435) * 1.7) < 1e-9);
assert.ok(estimate.lowM < estimate.heightM);
assert.ok(estimate.highM > estimate.heightM);
assert.ok(estimate.caveats.length >= 2);

const inRange = assessHeight(estimate, "control-panel", { minM: 0.4, maxM: 1.2 });
assert.equal(inRange.verdict, "likely-in-range");

const nearLimit = assessHeight(
  estimateHeight({
    machinePixels: 300,
    referencePixels: 435,
    referenceHeightM: 1.7,
    referenceKind: "person",
  }),
  "control-panel",
  { minM: 0.4, maxM: 1.2 },
);
assert.equal(nearLimit.verdict, "near-limit");

const above = assessHeight(
  estimateHeight({
    machinePixels: 360,
    referencePixels: 435,
    referenceHeightM: 1.7,
    referenceKind: "person",
  }),
  "control-panel",
  { minM: 0.4, maxM: 1.2 },
);
assert.equal(above.verdict, "likely-outside");

const lengthRef = estimateHeight({
  machinePixels: 320,
  referencePixels: 1000,
  referenceHeightM: 1,
  referenceKind: "length",
});
assert.ok(lengthRef.highM - lengthRef.lowM < estimate.highM - estimate.lowM);

console.log("All height-check tests passed.");