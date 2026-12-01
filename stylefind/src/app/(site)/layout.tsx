import { getPrefs } from "@/lib/prefs";
import { getSession } from "@/lib/auth";
import { env } from "@/lib/env";
import { Footer, Header, MobileNav } from "@/components/Shell";
import { CookieNotice, PwaRegister } from "@/components/ClientBits";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [{ country, location }, user] = await Promise.all([getPrefs(), getSession().catch(() => null)]);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-ink focus:px-3 focus:py-2 focus:text-paper">Skip to content</a>
      <Header country={country} locationLabel={location?.label ?? null} user={user} />
      <main id="main" lang={country === "US" ? "en-US" : "en-GB"}>{children}</main>
      <Footer demo={env.allowDemoData} />
      <MobileNav user={user} />
      <CookieNotice />
      <PwaRegister />
    </>
  );
}
