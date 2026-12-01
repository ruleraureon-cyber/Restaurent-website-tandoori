import { demoMerchant, stylefindUrl } from "./data";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false }, title: "Demo storefront" };

export default async function DemoLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { m } = demoMerchant((await params).slug);
  return (
    <div className="min-h-dvh bg-white text-neutral-900" style={{ fontFamily: "Georgia, serif" }}>
      <div role="note" className="bg-amber-300 px-4 py-2 text-center font-sans text-sm text-black">
        <strong>DEMO STOREFRONT.</strong> This is fictional test data standing in for a retailer&apos;s own website. Nothing here is for sale.{" "}
        <a className="underline" href={stylefindUrl()}>Return to STYLEFIND</a>
      </div>
      <header className="border-b px-6 py-5"><a href="/" className="text-2xl tracking-wide">{m.name.replace(" (Demo)", "")}</a><span className="ml-3 font-sans text-xs text-neutral-500">demo retailer</span></header>
      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </div>
  );
}
