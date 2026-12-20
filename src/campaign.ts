import { skills, zones, modes, type Choice, type State } from "../shared.ts";
import { stories } from "./stories.ts";
export const ranks = [
  "Beginner",
  "Explorer",
  "Problem Solver",
  "Strategist",
  "Innovator",
  "Entrepreneur",
  "Leader",
  "Expert",
  "Mastermind",
  "Reality Legend",
];
export const thresholds = [
  0, 500, 1000, 2000, 3500, 5000, 7500, 10000, 15000, 20000,
];
export const level = (xp: number) => thresholds.filter((n) => xp >= n).length;
export const finale = 104;
export const bosses = [47, 59, 70, 81, 91, 97, 110];
export const secrets: Record<number, string> = {
  46: "Ethical Decision Maker",
  57: "Negotiator",
  69: "Creative Thinker",
  80: "Builder",
  90: "Truth Hunter",
  96: "Future Builder",
  103: "Critical Thinker",
};
const lines = stories.split("\n").map((row) => row.split("|"));
const order = lines
  .map((row, i) => ({
    id: 36 + i,
    depth: lines.slice(0, i).filter((x) => x[0] === row[0]).length,
  }))
  .filter((x) => !bosses.includes(x.id) && x.id !== finale)
  .sort((a, b) => a.depth - b.depth)
  .map((x) => x.id);
export function requiredLevel(id: number) {
  if (id === finale) return 9;
  if (bosses.includes(id)) return 7 + (bosses.indexOf(id) % 3);
  return id < 36 ? 1 : Math.min(9, 2 + Math.floor(order.indexOf(id) / 9));
}
export function gate(id: number, s: State) {
  if (id < 36 || !s.p || s.p.id !== 0) return "";
  const need = requiredLevel(id);
  if (level(s.p.xp) < need)
    return "Reach level " + need + " · " + thresholds[need - 1] + " XP";
  if (secrets[id] && !s.badges.includes(secrets[id]))
    return "Earn " + secrets[id];
  if (id === finale) {
    const count = bosses.filter((b) =>
      s.list.some((m) => m.id === b && m.done),
    ).length;
    if (count < 7) return "Clear district bosses · " + count + "/7";
    if (s.p.xp < 19000) return "Reach 19,000 XP";
  }
  return "";
}
export const expansion = lines.map((row, i) => {
  if (row.length !== 13) throw Error("Invalid mission " + i);
  const [district, skill, title, story, a, b, c, d, twist, e, f, g, h] = row;
  const id = i + 36,
    boss = bosses.includes(id) || id === finale;
  const difficulty = boss
    ? 2
    : order.indexOf(id) < 25
      ? 0
      : order.indexOf(id) < 50
        ? 1
        : 2;
  function choice(raw: string, result: string, n: number): Choice {
    const delta = raw.match(/^[+-]\d+ /)?.[0] || "";
    const fast = (i + n) % 2 === 0;
    return {
      label: raw.slice(delta.length),
      result,
      money: Number(delta),
      rep: fast ? 2 : 5,
      energy: fast ? -10 : -5,
      hours: fast ? 2 : 4,
      skill: skills[n < 2 ? +skill : (+skill + 1 + n) % skills.length],
    };
  }
  return {
    id,
    title,
    story,
    twist,
    category: skills[+skill],
    difficulty: modes[difficulty],
    zone: zones[+district],
    xp: id === finale ? 1000 : boss ? 450 : [200, 250, 300][difficulty],
    hours: boss ? 6 : 8,
    requires: 1,
    locked: true,
    done: false,
    team: false,
    ally: false,
    evidence: undefined,
    choices: [choice(a, b, 0), choice(c, d, 1)],
    responses: [choice(e, f, 2), choice(g, h, 3)],
  };
});
export function calendar(now = new Date()) {
  const day = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000,
  );
  return { day, week: Math.floor((day + 3) / 7), dailyId: 2 + (day % 24) };
}
export function reward(s: State, mid: number, now = new Date()) {
  const { day, week, dailyId } = calendar(now);
  const cycle = (s.cycle ??= { streak: 0, week, ids: [] });
  if (cycle.last !== day) {
    cycle.streak = cycle.last === day - 1 ? cycle.streak + 1 : 1;
    cycle.last = day;
  }
  if (cycle.week !== week) {
    cycle.week = week;
    cycle.ids = [];
  }
  const awards: string[] = [];
  let bonus = 0;
  if (mid === dailyId && cycle.daily !== day) {
    cycle.daily = day;
    bonus += 50;
    awards.push("Daily challenge +50 XP");
  }
  if (!cycle.ids.includes(mid)) {
    cycle.ids.push(mid);
    if (cycle.ids.length === 3) {
      bonus += 150;
      awards.push("Weekly challenge +150 XP");
    }
  }
  return { awards, bonus };
}

// A district contact only becomes useful when the first decision leaves that path open.
const alliances: Record<number, [string, string, string]> = {
  47: [
    "Campus ally",
    "Ask the robotics crew to link classrooms",
    "The crew relays each performance between rooms. Everyone sees the show, but there is no recording.",
  ],
  59: [
    "Negotiator",
    "Recruit the partner for a joint inspection",
    "The partner lends inspectors and shares the restart decision. You give up control of the schedule.",
  ],
  70: [
    "Creative Thinker",
    "Offer a student-designed benefit show",
    "Graduates take the stage to raise the shortfall. Refunds arrive in two installments.",
  ],
  81: [
    "Builder",
    "Invite the team to sell a maintenance clinic",
    "Existing clients fund a support week. New development pauses while founders teach.",
  ],
  91: [
    "Truth Hunter",
    "Record a joint verification with the office",
    "The office confirms the dates on camera. Reposts slow, but the original recording remains online.",
  ],
  97: [
    "Future Builder",
    "Build a movable shade pavilion",
    "A mobile canopy serves both groups. Volunteers must move it before each game.",
  ],
  110: [
    "Ethical Decision Maker",
    "Give residents control of the access lane",
    "A resident committee keeps a clear route. Sponsors lose some display space.",
  ],
  104: [
    "Critical Thinker",
    "Rebuild the ledger with all seven district leads",
    "Each district checks its own paper trail. The city publishes a shared record and your showcase becomes a lesson in public trust.",
  ],
};
export function alliance(
  mid: number,
  opening: string,
  badges: string[],
): Choice | undefined {
  const rule = alliances[mid];
  if (
    !rule ||
    !badges.includes(rule[0]) ||
    opening !== expansion[mid - 36].choices[0].label
  )
    return;
  return {
    label: rule[1],
    result: rule[2],
    hours: 3,
    money: 0,
    rep: 7,
    energy: -12,
    skill: skills[2],
  };
}
