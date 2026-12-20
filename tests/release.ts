import { test } from "node:test";
import assert from "node:assert/strict";
process.env.NODE_ENV = "test";
process.env.DB_PATH = ":memory:";
const { practice } = await import("../server/practice.ts");
const { objective } = await import("../server/objective.ts");
const { configured } = await import("../server/provider.ts");

test("Production uses local content without a separate production credential", async (t) => {
  process.env.NODE_ENV = "production";
  process.env.NVIDIA_API_KEY = "development-fixture";
  delete process.env.NVIDIA_PRODUCTION_API_KEY;
  const network = t.mock.method(globalThis, "fetch", async () => {
    throw Error("Unexpected external request");
  });
  assert.equal(configured(), false);
  const result = await practice(
    { kind: "interview", round: 0, answer: 1 },
    "College",
    "Designer",
  );
  assert.equal(result.source, "Built-in scenario");
  assert.equal(
    (await objective({ id: 36, index: 0, mode: "School" })).source,
    "Built-in challenge",
  );
  assert.equal(network.mock.callCount(), 0);
  process.env.NVIDIA_PRODUCTION_API_KEY = "production-fixture";
  assert.equal(configured(), true);
});
