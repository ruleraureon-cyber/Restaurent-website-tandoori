/* Small, dependency-free inline SVG charts. Two series max, labelled directly; colours from tokens. */
export function BarSeries({ data, a, b, labelA, labelB }: { data: ({ day: string } & Record<string, any>)[]; a: string; b: string; labelA: string; labelB: string }) {
  const max = Math.max(1, ...data.map((d) => d[a]));
  const W = 600, H = 140, gap = 2, bw = W / data.length - gap;
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="w-full" role="img" aria-label={`${labelA} and ${labelB} per day`}>
        {data.map((d, i) => {
          const ha = (d[a] / max) * H, hb = (d[b] / max) * H;
          return (
            <g key={d.day}>
              <rect x={i * (bw + gap)} y={H - ha} width={bw} height={ha} rx={2} fill="var(--line-strong)"><title>{`${d.day}: ${d[a]} ${labelA}`}</title></rect>
              <rect x={i * (bw + gap)} y={H - hb} width={bw} height={hb} rx={2} fill="var(--signal)"><title>{`${d.day}: ${d[b]} ${labelB}`}</title></rect>
            </g>
          );
        })}
        <text x="0" y={H + 14} fontSize="10" fill="var(--muted)">{data[0]?.day}</text>
        <text x={W} y={H + 14} fontSize="10" fill="var(--muted)" textAnchor="end">{data[data.length - 1]?.day}</text>
      </svg>
      <figcaption className="mt-2 flex gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm bg-line-strong" />{labelA}</span>
        <span className="inline-flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm bg-signal" />{labelB}</span>
      </figcaption>
    </figure>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return <div className="card p-4"><p className="text-xs font-semibold text-muted">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>{hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}</div>;
}
