import type { IncomingMessage, ServerResponse } from "node:http";
import app from "./app.ts";

// A single Vercel function shares Express middleware across all API routes.
export default function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? "/", "https://local.invalid");
  const action =
    url.pathname === "/healthz"
      ? "healthz"
      : (url.pathname.match(/^\/api\/([a-zA-Z]+)$/)?.[1] ??
        url.searchParams.get("rqAction"));
  if (!action || !/^[a-zA-Z]+$/.test(action)) {
    res.writeHead(404);
    res.end();
    return;
  }
  req.url = "/api/" + action;
  return app(req, res);
}
