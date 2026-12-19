import { backup, DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
const source = process.env.DB_PATH || "quest.sqlite";
const destination = process.argv[2];
if (!destination || existsSync(destination))
  throw Error("Pass a new backup file path.");
process.umask(0o077);
const db = new DatabaseSync(source, { readOnly: true });
try {
  await backup(db, destination);
} finally {
  db.close();
}
const copy = new DatabaseSync(destination, { readOnly: true });
try {
  if (copy.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok")
    throw Error("Backup failed verification.");
} finally {
  copy.close();
}
