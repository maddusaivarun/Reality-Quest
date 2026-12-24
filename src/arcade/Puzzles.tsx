import { useState, useMemo, useEffect, useRef } from "react";
import { Zap, Volume2, VolumeX } from "lucide-react";
import { grid, rotate, powered, melody, type Round } from "./rules";

export function Grid({ stage, finish }: Round) {
  const { n, solution, cells, par } = useMemo(() => grid(stage), [stage]);
  const [tiles, set] = useState(cells),
    [moves, count] = useState(0),
    [hints, hint] = useState(0),
    [mark, highlight] = useState(-1);
  const on = powered(tiles, n);
  const value = (turns: number) =>
    Math.max(100, 1000 - 20 * Math.max(0, turns - par) - 100 * hints);
  function turn(i: number) {
    const next = tiles.slice();
    next[i] = rotate(next[i]);
    set(next);
    highlight(-1);
    count(moves + 1);
    if (powered(next, n).size === next.length)
      finish(
        value(moves + 1),
        "All " +
          next.length +
          " nodes online in " +
          (moves + 1) +
          " turns. Target: " +
          par +
          ".",
      );
  }
  return (
    <>
      <p>
        Tap a tile to rotate it clockwise. Link every node to the lightning
        bolt. Green wires carry power.
      </p>
      <div className="between ac-hud" aria-live="polite">
        <b>
          {on.size}/{tiles.length} online
        </b>
        <span>
          {moves} turns · target {par}
        </span>
        <b>{value(moves)} pts</b>
      </div>
      <div
        className="ac-grid"
        style={{ gridTemplateColumns: "repeat(" + n + ",1fr)" }}
      >
        {tiles.map((tile, i) => (
          <button
            key={i}
            data-on={on.has(i)}
            data-hint={i === mark}
            aria-label={
              "Tile " +
              (i + 1) +
              ", " +
              (on.has(i) ? "powered" : "offline") +
              ", " +
              ["north", "east", "south", "west"]
                .filter((_, d) => tile & (1 << d))
                .join(", ")
            }
            onClick={() => turn(i)}
          >
            <svg viewBox="0 0 80 80" aria-hidden="true">
              {[0, 1, 2, 3].map((d) =>
                tile & (1 << d) ? (
                  <path
                    key={d}
                    transform={"rotate(" + d * 90 + " 40 40)"}
                    stroke="currentColor"
                    strokeWidth="8"
                    d="M40 40V0"
                  />
                ) : null,
              )}
              <circle
                cx="40"
                cy="40"
                r={i === 0 ? 19 : 11}
                fill="#121e34"
                stroke="currentColor"
                strokeWidth="5"
              />
              {i === 0 ? (
                <Zap x={28} y={28} fill="currentColor" />
              ) : (
                <circle cx="40" cy="40" r="4" fill="currentColor" />
              )}
            </svg>
          </button>
        ))}
      </div>
      <div className="row">
        <button
          disabled={mark !== -1}
          onClick={() => {
            highlight(tiles.findIndex((v, i) => v !== solution[i]));
            hint(hints + 1);
          }}
        >
          Hint (−100 pts)
        </button>
        <button
          onClick={() => {
            set(cells);
            count(0);
            highlight(-1);
            hint(0);
          }}
        >
          Reset grid
        </button>
      </div>
      <p role="status">
        {mark >= 0
          ? "Turn the gold tile " + (mark + 1) + " once."
          : "Start at 1,000 points. Each extra turn costs 20."}
      </p>
    </>
  );
}

