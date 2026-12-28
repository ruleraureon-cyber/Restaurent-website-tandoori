// Small helpers shared by every page. Restaurant time is always UK time, and a working day runs until 4 am.
export const $ = s => document.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const F = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function lon(t) { const p = Object.fromEntries(F.formatToParts(new Date(t)).map(x => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute }; }
export const addDays = (day, n) => new Date(Date.parse(day + 'T12:00Z') + n * 864e5).toISOString().slice(0, 10);
export const workday = t => lon(new Date(t) - 4 * 36e5).day;
// The moment a UK clock shows this day and minute
export function moment(day, min) { let t = Date.parse(day + 'T00:00Z') + min * 6e4; for (let i = 0; i < 2; i++) { const l = lon(t); t += (Date.parse(day + 'T00:00Z') - Date.parse(l.day + 'T00:00Z')) + (min - l.min) * 6e4; } return t; }
export const hm = (m, ap) => { m = Math.floor(m); const h = Math.floor(m / 60) % 24; return (h % 12 || 12) + ':' + String(m % 60).padStart(2, '0') + (ap ? h < 12 ? ' am' : ' pm' : ''); };
export const clock = (t, ap) => hm(lon(t).min, ap);
export const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export const mins = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const D = (day, o) => new Date(day + 'T12:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
export const dayName = d => D(d, { weekday: 'long' });
export const dayShort = d => D(d, { weekday: 'short', day: 'numeric', month: 'short' });
export const dayLong = d => D(d, { weekday: 'long', day: 'numeric', month: 'long' });
export const dayFull = d => D(d, { day: 'numeric', month: 'long', year: 'numeric' });
// Keeps the menu's order but brings dishes of one group together
export const grouped = l => { const at = new Map(); l.forEach((i, n) => { const k = i.cat + '|' + i.grp; if (!at.has(k)) at.set(k, n); }); return [...l].sort((a, b) => at.get(a.cat + '|' + a.grp) - at.get(b.cat + '|' + b.grp)); };
export const digits = s => String(s || '').replace(/\D/g, '');
export const plural = (n, w, ws) => `${n} ${n === 1 ? w : ws || w + 's'}`;
export const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
export const rnd = n => { const x = Math.sin(n * 127.1) * 43758.5; return x - Math.floor(x); };
export const num = id => [...String(id)].reduce((t, c) => (t * 31 + c.charCodeAt()) % 9973, 7);

// Changes only what differs, so focus, scrolling, typing and running animations survive every update
export function morph(el, html) {
  const t = document.createElement('template'); t.innerHTML = html; kids(el, t.content);
}
const key = n => n.nodeType === 1 ? n.dataset.key || n.id || '' : '';
function kids(a, b) {
  const old = new Map(); for (const n of a.childNodes) { const k = key(n); if (k) old.set(k, n); }
  let at = a.firstChild;
  for (const n of [...b.childNodes]) {
    const k = key(n); let m = k ? old.get(k) : at;
    if (!k) { while (m && key(m)) m = m.nextSibling; }
    if (m && m.nodeType === n.nodeType && m.nodeName === n.nodeName) { if (m !== at) a.insertBefore(m, at); else at = at.nextSibling; same(m, n); }
    else a.insertBefore(n, at);
    if (k) old.delete(k);
  }
  while (at) { const x = at.nextSibling; at.remove(); at = x; }
}
function same(m, n) {
  if (m.nodeType !== 1) { if (m.nodeValue !== n.nodeValue) m.nodeValue = n.nodeValue; return; }
  if (m.dataset.own != null && n.dataset.own === m.dataset.own) return;
  for (const { name } of [...m.attributes]) if (!n.hasAttribute(name)) { m.removeAttribute(name); if (name === 'checked') m.checked = false; }
  for (const { name, value } of n.attributes) if (m.getAttribute(name) !== value) { m.setAttribute(name, value); if (name === 'value' && m !== document.activeElement) m.value = value; if (name === 'checked') m.checked = true; }
  if (m.nodeName === 'TEXTAREA') { if (m !== document.activeElement && m.defaultValue !== n.defaultValue) m.value = n.defaultValue; m.defaultValue = n.defaultValue; return; }
  if (m.nodeName === 'SELECT') { const v = m.value; kids(m, n); if (m === document.activeElement) m.value = v; return; }
  kids(m, n);
}
