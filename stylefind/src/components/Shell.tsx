import Link from "next/link";
import { Logo } from "./Logo";
import { Icon } from "./Icon";
import { CountrySwitch, LocationPicker } from "./Prefs";
import { SavedLink } from "./SavedLink";
import type { Country } from "@/lib/money";
import type { SessionUser } from "@/lib/auth";

export function Header({ country, locationLabel, user }: { country: Country; locationLabel: string | null; user: SessionUser | null }) {
  const account = user ? (user.role === "admin" || user.role === "super_admin" ? { href: "/admin", label: "Admin" } : user.role === "merchant" ? { href: "/merchant/dashboard", label: "Dashboard" } : { href: "/account", label: "Account" }) : null;
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur-xl supports-[backdrop-filter]:bg-paper/70" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="wrap flex h-16 items-center gap-3">
        <Link href="/" aria-label="STYLEFIND home" className="shrink-0"><Logo /></Link>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          <CountrySwitch country={country} />
          <LocationPicker country={country} label={locationLabel} align="right" />
          <span className="mx-2 h-5 w-px bg-line" />
          <Link href="/snap" className="text-sm font-medium text-ink-2 hover:text-ink">Snap & Find</Link>
          <SavedLink />
          <Link href="/merchants" className="text-sm font-medium text-ink-2 hover:text-ink">For retailers</Link>
          {account ? <Link href={account.href} className="btn btn-ghost btn-sm">{account.label}</Link> : <Link href="/login" className="btn btn-ghost btn-sm">Sign in</Link>}
        </div>
        <div className="ml-auto flex items-center gap-1 md:hidden">
          <SavedLink compact />
          <CountrySwitch country={country} compact />
        </div>
      </div>
      <div className="wrap -mt-1 flex items-center gap-2 pb-2 md:hidden">
        <LocationPicker country={country} label={locationLabel} />
      </div>
    </header>
  );
}

export function MobileNav({ user }: { user: SessionUser | null }) {
  const items = [
    { href: "/", icon: "grid" as const, label: "Discover" },
    { href: "/snap", icon: "camera" as const, label: "Snap" },
    { href: "/search?q=new+in&today=1", icon: "bolt" as const, label: "Today" },
    { href: user ? (user.role === "merchant" ? "/merchant/dashboard" : user.role === "customer" ? "/account" : "/admin") : "/login", icon: "user" as const, label: user ? "Account" : "Sign in" },
  ];
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 backdrop-blur-xl md:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <ul className="grid grid-cols-4">
        {items.map((i) => (
          <li key={i.label}>
            <Link href={i.href} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-ink-2 active:text-signal">
              <Icon name={i.icon} size={20} />{i.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Footer({ demo }: { demo: boolean }) {
  return (
    <footer className="mt-24 border-t border-line pb-28 pt-12 md:pb-12">
      <div className="wrap grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm text-muted">STYLEFIND helps you find clothing from independent shops and brands in the UK and USA, then sends you to the retailer&apos;s own website to buy. We don&apos;t sell, ship or hold stock.</p>
          {demo && <p className="badge badge-amber mt-4">Development build: listings marked “Demo” are fictional test data.</p>}
        </div>
        <div className="grid content-start gap-2 text-sm">
          <p className="eyebrow mb-1">Discover</p>
          <Link href="/search?q=new+in" className="text-ink-2 hover:text-ink">Search</Link>
          <Link href="/about" className="text-ink-2 hover:text-ink">How STYLEFIND works</Link>
          <Link href="/about#ranking" className="text-ink-2 hover:text-ink">How results are ranked</Link>
        </div>
        <div className="grid content-start gap-2 text-sm">
          <p className="eyebrow mb-1">Retailers</p>
          <Link href="/merchants" className="text-ink-2 hover:text-ink">List your shop</Link>
          <Link href="/merchant/register" className="text-ink-2 hover:text-ink">Register</Link>
          <Link href="/docs/feed-spec" className="text-ink-2 hover:text-ink">Product feed specification</Link>
        </div>
        <div className="grid content-start gap-2 text-sm">
          <p className="eyebrow mb-1">Legal</p>
          <Link href="/legal/privacy" className="text-ink-2 hover:text-ink">Privacy</Link>
          <Link href="/legal/cookies" className="text-ink-2 hover:text-ink">Cookies</Link>
          <Link href="/legal/terms" className="text-ink-2 hover:text-ink">Terms</Link>
          <Link href="/legal/merchant-agreement" className="text-ink-2 hover:text-ink">Merchant agreement</Link>
        </div>
      </div>
      <div className="wrap mt-10 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <span>© {new Date().getFullYear()} STYLEFIND. Sponsored placements are always labelled.</span>
        <span>Prices, stock and delivery come from retailers and can change. Check on the retailer&apos;s site before buying.</span>
      </div>
    </footer>
  );
}
