import {
  assessAccessibility,
  type AccessibilityResult,
  type SceneLabel,
} from "./accessibility";
import { computeImageStats } from "./imageStats";

export type AnalyzeImageOptions = {
  /** Predefined labels, used by the demo so it does not need the model. */
  sceneLabels?: SceneLabel[];
  /** Set false to skip the scene model and rely on image-quality checks only. */
  useSceneModel?: boolean;
  /** Provenance shown in the UI. */
  source?: "local" | "demo";
};

function prepareImage(
  image: HTMLImageElement,
  maxDimension = 720,
): { stats: ReturnType<typeof computeImageStats>; width: number; height: number } {
  const scale = Math.min(
    1,
    maxDimension / Math.max(image.naturalWidth, image.naturalHeight),
  );
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser could not read the image.");

  ctx.drawImage(image, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const stats = computeImageStats(
    imageData,
    image.naturalWidth,
    image.naturalHeight,
  );

  return { stats, width, height };
}

async function getSceneLabels(
  image: HTMLImageElement,
  options: AnalyzeImageOptions,
): Promise<SceneLabel[]> {
  if (options.sceneLabels) return options.sceneLabels;
  if (options.useSceneModel === false) return [];

  // Load TensorFlow.js only when a real photo needs scene classification.
  const { classifyScene } = await import("./sceneClassifier");
  return classifyScene(image);
}

export async function analyzeImage(
  image: HTMLImageElement,
  options: AnalyzeImageOptions = {},
): Promise<AccessibilityResult> {
  const { stats } = prepareImage(image, 720);
  const sceneLabels = await getSceneLabels(image, options);

  return {
    ...assessAccessibility({ stats, sceneLabels }),
    source: options.source ?? "local",
  };
}

function imageToJpegDataUrl(
  image: HTMLImageElement,
  maxDimension = 1400,
  quality = 0.82,
): string {
  const scale = Math.min(
    1,
    maxDimension / Math.max(image.naturalWidth, image.naturalHeight),
  );
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser could not prepare the image for Claude.");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", quality);
}

function errorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}

function isAccessibilityResult(value: unknown): value is AccessibilityResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Partial<AccessibilityResult>;
  return (
    Array.isArray(result.groups) &&
    Array.isArray(result.cues) &&
    (result.source === "local" ||
      result.source === "claude" ||
      result.source === "demo" ||
      result.source === "simulated")
  );
}

/**
 * Sends the photo and lightweight metrics to the same-origin /api/score proxy.
 * The proxy keeps the Anthropic key server-side and returns a validated
 * AccessibilityResult.
 */
export async function analyzeWithClaude(
  image: HTMLImageElement,
): Promise<AccessibilityResult> {
  const { stats } = prepareImage(image, 720);
  const imageDataUrl = imageToJpegDataUrl(image, 1400, 0.82);

  const response = await fetch("/api/score", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ image: imageDataUrl, imageStats: stats }),
  });

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      errorMessage(payload, `Claude scoring failed (${response.status}).`),
    );
  }

  if (!isAccessibilityResult(payload)) {
    throw new Error("Claude scoring returned an unexpected response.");
  }

  return payload;
}