import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CategoryBadge,
  PriorityBadge,
  StatusBadge,
  TaskChecklist,
  formatDate,
} from "./ui";
import type { ActionItem, ActionStatus, BarrierCategory } from "./types";

type Props = {
  items: ActionItem[];
  onVerify: (id: string, afterScore: number, reviewer: string) => void;
  onLoadDemo: () => void;
  onResetDemo: () => void;
  onNewAssessment: () => void;
};

type Filter = "All" | ActionStatus;
const FILTERS: Filter[] = ["All", "Open", "In progress", "Verified"];

function relatedPolicies(category: BarrierCategory): string[] {
  switch (category) {
    case "physical":
      return ["BCA Universal Design Guide", "BCA Accessibility Fund", "MSF Enabling Masterplan 2030"];
    case "sensory":
      return ["BCA Universal Design Guide", "MSF Enabling Masterplan 2030", "LTA Friendly Streets"];
    case "digital":
      return ["MSF Enabling Masterplan 2030", "Digital Inclusion recommendations", "Age Well SG"];
    case "journey":
      return ["LTA Friendly Streets", "Age Well SG", "BCA Universal Design Guide"];
  }
}

export function ActionView({
  items,
  onVerify,
  onLoadDemo,
  onResetDemo,
  onNewAssessment,
}: Props) {
  const [filter, setFilter] = useState<Filter>("All");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesFilter = filter === "All" || item.status === filter;
      const matchesQuery =
        !term ||
        [item.title, item.description, item.recommendation, item.policy, item.location, item.source]
          .join(" ")
          .toLowerCase()
          .includes(term);
      return matchesFilter && matchesQuery;
    });
  }, [items, filter, query]);

  const selected = items.find((item) => item.id === selectedId) ?? null;

  const open = items.filter((item) => item.status === "Open").length;
  const inProgress = items.filter((item) => item.status === "In progress").length;
  const verified = items.filter((item) => item.status === "Verified").length;
  const highPriority = items.filter((item) => item.priority === "High").length;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">SilentAction</p>
          <h1>Accessibility Debt Management</h1>
          <p className="lede">
            Turn barriers into prioritized action plans, connect relevant guidelines and funding,
            and track verified before-and-after improvements.
          </p>
        </div>
        <div className="head-actions">
          <button type="button" className="button button-ghost" onClick={onNewAssessment}>
            New journey assessment
          </button>
          <button type="button" className="button button-ghost" onClick={onResetDemo}>
            Reset demo
          </button>
          {items.length === 0 && (
            <button type="button" className="button" onClick={onLoadDemo}>
              Load demo issues
            </button>
          )}
        </div>
      </header>

      <div className="stat-grid">
        <div className="stat-card">
          <span>Open</span>
          <strong>{open}</strong>
        </div>
        <div className="stat-card">
          <span>In progress</span>
          <strong>{inProgress}</strong>
        </div>
        <div className="stat-card">
          <span>Verified</span>
          <strong>{verified}</strong>
        </div>
        <div className="stat-card">
          <span>High priority</span>
          <strong>{highPriority}</strong>
        </div>
      </div>

      <div className="toolbar">
        <div className="filter-tabs" role="tablist" aria-label="Filter issues">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={filter === item}
              className={`filter-tab${filter === item ? " active" : ""}`}
              onClick={() => setFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <input
          className="search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search issues, policies, or locations"
          aria-label="Search issues"
        />
      </div>

      <div className="action-layout">
        <section className="issue-column" aria-label="Accessibility issues">
          <div className="issue-list">
            {filtered.map((item) => (
              <IssueCard key={item.id} item={item} onSelect={() => setSelectedId(item.id)} />
            ))}
            {filtered.length === 0 && (
              <div className="empty-panel">
                {items.length === 0 ? (
                  <div>
                    <h3>No issues yet</h3>
                    <p>Run a SilentJourney assessment, or load the demo issues to explore the action desk.</p>
                    <button type="button" className="button" onClick={onLoadDemo}>
                      Load demo issues
                    </button>
                  </div>
                ) : (
                  <div>
                    <h3>No matching issues</h3>
                    <p>Try a different filter or search term.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="detail-column" aria-label="Issue detail">
          {selected ? (
            <ItemDetail
              key={selected.id}
              item={selected}
              onClose={() => setSelectedId(null)}
              onVerify={onVerify}
            />
          ) : (
            <div className="detail-empty">
              <div className="empty-icon" aria-hidden="true">
                ≡
              </div>
              <h3>Select an issue</h3>
              <p>
                Open an issue to see the action plan, guidelines and funding options, tasks, and the
                before-and-after verification.
              </p>
            </div>
          )}
        </section>
      </div>

      {items.length === 0 && (
        <div className="fine-print center-note">
          Demo data is seeded on first load. Use “Load demo issues” if the browser storage was cleared.
        </div>
      )}
      <div className="fine-print center-note">
        Seeded demo issues are included for demonstration. They are not live accessibility findings.
      </div>
    </div>
  );
}

function IssueCard({
  item,
  onSelect,
}: {
  item: ActionItem;
  onSelect: () => void;
}) {
  return (
    <article
      className={`issue-card${item.priority === "High" ? " high" : ""}`}
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
    >
      <div className="issue-top">
        <PriorityBadge priority={item.priority} />
        <StatusBadge status={item.status} />
      </div>
      <h3>{item.title}</h3>
      <p>{item.description}</p>
      <div className="issue-meta">
        <CategoryBadge category={item.category} />
        <span className="meta-pill">{item.policy}</span>
        <span className="meta-pill">{item.location}</span>
      </div>
      <div className="issue-bottom">
        <span className="issue-score">
          Before {item.beforeScore}
          {item.afterScore !== undefined ? ` · After ${item.afterScore}` : " · Awaiting verification"}
        </span>
        <span className="issue-open">Open plan →</span>
      </div>
    </article>
  );
}

function ItemDetail({
  item,
  onClose,
  onVerify,
}: {
  item: ActionItem;
  onClose: () => void;
  onVerify: (id: string, afterScore: number, reviewer: string) => void;
}) {
  const [tasks, setTasks] = useState(item.tasks);
  const [afterScore, setAfterScore] = useState(item.afterScore ?? 70);
  const [reviewer, setReviewer] = useState(item.verification?.reviewer ?? "");
  const [error, setError] = useState("");

  useEffect(() => {
    setTasks(item.tasks);
    setAfterScore(item.afterScore ?? 70);
    setReviewer(item.verification?.reviewer ?? "");
  }, [item]);

  function toggleTask(id: string) {
    setTasks((previous) =>
      previous.map((task) => (task.id === id ? { ...task, done: !task.done } : task)),
    );
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!reviewer.trim()) {
      setError("Add the name of the human reviewer.");
      return;
    }
    if (!Number.isInteger(afterScore) || afterScore < 0 || afterScore > 100) {
      setError("Enter a whole number from 0 to 100.");
      return;
    }
    setError("");
    onVerify(item.id, afterScore, reviewer.trim());
  }

  return (
    <aside className="detail-panel">
      <div className="detail-head">
        <div>
          <div className="meta-row">
            <PriorityBadge priority={item.priority} />
            <StatusBadge status={item.status} />
          </div>
          <h2>{item.title}</h2>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close detail">
          ×
        </button>
      </div>

      <div className="detail-section">
        <h3>Issue</h3>
        <p>{item.description}</p>
        <div className="meta-row">
          <CategoryBadge category={item.category} />
          <span className="meta-pill">Source: {item.source}</span>
          <span className="meta-pill">Owner: {item.owner}</span>
          <span className="meta-pill">Location: {item.location}</span>
        </div>
      </div>

      <div className="detail-section">
        <h3>Action plan</h3>
        <p>{item.recommendation}</p>
        <TaskChecklist tasks={tasks} onToggle={toggleTask} />
        <p className="fine-print">
          {tasks.filter((task) => task.done).length} of {tasks.length} steps done
        </p>
      </div>

      <div className="detail-section">
        <h3>Guidelines &amp; funding</h3>
        <div className="policy-tags">
          {relatedPolicies(item.category).map((policy) => (
            <span className="meta-pill" key={policy}>
              {policy}
            </span>
          ))}
        </div>
      </div>

      <div className="detail-section verification-section">
        <h3>Before-and-after verification</h3>
        <div className="score-lines">
          <span>Before</span>
          <strong>{item.beforeScore}</strong>
          {item.afterScore !== undefined && (
            <>
              <span>After</span>
              <strong>{item.afterScore}</strong>
            </>
          )}
        </div>
        {item.verification && (
          <p className="verified-note">
            Verified by {item.verification.reviewer} on {formatDate(item.verification.date)} · after
            score {item.verification.afterScore}
          </p>
        )}
        <form className="verification-form" onSubmit={handleSubmit}>
          <label className="field">
            <span>After score (0–100)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={afterScore}
              onChange={(event) => setAfterScore(Number(event.target.value))}
            />
          </label>
          <label className="field">
            <span>Human reviewer</span>
            <input
              value={reviewer}
              onChange={(event) => setReviewer(event.target.value)}
              placeholder="e.g. Ms. Tan"
            />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button type="submit" className="button">
            Save verification
          </button>
        </form>
        <p className="fine-print">
          Human verification is required. The after score is recorded only when a reviewer saves it.
        </p>
      </div>
    </aside>
  );
}