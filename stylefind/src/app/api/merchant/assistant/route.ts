import { z } from "zod";
import { handle, json, limit, parseBody, HttpError } from "@/lib/api";
import { merchantContext } from "@/lib/merchant-context";
import { env } from "@/lib/env";
import { askAssistant, draftDescription } from "@/lib/ai/merchant-assistant";

const schema = z.object({ mode: z.enum(["ask", "draft_description"]), text: z.string().trim().max(1000).default("") });
export const POST = handle(async (req) => {
  limit(req, "assistant", 20, 60 * 60_000);
  const { merchant } = await merchantContext();
  if (!env.anthropicKey) throw new HttpError(503, "The AI assistant isn't configured on this environment (ANTHROPIC_API_KEY missing). The catalogue health checks on this page still work.");
  const b = await parseBody(req, schema);
  if (b.mode === "ask" && !b.text) throw new HttpError(400, "Type a question.");
  const out = b.mode === "ask" ? await askAssistant(merchant.id, b.text) : await draftDescription(merchant.id, b.text);
  if (!out) throw new HttpError(502, "The assistant couldn't answer right now. Please try again.");
  return json({ ok: true, mode: b.mode, text: out });
});
