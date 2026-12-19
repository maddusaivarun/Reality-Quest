import { build } from "esbuild";
import { mkdir, cp, writeFile, rm } from "node:fs/promises";
const root = ".vercel/output";
const fn = root + "/functions/api.func";
await rm(root, { recursive: true, force: true });
await mkdir(fn + "/server", { recursive: true });
await mkdir(fn + "/public", { recursive: true });
await cp("dist", root + "/static", { recursive: true });
await cp("server/schema.sql", fn + "/server/schema.sql");
await cp("public/prize.png", fn + "/public/prize.png");
await build({
  entryPoints: ["server/handler.ts"],
  outfile: fn + "/server/handler.mjs",
  platform: "node",
  format: "esm",
  target: "node24",
  bundle: true,
  alias: { "@libsql/client": "@libsql/client/http" },
  define: {
    "process.env.VERCEL": '"1"',
    "process.env.NODE_ENV": '"production"',
  },
  banner: {
    js: 'import {createRequire as rqRequire} from "node:module";const require=rqRequire(import.meta.url);',
  },
});
const json = (path, data) => writeFile(path, JSON.stringify(data, null, 2));
await json(fn + "/.vc-config.json", {
  runtime: "nodejs24.x",
  handler: "server/handler.mjs",
  launcherType: "Nodejs",
  maxDuration: 60,
  shouldAddHelpers: false,
});
await json(root + "/config.json", {
  version: 3,
  routes: [
    { src: "^/api/([a-zA-Z]+)$", dest: "/api?rqAction=$1" },
    { src: "^/healthz$", dest: "/api?rqAction=healthz" },
    {
      src: "^/assets/.*",
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
      continue: true,
    },
    {
      src: "^/.*",
      headers: {
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "same-origin",
        "X-Frame-Options": "DENY",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
      },
      continue: true,
    },
    { src: "^/$", dest: "/index.html" },
    { handle: "filesystem" },
  ],
});
