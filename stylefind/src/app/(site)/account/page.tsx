import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ActionButton } from "@/components/JsonForm";
import { SignOut } from "@/components/SignOut";
export const metadata = { title: "Account" };
export default async function Account() {
  const u = await getSession();
  if (!u) redirect("/login");
  if (u.role === "merchant") redirect("/merchant/dashboard");
  return (
    <div className="wrap max-w-2xl py-12">
      <h1 className="display text-5xl">Your account</h1>
      <div className="card mt-6 p-6">
        <p className="text-sm text-muted">Signed in as</p><p className="font-semibold">{u.email}</p>
        <div className="mt-6 flex flex-wrap gap-3"><SignOut /><a className="btn btn-ghost btn-sm" href="/api/account">Download my data (JSON)</a></div>
      </div>
      {u.role === "customer" && (
        <div className="card mt-6 border-danger/30 p-6">
          <h2 className="font-semibold">Delete account</h2>
          <p className="mt-1 text-sm text-muted">Permanently removes your account and sessions. Search history kept on this device can be cleared from the homepage.</p>
          <div className="mt-4"><ActionButton action="/api/account" method="DELETE" label="Delete my account" className="btn btn-danger btn-sm" confirm="Delete your account permanently?" /></div>
        </div>
      )}
    </div>
  );
}
