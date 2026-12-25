import { test } from "node:test";
import assert from "node:assert/strict";
import {
  games,
  grid,
  powered,
  rotate,
  score,
  stages,
  key,
  race,
  melody,
  nextStage,
  type Records,
} from "../src/arcade/rules.ts";

test("All arcade tracks, circuits and pad sequences can be completed", () => {
  for (let level = 1; level <= stages; level++) {
    const { rows, target } = race(level);
    assert(target > 0 && target <= rows.length);
    let lane = 1;
    for (const row of rows) {
      assert(Math.abs(row.lane - lane) <= 1 && !row.blocks.includes(row.lane));
      lane = row.lane;
    }
    const { solution, cells, par, n } = grid(level);
    assert(powered(cells, n).size < n * n);
    let moves = 0;
    for (let i = 0; i < cells.length; i++) {
      for (let j = 0; j < 3 && solution[i] !== cells[i]; j++) {
        cells[i] = rotate(cells[i]);
        moves++;
      }
    }
    assert.equal(moves, par);
    assert.equal(powered(cells, n).size, n * n);
    for (let seed = 0; seed < 50; seed++) {
      const notes = melody(level, seed);
      assert(
        notes.length >= 5 &&
          notes.every((x) => x >= 0 && x < (level > 6 ? 6 : 4)),
      );
    }
  }
});
test("Arcade progress cannot skip stages or award duplicate XP", () => {
  const records: Records = {};
  for (const points of [-1, 0, 1001, NaN, 0.25])
    assert.throws(() => score(records, 0, 1, points));
  assert.throws(() => score(records, 0, 2, 500));
  assert.throws(() => score(records, games.length, 1, 500));
  for (let game = 0; game < games.length; game++) {
    for (let level = 1; level <= stages; level++) {
      const id = key(game, level);
      assert.equal(nextStage(records, game), level);
      const win = score(records, game, level, 500);
      records[id] = win.best;
      assert(win.first);
      assert.equal(score(records, game, level, 500).xp, 0);
      assert.equal(score(records, game, level, 200).best, 500);
      const perfect = score(records, game, level, 1000);
      assert.equal(win.xp + perfect.xp, 60);
      records[id] = perfect.best;
    }
    assert.throws(() => score(records, game, stages + 1, 1000));
  }
  assert.equal(
    Object.values(records).reduce((a, b) => a + b, 0),
    games.length * stages * 1000,
  );
});
