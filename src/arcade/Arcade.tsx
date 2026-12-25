import { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Gamepad2,
  Lock,
  Trophy,
  RotateCcw,
  Star,
} from "lucide-react";
import { careers } from "../../shared";
import type { Actions } from "../api";
import { games, stages, nextStage, key, score } from "./rules";
import Sprint from "./Sprint";
import { Grid, Beat } from "./Puzzles";
import "./arcade.css";

import { Crew, WalletGame, Desk, Market } from "./FieldGames";
import { fieldGames, missionGame } from "./field";
import {
  Users,
  Calendar,
  Clock,
  Wallet,
  Bus,
  Laptop,
  ScanEye,
  Flag,
  ShieldCheck,
  Store,
  Coins,
  ChartColumn,
} from "lucide-react";
const players = [Sprint, Grid, Beat, Crew, WalletGame, Desk, Market];
const icons = [
  [Calendar, Users, Clock],
  [Bus, Wallet, Laptop],
  [Flag, ScanEye, ShieldCheck],
  [Coins, Store, ChartColumn],
];

const colors = [
  "#63e6ff",
  "#bcfa48",
  "#ff9eda",
  "#76dfff",
  "#bffc69",
  "#d5afff",
  "#ffc66c",
];
const range = Array.from({ length: stages }, (_, i) => i + 1);
function Cover({ game: g }: { game: number }) {
  if (g >= 3)
    return (
      <div aria-hidden="true" className="f-art" style={{ color: colors[g] }}>
        {icons[g - 3].map((Icon, i) => (
          <Icon key={i} />
        ))}
      </div>
    );
  return (
    <svg className="ac-cover" viewBox="0 0 360 184" aria-hidden="true">
      <defs>
        <linearGradient id={"sky" + g} x2=".3" y2="1">
          <stop stopColor={["#19296a", "#0c484a", "#51236a"][g]} />
          <stop offset="1" stopColor="#0c1329" />
        </linearGradient>
        <linearGradient id={"sun" + g} x2="0" y2="1">
          <stop stopColor="#fff5a4" />
          <stop offset="1" stopColor="#ff5888" />
        </linearGradient>
      </defs>
      <path fill={"url(#sky" + g + ")"} d="M0 0H360V184H0Z" />
      {Array.from({ length: 40 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 173) % 360}
          cy={(i * i * 37) % 180}
          r={i % 4 === 0 ? 1.7 : 0.8}
          fill="white"
          opacity=".48"
        />
      ))}
      {g === 0 ? (
        <>
          <circle cx="180" cy="86" r="62" fill="url(#sun0)" />
          {range.map((i) => (
            <path
              key={i}
              d={"M0 " + (69 + i * 7) + "h360"}
              stroke="#303365"
              strokeWidth={i / 2}
            />
          ))}
          {[-1, 1].map((dir) => (
            <g key={dir} transform={"translate(180 0) scale(" + dir + " 1)"}>
              {range.map((i) => (
                <rect
                  key={i}
                  x={i * 14 + 18}
                  y={98 - ((i * 7) % 48)}
                  width={18}
                  height={97}
                  fill="#0c1532"
                  stroke="#343678"
                />
              ))}
              <path d="M0 94L180 180V190H0Z" fill="#193f70" />
              <path
                d="M0 94L160 184M0 94L50 184"
                stroke="#72edff"
                strokeWidth="3"
              />
              <path d="M0 68L82 141 18 130 0 151" fill="#e8fcff" />
              <path d="M0 68L30 121 0 140" fill="#1b84d8" />
              <path d="M0 82L13 117 0 124" fill="#102046" />
              <path d="M21 134L32 137 51 187Z" fill="#70ffff" />
            </g>
          ))}
        </>
      ) : g === 1 ? (
        <g transform="translate(180 92) rotate(-14) skewX(10) scale(1 .78)">
          {Array.from({ length: 15 }, (_, i) => (
            <g
              key={i}
              transform={
                "translate(" +
                ((i % 5) - 2) * 58 +
                " " +
                (Math.floor(i / 5) - 1) * 58 +
                ")"
              }
            >
              <rect
                x="-27"
                y="-20"
                width="54"
                height="54"
                rx="9"
                fill="#06212c"
              />
              <rect
                x="-27"
                y="-27"
                width="54"
                height="54"
                rx="9"
                stroke="#65b599"
                fill={i === 7 ? "#d6ff54" : "#155156"}
              />
              <path
                d={
                  i === 7
                    ? "M5 -21L-13 3H-2L-6 21 14 -4H3Z"
                    : i % 3
                      ? "M-28 0H28M0 0V-28"
                      : "M0 -28V28"
                }
                fill={i === 7 ? "#14364a" : "none"}
                stroke={i === 7 ? "none" : "#bdff73"}
                strokeWidth="6"
              />
              {i !== 7 && <circle r="7" fill="#eaffb8" />}
            </g>
          ))}
        </g>
      ) : (
        <>
          <g stroke="#ffaadf" fill="none">
            {range.map((i) => (
              <circle key={i} cx="180" cy="95" r={25 + i * 11} opacity=".23" />
            ))}
          </g>
          {Array.from({ length: 37 }, (_, i) => (
            <rect
              key={i}
              x={i * 10}
              y={98 - 34 * Math.abs(Math.sin(i * 2))}
              width="5"
              height={68 * Math.abs(Math.sin(i * 2))}
              fill="#ff9adb"
              rx="3"
            />
          ))}
          <g transform="translate(180 94) rotate(-12)">
            {[0, 1, 2, 3].map((i) => (
              <g
                key={i}
                transform={
                  "translate(" +
                  ((i % 2) * 70 - 68) +
                  " " +
                  (Math.floor(i / 2) * 70 - 68) +
                  ")"
                }
              >
                <rect width="65" height="70" rx="15" fill="#201246" />
                <rect
                  width="65"
                  height="62"
                  rx="15"
                  fill={["#9aaaff", "#ff89c9", "#5ce6ef", "#ffdc75"][i]}
                />
                <circle
                  cx="32"
                  cy="31"
                  r="15"
                  stroke="white"
                  fill="none"
                  strokeWidth="4"
                />
              </g>
            ))}
          </g>
        </>
      )}
    </svg>
  );
}

