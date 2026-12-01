import Link from "next/link";
import type { ShopCard } from "@/lib/home";
import { formatDistance } from "@/lib/geo";
import type { Country } from "@/lib/money";
import { MerchantAvatar, TYPE_LABEL } from "./Results";
import { Icon } from "./Icon";

export function ShopRow({ title, subtitle, shops, country, href }: { title: string; subtitle?: string; shops: ShopCard[]; country: Country; href?: string }) {
  if (!shops.length) return null;
  return (
    <section className="mt-14">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="display text-[32px] md:text-[38px]">{title}</h2>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
        {href && <Link href={href} className="btn-link shrink-0 text-sm">See all</Link>}
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
        {shops.map((s) => (
          <Link key={s.id} href={`/shop/${s.slug}`} className="card card-hover w-[260px] shrink-0 snap-start overflow-hidden">
            <div className="relative aspect-[16/10] bg-paper-2">
              {s.image && <img src={s.image} alt="" loading="lazy" className="size-full object-cover" />}
              {s.is_demo && <span className="badge absolute right-2 top-2 bg-ink/80 text-paper">Demo</span>}
            </div>
            <div className="flex gap-3 p-4">
              <MerchantAvatar name={s.name} logoUrl={s.logo_url} size={40} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{s.name}</p>
                <p className="truncate text-xs text-muted">{s.domain ?? TYPE_LABEL[s.merchant_type]}</p>
                <p className="mt-1.5 flex flex-wrap gap-1.5">
                  <span className="badge badge-neutral">{TYPE_LABEL[s.merchant_type]}</span>
                  {s.km != null && <span className="badge badge-neutral"><Icon name="pin" size={11} />{formatDistance(s.km, country)}</span>}
                  {s.fastest != null && s.fastest <= 1 && <span className="badge badge-moss"><Icon name="truck" size={11} />Next day</span>}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
