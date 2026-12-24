import {
  ArrowRight,
  Compass,
  Gamepad2,
  GraduationCap,
  Rocket,
  Landmark,
  Users,
  CalendarDays,
  Search,
  ChevronRight,
} from "lucide-react";

import type { Actions } from "./api";
export function Landing({ s, go, device }: Actions & { device: boolean }) {
  return (
    <>
      <section className="hero">
        <div className="art">
          <img
            src="/world.webp"
            alt="Floating campus with a clocktower, waterfalls and a rocket launch"
          />
          <svg viewBox="0 0 900 600" aria-hidden="true">
            <path
              d="M172 231Q295 75 432 180T701 218"
              stroke="white"
              strokeWidth="2"
              strokeDasharray="7 8"
              fill="none"
              opacity=".8"
            />
          </svg>
          <button className="pin mainpin" onClick={() => go("world")}>
            <GraduationCap />
            Campus
          </button>
          <button
            aria-label="Finance Street"
            className="pin money"
            onClick={() => go("zone2")}
          >
            <Landmark />
          </button>
          <button
            aria-label="Startup Lab"
            className="pin rocket"
            onClick={() => go("zone3")}
          >
            <Rocket />
          </button>
        </div>
        <div className="copy">
          <div className="tag">
            <i /> A REAL-WORLD ADVENTURE
          </div>
          <h1>
            DON’T JUST LEARN
            <br />
            THE REAL WORLD.
            <br />
            <em>PLAY IT.</em>
          </h1>
          <p>
            Make decisions. Face consequences.
            <br />
            Build your skills.
          </p>
          <div className="row">
            <button className="primary" onClick={() => go("register")}>
              Start your journey <ArrowRight />
            </button>
            <button onClick={() => go("world")}>
              <Compass /> Explore the world
            </button>
            {device && (
              <button onClick={() => go("arcade")}>
                <Gamepad2 /> Play arcade
              </button>
            )}
          </div>
        </div>
      </section>
      <section>
        <div className="between">
          <h2>Featured missions</h2>
          <button className="link" onClick={() => go("missions")}>
            All missions <ArrowRight />
          </button>
        </div>
        <div className="cards">
          {s.list.slice(0, 3).map((q, i) => (
            <button
              className={"feature f" + i}
              key={q.id}
              onClick={() => {
                go("preview" + q.id);
              }}
            >
              <small>{q.zone}</small>
              <strong>{q.title}</strong>
              <span>⚡ {q.xp} XP</span>
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2>More ways to play</h2>
        <div className="cards">
          {[
            [
              device ? Landmark : Users,
              device ? "Finance Street" : "Multiplayer",
              device
                ? "Balance travel, food and a surprise repair with ₹10,000."
                : "Piece together private clues and vote with your crew.",
            ],
            [
              Search,
              "Truth Hunter",
              "Inspect suspicious messages and compare the evidence before you act.",
            ],
            [
              device ? Rocket : CalendarDays,
              device ? "Startup Lab" : "Campus events",
              device
                ? "Pitch an idea and respond to your first customers."
                : "Join a timed challenge or find missions with QR codes.",
            ],
          ].map(([Icon, title, desc]: any, i) => (
            <button
              key={title}
              className="card"
              onClick={() =>
                go(
                  i === 1
                    ? "preview3"
                    : device
                      ? i === 0
                        ? "preview2"
                        : "preview7"
                      : "register",
                )
              }
            >
              <Icon />
              <strong>{title}</strong>
              {desc}
              <ChevronRight />
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
