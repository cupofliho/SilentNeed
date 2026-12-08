import {
  GROUP_LABELS,
  GROUP_ORDER,
  suggestionsForCues,
  type AccessibilityResult,
  type GroupLevel,
  type GroupResult,
  type ImageStats,
  type Reliability,
  type Signal,
  type Suggestion,
  type SuggestionEffort,
  type SuggestionPriority,
  type UserGroup,
} from "../src/accessibility";
import type { IncomingMessage, ServerResponse } from "node:http";
import simulatedAssessment from "./simulatedAssessment.json";

const API_URL = "https://api.anthropic.com/v1/messages";
const DEFAULT_MODEL = "claude-sonnet-5-5";
const MAX_BODY_BYTES = 12 * 1024 * 1024;

function isSimulatedAi(): boolean {
  return process.env.SIMULATE_AI !== "false";
}

const RELIABILITIES: Reliability[] = ["high", "medium", "low"];

type ClaudeSignal = {
  id: string;
  label: string;
  detail: string;
  reliability: Reliability;
};

type ClaudeSuggestion = {
  id: string;
  title: string;
  detail: string;
  priority: SuggestionPriority;
  group: UserGroup | "all";
  effort: SuggestionEffort;
};

type ClaudeGroup = {
  risk: number | null;
  level: GroupLevel;
  confidence: number;
  signals: ClaudeSignal[];
};

type ClaudeAssessment = {
  schemaVersion: number;
  imageQuality: {
    readable: boolean;
    issues: string[];
    confidence: number;
  };
  cues: ClaudeSignal[];
  suggestions: ClaudeSuggestion[];
  groups: Record<UserGroup, ClaudeGroup>;
  overall: {
    headline: string;
    detail: string;
    confidence: number;
  };
};

const responseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["schemaVersion", "imageQuality", "cues", "suggestions", "groups", "overall"],
  properties: {
    schemaVersion: { const: 1 },
    imageQuality: {
      type: "object",
      additionalProperties: false,
      required: ["readable", "issues", "confidence"],
      properties: {
        readable: { type: "boolean" },
        issues: { type: "array", items: { type: "string" } },
        confidence: { type: "integer", minimum: 0, maximum: 100 },
      },
    },
    cues: {
      type: "array",
      items: { $ref: "#/$defs/signal" },
    },
    suggestions: {
      type: "array",
      items: { $ref: "#/$defs/suggestion" },
    },
    groups: {
      type: "object",
      additionalProperties: false,
      required: ["wheelchair", "visual", "reach", "general"],
      properties: {
        wheelchair: { $ref: "#/$defs/group" },
        visual: { $ref: "#/$defs/group" },
        reach: { $ref: "#/$defs/group" },
        general: { $ref: "#/$defs/group" },
      },
    },
    overall: {
      type: "object",
      additionalProperties: false,
      required: ["headline", "detail", "confidence"],
      properties: {
        headline: { type: "string" },
        detail: { type: "string" },
        confidence: { type: "integer", minimum: 0, maximum: 100 },
      },
    },
  },
  $defs: {
    signal: {
      type: "object",
      additionalProperties: false,
      required: ["id", "label", "detail", "reliability"],
      properties: {
        id: { type: "string" },
        label: { type: "string" },
        detail: { type: "string" },
        reliability: { enum: ["high", "medium", "low"] },
      },
    },
    group: {
      type: "object",
      additionalProperties: false,
      required: ["risk", "level", "confidence", "signals"],
      properties: {
        risk: { type: ["integer", "null"], minimum: 0, maximum: 100 },
        level: { enum: ["low", "medium", "high", "unknown"] },
        confidence: { type: "integer", minimum: 0, maximum: 100 },
        signals: { type: "array", items: { $ref: "#/$defs/signal" } },
      },
    },
    suggestion: {
      type: "object",
      additionalProperties: false,
      required: ["id", "title", "detail", "priority", "group", "effort"],
      properties: {
        id: { type: "string" },
        title: { type: "string" },
        detail: { type: "string" },
        priority: { enum: ["high", "medium", "low"] },
        group: { enum: ["wheelchair", "visual", "reach", "general", "all"] },
        effort: { enum: ["low", "medium", "high"] },
      },
    },
  },
};

