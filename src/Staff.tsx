import { useState, useEffect } from "react";
import { api, values, type Actions } from "./api";
import {
  zones,
  skills,
  modes,
  roles,
  type Mission,
  type EventSpec,
} from "../shared";
type Panel = {
  events: (EventSpec & {
    code: string;
    people: {
      handle: string;
      team: string;
      done: number;
      xp: number;
      badges: string[];
      last: number;
    }[];
  })[];
  drafting?: boolean;
  stats?: { runs: number; finished: number };
  users: { id: number; handle: string; role: string; disabled: number }[];
  reports: { id: number; detail: string; uid: number }[];
  missions: { id: number; data: Mission; published: number }[];
  qr: { mid: number; code: string }[];
};
export default function Staff({ s, fail, send }: Actions) {
  const [generating, setGenerating] = useState(false);
  const [data, set] = useState<Panel>(),
    [draft, edit] = useState(""),
    [id, pick] = useState(0),
    [image, show] = useState(""),
    [msg, say] = useState("");
  const refresh = () => api<Panel>("panel").then(set).catch(fail);
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 10000);
    return () => clearInterval(timer);
  }, []);
  async function run(a: string, b: unknown) {
    try {
      await api(a, b);
      await refresh();
      await send("state");
      say("Saved • " + a);
      if (a === "save") edit("");
    } catch (e) {
      fail(e);
    }
  }
  if (!data) return <div className="loading" />;
  return (
    <>
      <h2>Event control</h2>
      <p role="status">{msg}</p>
      <details>
        <summary>Create an event</summary>
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            const d = values(e.currentTarget);
            run("createEvent", {
              data: {
                ...d,
                capacity: +d.capacity,
                size: +d.size,
                start: new Date(String(d.start)).toISOString(),
                end: new Date(String(d.end)).toISOString(),
                missions: new FormData(e.currentTarget)
                  .getAll("missions")
                  .map(Number),
              },
            });
          }}
        >
          {["name", "description", "start", "end", "capacity", "size"].map(
            (x, i) => (
              <label key={x}>
                {x === "size" ? "Team size (1–4)" : x}
                <input
                  type={i < 2 ? "text" : i < 4 ? "datetime-local" : "number"}
                  required
                  name={x}
                />
              </label>
            ),
          )}
          <label>
            Format
            <select name="mode">
              <option>Solo</option>
              <option>Team</option>
              <option>Mixed</option>
            </select>
          </label>
          <label>
            Difficulty
            <select name="difficulty">
              {modes.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {s.list.map((m) => (
            <label key={m.id}>
              <input type="checkbox" name="missions" value={m.id} />
              {m.title} · {m.difficulty} · {m.team ? "Team" : "Solo"}
            </label>
          ))}
          <button>Create event</button>
        </form>
      </details>
      {data.events.map((e) => (
        <article key={e.code} className="panel">
          <h3>{e.name}</h3>Invitation · {e.code}
          <p>
            {e.people.length}/{e.capacity} joined ·{" "}
            {Math.round(
              (100 *
                e.people.filter((p) => p.done === e.missions.length).length) /
                (e.people.length || 1),
            )}
            % finished · updates every 10s
          </p>
          {e.people.map((p) => (
            <p key={p.handle}>
              {p.handle} · {p.team || "Solo"} · {p.done}/{e.missions.length} ·{" "}
              {p.xp} XP ·{" "}
              {p.last ? new Date(p.last).toLocaleString() : "No activity"} ·
              Career badges {p.badges.join(", ")}
            </p>
          ))}
        </article>
      ))}
      {data.stats && (
        <>
          <h2>Administration</h2>
          <p>
            {data.stats.finished} completed / {data.stats.runs} attempts
          </p>
          <details>
            <summary>Players and roles</summary>
            {data.users.map((x) => (
              <div className="row" key={x.id}>
                #{x.id} {x.handle}
                <select
                  aria-label={x.handle + " role"}
                  value={x.role}
                  onChange={(e) =>
                    run("role", { id: x.id, role: e.target.value })
                  }
                >
                  {roles.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
                <button onClick={() => run("disable", { id: x.id })}>
                  {x.disabled ? "Enable" : "Disable"}
                </button>
              </div>
            ))}
          </details>
          <details>
            <summary>Reports ({data.reports.length})</summary>
            {data.reports.map((x) => (
              <p key={x.id}>
                #{x.uid} {x.detail}{" "}
                <button onClick={() => run("resolve", { id: x.id })}>
                  Resolve
                </button>
              </p>
            ))}
          </details>
          <details>
            <summary>Categories</summary>
            {s.categories.map((name) => (
              <button
                key={name}
                onClick={() => run("removeCategory", { name })}
              >
                {name} ×
              </button>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run("category", values(e.currentTarget));
              }}
            >
              <input required name="name" aria-label="New category" />
              <button>Add category</button>
            </form>
          </details>
          <details>
            <summary>Campus QR codes</summary>
            {data.qr.map((x) => (
              <button
                key={x.code}
                onClick={() =>
                  api<{ src: string }>("image", { code: x.code })
                    .then((x) => show(x.src))
                    .catch(fail)
                }
              >
                Mission {x.mid}
              </button>
            ))}
            {image && (
              <a href={image} download="campus.png">
                <img alt="Download campus QR" src={image} />
              </a>
            )}
          </details>
          <h3>Mission studio</h3>
          {data.drafting ? (
            <details>
              <summary>Draft a mission with NVIDIA</summary>
              <form
                className="panel"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (generating) return;
                  const input = values(e.currentTarget);
                  setGenerating(true);
                  try {
                    const result = await api<Mission>("draft", input);
                    if (
                      draft &&
                      !confirm("Replace the current unsaved editor text?")
                    )
                      return;
                    pick(0);
                    edit(JSON.stringify(result, null, 2));
                    say(
                      "Draft ready for review. Check the choices and costs before saving.",
                    );
                    requestAnimationFrame(() =>
                      document
                        .querySelector<HTMLTextAreaElement>("textarea[rows]")
                        ?.focus(),
                    );
                  } catch (e) {
                    fail(e);
                  } finally {
                    setGenerating(false);
                  }
                }}
              >
                <p>
                  Only these three selections go to NVIDIA. Review the draft
                  before saving it as an unpublished mission.
                </p>
                <label>
                  District
                  <select name="zone">
                    {zones.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Level
                  <select name="difficulty">
                    {modes.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Skill
                  <select name="category">
                    {skills
                      .filter((x) => s.categories.includes(x))
                      .map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                  </select>
                </label>
                <button
                  disabled={
                    generating || !skills.some((x) => s.categories.includes(x))
                  }
                >
                  {generating ? "Drafting…" : "Generate draft"}
                </button>
              </form>
            </details>
          ) : (
            <p>
              Manual editor active. Optional NVIDIA drafting requires
              NVIDIA_API_KEY on the server.
            </p>
          )}
          <button
            onClick={() => {
              pick(0);
              edit(
                JSON.stringify(
                  { ...data.missions[0].data, title: "", ally: false },
                  null,
                  2,
                ),
              );
            }}
          >
            New mission
          </button>
          {draft && (
            <form
              className="panel"
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  run("save", { id, data: JSON.parse(draft) });
                } catch {
                  fail(Error("Check JSON syntax."));
                }
              }}
            >
              <label>
                Mission JSON · {id || "New draft"}
                <textarea
                  rows={20}
                  value={draft}
                  onChange={(e) => edit(e.target.value)}
                />
              </label>
              <button>Save mission</button>
            </form>
          )}
          {data.missions.map((x) => (
            <div key={x.id} className="row">
              #{x.id} {x.data.title}
              <button
                onClick={() => {
                  pick(x.id);
                  edit(JSON.stringify(x.data, null, 2));
                  setTimeout(
                    () =>
                      document
                        .querySelector("textarea[rows]")
                        ?.scrollIntoView(),
                    50,
                  );
                }}
              >
                Edit
              </button>
              <button onClick={() => run("qr", { id: x.id })}>Create QR</button>
              {x.id !== 1 && (
                <>
                  <button onClick={() => run("publish", { id: x.id })}>
                    {x.published ? "Unpublish" : "Publish"}
                  </button>
                  <button
                    onClick={() =>
                      confirm("Remove this mission?") &&
                      run("delete", { id: x.id })
                    }
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
          ))}
        </>
      )}
    </>
  );
}
