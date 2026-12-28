// Orders and tables: the pass, the room, the book, the order pad and the bill.
import { ui, link, act, now, vals, D, S, boss, pages, panels, acts, forms, inputs, open, go, ago, toast, hush, done, seg, head, field, ROOT, app, LS, pence } from './state.js';
import { uid, customer } from './link.js';
import { total, sum, gbp, owedOrder, owedSitting, ordersOf, offOf, openAt, paidFor, pricey } from './rules.js';
import { $, esc, hm, clock, hhmm, mins, lon, workday, addDays, moment, dayShort, dayLong, plural, rnd, num, digits, grouped } from './util.js';

/* ---------- Reading ---------- */
export const today = () => workday(now());
export const live = () => vals(D().orders).filter(o => ['cooking', 'ready'].includes(o.status) && !o.closed).sort((a, b) => (b.status === 'ready') - (a.status === 'ready') || heat(b) - heat(a));
const started = o => o.due ? Math.max(Date.parse(o.at), Date.parse(o.due) - S().target[o.type] * 6e4) : Date.parse(o.at);
export const wait = o => Math.max(0, Math.floor((now() - Date.parse(o.at)) / 6e4));
const heat = o => o.status === 'cooking' ? Math.max(0, Math.min(1.15, (now() - started(o)) / 6e4 / S().target[o.type])) : 0;
export const late = o => o.status === 'cooking' && heat(o) >= 1;
const sit = id => D().sittings.get(id);
const tn = s => s.tables.join(' + ');
export const title = o => o.sitting ? 'Table ' + tn(sit(o.sitting)) : o.name;
const tables = () => vals(D().tables).filter(t => !t.gone).sort((a, b) => a.id - b.id);
export const seated = () => vals(D().sittings).filter(s => !s.closed);
export const coming = (day = today()) => vals(D().bookings).filter(b => b.day === day && b.state === 'booked').sort((a, b) => a.time - b.time);
const due = b => (moment(b.day, b.time) - now()) / 6e4;
const free = () => tables().filter(t => !openAt(D(), t.id));
// The smallest free table that fits, or the closest pair or three that together do
function best(n, not = new Set()) {
  const f = free().filter(t => !not.has(t.id)), one = f.filter(t => t.seats >= n).sort((a, b) => a.seats - b.seats || a.id - b.id)[0]; if (one) return [one.id];
  let win = null; const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const a of f) { const near = [...f].sort((x, y) => dist(a, x) - dist(a, y)); for (let k = 2; k <= 4; k++) { const g = near.slice(0, k); if (g.length === k && sum(g, t => t.seats) >= n) { const c = k * 100 + sum(g, t => dist(a, t)); if (!win || c < win.c) win = { c, ids: g.map(t => t.id) }; break; } } }
  return win?.ids || [];
}
function held() { const m = new Map(), used = new Set(); if (!S().auto || !S().team.tables) return m; for (const b of coming()) if (due(b) < 35 && due(b) > -45) for (const t of best(b.party, used)) { m.set(t, b); used.add(t); } return m; }
function state(s) {
  const os = ordersOf(D(), s.id), c = os.filter(o => o.status === 'cooking').sort((a, b) => heat(b) - heat(a));
  if (os.some(o => o.status === 'ready')) return { k: 'rdy', text: 'Food ready' };
  if (c.length) return { k: 'wait', text: `Waiting ${wait(c[0])} min`, h: heat(c[0]) };
  const m = Math.floor(ago(s.at)); return os.length ? { k: 'eat', text: `Eating, ${m} min` } : { k: 'new', text: `Choosing, ${m} min` };
}

/* ---------- The pass ---------- */
function paper(o, room = 46, tall = 270) {
  const h = heat(o), px = v => v / tall * 100, y = 100 - px(room * .5 * Math.max(0, h - .15)), pts = [], n = num(o.id);
  for (let i = 0; i <= 26; i++) pts.push([i * 100 / 26, h > .2 ? y - px((rnd(n + i) * .13 + Math.sin(i / 3 + n) * .05) * room * h) : 100 - (i % 2) * 1.6]);
  const edge = pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)), line = 'M' + edge.join('L'), id = 'p' + o.id;
  const burn = (w, c, a) => `<path d="${line}" fill="none" stroke="${c}" stroke-opacity="${a}" stroke-width="${w}" vector-effect="non-scaling-stroke"/>`;
  return `<clipPath id="${id}"><path d="M0 5H100V${pts.at(-1)[1]}L${[...edge].reverse().join('L')}Z"/></clipPath><g clip-path="url(#${id})"><path d="M0 5H100V100H0Z" fill="#f3ead7"/>${h > .2 ? burn(room * .62 * h, '#b07a3c', .25) + burn(room * .4 * h, '#6b3c17', .4) + burn(room * .24 * h, '#2b1409', .8) + burn(room * .12 * h, '#0d0604', 1) : ''}</g>${h > .75 ? burn(2.5, '#ff7a1f', Math.min(1, (h - .7) * 3)) : ''}`;
}
export function scorch() { document.querySelectorAll('.docket[data-o]').forEach(d => { const o = D().orders.get(d.dataset.o), l = d.querySelector('ul'); if (o) d.querySelector('svg').innerHTML = paper(o, Math.max(10, d.offsetHeight - l.offsetTop - l.offsetHeight), d.offsetHeight); }); }
const kit = o => o.lines.filter(l => l.kit !== false);
const rows = o => sum(kit(o), l => 1 + (l.note ? 1 : 0) + (l.names ? 2 : 0));
const seen = new Set(); let first = true;
function docket(o) {
  const cook = link.me.role === 'kitchen', go = o.status === 'cooking' ? 'Mark ready' : o.type === 'table' ? 'Taken to table' : o.type === 'collection' ? 'Hand over and pay' : 'Give to driver';
  const isNew = !first && !seen.has(o.id); seen.add(o.id);
  return `<article class="docket ${rows(o) > 8 ? 'wider' : rows(o) > 4 ? 'wide' : ''} ${o.status} ${late(o) ? 'late' : ''} ${isNew ? 'in' : ''}" data-key="${o.id}" data-flip data-o="${o.id}" style="--tilt:${(rnd(num(o.id)) * 1.6 - .8).toFixed(2)}deg">
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>
  <div class="dh"><h2>${esc(title(o))}</h2><span>${o.status === 'ready' ? 'Ready' : wait(o) + ' min'}</span></div>
  ${o.due && o.status === 'cooking' ? `<p class="for">For ${clock(o.due)}</p>` : ''}${o.allergy ? `<p class="al">${esc(o.allergy)}</p>` : ''}
  <div>${cook && o.status === 'ready' ? `<button class="go" data-a="cookagain" data-id="${o.id}" data-k="go${o.id}">Back to cooking</button>` : `<button class="go" data-a="pass" data-id="${o.id}" data-k="go${o.id}">${go}</button>`}</div>
  <ul>${kit(o).map(l => `<li class="${l.off ? 'off' : ''}" data-key="${l.k}"><button data-a="strike" data-id="${o.id}" data-l="${l.k}" data-k="st${l.k}" aria-pressed="${!!l.off}"><b>${l.q}</b>${esc(l.n)}${l.names ? `<small>${l.names.map(esc).join('<br>')}</small>` : ''}${l.note ? `<small>${esc(l.note)}</small>` : ''}</button></li>`).join('')}</ul></article>`;
}
const rail = () => { const l = live(); return l.length ? l.map(docket).join('') : '<p class="none" data-key="none">Nothing waiting. The kitchen is clear.</p>'; };

