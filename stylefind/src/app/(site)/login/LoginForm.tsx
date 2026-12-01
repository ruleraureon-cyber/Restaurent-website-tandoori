"use client";
import { JsonForm } from "@/components/JsonForm";
export function LoginForm() {
  return (
    <JsonForm action="/api/auth/login" redirect={(d) => d.next} submitLabel="Sign in" submitClass="btn btn-primary w-full" className="mt-6 grid gap-4">
      <div className="field"><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required className="input" /></div>
      <div className="field"><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required className="input" /></div>
    </JsonForm>
  );
}
