import { builtIn, type Role, type PracticeTurn } from "./scenarios";
import { useState } from "react";
import { BriefcaseBusiness, HandCoins, ScanSearch } from "lucide-react";
import { api, type Actions } from "./api";
const tracks = [
  ["interview", "Job interview", BriefcaseBusiness],
  ["investor", "Investor pitch", HandCoins],
  ["evidence", "Truth Hunter lab", ScanSearch],
] as const;
export default function Practice({ s, go, fail }: Actions) {
  const [turn, set] = useState<PracticeTurn>(),
    [track, select] = useState<Role>("interview"),
    [busy, wait] = useState(false),
    [rounds, record] = useState<number[]>([]),
    [pick, choose] = useState<number>();
  async function load(kind: Role, round: number, answer?: number) {
    wait(true);
    let result: PracticeTurn;
    try {
      result = await api<PracticeTurn>("practice", {
        kind,
        round,
        answer,
        mode: s.p?.mode,
        career: s.p?.career,
      });
    } catch (e) {
      if (s.p?.id !== 0) {
        fail(e);
        return;
      }
      result = builtIn(kind, round, answer);
    } finally {
      wait(false);
    }
    set(result);
    select(kind);
    choose(answer);
    if (answer === undefined) record((old) => [...old, round]);
  }
  if (!turn)
    return (
      <>
        <small>Practice room</small>
        <h2>Take the hot seat</h2>
        <p>
          Three decisions per session. The next challenge adapts to your
          response. Practice leaves your wallet and XP untouched.
        </p>
        <div className="cards">
          {tracks.map(([k, label, Icon]) => (
            <button
              className="card"
              disabled={busy}
              key={k}
              onClick={() =>
                load(
                  k,
                  s.p?.mode === "Advanced" ? 2 : s.p?.mode === "School" ? 0 : 1,
                )
              }
            >
              <Icon />
              <strong>{label}</strong>
              {k === "interview"
                ? s.p?.career
                : k === "investor"
                  ? s.p?.startup?.[0] || "Prove your idea can survive"
                  : "Inspect a suspicious poster"}
            </button>
          ))}
        </div>
        <button className="link" onClick={() => go("missions")}>
          Back to missions
        </button>
      </>
    );
  const unused = [0, 1, 2].filter((x) => !rounds.includes(x));
  const next =
    turn.level === "stretch"
      ? unused.at(-1)
      : turn.level === "standard" && unused.includes(1)
        ? 1
        : unused[0];
  return (
    <article className="panel mission-stage">
      <small>Practice · {rounds.length} / 3</small>
      <h2>{turn.role}</h2>
      {track === "evidence" && (
        <img
          src="/prize.png"
          alt="Fictional Campus Awards 2026 poster with 2022 seal, ₹50,000 prize and a demand for a login code in ten minutes from awards at prize dot invalid."
        />
      )}
      <p className="scene">{turn.question}</p>
      {turn.options.map((text, i) => (
        <button
          key={text}
          disabled={busy || pick !== undefined}
          aria-pressed={pick === i}
          onClick={() => load(track, turn.round, i)}
        >
          {text}
        </button>
      ))}
      <div aria-live="polite">
        {busy ? (
          "Preparing the next response…"
        ) : turn.feedback ? (
          <>
            <small>{turn.source}</small>
            <p>{turn.feedback}</p>
            {turn.reply && <p>{turn.reply}</p>}
            {next !== undefined ? (
              <button className="primary" onClick={() => load(track, next)}>
                Next challenge
              </button>
            ) : (
              <b>Practice complete</b>
            )}
          </>
        ) : turn.enabled ? (
          "NVIDIA feedback enabled. Only preset scenario details are sent."
        ) : (
          "Built-in scenario"
        )}
      </div>
      <button
        className="link"
        disabled={busy}
        onClick={() => {
          set(undefined);
          record([]);
          choose(undefined);
        }}
      >
        Return to practice room
      </button>
    </article>
  );
}
