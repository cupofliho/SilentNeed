import { execFile, spawnSync } from "node:child_process";
import { promisify } from "node:util";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { CATEGORY_LABELS, LEVEL_SUMMARY, assessIndependence } from "../src/assessment";
import {
  DIGITAL_OPTIONS,
  HEARING_OPTIONS,
  MOBILITY_OPTIONS,
  STAGE_OPTIONS,
  VISION_OPTIONS,
} from "../src/assessment";
import type {
  Barrier,
  BarrierCategory,
  Impact,
  IndependenceResult,
  IndependenceLevel,
  Profile,
} from "../src/types";

const execFileAsync = promisify(execFile) as (
  file: string,
  args: string[],
  options: { timeout: number; maxBuffer: number; cwd?: string },
) => Promise<{ stdout: string; stderr: string }>;

const SYSTEM_PROMPT = `You are an accessibility assessment engine for Singapore, focused on independent living and accessibility barriers for older adults and people with disabilities.

Given a profile, identify physical, sensory, digital, and journey barriers. Suggest practical infrastructure, service, digital, and support changes. Use respectful, person-first language. Do not ask questions. Assume reasonable context where needed and note any assumptions in the summary.

Return only a JSON object with this exact shape:
{
  "score": 0-100,
  "level": "Independent" | "Needs support" | "High support" | "Substantial support",
  "summary": "string",
  "barriers": [
    {
      "category": "physical" | "sensory" | "digital" | "journey",
      "title": "string",
      "detail": "string",
      "impact": "high" | "medium" | "low",
      "recommendation": "string",
      "policy": "string"
    }
  ],
  "recommendations": ["string"]
}

In the profile, "none" means no barrier in that area. Use the labels as given. Only list barriers for the domains described; if a domain is omitted, there is no reported barrier in that area. Do not infer a disability or barrier from the absence of a mention. Do not include markdown, explanations, or questions. Return only the JSON object.`;

const CATEGORIES = new Set<BarrierCategory>(["physical", "sensory", "digital", "journey"]);
const IMPACTS = new Set<Impact>(["high", "medium", "low"]);

type NormalizedAssessment = {
  score: number;
  level: IndependenceLevel;
  summary: string;
  barriers: Barrier[];
  recommendations: string[];
  model: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJson(content: string): unknown {
  const trimmed = content.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced?.[1] ?? trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error("Model output was not valid JSON.");
  }
}

function levelForScore(score: number): IndependenceLevel {
  if (score >= 80) return "Independent";
  if (score >= 65) return "Needs support";
  if (score >= 45) return "High support";
  return "Substantial support";
}

function normalizeBarriers(value: unknown): Barrier[] | null {
  if (!Array.isArray(value)) return null;

  const barriers: Barrier[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;

    const category = item.category;
    const impact = item.impact;
    if (typeof category !== "string" || !CATEGORIES.has(category as BarrierCategory)) continue;
    if (typeof impact !== "string" || !IMPACTS.has(impact as Impact)) continue;
    if (typeof item.title !== "string" || typeof item.detail !== "string") continue;
    if (typeof item.recommendation !== "string" || typeof item.policy !== "string") continue;

    barriers.push({
      id: `m_${barriers.length + 1}_${Date.now().toString(36)}`,
      category: category as BarrierCategory,
      title: item.title,
      detail: item.detail,
      impact: impact as Impact,
      recommendation: item.recommendation,
      policy: item.policy,
    });
  }

  return barriers.length > 0 ? barriers : null;
}

function mentionsAbsentDomain(text: string, profile: Profile): boolean {
  const lowered = text.toLowerCase();

  if (
    profile.hearing === "none" &&
    /\b(no hearing|cannot hear|can't hear|deaf|hearing loss|hard of hearing|auditory-only|audio-only|no auditory)\b/.test(
      lowered,
    )
  ) {
    return true;
  }

  if (
    profile.vision === "none" &&
    /\b(no vision|blind|blindness|cannot see|can't see|vision loss|low vision|severe vision)\b/.test(
      lowered,
    )
  ) {
    return true;
  }

  if (
    profile.mobility === "none" &&
    /\b(no mobility|cannot walk|can't walk|mobility aid|wheelchair|walker|rollator|cane|fatigue|limited mobility)\b/.test(
      lowered,
    )
  ) {
    return true;
  }

  return false;
}

function filterBarriersForProfile(barriers: Barrier[], profile: Profile): Barrier[] {
  return barriers.filter((barrier) =>
    !mentionsAbsentDomain(
      `${barrier.title} ${barrier.detail} ${barrier.recommendation}`,
      profile,
    ),
  );
}

