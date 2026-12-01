import { z } from "zod";
import { handle, json, limit, parseBody, HttpError } from "@/lib/api";
import { createUser, startSession } from "@/lib/auth";
import { one } from "@/lib/db";
import { emailSchema, passwordSchema } from "@/lib/validation";

const schema = z.object({ email: emailSchema, password: passwordSchema, displayName: z.string().trim().max(80).optional(), acceptTerms: z.literal(true, { message: "Please accept the terms" }) });

export const POST = handle(async (req) => {
  limit(req, "signup", 5, 60 * 60_000);
  const b = await parseBody(req, schema);
  if (await one("SELECT 1 FROM users WHERE email=$1", [b.email])) throw new HttpError(409, "An account with that email already exists.");
  const id = await createUser(b.email, b.password, "customer", b.displayName);
  await startSession(id);
  return json({ ok: true, next: "/account" }, 201);
});
