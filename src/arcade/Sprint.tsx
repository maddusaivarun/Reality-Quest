import { useState, useEffect, useRef, useMemo } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { race, type Round } from "./rules";

type Track = ReturnType<typeof race>;
const points = (cells: number, track: Track) =>
  Math.round((cells * 1000) / track.rows.length);
function draw(
  ctx: CanvasRenderingContext2D,
  t: number,
  track: Track,
  x: number,
  impact: string,
  reduced: boolean,
) {
  const { rows } = track;
  const poly = (fill: string, ...points: number[]) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2)
      ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fill();
  };
  const sky = ctx.createLinearGradient(0, 0, 0, 155);
  sky.addColorStop(0, "#090d2d");
  sky.addColorStop(0.55, "#5633a0");
  sky.addColorStop(1, "#fc779e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 480, 480);
  for (let i = 1; i < 54; i++) {
    ctx.fillStyle = "#ffffffab";
    ctx.fillRect((i * 173) % 480, (i * i * 47) % 106, 2, 2);
  }
  ctx.fillStyle = "#ffdf89";
  ctx.beginPath();
  ctx.arc(240, 119, 65, 0, 7);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = "#f57791";
    ctx.fillRect(175, 103 + i * 10, 130, 2 + i);
  }
  for (let i = 0; i < 28; i++) {
    const h = 12 + (((i * 71) % 81) * Math.abs(i - 14)) / 14;
    ctx.fillStyle = "#1b194a";
    ctx.fillRect(i * 18, 155 - h, 19, h + 1);
    ctx.fillStyle = "#71f6ff";
    ctx.fillRect(i * 18 + 3, 158 - h, 4, 4);
  }
  ctx.fillStyle = "#070e21";
  ctx.fillRect(0, 155, 480, 330);
  poly("#172448", 193, 155, 287, 155, 555, 480, -75, 480);
  for (const i of [-3, -1, 1, 3]) {
    const a = 240 + i * 16,
      b = 240 + i * 105;
    poly(
      Math.abs(i) === 3 ? "#51faff" : "#405994",
      a,
      155,
      a + 1,
      155,
      b + 3,
      480,
      b - 3,
      480,
    );
  }
  if (!reduced)
    for (let i = 0; i < 12; i++) {
      const z = (((i + t * 4) % 12) / 12) ** 2,
        y = 155 + 325 * z;
      ctx.fillStyle = "#77cef72f";
      ctx.fillRect(0, y, 480, 1 + z * 3);
    }
  for (let i = rows.length - 1; i >= 0; i--) {
    const d = i + 2 - t;
    if (d > 2.25 || d <= 0) continue;
    const z = (1 - d / 2.25) ** 1.6,
      u = 0.24 + 0.76 * z;
    for (const lane of [...rows[i].blocks, rows[i].lane]) {
      ctx.save();
      ctx.translate(240 + (lane - 1) * 155 * u, 171 + 210 * z);
      ctx.scale(u, u);
      if (lane === rows[i].lane) {
        poly("#196f85", 0, -38, 35, 0, 0, 38, -35, 0);
        poly("#aefa47", 0, -33, 30, 0, 0, 33, -30, 0);
        poly("#11383a", 6, -24, -14, 4, -2, 4, -7, 24, 15, -5, 4, -5);
      } else {
        poly("#891347", -56, 19, 56, 19, 49, 30, -49, 30);
        ctx.fillStyle = "#ff4666";
        ctx.fillRect(-56, -21, 112, 40);
        for (let j = -47; j < 39; j += 29)
          poly("#ffe0d0", j, -16, j + 13, -16, j + 24, 13, j + 11, 13);
      }
      ctx.restore();
    }
  }
  ctx.save();
  ctx.translate(240 + 155 * (x - 1), 391);
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    poly(
      "#4ef5ff",
      15,
      27,
      35,
      27,
      24,
      reduced ? 63 : 65 + Math.sin(t * 42) * 14,
    );
    poly("#f4ffff", 0, -45, 61, 26, 16, 18, 0, 35);
    poly("#2995fc", 0, -44, 23, 18, 0, 28);
    poly("#101840", 0, -28, 11, 4, 0, 13);
    ctx.restore();
  }
  ctx.restore();
  if (impact && !reduced) {
    ctx.fillStyle = impact === "hit" ? "#fe455633" : "#bbff471c";
    ctx.fillRect(0, 0, 480, 480);
  }
}

