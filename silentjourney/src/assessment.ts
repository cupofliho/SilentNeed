import type {
  Barrier,
  BarrierCategory,
  IndependenceLevel,
  IndependenceResult,
  JourneyStage,
  Profile,
} from "./types";

export const AGE_BANDS = ["Under 65", "65-74", "75-84", "85+"] as const;

export const MOBILITY_OPTIONS: { value: Profile["mobility"]; label: string }[] = [
  { value: "none", label: "No mobility aid or difficulty" },
  { value: "cane", label: "Cane or walking stick" },
  { value: "walker", label: "Walker or rollator" },
  { value: "wheelchair", label: "Wheelchair (manual or powered)" },
  { value: "fatigue", label: "Fatigue or pacing" },
];

export const VISION_OPTIONS: { value: Profile["vision"]; label: string }[] = [
  { value: "none", label: "No vision difficulty" },
  { value: "low", label: "Low vision" },
  { value: "severe", label: "Severe vision loss / blind" },
];

export const HEARING_OPTIONS: { value: Profile["hearing"]; label: string }[] = [
  { value: "none", label: "No hearing difficulty" },
  { value: "mild", label: "Mild hearing loss" },
  { value: "moderate", label: "Moderate hearing loss" },
];

export const DIGITAL_OPTIONS: { value: Profile["digitalConfidence"]; label: string }[] = [
  { value: "high", label: "Confident with digital services" },
  { value: "medium", label: "Needs some help with digital services" },
  { value: "low", label: "Prefers assisted or non-digital options" },
];

export const STAGE_OPTIONS: { value: JourneyStage; label: string }[] = [
  { value: "home", label: "Home setup and daily routine" },
  { value: "transport", label: "Public transport and transfers" },
  { value: "destination", label: "Arriving at a destination" },
  { value: "social", label: "Social and community activities" },
  { value: "digital", label: "Digital services and payments" },
];

export const PRESETS: { label: string; profile: Profile }[] = [
  {
    label: "Wheelchair user · low digital confidence",
    profile: {
      person: "Example: wheelchair user",
      ageBand: "75-84",
      mobility: "wheelchair",
      vision: "low",
      hearing: "none",
      digitalConfidence: "low",
      stages: ["transport", "destination", "digital"],
      activity: "Attend a medical appointment",
    },
  },
  {
    label: "Low vision · grocery run",
    profile: {
      person: "Example: low vision",
      ageBand: "85+",
      mobility: "walker",
      vision: "severe",
      hearing: "mild",
      digitalConfidence: "medium",
      stages: ["home", "transport", "destination"],
      activity: "Buy groceries",
    },
  },
  {
    label: "Deaf commuter · city meetup",
    profile: {
      person: "Example: deaf commuter",
      ageBand: "65-74",
      mobility: "none",
      vision: "none",
      hearing: "moderate",
      digitalConfidence: "high",
      stages: ["transport", "social"],
      activity: "Meet a friend in the city",
    },
  },
  {
    label: "Fatigue-limited · work commute",
    profile: {
      person: "Example: fatigue-limited",
      ageBand: "Under 65",
      mobility: "fatigue",
      vision: "none",
      hearing: "none",
      digitalConfidence: "high",
      stages: ["home", "transport", "destination"],
      activity: "Go to work",
    },
  },
];

export const LEVEL_SUMMARY: Record<IndependenceLevel, string> = {
  Independent: "The selected journey is likely manageable with minor tweaks.",
  "Needs support": "Some barriers are likely to require planning or assistance.",
  "High support": "Several barriers are likely to affect completion; a support plan is recommended.",
  "Substantial support": "This journey is likely to require substantial support or a different route/service.",
};

export const CATEGORY_LABELS: Record<BarrierCategory, string> = {
  physical: "Physical",
  sensory: "Sensory",
  digital: "Digital",
  journey: "Journey",
};

const IMPACT_PENALTY: Record<Barrier["impact"], number> = {
  high: 12,
  medium: 6,
  low: 2,
};

const CATEGORY_ORDER: Record<BarrierCategory, number> = {
  physical: 0,
  sensory: 1,
  digital: 2,
  journey: 3,
};

const IMPACT_ORDER: Record<Barrier["impact"], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

let barrierCounter = 0;

function makeBarrier(
  category: BarrierCategory,
  title: string,
  detail: string,
  impact: Barrier["impact"],
  recommendation: string,
  policy: string,
): Barrier {
  barrierCounter += 1;
  return {
    id: `b_${Date.now().toString(36)}_${barrierCounter}`,
    category,
    title,
    detail,
    impact,
    recommendation,
    policy,
  };
}

function levelForScore(score: number): IndependenceLevel {
  if (score >= 80) return "Independent";
  if (score >= 65) return "Needs support";
  if (score >= 45) return "High support";
  return "Substantial support";
}

