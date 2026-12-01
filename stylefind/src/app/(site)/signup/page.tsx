"use client";
import Link from "next/link";
import { JsonForm } from "@/components/JsonForm";
export default function Signup() {
  return (
    <div className="wrap grid min-h-[70dvh] place-items-center py-12">
      <div className="card w-full max-w-md p-7">
        <h1 className="display text-4xl">Create an account</h1>
        <p className="mt-2 text-sm text-muted">Optional. STYLEFIND works fully without an account; we store only your email and password hash.</p>
        <JsonForm action="/api/auth/signup" redirect="/account" submitLabel="Create account" submitClass="btn btn-primary w-full" className="mt-6 grid gap-4">
          <div className="field"><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required className="input" /></div>
          <div className="field"><label className="label" htmlFor="pw">Password</label><input id="pw" name="password" type="password" autoComplete="new-password" minLength={10} required className="input" /><span className="hint">10+ characters with letters and a number.</span></div>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="acceptTerms" className="check mt-0.5" required /> I accept the <Link href="/legal/terms" className="btn-link">terms</Link> and have read the <Link href="/legal/privacy" className="btn-link">privacy notice</Link>.</label>
        </JsonForm>
      </div>
    </div>
  );
}
