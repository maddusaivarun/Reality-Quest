import { objective } from "./objective.ts";
import { practice } from "./practice.ts";
import { generateDraft } from "./nvidia.ts";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import QRCode from "qrcode";
import { z } from "zod";
import {
  db,
  init,
  all,
  one,
  write,
  transaction,
  team,
  player,
  code,
  check,
  Invalid,
  notify,
} from "./db.ts";
import { state, recent, start, decide } from "./game.ts";
import { manage, enroll, board } from "./manage.ts";
import { modes, reasons, careers } from "../shared.ts";
const onVercel = process.env.VERCEL === "1" && process.env.NODE_ENV !== "test";
const app = express(),
  origin = process.env.APP_ORIGIN?.replace(/\/$/, ""),
  secure = onVercel || !!origin?.startsWith("https://");
if (origin && new URL(origin).origin !== origin)
  throw Error("APP_ORIGIN must be an origin without a path.");
if (process.env.NODE_ENV === "production" && !secure)
  throw Error("Set APP_ORIGIN to your public HTTPS origin.");
if (onVercel || process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "upgrade-insecure-requests": secure ? [] : null,
        "script-src": ["'self'"],
        "frame-ancestors": ["'none'"],
      },
    },
    strictTransportSecurity: secure ? undefined : false,
  }),
);
app.get(["/healthz", "/api/healthz"], async (_req, res) => {
  if (!db && onVercel) {
    res
      .set("Cache-Control", "no-store")
      .json({ status: "solo", sharedStorage: false });
    return;
  }
  await init();
  await one("select id from missions limit 1");
  res.set("Cache-Control", "no-store").json({ status: "ok" });
});
if (!onVercel)
  app.use(
    "/assets",
    express.static("dist/assets", { immutable: true, maxAge: "1y" }),
  );
if (!onVercel) app.use(express.static("dist"));
const limit = (n: number) =>
  rateLimit({
    windowMs: 60000,
    limit: n,
    message: { error: "Take a short break and retry in a minute." },
  });
app.use("/api/objective", limit(10));
app.use("/api/draft", limit(5));
app.use("/api/practice", limit(db ? 60 : 18));
app.use("/api", limit(1200), express.json({ limit: "32kb" }));
app.use(["/api/login", "/api/register"], limit(30));
const id = z.int().positive(),
  short = z.string().trim().min(1).max(80),
  key = z.string().regex(/^[a-f0-9]{16}$/);
