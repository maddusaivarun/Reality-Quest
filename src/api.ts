import type { State } from "../shared";
export async function api<T = State>(
  a: string,
  body: unknown = {},
): Promise<T> {
  const r = await fetch("/api/" + a, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(
      a === "draft" || a === "practice" || a === "objective" ? 35000 : 12000,
    ),
  });
  const data = await r.json();
  if (r.status === 401) window.dispatchEvent(new Event("rq:signout"));
  if (!r.ok) throw Error(data.error || "Please retry.");
  return data;
}
export type Actions = {
  s: State;
  saving: boolean;
  go: (page: string) => void;
  send: (action: string, data?: unknown, page?: string) => Promise<boolean>;
  fail: (e: unknown) => void;
  play: (id: number, eid?: number) => void;
};
export const cash = (n: number) => "₹" + n.toLocaleString("en-IN");
export const values = (f: HTMLFormElement) =>
  Object.fromEntries(new FormData(f));
