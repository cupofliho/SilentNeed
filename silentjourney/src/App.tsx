import { useEffect, useState } from "react";
import { ActionView } from "./ActionView";
import { HomeView } from "./HomeView";
import { JourneyView } from "./JourneyView";
import {
  SEED_ITEMS,
  createActionItems,
  loadActionItems,
  saveActionItems,
} from "./actionItems";
import type { ActionItem, IndependenceResult } from "./types";

type View = "home" | "journey" | "action";

export default function App() {
  const [view, setView] = useState<View>("home");
  const [items, setItems] = useState<ActionItem[]>(() => loadActionItems());
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveActionItems(items);
  }, [items]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function handleComplete(result: IndependenceResult) {
    const created = createActionItems(result);
    if (created.length === 0) {
      setToast("No barriers were identified, so nothing was sent.");
      return;
    }
    setItems((previous) => [...created, ...previous]);
    setView("action");
    setToast(
      `${created.length} barrier${created.length === 1 ? "" : "s"} sent to SilentAction.`,
    );
  }

  function handleVerify(id: string, afterScore: number, reviewer: string) {
    setItems((previous) =>
      previous.map((item) =>
        item.id === id
          ? {
              ...item,
              status: "Verified",
              afterScore,
              verification: {
                reviewer,
                date: new Date().toISOString(),
                afterScore,
              },
            }
          : item,
      ),
    );
    setToast("Verification saved. The issue is marked Verified.");
  }

  function handleLoadDemo() {
    setItems(SEED_ITEMS);
    setToast("Demo issues loaded.");
  }

  function handleResetDemo() {
    setItems(SEED_ITEMS);
    setToast("Demo issues restored.");
  }

  return (
    <div className="app">
      <header className="topbar">
        <button
          type="button"
          className="brand-row"
          onClick={() => setView("home")}
          aria-label="SilentAccess home"
        >
          <span className="brand-mark" aria-hidden="true">
            SA
          </span>
          <span className="brand-text">
            <span className="brand-wordmark">SilentAccess</span>
            <span className="brand-pill">Journey &amp; Action</span>
          </span>
        </button>

        <nav className="nav" aria-label="Main navigation">
          <button
            type="button"
            className={`nav-link${view === "journey" ? " active" : ""}`}
            onClick={() => setView("journey")}
          >
            SilentJourney
          </button>
          <button
            type="button"
            className={`nav-link${view === "action" ? " active" : ""}`}
            onClick={() => setView("action")}
          >
            SilentAction
            {items.length > 0 && <span className="nav-count">{items.length}</span>}
          </button>
        </nav>
      </header>

      {view === "home" && (
        <HomeView
          onJourney={() => setView("journey")}
          onAction={() => setView("action")}
          issueCount={items.length}
        />
      )}

      {view === "journey" && (
        <JourneyView
          onComplete={handleComplete}
          onOpenAction={() => setView("action")}
        />
      )}

      {view === "action" && (
        <ActionView
          items={items}
          onVerify={handleVerify}
          onLoadDemo={handleLoadDemo}
          onResetDemo={handleResetDemo}
          onNewAssessment={() => setView("journey")}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification">
            ×
          </button>
        </div>
      )}
    </div>
  );
}