/* ---------- The room ---------- */
const seatsAt = n => { const top = Math.ceil(n / 2), at = (k, d) => Array.from({ length: k }, (_, i) => [(i + 1) / (k + 1) * (k > 1 ? 112 : 100) - (k > 1 ? 6 : 0), d]); return [...at(top, 0), ...at(n - top, 1)]; };
const wide = n => n <= 2 ? 78 : n <= 4 ? 92 : n <= 6 ? 134 : 170;
function drawTable(t, hold) {
  const s = openAt(D(), t.id), st = s ? state(s) : null, pos = seatsAt(t.seats), b = hold.get(t.id), side = ui.side, here = s ? s.tables.indexOf(t.id) : 0;
  let on = '';
  if (s) {
    const before = sum(s.tables.slice(0, here), id => D().tables.get(id)?.seats || 0);
    on = pos.slice(0, Math.max(0, s.party - before)).map(([x, d]) => `<i class="plate" style="left:calc(${x.toFixed(1)}% - 12px);${d ? 'bottom' : 'top'}:4px"></i>`).join('');
    const all = ordersOf(D(), s.id).filter(o => o.status === 'done').flatMap(o => o.lines.flatMap(l => (l.parts || [l.id]).map(id => [l.k + id, D().items.get(id)?.cut]))).filter(x => x[1]), max = t.seats <= 2 ? 4 : t.seats <= 4 ? 5 : 8, cuts = all.slice(here * max, here * max + max), per = Math.ceil(cuts.length / 2);
    on += cuts.map(([k, c], i) => { const row = i < per ? 0 : 1, n = row ? cuts.length - per : per, j = row ? i - per : i; return `<img class="dish" data-key="${k}${i}" src="${ROOT}/img/cut/${c}.webp" alt="" style="left:${((j + .5) / n * 84 + 8).toFixed(1)}%;top:${row ? 69 : 31}%;--r:${Math.round(rnd(t.id * 9 + i) * 50 - 25)}deg;animation-delay:${i * 60}ms">`; }).join('');
  } else on = b ? `<span class="card">${hm(b.time)}<br>${esc(b.name.split(' ').at(-1))}</span>` : `<svg class="fan" viewBox="0 0 30 22" aria-hidden="true"><path d="M15 21L1 8l5 0 0-5 6 2 3-4 3 4 6-2 0 5 5 0z" fill="#fffdf8" stroke="#c9bda6"/><path d="M15 21L6 6M15 21L12 4M15 21L18 4M15 21L24 6" stroke="#c9bda6" fill="none"/></svg>`;
  const text = s ? st.text : b ? `Held for ${b.party}` : `Seats ${t.seats}`, sel = side && (s ? side.sitting === s.id : side.t === t.id || side.tables?.includes(t.id));
  return `<button class="tbl ${st?.k || 'free'} ${sel ? 'on' : ''}" data-key="t${t.id}" data-a="table" data-t="${t.id}" data-k="t${t.id}" aria-label="Table ${t.id}. ${esc(text)}" style="--x:${t.x}%;--y:${t.y}%;--w:${wide(t.seats)}px;--h:${(st?.h || 0).toFixed(2)}">
  <span class="top">${pos.map(([x, d]) => `<i class="${d ? 'b' : ''}" style="left:calc(${x.toFixed(1)}% - 17px);${d ? 'bottom' : 'top'}:-12px"></i>`).join('')}<span class="cloth">${on}</span></span>
  <span class="lab"><b>${t.id}</b><span>${esc(text)}</span></span></button>`;
}
let arranging = null;
pages.orders = () => {
  if (link.me.role === 'kitchen') return `<section id="kitchen" aria-label="Kitchen orders"><div class="rod" aria-hidden="true"></div><div id="rail">${rail()}</div></section>`;
  if (link.me.role === 'driver') return drops();
  const hold = held(), ts = arranging || tables(), open_ = seated(), wall = held_().length ? `<button class="slipline" data-a="go" data-v="${boss() ? 'tonight' : 'orders'}">${plural(held_().length, 'order')} waiting for a manager's OK</button>` : '', unpaid = vals(D().orders).filter(o => o.type !== 'table' && o.status === 'done' && !o.closed && owedOrder(D(), o) > 0);
  return `<div class="service"><section id="pass" aria-label="Kitchen orders"><div class="rod" aria-hidden="true"></div><div id="rail">${rail()}</div></section>
  <section id="room" aria-label="Dining room"><div class="roombar"><p>${arranging ? 'Drag each table to where it stands. Tap one to change its seats.' : `${plural(open_.length, 'party', 'parties')} in the room, ${plural(sum(open_, s => s.party), 'guest')}`}${wall}</p><span>${unpaid.length ? `<button class="quiet" data-a="unpaid" data-k="unpaid">${unpaid.length} out, not paid</button>` : ''}${boss() ? `<button class="quiet" data-a="arrange" data-k="arr" id="arr">${arranging ? 'Save the room' : 'Arrange tables'}</button>` : ''}${arranging ? '<button class="quiet" data-a="addtable" data-k="addtable">Add a table</button>' : ''}</span></div>
  <div id="floor" class="${arranging ? 'arranging' : ''}">${ts.map(t => drawTable(t, hold)).join('')}</div></section></div>`;
};
const held_ = () => vals(D().orders).filter(o => o.status === 'held');
function drops() {
  const l = vals(D().orders).filter(o => o.type === 'delivery' && !o.closed && !['held', 'cancelled'].includes(o.status)).sort((a, b) => a.at < b.at ? -1 : 1);
  return `<div class="page"><h2 class="pt">Deliveries</h2>${l.length ? `<ul class="rows">${l.map(o => `<li data-key="${o.id}"><span class="t">${o.status === 'ready' ? 'Ready' : o.status === 'done' ? 'Out' : wait(o) + ' min'}</span><span><b>${esc(o.name)}</b>, ${esc(o.addr)}<small>${esc(o.phone)}. ${owedOrder(D(), o) > 0 ? gbp(owedOrder(D(), o)) + ' to collect' : 'Paid'}</small></span><span class="act"><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(o.addr)}">Directions</a><a class="btn" href="tel:${digits(o.phone)}">Call</a>${o.status === 'ready' ? `<button class="btn main" data-a="pass" data-id="${o.id}">Taken out</button>` : ''}${o.status === 'done' ? `<button class="btn main" data-a="billo" data-id="${o.id}">Take payment</button>` : ''}</span></li>`).join('')}</ul>` : '<p class="none">Nothing to deliver just now.</p>'}</div>`;
}
export const after = () => { scorch(); first = false; };

