/* Helpers shared by route handlers: JSON responses, validation errors, CSRF origin check, rate limits. */
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { AuthError } from "./auth";
import { clientIp, rateLimit } from "./rate-limit";
import { env } from "./env";

export class HttpError extends Error {
  constructor(public status: number, msg: string, public extra?: Record<string, unknown>) { super(msg); }
}

export function json(data: unknown, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(data, { status, headers });
}

/** Mutating requests must come from our own origin (defence in depth on top of SameSite cookies). */
export function assertSameOrigin(req: Request) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser clients (curl, server-to-server) carry no cookies cross-site
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let ok = false;
  try { ok = new URL(origin).host === host || origin === new URL(env.appUrl).origin; } catch { ok = false; }
  if (!ok) throw new HttpError(403, "Cross-origin request refused");
}

export function limit(req: Request, bucket: string, max: number, windowMs = 60_000) {
  const r = rateLimit(`${bucket}:${clientIp(req.headers)}`, max, windowMs);
  if (!r.ok) throw new HttpError(429, "Too many requests. Please wait a moment.", { retryAfter: r.retryAfter });
}

export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) raw = await req.json().catch(() => { throw new HttpError(400, "Invalid JSON"); });
  else if (ct.includes("form")) raw = Object.fromEntries((await req.formData()).entries());
  else throw new HttpError(415, "Unsupported content type");
  return schema.parse(raw);
}

export function handle<A extends unknown[]>(fn: (req: Request, ...args: A) => Promise<Response>) {
  return async (req: Request, ...args: A): Promise<Response> => {
    try {
      assertSameOrigin(req);
      return await fn(req, ...args);
    } catch (e) {
      if (e instanceof ZodError) {
        return json({ error: "Please check the highlighted fields.", fields: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, 400);
      }
      if (e instanceof AuthError) return json({ error: e.message }, e.status);
      if (e instanceof HttpError) return json({ error: e.message, ...e.extra }, e.status, e.status === 429 ? { "Retry-After": String(e.extra?.retryAfter ?? 60) } : undefined);
      const code = (e as { code?: string }).code;
      if (code === "23505") return json({ error: "That already exists." }, 409);
      console.error("[api] unhandled", e);
      return json({ error: "Something went wrong on our side." }, 500);
    }
  };
}