function normalizeModelResponse(
  value: unknown,
  profile: Profile,
  model: string,
): NormalizedAssessment | null {
  if (!isRecord(value)) return null;

  const rawBarriers = normalizeBarriers(value.barriers);
  if (!rawBarriers) return null;

  const barriers = filterBarriersForProfile(rawBarriers, profile);
  if (barriers.length === 0) return null;

  const penalty = barriers.reduce(
    (total, barrier) =>
      total + (barrier.impact === "high" ? 12 : barrier.impact === "medium" ? 6 : 2),
    0,
  );
  const score = Math.max(0, 100 - penalty);
  const level = levelForScore(score);
  const top = barriers[0];
  const topCategory = top ? CATEGORY_LABELS[top.category].toLowerCase() : "accessibility";
  const summary = `${profile.person.trim() || "This profile"} faces ${barriers.length} barrier${
    barriers.length === 1 ? "" : "s"
  } across the selected journey stages. The highest-impact area is ${topCategory}. ${LEVEL_SUMMARY[level]}`;

  const recommendations = Array.isArray(value.recommendations)
    ? value.recommendations
        .filter(
          (item): item is string =>
            typeof item === "string" && item.trim().length > 0,
        )
        .filter((item) => !mentionsAbsentDomain(item, profile))
        .slice(0, 8)
    : [];

  return {
    score,
    level,
    summary,
    barriers,
    recommendations:
      recommendations.length > 0
        ? recommendations
        : [...new Set(barriers.map((barrier) => barrier.recommendation))],
    model,
  };
}

function buildResult(
  profile: Profile,
  normalized: NormalizedAssessment,
  source: "real" | "hermes",
): IndependenceResult {
  return {
    id: `sj_${source}_${Date.now().toString(36)}`,
    person: profile.person.trim(),
    profile,
    score: normalized.score,
    level: normalized.level,
    summary: normalized.summary,
    barriers: normalized.barriers,
    recommendations: normalized.recommendations,
    createdAt: new Date().toISOString(),
    source,
    model: normalized.model,
  };
}

