import { write, one, check } from "./db.ts";
const handle = process.argv[2]?.toLowerCase();
check(
  handle && one("select 1 from players where handle=?", handle),
  "Register your account first.",
);
write("update players set role='Admin' where handle=?", handle);
