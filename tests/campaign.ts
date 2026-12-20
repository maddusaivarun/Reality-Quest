import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { seeds } from "../server/content.ts";
import {
  calendar,
  reward,
  level,
  thresholds,
  expansion,
  bosses,
  finale,
  alliance,
} from "../src/campaign.ts";
import { zones, modes, type State } from "../shared.ts";
import { objective } from "../server/objective.ts";

test("calendar awards deduplicate and reset on Monday and after missed days", () => {
  const s = {} as State;
  const sun = new Date(2026, 11, 20);
  const daily = calendar(sun).dailyId;
  assert.equal(reward(s, daily, sun).bonus, 50);
  assert.equal(reward(s, daily, sun).bonus, 0);
  reward(s, 31, sun);
  assert.equal(reward(s, 32, sun).bonus, 150);
  assert.equal(reward(s, 33, sun).bonus, 0);
  reward(s, 31, new Date(2026, 11, 21));
  assert.equal(s.cycle?.streak, 2);
  assert.equal(s.cycle?.ids.length, 1);
  reward(s, 32, new Date(2026, 11, 23));
  assert.equal(s.cycle?.streak, 1);
});

test("adaptive goals reject unknown selections and survive missing credentials", async () => {
  delete process.env.NVIDIA_API_KEY;
  await assert.rejects(objective({ id: 111, index: 0, mode: "School" }));
  assert.equal(
    (await objective({ id: 36, index: 1, mode: "School" })).source,
    "Built-in challenge",
  );
  for (const id of [...bosses, finale]) {
    const m = expansion[id - 36];
    assert(!alliance(id, m.choices[0].label, []));
    assert(!alliance(id, m.choices[1].label, ["Campus ally"]));
  }
});

test("saved games can finish all 105 missions through every standard choice pairing", async () => {
  const catalog = seeds
    .slice(0, 25)
    .map((m, i) => ({
      ...m,
      id: i + 1,
      team: false,
      done: false,
      locked: !!m.requires,
    }));
  const { outputFiles } = await build({
    entryPoints: ["src/solo.ts"],
    bundle: true,
    write: false,
    format: "esm",
    define: { __QUEST_CATALOG__: JSON.stringify(catalog) },
  });
  let raw: string | null = null;
  Object.defineProperty(globalThis, "localStorage", {
    value: {
      getItem: () => raw,
      setItem: (_: string, value: string) => (raw = value),
    },
    configurable: true,
  });
  const game = await import(
    "data:text/javascript;base64," +
      Buffer.from(outputFiles[0].contents).toString("base64")
  );
  for (const [i, threshold] of thresholds.entries())
    assert.equal(level(threshold), i + 1);
  for (let branch = 0; branch < 4; branch++) {
    raw = null;
    let s = game.solo({}, "solo", {
      handle: "Player",
      mode: modes[branch % 3],
      career: "Designer",
      avatar: "🦊",
    });
    const act = (a: string, b: unknown) => (s = game.solo(s, a, b));
    assert.deepEqual(
      zones.map((z) => s.list.filter((m: any) => m.zone === z).length),
      [15, 15, 15, 15, 15, 10, 10, 10],
    );
    assert.equal(new Set(s.list.map((m: any) => m.title)).size, 105);
    assert.throws(() => act("start", { id: finale }));
    act("startup", {
      data: [
        "Studio",
        "Delivery",
        "Students",
        "Bike",
        "Membership",
        "99",
        "Crew",
        "Flyers",
      ],
    });
    for (let i = 0; i < 105; i++) {
      const m = s.list.find((q: any) => !q.done && !q.locked);
      assert(m, "No unlocked mission left at " + i);
      act("start", { id: m.id });
      const id = s.run.id;
      act("choose", { id, index: branch % 2, step: 0 });
      if (i === 0) {
        const old = JSON.parse(raw!);
        delete old.cycle;
        delete old.revision;
        raw = JSON.stringify(old);
      }
      s = game.resume();
      assert.equal(s.run.step, 1);
      if (m.id === 36)
        act("objective", { id, kind: "time", source: "Built-in challenge" });
      const index =
        branch === 0 && s.run.options.length === 3 ? 2 : Math.floor(branch / 2);
      act("choose", { id, index, step: 1 });
      assert(s.run.ended);
      if (branch === 0 && m.id === finale)
        assert.equal(
          s.run.log[1].label,
          "Rebuild the ledger with all seven district leads",
        );
    }
    assert.equal(level(s.p.xp), 10);
    assert.equal(
      s.p.xp,
      s.history.reduce((n: number, r: any) => n + r.log[1].xp, 0),
    );
    assert(s.badges.includes("Reality Legend"));
    assert(s.badges.includes("All districts mastered"));
  }
});
