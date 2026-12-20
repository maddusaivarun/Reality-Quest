import { builtIn } from "../src/scenarios.ts";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { careers, modes } from "../shared.ts";
import { complete, configured } from "./provider.ts";

const scenario = z.enum(["interview", "investor", "evidence"]);
const request = z.object({
  kind: scenario,
  round: z.int().min(0).max(2),
  answer: z.int().min(0).max(1).optional(),
});
const safe = z
  .string()
  .trim()
  .min(8)
  .max(360)
  .regex(
    /^(?!.*(?:https?:|www\.|@|<|>|\b(?:send|share|enter|provide|give me)\b.{0,40}\b(?:code|password|address|phone|name)\b)).+$/i,
  );
const output = z
  .object({ reply: safe, level: z.enum(["support", "standard", "stretch"]) })
  .strict();
export async function practice(body: unknown, mode: string, career: string) {
  const { kind, round, answer } = request.parse(body);
  const local = builtIn(kind, round, answer, configured());
  if (answer === undefined || !local.enabled) return local;
  const { role, question, options, feedback } = local;
  try {
    const job = kind === "interview" ? z.enum(careers).parse(career) : "";
    const prompt = `Roleplay ${role} for a fictional ${modes.includes(mode) ? mode : "College"} learning exercise. ${job} ${kind === "evidence" ? "Inspect the supplied fictional poster and cite one visible detail. Do not reproduce contacts or request credentials." : ""} Question: ${question} Response: ${options[answer]} Verified assessment: ${feedback} Add one short age-appropriate follow-up in character that goes beyond that assessment. Do not ask for personal details or link anywhere. Return only JSON {"reply":"one sentence","level":"support"} where level is support, standard or stretch for the next challenge.`;
    const image =
      kind === "evidence"
        ? readFileSync(
            new URL("../public/prize.png", import.meta.url),
          ).toString("base64")
        : undefined;
    const response = output.parse(
      JSON.parse(await complete(prompt, image, 260)),
    );
    return { ...local, ...response, source: "NVIDIA Nemotron" };
  } catch {
    return { ...local, source: "Built-in scenario · NVIDIA unavailable" };
  }
}
