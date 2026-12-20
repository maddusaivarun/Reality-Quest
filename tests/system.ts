import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import { seeds } from "../server/content.ts";
const dir = mkdtempSync(join(tmpdir(), "rq-"));
const env = {
  ...process.env,
  PORT: "3785",
  HOST: "127.0.0.1",
  NODE_ENV: "test",
  NVIDIA_API_KEY: "",
  APP_ORIGIN: "",
  DB_PATH: join(dir, "game.sqlite"),
};
const boot = async () => {
  const p = spawn(process.execPath, ["server/index.ts"], {
    env,
    stdio: "inherit",
  });
  for (let i = 0; i < 100 && p.exitCode === null; i++) {
    const ready = await fetch("http://127.0.0.1:3785/healthz").catch(
      () => undefined,
    );
    if (ready?.ok) {
      await ready.text();
      return p;
    }
    await sleep(100);
  }
  p.kill();
  throw Error("Test server failed to become healthy");
};
function account(handle: string) {
  let cookie = "";
  const data = {
    handle,
    password: "local-test-only",
    avatar: "🦊",
    mode: "School",
    career: "Designer",
    role: "Admin",
  };
  return async (action: string, body: any = {}, fail = false) => {
    const r = await fetch("http://127.0.0.1:3785/api/" + action, {
      method: "POST",
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify(
        ["register", "login"].includes(action) ? { ...data, ...body } : body,
      ),
    });
    const x: any = await r.json();
    assert.equal(r.ok, !fail, action + " " + JSON.stringify(x.error));
    if (r.headers.has("set-cookie"))
      cookie = r.headers.get("set-cookie")!.split(";")[0];
    return x;
  };
}
test("30 original scenarios and valid branches", () => {
  assert.equal(seeds.length, 30);
  for (const m of seeds) {
    assert(m.story && m.twist);
    for (const c of [...m.choices, ...m.responses])
      assert(c.label && c.result && c.skill);
  }
  assert.equal(seeds.filter((x) => x.clues.length).length, 5);
});
test("persistent HTTP journeys", async (t) => {
  let child = await boot();
  const a = account("river"),
    b = account("moon"),
    c = account("leaf");
  let rid = 0;
  try {
    await t.test("auth, role escalation and locked missions", async () => {
      await a("panel", {}, true);
      await a(
        "draft",
        { zone: "Campus", difficulty: "School", category: "Teamwork" },
        true,
      );
      await a("register", { password: "bad" }, true);
      assert.equal((await a("register")).p.role, "Student");
      await a("register", {}, true);
      await a("panel", {}, true);
      await a(
        "draft",
        { zone: "Campus", difficulty: "School", category: "Teamwork" },
        true,
      );
      await a("start", { id: 2 }, true);
      await b("register");
      await c("register");
      await a("logout");
      await a("start", { id: 1 }, true);
      await a("login", { password: "incorrect!" }, true);
      await a("login");
    });
    await t.test(
      "decision, duplicate prevention, restart and reflection",
      async () => {
        rid = (await a("start", { id: 1 })).run.id;
        await a("choose", { id: rid, step: 0, index: 9 }, true);
        await a("choose", { id: rid, step: 0, index: 0 });
        await a("choose", { id: rid, step: 0, index: 0 }, true);
        child.kill();
        await sleep(200);
        child = await boot();
        const s = await a("state");
        assert.equal(s.run.options.length, 3);
        assert.equal(s.p.energy, 88);
        const end = await a("choose", { id: rid, step: 1, index: 2 });
        assert.equal(end.p.xp, 120);
        assert(end.badges.includes("First Mission"));
        assert(end.list.every((x: any) => !x.locked));
        await a("reflect", { id: rid, reason: "Team", note: "Plan together" });
        await a("dismiss", { id: rid });
        assert.equal((await a("state")).history[0].reason, "Team");
        await a("profile", {
          mode: "College",
          career: "Designer",
          avatar: "🐸",
          public: true,
          alerts: false,
        });
        assert.equal((await a("board", { kind: "XP" }))[0].score, 120);
      },
    );
    await t.test(
      "admin, moderation, QR, draft publishing and events",
      async () => {
        execFileSync(process.execPath, ["server/admin.ts", "river"], { env });
        await a("role", { id: 3, role: "Teacher" });
        await c("login");
        await c("save", {}, true);
        await b("report", { detail: "help needed" });
        await a("resolve", { id: 1 });
        await a("save", { data: {} }, true);
        await a("save", { data: seeds[1] });
        await a("publish", { id: 31 });
        await a("save", { id: 31, data: seeds[4] });
        await a("delete", { id: 31 });
        await a("qr", { id: 3 });
        const code = (await a("panel")).qr[0].code;
        assert((await a("image", { code })).src.startsWith("data:image/png"));
        await b("scan", { code: "bad" }, true);
        assert(!(await b("scan", { code })).list[2].locked);
        const data = {
          name: "Fest",
          description: "School contest",
          start: new Date(Date.now() - 5000).toISOString(),
          end: new Date(Date.now() + 60000).toISOString(),
          mode: "Solo",
          difficulty: "School",
          capacity: 1,
          size: 1,
          missions: [1],
        };
        await c("createEvent", { data });
        const invite = (await c("panel")).events[0].code;
        await b("enroll", { code: invite });
        await a("enroll", { code: invite }, true);
        const id = (await b("start", { id: 1, eid: 1 })).run.id;
        await b("choose", { id, step: 0, index: 1 });
        await b("choose", { id, step: 1, index: 0 });
        assert.equal((await c("panel")).events[0].people[0].done, 1);
        await b("board", { kind: "XP", eid: 1 });
      },
    );
    await t.test(
      "team resources, private clues, tie and joint completion",
      async () => {
        const code = (await a("create", { name: "Orion" })).team.code;
        await b("join", { code });
        await a("pool", { amount: 100 });
        assert.equal((await b("pool", { amount: -100 })).team.pool, 0);
        const x = (await a("start", { id: 26 })).run,
          y = (await b("state")).run;
        assert.notEqual(x.clue, y.clue);
        const id = x.id;
        await a("choose", { id, step: 0, index: -1 });
        assert.deepEqual((await b("state")).run.shared, [x.clue]);
        await a("choose", { id, step: 0, index: 0 });
        assert.equal(
          (await b("choose", { id, step: 0, index: 1 })).run.step,
          0,
        );
        await b("choose", { id, step: 0, index: 0 });
        await b("choose", { id, step: 1, index: 0 });
        assert(
          (await a("choose", { id, step: 1, index: 0 })).badges.includes(
            "Team Player",
          ),
        );
        assert((await b("state")).badges.includes("Team Player"));
        await b("leave");
      },
    );

    await t.test(
      "health, request origin, blocked dependency cycles and unpublished missions",
      async () => {
        assert.equal(
          (await fetch("http://127.0.0.1:3785/healthz")).status,
          200,
        );
        const rejected = await fetch("http://127.0.0.1:3785/api/state", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "https://untrusted.invalid",
          },
          body: "{}",
        });
        assert.equal(rejected.status, 400);
        await a("save", { id: 1, data: { ...seeds[0], requires: 2 } }, true);
        await a("save", { id: 2, data: { ...seeds[1], requires: 3 } });
        await a("save", { id: 3, data: { ...seeds[2], requires: 2 } }, true);
        await a("publish", { id: 3 }, true);
        await a("save", { id: 2, data: seeds[1] });
        await a("start", { id: 31 }, true);
      },
    );
    await t.test(
      "replays cannot duplicate credits or practiced skills",
      async () => {
        const before = await a("state");
        for (let i = 0; i < 2; i++) {
          const id = (await a("start", { id: 1 })).run.id;
          await a("choose", { id, step: 0, index: 0 });
          const after = await a("choose", { id, step: 1, index: 2 });
          assert.equal(after.p.xp, before.p.xp);
          assert.equal(after.run.log[1].xp, 0);
          assert.deepEqual(after.skills, before.skills);
        }
      },
    );
    await t.test(
      "play all 30 missions including every crew scenario",
      async () => {
        const data = [
          "Coast",
          "Waste",
          "Clubs",
          "Refills",
          "Sales",
          "40",
          "Duo",
          "Flyers",
        ];
        await a("startup", { data });
        await b("startup", { data });
        await b("join", { code: (await a("state")).team.code });
        for (const [i, m] of seeds.entries()) {
          const id = (await a("start", { id: i + 1 })).run.id;
          for (let step = 0; step < 2; step++) {
            const choice = { id, step, index: (i + step) % 2 };
            if (m.clues.length) await b("choose", choice);
            const result = await a("choose", choice);
            assert.equal(result.run.step, step + 1);
            if (step === 1) assert(result.run.ended);
          }
        }
        const summary = await a("state");
        assert(summary.list.every((m: any) => m.done));
        assert(summary.badges.includes("Mission Master"));
        for (const kind of [
          "XP",
          "Missions",
          "Teamwork",
          "Problem solving",
          "Innovation",
          "Truth Hunter",
        ])
          assert((await a("board", { kind })).length);
      },
    );
    await t.test(
      "online SQLite backup reopens with player progress",
      async () => {
        const file = join(dir, "restore.sqlite");
        execFileSync(process.execPath, ["server/backup.ts", file], { env });
        const restored = new DatabaseSync(file, { readOnly: true });
        try {
          assert.equal(
            restored
              .prepare("select xp from players where handle='river'")
              .get()?.xp,
            (await a("state")).p.xp,
          );
          assert.equal(
            restored.prepare("pragma foreign_key_check").all().length,
            0,
          );
        } finally {
          restored.close();
        }
      },
    );
  } finally {
    child.kill();
    rmSync(dir, { recursive: true, force: true });
  }
});