type Result = {
  points: number;
  reason: string;
  xp: number;
  saved: boolean;
  first: boolean;
};
export default function Arcade({
  s,
  send,
  saving,
  go,
  initial = -1,
}: Actions & { initial?: number }) {
  const records = s.arcade ?? {};
  const [game, select] = useState(initial),
    [stage, setStage] = useState(
      initial >= 3 ? nextStage(records, initial) : 0,
    ),
    [attempt, restart] = useState(0),
    [result, setResult] = useState<Result>();
  const top = useRef<HTMLDivElement>(null),
    done = useRef(false);
  const Player = players[game],
    info = games[game];
  const total = Object.values(records).reduce((a, b) => a + b, 0);
  useEffect(() => {
    if (game >= 0 || attempt) {
      top.current?.focus({ preventScroll: true });
      top.current?.scrollIntoView({ block: "start" });
    }
  }, [game, stage, attempt, !!result]);
  function open(g: number, l = 0) {
    done.current = false;
    setResult(undefined);
    select(g);
    setStage(l);
    restart((a) => a + 1);
  }
  async function start(g: number, l: number) {
    if (
      !s.p &&
      !(await send("solo", {
        handle: "Explorer",
        career: careers[0],
        avatar: "🦊",
        mode: "College",
      }))
    )
      return;
    open(g, l);
  }
  async function finish(points: number, reason: string, retry = false) {
    if (done.current && !retry) return;
    done.current = true;
    const reward = points
      ? score(records, game, stage, points)
      : { xp: 0, first: false };
    const saved = !points || (await send("arcade", { game, stage, points }));
    setResult({ points, reason, xp: reward.xp, first: reward.first, saved });
  }
  return (
    <div ref={top} tabIndex={-1} className="arcade">
      {game < 0 ? (
        <>
          <div className="between">
            <div>
              <small>
                <Gamepad2 /> Quick play
              </small>
              <h2>Arcade</h2>
            </div>
            <b className="ac-total">
              <Trophy /> {total.toLocaleString()} pts
            </b>
          </div>
          <p>
            {games.length} games · {Object.keys(records).length} /{" "}
            {games.length * stages} levels cleared. Beat your best to earn more
            XP.
          </p>
          {[
            [3, 4, 5, 6],
            [0, 1, 2],
          ].map((group, section) => (
            <section key={section}>
              <h3>{section ? "Quick challenges" : "Mission games"}</h3>
              {!section && (
                <p>
                  Play these simulations to unlock new decisions in your solo
                  missions.
                </p>
              )}
              <div className="ac-cards">
                {group.map((i) => {
                  const v = games[i];
                  const cleared = range.filter(
                    (n) => records[key(i, n)],
                  ).length;
                  return (
                    <article key={v.title}>
                      <Cover game={i} />
                      <div>
                        <small style={{ color: colors[i] }}>
                          {v.tag} · {cleared}/{stages} cleared
                        </small>
                        <h3>{v.title}</h3>
                        <p>{v.description}</p>
                        <button
                          className="primary"
                          disabled={saving}
                          onClick={() => start(i, nextStage(records, i))}
                        >
                          {cleared === stages
                            ? "Replay"
                            : cleared
                              ? "Continue"
                              : "Play"}{" "}
                          {v.title}
                          <ArrowRight />
                        </button>
                        <button onClick={() => open(i)}>Choose level</button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
          <p>
            {!s.p ? "Playing creates an Explorer guest profile. " : ""}Progress
            saves in this browser after each win. Each level counts your highest
            score only.
          </p>
          {s.p && (
            <button onClick={() => go("profile")}>View your journey</button>
          )}
        </>
      ) : (
        <section className="ac-stage">
          <div className="between">
            <button onClick={() => open(-1)}>
              <ArrowLeft /> Arcade
            </button>
            <small>
              {stage ? "Level " + stage + " / " + stages : info.tag}
            </small>
            {stage > 0 && (
              <button aria-label="Choose level" onClick={() => open(game)}>
                Levels
              </button>
            )}
          </div>
          <h2>{info.title}</h2>
          {game >= 3 && (
            <small>
              Mission {String(fieldGames[game - 3].mission).padStart(2, "0")} ·{" "}
              {info.tag}
            </small>
          )}
          {s.run && !s.run.ended && missionGame(s.run.mid) === game && (
            <button className="link" onClick={() => go("play")}>
              Return to mission
            </button>
          )}
          {!stage ? (
            <>
              <p>{info.description}</p>
              <div className="ac-levels">
                {range.map((n) => {
                  const locked = n > nextStage(records, game);
                  return (
                    <button
                      disabled={locked || saving}
                      key={n}
                      onClick={() => start(game, n)}
                    >
                      Level {n}
                      {locked ? (
                        <Lock size={17} />
                      ) : (
                        <span>
                          {records[key(game, n)]
                            ? records[key(game, n)] + " pts"
                            : "Play"}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <p>
                Clear each level to open the next. Finish all {stages} for the{" "}
                {info.badge} badge.
              </p>
            </>
          ) : result ? (
            <div className="ac-result" role="status">
              <Trophy size={52} />
              <h3>
                {!result.points
                  ? "Try again"
                  : !result.saved
                    ? "Save interrupted"
                    : stage === stages
                      ? "Game mastered"
                      : "Level cleared"}
              </h3>
              <p>{result.reason}</p>
              {game >= 3 && result.saved && result.points > 0 && (
                <p>Decision unlocked · {fieldGames[game - 3].label}</p>
              )}
              {game >= 3 &&
                result.saved &&
                result.points > 0 &&
                s.run &&
                !s.run.ended &&
                missionGame(s.run.mid) === game && (
                  <button onClick={() => go("play")}>
                    Continue mission <ArrowRight />
                  </button>
                )}
              {result.points > 0 && (
                <>
                  <div>
                    {[1, 600, 900].map((n) => (
                      <Star
                        key={n}
                        fill={result.points >= n ? "currentColor" : "none"}
                      />
                    ))}
                  </div>
                  <strong>{result.points} pts</strong>
                  {result.saved && (
                    <p>
                      Best {records[key(game, stage)]} · +{result.xp} XP{" "}
                      {result.first && stage === stages
                        ? "· " + info.badge
                        : ""}
                    </p>
                  )}
                </>
              )}
              {!result.saved ? (
                <button
                  className="primary"
                  disabled={saving}
                  onClick={() => finish(result.points, result.reason, true)}
                >
                  Retry save
                </button>
              ) : (
                <>
                  {result.points > 0 && (
                    <button
                      className="primary"
                      onClick={() =>
                        stage < stages ? open(game, stage + 1) : open(-1)
                      }
                    >
                      {stage < stages ? "Next level" : "More games"}
                      <ArrowRight />
                    </button>
                  )}
                  <button onClick={() => open(game, stage)}>
                    <RotateCcw /> Replay
                  </button>
                </>
              )}
            </div>
          ) : (
            <Player key={attempt} stage={stage} finish={finish} />
          )}
        </section>
      )}
    </div>
  );
}
