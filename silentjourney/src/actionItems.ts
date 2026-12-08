import type {
  ActionItem,
  Barrier,
  IndependenceResult,
  Priority,
} from "./types";

const STORAGE_KEY = "silentjourney.actionItems";

function task(id: string, label: string, done = false) {
  return { id, label, done };
}

export const SEED_ITEMS: ActionItem[] = [
  {
    id: "seed_1",
    title: "Step-free route and boarding at Meadowvue Community Centre",
    category: "physical",
    priority: "High",
    status: "Open",
    source: "SilentJourney · Wheelchair user · 2026-11-18",
    description:
      "A wheelchair user identified a stepped approach, a narrow entrance, and inconsistent staff assistance. The internal route also requires a turn into a narrow corridor.",
    recommendation:
      "Install a ramp or level entrance, confirm a step-free internal route, and train staff on a consistent assistance protocol.",
    policy: "BCA Universal Design Guide",
    location: "Block 21, Level 1",
    owner: "Facilities team",
    beforeScore: 38,
    tasks: [
      task("seed_1_t1", "Audit entrance, ramp, and internal route", true),
      task("seed_1_t2", "Confirm assistance protocol with staff", false),
      task("seed_1_t3", "Add wayfinding to the accessible route", false),
    ],
  },
  {
    id: "seed_2",
    title: "Tactile and audio wayfinding at Northpoint Transit Hub",
    category: "sensory",
    priority: "High",
    status: "In progress",
    source: "SilentJourney · Low vision · 2026-10-30",
    description:
      "A low-vision passenger found that platform announcements are audio-only and that tactile guidance ends before the platform edge. Staff assistance is available but not consistently offered.",
    recommendation:
      "Extend tactile guidance, add audio and visual platform alerts, and test the route with visually impaired passengers.",
    policy: "LTA Friendly Streets",
    location: "Northpoint Transit Hub, Concourse C",
    owner: "Operations team",
    beforeScore: 45,
    tasks: [
      task("seed_2_t1", "Audit tactile guidance and platform-edge cues", true),
      task("seed_2_t2", "Add visual and audio platform alerts", false),
      task("seed_2_t3", "Test the full route with passengers", false),
    ],
  },
  {
    id: "seed_3",
    title: "Digital booking accessibility at a community clinic",
    category: "digital",
    priority: "Medium",
    status: "Verified",
    source: "SilentJourney · Low digital confidence · 2026-09-22",
    description:
      "A patient with low digital confidence struggled with a clinic booking form. The first pass reduced the number of steps and added a phone booking option.",
    recommendation:
      "Keep the simplified form, add a visible phone booking path, and re-test with the same user group before the next service change.",
    policy: "MSF Enabling Masterplan 2030",
    location: "Riverside Community Clinic",
    owner: "Patient services",
    beforeScore: 52,
    afterScore: 78,
    tasks: [
      task("seed_3_t1", "Simplify the booking form", true),
      task("seed_3_t2", "Add a phone booking path", true),
      task("seed_3_t3", "Re-test with the user group", true),
    ],
    verification: {
      reviewer: "Ms. Tan",
      date: "2026-11-05T09:30:00.000Z",
      afterScore: 78,
    },
  },
  {
    id: "seed_4",
    title: "Kiosk reach and payment options at Riverside Community Mall",
    category: "physical",
    priority: "Medium",
    status: "Open",
    source: "SilentJourney · Walker user · 2026-11-02",
    description:
      "A walker user could not comfortably use a self-service kiosk and had to ask staff for assistance. The queue area also lacks a nearby seat.",
    recommendation:
      "Lower or provide an alternative kiosk height, add a staff assistance option, and seat waiting areas close to the service point.",
    policy: "BCA Universal Design Guide",
    location: "Riverside Community Mall, Link 3",
    owner: "Property team",
    beforeScore: 55,
    tasks: [
      task("seed_4_t1", "Check kiosk reach and payment options", false),
      task("seed_4_t2", "Add a staff assistance option", false),
      task("seed_4_t3", "Add seating near the service point", false),
    ],
  },
];

export function priorityForImpact(impact: Barrier["impact"]): Priority {
  if (impact === "high") return "High";
  if (impact === "medium") return "Medium";
  return "Low";
}

export function createActionItems(result: IndependenceResult): ActionItem[] {
  return result.barriers.map((barrier, index) => {
    const baseline =
      barrier.impact === "high" ? 35 : barrier.impact === "medium" ? 50 : 65;
    return {
      id: `ai_${result.id}_${index + 1}`,
      title: barrier.title,
      category: barrier.category,
      priority: priorityForImpact(barrier.impact),
      status: "Open",
      source: `SilentJourney · ${result.person || "Unassigned person"} · ${new Date(result.createdAt).toISOString().slice(0, 10)}`,
      description: barrier.detail,
      recommendation: barrier.recommendation,
      policy: barrier.policy,
      location: "To be confirmed",
      owner: "Unassigned",
      beforeScore: baseline,
      tasks: [
        task(`ai_${result.id}_${index + 1}_1`, barrier.recommendation),
        task(`ai_${result.id}_${index + 1}_2`, "Confirm the need with the person and review on site"),
        task(`ai_${result.id}_${index + 1}_3`, "Record a before/after assessment and human verification"),
      ],
    };
  });
}

export function loadActionItems(): ActionItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_ITEMS;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ActionItem[]) : SEED_ITEMS;
  } catch {
    return SEED_ITEMS;
  }
}

export function saveActionItems(items: ActionItem[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // A private browsing mode or quota error should not stop the prototype.
  }
}

export function resetActionItems(): ActionItem[] {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
  return SEED_ITEMS;
}