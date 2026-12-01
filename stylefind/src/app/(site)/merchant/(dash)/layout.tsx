import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { merchantForUser } from "@/lib/merchants";
import { SignOut } from "@/components/SignOut";
import { MerchantNav } from "./MerchantNav";

export default async function MerchantLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== "merchant") redirect(user.role === "customer" ? "/account" : "/admin");
  const m = await merchantForUser(user.id);
  if (!m) redirect("/merchant/register");
  const statusBadge = { pending: "badge-amber", approved: "badge-moss", rejected: "badge-danger", suspended: "badge-danger" }[m.status] ?? "badge-neutral";
  return (
    <div className="wrap py-8">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1"><p className="eyebrow">Merchant dashboard</p><h1 className="display text-4xl">{m.business_name}</h1></div>
        <span className={`badge ${statusBadge} capitalize`}>{m.status}</span>
        <span className="badge badge-neutral capitalize">{m.plan} plan</span>
        {m.status === "approved" && <Link href={`/shop/${m.slug}`} className="btn btn-ghost btn-sm">View public profile</Link>}
        <SignOut />
      </div>
      <div className="grid gap-8 lg:grid-cols-[200px_1fr]">
        <MerchantNav />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
