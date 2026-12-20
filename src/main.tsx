import { guest } from "./catalog";
import Practice from "./Practice";
import { useEffect, useState, lazy, Suspense, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Bell,
  Menu,
  Sun,
  Moon,
  ArrowRight,
  X,
  Zap,
  Star,
  Wallet,
} from "lucide-react";
import "@fontsource-variable/manrope/index.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "./style.css";
import { Landing } from "./Landing";
import { World, Play, Catalog, Preview, Startup } from "./Play";
import { Auth, Welcome, Profile, Teams, Events, Rank } from "./Social";
import { api, cash, type Actions } from "./api";
import type { State } from "../shared";
const Staff = lazy(() => import("./Staff"));
function App() {
  const [s, set] = useState<State>(guest),
    [page, change] = useState("home"),
    [err, error] = useState(""),
    [menu, toggle] = useState(false),
    [light, theme] = useState(() => {
      try {
        return localStorage.theme === "light";
      } catch {
        return false;
      }
    }),
    [offline, status] = useState(!navigator.onLine);
  const pending = useRef(false),
    version = useRef(0);
  function go(next: string) {
    toggle(false);
    error("");
    change(next);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => document.querySelector("main")?.focus());
  }
  function fail(e: unknown) {
    error(
      e instanceof Error &&
        !(e instanceof TypeError || e instanceof SyntaxError)
        ? e.message
        : "Connection interrupted. Check your network and retry.",
    );
  }
  async function send(a: string, data?: unknown, next?: string) {
    if (pending.current) return false;
    pending.current = true;
    version.current++;
    error("");
    try {
      const result = await api(a, data);
      set(result);
      if (next) go(next);
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      pending.current = false;
    }
  }
  useEffect(() => {
    const v = version.current;
    let active = true;
    api("state")
      .then((result) => {
        if (active && v === version.current) set(result);
      })
      .catch(() => {
        if (active && v === version.current)
          error(
            "Account service unavailable. You can still explore and preview missions.",
          );
      });
    const expired = () => {
      version.current++;
      set((prev) =>
        prev ? { ...prev, p: null, team: undefined, run: undefined } : prev,
      );
      go("login");
    };
    window.addEventListener("rq:signout", expired);
    const update = () => status(!navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      active = false;
      window.removeEventListener("rq:signout", expired);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    const key = new URLSearchParams(location.search).get("campus");
    if (s?.p && key) {
      history.replaceState(null, "", "/");
      send("scan", { code: key }, "notices");
    }
  }, [s?.p?.id]);
  useEffect(() => {
    if (!s?.team) return;
    const timer = setInterval(async () => {
      if (document.hidden || pending.current) return;
      const v = version.current;
      try {
        const r = await api("state");
        if (v === version.current) {
          set(r);
          if (!r.p) go("login");
        }
      } catch (e) {
        fail(e);
      }
    }, 3500);
    return () => clearInterval(timer);
  }, [s?.team?.code]);
  function play(id: number, eid?: number) {
    if (!s?.p) return go("register");
    if (s.run && !s.run.ended) return go("play");
    const m = s.list.find((x) => x.id === id);
    if (m?.team && !s.team) return go("teams");
    if (m?.zone === "Startup Lab" && !s.p.startup) return go("startup");
    send("start", { id, eid }, "play");
  }
  const p = s?.p;
  const nav = [
    ["world", "World"],
    ["missions", "Missions"],
    ["teams", "Multiplayer"],
    ["events", "Events"],
    ...(p
      ? [
          ["rank", "Rankings"],
          ...(p.role !== "Student" ? [["panel", "Staff"]] : []),
        ]
      : []),
  ];
  function body(a: Actions) {
    if (page === "world") return <World {...a} />;
    if (page === "missions" || page.startsWith("zone"))
      return <Catalog key={page} page={page} {...a} />;
    if (!p) {
      if (page === "home" || page === "welcome") return <Landing {...a} />;
      if (page.startsWith("preview")) return <Preview page={page} {...a} />;
      return <Auth key={page} login={page === "login"} {...a} />;
    }
    if (page === "register" || page === "login") return <World {...a} />;
    switch (page) {
      case "practice":
        return <Practice {...a} />;
      case "welcome":
        return <Welcome {...a} />;
      case "profile":
        return <Profile {...a} />;
      case "startup":
        return <Startup {...a} />;
      case "teams":
        return <Teams {...a} />;
      case "events":
        return <Events {...a} />;
      case "panel":
        return <Staff {...a} />;
      case "thanks":
        return <h2>Report received</h2>;
      case "notices":
        return (
          <article className="panel narrow">
            <h2>Notifications</h2>
            {a.s.messages.map((m, i) => (
              <p key={i}>{m}</p>
            ))}
            {a.s.messages.length ? (
              <button onClick={() => send("clear")}>Clear notifications</button>
            ) : (
              "You’re all caught up."
            )}
          </article>
        );
      case "play":
        return <Play {...a} />;
      default:
        if (page.startsWith("rank")) return <Rank page={page} {...a} />;
        return a.s.run ? (
          <Play {...a} />
        ) : !p.xp ? (
          <Welcome {...a} />
        ) : (
          <World {...a} />
        );
    }
  }
  return (
    <div className={light ? "app light" : "app"}>
      <header>
        <div className="bar">
          <button className="logo" onClick={() => go("home")}>
            <img src="/mark.svg" alt="" />
            REALITY <em>QUEST</em>
          </button>
          <nav className={menu ? "open" : ""}>
            {nav.map(([k, v]) => (
              <button
                key={k}
                aria-current={page === k ? "page" : undefined}
                onClick={() => go(k)}
              >
                {v}
              </button>
            ))}
          </nav>
          <div className="actions">
            <button
              className="icon"
              aria-label="Switch theme"
              onClick={() => {
                try {
                  localStorage.theme = light ? "dark" : "light";
                } catch {
                  /* Storage can be disabled by the browser. */
                }
                theme(!light);
              }}
            >
              {light ? <Moon /> : <Sun />}
            </button>
            {p ? (
              <>
                <button
                  className="icon"
                  aria-label="Notifications"
                  onClick={() => go("notices")}
                >
                  <Bell />
                  {!!s?.messages.length && <b>•</b>}
                </button>
                <button aria-label="Profile" onClick={() => go("profile")}>
                  {p.avatar}
                </button>
              </>
            ) : (
              <>
                <button className="link" onClick={() => go("login")}>
                  Log in
                </button>
                <button
                  className="primary topstart"
                  onClick={() => go("register")}
                >
                  Get started <ArrowRight />
                </button>
              </>
            )}
            <button
              className="icon burger"
              aria-label="Toggle menu"
              aria-expanded={menu}
              onClick={() => toggle(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {(offline || err) && (
        <div role="alert">
          {offline ? "Offline · reconnect to save decisions" : err}
          <button onClick={() => (s === guest ? send("state") : error(""))}>
            {s === guest ? "Reconnect" : "Dismiss"}
          </button>
        </div>
      )}
      <main tabIndex={-1} key={page}>
        {p && (
          <div className="stats">
            <button onClick={() => go("profile")}>
              {p.handle} · Lv {1 + Math.floor(p.xp / 500)}
            </button>
            <b>
              <Star /> {p.xp} XP
            </b>
            <b>
              <Wallet /> {cash(p.money)}
            </b>
            <b>
              <Zap /> {p.energy}
            </b>
            <b>Rep {p.reputation}</b>
            {s?.run && page !== "play" && page !== "home" && (
              <button onClick={() => go("play")}>
                {s.run.ended ? "Results" : "Resume mission"}
              </button>
            )}
          </div>
        )}
        <Suspense fallback={<div className="loading" />}>
          {s ? (
            body({ s, go, send, play, fail })
          ) : (
            <div className="loading" aria-label="Loading world" />
          )}
        </Suspense>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
