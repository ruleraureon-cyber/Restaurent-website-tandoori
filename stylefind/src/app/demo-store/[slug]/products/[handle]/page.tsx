import { notFound } from "next/navigation";
import { demoMerchant } from "../../data";

export default async function DemoProduct({ params }: { params: Promise<{ slug: string; handle: string }> }) {
  const { slug, handle } = await params;
  const { m, products } = demoMerchant(slug);
  const p = products.find((x) => x.handle === handle);
  if (!p) notFound();
  return (
    <div className="grid gap-8 font-sans md:grid-cols-2">
      <img src={`${process.env.APP_URL ?? ""}${p.images[0].src}`} alt="" className="w-full rounded object-cover" />
      <div>
        <h1 data-testid="demo-product-title" className="text-3xl" style={{ fontFamily: "Georgia, serif" }}>{p.title}</h1>
        <p className="mt-2 text-xl">{m.country === "GB" ? "£" : "$"}{p.variants[0].price}</p>
        <p className="mt-4 text-neutral-600" dangerouslySetInnerHTML={{ __html: p.body_html }} />
        <p className="mt-4 text-sm">Sizes: {[...new Set(p.variants.map((v) => v.option2))].join(", ")}</p>
        <button disabled className="mt-6 rounded bg-neutral-300 px-6 py-3 text-neutral-600">Add to bag (disabled on demo storefront)</button>
      </div>
    </div>
  );
}
