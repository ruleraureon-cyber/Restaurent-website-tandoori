import { formatMoney } from "@/lib/money";

/** Step chart of the prices our syncs have recorded. Honest about its window. */
export function PriceHistory({ points, currency, current }: { points: { day: string; price_minor: number }[]; currency: string; current: number }) {
  if (points.length < 2) return <p className="text-sm text-muted">We started tracking this price on {points[0]?.day ?? "the last sync"}. Save it and we&apos;ll show you if it changes.</p>;
  const W = 520, H = 120, pad = 6;
  const vals = points.map((p) => p.price_minor);
  const min = Math.min(...vals), max = Math.max(...vals), span = Math.max(1, max - min);
  const x = (i: number) => pad + (i / (points.length - 1)) * (W - 2 * pad);
  const y = (v: number) => pad + (1 - (v - min) / span) * (H - 2 * pad);
  const d = points.map((p, i) => `${i ? "H" : "M"}${x(i).toFixed(1)}${i ? ` V${y(p.price_minor).toFixed(1)}` : ` ${y(p.price_minor).toFixed(1)}`}`).join(" ");
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Price history from ${formatMoney(max, currency)} to ${formatMoney(min, currency)}`}>
        <path d={d} fill="none" stroke="var(--ink)" strokeWidth="2" />
        <circle cx={x(points.length - 1)} cy={y(points[points.length - 1].price_minor)} r="4" fill="var(--signal)" />
      </svg>
      <figcaption className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted">
        <span>{points[0].day}</span>
        <span>Lowest tracked {formatMoney(min, currency)} · highest {formatMoney(max, currency)}{current <= min ? " · now at its lowest" : ""}</span>
        <span>{points[points.length - 1].day}</span>
      </figcaption>
    </figure>
  );
}