export default function Sprint({ stage, finish }: Round) {
  const track = useMemo(() => race(stage), [stage]);
  const canvas = useRef<HTMLCanvasElement>(null),
    state = useRef({
      t: 0,
      lane: 1,
      x: 1,
      hits: 0,
      cells: 0,
      index: 0,
      impact: "",
    });
  const [phase, setPhase] = useState<"ready" | "playing" | "paused">("ready");
  const [hud, update] = useState({ ...state.current });
  const swipe = useRef<number>(0);
  function steer(to: number) {
    const s = state.current;
    if (phase === "playing") {
      s.lane = Math.max(0, Math.min(2, to));
      update({ ...s });
    }
  }
  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!,
      s = state.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const paint = () => draw(ctx, s.t, track, s.x, s.impact, reduced);
    paint();
    if (phase !== "playing") return;
    let frame = 0,
      last = performance.now();
    function loop(now: number) {
      const dt = Math.min(80, Math.max(0, now - last));
      last = now;
      s.t += dt / track.interval;
      s.x = reduced ? s.lane : s.x + (s.lane - s.x) * (1 - Math.exp(-dt / 42));
      if (s.t >= s.index + 2) {
        const row = track.rows[s.index++];
        if (row.lane === s.lane) {
          s.cells++;
          s.impact = "cell";
        } else if (row.blocks.includes(s.lane)) {
          s.hits++;
          s.impact = "hit";
        }
        update({ ...s });
        if (s.hits === 3 || s.index === track.rows.length) {
          const won = s.hits < 3 && s.cells >= track.target;
          finish(
            won ? points(s.cells, track) : 0,
            s.cells +
              " of " +
              track.rows.length +
              " cells collected. " +
              (s.hits >= 3
                ? "Shield depleted."
                : won
                  ? "Delivery complete."
                  : "Collect at least " + track.target + " to finish."),
          );
          return;
        }
      } else if (s.t % 1 > 0.18) s.impact = "";
      paint();
      frame = requestAnimationFrame(loop);
    }
    const pause = () => setPhase("paused");
    function keydown(e: KeyboardEvent) {
      if (e.key === "Escape") pause();
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        if (!e.repeat) steer(s.lane + (e.key === "ArrowLeft" ? -1 : 1));
      }
    }
    window.addEventListener("keydown", keydown);
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", pause);
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", pause);
    };
  }, [phase, track]);
  return (
    <>
      <div className="between ac-hud" aria-live="polite">
        <b>
          Cells {hud.cells}/{track.target}
        </b>
        <b>{points(hud.cells, track)} pts</b>
        <span>Shield {3 - hud.hits}/3</span>
        <span>
          {hud.index}/{track.rows.length}
        </span>
      </div>
      <div className="ac-road">
        <canvas
          width="480"
          height="480"
          ref={canvas}
          aria-label={"Solar glider in lane " + (hud.lane + 1)}
          onPointerDown={(e) => {
            swipe.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerUp={(e) => {
            const rect = e.currentTarget.getBoundingClientRect(),
              dx = e.clientX - (swipe.current ?? e.clientX);
            steer(
              Math.abs(dx) > 25
                ? state.current.lane + Math.sign(dx)
                : Math.floor(((e.clientX - rect.left) * 3) / rect.width),
            );
          }}
        />
        {phase !== "playing" && (
          <div>
            <b>{phase === "ready" ? "Charge the glider" : "Paused"}</b>
            <span>
              Collect {track.target} green bolts. Avoid red barriers. Tap a
              lane, swipe or use arrow keys.
            </span>
            <button
              className="primary"
              onClick={() => {
                canvas.current?.parentElement?.scrollIntoView({
                  block: "center",
                });
                setPhase("playing");
              }}
            >
              <Play />
              {phase === "ready" ? "Start race" : "Resume"}
            </button>
          </div>
        )}
      </div>
      <div className="ac-steer">
        <button
          aria-label="Steer left"
          disabled={phase !== "playing"}
          onClick={() => steer(state.current.lane - 1)}
        >
          <ArrowLeft />
        </button>
        <button
          aria-label="Pause"
          disabled={phase !== "playing"}
          onClick={() => setPhase("paused")}
        >
          <Pause />
        </button>
        <button
          aria-label="Steer right"
          disabled={phase !== "playing"}
          onClick={() => steer(state.current.lane + 1)}
        >
          <ArrowRight />
        </button>
      </div>
    </>
  );
}
