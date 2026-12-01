"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
const items = [["/merchant/dashboard", "Overview"], ["/merchant/website", "Website & verification"], ["/merchant/profile", "Business profile"], ["/merchant/catalogue", "Product catalogue"],
  ["/merchant/locations", "Stores & delivery"], ["/merchant/billing", "Plan & billing"], ["/merchant/assistant", "Assistant"]];
export function MerchantNav() {
  const path = usePathname();
  return (
    <nav aria-label="Merchant" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0">
      {items.map(([href, label]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
          className={`shrink-0 rounded-xl px-3 py-2 text-sm font-medium ${path === href ? "bg-ink text-paper" : "text-ink-2 hover:bg-paper-2"}`}>{label}</Link>
      ))}
    </nav>
  );
}
