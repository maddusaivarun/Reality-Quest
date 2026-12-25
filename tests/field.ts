import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bestPlan,
  budget,
  plan,
  market,
  optimum,
  trade,
  rota,
  dossier,
} from "../src/arcade/sim.ts";
import { extra, fieldGames, missionGame } from "../src/arcade/field.ts";
import { stages } from "../src/arcade/rules.ts";

test("All 48 field levels have valid winning strategies", () => {
  for (let stage = 1; stage <= stages; stage++) {
    const { crew, goal } = rota(stage);
    assert(
      Array.from({ length: 3 ** crew.length }, (_, i) => i).some((code) => {
        const h = [0, 0, 0];
        for (const c of crew) {
          h[code % 3] += c.hours;
          code = Math.floor(code / 3);
        }
        return goal.every((x, j) => h[j] >= x);
      }),
    );
    assert(bestPlan(stage) > 0);
    const basket = [1, 1, 1];
    const before = plan(stage, basket, 0, false),
      after = plan(stage, basket, 0, true);
    assert.equal(before.cash - after.cash, budget(stage).cost);
    assert.equal(before.hours - after.hours, budget(stage).delay);
    assert.equal(plan(stage, basket, 1, true).cash, after.cash + 650);
    const { truth, post, changed } = dossier(stage);
    assert.equal(changed.size, 2 + Math.floor((stage - 1) / 4));
    truth.forEach((v, i) => assert.equal(v !== post[i], changed.has(i)));
    let profit = 0;
    for (let day = 0; day < 3; day++) {
      const m = market(stage, day),
        best = optimum(stage, day);
      const poor = trade(stage, day, 30, m.cost);
      assert(best > 0 && poor.profit < 0);
      profit += best;
    }
    assert(profit > Math.ceil(profit * (0.29 + 0.03 * stage)));
  }
});
test("Unlocks follow the correct story and do not leak into other missions", () => {
  fieldGames.forEach(({ mission, label }, i) => {
    assert.equal(missionGame(mission), 3 + i);
    assert.equal(extra(mission, {}), undefined);
    assert.equal(extra(mission, { [3 + i + "-1"]: 800 })?.label, label);
    assert.equal(extra(9, { [3 + i + "-1"]: 800 }), undefined);
  });
});
