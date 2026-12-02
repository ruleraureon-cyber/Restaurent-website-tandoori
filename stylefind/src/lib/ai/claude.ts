/*
 * Thin wrapper around the Anthropic SDK. AI is optional: every caller must work without it.
 * Server-side refusal fallbacks are enabled ("default" routing) so a declined request is retried
 * on a fallback model inside the same call.
 */
import Anthropic from "@anthropic-ai/sdk";
import { env } from "../env";

let client: Anthropic | null = null;
export function claude(): Anthropic | null {
  if (!env.anthropicKey) return null;
  client ??= new Anthropic({ apiKey: env.anthropicKey, timeout: 20_000, maxRetries: 1 });
  return client;
}

/** Single-turn text completion. Returns null when AI is not configured, refuses, or fails. */
export async function complete(system: string, user: string, maxTokens = 1024): Promise<string | null> {
  const c = claude();
  if (!c) return null;
  try {
    const res = await c.beta.messages.create({
      model: env.anthropicModel,
      max_tokens: maxTokens,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system,
      messages: [{ role: "user", content: user }],
    } as Parameters<typeof c.beta.messages.create>[0]);
    if ((res as { stop_reason?: string }).stop_reason === "refusal") return null;
    const text = (res as { content: { type: string; text?: string }[] }).content
      .filter((b) => b.type === "text").map((b) => b.text ?? "").join("").trim();
    return text || null;
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) console.warn("[ai] rate limited");
    else if (e instanceof Anthropic.APIError) console.warn(`[ai] API error ${e.status}`);
    else console.warn("[ai] request failed", (e as Error).message);
    return null;
  }
}

/** Single-turn request with one image. Returns the text reply, or null when AI is unavailable/refuses. */
export async function completeWithImage(system: string, text: string, image: { base64: string; mediaType: "image/jpeg" | "image/png" | "image/webp" }, maxTokens = 600): Promise<string | null> {
  const c = claude();
  if (!c) return null;
  try {
    const res = await c.beta.messages.create({
      model: env.anthropicModel,
      max_tokens: maxTokens,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system,
      messages: [{ role: "user", content: [
        { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.base64 } },
        { type: "text", text },
      ] }],
    } as Parameters<typeof c.beta.messages.create>[0]);
    if ((res as { stop_reason?: string }).stop_reason === "refusal") return null;
    return (res as { content: { type: string; text?: string }[] }).content.filter((b) => b.type === "text").map((b) => b.text ?? "").join("").trim() || null;
  } catch (e) {
    if (e instanceof Anthropic.APIError) console.warn(`[ai] vision API error ${e.status}`);
    else console.warn("[ai] vision request failed", (e as Error).message);
    return null;
  }
}