export function assessIndependence(profile: Profile): IndependenceResult {
  const barriers: Barrier[] = [];
  const has = (stage: JourneyStage) => profile.stages.includes(stage);

  const add = (
    category: BarrierCategory,
    title: string,
    detail: string,
    impact: Barrier["impact"],
    recommendation: string,
    policy: string,
  ) => {
    if (barriers.some((barrier) => barrier.title === title)) return;
    barriers.push(makeBarrier(category, title, detail, impact, recommendation, policy));
  };

  if (profile.mobility === "wheelchair") {
    if (has("transport") || has("destination")) {
      add(
        "physical",
        "Step-free access and boarding",
        "Ramps, lifts, level boarding, and clear circulation may be missing or obstructed.",
        "high",
        "Confirm a step-free route and boarding method; measure slope, clear width, and resting points.",
        "BCA Universal Design Guide",
      );
    }
    if (has("destination")) {
      add(
        "physical",
        "Entrance, doorway, and internal circulation",
        "Door widths, thresholds, turning space, and accessible parking or loading may be difficult to negotiate.",
        "medium",
        "Verify the first 10 metres and the internal route; document any obstruction.",
        "BCA Universal Design Guide",
      );
    }
    add(
      "physical",
      "Kiosk, counter, and service reach",
      "Service counters, screens, and payment points may sit outside a comfortable or safe reach.",
      "medium",
      "Check counter and screen height, operating clearance, and offer an assisted alternative.",
      "BCA Universal Design Guide",
    );
  }

  if (profile.mobility === "walker" || profile.mobility === "cane") {
    add(
      "physical",
      "Kerb cuts, crossings, and walking surface",
      "Broken kerbs, poor contrast, or uneven surfaces can make crossings and walking routes tiring or unsafe.",
      "medium",
      "Check continuous kerb cuts, contrasting markings, stable surfaces, and crossing timing.",
      "LTA Friendly Streets",
    );
    add(
      "journey",
      "Rest points and route length",
      "Long or uninterrupted routes may leave little chance to rest or reassess.",
      "low",
      "Identify benches, shade, and places to pause; shorten the route if needed.",
      "Age Well SG",
    );
  }

  if (profile.mobility === "fatigue") {
    add(
      "journey",
      "Journey length, transfers, and waiting",
      "Long journeys, frequent transfers, or long waits may exceed available energy.",
      "high",
      "Plan shorter journeys, buffered time, and seated rest; confirm assistance options.",
      "Age Well SG",
    );
    add(
      "physical",
      "Seating and resting opportunities",
      "There may be few places to sit or recover along the route or at the destination.",
      "medium",
      "Ensure accessible seating and rest points along the route.",
      "Age Well SG",
    );
  }

  if (profile.mobility === "none" && (has("social") || has("destination"))) {
    add(
      "physical",
      "Standing, waiting, and crowding",
      "Standing queues, crowds, and noise may make the activity harder than expected.",
      "low",
      "Check seating, crowd flow, and quiet or flexible participation options.",
      "Age Well SG",
    );
  }

  if (profile.vision === "low" || profile.vision === "severe") {
    add(
      "sensory",
      "Tactile, audio, and high-contrast wayfinding",
      "Signage, landmarks, and route information may not be perceivable without touch or hearing.",
      profile.vision === "severe" ? "high" : "medium",
      "Add tactile guides, audible signals, high-contrast signage, and logical route cues.",
      "BCA Universal Design Guide",
    );
    add(
      "sensory",
      "Lighting, glare, and screen contrast",
      "Poor lighting, glare, or low contrast can make spaces and screens harder to use.",
      "medium",
      "Improve lighting, reduce glare, and support large text and contrast settings.",
      "BCA Universal Design Guide",
    );
    if (has("digital")) {
      add(
        "digital",
        "Screen reader, font size, and form clarity",
        "Digital forms and services may not work with a screen reader or larger text.",
        "medium",
        "Test with a screen reader, support large text, and simplify forms.",
        "MSF Enabling Masterplan 2030",
      );
    }
  }

  if (profile.hearing === "mild" || profile.hearing === "moderate") {
    add(
      "sensory",
      "Visual alerts and announcement alternatives",
      "Audio-only announcements may be missed; visual or written alternatives are needed.",
      "medium",
      "Add visual displays, notification options, and written updates alongside audio.",
      "MSF Enabling Masterplan 2030",
    );
    if (has("transport")) {
      add(
        "journey",
        "Journey information and assistance requests",
        "Real-time updates and assistance requests may not reach everyone using audio channels alone.",
        "medium",
        "Make updates and assistance requests available by text, app, and at counters.",
        "LTA Friendly Streets",
      );
    }
  }

  if (profile.digitalConfidence === "low") {
    add(
      "digital",
      "Digital booking, payment, and access services",
      "Online-only services may exclude people who prefer assisted or non-digital options.",
      "high",
      "Offer assisted digital channels, phone counters, and clear alternatives; test with low-confidence users.",
      "MSF Enabling Masterplan 2030",
    );
    add(
      "digital",
      "App complexity, authentication, and error recovery",
      "Complex steps, mandatory accounts, and unclear errors can stop someone mid-task.",
      "medium",
      "Simplify steps, support recovery, and avoid relying on one channel.",
      "MSF Enabling Masterplan 2030",
    );
    if (has("digital")) {
      add(
        "digital",
        "Device, connectivity, and assistance",
        "Device compatibility, connectivity, and access to helper support may be uncertain.",
        "low",
        "Check device compatibility, connectivity, and access to helper support.",
        "Age Well SG",
      );
    }
  }

  if (profile.ageBand === "85+" || profile.ageBand === "75-84") {
    add(
      "physical",
      "Standing, waiting, and paperwork",
      "Long standing, complex forms, and rushed service interactions can be tiring or exclusionary.",
      "medium",
      "Provide seating, forms assistance, and flexible service options.",
      "Age Well SG",
    );
    if (has("transport") || has("destination")) {
      add(
        "journey",
        "Journey complexity and transfers",
        "Multiple transfers or unfamiliar routes can increase the chance of getting stuck.",
        "medium",
        "Reduce transfers and provide clear, unhurried support.",
        "Age Well SG",
      );
    }
  }

  if (has("transport")) {
    const impact: Barrier["impact"] =
      profile.mobility === "wheelchair" || profile.mobility === "fatigue" ? "high" : "medium";
    add(
      "physical",
      "Boarding, alighting, and assistance",
      "Boarding, alighting, and finding help at the stop or station may be difficult without support.",
      impact,
      "Confirm boarding assistance, level boarding, and staff help at each stop or station.",
      "LTA Friendly Streets",
    );
    add(
      "journey",
      "Real-time information and route changes",
      "Delayed or inconsistent information can make a journey feel unpredictable.",
      "medium",
      "Provide reliable real-time updates across channels and at the point of use.",
      "LTA Friendly Streets",
    );
  }

  if (has("destination")) {
    add(
      "physical",
      "Entrance, counter, and seating",
      "The entrance, service counter, and nearby seating may not fit the activity or the person's needs.",
      "medium",
      "Check the first 10 metres, counter height, seating, and clear approach.",
      "BCA Universal Design Guide",
    );
    add(
      "sensory",
      "Signage and location cues",
      "Signage may be too far away, too small, or not paired with a usable route cue.",
      "medium",
      "Use legible, high-contrast, multi-sensory signage at decision points.",
      "BCA Universal Design Guide",
    );
  }

  if (has("home")) {
    add(
      "journey",
      "Home setup and emergency plan",
      "Lighting, trip hazards, emergency contacts, and support arrangements may not be reviewed together.",
      "low",
      "Review lighting, trip hazards, emergency contact, and support arrangements as one plan.",
      "Age Well SG",
    );
  }

  if (has("social")) {
    add(
      "journey",
      "Crowding, social space, and participation",
      "Crowds and social settings may make participation feel rushed, noisy, or uncomfortable.",
      "low",
      "Check crowd flow, quiet spaces, and ways to participate without pressure.",
      "Age Well SG",
    );
  }

  if (has("digital") && profile.digitalConfidence !== "low") {
    add(
      "digital",
      "Digital service clarity and support",
      "Digital services may assume a level of familiarity that is not universal.",
      "low",
      "Use plain language, clear next steps, and a visible way to get help.",
      "MSF Enabling Masterplan 2030",
    );
  }

  const ranked = [...barriers].sort(
    (a, b) =>
      IMPACT_ORDER[a.impact] - IMPACT_ORDER[b.impact] ||
      CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category],
  );

  const penalty = ranked.reduce(
    (total, barrier) => total + IMPACT_PENALTY[barrier.impact],
    0,
  );
  const score = ranked.length === 0 ? 95 : Math.max(0, 100 - penalty);
  const level = levelForScore(score);
  const top = ranked[0];
  const topCategory = top ? CATEGORY_LABELS[top.category].toLowerCase() : "accessibility";
  const person = profile.person.trim() || "This profile";
  const summary = `${person} faces ${ranked.length} barrier${ranked.length === 1 ? "" : "s"} across the selected journey stages. The highest-impact area is ${topCategory}. ${LEVEL_SUMMARY[level]}`;

  const recommendations =
    ranked.length === 0
      ? [
          "No major barriers were identified for this profile and journey. Keep the route and services under review, especially if circumstances change.",
        ]
      : [...new Set(ranked.slice(0, 6).map((barrier) => barrier.recommendation))];

  return {
    id: `sj_${Date.now().toString(36)}`,
    person: profile.person.trim(),
    profile,
    score,
    level,
    summary,
    barriers: ranked,
    recommendations,
    createdAt: new Date().toISOString(),
    source: "simulated",
    model: "local-rules",
  };
}