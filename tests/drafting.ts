process.env.NODE_ENV="test";
import { test } from "node:test";
import assert from "node:assert/strict";
process.env.DB_PATH = ":memory:";
const { generateDraft } = await import("../server/nvidia.ts");
const { one } = await import("../server/db.ts");
test("Drafting sends only preset selections, enforces game rules and cannot publish", async (t) => {
  const input = {
    zone: "Campus",
    difficulty: "School",
    category: "Teamwork",
    handle: "privateHandle",
  };
  process.env.NVIDIA_API_KEY = "";
  await assert.rejects(generateDraft(input), /not configured/);
  process.env.NVIDIA_API_KEY = "test-fixture";
  const options = [
    { label: "Volunteer", result: "You give up free time." },
    { label: "Rent a cart", result: "You save time." },
  ];
  const prose = {
    title: "Market day",
    story: "Set up the market.",
    twist: "The venue changes.",
    choices: options,
    responses: options,
  };
  const count = async () => (await one("select count(*) n from missions")).n;
  const before = await count();
  let payload: unknown = prose;
  const provider = t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, opts: RequestInit) => {
      assert(!String(opts.body).includes(input.handle));
      return Response.json({
        choices: [{ message: { content: JSON.stringify(payload) } }],
      });
    },
  );
  const result = await generateDraft(input);
  assert.equal(result.xp, 100);
  assert.equal(result.choices[1].money, -400);
  payload = { ...prose, xp: 9999 };
  await assert.rejects(generateDraft(input), /No valid draft/);
  provider.mock.mockImplementation(
    async () => new Response("", { status: 429 }),
  );
  await assert.rejects(generateDraft(input), /busy/);
  assert.equal(await count(), before);
});
