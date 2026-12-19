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
const app = express(),
  origin = process.env.APP_ORIGIN?.replace(/\/$/, ""),
  secure = !!origin?.startsWith("https://");
if (origin && new URL(origin).origin !== origin)
  throw Error("APP_ORIGIN must be an origin without a path.");
if (process.env.NODE_ENV === "production" && !secure)
  throw Error("Set APP_ORIGIN to your public HTTPS origin.");
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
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
app.get("/healthz", (_req, res) => {
  one("select id from missions limit 1");
  res.set("Cache-Control", "no-store").json({ status: "ok" });
});
app.use(
  "/assets",
  express.static("dist/assets", { immutable: true, maxAge: "1y" }),
);
app.use(express.static("dist"));
const limit = (n: number) =>
  rateLimit({
    windowMs: 60000,
    limit: n,
    message: { error: "Take a short break and retry in a minute." },
  });
app.use("/api/draft", limit(5));
app.use("/api/practice", limit(60));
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
  const row = one("select * from players where handle=?", handle);
  const salt = row?.hash.split(":")[0] || code();
  const hash = (
    (await promisify(scrypt)(password, salt, 64)) as Buffer
  ).toString("hex");
  if (register) {
    const p = profile.parse(b);
    check(
      !one("select id from players where handle=?", handle),
      "Choose another player name.",
    );
    return write(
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
function action(uid: number, a: string, b: any) {
  const p = player(uid),
    t = team(uid),
    r = recent(uid);
  switch (a) {
    case "state":
      break;
    case "profile": {
      const v = profile.parse(b);
      write(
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
      write(
        "update players set startup=? where id=?",
        JSON.stringify(data),
        uid,
      );
      break;
    }
    case "start":
      start(uid, id.parse(b.id), id.optional().parse(b.eid) || 0);
      break;
    case "choose":
      decide(
        uid,
        id.parse(b.id),
        z.int().parse(b.step),
        z.int().parse(b.index),
      );
      break;
    case "dismiss":
      check(r && r.id === b.id);
      if (!r.ended && r.tid) {
        write("update roster set dismissed=1 where rid=?", r.id);
        for (const x of all("select uid from roster where rid=?", r.id))
          notify(x.uid, "Crew round closed by " + p.handle);
      } else
        write("update roster set dismissed=1 where rid=? and uid=?", r.id, uid);
      break;
    case "reflect":
      check(r?.ended && r.id === b.id);
      write(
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
          ? write(
              "insert into teams(name,code) values(?,?)",
              short.parse(b.name),
              code(),
            )
          : one("select id from teams where code=?", key.parse(b.code))?.id;
      check(
        tid &&
          one("select count(*) n from members where tid=? and active", tid).n <
            4,
        "Invalid invitation or crew full.",
      );
      check(
        !one(
          "select 1 from runs join roster on rid=id where tid=? and not ended and not dismissed",
          tid,
        ),
        "Crew currently playing.",
      );
      write("insert or replace into members values(?,?,1)", uid, tid);
      break;
    }
    case "leave":
      check(!r?.tid || r.ended, "Close the mission first.");
      write("update members set active=0 where uid=?", uid);
      break;
    case "pool": {
      const amount = z.int().min(-1000).max(1000).parse(b.amount);
      check(
        t && amount && t.pool + amount >= 0 && p.money - amount >= 0,
        "Insufficient balance.",
      );
      write("update teams set pool=pool+? where id=?", amount, t.id);
      write("update players set money=money-? where id=?", amount, uid);
      break;
    }
    case "enroll":
      enroll(uid, key.parse(b.code));
      break;
    case "scan": {
      const qr = one(
        "select mid from qr join missions on mid=id where code=? and published and not deleted",
        key.parse(b.code),
      );
      check(qr, "Unknown campus code.");
      write("insert or ignore into unlocks values(?,?)", uid, qr.mid);
      notify(uid, "Campus unlock • Mission " + qr.mid);
      break;
    }
    case "report":
      write(
        "insert into reports(uid,detail) values(?,?)",
        uid,
        z.string().trim().min(3).max(500).parse(b.detail),
      );
      break;
    case "clear":
      write("delete from inbox where uid=?", uid);
      break;
    case "board":
      return board(
        uid,
        short.parse(b.kind),
        b.eid == null ? 0 : id.parse(b.eid),
      );
    default:
      check(p.role !== "Student", "Staff access required.");
      return manage(uid, p.role === "Admin", a, b) ?? { ok: true };
  }
  return state(uid);
}
app.post("/api/:action", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const base = origin || "http://" + req.get("host");
  check(
    req.is("application/json") &&
      (!req.get("origin") || req.get("origin") === base),
    "Invalid request origin.",
  );
  const a = req.params.action,
    b = z.record(z.string(), z.unknown()).parse(req.body);
  const token = digest(
    req.headers.cookie?.match(/(?:^|; *)rq=([a-f0-9]+)/)?.[1] || "",
  );
  const uid = one(
    "select uid from sessions join players on uid=id where token=? and expires>? and not disabled",
    token,
    Date.now(),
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
    write("delete from sessions where expires<? or token=?", Date.now(), token);
    write(
      "insert into sessions values(?,?,?)",
      digest(secret),
      id,
      Date.now() + 604800000,
    );
    res.cookie("rq", secret, { ...cookie, maxAge: 604800000 }).json(state(id));
    return;
  }
  if (a === "logout") {
    write("delete from sessions where token=?", token);
    res.clearCookie("rq", cookie).json(state(0));
    return;
  }
  if (a === "state") {
    res.json(state(uid || 0));
    return;
  }
  if (a === "preview") {
    const m = JSON.parse(
      one(
        "select data from missions where id=? and published and not deleted",
        id.parse(b.id),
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
    const p = player(uid);
    res.json(await practice(b, p.mode, p.career));
    return;
  }
  if (a === "draft") {
    check(player(uid)?.role === "Admin", "Admin access required.");
    res.json(await generateDraft(b));
    return;
  }
  if (a === "image") {
    check(
      player(uid).role === "Admin" &&
        one("select 1 from qr where code=?", key.parse(b.code)),
    );
    res.json({
      src: await QRCode.toDataURL(base + "/?campus=" + b.code, { width: 350 }),
    });
    return;
  }
  res.json(transaction(() => action(uid, a, b)));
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
const server = app.listen(
  Number(process.env.PORT || 3000),
  process.env.HOST || "127.0.0.1",
);

for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => {
    server.close(() => {
      db.close();
    });
    setTimeout(() => server.closeAllConnections(), 10000).unref();
  });
