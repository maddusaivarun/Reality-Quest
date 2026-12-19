import { test } from "node:test";
import assert from "node:assert/strict";
process.env.DB_PATH = ":memory:";
process.env.GEMINI_API_KEY = "local-test";
const { write, db } = await import("../server/db.ts");
const { start } = await import("../server/game.ts");
const { guide } = await import("../server/nova.ts");
test("NOVA handles provider errors and filters unsafe replies without sending account identifiers", async (t) => {
  const uid = write(
    "insert into players(handle,hash) values('secretNickname','test')",
  );
  start(uid, 1, 0);
  const mock = t.mock.method(globalThis, "fetch", async () => {
    throw Error("offline");
  });
  assert.equal((await guide(uid, "Hint")).source, "Built-in guide");
  assert(
    !String(mock.mock.calls[0].arguments[1].body).includes("secretNickname"),
  );
  for (const text of [
    "",
    "https://example.invalid",
    "What could be delayed?",
  ]) {
    mock.mock.mockImplementation(async () =>
      Response.json({ candidates: [{ content: { parts: [{ text }] } }] }),
    );
    assert.equal(
      (await guide(uid, "Reflect")).source,
      text.startsWith("What") ? "Gemini" : "Built-in guide",
    );
  }
  db.close();
});
