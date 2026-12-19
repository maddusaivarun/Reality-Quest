import app from "./app.ts";
import { db } from "./db.ts";
const server = app.listen(
  Number(process.env.PORT || 3000),
  process.env.HOST || "127.0.0.1",
);

for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => {
    server.close(() => {
      db?.close();
    });
    setTimeout(() => server.closeAllConnections(), 10000).unref();
  });