const pads = ["#74deff", "#ffc56e", "#ff8abb", "#b1ff78", "#ceacff", "#7ffbdb"];
export function Beat({ stage, finish }: Round) {
  const [pattern] = useState(() => melody(stage, Math.random() * 4294967296));
  const [round, setRound] = useState(1),
    [step, advance] = useState(0),
    [flash, light] = useState(-1),
    [misses, miss] = useState(0),
    [sound, mute] = useState(true),
    [phase, show] = useState<"ready" | "listen" | "input" | "miss" | "pass">(
      "ready",
    );
  const audio = useRef<AudioContext | null>(null),
    timer = useRef<number>(0);
  const size = pattern.length - 3 + round,
    speed = 775 - stage * 26;
  const sample = useRef<AudioBuffer | null>(null);
  function note() {
    const ctx = audio.current;
    if (!sound || !sample.current || ctx?.state !== "running") return;
    const tap = ctx.createBufferSource();
    tap.buffer = sample.current;
    tap.connect(ctx.destination);
    tap.start();
  }
  function play() {
    if (sound && window.AudioContext) {
      try {
        if (!audio.current) {
          const ctx = (audio.current = new AudioContext());
          void fetch("/arcade-tap.mp3")
            .then((r) => r.arrayBuffer())
            .then((bytes) => ctx.decodeAudioData(bytes))
            .then((buffer) => {
              sample.current = buffer;
            })
            .catch(() => mute(false));
        }
        void audio.current.resume().catch(() => mute(false));
      } catch {
        mute(false);
      }
    }
    if (phase === "pass") setRound(round + 1);
    advance(0);
    light(-1);
    show("listen");
  }
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      void audio.current?.close().catch(() => {});
    },
    [],
  );
  useEffect(() => {
    if (phase !== "listen") return;
    let k = 0;
    function tick() {
      if (k === size) {
        light(-1);
        show("input");
        return;
      }
      const i = pattern[k++];
      light(i);
      note();
      timer.current = window.setTimeout(() => {
        light(-1);
        timer.current = window.setTimeout(tick, 150);
      }, speed - 150);
    }
    timer.current = window.setTimeout(tick, 550);
    function hide() {
      if (document.hidden) {
        show("ready");
        light(-1);
      }
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [phase, size]);
  function tap(i: number) {
    if (phase !== "input") return;
    note();
    light(i);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => light(-1), 180);
    if (i !== pattern[step]) {
      miss(misses + 1);
      if (misses === 2)
        finish(0, "Three misses. Watch for repeated pads on the next run.");
      else show("miss");
      return;
    }
    advance(step + 1);
    if (step + 1 === size) {
      if (round === 3)
        finish(
          1000 - misses * 200,
          "All three locks opened with " + misses + " misses.",
        );
      else show("pass");
    }
  }
  useEffect(() => {
    function keypress(e: KeyboardEvent) {
      if (
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        /^[1-6]$/.test(e.key) &&
        Number(e.key) <= (stage > 6 ? 6 : 4)
      )
        tap(Number(e.key) - 1);
    }
    window.addEventListener("keydown", keypress);
    return () => window.removeEventListener("keydown", keypress);
  });
  return (
    <>
      <p>
        Watch the pattern, then repeat it by tapping pads or using number keys.
        Each miss costs 200 points.
      </p>
      <div className="between ac-hud">
        <span>
          Lock {round}/3 · {3 - misses} lives · {1000 - 200 * misses} pts
        </span>
        <button
          aria-label={sound ? "Mute" : "Enable sound"}
          disabled={phase === "listen"}
          onClick={() => mute(!sound)}
        >
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
      </div>
      <div className="ac-call" role="status">
        {phase === "listen"
          ? flash < 0
            ? "Watch…"
            : "Pad " + (flash + 1)
          : phase === "input"
            ? "Your turn · " + step + "/" + size
            : phase === "miss"
              ? "Missed it. Watch again."
              : phase === "pass"
                ? "Lock opened!"
                : size + " notes to remember"}
      </div>
      <div className="ac-pads">
        {pads.slice(0, stage > 6 ? 6 : 4).map((color, i) => (
          <button
            key={i}
            disabled={phase !== "input"}
            data-flash={flash === i}
            style={{ color }}
            onClick={() => tap(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      {phase !== "listen" && phase !== "input" && (
        <button className="primary" onClick={play}>
          {phase === "miss"
            ? "Watch again"
            : phase === "pass"
              ? "Next lock"
              : "Play pattern"}
        </button>
      )}
    </>
  );
}
