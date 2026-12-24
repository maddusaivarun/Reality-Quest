export const zones = [
  "Campus",
  "Career City",
  "Finance Street",
  "Startup Lab",
  "Digital World",
  "Future City",
  "Thinking Lab",
  "Social Hub",
];
export const skills = [
  "Problem solving",
  "Communication",
  "Teamwork",
  "Critical thinking",
  "Creativity",
  "Financial decisions",
  "Adaptability",
  "Leadership",
  "Digital literacy",
  "Ethical reasoning",
  "Initiative",
];
export const modes = ["School", "College", "Advanced"],
  careers = [
    "Software Engineer",
    "AI Engineer",
    "Designer",
    "Data Analyst",
    "Entrepreneur",
    "Researcher",
    "Marketing",
    "Business",
    "Healthcare",
    "Education",
  ],
  roles = ["Student", "Teacher", "Organizer", "Admin"];
export const fields = [
  "Startup name",
  "Problem",
  "Target customer",
  "Solution",
  "Business model",
  "Price (₹)",
  "Team",
  "Marketing approach",
];
export const reasons = [
  "Money",
  "Safety",
  "Team",
  "Time",
  "Long-term benefit",
  "Ethics",
  "Other",
];
export type Choice = {
  label: string;
  result: string;
  money: number;
  energy: number;
  rep: number;
  hours: number;
  skill: string;
};
export type Mission = {
  title: string;
  zone: string;
  category: string;
  difficulty: string;
  xp: number;
  hours: number;
  requires: number;
  story: string;
  twist: string;
  choices: Choice[];
  responses: Choice[];
  clues: string[];
  evidence?: Record<string, string>;
  ally?: boolean;
};
export type Summary = Omit<
  Mission,
  "choices" | "responses" | "twist" | "clues"
> & { id: number; team: boolean; locked: boolean; done: boolean };
export type Decision = Choice & { xp: number; at: number };
export type Run = {
  awards?: string[];
  objective?: { kind: "time" | "trust" | "energy"; source: string };
  id: number;
  mid: number;
  title: string;
  hours: number;
  step: number;
  ended: number;
  scene: string;
  options: string[];
  log: Decision[];
  evidence?: Record<string, string>;
  team: boolean;
  clue: string;
  shared: string[];
  voted: number | null;
  count: number;
  size: number;
  reflected: boolean;
};
export type Player = {
  id: number;
  handle: string;
  mode: string;
  role: string;
  avatar: string;
  money: number;
  energy: number;
  xp: number;
  reputation: number;
  public: number;
  alerts: number;
  career: string;
  startup: string[] | null;
};
export type EventSpec = {
  name: string;
  description: string;
  start: string;
  end: string;
  mode: string;
  difficulty: string;
  capacity: number;
  size: number;
  missions: number[];
};
export type State = {
  arcade?: Record<string, number>;
  cycle?: {
    streak: number;
    last?: number;
    daily?: number;
    week: number;
    ids: number[];
  };
  p: Player | null;
  list: Summary[];
  run?: Run;
  badges: string[];
  skills: Record<string, number>;
  messages: string[];
  team?: { name: string; code: string; pool: number; people: string[] };
  teams: string[];
  history: { title: string; log: Decision[]; reason?: string; note?: string }[];
  events: (EventSpec & { code: string; id: number })[];
  categories: string[];
};

export function missionHours(hours: number, mode?: string) {
  return Math.max(
    1,
    hours + (mode === "Advanced" ? -2 : mode === "School" ? 2 : 0),
  );
}

export function missionBadges(
  m: Pick<Mission, "zone" | "category" | "difficulty">,
) {
  const districts: Record<string, string> = {
    "Digital World": "Truth Hunter",
    "Startup Lab": "Builder",
    "Career City": "Negotiator",
    "Future City": "Future Builder",
    "Thinking Lab": "Critical Thinker",
  };
  const awards = ["First Mission"];
  if (districts[m.zone]) awards.push(districts[m.zone]);
  if (m.difficulty === "Advanced") awards.push("Crisis Survivor");
  if (m.category === skills[9]) awards.push("Ethical Decision Maker");
  if (m.category === skills[4]) awards.push("Creative Thinker");
  return awards;
}
