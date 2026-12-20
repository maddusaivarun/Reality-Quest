import { useEffect, useState } from "react";
import {
  calendar,
  level,
  ranks,
  thresholds,
  bosses,
  expansion,
} from "./campaign";
import type { State, Run } from "../shared";
import { api, type Actions } from "./api";

export function Progress({ s }: { s: State }) {
  const xp = s.p!.xp,
    l = level(xp),
    next = thresholds[l];
  return (
    <details className="rankline">
      <summary>
        Level {l} · {ranks[l - 1]} ·{" "}
        {next ? next - xp + " XP to " + ranks[l] : "Highest rank reached"}
      </summary>
      <progress
        aria-label="Rank progress"
        value={next ? xp - thresholds[l - 1] : 1}
        max={next ? next - thresholds[l - 1] : 1}
      />
      <ol>
        {ranks.map((title, i) => (
          <li key={title} aria-current={i === l - 1 ? "step" : undefined}>
            {title} · {thresholds[i].toLocaleString("en-IN")} XP{" "}
            {l > i ? "✓" : ""}
          </li>
        ))}
      </ol>
    </details>
  );
}
export function Challenges({ s, play }: Pick<Actions, "s" | "play">) {
  const [date, set] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => set(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  const { day, week, dailyId } = calendar(date);
  const daily = s.list.find((m) => m.id === dailyId)!;
  const streak = (s.cycle?.last ?? 0) >= day - 1 ? s.cycle?.streak : 0;
  const count = s.cycle?.week === week ? s.cycle.ids.length : 0;
  const won = bosses.filter((id) =>
    s.list.some((m) => m.id === id && m.done),
  ).length;
  return (
    <section className="campaign">
      <Progress s={s} />
      <div className="goals">
        <button onClick={() => play(daily.locked ? 1 : daily.id)}>
          <small>Daily · +50 XP {s.cycle?.daily === day ? "✓" : ""}</small>
          <strong>{daily.title}</strong>
          {daily.locked
            ? "Complete Mission 01 first"
            : "Play today’s mission →"}
        </button>
        <div>
          <small>Weekly · +150 XP</small>
          <strong>{Math.min(3, count)} / 3 different missions</strong>Resets on
          Monday
        </div>
        <div>
          <small>{streak || 0} day streak</small>
          <strong>{won} / 7 district bosses</strong>
          {s.list.filter((m) => m.done).length} / {s.list.length} missions
          cleared
        </div>
      </div>
    </section>
  );
}
export function Adaptive({
  run,
  send,
  mode,
}: {
  run: Run;
  send: Actions["send"];
  mode: string;
}) {
  const [busy, set] = useState(false);
  const m = expansion[run.mid - 36];
  if (!m) return null;
  const index = m.choices.findIndex((c) => c.label === run.log[0]?.label);
  const goal = run.objective;
  async function adapt() {
    set(true);
    let result: Run["objective"];
    try {
      result = await api<Run["objective"]>("objective", {
        id: run.mid,
        index,
        mode,
      });
    } catch {
      result = {
        kind: m.choices[index]?.hours > 2 ? "time" : "energy",
        source: "Built-in challenge",
      };
    }
    await send("objective", { id: run.id, ...result });
    set(false);
  }
  return (
    <aside>
      {goal ? (
        <>
          <small>{goal.source} · +30 XP target</small>
          <p>
            {
              {
                time: "Choose a response taking at most 2 hours.",
                energy: "Choose a response costing at most 5 energy.",
                trust: "Choose a response worth at least 5 reputation.",
              }[goal.kind]
            }
          </p>
        </>
      ) : (
        <>
          <button disabled={busy} onClick={adapt}>
            {busy ? "Selecting a goal…" : "Add an adaptive goal · +30 XP"}
          </button>
          <small>
            Optional · Only the mission, mode and selected option are used. A
            built-in goal is available if NVIDIA is offline.
          </small>
        </>
      )}
    </aside>
  );
}
