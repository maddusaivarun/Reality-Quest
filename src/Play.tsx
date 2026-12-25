import {fieldGames,missionGame} from "./arcade/field";
import { Recovery } from "./Recovery";
import {
  alliance,
  gate,
  requiredLevel,
  bosses,
  finale,
  secrets,
  expansion,
} from "./campaign";
import { Challenges, Adaptive } from "./Progress";
import { guest, previewChoices } from "./catalog";
import { useState, useEffect, lazy, Suspense } from "react";
import { ArrowRight, Lock, Users, Clock, CheckCircle } from "lucide-react";
import {
  missionHours,
  zones,
  reasons,
  modes,
  fields,
  careers,
  type Choice,
} from "../shared";
import { api, cash, values, type Actions } from "./api";
function MapFallback() {
  return (
    <p role="status">
      3D view unavailable. Choose any district below to keep playing.
    </p>
  );
}
const Map = lazy(() => import("./Map").catch(() => ({ default: MapFallback })));
export function World({ s, go }: Actions) {
  return (
    <>
      <div className="between">
        <h2>World map</h2>
        <div className="row">
          {s.p?.id === 0 && <button onClick={() => go("arcade")}>Play arcade</button>}
          <button onClick={() => go("missions")}>Mission list</button>
        </div>
      </div>
      <Recovery fallback={<MapFallback />}>
        <Suspense fallback={<div className="loading" />}>
          <Map select={(i) => go("zone" + i)} />
        </Suspense>
      </Recovery>
      <div className="row">
        {zones.map((z, i) => (
          <button key={z} onClick={() => go("zone" + i)}>
            {i + 1}. {z} · {s.list.filter((m) => m.zone === z).length}
          </button>
        ))}
      </div>
    </>
  );
}
export function Catalog({
  s,
  go,
  play,
  page,
  send,
}: Actions & { page: string }) {
  const zone = page.startsWith("zone") ? zones[+page.slice(4)] : "";
  const [filter, set] = useState("All");
  const [query, search] = useState("");
  const [scope, show] = useState("All missions");
  const solo = s.p?.id === 0;
  const missions = s.list
    .filter((m) => {
      if (!solo) return true;
      const hidden = secrets[m.id] && m.locked;
      return (
        (scope === "All missions" ||
          (scope === "Available" && !m.done && !m.locked) ||
          (scope === "Cleared" && m.done) ||
          (scope === "Bosses" && (bosses.includes(m.id) || m.id === finale)) ||
          (scope === "Secret" && secrets[m.id])) &&
        [hidden ? "Secret mission" : m.title, m.zone, m.category, String(m.id)]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      );
    })
    .filter(
      (q) =>
        (!zone || q.zone === zone) &&
        (filter === "All" ||
          (filter === "Crew" ? q.team : q.difficulty === filter)),
    )
    .sort(
      (a, b) =>
        (solo
          ? Number(a.locked) - Number(b.locked) ||
            Number(a.done) - Number(b.done)
          : 0) ||
        Number(b.difficulty === s.p?.mode) - Number(a.difficulty === s.p?.mode),
    );
  return (
    <>
      <small>
        {s.p ? s.p.mode + " recommendations first" : "Explore the world"}
      </small>
      <h2>{zone || "Missions"}</h2>
      {solo && !zone && <Challenges s={s} play={play} />}
      {s.p && (
        <button className="primary" onClick={() => go("practice")}>
          Practice room <ArrowRight />
        </button>
      )}
      {zone === zones[1] && s.p && (
        <label>
          Your career
          <select
            value={s.p.career}
            onChange={(e) =>
              send("profile", {
                ...s.p,
                career: e.target.value,
                alerts: !!s.p!.alerts,
                public: !!s.p!.public,
              })
            }
          >
            {careers.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      )}
      {zone === zones[3] && s.p && (
        <button onClick={() => go("startup")}>
          {s.p.startup?.[0] || "Build a startup"} →
        </button>
      )}
      <div className="row">
        {["All", ...modes, ...(s.list.some((m) => m.team) ? ["Crew"] : [])].map(
          (x) => (
            <button aria-pressed={x === filter} key={x} onClick={() => set(x)}>
              {x}
            </button>
          ),
        )}
      </div>
      {solo && (
        <div className="row filters">
          <input
            type="search"
            aria-label="Search missions"
            placeholder="Find a title, district or skill"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Mission status"
            value={scope}
            onChange={(e) => show(e.target.value)}
          >
            {["All missions", "Available", "Cleared", "Bosses", "Secret"].map(
              (k) => (
                <option key={k}>{k}</option>
              ),
            )}
          </select>
          <b>{missions.length} missions</b>
        </div>
      )}
      {!missions.length && (
        <p>No missions in this selection. Try another level.</p>
      )}
      <div className="cards">
        {missions.map((q) => {
          const lock = solo ? gate(q.id, s) : "";
          const hidden = !!secrets[q.id] && !!lock;
          return (
            <article className="panel" key={q.id}>
              <div className="between">
                <small>
                  {q.difficulty} · {q.zone}
                </small>
                {q.team && <Users />}
                {q.done && <CheckCircle />}
              </div>
              {solo && q.id >= 36 && (
                <small>
                  Lv {requiredLevel(q.id)} ·{" "}
                  {q.id === finale
                    ? "Final challenge"
                    : bosses.includes(q.id)
                      ? "District boss"
                      : secrets[q.id]
                        ? "Secret"
                        : "Mission " + q.id}
                </small>
              )}
              <h3>{hidden ? "Secret mission" : q.title}</h3>
              <p>
                {hidden
                  ? "Unlock this story by earning the " +
                    secrets[q.id] +
                    " badge."
                  : q.story}
              </p>
              <b>
                +{q.xp} XP · {missionHours(q.hours, s.p?.mode)}h · {q.category}
              </b>
              <button
                disabled={!!lock}
                onClick={() =>
                  !s.p
                    ? go("preview" + q.id)
                    : q.locked
                      ? play(q.requires)
                      : play(q.id)
                }
              >
                {lock ? (
                  <>
                    <Lock />
                    {lock}
                  </>
                ) : !s.p ? (
                  "Preview"
                ) : q.locked ? (
                  <>
                    <Lock /> Play mission {q.requires} first
                  </>
                ) : q.done ? (
                  "Replay"
                ) : (
                  "Start mission"
                )}{" "}
                <ArrowRight />
              </button>
            </article>
          );
        })}
      </div>
    </>
  );
}
export function Preview({ s, go, page, fail }: Actions & { page: string }) {
  const m = s.list.find((m) => m.id === +page.slice(7));
  const [choices, set] = useState<Choice[]>([]),
    [pick, choose] = useState<Choice>();
  useEffect(() => {
    if (!m) return;
    if (s === guest) set(previewChoices(m.id));
    else api<Choice[]>("preview", { id: m.id }).then(set).catch(fail);
  }, [m?.id]);
  if (!m) return <p>Mission unavailable.</p>;
  return (
    <article className="panel narrow">
      <small>Mission preview · {m.category}</small>
      <h2>{m.title}</h2>
      <p>{m.story}</p>
      {choices.map((c) => (
        <button
          key={c.label}
          aria-pressed={pick === c}
          onClick={() => choose(c)}
        >
          {c.label}
        </button>
      ))}
      {pick && <Effects c={pick} />}
      <button className="primary" onClick={() => go("register")}>
        Start your journey <ArrowRight />
      </button>
    </article>
  );
}
function Effects({ c }: { c: Choice }) {
  const sign = (n: number) => (n > 0 ? "+" + n : n);
  return (
    <div className="effects">
      <p>{c.result}</p>
      <div className="row">
        {[
          cash(c.money),
          sign(c.energy) + " energy",
          sign(c.rep) + " rep",
          "−" + c.hours + "h",
          c.skill,
        ].map((x) => (
          <b key={x}>{x}</b>
        ))}
      </div>
    </div>
  );
}
export function Play(props: Actions) {
  const { s, send, go, saving } = props,
    r = s.run;
  if (!r)
    return <button onClick={() => go("missions")}>Choose a mission</button>;
  const sim=missionGame(r.mid)
  const unlocked=!!s.arcade?.[sim+'-1']
  const choice = (index: number) =>
    send("choose", { index, id: r.id, step: r.step });
  return (
    <div className="mission-stage">
      <article className="panel">
        <div className="between">
          <small>
            Mission {String(r.mid).padStart(2, "0")} ·{" "}
            {r.ended
              ? "Complete"
              : r.step
                ? "Decision 2 / 2"
                : "Decision 1 / 2"}
          </small>
          <b>
            <Clock /> {Math.abs(r.hours)}h {r.hours < 0 ? "over time" : "left"}
          </b>
        </div>
        <h2>{r.title}</h2>
        {r.log.map((d, i) => (
          <div key={i}>
            <b>{d.label}</b>
            <Effects c={d} />
          </div>
        ))}
        {r.ended ? (
          <>
            <h2 className="win">+{r.log[1].xp} XP</h2>
            <b>{r.mid === 1 ? "World unlocked!" : "Mission complete"}</b>
            {r.awards?.map((x) => (
              <strong key={x} className="award">
                {x}
              </strong>
            ))}
            {r.mid === finale && s.p?.id === 0 && (
              <p>
                You brought the eight districts together. Your choice shaped the
                closing showcase. Open your journey to review the ending.
              </p>
            )}
            {!r.reflected ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send("reflect", { id: r.id, ...values(e.currentTarget) });
                }}
              >
                <label>
                  What made you choose this?
                  <select name="reason">
                    {reasons.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <textarea
                  name="note"
                  maxLength={500}
                  placeholder="Optional reflection • Keep personal details private"
                  aria-label="Reflection"
                />
                <button>Save reflection</button>
              </form>
            ) : (
              <b>Reflection saved to your journey.</b>
            )}
            <div className="row">
              <button
                className="primary"
                onClick={() => send("dismiss", { id: r.id }, "world")}
              >
                Enter world <ArrowRight />
              </button>
              <button onClick={() => go("profile")}>Your journey</button>
            </div>
          </>
        ) : (
          <>
            <p className="scene">{r.scene}</p>
            {s.p?.id===0 && sim>=3 && <aside className="mission-side">
             <small>{unlocked?"New decision unlocked":"Optional side game"}</small>
             <p>{unlocked?fieldGames[sim-3].label+' · available on decision two.':fieldGames[sim-3].description+" Win level 1 for an extra decision."}</p>
             <button onClick={()=>go("field"+sim)}>Play {fieldGames[sim-3].title} <ArrowRight/></button>
            </aside>}
            {r.evidence && (
              <div>
                <small>Evidence locker · simulation</small>
                {Object.entries(r.evidence).map(([k, v]) => (
                  <details key={k}>
                    <summary>{k}</summary>
                    {v}
                  </details>
                ))}
              </div>
            )}
            {r.team && (
              <aside>
                Private clue · {r.clue}
                <button
                  disabled={saving || r.shared.includes(r.clue)}
                  onClick={() => choice(-1)}
                >
                  {r.shared.includes(r.clue) ? "Clue shared" : "Share clue"}
                </button>
                <span role="status">
                  {saving
                    ? "Saving…"
                    : r.voted !== null && r.voted >= 0
                      ? "Vote recorded"
                      : ""}
                </span>
                <p>
                  Crew intel · {r.shared.join(" • ") || "No clues shared yet"}
                </p>
                {r.count}/{r.size} votes. Everyone must vote. Change your vote
                to break ties.
              </aside>
            )}
            {s.p?.id === 0 && r.step === 1 && r.mid >= 36 && (
              <Adaptive run={r} mode={s.p.mode} send={send} />
            )}
            {r.options.map((x, i) => (
              <button
                className="choice"
                disabled={saving}
                key={x}
                aria-pressed={r.voted === i}
                onClick={() => choice(i)}
              >
                <b>{String.fromCharCode(65 + i)}</b>
                <span>
                  {x}
                  {s.p?.id === 0 &&
                    r.mid >= 36 &&
                    (() => {
                      const c =
                        i === 2
                          ? alliance(r.mid, r.log[0].label, s.badges)
                          : expansion[r.mid - 36][
                              r.step ? "responses" : "choices"
                            ][i];
                      if (!c) return null;
                      return (
                        <small style={{ display: "block" }}>
                          {c.hours}h · {c.energy} energy · +{c.rep} rep{" "}
                          {c.money ? " · " + cash(c.money) : ""}
                        </small>
                      );
                    })()}
                </span>
                <ArrowRight />
              </button>
            ))}
            <small>
              Finish on time for +20 XP. Replays earn only the improvement over
              your best score.
            </small>
            <button
              className="link"
              disabled={saving}
              onClick={() =>
                confirm(
                  "Close this round for all participants? Past costs remain.",
                ) && send("dismiss", { id: r.id }, "missions")
              }
            >
              Leave mission
            </button>
          </>
        )}
      </article>
    </div>
  );
}
export function Startup({ s, send }: Actions) {
  return (
    <form
      className="panel narrow"
      onSubmit={(e) => {
        e.preventDefault();
        send(
          "startup",
          { data: Object.values(values(e.currentTarget)) },
          "zone3",
        );
      }}
    >
      <h2>Startup Lab</h2>
      {fields.map((x, i) => (
        <label key={x}>
          {x}
          <input
            required
            maxLength={80}
            pattern={i === 5 ? "[0-9]{1,7}" : undefined}
            name={x}
            defaultValue={s.p?.startup?.[i]}
          />
        </label>
      ))}
      <button className="primary">Save venture</button>
    </form>
  );
}
