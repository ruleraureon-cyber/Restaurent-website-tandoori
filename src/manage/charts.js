// Sales through the day against the same day last week, sales by day and by half hour, and shares by channel.
import { gbp, sum } from './rules.js';
import { lon, hm, esc, dayName, dayShort } from './util.js';
// The day in half hours: lunch from noon to two, then five until half past eleven. There is no trade between.
export const SLOTS = [720, 750, 780, 810, ...Array.from({ length: 13 }, (_, i) => 1020 + i * 30)];
export const minute = t => { const m = lon(t).min; return m < 240 ? m + 1440 : m; };
export const slotOf = m => m < 1020 ? Math.max(0, Math.min(3, Math.floor((m - 720) / 30))) : Math.min(16, 4 + Math.floor((m - 1020) / 30));
const X = m => m <= 840 ? Math.max(0, m - 720) / 30 : m < 1020 ? 4 : Math.min(17, 4 + (m - 1020) / 30);
const nice = v => { const p = 10 ** Math.floor(Math.log10(v || 1)); return [1, 2, 4, 5, 8, 10].map(x => x * p).find(x => x >= v) || v; };
const round = p => '£' + Math.round(p / 100).toLocaleString('en-GB');
export function dayLine(today, before, nowM, label) { // lists of [minute, pence]
  const run = l => { let t = 0; return [...l].sort((a, b) => a[0] - b[0]).map(([m, v]) => [m, t += v]); }, a = run(today), b = run(before), end = X(nowM), last = a.at(-1)?.[1] || 0, top = nice(Math.max(20000, last, b.at(-1)?.[1] || 0)), Y = v => 100 - v / top * 100, x = u => u / 17 * 100;
  const upto = (l, m) => l.filter(p => p[0] <= m).at(-1)?.[1] || 0, line = pts => 'M' + pts.map(([u, v]) => x(u).toFixed(2) + ' ' + Y(v).toFixed(2)).join('L');
  const A = [[0, 0], ...a.map(([m, v]) => [Math.min(end, X(m)), v]), [end, last]], B = [[0, 0], ...[...SLOTS.slice(1, 4), 840, ...SLOTS.slice(5), 1410].map(m => [X(m), upto(b, m)])], ys = [0, .25, .5, .75, 1], hours = [[720, ''], [780, 'few'], [1020, ''], [1140, ''], [1260, 'few'], [1380, '']], marks = [720, 750, 780, 810, 840, ...SLOTS.slice(4), 1410].filter(m => m <= nowM);
  return `<figure class="chart"><figcaption class="hd"><h2>Revenue today</h2><span class="key"><span class="k1">Today</span><span class="k2">Last ${label}</span></span></figcaption>
  <div class="plot" data-line='${JSON.stringify({ a, b, end, top, label })}'><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${ys.map(y => `<path class="grid" d="M0 ${y * 100}H100"/>`).join('')}<path class="area" d="${line(A)}V100H0Z"/><path class="last" d="${line(B)}"/><path class="today" d="${line(A)}"/></svg><i class="dot" style="left:${x(end)}%;top:${Y(last)}%"></i>${ys.map(y => `<span class="y" style="bottom:${y * 100}%">${round(top * y)}</span>`).join('')}${hours.map(([m, c]) => `<span class="x ${c}" style="left:${x(X(m))}%">${hm(m).replace(':00', '')} pm</span>`).join('')}<div class="tip" data-key="tip" data-own="1" hidden></div></div>
  <table class="sr"><caption>Revenue by time of day</caption><thead><tr><th>Time</th><th>Today</th><th>Last ${label}</th></tr></thead><tbody>${marks.map(m => `<tr><td>${hm(m, 1)}</td><td>${gbp(upto(a, m))}</td><td>${gbp(upto(b, m))}</td></tr>`).join('')}</tbody></table></figure>`;
}
export function weekBars(rows) { // [day, pence, is today]
  const top = Math.max(1, ...rows.map(r => r[1]));
  return `<div class="bars week" role="group" aria-label="Sales by day">${rows.map(([d, v, now]) => `<div tabindex="0" class="${now ? 'now' : ''}" aria-label="${now ? 'Today' : dayName(d)}: ${gbp(v)}"><i style="height:${Math.max(0, v / top * 100)}%"></i><span>${rows.length > 12 ? dayShort(d) + ': ' : ''}${round(v)}</span></div>`).join('')}</div><div class="ticks">${rows.map(([d, , now], i) => `<span>${rows.length > 7 ? i % Math.ceil(rows.length / 8) ? '' : dayShort(d).split(' ').slice(1).join(' ') : now ? 'Today' : dayName(d).slice(0, 3)}</span>`).join('')}</div>`;
}
export function hourBars(v, nowM) {
  const top = Math.max(1, ...v), at = nowM < 720 ? -1 : slotOf(nowM);
  return `<div class="bars" role="group" aria-label="Sales by half hour">${SLOTS.map((m, i) => `<div tabindex="0" class="${i === at ? 'now' : ''}" aria-label="${hm(m, 1)}: ${gbp(v[i])}"><i style="height:${v[i] / top * 100}%"></i><span>${hm(m, 1)}: ${i > at ? 'not yet' : gbp(v[i])}</span></div>`).join('')}</div><div class="ticks">${SLOTS.map(m => `<span>${m % 60 ? '' : m / 60 % 12 || 12}</span>`).join('')}</div>`;
}
export const ways = rows => { const top = Math.max(1, ...rows.map(r => r[1])); return rows.length ? `<ul class="ways">${rows.map(([n, v]) => `<li data-key="${esc(n)}"><span>${esc(n)}</span><b>${gbp(v)}</b><i style="width:${Math.max(0, v / top * 100)}%"></i></li>`).join('')}</ul>` : '<p class="empty">No sales yet today.</p>'; };
document.addEventListener('pointermove', e => {
  const p = e.target.closest?.('.plot'); document.querySelectorAll('.plot .tip:not([hidden])').forEach(t => { if (!p?.contains(t)) t.hidden = true; }); if (!p) return;
  const d = JSON.parse(p.dataset.line), r = p.getBoundingClientRect(), k = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), u = k * 17, m = Math.round(u <= 4 ? 720 + u * 30 : 1020 + (u - 4) * 30), upto = l => l.filter(x => x[0] <= m).at(-1)?.[1] || 0, t = p.querySelector('.tip');
  t.hidden = false; t.style.left = k > .6 ? '' : k * 100 + 2 + '%'; t.style.right = k > .6 ? (1 - k) * 100 + 2 + '%' : ''; t.innerHTML = `<b>${hm(m, 1)}</b>${u <= d.end ? `Today ${gbp(upto(d.a))}<br>` : ''}Last ${d.label} ${gbp(upto(d.b))}`;
});
export { sum };
