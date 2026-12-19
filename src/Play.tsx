import { useState, useEffect, lazy, Suspense } from "react";
import {
  ArrowRight,
  Lock,
  Users,
  Sparkles,
  Clock,
  CheckCircle,
} from "lucide-react";
import { zones, reasons, modes, fields, careers, type Choice } from "../shared";
import { api, cash, values, type Actions } from "./api";
const Map = lazy(() => import("./Map"));
export function World({ s, go }: Actions) {
  return (
    <>
      <div className="between">
        <h2>World map</h2>
        <button onClick={() => go("missions")}>Mission list</button>
      </div>
      <p>Choose a district to explore. Drag the 3D map to rotate.</p>
      <Suspense fallback={<div className="loading" />}>
        <Map select={(i) => go("zone" + i)} />
      </Suspense>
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
  const missions = s.list
    .filter(
      (q) =>
        (!zone || q.zone === zone) &&
        (filter === "All" ||
          (filter === "Crew" ? q.team : q.difficulty === filter)),
    )
    .sort(
      (a, b) =>
        Number(b.difficulty === s.p?.mode) - Number(a.difficulty === s.p?.mode),
    );
  return (
    <>
      <small>
        {s.p ? s.p.mode + " recommendations first" : "Explore the world"}
      </small>
      <h2>{zone || "Missions"}</h2>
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
        {["All", ...modes, "Crew"].map((x) => (
          <button aria-pressed={x === filter} key={x} onClick={() => set(x)}>
            {x}
          </button>
        ))}
      </div>
      {!missions.length && (
        <p>No missions in this selection. Try another level.</p>
      )}
      <div className="cards">
        {missions.map((q) => (
          <article className="panel" key={q.id}>
            <div className="between">
              <small>
                {q.difficulty} · {q.zone}
              </small>
              {q.team && <Users />}
              {q.done && <CheckCircle />}
            </div>
            <h3>{q.title}</h3>
            <p>{q.story}</p>
            <b>
              +{q.xp} XP · {q.hours}h · {q.category}
            </b>
            <button
              onClick={() =>
                !s.p
                  ? go("preview" + q.id)
                  : q.locked
                    ? play(q.requires)
                    : play(q.id)
              }
            >
              {!s.p ? (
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
        ))}
      </div>
    </>
  );
}
export function Preview({ s, go, page, fail }: Actions & { page: string }) {
  const m = s.list.find((m) => m.id === +page.slice(7));
  const [choices, set] = useState<Choice[]>([]),
    [pick, choose] = useState<Choice>();
  useEffect(() => {
    if (m) api<Choice[]>("preview", { id: m.id }).then(set).catch(fail);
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
      <aside>
        <b>✦ NOVA · Built-in guide</b>
        <p>What could go wrong later if you spend your time now?</p>
      </aside>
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
function Nova({ fail }: Actions) {
  const [reply, set] = useState({
    text: "I’ll help you think through the trade-offs. What would you like to explore?",
    source: "Built-in guide",
  });
  const [busy, wait] = useState(false);
  return (
    <aside>
      <small>
        <Sparkles /> NOVA · {reply.source}
      </small>
      <p aria-live="polite">
        {busy ? "Considering the situation…" : reply.text}
      </p>
      <div className="row">
        {["Hint", "Explain", "Analyze", "Reflect"].map((mode) => (
          <button
            disabled={busy}
            key={mode}
            onClick={async () => {
              wait(true);
              try {
                set(await api<typeof reply>("nova", { mode }));
              } catch (e) {
                fail(e);
              } finally {
                wait(false);
              }
            }}
          >
            {mode}
          </button>
        ))}
      </div>
    </aside>
  );
}
export function Play(props: Actions) {
  const { s, send, go } = props,
    r = s.run;
  if (!r)
    return <button onClick={() => go("missions")}>Choose a mission</button>;
  const choice = (index: number) =>
    send("choose", { index, id: r.id, step: r.step });
  return (
    <div className="split">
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
            <Clock /> {r.hours}h left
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
                <button onClick={() => choice(-1)}>Share clue</button>
                <p>
                  Crew intel · {r.shared.join(" • ") || "No clues shared yet"}
                </p>
                {r.count}/{r.size} votes. Everyone must vote. Change your vote
                to break ties.
              </aside>
            )}
            {r.options.map((x, i) => (
              <button
                className="choice"
                key={x}
                aria-pressed={r.voted === i}
                onClick={() => choice(i)}
              >
                <b>{String.fromCharCode(65 + i)}</b>
                {x}
                <ArrowRight />
              </button>
            ))}
            <small>
              Finish on time for +20 XP. Replays earn only the improvement over
              your best score.
            </small>
            <button
              className="link"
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
      <Nova key={r.step} {...props} />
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
