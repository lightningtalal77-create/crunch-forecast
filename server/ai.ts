import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

export const MODEL = "claude-opus-5-5";

let client: Anthropic | null = null;

/**
 * Deployed servers need a key in the environment. Locally we let the SDK try, because it
 * can also use an `ant auth login` profile; if it finds nothing, aiError reports it.
 */
export function aiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) || !process.env.VERCEL;
}

function getClient(): Anthropic {
  client ??= new Anthropic({ timeout: 60_000, maxRetries: 1 });
  return client;
}

export class AiRefusal extends Error {}

/**
 * One structured-output call. Uses server-side refusal fallbacks so a false-positive
 * decline is retried on another model instead of failing the student's import.
 */
export async function structured<S extends z.ZodType>(
  schema: S,
  system: string,
  user: string,
  maxTokens = 8000,
): Promise<z.infer<S>> {
  const response = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: maxTokens,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(schema) },
    system,
    messages: [{ role: "user", content: user }],
  });
  if (response.stop_reason === "refusal") throw new AiRefusal("Declined");
  if (response.parsed_output == null) throw new Error("No structured output");
  return response.parsed_output as z.infer<S>;
}

/* ------------------------------ HTTP helpers ------------------------------ */

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

const hits = new Map<string, number[]>();

/**
 * Best-effort abuse limits for a public demo: same-origin requests only, a body size cap,
 * and a per-IP rate limit (per warm instance; serverless instances don't share memory).
 */
export async function guard(
  request: Request,
  maxBytes: number,
  perMinute = 8,
): Promise<{ ok: true; body: unknown } | { ok: false; response: Response }> {
  if (request.method !== "POST") return { ok: false, response: json({ error: "Method not allowed" }, 405) };

  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return { ok: false, response: json({ error: "Forbidden" }, 403) };
    } catch {
      return { ok: false, response: json({ error: "Forbidden" }, 403) };
    }
  }

  const ip = (request.headers.get("x-forwarded-for") ?? "local").split(",")[0]!.trim();
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= perMinute) {
    return { ok: false, response: json({ error: "Too many requests. Try again in a minute." }, 429) };
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > maxBytes) return { ok: false, response: json({ error: "That's too much text at once." }, 413) };
  const text = await request.text();
  if (text.length > maxBytes) return { ok: false, response: json({ error: "That's too much text at once." }, 413) };
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, response: json({ error: "Invalid JSON" }, 400) };
  }
}

export function aiError(err: unknown): Response {
  if (err instanceof AiRefusal) return json({ error: "ai_declined" }, 422);
  if (err instanceof Anthropic.RateLimitError) return json({ error: "ai_busy" }, 503);
  if (err instanceof Anthropic.AuthenticationError) return json({ error: "ai_unavailable" }, 503);
  if (err instanceof Anthropic.APIConnectionError) return json({ error: "ai_unreachable" }, 503);
  if (err instanceof Anthropic.APIError) return json({ error: "ai_failed" }, 502);
  // Thrown before any request when the SDK finds no credentials.
  if (err instanceof Error && /authentication|api key|credential/i.test(err.message)) {
    return json({ error: "ai_unavailable" }, 503);
  }
  return json({ error: "ai_failed" }, 500);
}
