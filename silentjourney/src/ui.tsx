import type { ReactNode } from "react";
import type {
  ActionStatus,
  Barrier,
  BarrierCategory,
  IndependenceLevel,
  Priority,
  Task,
} from "./types";

export const CATEGORY_LABELS: Record<BarrierCategory, string> = {
  physical: "Physical",
  sensory: "Sensory",
  digital: "Digital",
  journey: "Journey",
};

export function Badge({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function ImpactBadge({ impact }: { impact: Barrier["impact"] }) {
  return <Badge tone={impact}>{impact === "high" ? "High impact" : impact === "medium" ? "Medium" : "Low"}</Badge>;
}

export function CategoryBadge({ category }: { category: BarrierCategory }) {
  return <Badge tone={category}>{CATEGORY_LABELS[category]}</Badge>;
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <Badge tone={priority.toLowerCase()}>{priority}</Badge>;
}

export function StatusBadge({ status }: { status: ActionStatus }) {
  const tone = status === "Verified" ? "verified" : status === "In progress" ? "progress" : "open";
  return <Badge tone={tone}>{status}</Badge>;
}

export function LevelBadge({ level }: { level: IndependenceLevel }) {
  const tone = level === "Independent" ? "low" : level === "Needs support" ? "medium" : "high";
  return <Badge tone={tone}>{level}</Badge>;
}

export function ScoreRing({ score }: { score: number }) {
  const tone =
    score >= 80
      ? "#15803d"
      : score >= 65
        ? "#b45309"
        : score >= 45
          ? "#c2410c"
          : "#b91c1c";

  return (
    <div
      className="score-ring"
      style={{ background: `conic-gradient(${tone} ${score}%, #e2e8f0 0)` }}
      role="img"
      aria-label={`Independence score ${score} out of 100`}
    >
      <div className="score-ring-inner">
        <strong>{score}</strong>
        <span>/100</span>
      </div>
    </div>
  );
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-SG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function TaskChecklist({
  tasks,
  onToggle,
}: {
  tasks: Task[];
  onToggle?: (id: string) => void;
}) {
  return (
    <ul className="task-list">
      {tasks.map((item) => (
        <li key={item.id} className={`task${item.done ? " done" : ""}`}>
          <input
            type="checkbox"
            checked={item.done}
            readOnly={!onToggle}
            onChange={() => onToggle?.(item.id)}
            aria-label={item.label}
          />
          <span>{item.label}</span>
        </li>
      ))}
    </ul>
  );
}