class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function clean(value: unknown, fallback = "", maxLength = 1200): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : fallback;
}

function toNumber(
  value: unknown,
  fallback: number | null = null,
): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function toSignal(value: unknown): Signal {
  if (!isRecord(value)) {
    return {
      id: "unclear-cue",
      label: "Unclear cue",
      detail: "The response did not include enough detail about this cue.",
      reliability: "low",
    };
  }

  const reliability = RELIABILITIES.includes(value.reliability as Reliability)
    ? (value.reliability as Reliability)
    : "low";

  return {
    id: clean(value.id, "cue", 80) || "cue",
    label: clean(value.label, "Scene cue", 120),
    detail: clean(value.detail, "No detail provided.", 1200),
    reliability,
  };
}

function toSuggestion(value: unknown, index = 0): Suggestion {
  if (!isRecord(value)) {
    return {
      id: `suggestion-${index + 1}`,
      title: `Suggested improvement ${index + 1}`,
      detail:
        "The response did not include enough detail. Verify this on site before acting.",
      priority: "medium",
      group: "all",
      effort: "medium",
    };
  }

  const priority: SuggestionPriority =
    value.priority === "high" || value.priority === "low"
      ? (value.priority as SuggestionPriority)
      : "medium";
  const group: UserGroup | "all" =
    value.group === "wheelchair" ||
    value.group === "visual" ||
    value.group === "reach" ||
    value.group === "general"
      ? (value.group as UserGroup)
      : "all";
  const effort: SuggestionEffort =
    value.effort === "low" || value.effort === "high"
      ? (value.effort as SuggestionEffort)
      : "medium";

  return {
    id: clean(value.id, `suggestion-${index + 1}`, 80),
    title: clean(value.title, `Suggested improvement ${index + 1}`, 160),
    detail: clean(
      value.detail,
      "Verify this on site; the photo may not show the full context.",
      1200,
    ),
    priority,
    group,
    effort,
  };
}

const PRIORITY_RANK: Record<SuggestionPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function sortSuggestions(suggestions: Suggestion[]): Suggestion[] {
  return [...suggestions].sort(
    (left, right) =>
      PRIORITY_RANK[left.priority] - PRIORITY_RANK[right.priority],
  );
}

function headlineFor(level: GroupLevel): string {
  switch (level) {
    case "high":
      return "Higher chance of a barrier";
    case "medium":
      return "Possible barrier — verify";
    case "low":
      return "Few obvious barriers in this photo";
    default:
      return "Can't tell reliably";
  }
}

function fallbackSignal(level: GroupLevel): Signal {
  if (level === "unknown") {
    return {
      id: "insufficient-evidence",
      label: "Insufficient evidence",
      detail:
        "The photo does not show enough usable detail to assess this group.",
      reliability: "low",
    };
  }
  return {
    id: "no-specific-cue",
    label: "No specific cue isolated",
    detail:
      "The group level is based on the overall scene evidence; no single cue was isolated.",
    reliability: "low",
  };
}

function normalizeGroup(group: UserGroup, raw: unknown): GroupResult {
  const record = isRecord(raw) ? raw : {};
  const confidence = clamp(toNumber(record.confidence, 0) ?? 0);
  const rawRisk = toNumber(record.risk, null);
  const level = record.level;

  let risk = 0;
  let resolvedLevel: GroupLevel;

  if (
    rawRisk === null ||
    level === "unknown" ||
    confidence < 35
  ) {
    resolvedLevel = "unknown";
  } else {
    risk = clamp(rawRisk);
    resolvedLevel =
      risk >= 68 ? "high" : risk >= 42 ? "medium" : "low";
  }

  const rawSignals = Array.isArray(record.signals) ? record.signals : [];
  const signals =
    rawSignals.length > 0 ? rawSignals.map(toSignal) : [fallbackSignal(resolvedLevel)];

  return {
    group,
    label: GROUP_LABELS[group],
    risk: Math.round(risk),
    level: resolvedLevel,
    confidence,
    headline: headlineFor(resolvedLevel),
    signals,
  };
}

