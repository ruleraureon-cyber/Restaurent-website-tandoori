"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
const items = [["/admin", "Overview"], ["/admin/merchants", "Merchants"], ["/admin/products", "Listings"], ["/admin/sync", "Catalogue sync"], ["/admin/trust", "Trust & safety"],
  ["/admin/reports", "Reports"], ["/admin/sponsored", "Sponsored"], ["/admin/users", "Users"], ["/admin/settings", "Settings"], ["/admin/audit", "Audit log"]];
export function AdminNav() {
  const p = usePathname();
  return (
    <nav aria-label="Admin" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0">
      {items.map(([h, l]) => { const on = h === "/admin" ? p === h : p.startsWith(h); return <Link key={h} href={h} aria-current={on ? "page" : undefined} className={`shrink-0 rounded-xl px-3 py-2 text-sm font-medium ${on ? "bg-ink text-paper" : "text-ink-2 hover:bg-paper-2"}`}>{l}</Link>; })}
    </nav>
  );
}
