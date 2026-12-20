import { z } from "zod";
import { modes } from "../shared.ts";
import { expansion } from "../src/campaign.ts";
import { configured, complete } from "./provider.ts";

const request = z.object({
  id: z.int().min(36).max(110),
  index: z.int().min(0).max(1),
  mode: z.enum(modes),
});
const goal = z.object({ kind: z.enum(["time", "energy", "trust"]) }).strict();
export async function objective(input: unknown) {
  const { id, index, mode } = request.parse(input);
  const m = expansion[id - 36],
    first = m.choices[index];
  const fallback = {
    kind: first.hours > 2 ? "time" : "energy",
    source: "Built-in challenge",
  };
  if (!configured()) return fallback;
  try {
    const prompt = `Select a follow-up constraint for this fictional ${mode} exercise. ${m.story} Player chose ${first.label}. ${first.result} ${m.twist} Choose one meaningful priority: time (quick action), energy (less effort), trust (higher reputation). Return only JSON with one field e.g. {"kind":"time"}.`;
    return {
      ...goal.parse(JSON.parse(await complete(prompt, undefined, 100))),
      source: "NVIDIA Nemotron",
    };
  } catch {
    return fallback;
  }
}
