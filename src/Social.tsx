import { Progress } from "./Progress";
import { level } from "./campaign";
import { useState, useEffect } from "react";
import { Trophy, Users, Sparkles } from "lucide-react";
import { api, values, type Actions, cash } from "./api";
import { careers, modes, skills, type Player } from "../shared";
function Identity({ p }: { p?: Player | null }) {
  return (
    <>
      <label>
        Journey mode · School +2h, Advanced −2h
        <select name="mode" defaultValue={p?.mode || "College"}>
          {modes.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label>
        Career to explore
        <select name="career" defaultValue={p?.career}>
          {careers.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <div className="row">
        {["🦊", "🐼", "🐯", "🐸", "🐙", "🦉"].map((a) => (
          <label className="avatar" key={a}>
            <input
              type="radio"
              name="avatar"
              defaultChecked={(p?.avatar || "🦊") === a}
              value={a}
            />
            {a}
          </label>
        ))}
      </div>
    </>
  );
}
export function Auth({
  send,
  go,
  device,
  login: requested,
}: Actions & { device: boolean; login: boolean }) {
  const login = requested && !device;
  return (
    <form
      className="narrow panel"
      onSubmit={(e) => {
        e.preventDefault();
        send(
          device ? "solo" : login ? "login" : "register",
          values(e.currentTarget),
          login ? "home" : "welcome",
        );
      }}
    >
      <small>Reality Quest</small>
      <h2>{login ? "Welcome back" : "Create your player"}</h2>
      <label>
        Player name
        <input
          required
          name="handle"
          autoComplete="username"
          placeholder="Use a nickname"
          pattern="[a-zA-Z0-9_]{3,24}"
          title="3–24 letters, numbers or underscores"
        />
      </label>
      {device ? (
        <p>
          Solo play saves progress in this browser. Shared accounts, teams and
          events are unavailable.
        </p>
      ) : (
        <label>
          Password
          <input
            required
            type="password"
            name="password"
            autoComplete={login ? "current-password" : "new-password"}
            minLength={10}
            maxLength={128}
            placeholder="At least 10 characters"
          />
        </label>
      )}
      {!login && <Identity />}
      <button className="primary">
        {device ? "Start solo journey" : login ? "Log in" : "Create account"}
      </button>
      {!device && (
        <button
          type="button"
          className="link"
          onClick={() => go(login ? "register" : "login")}
        >
          {login ? "Create a player" : "Already playing? Log in"}
        </button>
      )}
    </form>
  );
}
export function Welcome({ s, play, go }: Actions) {
  return (
    <article className="panel narrow">
      <small>
        <Sparkles /> Your first mission
      </small>
      <h2>Welcome, {s.p?.handle}!</h2>
      <p>
        Your time, wallet and reputation change with each decision. Even a small
        favor can open a door later.
      </p>
      <button className="primary" onClick={() => play(1)}>
        Mission 01 · The festival favor
      </button>
      {s.p?.id === 0 && <button onClick={() => go("arcade")}>Play arcade</button>}
    </article>
  );
}
export function Profile({ s, send, go }: Actions) {
  const p = s.p!;
  return (
    <>
      <h2>
        {p.avatar} {p.handle} · Level{" "}
        {p.id === 0 ? level(p.xp) : 1 + Math.floor(p.xp / 500)}
      </h2>
      {p.id === 0 ? (
        <Progress s={s} />
      ) : (
        <>
          <progress value={p.xp % 500} max="500" /> {500 - (p.xp % 500)} XP to
          next level
        </>
      )}
      <div className="split">
        <div>
          <article className="panel">
            <h3>Your skills</h3>
            <p>
              Game indicators based on decisions, never a measure of your
              ability.
            </p>
            {skills.map((x) => (
              <div className="between" key={x}>
                {x}
                <b>{s.skills[x] || 0} pts</b>
              </div>
            ))}
          </article>
          <h3>Achievements</h3>
          <div className="row">
            {s.badges.map((x) => (
              <b className="badge" key={x}>
                <Trophy /> {x}
              </b>
            ))}
            {!s.badges.length && "Finish your first mission to earn a badge."}
          </div>
          {p.id === 0 && (
            <button onClick={() => go("arcade")}>
              Arcade · {Object.keys(s.arcade ?? {}).length} cleared ·{" "}
              {Object.values(s.arcade ?? {}).reduce((a,b) => a+b,0)} pts
            </button>
          )}
          <h3>Your journey</h3>
          <p>
            {s.run && !s.run.ended ? "Playing " + s.run.title : "Exploring"} ·{" "}
            {s.list.filter((x) => x.done).length} missions cleared
          </p>
          <p>
            Areas ·{" "}
            {[
              ...new Set(s.list.filter((x) => !x.locked).map((x) => x.zone)),
            ].join(", ")}
          </p>
          <p>Teams · {s.teams.join(", ") || "No crews yet"}</p>
          {s.history.map((r, i) => (
            <details key={i}>
              <summary>{r.title}</summary>
              {r.log.map((x) => (
                <p key={x.at}>
                  <b>{x.label}</b> · {x.result} {cash(x.money)} · +{x.xp} XP
                </p>
              ))}
              {r.reason} {r.note}
            </details>
          ))}
        </div>
        <div>
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              const d = values(e.currentTarget);
              send(
                "profile",
                { ...d, public: !!d.public, alerts: !!d.alerts },
                "home",
              );
            }}
          >
            <h3>Player settings</h3>
            <Identity p={p} />
            {p.id !== 0 && (
              <label>
                <input
                  type="checkbox"
                  name="public"
                  defaultChecked={!!p.public}
                />{" "}
                Show nickname on rankings
              </label>
            )}
            <label>
              <input
                type="checkbox"
                name="alerts"
                defaultChecked={!!p.alerts}
              />{" "}
              In-game notifications
            </label>
            <button>Save settings</button>
            <button
              type="button"
              onClick={() =>
                (p.id !== 0 ||
                  confirm(
                    "Erase your solo player and all progress on this device?",
                  )) &&
                send("logout", {}, "home")
              }
            >
              {p.id === 0 ? "Erase solo journey" : "Log out"}
            </button>
          </form>
          {p.id !== 0 && (
            <form
              className="panel"
              onSubmit={(e) => {
                e.preventDefault();
                send("report", values(e.currentTarget), "thanks");
              }}
            >
              <label>
                Report an issue
                <textarea
                  name="detail"
                  required
                  minLength={3}
                  maxLength={500}
                />
              </label>
              <button>Send report</button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
export function Teams({ s, send, play }: Actions) {
  const t = s.team;
  return (
    <>
      <h2>Multiplayer</h2>
      {t ? (
        <article className="panel">
          <small>
            <Users /> Active crew
          </small>
          <h3>{t.name}</h3>Invite code <b>{t.code}</b>
          <p>
            {t.people.join(" · ")} ({t.people.length}/4)
          </p>
          <div className="row">
            <b>Shared wallet · {cash(t.pool)}</b>
            <button onClick={() => send("pool", { amount: 100 })}>
              Give ₹100
            </button>
            <button onClick={() => send("pool", { amount: -100 })}>
              Take ₹100
            </button>
            <button onClick={() => send("leave")}>Leave crew</button>
          </div>
        </article>
      ) : (
        <div className="cards">
          {["create", "join"].map((a) => (
            <form
              key={a}
              className="panel"
              onSubmit={(e) => {
                e.preventDefault();
                send(a, values(e.currentTarget));
              }}
            >
              <label>
                {a === "create" ? "Crew name" : "Invitation code"}
                <input
                  name={a === "create" ? "name" : "code"}
                  required
                  maxLength={80}
                />
              </label>
              <button className="primary">
                {a === "create" ? "Create" : "Join"} crew
              </button>
            </form>
          ))}
        </div>
      )}
      <h3>Crew missions</h3>
      <p>
        2–4 players · Everyone needs to clear the opening mission. Share your
        clues and agree on a path.
      </p>
      <div className="cards">
        {s.list
          .filter((x) => x.team)
          .map((x) => (
            <button key={x.id} onClick={() => play(x.id)}>
              {x.title}
            </button>
          ))}
      </div>
    </>
  );
}
export function Events({ s, send, play, go }: Actions) {
  return (
    <>
      <h2>Campus events</h2>
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          send("enroll", values(e.currentTarget));
        }}
      >
        <label>
          Event invitation
          <input required name="code" />
        </label>
        <button>Join event</button>
      </form>
      {s.p?.role !== "Student" && (
        <button onClick={() => go("panel")}>Organize an event</button>
      )}
      {!s.events.length && (
        <p>No events joined yet. Ask your organizer for a code.</p>
      )}
      {s.events.map((e) => (
        <article className="panel" key={e.id}>
          <small>
            {e.difficulty} · {e.mode}
          </small>
          <h3>{e.name}</h3>
          {e.description}
          <p>
            {new Date(e.start).toLocaleString()} –{" "}
            {new Date(e.end).toLocaleString()}
          </p>
          {e.missions.map((id) => (
            <button key={id} onClick={() => play(id, e.id)}>
              {s.list.find((x) => x.id === id)?.title || "Mission unavailable"}
            </button>
          ))}
          <button onClick={() => go("rank" + e.id)}>Event standings</button>
        </article>
      ))}
    </>
  );
}
export function Rank({ page, fail }: Actions & { page: string }) {
  const [kind, set] = useState("XP"),
    [rows, show] = useState<
      { handle: string; avatar: string; score: number }[]
    >([]);
  const eid = +page.slice(4);
  useEffect(() => {
    let live = true;
    api<typeof rows>("board", { kind, eid: eid || null })
      .then((x) => {
        if (live) show(x);
      })
      .catch(fail);
    return () => {
      live = false;
    };
  }, [kind, eid]);
  return (
    <article className="panel narrow">
      <h2>{eid ? "Event best XP" : "Leaderboards"}</h2>
      <p>
        Optional in player settings. These scores reflect play, not ability.
      </p>
      {!eid && (
        <select aria-label="Ranking" onChange={(e) => set(e.target.value)}>
          {[
            "XP",
            "Missions",
            "Teamwork",
            "Problem solving",
            "Innovation",
            "Truth Hunter",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      )}
      {rows.map((x) => (
        <div className="between" key={x.handle}>
          {x.avatar} {x.handle}
          <b>{x.score}</b>
        </div>
      ))}
      {!rows.length && "No shared scores yet."}
    </article>
  );
}
