import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { seeds } from "./content.ts";
export const db = new DatabaseSync(process.env.DB_PATH || "quest.sqlite");
db.exec(readFileSync(new URL("schema.sql", import.meta.url), "utf8"));
export const all = (q: string, ...a: SQLInputValue[]) =>
  db.prepare(q).all(...a) as Record<string, any>[];
export const one = (q: string, ...a: SQLInputValue[]) => all(q, ...a)[0];
export const write = (q: string, ...a: SQLInputValue[]) =>
  Number(db.prepare(q).run(...a).lastInsertRowid);
export const code = () => randomBytes(8).toString("hex");
export class Invalid extends Error {}
export function check(
  ok: unknown,
  msg = "Check the details and try again.",
): asserts ok {
  if (!ok) throw new Invalid(msg);
}
export function transaction<T>(fn: () => T) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
transaction(() => {
  if (!one("select id from missions limit 1"))
    for (const m of seeds) {
      write("insert or ignore into categories values(?)", m.category);
      write("insert into missions(data) values(?)", JSON.stringify(m));
    }
});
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
