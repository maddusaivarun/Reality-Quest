import {extra} from "./arcade/field";
import { games, stages, score } from "./arcade/rules";
import {
  alliance,
  gate,
  reward,
  level,
  ranks,
  bosses,
  finale,
} from "./campaign";
import { missionHours, missionBadges } from "../shared";
import { guest, soloCatalog } from "./catalog";
import type { State, Choice } from "../shared";

export const slot = "rq:solo:1";
type Save = State & {
  revision?: number;
  scores: Record<number, number>;
  practiced: string[];
};
export function resume(): Save | undefined {
  try {
    const raw = localStorage.getItem(slot);
    if (!raw) return;
    const s = JSON.parse(raw) as Save;
    if (
      s.p?.id === 0 &&
      s.p.role === "Student" &&
      Array.isArray(s.history) &&
      Array.isArray(s.practiced) &&
      s.scores
    )
      return refresh(s);
  } catch {
    return;
  }
}
function refresh(s: Save) {
  s.list = soloCatalog.map((m) => ({
    ...m,
    done: !!s.scores[m.id],
    locked: !!m.requires && !s.scores[m.requires],
  }));
  for (const m of s.list) if (gate(m.id, s)) m.locked = true;
  return s;
}
function options(s: Save) {
  const r = s.run!,
    m = soloCatalog.find((x) => x.id === r.mid)!;
  if (!r.step) return m.choices;
  const choices = [...m.responses];
  const contact = alliance(r.mid, r.log[0].label, s.badges);
  if (contact) choices.push(contact);
  if (
    s.badges.includes("Campus ally") &&
    [1, 2, 4, 9, 10, 14, 19, 24].includes(r.mid)
  )
    choices.push({
      label: "Call in the robotics crew’s favor",
      result: "The crew handles logistics. You owe them a shift next week.",
      money: 0,
      energy: -6,
      rep: 4,
      hours: 1,
      skill: "Teamwork",
    });
  const earned=extra(r.mid,s.arcade)
  if(earned)choices.push(earned)
  return choices;
}
function choose(s: Save, c: Choice) {
  const r = s.run!,
    p = s.p!,
    m = soloCatalog.find((x) => x.id === r.mid)!;
  const tired = p.energy + c.energy < 0,
    credit = c.money < 0 && p.money + c.money < 0;
  const hours = c.hours + (tired ? 2 : 0) + (credit ? 2 : 0),
    energy = c.energy + (tired ? 35 : 0);
  r.hours -= hours;
  p.money += c.money;
  p.energy = Math.min(100, p.energy + energy);
  p.reputation += c.rep;
  const key = [m.id, r.step, c.skill].join("-");
  if (!s.practiced.includes(key)) {
    s.practiced.push(key);
    s.skills[c.skill] = (s.skills[c.skill] || 0) + 1;
  }
  const badge = (name: string) => {
    if (!s.badges.includes(name)) {
      s.badges.push(name);
      if (p.alerts) s.messages.unshift("Unlocked • " + name);
    }
  };
  if (m.ally && !r.step && c === m.choices[0]) badge("Campus ally");
  const objective = r.objective?.kind;
  const met =
    objective === "time"
      ? c.hours <= 2
      : objective === "trust"
        ? c.rep >= 5
        : objective === "energy"
          ? c.energy >= -5
          : false;
  const score = m.xp + (r.hours >= 0 ? 20 : 0) + (met ? 30 : 0);
  const xp = r.step ? Math.max(0, score - (s.scores[m.id] || 0)) : 0;
  const result =
    c.result +
    (tired ? " Rest cost two hours." : "") +
    (credit ? " Arranging credit cost two hours." : "") +
    (r.hours < 0 ? " Time bonus lost." : "");
  r.log.push({ ...c, hours, energy, result, xp, at: Date.now() });
  r.step++;
  if (r.step === 1) {
    r.scene = m.twist;
    r.options = options(s).map((x) => x.label);
    return;
  }
  const before = level(p.xp);
  const { awards, bonus } = reward(s, m.id);
  r.log[1].xp += bonus;
  p.xp += xp + bonus;
  if (objective)
    awards.push(
      met ? "Adaptive goal met · +30 to best score" : "Adaptive goal missed",
    );
  if (level(p.xp) > before)
    awards.push("Level " + level(p.xp) + " · " + ranks[level(p.xp) - 1]);
  if (s.cycle!.streak >= 3) badge("Three-day streak");
  if (bosses.includes(m.id)) badge(m.zone + " champion");
  if (m.id === finale) badge("Reality Legend");
  r.awards = awards;
  s.scores[m.id] = (s.scores[m.id] || 0) + xp;
  r.ended = Date.now();
  r.options = [];
  for (const name of missionBadges(m)) badge(name);
  if (Object.keys(s.scores).length >= 10) badge("Mission Master");
  if (Object.keys(s.scores).length >= 30) badge("World Explorer");
  if (Object.keys(s.scores).length === soloCatalog.length)
    badge("All districts mastered");
  s.history.unshift({ title: m.title, log: r.log });
  s.history = s.history.slice(0, 150);
}
type Input = {
  id: number;
  step: number;
  index: number;
  mode: string;
  career: string;
  avatar: string;
  handle: string;
  alerts: boolean;
  reason: string;
  note: string;
  data: string[];
};
export function solo(current: State, action: string, input: unknown): State {
  const b = input as Input;
  if (action !== "solo" && current.p?.id !== 0)
    throw Error("Open your solo journey first.");
  const saved = resume();
  if (
    (action === "solo" && saved) ||
    (action !== "solo" &&
      (!saved || saved.revision !== (current as Save).revision))
  )
    throw Error(
      "Your progress changed in another tab. Reload before continuing.",
    );
  if (action === "logout") {
    localStorage.removeItem(slot);
    return guest;
  }
  const s: Save =
    action === "solo"
      ? {
          ...structuredClone(guest),
          scores: {},
          practiced: [],
          p: {
            id: 0,
            role: "Student",
            handle: b.handle,
            career: b.career,
            avatar: b.avatar,
            mode: b.mode,
            money: 10000,
            energy: 100,
            xp: 0,
            reputation: 0,
            startup: null,
            public: 0,
            alerts: 1,
          },
        }
      : structuredClone(current as Save);
  const p = s.p!;
  switch (action) {
    case "solo":
      break;
    case "arcade": {
      const { game, stage, points } = input as {
        game: number;
        stage: number;
        points: number;
      };
      const records = (s.arcade ??= {});
      const result = score(records, game, stage, points);
      records[result.id] = result.best;
      p.xp += result.xp;
      if(s.run?.step===1 && !s.run.ended) s.run.options=options(s).map(c=>c.label);
      if (result.first) {
        const { skill, badge } = games[game];
        s.skills[skill] = (s.skills[skill] || 0) + 1;
        const award = stage === stages ? badge : "";
        if (award && !s.badges.includes(award)) {
          s.badges.push(award);
          if (p.alerts) s.messages.unshift("Unlocked • " + award);
        }
      }
      break;
    }
    case "start": {
      if (s.run && !s.run.ended)
        throw Error("Finish or leave the active mission first.");
      const m = soloCatalog.find((x) => x.id === b.id);
      if (!m || (m.requires && !s.scores[m.requires]))
        throw Error("Complete the opening mission first.");
      const lock = gate(m.id, current);
      if (lock) throw Error(lock);
      const intro =
        m.zone === "Career City"
          ? p.career + " • "
          : m.zone === "Startup Lab"
            ? p.startup?.[0] + " • "
            : "";
      s.run = {
        id: Date.now(),
        mid: m.id,
        title: m.title,
        hours: missionHours(m.hours, p.mode),
        scene: intro + m.story,
        step: 0,
        ended: 0,
        log: [],
        options: m.choices.map((x) => x.label),
        team: false,
        clue: "",
        shared: [],
        voted: null,
        count: 0,
        size: 1,
        reflected: false,
        evidence: m.evidence,
      };
      break;
    }
    case "objective": {
      if (
        s.run?.id === b.id &&
        s.run.step === 1 &&
        !s.run.objective &&
        s.run.mid >= 36
      ) {
        const { kind, source } = input as NonNullable<
          State["run"]
        >["objective"] & { id: number };
        if (["time", "trust", "energy"].includes(kind))
          s.run.objective = { kind, source };
      }
      break;
    }
    case "choose":
      if (s.run?.id === b.id && !s.run.ended && s.run.step === b.step) {
        const choice = options(s)[b.index];
        if (!choice) throw Error("Select an available decision.");
        choose(s, choice);
      }
      break;
    case "dismiss":
      if (s.run?.id === b.id) delete s.run;
      break;
    case "reflect":
      if (s.run?.ended && s.run.id === b.id && !s.run.reflected) {
        s.run.reflected = true;
        Object.assign(s.history[0], { reason: b.reason, note: b.note });
      }
      break;
    case "profile":
      Object.assign(p, {
        avatar: b.avatar,
        mode: b.mode,
        career: b.career,
        alerts: Number(b.alerts),
      });
      break;
    case "startup":
      p.startup = b.data;
      break;
    case "clear":
      s.messages = [];
      break;
    default:
      throw Error("This action requires an online account.");
  }
  try {
    s.revision = (s.revision ?? 0) + 1;
    localStorage.setItem(slot, JSON.stringify({ ...s, list: [] }));
  } catch {
    throw Error("Enable site storage to save this journey.");
  }
  return refresh(s);
}
