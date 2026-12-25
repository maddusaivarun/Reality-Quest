import type { Choice } from "../../shared.ts";
export const fieldGames = [
  {
    title: "Festival Crew",
    tag: "Campus",
    skill: "Teamwork",
    badge: "Crew captain",
    description:
      "Move volunteers between jobs. Get the robot, banner and booth ready before the gates open.",
    mission: 1,
    label: "Use your crew rota to move the booth",
    result:
      "With the jobs covered, the crew carries the gear inside while you secure the banner.",
    money: 0,
    energy: -2,
    rep: 6,
    hours: 1,
  },
  {
    title: "72-Hour Wallet",
    tag: "Finance Street",
    skill: "Financial decisions",
    badge: "Reserve builder",
    description:
      "Book travel, food and repairs with ₹10,000. Hold enough cash and time for a surprise.",
    mission: 2,
    label: "Use the equipment reserve you planned",
    result:
      "Your budget includes a backup projector. A short rental keeps the team on schedule.",
    money: -600,
    energy: -2,
    rep: 6,
    hours: 1,
  },
  {
    title: "Evidence Desk",
    tag: "Digital World",
    skill: "Digital literacy",
    badge: "Source detective",
    description:
      "Inspect campus alerts against original records. Mark altered details and build a correction.",
    mission: 3,
    label: "Publish a verified correction with the office",
    result:
      "Your evidence log shows the copied prize claim. The office pins a correction without exposing anyone’s details.",
    money: 0,
    energy: -3,
    rep: 8,
    hours: 1,
  },
  {
    title: "Market Rush",
    tag: "Startup Lab",
    skill: "Initiative",
    badge: "Market maker",
    description:
      "Run a festival stall for three days. Set prices, buy stock and turn foot traffic into profit.",
    mission: 7,
    label: "Launch a small batch at your tested price",
    result:
      "Your sales ledger shows what customers pay. You sell a limited batch without overpromising.",
    money: 450,
    energy: -5,
    rep: 5,
    hours: 2,
  },
];
export function missionGame(mid: number) {
  const index = fieldGames.findIndex((g) => g.mission === mid);
  return index < 0 ? -1 : index + 3;
}
export function extra(
  mid: number,
  records?: Record<string, number>,
): Choice | undefined {
  const i = missionGame(mid);
  if (i < 0 || !records?.[i + "-1"]) return;
  const { label, result, money, energy, rep, hours, skill } = fieldGames[i - 3];
  return { label, result, money, energy, rep, hours, skill };
}
