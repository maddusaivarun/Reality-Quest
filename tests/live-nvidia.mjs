// Opt-in network smoke test. Uses up to four real NVIDIA requests and a disposable DB.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
if (!process.env.NVIDIA_API_KEY?.trim())
  throw Error("Set NVIDIA_API_KEY on the server before running this check.");
const dir = mkdtempSync(join(tmpdir(), "quest-smoke-"));
const env = {
  ...process.env,
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: "3967",
  TRUST_PROXY: "0",
  APP_ORIGIN: "",
  DB_PATH: join(dir, "test.sqlite"),
};
const base = "http://127.0.0.1:" + env.PORT;
const child = spawn(process.execPath, ["server/index.ts"], {
  env,
  stdio: "inherit",
});
const closed = once(child, "close");
let cookie = "";
async function api(action, data = {}) {
  const r = await fetch(base + "/api/" + action, {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(37000),
  });
  if (r.headers.has("set-cookie"))
    cookie = r.headers.get("set-cookie").split(";")[0];
  const out = await r.json();
  if (!r.ok) throw Error(action + ": " + out.error);
  assert(!JSON.stringify(out).includes(env.NVIDIA_API_KEY));
  return out;
}
try {
  for (let n = 0; n < 50; n++) {
    await wait(100);
    if (child.exitCode !== null) throw Error("Test server unavailable");
    if (
      await fetch(base + "/healthz")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
  }
  const handle = "smoke" + randomBytes(5).toString("hex");
  await api("register", {
    handle,
    password: randomBytes(20).toString("hex"),
    mode: "College",
    avatar: "🦊",
    career: "Designer",
  });
  execFileSync(process.execPath, ["server/admin.ts", handle], { env });
  assert.equal((await api("panel")).drafting, true);
  for (const kind of ["interview", "investor", "evidence"]) {
    const result = await api("practice", { kind, round: 1, answer: 1 });
    console.log(
      kind,
      result.source,
      result.level,
      result.reply.length,
      "characters",
    );
    if (result.source !== "NVIDIA Nemotron" || !result.reply)
      process.exitCode = 1;
  }
  const draft = await api("draft", {
    zone: "Campus",
    difficulty: "School",
    category: "Teamwork",
  });
  assert.equal(draft.choices.length, 2);
  assert.equal(draft.responses.length, 2);
  await api("save", { data: draft });
  const saved = (await api("panel")).missions.at(-1);
  assert.equal(saved.data.title, draft.title);
  assert.equal(saved.published, 0);
  console.log(
    "Admin draft validated and saved unpublished in disposable database.",
  );
} finally {
  child.kill();
  await closed;
  rmSync(dir, { recursive: true, force: true });
}