/* ---------- The book ---------- */
panels.book = () => {
  const day = ui.side?.day || today(), is = day === today(), all = vals(D().bookings).filter(b => b.day === day && (is ? ['booked', 'asked'] : ['booked', 'asked', 'seated']).includes(b.state)).sort((a, b) => a.time - b.time);
  return `<div class="ph"><h2 tabindex="-1">${is ? "Tonight's book" : dayShort(day)}</h2><button class="quiet" data-a="addb" data-day="${day}" data-k="addb">Add booking</button></div>
  <div class="days"><button class="step" data-a="day" data-v="${addDays(day, -1)}" data-k="dm" aria-label="Day before" ${is ? 'disabled' : ''}>‹</button><input type="date" id="daypick" data-i="day" value="${day}" min="${today()}" aria-label="Day"><button class="step" data-a="day" data-v="${addDays(day, 1)}" data-k="dp" aria-label="Day after">›</button></div>
  ${all.length ? `<ul class="rows">${all.map(b => `<li data-key="${b.id}" class="${is && due(b) < 20 ? 'soon' : ''}"><span class="t">${hm(b.time)}</span><button data-a="bookd" data-id="${b.id}" data-k="b${b.id}" class="name"><b>${esc(b.name)}</b>, ${b.party}<small>${b.state === 'asked' ? 'Needs a manager\'s OK' : b.state === 'seated' ? 'Seated' : esc(b.note || b.phone)}</small></button>${is && b.state === 'booked' ? `<button class="btn" data-a="seatb" data-id="${b.id}" data-k="seat${b.id}">Seat</button>` : '<span></span>'}</li>`).join('')}</ul>` : `<p class="mu">No ${is ? 'more ' : ''}bookings ${is ? 'tonight' : 'for this day'}.</p>`}
  <p class="mu">${all.length ? plural(sum(all, b => b.party), 'guest') + (is ? ' still to come. ' : '. ') : ''}${is ? 'Tap a table to seat walk-ins, add dishes or take payment.' : ''}</p><div class="cottage" aria-hidden="true"></div>`;
};
acts.day = b => open({ v: 'book', day: b.dataset.v }); inputs.day = i => { if (i.value >= today()) { open({ v: 'book', day: i.value }); app.draw(); } };
panels.addb = () => { const b = D().bookings.get(ui.side.id) || { day: ui.side.day || today(), time: 1200, party: 2, name: ui.side.name || '', phone: ui.side.phone || '', note: '' }; return `${head(b.id ? 'Change booking' : 'New booking')}<form data-f="booking" class="form">${field('Name', 'name', b.name, 'required maxlength="40"')}<div class="two">${field('Day', 'day', b.day, `type="date" required min="${today()}"`)}${field('Time', 'time', hhmm(b.time), 'type="time" required')}</div><div class="two">${field('Guests', 'party', b.party, 'type="number" inputmode="numeric" min="1" max="99" required')}${field('Phone', 'phone', b.phone, 'type="tel" maxlength="30"')}</div>${field('Note', 'note', b.note, 'maxlength="120" placeholder="Allergy, birthday, high chair"')}<button class="btn main">${b.id ? 'Save changes' : 'Save booking'}</button></form>`; };
forms.booking = f => { const id = ui.side.id || uid(), a = { id, day: f.day, time: mins(f.time), name: f.name.trim(), phone: f.phone.trim(), party: +f.party, note: f.note.trim() }; if (!a.name) return; if (done('book', a)) { const q = D().bookings.get(id).state === 'asked'; toast(q ? `A table for ${a.party} needs a manager's OK. They have been asked.` : `${a.name} is booked for ${dayShort(a.day)} at ${hm(a.time)}`, ui.side.id ? null : [['bookstate', { id, state: 'cancelled' }]]); ui.page === 'orders' ? open({ v: 'book', day: a.day }) : open(null); } };
acts.addb = b => open({ v: 'addb', day: b.dataset.day }); acts.bookd = b => open({ v: 'bookd', id: b.dataset.id });
panels.bookd = () => { const b = D().bookings.get(ui.side.id); if (!b) return panels.book(); return `${head(b.name)}<p>${dayLong(b.day)} at ${hm(b.time, 1)}, party of ${b.party}.</p>${b.note ? `<p class="al">${esc(b.note)}</p>` : ''}${b.phone ? `<p><a href="tel:${digits(b.phone)}">${esc(b.phone)}</a></p>` : ''}<div class="act">${b.state === 'booked' && b.day === today() ? `<button class="btn main" data-a="seatb" data-id="${b.id}">Seat them</button>` : ''}<button class="btn" data-a="editb" data-id="${b.id}">Change</button></div><div class="act">${b.state === 'booked' && due(b) < 0 ? `<button class="btn" data-a="bstate" data-id="${b.id}" data-v="noshow">Did not come</button>` : ''}<button class="btn" data-a="bstate" data-id="${b.id}" data-v="cancelled">Cancel booking</button></div>`; };
acts.editb = b => open({ v: 'addb', id: b.dataset.id }); acts.bstate = b => { const x = D().bookings.get(b.dataset.id); if (done('bookstate', { id: x.id, state: b.dataset.v }, `${x.name} ${b.dataset.v === 'noshow' ? 'did not come' : 'is cancelled'}`, x.state === 'booked' ? [['bookstate', { id: x.id, state: 'booked' }]] : null)) open({ v: 'book', day: x.day }); };

