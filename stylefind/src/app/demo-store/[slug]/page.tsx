import { demoMerchant } from "./data";

export default async function DemoHome({ params }: { params: Promise<{ slug: string }> }) {
  const { m, products } = demoMerchant((await params).slug);
  return (
    <>
      <p className="font-sans text-neutral-600">{m.description}</p>
      <ul className="mt-6 grid grid-cols-2 gap-6 md:grid-cols-4">
        {products.map((p) => (
          <li key={p.id}><a href={`/products/${p.handle}`} className="block font-sans">
            <img src={`${process.env.APP_URL ?? ""}${p.images[0].src}`} alt="" className="aspect-[4/5] w-full rounded object-cover" />
            <p className="mt-2 text-sm">{p.title}</p><p className="text-sm font-semibold">{m.country === "GB" ? "£" : "$"}{p.variants[0].price}</p></a></li>
        ))}
      </ul>
      <meta name="stylefind-verification" content="demo" />
    </>
  );
}
