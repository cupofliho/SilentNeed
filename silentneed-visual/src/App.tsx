import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, SyntheticEvent } from "react";
import { analyzeImage, analyzeWithClaude } from "./analyzeImage";
import CameraCapture from "./CameraCapture";
import {
  GROUP_ORDER,
  GROUP_LABELS,
  type AccessibilityResult,
  type GroupLevel,
  type UserGroup,
} from "./accessibility";
import "./styles.css";

type ImageState = {
  url: string;
  width: number;
  height: number;
  label: string;
  demo: boolean;
};

type Status = "idle" | "loading" | "ready" | "error";

const DEMO_LABELS = [
  { label: "stairway", probability: 0.68 },
  { label: "kiosk", probability: 0.17 },
  { label: "traffic light", probability: 0.14 },
  { label: "bench", probability: 0.12 },
];

function makeDemoImage(): string {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 600;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#e7edf2";
  ctx.fillRect(0, 0, 900, 600);
  ctx.fillStyle = "#c9d2c4";
  ctx.fillRect(0, 430, 900, 170);

  ctx.fillStyle = "#8d7f6d";
  for (let i = 0; i < 7; i++) {
    ctx.fillRect(90 + i * 8, 400 - i * 34, 96, 12);
  }

  ctx.fillStyle = "#aebfd0";
  ctx.beginPath();
  ctx.moveTo(450, 430);
  ctx.lineTo(610, 320);
  ctx.lineTo(680, 320);
  ctx.lineTo(520, 430);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#d9d2c4";
  ctx.fillRect(300, 250, 150, 180);
  ctx.fillStyle = "#40505c";
  ctx.fillRect(320, 285, 110, 80);
  ctx.strokeStyle = "#8f8778";
  ctx.lineWidth = 4;
  ctx.strokeRect(300, 250, 150, 180);

  ctx.fillStyle = "#3d4650";
  ctx.fillRect(700, 160, 12, 120);
  ctx.fillStyle = "#d6a52a";
  ctx.beginPath();
  ctx.arc(706, 190, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d9dedb";
  ctx.beginPath();
  ctx.arc(706, 245, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#8b5f3d";
  ctx.fillRect(180, 405, 120, 14);
  ctx.fillRect(190, 419, 10, 45);
  ctx.fillRect(280, 419, 10, 45);

  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.arc(760, 470, 48, 0, Math.PI * 2);
  ctx.fill();

  return canvas.toDataURL("image/png");
}

function confidenceLabel(confidence: number): "High" | "Medium" | "Low" {
  if (confidence >= 70) return "High";
  if (confidence >= 40) return "Medium";
  return "Low";
}

function levelLabel(level: GroupLevel): string {
  switch (level) {
    case "high":
      return "High";
    case "medium":
      return "Medium";
    case "low":
      return "Low";
    default:
      return "Can't tell";
  }
}

function cssLevel(level: GroupLevel): "high" | "medium" | "low" | "unknown" {
  return level === "unknown" ? "unknown" : level;
}

function suggestionGroupLabel(group: UserGroup | "all"): string {
  return group === "all" ? "All groups" : GROUP_LABELS[group];
}

function buildSummary(
  result: AccessibilityResult,
  selected: UserGroup[],
): string {
  const lines = ["SilentNeed visual access check (prototype)"];
  lines.push(`${result.overallHeadline}: ${result.overallDetail}`);
  for (const group of result.groups) {
    if (!selected.includes(group.group)) continue;
    const riskText =
      group.level === "unknown"
        ? "risk not assessed"
        : `risk index ${group.risk}/100`;
    lines.push(`- ${group.label}: ${group.headline} (${riskText}, confidence ${group.confidence})`);
    for (const signal of group.signals) {
      lines.push(`  - ${signal.label}: ${signal.detail}`);
    }
  }

  if (result.suggestions.length > 0) {
    lines.push("Suggested improvements:");
    for (const suggestion of result.suggestions) {
      const group =
        suggestion.group === "all"
          ? "all groups"
          : GROUP_LABELS[suggestion.group];
      lines.push(
        `- [${suggestion.priority}] ${suggestion.title} (${group}, effort: ${suggestion.effort}): ${suggestion.detail}`,
      );
    }
  }

  lines.push(result.disclaimer);
  return lines.join("\n");
}

export default function App() {
  const [image, setImage] = useState<ImageState | null>(null);
  const [result, setResult] = useState<AccessibilityResult | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [selectedGroups, setSelectedGroups] = useState<UserGroup[]>([
    ...GROUP_ORDER,
  ]);
  const [demoMode, setDemoMode] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle",
  );

  const imgRef = useRef<HTMLImageElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (!image || !imageLoaded) return;
    const img = imgRef.current;
    if (!img) return;

    let cancelled = false;
    setStatus("loading");

    const run = async () => {
      if (demoMode) {
        return analyzeImage(img, {
          sceneLabels: DEMO_LABELS,
          source: "demo",
        });
      }
      return analyzeWithClaude(img);
    };

    run()
      .then((next) => {
        if (cancelled) return;
        setResult(next);
        setStatus("ready");
      })
      .catch((caught) => {
        if (cancelled) return;
        console.error(caught);
        setError(
          caught instanceof Error && caught.message
            ? caught.message
            : "The image could not be analysed. Try a different file or a current browser.",
        );
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [image?.url, imageLoaded, demoMode]);

  function loadFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file (JPEG, PNG, WebP or similar).");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError("That image is larger than 25 MB. Try a smaller photo.");
      return;
    }

    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;

    setImage({
      url,
      width: 0,
      height: 0,
      label: file.name,
      demo: false,
    });
    setDemoMode(false);
    setResult(null);
    setError(null);
    setCopyState("idle");
    setStatus("loading");
    setImageLoaded(false);
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) loadFile(file);
    event.target.value = "";
  }

  function onImageLoad(event: SyntheticEvent<HTMLImageElement>) {
    const img = event.currentTarget;
    setImage((prev) =>
      prev
        ? { ...prev, width: img.naturalWidth, height: img.naturalHeight }
        : prev,
    );
    setImageLoaded(true);
  }

  function loadDemo() {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    const url = makeDemoImage();
    if (!url) {
      setError("The demo image could not be created in this browser.");
      return;
    }
    setImage({
      url,
      width: 900,
      height: 600,
      label: "Demo illustration",
      demo: true,
    });
    setDemoMode(true);
    setResult(null);
    setError(null);
    setCopyState("idle");
    setStatus("loading");
    setImageLoaded(false);
  }

  function clearImage() {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setImage(null);
    setResult(null);
    setError(null);
    setCopyState("idle");
    setStatus("idle");
    setImageLoaded(false);
    setDemoMode(false);
  }

  function handleCameraCapture(file: File) {
    setCameraOpen(false);
    loadFile(file);
  }

  function toggleGroup(group: UserGroup) {
    setSelectedGroups((prev) =>
      prev.includes(group)
        ? prev.filter((entry) => entry !== group)
        : [...prev, group],
    );
  }

  async function copySummary() {
    if (!result) return;
    const text = buildSummary(result, selectedGroups);
    try {
      await navigator.clipboard.writeText(text);
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 1800);
    } catch {
      setCopyState("error");
    }
  }

  const visibleGroups = result
    ? result.groups.filter((group) => selectedGroups.includes(group.group))
    : [];
  const allGroupsSelected = selectedGroups.length === GROUP_ORDER.length;

  return (
    <main className="app">
      <header className="hero">
        <div className="brand-row">
          <span className="brand-mark" aria-hidden="true">
            SN
          </span>
          <span className="brand-wordmark">SilentNeed</span>
          <span className="brand-pill">Prototype</span>
        </div>
        <p className="kicker">Visual access check</p>
        <h1>One photo. A first guess at who might be locked out.</h1>
        <p className="lede">
          Upload a photo of infrastructure. The app looks at image quality and
          readable scene cues, then gives a prototype risk index for different
          groups — with a clear “can’t tell” when the picture is not enough. It
          also suggests practical changes to check on site; treat those as
          triage, not compliance guidance.
        </p>
        <p className="privacy-note">
          AI analysis runs through a server-side proxy. The demo
          stays in your browser.
        </p>
      </header>

      <section className="workspace">
        <div className="stage">
                  {cameraOpen ? (
                    <CameraCapture
                      onCapture={handleCameraCapture}
                      onClose={() => setCameraOpen(false)}
                    />
                  ) : !image ? (
                    <div className="dropzone">
                      <input
                        id="image-upload"
                        type="file"
                        accept="image/*"
                        onChange={onFileChange}
                        className="sr-only"
                      />
                      <div className="dropzone-icon" aria-hidden="true">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 16V4m0 0 4 4m-4-4L8 8" />
                          <path d="M4 15v2a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-2" />
                        </svg>
                      </div>
                      <label className="dropzone-main" htmlFor="image-upload">
                        <strong>Drop a photo here or choose one</strong>
                        <span>
                          A facility, entrance, kiosk, bus stop, street or other
                          public infrastructure. One image is enough for a first pass.
                        </span>
                      </label>
                      <div className="dropzone-actions">
                        <button
                          type="button"
                          className="button"
                          onClick={() => setCameraOpen(true)}
                        >
                          Use camera
                        </button>
                        <label className="button button-ghost" htmlFor="image-upload">
                          Choose photo
                        </label>
                        <button
                          type="button"
                          className="button button-ghost"
                          onClick={loadDemo}
                        >
                          Try the demo
                        </button>
                      </div>
                      <div className="dropzone-tips" aria-label="What to photograph">
                        <span>Entrance</span>
                        <span>Route</span>
                        <span>Kiosk or stop</span>
                      </div>
                    </div>
                  ) : (
            <div className="image-wrap">
              <figure className="photo">
                <img
                  ref={imgRef}
                  src={image.url}
                  alt={
                    image.demo
                      ? "Illustrative demo scene of infrastructure"
                      : "Uploaded infrastructure scene"
                  }
                  onLoad={onImageLoad}
                  draggable={false}
                />
                <figcaption>
                  <span>{image.label}</span>
                  <span>
                    {image.demo ? "Preset scene cues" : image.width && image.height
                        ? `${image.width} × ${image.height}`
                        : "Reading image…"}
                  </span>
                </figcaption>
              </figure>

              <div className="image-toolbar">
                <button
                  type="button"
                  className="button"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Choose another
                </button>
                <button
                  type="button"
                  className="button button-ghost"
                  onClick={() => setCameraOpen(true)}
                >
                  Camera
                </button>
                <button
                  type="button"
                  className="button button-ghost"
                  onClick={loadDemo}
                >
                  Demo
                </button>
                <button
                  type="button"
                  className="button button-ghost"
                  onClick={clearImage}
                >
                  Clear
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={onFileChange}
                  hidden
                />
              </div>
            </div>
          )}
        </div>

        <aside className="panel">
          <div className="panel-section">
            <h2 className="section-title">Who is affected?</h2>
            <div className="chips" role="group" aria-label="Choose who to assess">
              {GROUP_ORDER.map((group) => {
                const active = selectedGroups.includes(group);
                return (
                  <button
                    key={group}
                    type="button"
                    className={`chip ${active ? "active" : ""}`}
                    aria-pressed={active}
                    onClick={() => toggleGroup(group)}
                  >
                    {GROUP_LABELS[group]}
                  </button>
                );
              })}
            </div>
            <p className="hint">
              {allGroupsSelected
                ? "All groups are shown. Turn groups off to focus the summary."
                : "Showing a subset. The full analysis still uses all groups."}
            </p>
          </div>

          <div className="panel-section">
            <div className="result-head">
              <h2 className="section-title">Estimate</h2>
              {result && (
                <span className="confidence-pill">
                  {result.source === "claude"
                    ? "Claude"
                    : result.source === "simulated"
                      ? "Simulated"
                      : result.source === "demo"
                        ? "Demo"
                        : "Local"}
                  {" · "}Evidence: {confidenceLabel(result.overallConfidence)}
                </span>
              )}
            </div>

            <div className="result" aria-live="polite">
              {!image && (
                <p className="placeholder">
                  Upload a photo or try the demo to see a prototype estimate.
                </p>
              )}

              {image && status === "loading" && (
                <div className="loading">
                  <span className="spinner" aria-hidden="true" />
                  <p>
                    {demoMode
                      ? "Preparing the demo estimate…"
                      : "Preparing the AI estimate…"}
                  </p>
                </div>
              )}

              {image && status === "error" && (
                <div className="error-box">
                  <strong>Could not analyse this image.</strong>
                  <p>{error ?? "Try another file or a current browser."}</p>
                </div>
              )}

              {result && status === "ready" && (
                <>
                  <div className="overall">
                    <p className="eyebrow">Prototype estimate</p>
                    <h3>{result.overallHeadline}</h3>
                    <p>{result.overallDetail}</p>
                    {result.overallConfidence < 40 && (
                      <p className="warning">
                        Low confidence: this image may be too blurry, too dark,
                        too small, or too generic to support a reliable answer.
                      </p>
                    )}
                    {image?.demo && (
                      <p className="demo-note">
                        Demo: an illustrative scene with preset scene labels.
                        Upload a real photo to run the image analysis.
                      </p>
                    )}
                  </div>

                  <div className="group-grid">
                    {visibleGroups.map((group) => (
                      <article
                        className={`group-card ${cssLevel(group.level)}`}
                        key={group.group}
                      >
                        <div className="group-head">
                          <h3>{group.label}</h3>
                          <span className={`risk-badge ${cssLevel(group.level)}`}>
                            {levelLabel(group.level)}
                          </span>
                        </div>

                        <div className="risk-line">
                          <div className="risk-bar" aria-hidden="true">
                            <span
                              className={`risk-fill ${cssLevel(group.level)}`}
                              style={{
                                width:
                                  group.level === "unknown"
                                    ? "0%"
                                    : `${group.risk}%`,
                              }}
                            />
                          </div>
                          <span className="risk-value">
                            {group.level === "unknown" ? (
                              <span className="not-assessed">Not assessed</span>
                            ) : (
                              <>
                                {group.risk}
                                <span>/100</span>
                              </>
                            )}
                          </span>
                        </div>

                        <p className="group-headline">{group.headline}</p>

                        {group.signals.length > 0 ? (
                          <ul className="signal-list">
                            {group.signals.map((signal) => (
                              <li key={signal.id}>
                                <strong>{signal.label}</strong>
                                <span>{signal.detail}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="muted">
                            No clear scene cue for this group in this photo.
                          </p>
                        )}
                      </article>
                    ))}
                  </div>

                  {result.suggestions.length > 0 && (
                    <section
                      className="suggestion-card"
                      aria-labelledby="suggestions-title"
                    >
                      <div className="suggestion-head">
                        <div>
                          <p className="eyebrow">What could change</p>
                          <h2 id="suggestions-title">Suggested improvements</h2>
                        </div>
                        <span className="suggestion-count">
                          {result.suggestions.length}
                        </span>
                      </div>
                      <p className="suggestion-intro">
                        Prototype ideas based on what is visible. Verify on site;
                        these are not compliance recommendations.
                      </p>
                      <ol className="suggestion-list">
                        {result.suggestions.map((suggestion) => (
                          <li key={suggestion.id} className="suggestion-item">
                            <div className="suggestion-top">
                              <span
                                className={`priority-pill ${suggestion.priority}`}
                              >
                                {suggestion.priority}
                              </span>
                              <strong>{suggestion.title}</strong>
                            </div>
                            <p>{suggestion.detail}</p>
                            <div className="suggestion-meta">
                              <span>{suggestionGroupLabel(suggestion.group)}</span>
                              <span>Effort: {suggestion.effort}</span>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </section>
                  )}

                  {visibleGroups.length === 0 && (
                    <p className="placeholder">
                      Select at least one group to see an estimate.
                    </p>
                  )}

                  <div className="detail-grid">
                    <div>
                      <h4 className="subhead">Image quality</h4>
                      {result.quality.issues.length > 0 ? (
                        <ul className="quality-list">
                          {result.quality.issues.map((issue) => (
                            <li key={issue}>{issue}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="muted">
                          No obvious quality problems. This is not a full image
                          audit.
                        </p>
                      )}
                    </div>

                    <div>
                      <h4 className="subhead">Scene cues</h4>
                      {result.cues.length > 0 ? (
                        <ul className="quality-list">
                          {result.cues.map((cue) => (
                            <li key={cue.id}>
                              <strong>{cue.label}</strong> — {cue.detail}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="muted">
                          No scene cue was strong enough to use.
                        </p>
                      )}
                    </div>
                  </div>

                  {result.source !== "claude" && (
                    <details className="scene-labels">
                      <summary>Scene labels the model saw</summary>
                      {result.sceneLabels.length > 0 ? (
                        <ul>
                          {result.sceneLabels.map((label) => (
                            <li key={label.label}>
                              {label.label} — {Math.round(label.probability * 100)}%
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>No labels were returned.</p>
                      )}
                    </details>
                  )}

                  <div className="result-actions">
                    <button
                      type="button"
                      className="button"
                      onClick={copySummary}
                    >
                      {copyState === "copied"
                        ? "Copied"
                        : copyState === "error"
                          ? "Copy failed"
                          : "Copy summary"}
                    </button>
                    <p className="disclaimer">{result.disclaimer}</p>
                  </div>
                </>
              )}
            </div>
          </div>
        </aside>
      </section>
    </main>
  );
}