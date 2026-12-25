import { fieldGames } from "./field.ts";
export const games = [
  {
    title: "Solar Sprint",
    tag: "Reflexes",
    skill: "Adaptability",
    badge: "Solar pilot",
    description:
      "Steer a solar glider through traffic. Collect power cells and dodge the barriers.",
  },
  {
    title: "Grid Rescue",
    tag: "Logic",
    skill: "Problem solving",
    badge: "Grid engineer",
    description: "Rotate broken cables to bring a whole district back online.",
  },
  {
    title: "Beat Vault",
    tag: "Memory",
    skill: "Digital literacy",
    badge: "Beat master",
    description:
      "Watch the pads light up. Play the same sequence to crack three locks.",
  },
  ...fieldGames,
];
export const stages = 12;
export type Round = {
  stage: number;
  finish: (points: number, reason: string) => void;
};
export type Records = Record<string, number>;
export const key = (game: number, stage: number) => game + "-" + stage;
export function nextStage(records: Records, game: number) {
  let stage = 1;
  while (stage < stages && records[key(game, stage)]) stage++;
  return stage;
}
export function bonus(points: number) {
  return points > 0 ? 20 + 10 * Math.floor(points / 250) : 0;
}
export function score(
  records: Records,
  game: number,
  stage: number,
  points: number,
) {
  if (
    !Number.isInteger(game) ||
    !games[game] ||
    !Number.isInteger(stage) ||
    stage < 1 ||
    stage > nextStage(records, game) ||
    !Number.isInteger(points) ||
    points < 1 ||
    points > 1000
  )
    throw Error("Invalid arcade result.");
  const id = key(game, stage),
    old = records[id] || 0;
  const best = Math.max(old, points);
  return { id, best, xp: bonus(best) - bonus(old), first: !old };
}
export function random(seed: number) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
// Four bits per tile, clockwise from north. Grow a spanning tree so every
// rotation puzzle starts from a known connected, leak-free solution.
export const rotate = (mask: number) => ((mask << 1) & 15) | (mask >> 3);
export function neighbor(i: number, d: number, n: number) {
  if ((d === 1 && i % n === n - 1) || (d === 3 && i % n === 0)) return -1;
  const j = i + [-n, 1, n, -1][d];
  return j < 0 || j >= n * n ? -1 : j;
}
export function powered(cells: number[], n: number) {
  const found = new Set([0]);
  for (const i of found)
    for (let d = 0; d < 4; d++) {
      const j = neighbor(i, d, n);
      if (j >= 0 && cells[i] & (1 << d) && cells[j] & (1 << ((d + 2) % 4)))
        found.add(j);
    }
  return found;
}
export function grid(stage: number) {
  const n = 3 + Math.floor((stage - 1) / 3),
    rng = random(stage * 331);
  const solution: number[] = Array(n * n).fill(0),
    seen = new Set([0]);
  while (seen.size < n * n) {
    const edges: number[][] = [];
    for (const i of seen)
      for (let d = 0; d < 4; d++) {
        const j = neighbor(i, d, n);
        if (j >= 0 && !seen.has(j)) edges.push([i, j, d]);
      }
    const [i, j, d] = edges[Math.floor(rng() * edges.length)];
    solution[i] |= 1 << d;
    solution[j] |= 1 << ((d + 2) % 4);
    seen.add(j);
  }
  let par = 0;
  const cells = solution.map((v, i) => {
    let x = v;
    if (i === 0 || rng() < 0.48 + 0.04 * stage)
      for (let k = 1 + Math.floor(rng() * 3); k > 0; k--) x = rotate(x);
    for (let a = x; a !== v; a = rotate(a)) par++;
    return x;
  });
  return { n, solution, cells, par };
}
export function race(stage: number) {
  const rng = random(579 * stage);
  let lane = 1;
  const rows = Array.from({ length: 9 + stage }, (_, i) => {
    const options = [0, 1, 2].filter(
      (x) => Math.abs(x - lane) <= 1 && (i % 3 !== 0 || x !== lane),
    );
    lane = options[Math.floor(rng() * options.length)];
    const blocks = [0, 1, 2].filter((x) => x !== lane);
    if (stage < 5 || rng() > 0.06 * stage)
      blocks.splice(Math.floor(rng() * 2), 1);
    return { lane, blocks };
  });
  return {
    rows,
    target: Math.ceil(rows.length * (0.32 + 0.028 * stage)),
    interval: 1280 - 55 * stage,
  };
}
export function melody(stage: number, seed: number) {
  const rng = random(seed);
  return Array.from({ length: 5 + Math.floor((stage - 1) / 2) }, () =>
    Math.floor(rng() * (stage > 6 ? 6 : 4)),
  );
}