function extractJsonObject(raw: string): string {
  let text = raw.trim();
  text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");

  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new ApiError(502, "Claude did not return a JSON object.");
  }
  return text.slice(start, end + 1);
}

export function parseClaudeAssessment(raw: string): ClaudeAssessment {
  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJsonObject(raw));
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, "Claude did not return valid JSON.");
  }

  if (!isRecord(parsed) || parsed.schemaVersion !== 1) {
    throw new ApiError(502, "Claude response has the wrong schemaVersion.");
  }

  const imageQuality = parsed.imageQuality;
  if (
    !isRecord(imageQuality) ||
    typeof imageQuality.readable !== "boolean" ||
    typeof imageQuality.confidence !== "number" ||
    !Array.isArray(imageQuality.issues)
  ) {
    throw new ApiError(502, "Claude response has an invalid imageQuality object.");
  }

  if (
    !Array.isArray(parsed.cues) ||
    !isRecord(parsed.groups) ||
    !isRecord(parsed.overall)
  ) {
    throw new ApiError(502, "Claude response is missing cues, groups, or overall.");
  }

  for (const group of GROUP_ORDER) {
    const item = parsed.groups[group];
    if (
      !isRecord(item) ||
      typeof item.level !== "string" ||
      typeof item.confidence !== "number" ||
      !Array.isArray(item.signals)
    ) {
      throw new ApiError(502, `Claude response has an invalid ${group} group.`);
    }
  }

  return parsed as unknown as ClaudeAssessment;
}

export function buildClaudePrompt(stats: ImageStats): string {
  return [
    "You are SilentNeed, a prototype visual-access triage assistant.",
    "You will receive one photo of public infrastructure and a small JSON block of image-quality metrics. Look at the image itself; do not treat the metrics as a substitute for visual evidence.",
    "",
    "Your job is to give a prototype risk index for four groups. This is not a legal, code, or accessibility certification. A higher number means there is a more visible reason to suspect a barrier for that group. It is not a calibrated probability.",
    "",
    "Groups:",
    "- wheelchair: wheelchair and mobility users. Consider steps, kerbs, route width, entrances, kiosks, seating, and other visible barriers.",
    "- visual: people with visual impairment. Consider signage, tactile/audio cues (only if visible), contrast, lighting, kiosk displays, and orientation cues.",
    "- reach: people with limited reach. Consider kiosk or counter heights, controls, operating clearance, seating, and overhead/away-from-body items.",
    "- general: the general public. Consider steps, crowding, wayfinding, kiosks, seating, and obvious street/transit barriers.",
    "",
    "Scale:",
    "- 0-41 = low",
    "- 42-67 = medium",
    "- 68-100 = high",
    "- unknown = the image does not give enough visible evidence for that group. Use risk null and level unknown. Do not use 0 to mean \"accessible\"; 0 is only a valid low score when the image shows enough evidence and no barrier-like cues.",
    "- If the image is unreadable or the infrastructure is not visible, set every group to unknown, risk null, and low confidence. Explain what is missing in imageQuality.issues and overall.detail.",
    "",
    "Evidence rules:",
    "- Assess only what is visible in the image.",
    "- Do not invent dimensions, slopes, clearances, door forces, tactile features, audio features, maintenance conditions, or whether a route is actually passable.",
    "- If a feature is only partially visible, say so in the detail and lower the confidence or reliability.",
    "- Use 1-5 top-level cues. Use 0-5 signals per group; include at least one signal when you assign a known level.",
    "- Reliability is how confident you are that the cue is actually visible and correctly read: high, medium, or low.",
    "",
    "Suggestions:",
    "- Return 1-5 practical changes that could improve the situation for the groups you assessed.",
    "- For each suggestion include a short id, title, detail, priority (high/medium/low), group (one of wheelchair/visual/reach/general/all), and effort (low/medium/high).",
    "- Focus on the most important visible barriers. Explain what to change and what to verify on site; do not claim that a change guarantees compliance.",
    "- If the image is unreadable or no useful improvement is visible, return one clear suggestion to take a better photo or inspect the site.",
    "",
    "Return ONLY one JSON object. No markdown, no code fences, no comments, no trailing commas. The object must match this schema exactly (return an instance, not the schema itself):",
    JSON.stringify(responseSchema, null, 2),
    "",
    "Image metrics from the app (supplementary):",
    JSON.stringify(stats, null, 2),
    "",
    "Now inspect the image and return your JSON assessment.",
  ].join("\n");
}

