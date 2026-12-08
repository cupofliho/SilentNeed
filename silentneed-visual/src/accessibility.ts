export type UserGroup = "wheelchair" | "visual" | "reach" | "general";

export const GROUP_ORDER: UserGroup[] = ["wheelchair", "visual", "reach", "general"];

export const GROUP_LABELS: Record<UserGroup, string> = {
  wheelchair: "Wheelchair / mobility",
  visual: "Visual impairment",
  reach: "Limited reach",
  general: "General public",
};

export type SceneLabel = {
  label: string;
  probability: number;
};

export type ImageStats = {
  width: number;
  height: number;
  /** Average luminance, 0-255. */
  meanLuma: number;
  /** Standard deviation of luminance, roughly 0-255. */
  contrast: number;
  /** Variance of the Laplacian; higher is usually sharper. */
  blurScore: number;
  /** Mean HSV saturation, 0-1. */
  saturation: number;
  /** Fraction of pixels with a strong gradient, 0-1. */
  edgeDensity: number;
};

export type Reliability = "high" | "medium" | "low";

export type SuggestionPriority = "high" | "medium" | "low";
export type SuggestionEffort = "low" | "medium" | "high";

export type Suggestion = {
  id: string;
  title: string;
  detail: string;
  priority: SuggestionPriority;
  group: UserGroup | "all";
  effort: SuggestionEffort;
};

export type Cue = {
  id: string;
  label: string;
  detail: string;
  /** Added to the group's baseline risk, 0-100 scale. */
  weights: Record<UserGroup, number>;
  reliability: Reliability;
};

export type GroupLevel = "low" | "medium" | "high" | "unknown";

export type GroupResult = {
  group: UserGroup;
  label: string;
  /** 0-100 prototype risk index, not a calibrated probability. */
  risk: number;
  level: GroupLevel;
  confidence: number;
  headline: string;
  signals: Signal[];
};

export type Signal = {
  id: string;
  label: string;
  detail: string;
  reliability: Reliability;
};

export type AccessibilityResult = {
  groups: GroupResult[];
  overallConfidence: number;
  quality: {
    good: boolean;
    issues: string[];
  };
  sceneLabels: SceneLabel[];
  cues: Signal[];
  suggestions: Suggestion[];
  overallHeadline: string;
  overallDetail: string;
  disclaimer: string;
  source: "local" | "claude" | "demo" | "simulated";
};

const BASE_RISK: Record<UserGroup, number> = {
  wheelchair: 42,
  visual: 38,
  reach: 40,
  general: 34,
};

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function makeCue(
  id: string,
  label: string,
  detail: string,
  weights: Record<UserGroup, number>,
  reliability: Reliability,
): Cue {
  return { id, label, detail, weights, reliability };
}

const SUGGESTION_BY_CUE: Partial<Record<string, Omit<Suggestion, "id">>> = {
  "step-geometry": {
    title: "Check step-free access",
    detail:
      "Confirm whether a ramp, lift, or level route exists. Measure slope, clear width, landing, and handrails before recommending a change.",
    priority: "high",
    group: "wheelchair",
    effort: "medium",
  },
  "possible-terminal": {
    title: "Review kiosk reach and controls",
    detail:
      "Check counter and screen height, control reach, operating clearance, and accessible payment or interface options.",
    priority: "medium",
    group: "reach",
    effort: "medium",
  },
  signage: {
    title: "Improve wayfinding and sensory cues",
    detail:
      "Add or improve legible signs, tactile or audio cues, contrast, and lighting where the photo suggests they are missing.",
    priority: "medium",
    group: "visual",
    effort: "low",
  },
  "street-scene": {
    title: "Audit the route and crossing",
    detail:
      "Check kerbs, dropped kerbs, crossings, and continuous accessible routes. A street scene alone cannot confirm them.",
    priority: "medium",
    group: "general",
    effort: "high",
  },
  seating: {
    title: "Review seating access and maintenance",
    detail:
      "Check approach clearance, seat height, back or support, and maintenance. Seating is not a substitute for an accessible route.",
    priority: "low",
    group: "general",
    effort: "low",
  },
  waterfront: {
    title: "Check waterfront access and crossings",
    detail:
      "Look for ramps, handrails, surface changes, and safe crossing points. Verify the route on site.",
    priority: "medium",
    group: "all",
    effort: "high",
  },
  opening: {
    title: "Measure the entrance",
    detail:
      "Check clear width, threshold, step-free access, and door opening force. These require measurement, not inference from a photo.",
    priority: "high",
    group: "wheelchair",
    effort: "medium",
  },
  "general-scene": {
    title: "Take a more specific photo",
    detail:
      "Move closer or capture the entrance, route, kiosk, or street feature that matters for the group.",
    priority: "low",
    group: "all",
    effort: "low",
  },
};

