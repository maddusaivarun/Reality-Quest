import {
  createClient,
  type InValue,
  type InStatement,
  type Transaction,
} from "@libsql/client";
import { AsyncLocalStorage } from "node:async_hooks";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { seeds } from "./content.ts";

export class Invalid extends Error {}
export function check(
  ok: unknown,
  msg = "Check the details and try again.",
): asserts ok {
  if (!ok) throw new Invalid(msg);
}
export const code = () => randomBytes(8).toString("hex");
const testing = process.env.NODE_ENV === "test";
const url = testing ? "" : process.env.TURSO_DATABASE_URL?.trim();
const token = testing ? "" : process.env.TURSO_AUTH_TOKEN?.trim();
const cloud = Boolean(url || token || (process.env.VERCEL === "1" && !testing));
const context = new AsyncLocalStorage<Transaction>();
export const db = cloud
  ? url && token && /^(libsql|https):\/\//.test(url)
    ? createClient({ url, authToken: token })
    : null
  : createClient({
      url: "file:" + (process.env.DB_PATH || "quest.sqlite"),
      concurrency: 1,
    });
let ready: Promise<void> | undefined;
export async function init() {
  if (!db)
    throw new Invalid(
      "Connect a Turso database and redeploy with TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.",
    );
  ready ??= initialize().catch((e) => {
    ready = undefined;
    throw e;
  });
  return ready;
}
async function initialize() {
  if (!db) throw Error("Missing database");
  const table = await db.execute(
    "select 1 from sqlite_master where type='table' and name='quest_schema_v1'",
  );
  if (table.rows.length) return;
  const schema = readFileSync(new URL("schema.sql", import.meta.url), "utf8")
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith("PRAGMA"));
  const statements: InStatement[] = [...schema];
  // Batch schema and seed writes atomically so overlapping cold starts cannot duplicate missions.
  for (const [i, m] of seeds.entries()) {
    statements.push(
      { sql: "insert or ignore into categories values(?)", args: [m.category] },
      {
        sql: "insert or ignore into missions(id,data) values(?,?)",
        args: [i + 1, JSON.stringify(m)],
      },
    );
  }
  statements.push(
    "create table if not exists quest_schema_v1(version integer primary key)",
  );
  await db.batch(statements, "write");
}
async function execute(sql: string, args: InValue[]) {
  await init();
  return (context.getStore() ?? db!).execute({ sql, args });
}
export const all = async (q: string, ...args: InValue[]) =>
  (await execute(q, args)).rows as Record<string, any>[];
export const one = async (q: string, ...args: InValue[]) =>
  (await all(q, ...args))[0];
export const write = async (q: string, ...args: InValue[]) =>
  Number((await execute(q, args)).lastInsertRowid ?? 0);
export async function transaction<T>(fn: () => Promise<T>): Promise<T> {
  await init();
  const tx = await db!.transaction("write");
  try {
    const result = await context.run(tx, fn);
    await tx.commit();
    return result;
  } catch (e) {
    if (!tx.closed) await tx.rollback();
    throw e;
  } finally {
    tx.close();
  }
}
export const player = (id: number) =>
  one(
    "select id,handle,mode,role,avatar,career,startup,money,energy,xp,reputation,public,alerts from players where id=? and disabled=0",
    id,
  );
export const team = (id: number) =>
  one(
    "select t.* from teams t join members on tid=t.id where uid=? and active",
    id,
  );
export const notify = (id: number, msg: string) =>
  write(
    "insert into inbox(uid,msg) select id,? from players where id=? and alerts",
    msg,
    id,
  );

// One network trip for a set of dependent writes on the current transaction.
export async function writeBatch(statements: InStatement[]) {
  const tx = context.getStore();
  if (!tx) throw Error("An active transaction is required");
  await tx.batch(statements);
}
export async function readBatch(statements: InStatement[]) {
  await init();
  const results = await db!.batch(statements, "read");
  return results.map((result) => result.rows as Record<string, any>[]);
}
