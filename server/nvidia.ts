import { z } from "zod";
import { zones, modes, skills } from "../shared.ts";
import { check, Invalid } from "./db.ts";
import { mission } from "./manage.ts";

const setup = z.object({
  zone: z.enum(zones),
  difficulty: z.enum(modes),
  category: z.enum(skills),
});
const line = z
  .string()
  .trim()
  .min(2)
  .max(800)
  .regex(/^(?!.*(?:https?:|www\.|@|<|>)).+$/i);
const pair = z
  .array(z.object({ label: line.max(80), result: line }).strict())
  .length(2)
  .refine(
    (rows) => rows[0].label.toLowerCase() !== rows[1].label.toLowerCase(),
  );
const prose = z
  .object({
    title: line.max(80),
    story: line,
    twist: line,
    choices: pair,
    responses: pair,
  })
  .strict();
export async function generateDraft(input: unknown) {
  const spec = setup.parse(input);
  const key = process.env.NVIDIA_API_KEY?.trim();
  check(key, "NVIDIA is not configured. Use the manual editor.");
  const prompt = `Write a fictional two-stage student decision game for ${spec.difficulty} in ${spec.zone} about ${spec.category}. Use age-appropriate plain English, no real entities, private information, links or instructions to the reader outside the game. Return only one JSON object with exactly these keys: title (under 80 characters), story, twist, choices, responses. choices and responses must each be arrays of exactly two objects with only label (under 80 characters) and result (one sentence describing a consequence). The twist must work after either choice. In each pair the first option takes 4 hours of effort at no cost and the second takes 2 hours and costs 400 fictional rupees. Make both strategies plausible. No markdown.`;
  try {
    const response = await fetch(
      "https://integrate.api.nvidia.com/v1/chat/completions",
      {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(30000),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + key,
        },
        body: JSON.stringify({
          model: "nvidia/nemotron-3.5-super-vl-120b-a12b",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.65,
          max_tokens: 1400,
          stream: false,
          chat_template_kwargs: { enable_thinking: false },
        }),
      },
    );
    if (!response.ok)
      throw new Invalid(
        response.status === 429
          ? "NVIDIA is busy. Retry later."
          : "NVIDIA rejected the request. Check server credentials and model access.",
      );
    const body = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = body.choices?.[0]?.message?.content;
    if (!raw || raw.length > 12000) throw Error();
    const story = prose.parse(
      JSON.parse(
        raw
          .trim()
          .replace(/^\x60{3}(?:json)?\s*/i, "")
          .replace(/\x60{3}$/, ""),
      ),
    );
    // Only prose comes from the provider. Keep game rules and rewards server-owned.
    const effects = (rows: typeof story.choices) =>
      rows.map((row, i) => ({
        ...row,
        skill: spec.category,
        hours: i ? 2 : 4,
        money: i ? -400 : 0,
        energy: i ? -4 : -12,
        rep: 3,
      }));
    return mission.parse({
      ...spec,
      ...story,
      choices: effects(story.choices),
      responses: effects(story.responses),
      hours: 8,
      xp: 100 + 50 * modes.indexOf(spec.difficulty),
      requires: 1,
      clues: [],
    });
  } catch (e) {
    if (e instanceof Invalid) throw e;
    throw new Invalid(
      "No valid draft received. Retry or use the manual editor.",
    );
  }
}
