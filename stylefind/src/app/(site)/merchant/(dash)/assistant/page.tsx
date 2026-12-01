import { loadMerchantPage } from "@/lib/merchant-page";
import { env } from "@/lib/env";
import { Assistant } from "./Assistant";

export const metadata = { title: "Assistant" };
export default async function AssistantPage() {
  const d = await loadMerchantPage();
  const s = d.productStats;
  return (
    <div className="grid gap-6">
      <section className="card p-6">
        <h2 className="text-lg font-semibold">Catalogue check</h2>
        <p className="mt-1 text-sm text-muted">Automatic checks on your own data. No AI needed.</p>
        <ul className="mt-3 grid gap-1.5 text-sm">
          <li>{s.total} products imported, {s.visible} shown in search</li>
          <li className={s.no_image ? "text-amber" : ""}>{s.no_image} without images</li>
          <li className={s.unknown_stock ? "text-amber" : ""}>{s.unknown_stock} without stock information</li>
          <li className={s.no_size ? "text-amber" : ""}>{s.no_size} without sizes</li>
          <li className={d.delivery.some((o: any) => !o.verified) ? "text-amber" : ""}>{d.delivery.filter((o: any) => !o.verified).length} delivery options waiting for your confirmation</li>
          <li className={d.websites.some((w: any) => !w.verified_at) ? "text-amber" : ""}>{d.websites.filter((w: any) => w.verified_at).length}/{d.websites.length} websites verified</li>
        </ul>
      </section>
      <Assistant enabled={!!env.anthropicKey} currentDescription={d.merchant.description} profile={{ businessName: d.merchant.business_name, categories: d.merchant.category_slugs, styleTags: d.merchant.style_tags, merchantType: d.merchant.merchant_type, priceTier: d.merchant.price_tier, logoUrl: d.merchant.logo_url ?? "", coverImageUrl: d.merchant.cover_image_url ?? "" }} />
    </div>
  );
}
