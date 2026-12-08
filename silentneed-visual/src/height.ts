export type ReferenceKind = "person" | "length";
export type MeasurementTarget = "overall" | "control-panel";

export type HeightEstimate = {
  heightM: number;
  lowM: number;
  highM: number;
  machinePixels: number;
  referencePixels: number;
  referenceHeightM: number;
  referenceKind: ReferenceKind;
  method: "reference-ratio";
  caveats: string[];
};

export function estimateHeight(input: {
  machinePixels: number;
  referencePixels: number;
  referenceHeightM: number;
  referenceKind: ReferenceKind;
}): HeightEstimate {
  const { machinePixels, referencePixels, referenceHeightM, referenceKind } = input;

  if (!Number.isFinite(machinePixels) || machinePixels <= 0) {
    throw new Error("Machine height in pixels must be greater than zero.");
  }
  if (!Number.isFinite(referencePixels) || referencePixels <= 0) {
    throw new Error("Reference height in pixels must be greater than zero.");
  }
  if (!Number.isFinite(referenceHeightM) || referenceHeightM <= 0) {
    throw new Error("Reference height must be greater than zero.");
  }

  const heightM = (machinePixels / referencePixels) * referenceHeightM;
  const uncertaintyPct = referenceKind === "person" ? 0.08 : 0.04;
  const uncertaintyM = heightM * uncertaintyPct;

  const caveats = [
    "Assumes the reference and the machine are at roughly the same distance and upright.",
    "Uses the height of the drawn box, not a physical measurement.",
  ];

  if (referenceKind === "person") {
    caveats.push("Person height includes shoes and posture; bare feet or a fixed-length reference is more reliable.");
  }
  if (machinePixels / referencePixels > 8) {
    caveats.push("The machine looks much taller than the reference; check that both boxes are fully inside the frame.");
  }
  if (machinePixels < 50 || referencePixels < 50) {
    caveats.push("One of the boxes is very small; the estimate may be unstable.");
  }

  return {
    heightM,
    lowM: Math.max(0, heightM - uncertaintyM),
    highM: heightM + uncertaintyM,
    machinePixels,
    referencePixels,
    referenceHeightM,
    referenceKind,
    method: "reference-ratio",
    caveats,
  };
}

export type Verdict = "likely-in-range" | "near-limit" | "likely-outside" | "not-applicable";

export type Assessment = {
  verdict: Verdict;
  label: string;
  detail: string;
};

export function assessHeight(
  estimate: HeightEstimate,
  target: MeasurementTarget,
  range: { minM: number; maxM: number },
): Assessment {
  if (target === "overall") {
    return {
      verdict: "not-applicable",
      label: "No range check",
      detail: "Overall height is reported for context. Choose control-panel height to run the range check.",
    };
  }

  const { minM, maxM } = range;
  if (!Number.isFinite(minM) || !Number.isFinite(maxM) || minM >= maxM) {
    return {
      verdict: "near-limit",
      label: "Check the range",
      detail: "Set a valid minimum and maximum to run the check.",
    };
  }

  const { lowM, highM } = estimate;

  if (highM < minM) {
    return {
      verdict: "likely-outside",
      label: "Likely below the range",
      detail: `The whole estimate is below ${minM.toFixed(2)} m.`,
    };
  }
  if (lowM > maxM) {
    return {
      verdict: "likely-outside",
      label: "Likely above the range",
      detail: `The whole estimate is above ${maxM.toFixed(2)} m.`,
    };
  }

  const margin = 0.1;
  if (lowM >= minM && highM <= maxM) {
    if (lowM >= minM + margin && highM <= maxM - margin) {
      return {
        verdict: "likely-in-range",
        label: "Likely within the range",
        detail: `The estimate sits inside ${minM.toFixed(2)}–${maxM.toFixed(2)} m with margin to spare.`,
      };
    }
    return {
      verdict: "near-limit",
      label: "Inside but close to a limit",
      detail: `The estimate is inside ${minM.toFixed(2)}–${maxM.toFixed(2)} m, but the uncertainty reaches a boundary.`,
    };
  }

  return {
    verdict: "near-limit",
    label: "Overlaps a limit — verify on site",
    detail: `The estimate overlaps ${minM.toFixed(2)} m or ${maxM.toFixed(2)} m; the uncertainty is too large to call it.`,
  };
}