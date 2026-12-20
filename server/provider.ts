import { setTimeout as wait } from "node:timers/promises";
import { check, Invalid } from "./db.ts";
export const model = "nvidia/nemotron-3.5-super-vl-120b-a12b";
function credential() {
  if (process.env.NODE_ENV !== "production")
    return process.env.NVIDIA_API_KEY?.trim();
  // A production-only secret may already exist under Vercel's standard name.
  if (process.env.NVIDIA_PRODUCTION_API_KEY !== undefined)
    return process.env.NVIDIA_PRODUCTION_API_KEY.trim();
  if (
    process.env.VERCEL_ENV === "production" &&
    process.env.NVIDIA_USE_PROJECT_KEY === "true"
  )
    return process.env.NVIDIA_API_KEY?.trim();
}
export const configured = () => Boolean(credential());
let pending = 0;
export async function complete(
  prompt: string,
  image?: string,
  max_tokens = 1400,
  textRetry?: () => string,
) {
  const key = credential();
  check(key, "NVIDIA is not configured.");
  check(pending < 4, "NVIDIA is busy. Retry later.");
  pending++;
  try {
    const content = image
      ? [
          { type: "text", text: prompt },
          {
            type: "image_url",
            image_url: { url: "data:image/png;base64," + image },
          },
        ]
      : prompt;
    const url = "https://integrate.api.nvidia.com/v1/chat/completions";
    const options: RequestInit = {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(30000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content }],
        temperature: 0.4,
        max_tokens,
        stream: false,
        chat_template_kwargs: { enable_thinking: false },
      }),
    };
    let response = await fetch(url, options);
    // One retry for transient service failures, within the same 30-second deadline.
    if (response.status === 503) {
      const delay = Number(response.headers.get("Retry-After") ?? "2");
      if (Number.isFinite(delay) && delay >= 0 && delay <= 5) {
        await response.body?.cancel();
        await wait(delay * 1000, undefined, { signal: options.signal! });
        if (image && textRetry) {
          const payload = JSON.parse(String(options.body));
          payload.messages = [{ role: "user", content: textRetry() }];
          options.body = JSON.stringify(payload);
        }
        response = await fetch(url, options);
      }
    }
    if (!response.ok) {
      if (response.status === 429)
        throw new Invalid("NVIDIA is busy. Retry later.");
      if ([401, 403].includes(response.status))
        throw new Invalid(
          "NVIDIA denied access. Check the server key and permissions.",
        );
      throw new Invalid(
        "NVIDIA could not serve this model. Check model availability.",
      );
    }
    const body = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = body.choices?.[0]?.message?.content;
    check(
      typeof raw === "string" && raw.length <= 12000 && raw.trim(),
      "NVIDIA returned an empty or invalid response.",
    );
    return raw
      .trim()
      .replace(/^\x60{3}(?:json)?\s*/i, "")
      .replace(/\x60{3}$/, "");
  } catch (e) {
    if (e instanceof Invalid) throw e;
    throw new Invalid(
      "NVIDIA could not be reached. Check connectivity and retry.",
    );
  } finally {
    pending--;
  }
}
