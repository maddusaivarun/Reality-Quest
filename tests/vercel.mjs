// Use a fresh libSQL test server on loopback. Never use a real account.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { readFileSync } from "node:fs";
const output = new URL("../.vercel/output/", import.meta.url);
const file = new URL("functions/api.func/server/handler.mjs", output);
const routes = JSON.parse(readFileSync(new URL("config.json", output))).routes;
const nativeFetch = globalThis.fetch;
process.env.TURSO_DATABASE_URL = "libsql://fixture.invalid";
process.env.TURSO_AUTH_TOKEN = "local-fixture";
process.env.APP_ORIGIN = "";
process.env.NVIDIA_API_KEY = "";
globalThis.fetch = async function (input, options) {
  const request = new Request(input, options);
  const u = new URL(request.url);
  assert.equal(u.hostname, "fixture.invalid");
  return nativeFetch("http://127.0.0.1:38080" + u.pathname + u.search, {
    method: request.method,
    headers: {
      "Content-Type": request.headers.get("content-type") || "application/json",
    },
    body: request.method === "GET" ? undefined : await request.arrayBuffer(),
  });
};
const first = (await import(file.href + "?one")).default;
const second = (await import(file.href + "?two")).default;
let instance = first;
const server = createServer((req, res) => {
  const route = routes.find((r) => r.dest && r.src && new RegExp(r.src).test(req.url));
  if (!route?.dest) throw Error("No matching deployment route");
  req.url = req.url.replace(new RegExp(route.src), route.dest);
  return instance(req, res);
}).listen(0, "127.0.0.1");
await once(server, "listening");
const host = "127.0.0.1:" + server.address().port;
function client(handle) {
  let cookie = "";
  return async (action, body = {}) => {
    const r = await nativeFetch("http://" + host + "/api/" + action, {
      method: "POST",
      headers: {
        cookie,
        origin: "https://" + host,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        action === "register"
          ? {
              handle,
              mode: "College",
              password: "test-local-only",
              avatar: "🐸",
              career: "Designer",
            }
          : body,
      ),
    });
    const data = await r.json();
    assert(r.ok, action + ": " + r.status + " " + data.error);
    if (r.headers.has("set-cookie")) {
      const header = r.headers.get("set-cookie");
      assert.match(header, /Secure/);
      assert.match(header, /HttpOnly/);
      cookie = header.split(";")[0];
    }
    return data;
  };
}
try {
  const health = await nativeFetch("http://" + host + "/healthz");
  assert.equal(health.status, 200, await health.text());
  const a = client("test_ada"),
    b = client("test_sol");
  for (const api of [a, b]) {
    assert.equal((await api("register")).list.length, 30);
    const id = (await api("start", { id: 1 })).run.id;
    await api("choose", { id, step: 0, index: 0 });
    instance = instance === first ? second : first;
    assert.equal((await api("state")).run.step, 1);
    const finished = await api("choose", { id, step: 1, index: 0 });
    assert.equal(finished.p.xp, 120);
  }
  const code = (await a("create", { name: "Solar" })).team.code;
  await b("join", { code });
  const id = (await a("start", { id: 26 })).run.id;
  for (const step of [0, 1]) {
    await a("choose", { id, step, index: 0 });
    instance = second;
    await b("choose", { id, step, index: 0 });
  }
  assert((await a("state")).badges.includes("Team Player"));
  console.log(
    "Vercel bundle passed health, cookies, two instances, progress, rewards and crew voting over HTTP libSQL.",
  );
} finally {
  server.close();
}
