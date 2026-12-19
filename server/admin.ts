import { write, one, check } from "./db.ts";
const handle = process.argv[2]?.toLowerCase();
check(
  handle && (await one("select 1 from players where handle=?", handle)),
  "Register your account first.",
);
await write("update players set role='Admin' where handle=?", handle);