function realConfig() {
  const rawBaseUrl = process.env.MODEL_API_BASE_URL ?? "";
  const baseUrl = rawBaseUrl.replace(/\/+$/, "");
  const apiKey = process.env.MODEL_API_KEY ?? "";
  const rawModel = process.env.MODEL_NAME ?? "";
  const model = rawModel && rawModel !== "undefined" && rawModel !== "null" ? rawModel : "";
  const configured = Boolean(baseUrl && apiKey && model && /^https?:\/\//.test(baseUrl));
  return { baseUrl, apiKey, model, configured };
}

function getModelStatus() {
  const { baseUrl, apiKey, model, configured } = realConfig();
  let provider: string | undefined;
  if (baseUrl) {
    try {
      provider = new URL(baseUrl).host;
    } catch {
      provider = undefined;
    }
  }

  const hermes = spawnSync("hermes", ["--version"], { encoding: "utf8", timeout: 5000 });
  const hermesAvailable = hermes.status === 0;

  const realReason = configured
    ? "ok"
    : !baseUrl
      ? "MODEL_API_BASE_URL not set"
      : !apiKey
        ? "MODEL_API_KEY not set"
        : !model
          ? "MODEL_NAME is not set (or is 'undefined')"
          : "MODEL_API_BASE_URL must start with http:// or https://";

  return {
    realConfigured: configured,
    realReason,
    realModel: configured ? model : undefined,
    realProvider: configured ? provider : undefined,
    hermesAvailable,
    hermesReason: hermesAvailable ? "ok" : "hermes CLI not found",
    defaultEngine: configured ? "real" : hermesAvailable ? "hermes" : "simulated",
  };
}

function labelFor<T extends string>(
  options: { value: T; label: string }[],
  value: T,
): string {
  return options.find((option) => option.value === value)?.label ?? value;
}

export function describeProfile(profile: Profile): string {
  const stages =
    profile.stages
      .map((stage) => STAGE_OPTIONS.find((option) => option.value === stage)?.label ?? stage)
      .join("; ") || "None selected";
  const domains: string[] = [];
  if (profile.mobility !== "none") {
    domains.push(`Mobility: ${labelFor(MOBILITY_OPTIONS, profile.mobility)}`);
  }
  if (profile.vision !== "none") {
    domains.push(`Vision: ${labelFor(VISION_OPTIONS, profile.vision)}`);
  }
  if (profile.hearing !== "none") {
    domains.push(`Hearing: ${labelFor(HEARING_OPTIONS, profile.hearing)}`);
  }

  return [
    `Person or label: ${profile.person.trim() || "Not provided"}`,
    `Age band: ${profile.ageBand}`,
    ...domains,
    `Digital confidence: ${labelFor(DIGITAL_OPTIONS, profile.digitalConfidence)}`,
    `Journey stages: ${stages}`,
    `Activity: ${profile.activity.trim() || "Not provided"}`,
  ].join("\n");
}

async function callRealModel(profile: Profile): Promise<NormalizedAssessment> {
  const { baseUrl, apiKey, model, configured } = realConfig();
  if (!configured) {
    throw new Error(
      "Real model is not configured. Set MODEL_API_BASE_URL, MODEL_API_KEY, and a valid MODEL_NAME.",
    );
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `Profile:\n${describeProfile(profile)}` },
      ],
    }),
    signal: AbortSignal.timeout(45_000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Real model HTTP ${response.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`,
    );
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("Real model returned no content.");
  }

  const normalized = normalizeModelResponse(parseJson(content), profile, model);
  if (!normalized) {
    throw new Error("Real model returned an unsupported result shape.");
  }
  return normalized;
}

async function callHermesModel(profile: Profile): Promise<NormalizedAssessment> {
  const prompt = `${SYSTEM_PROMPT}\n\nProfile:\n${describeProfile(profile)}`;
  try {
    const { stdout } = await execFileAsync("hermes", ["-z", prompt], {
      timeout: 120_000,
      maxBuffer: 10 * 1024 * 1024,
      cwd: process.cwd(),
    });
    const normalized = normalizeModelResponse(parseJson(stdout), profile, "Hermes agent");
    if (!normalized) {
      throw new Error("Assistant bridge returned an unsupported result shape.");
    }
    return normalized;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Assistant bridge failed.";
    throw new Error(`Assistant bridge failed: ${message}`);
  }
}

function isProfile(value: unknown): value is Profile {
  if (!isRecord(value)) return false;
  return (
    typeof value.person === "string" &&
    typeof value.ageBand === "string" &&
    typeof value.mobility === "string" &&
    typeof value.vision === "string" &&
    typeof value.hearing === "string" &&
    typeof value.digitalConfidence === "string" &&
    typeof value.activity === "string" &&
    Array.isArray(value.stages) &&
    value.stages.every((stage) =>
      ["home", "transport", "destination", "digital", "social"].includes(String(stage)),
    )
  );
}

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let data = "";
    let size = 0;

    req.on("data", (chunk) => {
      const text = typeof chunk === "string" ? chunk : chunk.toString();
      size += Buffer.byteLength(text);
      if (size > 200_000) {
        reject(new Error("Request body too large."));
        req.destroy();
        return;
      }
      data += text;
    });

    req.on("end", () => {
      if (!data) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error("Invalid JSON body."));
      }
    });

    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

export async function handleAssess(req: IncomingMessage, res: ServerResponse) {
  try {
    const body = (await readJsonBody(req)) as { profile?: unknown; engine?: unknown };
    if (!isProfile(body.profile)) {
      sendJson(res, 400, { reason: "Invalid profile." });
      return;
    }

    const requested =
      body.engine === "real" || body.engine === "hermes" ? body.engine : "auto";

    if (requested === "auto") {
      const status = getModelStatus();
      if (status.defaultEngine === "real") {
        const normalized = await callRealModel(body.profile);
        sendJson(res, 200, {
          source: "real",
          result: buildResult(body.profile, normalized, "real"),
        });
        return;
      }
      if (status.defaultEngine === "hermes") {
        const normalized = await callHermesModel(body.profile);
        sendJson(res, 200, {
          source: "hermes",
          result: buildResult(body.profile, normalized, "hermes"),
        });
        return;
      }
      sendJson(res, 200, {
        source: "simulated",
        result: assessIndependence(body.profile),
        reason: "Local simulation used.",
      });
      return;
    }

    if (requested === "real") {
      const normalized = await callRealModel(body.profile);
      sendJson(res, 200, {
        source: "real",
        result: buildResult(body.profile, normalized, "real"),
      });
      return;
    }

    const normalized = await callHermesModel(body.profile);
    sendJson(res, 200, {
      source: "hermes",
      result: buildResult(body.profile, normalized, "hermes"),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Model request failed.";
    sendJson(res, 502, { reason: message });
  }
}

export function handleModelStatus(_req: IncomingMessage, res: ServerResponse) {
  sendJson(res, 200, getModelStatus());
}

export function modelApi(): Plugin {
  const middleware = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = new URL(req.url ?? "/", "http://localhost").pathname;

    if (path === "/api/model/status" && req.method === "GET") {
      handleModelStatus(req, res);
      return;
    }

    if (path === "/api/assess" && req.method === "POST") {
      void handleAssess(req, res).catch(() => {
        if (!res.headersSent) sendJson(res, 500, { reason: "Internal server error." });
      });
      return;
    }

    next();
  };

  return {
    name: "silentaccess-model-api",
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}