export function suggestionsForCues(cues: Array<Pick<Cue, "id">>): Suggestion[] {
  const seen = new Set<string>();
  const suggestions: Suggestion[] = [];

  for (const cue of cues) {
    const base = SUGGESTION_BY_CUE[cue.id];
    if (!base || seen.has(base.title)) continue;
    seen.add(base.title);
    suggestions.push({ id: base.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"), ...base });
  }

  return suggestions;
}

function maxProbability(labels: SceneLabel[], pattern: RegExp): number {
  return labels.reduce(
    (best, entry) =>
      pattern.test(entry.label.toLowerCase())
        ? Math.max(best, entry.probability)
        : best,
    0,
  );
}

function sceneCues(labels: SceneLabel[]): Cue[] {
  const cues: Cue[] = [];

  if (maxProbability(labels, /stair|ladder|step/) > 0.1) {
    cues.push(
      makeCue(
        "step-geometry",
        "Step-like geometry",
        "Stairs, steps or a ladder-like edge pattern are visible. Step-free access, handrails and landing dimensions cannot be confirmed from one photo.",
        { wheelchair: 34, visual: 5, reach: 9, general: 13 },
        "medium",
      ),
    );
  }

  if (maxProbability(labels, /kiosk|booth|newsstand|vending|payment/) > 0.1) {
    cues.push(
      makeCue(
        "possible-terminal",
        "Possible self-service terminal",
        "A kiosk or booth-like object may be present. Reach, screen height, operating clearance and accessible controls need physical measurement.",
        { wheelchair: 12, visual: 8, reach: 26, general: 5 },
        "low",
      ),
    );
  }

  if (maxProbability(labels, /traffic light|street sign|traffic sign|signboard/) > 0.1) {
    cues.push(
      makeCue(
        "signage",
        "Signage or traffic signals",
        "Signage or signals are visible. Tactile, audio, contrast and readability cues cannot be judged from a single photo.",
        { wheelchair: 4, visual: 14, reach: 2, general: 5 },
        "low",
      ),
    );
  }

  if (maxProbability(labels, /bus|truck|car|van|parking/) > 0.1) {
    cues.push(
      makeCue(
        "street-scene",
        "Street or transit scene",
        "A street or transit scene is visible. Kerbs, crossings, accessible routes and dropped kerb details are not assessable from this frame.",
        { wheelchair: 8, visual: 5, reach: 3, general: 4 },
        "low",
      ),
    );
  }

  if (maxProbability(labels, /bench|seat/) > 0.1) {
    cues.push(
      makeCue(
        "seating",
        "Possible seating",
        "Seating may be present. Accessibility, maintenance and clearance around the seating are not visible.",
        { wheelchair: 2, visual: 1, reach: 1, general: 1 },
        "low",
      ),
    );
  }

  if (maxProbability(labels, /dock|pier|boathouse|boat/) > 0.1) {
    cues.push(
      makeCue(
        "waterfront",
        "Waterfront scene",
        "A waterfront scene is visible. Accessible routes, ramps, handrails and crossing points are not assessable from this frame.",
        { wheelchair: 10, visual: 4, reach: 5, general: 3 },
        "low",
      ),
    );
  }

  if (maxProbability(labels, /door|gate|entrance|arch|opening/) > 0.1) {
    cues.push(
      makeCue(
        "opening",
        "Possible entrance or opening",
        "An entrance or opening may be present. Width, threshold, step-free access and door opening force need measurement.",
        { wheelchair: 10, visual: 4, reach: 5, general: 3 },
        "low",
      ),
    );
  }

  if (
    maxProbability(labels, /lakeside|valley|alp|cliff|geyser|promontory|sandbar/) > 0.1
  ) {
    cues.push(
      makeCue(
        "general-scene",
        "General outdoor scene",
        "This looks like a general outdoor scene rather than a specific facility. Built-access features are not visible in the frame.",
        { wheelchair: 2, visual: 2, reach: 1, general: 2 },
        "low",
      ),
    );
  }

  return cues;
}

export function assessAccessibility(input: {
  stats: ImageStats;
  sceneLabels: SceneLabel[];
}): AccessibilityResult {
  const { stats, sceneLabels } = input;
  const cues = sceneCues(sceneLabels);
  const issues: string[] = [];
  let confidence = 100;

  if (stats.blurScore < 60) {
    confidence -= 35;
    issues.push("The image is soft or out of focus.");
  }
  if (stats.meanLuma < 45 || stats.meanLuma > 225) {
    confidence -= 25;
    issues.push("The image is very dark or very bright.");
  }
  if (stats.contrast < 25) {
    confidence -= 20;
    issues.push("The image has low contrast.");
  }
  if (Math.min(stats.width, stats.height) < 500) {
    confidence -= 15;
    issues.push("The image resolution is low.");
  }
  if (sceneLabels.length === 0) {
    confidence -= 40;
    issues.push("No scene labels could be read from the image.");
  } else if (sceneLabels.length < 2) {
    confidence -= 10;
  }

  confidence = clamp(confidence);
  const qualityGood = confidence >= 60;

  const groups: GroupResult[] = GROUP_ORDER.map((group) => {
    const signals = cues.filter((entry) => entry.weights[group] > 0);
    const risk = clamp(
      BASE_RISK[group] +
        signals.reduce((sum, entry) => sum + entry.weights[group], 0),
    );
    const relevantWeight = signals.reduce(
      (sum, entry) => sum + entry.weights[group],
      0,
    );

    let level: GroupLevel;
    if (confidence < 35 || relevantWeight < 10) {
      level = "unknown";
    } else if (risk >= 68) {
      level = "high";
    } else if (risk >= 42) {
      level = "medium";
    } else {
      level = "low";
    }

    const headline =
      level === "unknown"
        ? "Can't tell reliably"
        : level === "high"
          ? "Higher chance of a barrier"
          : level === "medium"
            ? "Possible barrier — verify"
            : "Few obvious barriers in this photo";

    return {
      group,
      label: GROUP_LABELS[group],
      risk: Math.round(risk),
      level,
      confidence,
      headline,
      signals,
    };
  });

  let overallHeadline = "Prototype estimate ready";
  let overallDetail =
    "Scene cues and image quality suggest the levels below. Treat them as a triage signal, not a verdict.";

  if (confidence < 35) {
    overallHeadline = "Can't tell reliably";
    overallDetail =
      "The image does not give enough clear signal for a trustworthy estimate. Try a wider, sharper, well-lit photo of the facility, entrance or vehicle.";
  } else if (cues.length === 0) {
    overallHeadline = "No clear accessibility cue";
    overallDetail =
      "The image was read, but it does not show a clear facility, entrance, terminal or street feature. Try a closer or more specific photo.";
  } else if (groups.every((entry) => entry.level === "unknown")) {
    overallHeadline = "Can't tell yet";
    overallDetail =
      "The scene is readable, but this photo does not show the features that affect accessibility. Try a closer or more complete photo of the facility, entrance, kiosk, or street.";
  }

  return {
    groups,
    overallConfidence: confidence,
    quality: { good: qualityGood, issues },
    sceneLabels,
    cues,
    suggestions: suggestionsForCues(cues),
    overallHeadline,
    overallDetail,
    disclaimer:
      "Prototype risk triage, not a compliance certificate. It cannot measure reach, slope, threshold, tactile or audio cues, or maintenance. Verify on site.",
    source: "local",
  };
}