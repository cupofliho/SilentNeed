import assert from "node:assert/strict";
import simulatedAssessment from "../server/simulatedAssessment.json";
import {
  buildClaudePrompt,
  mapToAccessibilityResult,
  parseClaudeAssessment,
} from "../server/claudeScore";

const assessmentJson = JSON.stringify({
  schemaVersion: 1,
  imageQuality: {
    readable: true,
    issues: [],
    confidence: 90,
  },
  cues: [
    {
      id: "step-geometry",
      label: "Step-like geometry",
      detail: "A stair flight is visible in the foreground.",
      reliability: "high",
    },
  ],
  suggestions: [
    {
      id: "step-free",
      title: "Check step-free access",
      detail: "Confirm whether a ramp, lift, or level route exists.",
      priority: "high",
      group: "wheelchair",
      effort: "medium",
    },
    {
      id: "wayfinding",
      title: "Improve wayfinding",
      detail: "Add legible signs and sensory cues where missing.",
      priority: "medium",
      group: "visual",
      effort: "low",
    },
    {
      id: "kiosk",
      title: "Review kiosk reach",
      detail: "Check counter height and control reach.",
      priority: "low",
      group: "reach",
      effort: "low",
    },
  ],
  groups: {
    wheelchair: {
      risk: 82,
      level: "high",
      confidence: 88,
      signals: [
        {
          id: "step-geometry",
          label: "Step-like geometry",
          detail: "A stair flight is visible in the foreground.",
          reliability: "high",
        },
      ],
    },
    visual: {
      risk: 50,
      level: "medium",
      confidence: 70,
      signals: [
        {
          id: "step-geometry",
          label: "Step-like geometry",
          detail: "Steps are visible, but landings and contrast are not clear.",
          reliability: "medium",
        },
      ],
    },
    reach: {
      risk: 30,
      level: "low",
      confidence: 65,
      signals: [],
    },
    general: {
      risk: 45,
      level: "medium",
      confidence: 75,
      signals: [
        {
          id: "step-geometry",
          label: "Step-like geometry",
          detail: "Steps are visible.",
          reliability: "medium",
        },
      ],
    },
  },
  overall: {
    headline: "Prototype estimate ready",
    detail: "Visible steps suggest a barrier for some groups.",
    confidence: 80,
  },
});

const result = mapToAccessibilityResult(parseClaudeAssessment(assessmentJson));

// The canned offline assessment also parses and maps to the full UI result.
const simulatedResult = mapToAccessibilityResult(
  parseClaudeAssessment(JSON.stringify(simulatedAssessment)),
  true,
);
assert.equal(simulatedResult.source, "simulated");
assert.equal(simulatedResult.groups[0]?.risk, 82);
assert.equal(simulatedResult.suggestions.length, 4);
assert.equal(simulatedResult.suggestions[0]?.id, "step-free");

assert.equal(result.source, "claude");
assert.equal(result.overallConfidence, 80);
assert.equal(result.quality.good, true);
assert.deepEqual(result.quality.issues, []);
assert.equal(result.overallHeadline, "Prototype estimate ready");
assert.match(result.overallDetail, /Visible steps/);

const wheelchair = result.groups.find((group) => group.group === "wheelchair")!;
assert.equal(wheelchair.risk, 82);
assert.equal(wheelchair.level, "high");
assert.equal(wheelchair.headline, "Higher chance of a barrier");
assert.equal(wheelchair.signals[0]?.id, "step-geometry");

const reach = result.groups.find((group) => group.group === "reach")!;
assert.equal(reach.level, "low");
assert.equal(reach.risk, 30);
assert.equal(reach.signals.length, 1);
assert.equal(reach.signals[0]?.id, "no-specific-cue");

// Suggestions are returned, sorted by priority, with their group/effort.
assert.deepEqual(
  result.suggestions.map((suggestion) => suggestion.id),
  ["step-free", "wayfinding", "kiosk"],
);
assert.equal(result.suggestions[0]?.priority, "high");
assert.equal(result.suggestions[0]?.group, "wheelchair");
assert.equal(result.suggestions[0]?.effort, "medium");
assert.equal(result.suggestions[1]?.group, "visual");

