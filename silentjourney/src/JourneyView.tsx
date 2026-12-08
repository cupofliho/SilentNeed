import { useEffect, useRef, useState } from "react";
import {
  AGE_BANDS,
  DIGITAL_OPTIONS,
  HEARING_OPTIONS,
  MOBILITY_OPTIONS,
  PRESETS,
  STAGE_OPTIONS,
  VISION_OPTIONS,
} from "./assessment";
import {
  fetchModelStatus,
  resolveMode,
  runAssessmentWithEngine,
  type ModelMode,
  type ModelStatus,
} from "./model";
import {
  Badge,
  CategoryBadge,
  ImpactBadge,
  LevelBadge,
  ScoreRing,
} from "./ui";
import type { IndependenceResult, JourneyStage, Profile } from "./types";

const EMPTY_PROFILE: Profile = {
  person: "",
  ageBand: "65-74",
  mobility: "walker",
  vision: "low",
  hearing: "none",
  digitalConfidence: "medium",
  stages: ["transport", "destination"],
  activity: "Attend a medical appointment",
};

type Props = {
  onComplete: (result: IndependenceResult) => void;
  onOpenAction: () => void;
};

export function JourneyView({ onComplete, onOpenAction }: Props) {
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);
  const [preset, setPreset] = useState("");
  const [result, setResult] = useState<IndependenceResult | null>(null);
  const [mode, setMode] = useState<ModelMode>("auto");
  const [modelStatus, setModelStatus] = useState<ModelStatus | null>(null);
  const [running, setRunning] = useState(false);
  const [runNotice, setRunNotice] = useState("");
  const resultRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    fetchModelStatus().then((status) => {
      if (active) setModelStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

  function updateField<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile((previous) => ({ ...previous, [key]: value }));
  }

  function toggleStage(stage: JourneyStage) {
    setProfile((previous) => ({
      ...previous,
      stages: previous.stages.includes(stage)
        ? previous.stages.filter((item) => item !== stage)
        : [...previous.stages, stage],
    }));
  }

  function applyPreset(label: string) {
    setPreset(label);
    const nextPreset = PRESETS.find((item) => item.label === label);
    if (nextPreset) setProfile(nextPreset.profile);
  }

  function resetAll() {
    setProfile(EMPTY_PROFILE);
    setPreset("");
    setResult(null);
  }

  async function runAssessment() {
    const engine = resolveMode(mode, modelStatus);
    setRunning(true);
    setRunNotice("");
    try {
      const { result: next, notice } = await runAssessmentWithEngine(profile, engine);
      setResult(next);
      setRunNotice(notice ?? "");
      window.setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 0);
    } catch {
      setRunNotice("Assessment failed. Please try again.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">SilentJourney</p>
          <h1>Independent Living Assessment</h1>
          <p className="lede">
            Identify physical, sensory, digital, and journey barriers across a person&apos;s
            everyday activities, then turn the result into a practical independence plan.
          </p>
        </div>
        <div className="head-actions">
          <button type="button" className="button button-ghost" onClick={onOpenAction}>
            Open SilentAction
          </button>
        </div>
      </header>

      <div className="workspace">
        <section className="panel form-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Step 1 · Profile</p>
              <h2 className="section-title">What should we assess?</h2>
              <p className="hint">
                Use the example personas or answer for the person you support. Only the selected
                journey stages are assessed.
              </p>
            </div>
            <span className="step-badge" aria-hidden="true">
              1
            </span>
          </div>

          <div className="form-grid">
            <label className="field">
              <span>Name or label</span>
              <input
                value={profile.person}
                onChange={(event) => updateField("person", event.target.value)}
                placeholder="e.g. Mum, or leave blank"
                autoComplete="off"
              />
            </label>

            <label className="field">
              <span>Age band</span>
              <select
                value={profile.ageBand}
                onChange={(event) => updateField("ageBand", event.target.value)}
              >
                {AGE_BANDS.map((band) => (
                  <option key={band} value={band}>
                    {band}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Mobility</span>
              <select
                value={profile.mobility}
                onChange={(event) =>
                  updateField("mobility", event.target.value as Profile["mobility"])
                }
              >
                {MOBILITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Vision</span>
              <select
                value={profile.vision}
                onChange={(event) => updateField("vision", event.target.value as Profile["vision"])}
              >
                {VISION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Hearing</span>
              <select
                value={profile.hearing}
                onChange={(event) => updateField("hearing", event.target.value as Profile["hearing"])}
              >
                {HEARING_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Digital confidence</span>
              <select
                value={profile.digitalConfidence}
                onChange={(event) =>
                  updateField(
                    "digitalConfidence",
                    event.target.value as Profile["digitalConfidence"],
                  )
                }
              >
                {DIGITAL_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <fieldset className="field stage-field">
            <legend>Journey stages</legend>
            <p className="hint">Select the parts of the day you want to assess.</p>
            <div className="checkbox-grid">
              {STAGE_OPTIONS.map((option) => (
                <label className="checkbox" key={option.value}>
                  <input
                    type="checkbox"
                    checked={profile.stages.includes(option.value)}
                    onChange={() => toggleStage(option.value)}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="field">
            <span>What do they want to do independently?</span>
            <textarea
              rows={3}
              value={profile.activity}
              onChange={(event) => updateField("activity", event.target.value)}
              placeholder="e.g. Attend a medical appointment, shop for groceries, or get to work"
            />
          </label>

          <div className="preset-row">
            <label className="field preset-field">
              <span>Quick example</span>
              <select value={preset} onChange={(event) => applyPreset(event.target.value)}>
                <option value="">Choose a profile…</option>
                {PRESETS.map((item) => (
                  <option key={item.label} value={item.label}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="button button-ghost"
              onClick={() => {
                setPreset("");
                setProfile(EMPTY_PROFILE);
              }}
            >
              Clear example
            </button>
          </div>

          <div className="model-row">
            <div className="model-copy">
              <span className="eyebrow">Assessment engine</span>
              <p className="hint">
                {modelStatus === null
                  ? "Checking available engines…"
                  : mode === "auto"
                    ? `Auto: ${
                        modelStatus.realConfigured
                          ? "real model"
                          : modelStatus.hermesAvailable
                            ? "assistant bridge"
                            : "local simulation"
                      }`
                    : mode === "real"
                      ? modelStatus.realConfigured
                        ? `Real model: ${modelStatus.realModel ?? "configured"}`
                        : "Real model not configured — it will fall back to simulation."
                      : mode === "simulated"
                        ? "Local simulation: no model request."
                        : modelStatus.hermesAvailable
                          ? "Assistant bridge: local Hermes agent request."
                          : "Assistant bridge unavailable — it will fall back to simulation."}
              </p>
            </div>
            <label className="field model-select">
              <span>Engine</span>
              <select value={mode} onChange={(event) => setMode(event.target.value as ModelMode)}>
                <option value="auto">Auto (best available)</option>
                <option value="simulated">Local simulation</option>
                <option value="real">Real model (API)</option>
                <option value="hermes">Assistant bridge (Hermes)</option>
              </select>
            </label>
          </div>
          {runNotice && <div className="run-notice">{runNotice}</div>}

          <div className="form-actions">
            <button
              type="button"
              className="button"
              onClick={runAssessment}
              disabled={running || modelStatus === null}
            >
              {running ? "Running…" : "Run assessment"}
            </button>
            <button
              type="button"
              className="button button-ghost"
              onClick={() => {
                setPreset("");
                setProfile(EMPTY_PROFILE);
                setResult(null);
              }}
            >
              Reset
            </button>
          </div>
        </section>

        <section className="panel result-panel" ref={resultRef}>
          {result ? (
            <JourneyResult
              result={result}
              onReset={resetAll}
              onComplete={onComplete}
              onOpenAction={onOpenAction}
            />
          ) : (
            <EmptyState />
          )}
        </section>
      </div>
    </div>
  );
}

function JourneyResult({
  result,
  onReset,
  onComplete,
  onOpenAction,
}: {
  result: IndependenceResult;
  onReset: () => void;
  onComplete: (result: IndependenceResult) => void;
  onOpenAction: () => void;
}) {
  return (
    <div className="result-content">
      <div className="result-head">
        <div>
          <p className="eyebrow">Assessment result</p>
          <h2 className="result-title">{result.person || "This profile"}</h2>
          <div className="meta-row">
            <LevelBadge level={result.level} />
            <Badge
              tone={result.source === "real" ? "verified" : result.source === "hermes" ? "progress" : "open"}
            >
              {result.source === "real"
                ? "Real model"
                : result.source === "hermes"
                  ? "Assistant bridge"
                  : "Local simulation"}
            </Badge>
            <span className="meta-pill">{result.barriers.length} barriers</span>
            <span className="meta-pill">{result.profile.activity || "No activity specified"}</span>
            {result.model && <span className="meta-pill">Model: {result.model}</span>}
          </div>
        </div>
        <ScoreRing score={result.score} />
      </div>

      <p className="summary">{result.summary}</p>
      {result.notice && <p className="run-notice">{result.notice}</p>}

      <div className="meta-row result-stages">
        {result.profile.stages.map((stage) => {
          const option = STAGE_OPTIONS.find((item) => item.value === stage);
          return <span className="meta-pill" key={stage}>{option?.label ?? stage}</span>;
        })}
      </div>

      <h3 className="subheading">What the journey shows</h3>
      <div className="barrier-list">
        {result.barriers.map((barrier) => (
          <article className="barrier-card" key={barrier.id}>
            <div className="barrier-top">
              <CategoryBadge category={barrier.category} />
              <ImpactBadge impact={barrier.impact} />
            </div>
            <h4 className="barrier-title">{barrier.title}</h4>
            <p className="barrier-detail">{barrier.detail}</p>
            <div className="recommendation-block">
              <strong>Recommended response</strong>
              <p>{barrier.recommendation}</p>
            </div>
            <div className="meta-row">
              <span className="meta-pill">{barrier.policy}</span>
            </div>
          </article>
        ))}
      </div>

      <h3 className="subheading">Personalized recommendations</h3>
      <ol className="recommendation-list">
        {result.recommendations.map((recommendation, index) => (
          <li key={`${index}-${recommendation.slice(0, 24)}`}>{recommendation}</li>
        ))}
      </ol>

      <div className="form-actions result-actions">
        <button type="button" className="button" onClick={() => onComplete(result)}>
          Send to SilentAction
        </button>
        <button type="button" className="button button-ghost" onClick={onReset}>
          New assessment
        </button>
        <button type="button" className="button button-ghost" onClick={onOpenAction}>
          Open SilentAction
        </button>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true">
        ◎
      </div>
      <h3>Run an assessment to see the result</h3>
      <p>
        Choose a profile, select the journey stages that matter, and run the assessment. The result
        will show an independence score, likely barriers, and practical next steps.
      </p>
      <p className="fine-print">
        This is a prototype. The assessment is simulated locally and is not a clinical or compliance
        determination.
      </p>
    </div>
  );
}