function splitDataUrl(image: string): { mediaType: string; data: string } {
  const match = /^data:([^;]+);base64,(.*)$/s.exec(image);
  if (!match) {
    throw new ApiError(400, "The image must be a base64 data URL.");
  }

  const mediaType = match[1];
  const data = match[2];
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mediaType)) {
    throw new ApiError(400, "Unsupported image type. Send JPEG, PNG, WebP, or GIF.");
  }
  if (!data) {
    throw new ApiError(400, "The image data is empty.");
  }

  return { mediaType, data };
}

async function callClaude(
  image: string,
  stats: ImageStats,
): Promise<ClaudeAssessment> {
  // TEMPORARY: return a canned assessment instead of calling Claude. The real
  // prompt/call is in callClaudeReal and is skipped while SIMULATE_AI is true
  // (the default). Set SIMULATE_AI=false to re-enable the real API path.
  if (isSimulatedAi()) {
    return parseClaudeAssessment(JSON.stringify(simulatedAssessment));
  }

  return callClaudeReal(image, stats);
}

async function callClaudeReal(
  image: string,
  stats: ImageStats,
): Promise<ClaudeAssessment> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    throw new ApiError(
      503,
      "Claude scoring is not configured. Set ANTHROPIC_API_KEY and restart the dev/preview server.",
    );
  }

  const model = process.env.CLAUDE_MODEL?.trim() || DEFAULT_MODEL;
  const url = process.env.CLAUDE_API_URL?.trim() || API_URL;
  const { mediaType, data } = splitDataUrl(image);
  const prompt = buildClaudePrompt(stats);

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 4000,
      temperature: 0,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mediaType,
                data,
              },
            },
            {
              type: "text",
              text: prompt,
            },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(90_000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new ApiError(
      502,
      `Claude API error (${response.status}). ${detail.slice(0, 300)}`.trim(),
    );
  }

  const payload = (await response.json().catch(() => null)) as {
    content?: Array<{ type?: string; text?: string }>;
    error?: { message?: string };
  } | null;

  if (payload?.error?.message) {
    throw new ApiError(502, `Claude error: ${payload.error.message}`);
  }

  const text = payload?.content?.find((entry) => entry.type === "text")?.text;
  if (!text) {
    throw new ApiError(502, "Claude did not return a text response.");
  }

  return parseClaudeAssessment(text);
}

function parseImageStats(value: unknown): ImageStats {
  if (!isRecord(value)) {
    throw new ApiError(400, "imageStats must be an object.");
  }

  const required = [
    "width",
    "height",
    "meanLuma",
    "contrast",
    "blurScore",
    "saturation",
    "edgeDensity",
  ] as const;

  for (const key of required) {
    const entry = value[key];
    if (typeof entry !== "number" || !Number.isFinite(entry)) {
      throw new ApiError(400, `imageStats.${key} must be a number.`);
    }
  }

  return value as unknown as ImageStats;
}