const profile = z.object({
  avatar: z.enum(["🦊", "🐼", "🐯", "🐸", "🐙", "🦉"]),
  mode: z.enum(modes),
  career: z.enum(careers),
});
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
async function auth(register: boolean, b: any) {
  const handle = z
    .string()
    .regex(/^[a-zA-Z0-9_]{3,24}$/)
    .parse(b.handle)
    .toLowerCase();
  const password = z.string().min(10).max(128).parse(b.password);
  const row = await one("select * from players where handle=?", handle);
  const salt = row?.hash.split(":")[0] || code();
  const hash = (
    (await promisify(scrypt)(password, salt, 64)) as Buffer
  ).toString("hex");
  if (register) {
    const p = profile.parse(b);
    check(
      !(await one("select id from players where handle=?", handle)),
      "Choose another player name.",
    );
    return await write(
      "insert into players(handle,hash,avatar,mode,career) values(?,?,?,?,?)",
      handle,
      salt + ":" + hash,
      p.avatar,
      p.mode,
      p.career,
    );
  }
  check(
    row &&
      !row.disabled &&
      timingSafeEqual(Buffer.from(row.hash), Buffer.from(salt + ":" + hash)),
    "Check your name and password.",
  );
  return row.id;
}
async function action(uid: number, a: string, b: any) {
  const p = await player(uid);
  check(p, "Session expired.");
  const t = ["create", "join", "pool"].includes(a) ? await team(uid) : null,
    r = ["leave", "dismiss", "reflect"].includes(a) ? await recent(uid) : null;
  switch (a) {
    case "state":
      break;
    case "profile": {
      const v = profile.parse(b);
      await write(
        "update players set avatar=?,mode=?,career=?,public=?,alerts=? where id=?",
        v.avatar,
        v.mode,
        v.career,
        +z.boolean().parse(b.public),
        +z.boolean().parse(b.alerts),
        uid,
      );
      break;
    }
    case "startup": {
      const data = z.array(short).length(8).parse(b.data);
      check(/^\d{1,7}$/.test(data[5]), "Use a whole number for price.");
      await write(
        "update players set startup=? where id=?",
        JSON.stringify(data),
        uid,
      );
      break;
    }
    case "start":
      await start(uid, id.parse(b.id), id.optional().parse(b.eid) || 0);
      break;
    case "choose":
      await decide(
        uid,
        id.parse(b.id),
        z.int().parse(b.step),
        z.int().parse(b.index),
      );
      break;
    case "dismiss":
      check(r && r.id === b.id);
      if (!r.ended && r.tid) {
        await write("update roster set dismissed=1 where rid=?", r.id);
        for (const x of await all("select uid from roster where rid=?", r.id))
          await notify(x.uid, "Crew round closed by " + p.handle);
      } else
        await write(
          "update roster set dismissed=1 where rid=? and uid=?",
          r.id,
          uid,
        );
      break;
    case "reflect":
      check(r?.ended && r.id === b.id);
      await write(
        "insert or replace into reflections values(?,?,?,?)",
        uid,
        r.id,
        z.enum(reasons).parse(b.reason),
        z.string().max(500).parse(b.note),
      );
      break;
    case "create":
    case "join": {
      check(!t, "Leave the current team first.");
      const tid =
        a === "create"
          ? await write(
              "insert into teams(name,code) values(?,?)",
              short.parse(b.name),
              code(),
            )
          : (await one("select id from teams where code=?", key.parse(b.code)))
              ?.id;
      check(
        tid &&
          (
            await one(
              "select count(*) n from members where tid=? and active",
              tid,
            )
          ).n < 4,
        "Invalid invitation or crew full.",
      );
      check(
        !(await one(
          "select 1 from runs join roster on rid=id where tid=? and not ended and not dismissed",
          tid,
        )),
        "Crew currently playing.",
      );
      await write("insert or replace into members values(?,?,1)", uid, tid);
      break;
    }
    case "leave":
      check(!r?.tid || r.ended, "Close the mission first.");
      await write("update members set active=0 where uid=?", uid);
      break;
    case "pool": {
      const amount = z.int().min(-1000).max(1000).parse(b.amount);
      check(
        t && amount && t.pool + amount >= 0 && p.money - amount >= 0,
        "Insufficient balance.",
      );
      await write("update teams set pool=pool+? where id=?", amount, t.id);
      await write("update players set money=money-? where id=?", amount, uid);
      break;
    }
    case "enroll":
      await enroll(uid, key.parse(b.code));
      break;
    case "scan": {
      const qr = await one(
        "select mid from qr join missions on mid=id where code=? and published and not deleted",
        key.parse(b.code),
      );
      check(qr, "Unknown campus code.");
      await write("insert or ignore into unlocks values(?,?)", uid, qr.mid);
      await notify(uid, "Campus unlock • Mission " + qr.mid);
      break;
    }
    case "report":
      await write(
        "insert into reports(uid,detail) values(?,?)",
        uid,
        z.string().trim().min(3).max(500).parse(b.detail),
      );
      break;
    case "clear":
      await write("delete from inbox where uid=?", uid);
      break;
    case "board":
      return await board(
        uid,
        short.parse(b.kind),
        b.eid == null ? 0 : id.parse(b.eid),
      );
    default:
      check(p.role !== "Student", "Staff access required.");
      return (await manage(uid, p.role === "Admin", a, b)) ?? { ok: true };
  }
  return null;
}
app.post("/api/:action", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const base = origin || (onVercel ? "https://" : "http://") + req.get("host");
  check(
    req.is("application/json") &&
      (!req.get("origin") || req.get("origin") === base),
    "Invalid request origin.",
  );
  const a = req.params.action,
    b = z.record(z.string(), z.unknown()).parse(req.body);
  if (a === "objective" && !db && onVercel) {
    res.json(await objective(b));
    return;
  }
  if (!db && onVercel) {
    if (a === "state") {
      res.json({ deviceOnly: true });
      return;
    }
    if (a === "practice") {
      res.json(
        await practice(
          b,
          z.enum(modes).parse(b.mode),
          z.enum(careers).parse(b.career),
        ),
      );
      return;
    }
  }
  const token = digest(
    req.headers.cookie?.match(/(?:^|; *)rq=([a-f0-9]+)/)?.[1] || "",
  );
  const uid = (
    await one(
      "select uid from sessions join players on uid=id where token=? and expires>? and not disabled",
      token,
      Date.now(),
    )
  )?.uid;
  const cookie = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
  };
  if (a === "register" || a === "login") {
    const id = await auth(a === "register", b),
      secret = randomBytes(32).toString("hex");
    await write(
      "delete from sessions where expires<? or token=?",
      Date.now(),
      token,
    );
    await write(
      "insert into sessions values(?,?,?)",
      digest(secret),
      id,
      Date.now() + 604800000,
    );
    res
      .cookie("rq", secret, { ...cookie, maxAge: 604800000 })
      .json(await state(id));
    return;
  }
  if (a === "logout") {
    await write("delete from sessions where token=?", token);
    res.clearCookie("rq", cookie).json(await state(0));
    return;
  }
  if (a === "state") {
    res.json(await state(uid || 0));
    return;
  }
  if (a === "preview") {
    const m = JSON.parse(
      (
        await one(
          "select data from missions where id=? and published and not deleted",
          id.parse(b.id),
        )
      )?.data || "null",
    );
    check(m);
    res.json(m.choices);
    return;
  }
  if (!uid) {
    res.status(401).json({ error: "Sign in to continue." });
    return;
  }
  if (a === "practice") {
    const p = await player(uid);
    res.json(await practice(b, p.mode, p.career));
    return;
  }
  if (a === "draft") {
    check((await player(uid))?.role === "Admin", "Admin access required.");
    res.json(await generateDraft(b));
    return;
  }
  if (a === "image") {
    check(
      (await player(uid)).role === "Admin" &&
        (await one("select 1 from qr where code=?", key.parse(b.code))),
    );
    res.json({
      src: await QRCode.toDataURL(base + "/?campus=" + b.code, { width: 350 }),
    });
    return;
  }
  const result = ["board", "panel"].includes(a)
    ? await action(uid, a, b)
    : await transaction(() => action(uid, a, b));
  res.json(result ?? (await state(uid)));
});
app.use(((e, req, res, next) => {
  const known =
    e instanceof Invalid || e instanceof z.ZodError || e instanceof SyntaxError;
  if (!known) console.error("Request failed", e.code || e.name);
  res.status(known ? 400 : 500).json({
    error:
      e instanceof Invalid
        ? e.message
        : known
          ? "Check the form fields and try again."
          : "Could not complete that request. Try again.",
  });
}) as express.ErrorRequestHandler);

export default app;
