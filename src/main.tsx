import { Recovery } from "./Recovery";
import { level } from "./campaign";
import { resume, solo, slot } from "./solo";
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
declare const __DEVICE_ONLY__: boolean;
const Arcade = lazy(() => import("./arcade/Arcade"));
const Staff = lazy(() => import("./Staff"));
function App() {
  const [s, set] = useState<State>(() => resume() ?? guest),
    [device, setDevice] = useState(__DEVICE_ONLY__),
    [page, change] = useState(location.hash === "#arcade" ? "arcade" : "home"),
    [err, error] = useState(""),
    [saving, setSaving] = useState(false),
    [menu, toggle] = useState(false),
    [light, theme] = useState(() => {
      try {
        return localStorage.theme === "light";
      } catch {
        return false;
      }
    }),
    [dismissedOffline, dismissOffline] = useState(false),
    [offline, status] = useState(!navigator.onLine);
  const pending = useRef(false),
    version = useRef(0);
  function go(next: string) {
    toggle(false);
    error("");
    if(next === "arcade" || location.hash === "#arcade")
      history.replaceState(null,"",location.pathname+location.search+(next==="arcade"?"#arcade":""));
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
    setSaving(true);
    version.current++;
    error("");
    try {
      const result =
        a === "solo" || s.p?.id === 0 ? solo(s, a, data) : await api(a, data);
      if (a === "solo" || s.p?.id === 0) setDevice(true);
      set(result);
      if (next) go(next);
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }
  useEffect(() => {
    const v = version.current;
    let active = true;
    api<State | { deviceOnly: true }>("state")
      .then((result) => {
        if (!active || v !== version.current) return;
        if ("deviceOnly" in result) setDevice(true);
        else if (s.p?.id !== 0) set(result);
      })
      .catch(() => {
        if (active && v === version.current && !s.p) {
          setDevice(true);
          error("Server offline. Solo missions are available on this device.");
        }
      });
    function syncTab(event: StorageEvent) {
      if (event.key !== slot && event.key !== null) return;
      const restored = resume();
      set((prev) => (prev.p?.id ? prev : (restored ?? guest)));
      if (!restored) go("home");
    }
    window.addEventListener("storage", syncTab);
    const expired = () => {
      version.current++;
      set((prev) =>
        prev ? { ...prev, p: null, team: undefined, run: undefined } : prev,
      );
      go("login");
    };
    window.addEventListener("rq:signout", expired);
    const update = () => {
      dismissOffline(false);
      status(!navigator.onLine);
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      active = false;
      window.removeEventListener("storage", syncTab);
      window.removeEventListener("rq:signout", expired);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    const key = new URLSearchParams(location.search).get("campus");
    if (s?.p?.id && key) {
      history.replaceState(null, "", "/");
      send("scan", { code: key }, "notices");
    }
  }, [s?.p?.id]);
  useEffect(() => {
    if (!s?.team) return;
    let active = true;
    let refreshing = false;
    async function refreshTeam() {
      if (document.hidden || !navigator.onLine || pending.current || refreshing)
        return;
      refreshing = true;
      const v = version.current;
      try {
        const r = await api("state");
        if (active && v === version.current) {
          set(r);
          if (!r.p) go("login");
        }
      } catch (e) {
        if (active && v === version.current) fail(e);
      } finally {
        refreshing = false;
      }
    }
    const timer = setInterval(refreshTeam, 3500);
    document.addEventListener("visibilitychange", refreshTeam);
    window.addEventListener("online", refreshTeam);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshTeam);
      window.removeEventListener("online", refreshTeam);
    };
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
  const local = device || p?.id === 0;
  const nav = [
    ["world", "World"],
    ["missions", "Missions"],
    ...(local ? [["arcade", "Arcade"]] : []),
    ...(local
      ? []
      : [
          ["teams", "Multiplayer"],
          ["events", "Events"],
        ]),
    ...(p && !local
      ? [
          ["rank", "Rankings"],
          ...(p.role !== "Student" ? [["panel", "Staff"]] : []),
        ]
      : []),
  ];
  function body(a: Actions) {
    if (
      local &&
      !p &&
      (page === "world" || page === "missions" || page.startsWith("zone"))
    )
      a = { ...a, s: { ...a.s, list: a.s.list.filter((m) => !m.team) } };
    if(page.startsWith("field") && p?.id===0)return <Arcade key={page} initial={Number(page.slice(5))} {...a}/>
    if (page === "arcade" && local) return <Arcade key="arcade" {...a} />;
    if (page === "arcade" && !local) return <World {...a} />;
    if (page === "world") return <World {...a} />;
    if (page === "missions" || page.startsWith("zone"))
      return <Catalog key={page} page={page} {...a} />;
    if (!p) {
      if (page === "home" || page === "welcome")
        return <Landing device={local} {...a} />;
      if (page.startsWith("preview")) return <Preview page={page} {...a} />;
      return <Auth device={local} key={page} login={page === "login"} {...a} />;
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
                {!local && (
                  <button className="link" onClick={() => go("login")}>
                    Log in
                  </button>
                )}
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
      {((offline && !dismissedOffline) || err) && (
        <div role="alert">
          {err ||
            (offline
              ? local
                ? "Offline · solo progress stays on this device"
                : "Offline · reconnect to save decisions"
              : "")}
          <button onClick={() => (err ? error("") : dismissOffline(true))}>
            Dismiss
          </button>
        </div>
      )}
      <main tabIndex={-1} key={page}>
        {p && (
          <div className="stats">
            <button onClick={() => go("profile")}>
              {p.id === 0 ? "Solo · " : ""}
              {p.handle} · Lv{" "}
              {p.id === 0 ? level(p.xp) : 1 + Math.floor(p.xp / 500)}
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
            body({ s, go, send, play, fail, saving })
          ) : (
            <div className="loading" aria-label="Loading world" />
          )}
        </Suspense>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <Recovery>
    <App />
  </Recovery>,
);