/* ---------- Seating ---------- */
acts.seatb = b => { const k = D().bookings.get(b.dataset.id); go('orders', { v: 'seat', booking: k.id, party: k.party, name: k.name, tables: best(k.party) }); };
panels.seat = () => { const s = ui.side, f = tables().filter(t => !openAt(D(), t.id) || s.sitting && sit(s.sitting)?.tables.includes(t.id)), room = sum(s.tables, id => D().tables.get(id)?.seats || 0); return `${head(s.sitting ? 'Move to another table' : 'Seat ' + (s.name || 'walk-in'))}<p class="mu">Party of ${s.party}. Tap one table, or several to join them.</p>
  ${f.length ? `<div class="tpick">${f.map(t => `<button data-a="tpick" data-t="${t.id}" data-k="tp${t.id}" aria-pressed="${s.tables.includes(t.id)}"><b>${t.id}</b><small>seats ${t.seats}</small></button>`).join('')}</div>` : '<p>Every table is taken. Clear one by taking its payment.</p>'}
  ${s.tables.length && room < s.party ? `<p class="mu">These seat ${room}. You may need extra chairs.</p>` : ''}<button class="btn main" data-a="dosit" data-k="dosit" ${s.tables.length ? '' : 'disabled'}>${s.tables.length ? `${s.sitting ? 'Move to' : 'Seat at'} table ${[...s.tables].sort((a, b) => a - b).join(' + ')}` : 'Choose a table'}</button>`; };
acts.tpick = b => { const t = +b.dataset.t, s = ui.side; s.tables = s.tables.includes(t) ? s.tables.filter(x => x !== t) : [...s.tables, t]; };
acts.dosit = () => { const s = ui.side; if (s.sitting) { const old = sit(s.sitting).tables; if (done('move', { sitting: s.sitting, tables: s.tables }, 'Moved', [['move', { sitting: s.sitting, tables: old }]])) open({ v: 'table', sitting: s.sitting }); return; } const id = uid(); if (done('seat', { id, tables: s.tables, party: s.party, name: s.name || '', ...(s.booking ? { booking: s.booking } : {}) }, `${s.name || 'Walk-in'} seated at table ${s.tables.join(' + ')}`, [['leave', { sitting: id, unseat: true }]])) open({ v: 'table', sitting: id }); };
acts.table = b => { const t = +b.dataset.t; if (arranging) { if (!dragged) open({ v: 'tedit', t }); return; } if (ui.side?.v === 'seat') { const g = openAt(D(), t); if (!g) return acts.tpick(b); } const s = openAt(D(), t); open(s ? { v: 'table', sitting: s.id } : { v: 'free', t }); };
panels.free = () => { const t = D().tables.get(ui.side.t), b = held().get(t.id); return `${head('Table ' + t.id)}${b ? `<p>Held for ${esc(b.name)}, party of ${b.party}, at ${hm(b.time)}.</p><button class="btn main" data-a="seatb" data-id="${b.id}">Seat ${esc(b.name)}</button>` : ''}<p class="mu">Free, seats ${t.seats}. How many guests?</p><div class="tpick">${Array.from({ length: Math.max(8, t.seats) }, (_, i) => `<button data-a="walkin" data-t="${t.id}" data-n="${i + 1}" data-k="w${i}"><b>${i + 1}</b></button>`).join('')}</div>`; };
acts.walkin = b => { const t = +b.dataset.t, n = +b.dataset.n, id = uid(); if (n > D().tables.get(t).seats + 1) return open({ v: 'seat', party: n, name: '', tables: best(n) }); if (done('seat', { id, tables: [t], party: n, name: '' }, `Table ${t} seated`, [['leave', { sitting: id }]])) open({ v: 'table', sitting: id }); };
const LSTATE = { cooking: 'In the kitchen', ready: 'Ready', done: 'Served' };
panels.table = () => {
  const s = sit(ui.side.sitting); if (!s || s.closed) return panels.book(); const os = ordersOf(D(), s.id), n = sum(os, o => total(o.lines)), last = os.at(-1), fresh = last && last.status === 'cooking' && ago(last.at) < 2.5;
  return `${head('Table ' + tn(s))}<p class="mu">${esc(s.name)}, party of ${s.party}, seated ${clock(s.at)}. ${esc(state(s).text)}.</p>${os.map(o => o.allergy).filter(Boolean).map(a => `<p class="al">${esc(a)}</p>`).join('')}
  <div class="act"><button class="btn main" data-a="add" data-k="add">Add dishes</button><button class="btn" data-a="bill" data-k="bill" ${n ? '' : 'disabled'}>Bill and pay</button></div>
  ${os.length ? `<ul class="rows">${os.flatMap(o => o.lines.map(l => `<li data-key="${l.k}"><span class="t">${l.q}</span><span>${esc(l.n)}<small>${LSTATE[o.status] || ''}${l.names ? '. ' + esc(l.names.join(', ')) : ''}${l.note ? ', ' + esc(l.note) : ''}</small></span><span class="num">${gbp(l.p * l.q)}${boss() ? `<button class="x" data-a="void" data-o="${o.id}" data-l="${l.k}" data-k="v${l.k}" aria-label="Take off one ${esc(l.n)}">Take off</button>` : ''}</span></li>`)).join('')}</ul><p class="sum big"><span>So far</span><span class="num">${gbp(n)}</span></p>` : '<p>Nothing ordered yet.</p>'}
  <div class="act low">${fresh ? `<button class="quiet" data-a="unsend" data-id="${last.id}" data-k="unsend">Take back the last order</button>` : ''}<button class="quiet" data-a="moveto" data-k="moveto">Move or join tables</button>${os.length ? '' : '<button class="quiet" data-a="leave" data-k="leave">They left</button>'}</div>`;
};
acts.moveto = () => { const s = sit(ui.side.sitting); open({ v: 'seat', sitting: s.id, party: s.party, tables: [...s.tables] }); };
acts.leave = () => { if (done('leave', { sitting: ui.side.sitting }, 'The table is free')) open(null); };
acts.void = b => { const o = D().orders.get(b.dataset.o), l = o.lines.find(l => l.k === b.dataset.l); done('void', { order: o.id, k: l.k }, `Took one ${l.n} off`); };
acts.unsend = b => done('unsend', { order: b.dataset.id }, 'The order was taken back');

