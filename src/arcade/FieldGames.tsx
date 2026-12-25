import { useState } from "react";
import {
  Bus,
  Utensils,
  Laptop,
  Flag,
  ScanEye,
  Store,
  Users,
  ShieldCheck,
  Wallet,
  ArrowRight,
} from "lucide-react";
import type { Round } from "./rules";
import {
  budget,
  plan,
  bestPlan,
  market,
  trade,
  optimum,
  markets,
  dossier,
  topics,
  rota,
} from "./sim";
import { cash } from "../api";
import "./field.css";
const jobs = ["Robot", "Banner", "Booth"];
export function Crew({ stage, finish }: Round) {
  const { crew, goal } = rota(stage);
  const [assigned, move] = useState(() => crew.map(() => -1)),
    [picked, pick] = useState(0),
    [moves, count] = useState(0);
  const totals = goal.map((_, j) =>
    assigned.reduce((t, a, i) => t + (a === j ? crew[i].hours : 0), 0),
  );
  const ready = goal.every((hours, i) => totals[i] >= hours);
  function assign(j: number, i = picked) {
    if (assigned[i] === j) return;
    const next = assigned.slice();
    next[i] = j;
    move(next);
    count(moves + 1);
    const free = next.indexOf(-1);
    if (free !== -1) pick(free);
  }
  return (
    <div className="field crew">
      <div className="f-banner">
        <Users />
        <b>Campus festival</b>
        <span>{moves} moves</span>
      </div>
      <p>
        Drag a volunteer to a job or tap a name, then a job. Cover the required
        hours at all three stations. Each person can work at one station.
      </p>
      <div className="f-stations">
        {jobs.map((job, j) => (
          <button
            key={job}
            data-ready={totals[j] >= goal[j]}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const i = Number(e.dataTransfer.getData("text/plain"));
              if (crew[i]) assign(j, i);
            }}
            onClick={() => assign(j)}
          >
            <strong>{job}</strong>
            <span>
              {totals[j]} / {goal[j]} h
            </span>
            <progress value={Math.min(totals[j], goal[j])} max={goal[j]} />
            <span>
              {crew
                .filter((_, i) => assigned[i] === j)
                .map((c) => c.name)
                .join(" · ") || "Open"}
            </span>
          </button>
        ))}
      </div>
      <div className="f-team">
        {crew.map((c, i) => (
          <button
            draggable
            key={i}
            onDragStart={(e) => {
              pick(i);
              e.dataTransfer.setData("text/plain", String(i));
            }}
            aria-pressed={picked === i}
            onClick={() => pick(i)}
          >
            <strong>
              {c.name} · {c.hours}h
            </strong>
            <span>{jobs[assigned[i]] || "Available"}</span>
          </button>
        ))}
      </div>
      <p role="status">
        {ready
          ? "All stations covered."
          : crew[picked].name + " selected. Move them to a station."}{" "}
        Each move beyond {crew.length} costs 20 points.
      </p>
      <button
        className="primary"
        disabled={!ready}
        onClick={() =>
          finish(
            Math.max(100, 1000 - 20 * Math.max(0, moves - crew.length)),
            "The crew covered all three jobs in " +
              moves +
              " moves. Matching shifts to work kept the booth on schedule.",
          )
        }
      >
        Open the gates
      </button>
    </div>
  );
}
const icons = [Bus, Utensils, Laptop];
export function WalletGame({ stage, finish }: Round) {
  const [basket, set] = useState([1, 1, 1]),
    [booked, book] = useState(false),
    [shifts, work] = useState(0);
  const b = budget(stage),
    p = plan(stage, basket, shifts, booked);
  return (
    <div className="field budget">
      <div className="f-banner" aria-live="polite">
        <Wallet />
        <b>{cash(p.cash)} left</b>
        <span>{p.hours}h free</span>
      </div>
      <p>
        {booked
          ? "Travel is booked. Change meals, repairs or work shifts to stay within both limits."
          : "You have ₹10,000 and 72 hours, including " +
            b.work +
            "h for your project. Pick a plan. Leave room for a surprise."}
      </p>
      {booked && (
        <div className="f-event" role="status">
          {b.title} · −{cash(b.cost)} · −{b.delay}h
        </div>
      )}
      {b.items.map((row, i) => {
        const Icon = icons[i];
        return (
          <div key={i} className="f-shop">
            <Icon aria-hidden="true" />
            {row.map((item, j) => (
              <button
                key={j}
                disabled={booked && i === 0}
                aria-pressed={basket[i] === j}
                onClick={() => set(basket.map((v, k) => (i === k ? j : v)))}
              >
                {item.name}
                <span>{cash(item.cost)}</span>
                <span>{item.hours}h</span>
              </button>
            ))}
          </div>
        );
      })}
      {booked && (
        <label>
          Venue shifts · {shifts} × ₹650 for 4h each
          <input
            aria-label="Venue shifts"
            type="range"
            min="0"
            max="3"
            value={shifts}
            onChange={(e) => work(+e.target.value)}
          />
        </label>
      )}
      <p role="status">
        {p.cash < 0
          ? "Over budget by " + cash(-p.cash)
          : p.hours < 0
            ? "You need " + -p.hours + " more hours."
            : booked
              ? "Reserve and spare time earn points."
              : "The travel ticket cannot be changed after booking."}
      </p>
      {booked ? (
        <>
          <button
            disabled={!p.value}
            className="primary"
            onClick={() =>
              finish(
                Math.round((1000 * p.value) / bestPlan(stage)),
                "You delivered the project with " +
                  cash(p.cash) +
                  " left and " +
                  p.hours +
                  "h to spare. Your shifts used " +
                  4 * shifts +
                  "h.",
              )
            }
          >
            Deliver project
          </button>
          <button
            onClick={() => {
              book(false);
              work(0);
            }}
          >
            Replan trip
          </button>
        </>
      ) : (
        <button
          className="primary"
          disabled={!p.value}
          onClick={() => book(true)}
        >
          Book travel <ArrowRight />
        </button>
      )}
    </div>
  );
}
export function Desk({ stage, finish }: Round) {
  const { title, truth, post, changed } = dossier(stage);
  const [marked, mark] = useState<number[]>([]),
    [source, inspect] = useState(false),
    [mistakes, miss] = useState(0),
    [message, tell] = useState("");
  function submit() {
    const wrong = marked.filter((i) => !changed.has(i)).length,
      missing = changed.size - marked.length + wrong;
    if (wrong || missing) {
      if (mistakes >= 2) {
        finish(
          0,
          "The altered fields were " +
            [...changed].map((i) => topics[i]).join(", ") +
            ". Compare each one with the record before filing.",
        );
        return;
      }
      miss(mistakes + 1);
      tell(
        wrong +
          " false flags and " +
          missing +
          " missed changes. Review the record.",
      );
      return;
    }
    finish(
      1000 - 200 * mistakes,
      "Correction filed. " +
        [...changed].map((i) => topics[i] + ": " + truth[i]).join(" · ") +
        ". You kept the accurate details intact.",
    );
  }
  return (
    <div className="field desk">
      <div className="f-banner">
        <ScanEye />
        <b>{title}</b>
        <span>{3 - mistakes} attempts</span>
      </div>
      <p>
        Compare this simulated post with the original record. Tap only the
        altered fields to flag them. A rejected report costs 200 points.
      </p>
      <button
        className="f-source"
        aria-expanded={source}
        onClick={() => inspect(!source)}
      >
        <ShieldCheck />
        {source ? "Hide original" : "Inspect original record"}
      </button>
      <div className="f-evidence">
        {post.map((v, i) => (
          <button
            key={i}
            aria-pressed={marked.includes(i)}
            onClick={() =>
              mark(
                marked.includes(i)
                  ? marked.filter((x) => x !== i)
                  : [...marked, i],
              )
            }
          >
            <Flag size={16} />
            <span>
              <small>{topics[i]}</small>
              {v}
            </span>
            {source && (
              <span>
                <small>Original</small>
                {truth[i]}
              </span>
            )}
          </button>
        ))}
      </div>
      <p role="status">
        {message || "Only this fictional record is used for comparison."}
      </p>
      <button
        className="primary"
        disabled={!source || marked.length === 0}
        onClick={submit}
      >
        File report · {marked.length} flagged
      </button>
    </div>
  );
}
export function Market({ stage, finish }: Round) {
  const [log, record] = useState<ReturnType<typeof trade>[]>([]);
  const day = log.length,
    m = market(stage, day);
  const [stock, buy] = useState(12),
    [price, setPrice] = useState(m.cost + 15);
  const profit = log.reduce((s, r) => s + r.profit, 0),
    waste = log.reduce((s, r) => s + r.waste, 0);
  const best = [0, 1, 2].reduce((s, d) => s + optimum(stage, d), 0);
  const target = Math.ceil(best * (0.29 + stage * 0.03));
  const last = log.at(-1);
  function sell() {
    const sale = trade(stage, day, stock, price);
    if (day === 2) {
      const earned = profit + sale.profit,
        lost = waste + sale.waste;
      finish(
        earned >= target
          ? Math.max(100, Math.round((1000 * (earned - lost * 5)) / best))
          : 0,
        "Net profit " +
          cash(earned) +
          " against " +
          cash(target) +
          ". " +
          lost +
          " unsold items. " +
          (earned < target
            ? "Match stock to foot traffic and watch the price ceiling."
            : "You covered rent and hit your profit target."),
      );
      return;
    }
    record([...log, sale]);
  }
  return (
    <div className="field market">
      <div className="f-banner">
        <Store />
        <b>{markets[stage - 1]}</b>
        <span>Day {day + 1}/3</span>
      </div>
      <p>
        Make {cash(target)} profit in three days. Stock expires each night.
        Higher prices drive some buyers away.
      </p>
      <div className="f-event">
        {m.event} · {m.visitors} visitors · Typical price {cash(m.fair)}
      </div>
      <div
        className="f-crowd"
        aria-label={stock + " units for " + m.visitors + " visitors"}
      >
        {Array.from({ length: 30 }, (_, i) => (
          <i key={i} data-stock={i < stock} data-demand={i < m.visitors} />
        ))}
      </div>
      <div className="f-key">
        <span>Stocked</span>
        <span>Unfilled</span>
        <span>Surplus</span>
      </div>
      <div className="between">
        <b>Profit {cash(profit)}</b>
        <span>Waste {waste}</span>
      </div>
      <progress
        className="f-meter"
        aria-label="Profit target"
        max={target}
        value={Math.max(0, Math.min(target, profit))}
      />
      <label>
        Make {stock} units × {cash(m.cost)}
        <input
          aria-label="Units"
          type="range"
          min="1"
          max="30"
          value={stock}
          onChange={(e) => buy(+e.target.value)}
        />
      </label>
      <label>
        Sell for {cash(price)} each
        <input
          aria-label="Selling price"
          type="range"
          min={m.cost}
          max={m.cost + 35}
          step={5}
          value={price}
          onChange={(e) => setPrice(+e.target.value)}
        />
      </label>
      <p>
        Stock + {cash(m.rent)} rent = {cash(m.cost * stock + m.rent)} today.
        Unsold items lower your score.
      </p>
      {last && (
        <div className="f-receipt" role="status">
          Day {day} · Sold {last.sold} · Wasted {last.waste} · Net{" "}
          {cash(last.profit)}
        </div>
      )}
      <button className="primary" onClick={sell}>
        {day === 2 ? "Close final day" : "Trade day " + (day + 1)}
        <ArrowRight />
      </button>
    </div>
  );
}
