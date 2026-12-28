// Two quiet charts: takings through a day against the same day last week, and takings by day.
import { gbp, sum } from './rules.js';
import { lon, workday, hm, dayShort, esc } from './util.js';
const nice = v => { const p = 10 ** Math.floor(Math.log10(v || 1)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map(x => x * p).find(x => x >= v) || v; };
const short = p => '£' + (p >= 100000 ? (p / 100000).toFixed(p % 100000 ? 1 : 0) + 'k' : Math.round(p / 100));
export function dayLine(today, before, nowMin) {
  const m = p => { const x = lon(p.at).min; return x < 240 ? x + 1440 : x; }, run = (l, end) => { let t = 0; const out = [[0, 0]]; for (const p of [...l].sort((a, b) => a.at < b.at ? -1 : 1)) { t += p.amt; out.push([m(p), t]); } if (end) out.push([end, t]); return out; };
  const nowM = nowMin < 240 ? nowMin + 1440 : nowMin, all = [...today, ...before].map(m), lo = Math.min(1020, nowM - 60, ...all) - 10, hi = Math.max(1430, nowM, ...all), top = nice(Math.max(1000, sum(today, p => p.amt), sum(before, p => p.amt)));
  const a = run(today, nowM), b = run(before, hi); a[0][0] = b[0][0] = lo; const X = v => (v - lo) / (hi - lo) * 100, Y = v => 100 - v / top * 100, path = l => l.map(([x, y], i) => (i ? `H${X(x).toFixed(2)}V${Y(y).toFixed(2)}` : `M${X(x).toFixed(2)} ${Y(y).toFixed(2)}`)).join(''), end = a.at(-1), bEnd = b.at(-1), hours = []; for (let h = Math.ceil(lo / 60) * 60; h <= hi; h += hi - lo > 600 ? 180 : 60) hours.push(h);
  return `<figure class="line" data-chart='${esc(JSON.stringify({ lo, hi, top, a, b }))}' aria-label="Takings so far today, ${gbp(end[1])}, against ${gbp(bEnd[1])} by close on the same day last week"><div class="plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H100M0 50H100" class="g"/><path d="${path(b)}" class="was"/><path d="${path(a)}" class="is"/></svg><i class="y" style="top:0">${short(top)}</i><i class="y" style="top:50%">${short(top / 2)}</i><i class="dot" style="left:${X(end[0]).toFixed(1)}%;top:${Y(end[1]).toFixed(1)}%"></i><div class="cross" hidden></div><div class="tip" hidden></div></div><div class="xs">${hours.map(h => `<span style="left:${X(h).toFixed(1)}%">${hm(h)}</span>`).join('')}</div><figcaption><span class="k is">Today</span><span class="k was">Same day last week, by the same time and after</span></figcaption></figure>`;
}
export function dayBars(rows) { // [day, pence]
  const top = nice(Math.max(1000, ...rows.map(r => r[1]))), step = Math.ceil(rows.length / 8);
  return `<figure class="bars" aria-label="Takings by day"><div class="plot"><i class="y" style="top:0">${short(top)}</i><i class="y" style="top:50%">${short(top / 2)}</i>${rows.map(([d, v]) => `<span class="stem" tabindex="0" data-tip="${dayShort(d)}, ${gbp(v)}"><i style="height:${Math.max(0, v / top * 100).toFixed(1)}%"></i></span>`).join('')}</div><div class="xb">${rows.map(([d], i) => `<span>${i % step ? '' : dayShort(d).split(' ').slice(rows.length > 14 ? 1 : 0, rows.length > 14 ? 3 : 1).join(' ')}</span>`).join('')}</div></figure>`;
}
export const share = (rows, all) => rows.map(([n, v]) => `<div class="way"><p class="sum"><span>${esc(n)}</span><b class="num">${gbp(v)}</b></p><i style="width:${all > 0 ? Math.max(0, v / all * 100).toFixed(1) : 0}%"></i></div>`).join('');
document.addEventListener('pointermove', e => {
  const f = e.target.closest?.('.line .plot'); document.querySelectorAll('.line .cross:not([hidden]), .line .tip:not([hidden])').forEach(x => { if (!f?.contains(x)) x.hidden = true; }); if (!f) return;
  const d = JSON.parse(f.parentElement.dataset.chart), r = f.getBoundingClientRect(), k = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), m = d.lo + k * (d.hi - d.lo), at = l => l.filter(p => p[0] <= m).at(-1)?.[1] || 0, now = d.a.at(-1)[0], c = f.querySelector('.cross'), t = f.querySelector('.tip');
  c.hidden = t.hidden = false; c.style.left = k * 100 + '%'; t.style.left = Math.min(72, k * 100) + '%'; t.innerHTML = `<b>By ${hm(m)}</b>${m <= now ? `<span>Today ${gbp(at(d.a))}</span>` : ''}<span>Last week ${gbp(at(d.b))}</span>`;
});
export { workday };
