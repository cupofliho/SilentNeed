import { assessIndependence } from "./assessment";
import type { IndependenceResult, ModelSource, Profile } from "./types";

export type ModelMode = "auto" | "simulated" | "real" | "hermes";
export type ConcreteModelMode = Exclude<ModelMode, "auto">;

export type ModelStatus = {
  realConfigured: boolean;
  realReason: string;
  realModel?: string;
  realProvider?: string;
  hermesAvailable: boolean;
  hermesReason: string;
  defaultEngine: ConcreteModelMode;
};

export type RunResult = {
  result: IndependenceResult;
  notice?: string;
};

export async function fetchModelStatus(): Promise<ModelStatus> {
  try {
    const response = await fetch("/api/model/status");
    if (!response.ok) throw new Error(`Status request failed (${response.status})`);
    return (await response.json()) as ModelStatus;
  } catch {
    return {
      realConfigured: false,
      realReason: "Model status unavailable",
      hermesAvailable: false,
      hermesReason: "Model status unavailable",
      defaultEngine: "simulated",
    };
  }
}

export function resolveMode(
  mode: ModelMode,
  status: ModelStatus | null,
): ConcreteModelMode {
  if (mode !== "auto") return mode;
  if (status?.defaultEngine === "real" || status?.defaultEngine === "hermes") {
    return status.defaultEngine;
  }
  return "simulated";
}

function fallbackNotice(mode: ConcreteModelMode): string {
  return mode === "real"
    ? "Real model unavailable — local simulation used."
    : "Assistant bridge unavailable — local simulation used.";
}

export async function runAssessmentWithEngine(
  profile: Profile,
  mode: ConcreteModelMode,
): Promise<RunResult> {
  if (mode === "simulated") {
    return { result: assessIndependence(profile) };
  }

  try {
    const response = await fetch("/api/assess", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile, engine: mode }),
    });
    const payload = (await response.json().catch(() => null)) as
      | {
          source?: ModelSource;
          result?: IndependenceResult;
          reason?: string;
        }
      | null;

    if (!response.ok || !payload) {
      throw new Error(payload?.reason ?? `Model request failed (${response.status})`);
    }

    if (payload.source === "simulated" && payload.result) {
      return {
        result: payload.result,
        notice: fallbackNotice(mode),
      };
    }

    if (payload.result) {
      return { result: payload.result };
    }

    throw new Error("Model response was missing a result");
  } catch {
    return {
      result: {
        ...assessIndependence(profile),
        source: "simulated",
        model: "local-rules",
        notice: fallbackNotice(mode),
      },
      notice: fallbackNotice(mode),
    };
  }
}