import { redirect } from "next/navigation";
import { getSession, isAdminRole } from "@/lib/auth";
import { SignOut } from "@/components/SignOut";
import { AdminNav } from "./AdminNav";

export const metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await getSession();
  if (!u) redirect("/login");
  if (!isAdminRole(u.role)) redirect("/");
  return (
    <div className="wrap py-8">
      <div className="mb-6 flex items-center gap-3"><div className="flex-1"><p className="eyebrow">Administration</p><h1 className="display text-4xl">Control room</h1></div><span className="badge badge-neutral">{u.email} · {u.role}</span><SignOut /></div>
      <div className="grid gap-8 lg:grid-cols-[190px_1fr]"><AdminNav /><div className="min-w-0">{children}</div></div>
    </div>
  );
}
