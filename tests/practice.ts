process.env.NODE_ENV="test";
import { test } from "node:test";
import assert from "node:assert/strict";
process.env.DB_PATH = ":memory:";
const { practice } = await import("../server/practice.ts");
test("All nine scenes play without a key, with adaptive follow-ups", async () => {
  process.env.NVIDIA_API_KEY = "";
  for (const kind of ["interview", "investor", "evidence"])
    for (let round = 0; round < 3; round++) {
      const get = (answer?: number) =>
        practice({ kind, round, answer }, "College", "Designer");
      assert.equal((await get()).options.length, 2);
      const a = await get(0),
        b = await get(1);
      assert("level" in a && "level" in b && a.level !== b.level);
    }
});
test("Only simulation artwork is sent. Invalid output and network failures fall back safely", async (t) => {
  process.env.NVIDIA_API_KEY = "test-fixture";
  const input = {
    kind: "evidence",
    round: 1,
    answer: 1,
    handle: "sensitiveValue",
    url: "https://private.invalid",
  };
  const ask = () => practice(input, "School", "Designer");
  const provider = t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, opts: RequestInit) =>
      Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                reply: "The stamp says 2022. Who issued the poster?",
                level: "stretch",
              }),
            },
          },
        ],
      }),
  );
  const result = await ask();
  assert("source" in result && result.source === "NVIDIA Nemotron");
  const body = String(provider.mock.calls[0].arguments[1].body);
  assert(
    body.includes("data:image/png;base64,") &&
      !body.includes(input.handle) &&
      !body.includes(input.url),
  );
  provider.mock.mockImplementation(async () =>
    Response.json({
      choices: [
        {
          message: {
            content: '{"level":"support","reply":"https://unsafe.invalid"}',
          },
        },
      ],
    }),
  );
  const bad = await ask();
  assert("source" in bad && bad.source.includes("unavailable") && !bad.reply);
  provider.mock.mockImplementation(async () => {
    throw Error("network");
  });
  const offline = await ask();
  assert(
    "source" in offline &&
      offline.feedback &&
      offline.source.includes("unavailable"),
  );
});
test("One retry on temporary service failure, then local fallback", async (t) => {
  process.env.NVIDIA_API_KEY = "local-fixture";
  const mock = t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(null, { status: 503, headers: { "Retry-After": "0" } }),
  );
  const result = await practice(
    { kind: "evidence", round: 0, answer: 0 },
    "School",
    "Designer",
  );
  assert.equal(mock.mock.calls.length, 2);
  assert(
    "source" in result &&
      result.source.includes("unavailable") &&
      !result.reply,
  );
});

test("Truth Hunter labels a successful text-only retry after image service outage", async (t) => {
  process.env.NVIDIA_API_KEY = "local-fixture";
  const requests: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, opts: RequestInit) => {
    requests.push(String(opts.body));
    if (requests.length === 1)
      return new Response(null, { status: 503, headers: { "Retry-After": "0" } });
    return Response.json({
      choices: [{ message: { content: JSON.stringify({
        reply: "How could you confirm the year with the school?", level: "standard",
      }) } }],
    });
  });
  const result = await practice(
    { kind: "evidence", round: 1, answer: 1 }, "School", "Designer",
  );
  assert.equal(requests.length, 2);
  assert.match(requests[0], /data:image/);
  assert.doesNotMatch(requests[1], /image_url|data:image/);
  assert.match(requests[1], /2022/);
  assert.equal(result.source, "NVIDIA Nemotron · poster notes");
});