/* ---------- Arranging the room ---------- */
let dragged = false;
acts.arrange = () => { if (!arranging) { arranging = tables().map(t => ({ ...t })); open(null); return; } if (done('tables', { list: arranging.map(({ id, seats, x, y }) => ({ id, seats, x, y })) }, 'The room is saved')) { arranging = null; open(null); } };
acts.addtable = () => { let id = 1; while (arranging.some(t => t.id === id)) id++; arranging.push({ id, seats: 4, x: 50, y: 50 }); open({ v: 'tedit', t: id }); };
panels.tedit = () => { const t = arranging?.find(t => t.id === ui.side.t); if (!t) return panels.book(); return `${head('Table ' + t.id)}<form data-f="tedit" class="form"><div class="two">${field('Table number', 'id', t.id, 'type="number" min="1" max="99" required')}${field('Seats', 'seats', t.seats, 'type="number" min="1" max="12" required')}</div><button class="btn main">Set</button><button type="button" class="quiet" data-a="rmtable">Remove this table</button></form><p class="mu">Nothing changes for the others until you save the room.</p>`; };
forms.tedit = f => { const t = arranging.find(t => t.id === ui.side.t), id = +f.id; if (id !== t.id && arranging.some(x => x.id === id)) return toast(`There is already a table ${id}`, null, true); t.id = id; t.seats = +f.seats; open(null); };
acts.rmtable = () => { arranging = arranging.filter(t => t.id !== ui.side.t); open(null); };
document.addEventListener('pointerdown', e => {
  const b = e.target.closest?.('#floor .tbl'); if (!arranging || !b) return; dragged = false; const t = arranging.find(t => t.id === +b.dataset.t), r = $('#floor').getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY; b.setPointerCapture(e.pointerId);
  const move = m => { if (!dragged && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return; dragged = true; t.x = Math.round(Math.min(96, Math.max(4, (m.clientX - r.left) / r.width * 100))); t.y = Math.round(Math.min(90, Math.max(10, (m.clientY - r.top) / r.height * 100))); b.style.setProperty('--x', t.x + '%'); b.style.setProperty('--y', t.y + '%'); };
  b.addEventListener('pointermove', move); b.addEventListener('pointerup', () => { b.removeEventListener('pointermove', move); setTimeout(() => dragged = false, 50); }, { once: true });
});

/* ---------- The pass buttons ---------- */
acts.strike = b => { const o = D().orders.get(b.dataset.id), l = o.lines.find(l => l.k === b.dataset.l); act('strike', { order: o.id, k: l.k, off: !l.off }); };
acts.cookagain = b => act('status', { order: b.dataset.id, to: 'cooking' });
acts.pass = b => {
  const o = D().orders.get(b.dataset.id);
  if (o.status === 'cooking') done('status', { order: o.id, to: 'ready' }, `${title(o)} is ready`, [['status', { order: o.id, to: 'cooking' }]]);
  else if (o.type === 'collection' && owedOrder(D(), o) > 0) open({ v: 'bill', order: o.id, hand: true });
  else if (done('status', { order: o.id, to: 'done' }, o.type === 'table' ? `Served to ${title(o).toLowerCase()}` : o.type === 'delivery' ? `${o.name} is on the way` : `Handed to ${o.name}`, [['status', { order: o.id, to: 'ready' }]]) && o.type === 'delivery' && link.me.role !== 'driver' && owedOrder(D(), o) > 0) open(null);
};
acts.unpaid = () => open({ v: 'unpaid' });
panels.unpaid = () => { const l = vals(D().orders).filter(o => o.type !== 'table' && o.status === 'done' && !o.closed && owedOrder(D(), o) > 0); return `${head('Out, not paid')}${l.length ? `<ul class="rows">${l.map(o => `<li data-key="${o.id}"><span class="t">${clock(o.at)}</span><span><b>${esc(o.name)}</b><small>${esc(o.addr || o.phone)}</small></span><button class="btn" data-a="billo" data-id="${o.id}">${gbp(owedOrder(D(), o))}</button></li>`).join('')}</ul>` : '<p class="mu">Everything that went out has been paid.</p>'}`; };
acts.billo = b => open({ v: 'bill', order: b.dataset.id });

/* ---------- The order pad ---------- */
export let draft = null; const keepDraft = () => LS.set('draft', draft); const saved = LS.get('draft');
export const restoreDraft = () => { if (saved && !draft && saved.lines?.length) { draft = saved; if (draft.type === 'table' && !(sit(draft.sitting) && !sit(draft.sitting).closed)) draft = null; else open({ v: 'order' }); } };
const cats = () => ['Popular', 'Set meal', ...new Set(vals(D().items).filter(i => !i.hidden).sort((a, b) => a.sort - b.sort).map(i => i.cat))];
export function start(type, more = {}) { hush(); draft = { type, name: '', phone: '', addr: '', src: 'Phone', allergy: '', time: '', lines: [], cat: popular().length ? 'Popular' : cats()[2], q: '', ...more }; go('orders', { v: 'order' }); keepDraft(); }
acts.new = () => draft && draft.type !== 'table' ? go('orders', { v: 'order' }) : start('collection'); acts.add = () => start('table', { sitting: ui.side.sitting });
const popular = () => { const n = {}; for (const o of vals(D().orders)) for (const l of o.lines) n[l.id] = (n[l.id] || 0) + l.q; return vals(D().items).filter(i => !i.hidden && (i.popular || n[i.id] > 1)).sort((a, b) => (b.popular - a.popular) || (n[b.id] || 0) - (n[a.id] || 0)).slice(0, 14); };
const STEP = ['Choose a starter', 'Choose a main', 'Choose a side or nan'];
function choices() {
  const all = grouped(vals(D().items).filter(i => !i.hidden).sort((a, b) => a.sort - b.sort)), q = draft.q.trim().toLowerCase(), words = q.split(/\s+/), sm = draft.set;
  let list = sm ? all.filter(i => sm.length === 0 ? i.cat === 'Starters' : sm.length === 1 ? !/^(Starters|Rice, Nan & Sides|Drinks)$/.test(i.cat) && !/Thali/.test(i.grp) : /^(Special Side|Nan Breads)$/.test(i.grp)) : q ? all : draft.cat === 'Popular' ? popular() : all.filter(i => i.cat === draft.cat);
  if (q) { list = list.filter(d => words.every(w => (d.name + ' ' + d.cat + ' ' + d.grp).toLowerCase().includes(w))); const exact = d => d.name.toLowerCase() === q, inName = d => words.every(w => d.name.toLowerCase().includes(w)), starts = d => d.name.toLowerCase().startsWith(q); list.sort((a, b) => exact(b) - exact(a) || inName(b) - inName(a) || starts(b) - starts(a)); }
  return list;
}
function dishes() {
  const n = id => sum(draft.lines.filter(l => l.id === id), l => l.q), sm = draft.set; let h = '', grp = '';
  if (!draft.q && !sm && draft.cat === 'Set meal') return `<p class="setm">A starter, a main, a side or nan, and pulao rice for ${gbp(S().setMeal.price)}. Lamb, fish and king prawn mains are ${gbp(S().setMeal.extra)} more.</p><button class="dishbtn" data-a="setgo" data-k="setgo"><span><b>Start a set meal</b></span><span></span><span class="num">${gbp(S().setMeal.price)}</span></button>`;
  for (const d of choices()) { if (!draft.q && d.grp !== grp && d.grp) h += `<p class="grp" data-key="g${esc(d.grp)}">${esc(d.grp)}</p>`; grp = d.grp; h += `<button class="dishbtn" data-key="d${d.id}" data-a="dish" data-id="${d.id}" data-k="d${d.id}" ${d.off ? 'disabled' : ''}><span>${esc(d.name)}${d.descr || draft.q ? `<small>${esc(d.descr || d.cat)}</small>` : ''}</span>${n(d.id) && !sm ? `<span class="has">${n(d.id)}</span>` : '<span></span>'}<span class="num">${d.off ? 'Sold out' : sm ? sm.length === 1 && pricey(d) ? '+' + gbp(S().setMeal.extra) : '' : gbp(d.price)}</span></button>`; }
  return h || '<p class="mu pad0">No dish matches that. Try one word, such as "tikka".</p>';
}
const price = l => l.id === 'set' ? S().setMeal.price + (pricey(D().items.get(l.parts[1])) ? S().setMeal.extra : 0) : D().items.get(l.id)?.price || 0;
const dname = l => l.id === 'set' ? 'Set meal' : D().items.get(l.id)?.name || 'Removed dish';
const sub = () => sum(draft.lines, l => price(l) * l.q);
function block() {
  const d = draft, t = sub(); if (!d.lines.length) return 'Tap a dish to add it.'; const out = d.lines.flatMap(l => l.parts || [l.id]).map(id => D().items.get(id)).find(i => !i || i.off); if (out !== undefined && (!out || out.off)) return `${out?.name || 'A dish'} is sold out. Take it off to go on.`;
  if (d.type === 'table') return ''; if (!d.name.trim() || !d.phone.trim()) return 'Add a name and phone number.'; if (d.type === 'delivery' && !d.addr.trim()) return 'Add the delivery address.';
  if (d.type === 'delivery' && t < S().delivery.min) return `Delivery starts at ${gbp(S().delivery.min)}. Add ${gbp(S().delivery.min - t)} more.`; return '';
}
function tips() { const d = draft, t = S().tips || {}, has = re => d.lines.some(l => re.test(D().items.get(l.id)?.grp || '')); if (d.type !== 'table' && S().busy) return 'The kitchen is busy. Allow 15 minutes longer.'; if (d.type !== 'table' && d.lines.length > 1 && t.nan && !has(/Nan/) && !d.lines.some(l => l.id === 'set')) return 'No nan bread yet. Offer a garlic nan.'; if (t.set && d.lines.length === 1 && d.lines[0].id !== 'set') return `Mention the ${gbp(S().setMeal.price)} set meal.`; return ''; }
function pad() {
  const d = draft, t = sub(), c = S().collection, o = d.type === 'collection' && t >= c.min ? Math.round(t * c.pct / 100) : 0, fee = d.type === 'delivery' && t ? S().delivery.fee : 0, why = block(), tip = tips();
  return `${d.lines.length ? `<ul>${d.lines.map((l, i) => `<li data-key="${l.k}"><span class="qty"><button data-a="qty" data-i="${i}" data-n="-1" data-k="qm${l.k}" aria-label="One less ${esc(dname(l))}">−</button><span>${l.q}</span><button data-a="qty" data-i="${i}" data-n="1" data-k="qp${l.k}" aria-label="One more ${esc(dname(l))}">+</button></span><span>${esc(dname(l))}${l.parts ? `<small>${l.parts.map(p => esc(D().items.get(p)?.name)).join(', ')}, Pulao Rice</small>` : ''}</span>${l.open || l.note ? `<span></span><input id="n-${l.k}" data-i="note" data-n="${i}" value="${esc(l.note)}" placeholder="Mild, no onion" aria-label="Note for ${esc(dname(l))}" maxlength="80" autocomplete="off">` : `<button class="link" data-a="note" data-i="${i}" data-k="nt${l.k}">Note</button>`}</li>`).join('')}</ul>
  <input id="d-allergy" data-i="d" data-d="allergy" value="${esc(d.allergy)}" placeholder="Allergies, shown first in the kitchen" aria-label="Allergies" maxlength="80" autocomplete="off">
  ${o ? `<p class="sum"><span>${c.pct}% off for collection</span><span class="num">-${gbp(o)}</span></p>` : ''}${fee ? `<p class="sum"><span>Delivery</span><span class="num">${gbp(fee)}</span></p>` : ''}<p class="sum big"><span>Total</span><span class="num">${gbp(t - o + fee)}</span></p>` : ''}${tip ? `<p class="tip">${esc(tip)}</p>` : ''}
  <p id="why" class="${d.lines.length ? 'warn' : ''}" ${why ? '' : 'hidden'}>${esc(why)}</p><button class="btn main" id="send" data-a="send" data-k="send" ${why ? 'disabled' : ''}>Send to kitchen</button>`;
}
panels.order = () => {
  const d = draft; if (!d) return panels.book(); const cs = cats(), known = d.known;
  return `<div class="ph"><h2 tabindex="-1">${d.type === 'table' ? 'Table ' + tn(sit(d.sitting)) : 'New order'}</h2><button class="quiet" data-a="drop" data-k="shut">${d.lines.length ? 'Discard' : 'Close'}</button></div>
  ${d.type === 'table' ? '' : d.fold && !missing() ? `<div class="fold"><p><b>${esc(d.name)}</b>, ${esc(d.phone)}<small>${d.type === 'delivery' ? 'Delivery to ' + esc(d.addr) : 'Collection'}, ${d.time ? 'for ' + hm(mins(d.time)) : 'as soon as possible'}. ${esc(d.src)}.</small></p><button class="quiet" data-a="unfold" data-k="unfold">Change</button></div>` : `${seg('type', d.type, [['collection', 'Collection'], ['delivery', 'Delivery']])}
  <div class="two"><label>Phone<input id="d-phone" data-i="d" data-d="phone" type="tel" value="${esc(d.phone)}" autocomplete="off" maxlength="30"></label><label>Name<input id="d-name" data-i="d" data-d="name" value="${esc(d.name)}" autocomplete="off" maxlength="40"></label></div>${known ? `<p class="known">Has ordered ${plural(known.n, 'time')} before.${known.note ? ' ' + esc(known.note) : ''}${known.allergy ? ' Last allergy note: ' + esc(known.allergy) : ''}</p>` : ''}
  ${d.type === 'delivery' ? `<label>Address<input id="d-addr" data-i="d" data-d="addr" value="${esc(d.addr)}" autocomplete="off" maxlength="160" placeholder="Within ${S().delivery.radius} miles"></label>` : ''}
  <div class="two"><label>Ready for<input id="d-time" data-i="d" data-d="time" type="time" value="${esc(d.time)}" aria-label="Ready for, leave empty for as soon as possible"></label><label>Came from<select id="d-src" data-i="d" data-d="src">${['Phone', 'Counter', 'Just Eat', 'Uber Eats', 'Website'].map(x => `<option ${x === d.src ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>`}
  ${d.set ? `<div class="ph"><b>Set meal. ${STEP[d.set.length]}</b><button class="quiet" data-a="setoff" data-k="setoff">Cancel</button></div>` : ''}
  <input id="d-q" data-i="find" type="search" placeholder="Find a dish" aria-label="Find a dish" value="${esc(d.q)}" autocomplete="off" enterkeyhint="done">
  ${d.set ? '' : `<div class="cats" id="cats">${cs.map((c, i) => `<button data-a="cat" data-v="${esc(c)}" data-k="c${i}" aria-pressed="${!d.q && d.cat === c}">${esc(c)}</button>`).join('')}</div>`}
  <div class="dishes" id="dishes">${dishes()}</div><div class="pad" id="pad">${pad()}</div>`;
};
const missing = () => !draft.name.trim() || !draft.phone.trim() || draft.type === 'delivery' && !draft.addr.trim();
acts.unfold = () => { draft.fold = false; };
acts.drop = () => { const s = draft?.type === 'table' && draft.sitting, old = draft; draft = null; keepDraft(); open(s ? { v: 'table', sitting: s } : null); if (old.lines.length) toast('Order discarded', () => { draft = old; keepDraft(); go('orders', { v: 'order' }); }); };
acts.type = b => { draft.type = b.dataset.v; keepDraft(); }; acts.cat = b => { draft.cat = b.dataset.v; draft.q = ''; $('#d-q').value = ''; $('#dishes').scrollTop = 0; };
acts.setgo = () => { draft.set = []; draft.q = ''; $('#dishes').scrollTop = 0; }; acts.setoff = () => { draft.set = null; };
function addDish(id) {
  if (!draft.lines.length) draft.fold = true;
  if (draft.set) { draft.set.push(id); draft.q = ''; $('#d-q').value = ''; $('#dishes').scrollTop = 0; if (draft.set.length === 3) { draft.lines.push({ k: uid(), id: 'set', q: 1, note: '', parts: draft.set }); draft.set = null; } }
  else { const l = draft.lines.find(l => l.id === id && !l.note && !l.open); l ? l.q++ : draft.lines.push({ k: uid(), id, q: 1, note: '' }); }
  keepDraft(); setTimeout(() => { const u = $('#pad ul'); if (u) u.scrollTop = 1e4; });
}
acts.dish = b => addDish(b.dataset.id);
acts.qty = b => { const l = draft.lines[b.dataset.i]; l.q = Math.min(99, l.q + +b.dataset.n); if (l.q < 1) draft.lines.splice(b.dataset.i, 1); keepDraft(); };
acts.note = b => { const l = draft.lines[b.dataset.i]; l.open = true; setTimeout(() => $('#n-' + CSS.escape(l.k))?.focus()); };
inputs.note = i => { draft.lines[i.dataset.n].note = i.value; keepDraft(); };
inputs.find = i => { draft.q = i.value; $('#dishes').scrollTop = 0; app.draw(); };
let look = 0;
inputs.d = async i => {
  draft[i.dataset.d] = i.value; keepDraft(); app.draw();
  if (i.dataset.d === 'phone' && digits(i.value).length >= 10) { const mine = ++look, c = await customer(i.value).catch(() => null); if (mine !== look || !draft) return; draft.known = c && { ...c, note: D().people.get(digits(i.value))?.note }; if (c) { draft.name ||= c.name; draft.addr ||= c.addr; } app.draw(); }
};
export const enterDish = () => { const d = draft?.q.trim() && choices().find(d => !d.off); if (d) { addDish(d.id); draft.q = ''; $('#d-q').value = ''; return true; } };
acts.send = () => {
  if (block()) return; const d = draft, id = uid(); let due_ = null;
  if (d.type !== 'table' && d.time) { let t = moment(today(), mins(d.time)); if (mins(d.time) < 240) t += 864e5; if (t > now()) due_ = new Date(t).toISOString(); }
  if (!act('order', { id, type: d.type, ...(d.sitting ? { sitting: d.sitting } : { name: d.name.trim(), phone: d.phone.trim(), addr: d.type === 'delivery' ? d.addr.trim() : '', src: d.src }), allergy: d.allergy.trim(), due: due_, lines: d.lines.map(({ k, id, q, note, parts }) => ({ k, id, q, note: note.trim(), ...(parts ? { parts } : {}) })) })) return;
  const o = D().orders.get(id); draft = null; keepDraft(); open(o.sitting ? { v: 'table', sitting: o.sitting } : null); o.status === 'held' ? toast('This large order needs a manager\'s OK before it cooks. They have been asked.') : toast(`${title(o)} sent to the kitchen`, [['unsend', { order: id }]]);
};

/* ---------- The bill ---------- */
acts.bill = () => open({ v: 'bill', sitting: ui.side.sitting });
function owing() { const x = ui.side; if (x.order) { const o = D().orders.get(x.order); return { o, ls: o.lines, name: title(o), due: owedOrder(D(), o), t: total(o.lines), off: offOf(o), fee: o.fee, disc: o.disc, paid: paidFor(D(), 'order_id', o.id), closed: o.closed, key: { order: o.id }, pays: vals(D().payments).filter(p => p.order_id === o.id) }; } const s = sit(x.sitting), os = ordersOf(D(), s.id), ls = os.flatMap(o => o.lines); return { s, ls, name: 'Table ' + tn(s), due: owedSitting(D(), s), t: total(ls), off: 0, fee: 0, disc: s.disc, paid: paidFor(D(), 'sitting', s.id), closed: s.closed, key: { sitting: s.id }, pays: vals(D().payments).filter(p => p.sitting === s.id), cooking: os.some(o => o.status !== 'done') }; }
panels.bill = () => {
  const b = owing(), x = ui.side, n = x.split || 1, merged = Object.values(b.ls.reduce((m, l) => { const k = l.id + (l.parts || ''); (m[k] ||= { ...l, q: 0 }).q += l.q; return m; }, {})); if (b.closed) return `${head(b.name)}<p>This has been paid.</p>`;
  const share = Math.min(b.due, x.amt ?? (n > 1 ? Math.ceil((b.due + b.paid) / n) : b.due)), pct = b.disc ? Math.round((b.t - b.off + b.fee) * b.disc / 100) : 0;
  return `${head(b.name)}<div class="bill" id="bill"><p class="btitle">${esc(S().name)}</p>${merged.map(l => `<p class="sum"><span>${l.q} ${esc(l.n)}</span><span class="num">${gbp(l.p * l.q)}</span></p>`).join('')}<hr>
  ${b.off ? `<p class="sum"><span>${b.o.off_pct}% off for collection</span><span class="num">-${gbp(b.off)}</span></p>` : ''}${b.fee ? `<p class="sum"><span>Delivery</span><span class="num">${gbp(b.fee)}</span></p>` : ''}${pct ? `<p class="sum"><span>${b.disc}% off</span><span class="num">-${gbp(pct)}</span></p>` : ''}${b.paid ? `<p class="sum"><span>Already paid</span><span class="num">-${gbp(b.paid)}</span></p>` : ''}<p class="sum big"><span>To pay</span><span class="num">${gbp(b.due)}</span></p><p class="bfoot">${esc(S().address)}. ${esc(S().phone)}</p></div>
  ${b.s ? `<div class="sum mid"><span>Split between</span><span class="qty"><button data-a="split" data-n="-1" data-k="sm" aria-label="Fewer people">−</button><span>${n}</span><button data-a="split" data-n="1" data-k="sp" aria-label="More people">+</button></span></div>` : ''}
  <label>Paying now<input id="payamt" data-i="payamt" inputmode="decimal" value="${x.typed ?? (share / 100).toFixed(2)}"></label>
  ${b.cooking ? '<p class="mu">Some food has not been served yet.</p>' : ''}<div class="act"><button class="btn main" data-a="pay" data-v="card" data-k="pc" ${b.due < 0 ? 'disabled' : ''}>Paid by card</button><button class="btn main" data-a="pay" data-v="cash" data-k="pm">Paid in cash</button></div>
  <div class="act low"><button class="quiet" data-a="print" data-k="print">Print the bill</button>${boss() ? `<span class="disc">${seg('disc', b.disc, [[0, 'Full'], [10, '10% off'], [20, '20% off'], [50, 'Half']])}</span>` : ''}</div><p class="mu">This records the payment. Take the money on your card machine or till as usual.</p>`;
};
acts.split = b => { const x = ui.side; x.split = Math.min(20, Math.max(1, (x.split || 1) + +b.dataset.n)); x.amt = x.typed = undefined; const i = $('#payamt'), o = owing(); if (i) i.value = (Math.min(o.due, x.split > 1 ? Math.ceil((o.due + o.paid) / x.split) : o.due) / 100).toFixed(2); };
inputs.payamt = i => { ui.side.typed = i.value; }; acts.disc = b => { done('disc', { ...owing().key, pct: +b.dataset.v }); ui.side.typed = undefined; };
acts.print = () => { document.body.classList.add('printing'); window.print(); document.body.classList.remove('printing'); };
acts.pay = b => {
  const o = owing(), amt = pence($('#payamt').value), id = uid(), hand = ui.side.hand; if (!(amt >= 0)) return toast('Type the amount, for example 24.50', null, true);
  if (!act('pay', { id, how: b.dataset.v, amt, ...o.key })) return; const left = o.due - amt; ui.side.typed = undefined;
  if (left > 0) { const x = ui.side; const i = $('#payamt'); toast(`${gbp(amt)} paid, ${gbp(left)} to go`, [['unpay', { id }]]); if (x.split > 1) { const next = Math.min(left, Math.ceil((o.due + o.paid) / x.split)); i.value = (next / 100).toFixed(2); } else i.value = (left / 100).toFixed(2); return; }
  if (hand) act('status', { order: o.o.id, to: 'done' }); open(null); toast(`${o.name} paid ${gbp(amt)}`, [...(hand ? [['status', { order: o.o.id, to: 'ready' }]] : []), ['unpay', { id }]]);
};