export function mapToAccessibilityResult(
  assessment: ClaudeAssessment,
  simulated = false,
): AccessibilityResult {
  const readable = assessment.imageQuality.readable;
  const imageConfidence = clamp(assessment.imageQuality.confidence);
  const groups = readable
    ? GROUP_ORDER.map((group) =>
        normalizeGroup(group, assessment.groups[group]),
      )
    : GROUP_ORDER.map((group) => {
        const normalized = normalizeGroup(group, assessment.groups[group]);
        return {
          ...normalized,
          level: "unknown" as const,
          risk: 0,
          confidence: 0,
          signals: [fallbackSignal("unknown")],
        };
      });

  const overallConfidence = readable
    ? Math.min(
        imageConfidence,
        clamp(toNumber(assessment.overall.confidence, imageConfidence) ?? imageConfidence),
      )
    : 0;

  const issues = assessment.imageQuality.issues
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim())
    .filter(Boolean);

  const allUnknown = groups.every((group) => group.level === "unknown");
  const overallHeadline = !readable
    ? "Can't tell reliably"
    : allUnknown
      ? "Can't tell yet"
      : clean(assessment.overall.headline, "Prototype estimate ready");
  const overallDetail = !readable
    ? "The image could not be read clearly. Try a sharper, better-lit, wider photo of the facility, entrance, or street."
    : allUnknown
      ? "The scene is readable, but this photo does not show the features that affect accessibility. Try a closer or more complete photo of the facility, entrance, kiosk, or street."
      : clean(
          assessment.overall.detail,
          "Scene evidence suggests the levels below. Treat them as a triage signal, not a verdict.",
        );

  const cueSignals = assessment.cues.length
    ? assessment.cues.map(toSignal)
    : groups.flatMap((group) => group.signals);

  const suppliedSuggestions = Array.isArray(assessment.suggestions)
    ? assessment.suggestions.map(toSuggestion)
    : [];
  const seenSuggestionIds = new Set<string>();
  const mappedSuggestions = suppliedSuggestions
    .filter((suggestion) => {
      if (seenSuggestionIds.has(suggestion.id)) return false;
      seenSuggestionIds.add(suggestion.id);
      return true;
    })
    .slice(0, 5);

  const suggestions = !readable
    ? [
        toSuggestion({
          id: "clearer-photo",
          title: "Take a clearer, better-lit photo",
          detail:
            "The image could not be read clearly. Move closer, improve lighting, and capture the entrance, route, or kiosk that matters.",
          priority: "low",
          group: "all",
          effort: "low",
        }),
      ]
    : sortSuggestions(
        mappedSuggestions.length > 0
          ? mappedSuggestions
          : suggestionsForCues(cueSignals),
      );

  return {
    groups,
    overallConfidence,
    quality: {
      good: readable && imageConfidence >= 60,
      issues,
    },
    sceneLabels: [],
    cues: cueSignals,
    suggestions,
    overallHeadline,
    overallDetail,
    disclaimer:
      "Prototype risk triage, not a compliance certificate. It cannot measure reach, slope, threshold, tactile or audio cues, or maintenance. Verify on site.",
    source: simulated ? "simulated" : "claude",
  };
}

async function readBody(req: IncomingMessage, limit: number): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;

  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > limit) {
      throw new ApiError(413, "Request body is too large.");
    }
    chunks.push(buffer);
  }

  return Buffer.concat(chunks).toString("utf8");
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

export async function handleScoreRequest(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  try {
    if (req.method !== "POST") {
      sendJson(res, 405, { message: "Use POST to score an image." });
      return;
    }

    const body = JSON.parse(await readBody(req, MAX_BODY_BYTES)) as unknown;
    if (!isRecord(body)) {
      throw new ApiError(400, "Request body must be a JSON object.");
    }

    if (typeof body.image !== "string") {
      throw new ApiError(400, "Missing image data URL.");
    }

    const stats = parseImageStats(body.imageStats);
    const assessment = await callClaude(body.image, stats);
    const result = mapToAccessibilityResult(assessment, isSimulatedAi());
    sendJson(res, 200, result);
  } catch (error) {
    if (error instanceof ApiError) {
      sendJson(res, error.status, { message: error.message });
      return;
    }

    console.error(
      "Claude scoring failed:",
      error instanceof Error ? error.message : error,
    );
    sendJson(res, 502, {
      message:
        "Claude scoring failed. Check the server logs, API key, model, and network.",
    });
  }
}