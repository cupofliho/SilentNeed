export type BarrierCategory = "physical" | "sensory" | "digital" | "journey";
export type Impact = "high" | "medium" | "low";
export type JourneyStage = "home" | "transport" | "destination" | "digital" | "social";
export type Mobility = "none" | "cane" | "walker" | "wheelchair" | "fatigue";
export type Vision = "none" | "low" | "severe";
export type Hearing = "none" | "mild" | "moderate";
export type DigitalConfidence = "high" | "medium" | "low";

export type Profile = {
  person: string;
  ageBand: string;
  mobility: Mobility;
  vision: Vision;
  hearing: Hearing;
  digitalConfidence: DigitalConfidence;
  stages: JourneyStage[];
  activity: string;
};

export type Barrier = {
  id: string;
  category: BarrierCategory;
  title: string;
  detail: string;
  impact: Impact;
  recommendation: string;
  policy: string;
};

export type IndependenceLevel =
  | "Independent"
  | "Needs support"
  | "High support"
  | "Substantial support";

export type ModelSource = "simulated" | "real" | "hermes";

export type IndependenceResult = {
  id: string;
  person: string;
  profile: Profile;
  score: number;
  level: IndependenceLevel;
  summary: string;
  barriers: Barrier[];
  recommendations: string[];
  createdAt: string;
  source: ModelSource;
  model?: string;
  notice?: string;
};

export type ActionStatus = "Open" | "In progress" | "Verified";
export type Priority = "High" | "Medium" | "Low";

export type Task = {
  id: string;
  label: string;
  done: boolean;
};

export type ActionItem = {
  id: string;
  title: string;
  category: BarrierCategory;
  priority: Priority;
  status: ActionStatus;
  source: string;
  description: string;
  recommendation: string;
  policy: string;
  location: string;
  owner: string;
  beforeScore: number;
  afterScore?: number;
  tasks: Task[];
  verification?: {
    reviewer: string;
    date: string;
    afterScore: number;
  };
};