// Missing suggestions fall back to cue-based suggestions.
const fallbackSuggestionSource = JSON.parse(assessmentJson);
fallbackSuggestionSource.suggestions = [];
const fallbackSuggestions = mapToAccessibilityResult(
  parseClaudeAssessment(JSON.stringify(fallbackSuggestionSource)),
);
assert.ok(
  fallbackSuggestions.suggestions.some(
    (suggestion) => suggestion.title === "Check step-free access",
  ),
);

// Invalid enum values fall back to safe defaults.
const defaultSuggestionSource = JSON.parse(assessmentJson);
defaultSuggestionSource.suggestions = [
  {
    id: "bad-values",
    title: "Bad values",
    detail: "Should be defaulted.",
    priority: "urgent",
    group: "space",
    effort: "mega",
  },
];
const defaultSuggestion = mapToAccessibilityResult(
  parseClaudeAssessment(JSON.stringify(defaultSuggestionSource)),
);
assert.equal(defaultSuggestion.suggestions[0]?.priority, "medium");
assert.equal(defaultSuggestion.suggestions[0]?.group, "all");
assert.equal(defaultSuggestion.suggestions[0]?.effort, "medium");

// Claude confidence below the app's threshold forces "can't tell".
const lowConfidenceSource = JSON.parse(assessmentJson);
lowConfidenceSource.groups.wheelchair.confidence = 20;
const lowConfidence = mapToAccessibilityResult(
  parseClaudeAssessment(JSON.stringify(lowConfidenceSource)),
);
const lowConfidenceWheelchair =
  lowConfidence.groups.find((group) => group.group === "wheelchair")!;
assert.equal(lowConfidenceWheelchair.level, "unknown");
assert.equal(lowConfidenceWheelchair.risk, 0);
assert.ok(lowConfidenceWheelchair.signals.length > 0);

// Unknown groups with no signals get an explicit explanation.
const fallbackSource = JSON.parse(assessmentJson);
fallbackSource.groups.reach.confidence = 20;
fallbackSource.groups.reach.signals = [];
const fallback = mapToAccessibilityResult(
  parseClaudeAssessment(JSON.stringify(fallbackSource)),
);
const fallbackReach = fallback.groups.find((group) => group.group === "reach")!;
assert.equal(fallbackReach.level, "unknown");
assert.equal(fallbackReach.signals[0]?.id, "insufficient-evidence");

// Unreadable images force every group to unknown.
const unreadableSource = JSON.parse(assessmentJson);
unreadableSource.imageQuality.readable = false;
const unreadable = mapToAccessibilityResult(
  parseClaudeAssessment(JSON.stringify(unreadableSource)),
);
assert.ok(unreadable.groups.every((group) => group.level === "unknown"));
assert.equal(unreadable.overallHeadline, "Can't tell reliably");
assert.match(unreadable.overallDetail, /could not be read/);
assert.equal(unreadable.suggestions[0]?.id, "clearer-photo");

// Risk is clamped, and the level follows the fixed app thresholds.
const clampedSource = JSON.parse(assessmentJson);
clampedSource.groups.wheelchair.risk = 120;
const clamped = mapToAccessibilityResult(
  parseClaudeAssessment(JSON.stringify(clampedSource)),
);
assert.equal(clamped.groups[0].risk, 100);
assert.equal(clamped.groups[0].level, "high");

const parsed = parseClaudeAssessment("```json\n" + assessmentJson + "\n```");
assert.equal(parsed.groups.wheelchair.risk, 82);

assert.throws(
  () => parseClaudeAssessment("not json at all"),
  /did not return a JSON object/,
);
assert.throws(
  () => parseClaudeAssessment(JSON.stringify({ ...JSON.parse(assessmentJson), schemaVersion: 2 })),
  /wrong schemaVersion/,
);

const prompt = buildClaudePrompt({
  width: 1200,
  height: 800,
  meanLuma: 140,
  contrast: 60,
  blurScore: 200,
  saturation: 0.2,
  edgeDensity: 0.1,
});
assert.match(prompt, /Return ONLY one JSON object/);
assert.match(prompt, /"schemaVersion"/);
assert.match(prompt, /"suggestions"/);
assert.match(prompt, /Suggestions:/);
assert.match(prompt, /"wheelchair"/);
assert.match(prompt, /"overall"/);
assert.match(prompt, /Look at the image itself/);
assert.match(prompt, /0-41 = low/);
assert.match(prompt, /68-100 = high/);

console.log("All Claude score tests passed.");