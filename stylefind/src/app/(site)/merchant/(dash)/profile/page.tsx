import { loadMerchantPage } from "@/lib/merchant-page";
import { categoryList } from "@/lib/home";
import { JsonForm } from "@/components/JsonForm";

export const metadata = { title: "Business profile" };

export default async function Profile() {
  const d = await loadMerchantPage();
  const m = d.merchant;
  const cats = await categoryList();
  return (
    <JsonForm action="/api/merchant/profile" method="PUT" success="Profile saved" className="card grid gap-5 p-6">
      <div className="field"><label className="label" htmlFor="bn">Business name</label><input id="bn" name="businessName" defaultValue={m.business_name} className="input" required /></div>
      <div className="field"><label className="label" htmlFor="ds">Description</label><textarea id="ds" name="description" defaultValue={m.description} className="input min-h-32" maxLength={1000} />
        <span className="hint">Shown on your profile and in results. Be specific: what you sell, for whom, and what makes you different.</span></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field"><label className="label" htmlFor="lg">Logo URL (https)</label><input id="lg" name="logoUrl" defaultValue={m.logo_url ?? ""} className="input" placeholder="https://cdn.yourshop.com/logo.png" /></div>
        <div className="field"><label className="label" htmlFor="cv">Cover / shop image URL (https)</label><input id="cv" name="coverImageUrl" defaultValue={m.cover_image_url ?? ""} className="input" /></div>
        <div className="field"><label className="label" htmlFor="mt">How you sell</label>
          <select id="mt" name="merchantType" defaultValue={m.merchant_type} className="input"><option value="physical">Physical shop (with website)</option><option value="online">Online only</option><option value="hybrid">Both</option></select></div>
        <div className="field"><label className="label" htmlFor="pt">Price range</label>
          <select id="pt" name="priceTier" defaultValue={m.price_tier ?? "mid"} className="input"><option value="budget">Affordable</option><option value="mid">Mid-range</option><option value="premium">Premium</option><option value="luxury">Luxury</option></select></div>
      </div>
      <fieldset><legend className="label mb-2">Categories</legend>
        <div className="flex flex-wrap gap-2">{cats.map((c) => <label key={c.slug} className="chip cursor-pointer has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-paper"><input type="checkbox" name="categories[]" value={c.slug} defaultChecked={m.category_slugs.includes(c.slug)} className="sr-only" />{c.name}</label>)}</div></fieldset>
      <div className="field"><label className="label" htmlFor="st">Style keywords (comma separated)</label><input id="st" name="styleTags" data-type="list" defaultValue={m.style_tags.join(", ")} className="input" placeholder="vintage, tailored, sustainable" /></div>
    </JsonForm>
  );
}
