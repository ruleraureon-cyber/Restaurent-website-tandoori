// Orders and tables: the kitchen board, the dining room, the bookings, the order pad and the bill.
import { ui, link, act, now, vals, D, S, boss, pages, panels, acts, forms, inputs, changes, open, go, ago, toast, hush, done, head, field, choose, btn, quiet, shot, sect, top, app, LS, pence } from './state.js';
import { uid, customer } from './link.js';
import { total, sum, gbp, owedOrder, owedSitting, ordersOf, offOf, openAt, paidFor, pricey } from './rules.js';
import { $, esc, hm, clock, mins, lon, workday, addDays, moment, dayShort, dayLong, plural, digits, grouped } from './util.js';
import { spot } from './start.js';

/* ---------- Reading ---------- */
export const today = () => workday(now());
const FLOW = ['new', 'cooking', 'ready'], NEXT = { new: 'cooking', cooking: 'ready', ready: 'done' };
export const live = () => vals(D().orders).filter(o => FLOW.includes(o.status) && !o.closed).sort((a, b) => FLOW.indexOf(a.status) - FLOW.indexOf(b.status) || (a.at < b.at ? -1 : 1));
const started = o => o.due ? Math.max(Date.parse(o.at), Date.parse(o.due) - S().target[o.type] * 6e4) : Date.parse(o.at);
export const wait = o => Math.max(0, Math.floor((now() - Date.parse(o.at)) / 6e4));
export const late = o => ['new', 'cooking'].includes(o.status) && (now() - started(o)) / 6e4 >= S().target[o.type];
const sit = id => D().sittings.get(id), both = l => l.join(' and ');
export const title = o => o.sitting ? 'Table ' + both(sit(o.sitting)?.tables || []) : o.name;
export const worth = o => owedOrder(D(), o) + paidFor(D(), 'order_id', o.id);
export const from = o => o.src === 'Phone' && link.practice ? 'Phone' : o.src;
export const KIND = { table: 'eating in', collection: 'collection', delivery: 'delivery' };
const tables = () => vals(D().tables).filter(t => !t.gone).sort((a, b) => a.id - b.id);
export const seated = () => vals(D().sittings).filter(s => !s.closed);
export const coming = (day = today()) => vals(D().bookings).filter(b => b.day === day && b.state === 'booked').sort((a, b) => a.time - b.time);
export const waitingList = () => vals(D().bookings).filter(b => b.day === today() && b.state === 'waiting').sort((a, b) => a.time - b.time);
const STAY = 90, people = n => plural(n, 'person', 'people'), minute = () => { const m = lon(now()).min; return m < 240 ? m + 1440 : m; };
// The smallest table that fits, or the closest few that together do
function best(n, f) {
  const one = f.filter(t => t.seats >= n).sort((a, b) => a.seats - b.seats || a.id - b.id)[0]; if (one) return [one.id];
  let win = null; const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const a of f) { const near = [...f].sort((x, y) => dist(a, x) - dist(a, y)); for (let k = 2; k <= 5; k++) { const g = near.slice(0, k); if (g.length === k && sum(g, t => t.seats) >= n) { const c = k * 100 + sum(g, t => dist(a, t)); if (!win || c < win.c) win = { c, ids: g.map(t => t.id) }; break; } } }
  return (win?.ids || []).sort((a, b) => a - b);
}
// Which table each booking of a day gets. Guests already sitting keep theirs for an hour and a half.
function plan(day = today()) {
  const got = new Map(), at = new Map(), use = tables().map(t => { const s = day === today() && openAt(D(), t.id); return { ...t, until: s ? Math.max(minute() + 15, lon(s.at).min + STAY) : 0 }; });
  for (const b of coming(day)) { const l = best(b.party, use.filter(t => t.until <= b.time)); got.set(b.id, l); for (const id of l) { use.find(t => t.id === id).until = b.time + STAY; if (!at.has(id)) at.set(id, b); } }
  return { got, at };
}
const keptFor = (t, p) => { const b = p.at.get(t.id); return b && b.time - minute() < 60 ? b : null; };

/* ---------- The kitchen ---------- */
let kind = 'all'; const more = new Set(), seen = new Set(); let picked = null, bday = '';
const MOVE = { new: 'Start cooking', cooking: 'Mark as ready', ready: 'Mark as handed over' }, HEADS = { new: 'New', cooking: 'Cooking', ready: 'Ready' }, NONE = { new: 'No new orders.', cooking: 'Nothing is cooking.', ready: 'Nothing is ready yet.' };
const paidWord = o => { const due = o.sitting ? owedSitting(D(), sit(o.sitting)) : owedOrder(D(), o), off = offOf(o) ? `, after ${o.off_pct}% off` : ''; return due > 0 ? (/Eats|Just Eat/.test(o.src) ? 'Paid online.' : `Not paid yet${off}.`) : 'Paid.'; };
const drivers = () => vals(D().staff).filter(s => s.active && s.role === 'driver').map(s => s.name);
function ticket(o) {
  const cook = link.me.role === 'kitchen', on = more.has(o.id), who = title(o), slow = late(o);
  return `<article class="tk" data-key="${o.id}" id="tk-${o.id}"><header>${o.no} ${esc(who)}${slow ? ` <span>${wait(o)} min</span>` : ''}</header><p>${clock(o.at, 1)}, ${KIND[o.type]}, ${gbp(o.sitting ? total(o.lines) : worth(o))}</p>${o.due ? `<p class="note">Wanted for ${clock(o.due, 1)}</p>` : ''}
  <ul>${o.lines.map(l => `<li><b>${l.q}</b><span>${esc(l.n)}${l.names ? `<br>${l.names.map(esc).join('<br>')}` : ''}${l.note ? `<br><strong>${esc(l.note)}</strong>` : ''}</span></li>`).join('')}</ul>${o.allergy ? `<p class="note">${esc(o.allergy)}</p>` : ''}
  ${btn(MOVE[o.status], 'move', { id: o.id, key: 'move' }, '', `, order ${o.no}`)}${on ? `<div class="extra-info"><p>From ${o.src === 'Phone' && link.practice ? 'Phone AI' : esc(o.src)}. ${paidWord(o)}</p>${o.phone ? `<p><a href="tel:${digits(o.phone)}">${esc(o.phone)}</a></p>` : ''}${o.addr && o.type === 'delivery' ? `<p>${esc(o.addr)}</p>` : ''}
    ${o.type === 'delivery' ? `<label class="driver">Driver ${choose('driver', o.driver || '', [['', 'Not chosen'], ...new Set([...drivers(), ...(o.driver ? [o.driver] : [])])], `data-id="${o.id}"`)}</label>` : ''}
    ${o.status !== 'new' ? quiet(o.status === 'ready' ? 'Back to cooking' : 'Not ready to cook yet', 'back', { id: o.id }) : ''}${o.sitting && !cook ? quiet('See the table and bill', 'seetable', { id: o.id }) : ''}${!o.sitting && !cook && owedOrder(D(), o) > 0 ? quiet('Take the payment', 'billo', { id: o.id }) : ''}${cook ? '' : quiet('Cancel order', 'cancel', { id: o.id }, `, order ${o.no}`)}</div>` : ''}
  <button type="button" class="quiet" data-a="more" data-id="${o.id}" aria-expanded="${on}">${on ? 'Less' : 'More'}<span class="sr"> about order ${o.no}</span></button></article>`;
}
const finished = () => vals(D().orders).filter(o => o.status === 'done' && workday(o.at) === today()).sort((a, b) => b.no - a.no);
const finrow = o => { const due = o.type !== 'table' && !o.closed ? owedOrder(D(), o) : 0; return `<li data-key="${o.id}"><b>${clock(o.at, 1)}</b><span>${o.no} ${esc(title(o))}, ${esc(from(o))}</span>${due > 0 && link.me.role !== 'kitchen' ? btn(`Take ${gbp(due)}`, 'billo', { id: o.id }, '', `from ${title(o)}`) : `<span>${gbp(o.type === 'table' ? total(o.lines) : worth(o))}</span>`}</li>`; };
function kitchen() {
  const l = live(), of = k => l.filter(o => k === 'all' || o.type === k), show = of(kind), fin = finished();
  return `<section class="kitchen" aria-labelledby="kitchen"><div class="head"><h2 id="kitchen">Kitchen</h2><div class="days" role="group" aria-label="Show">${[['all', 'All'], ['table', 'Eating in'], ['delivery', 'Delivery'], ['collection', 'Collection']].map(([k, t]) => `<button type="button" class="btn" data-a="kind" data-v="${k}" data-key="k${k}" aria-pressed="${kind === k}">${t} <b class="num">${of(k).length}</b></button>`).join('')}</div></div>
  <div class="board">${FLOW.map(s => { const t = show.filter(o => o.status === s); return `<section class="${s}" data-key="${s}"><h3>${HEADS[s]} <b class="num">${t.length}</b></h3><div class="tickets" tabindex="0" role="group" aria-label="${HEADS[s]} orders">${t.map(ticket).join('') || `<p class="empty">${NONE[s]}</p>`}</div></section>`; }).join('')}</div>
  <section class="card more-orders" aria-labelledby="finished"><div class="hd"><h3 id="finished">Finished today (${fin.length})</h3>${fin.length > 3 ? btn('Show all', 'allfin') : ''}</div>${fin.length ? `<ul class="rows">${fin.slice(0, 3).map(finrow).join('')}</ul>` : '<p class="soft">None yet.</p>'}</section></section>`;
}
acts.kind = b => { kind = b.dataset.v; }; acts.more = b => { const id = b.dataset.id; more.has(id) ? more.delete(id) : more.add(id); };
acts.allfin = () => open({ v: 'allfin' }); panels.allfin = () => `${head(`Finished today (${finished().length})`)}<ul class="rows">${finished().map(finrow).join('')}</ul>`;
const APP = /Just Eat|Uber Eats/;
acts.move = b => {
  const o = D().orders.get(b.dataset.id), to = NEXT[o.status], back = [['status', { order: o.id, to: o.status }]], who = `Order ${o.no}`; more.delete(o.id);
  if (to !== 'done') return done('status', { order: o.id, to }, `${who} is ${to}`, o.status === 'new' ? null : back);
  const due = o.type === 'table' ? 0 : owedOrder(D(), o);
  if (due > 0 && APP.test(o.src)) { const id = uid(); if (act('pay', { id, how: 'card', amt: due, order: o.id })) done('status', { order: o.id, to }, `${who} is handed over`, [['unpay', { id }], ...back]); return; }
  if (due > 0 && o.type === 'collection') return open({ v: 'bill', order: o.id, hand: true });
  done('status', { order: o.id, to }, `${who} is handed over`, back);
};
acts.back = b => { const o = D().orders.get(b.dataset.id); done('status', { order: o.id, to: 'cooking' }, `Order ${o.no} is cooking again`); };
changes.driver = i => done('driver', { order: i.dataset.id, driver: i.value }, i.value ? `${i.value} is taking it` : 'No driver chosen');
acts.seetable = b => { const o = D().orders.get(b.dataset.id); picked = sit(o.sitting).tables[0]; setTimeout(() => $('#picked')?.scrollIntoView({ block: 'center', behavior: 'smooth' })); };
acts.cancel = b => open({ v: 'cancel', id: b.dataset.id });
panels.cancel = () => { const o = D().orders.get(ui.side.id), fresh = ago(o.at) < 2.8; return `${head(`Cancel order ${o.no}?`)}<p>${esc(title(o))}, ${gbp(o.sitting ? total(o.lines) : worth(o))}. The kitchen stops it, and the portions go back into stock.</p>${fresh || boss() ? `<div class="act sure">${btn('Keep it', 'shut')}${btn('Cancel the order', 'docancel', { id: o.id }, 'main')}</div>` : `<p class="soft">It was sent more than three minutes ago, so a manager has to cancel it.</p>`}`; };
acts.docancel = b => { const o = D().orders.get(b.dataset.id); let ok = true; if (ago(o.at) < 2.8) ok = act('unsend', { order: o.id }); else for (const l of o.lines) for (let i = 0; i < l.q && ok; i++) ok = act('void', { order: o.id, k: l.k }); open(null); if (ok) toast(`Order ${o.no} is cancelled`); };

/* ---------- The dining room ---------- */
const look = (t, p) => { const s = openAt(D(), t.id), b = !s && keptFor(t, p); return s ? { k: 'taken', a: s.name === 'Walk-in' ? 'Guests' : s.name, b: Math.max(0, Math.floor(ago(s.at))) + ' min', s } : b ? { k: 'kept', a: b.name, b: hm(b.time, 1), bk: b } : { k: 'free', a: 'Free', b: plural(t.seats, 'seat') }; };
function room() {
  const p = plan(), ts = tables().map(t => ({ t, ...look(t, p) })), n = k => ts.filter(x => x.k === k).length, x = ts.find(x => x.t.id === picked) || ts.find(x => x.k === 'kept') || ts[0], w = waitingList(); if (x) picked = x.t.id;
  return `<section id="room" class="room" aria-labelledby="room-title"><div class="head"><h2 id="room-title">Dining room</h2><p class="legend"><span class="free">${n('free')} free</span><span class="kept">${n('kept')} booked</span><span class="taken">${n('taken')} taken</span></p></div><p class="soft hint">Press a table for its options.</p>
  <div class="floor" role="group" aria-label="Tables">${ts.map(x => `<button type="button" class="${x.k}" data-a="table" data-t="${x.t.id}" data-key="t${x.t.id}" aria-pressed="${x.t.id === picked}"><b><span class="sr">Table </span>${x.t.id}</b><span>${esc(x.a)}</span><small>${x.b}</small></button>`).join('')}</div>${x ? card(x) : ''}
  <section class="waiting" aria-labelledby="wait-title"><div class="hd"><h3 id="wait-title">${w.length ? `${plural(w.length, 'party', 'parties')} waiting` : 'Nobody is waiting'}</h3>${btn('Add someone', 'addwait')}</div>${w.length ? `<ul class="rows">${w.map(b => `<li data-key="${b.id}"><b>${b.party}</b><span>${esc(b.name)}<br><span class="soft">Since ${hm(b.time, 1)}</span></span><span class="act">${btn('Seat them', 'seatb', { id: b.id }, '', b.name)}${btn('Left', 'bstate', { id: b.id, v: 'cancelled' }, '', b.name)}</span></li>`).join('')}</ul>` : ''}</section>${boss() ? quiet('Change the tables', 'arrange') : ''}</section>`;
}
function card({ t, k, s, bk }) {
  if (!s) return `<div class="card" role="group" aria-labelledby="picked"><div class="hd"><h3 id="picked">Table ${t.id}</h3><span class="pill ${bk ? 'wait' : 'good'}">${bk ? 'Booked' : 'Free'}</span></div><p class="soft">${plural(t.seats, 'seat')}. ${bk ? `Kept for ${esc(bk.name)}, ${people(bk.party)} at ${hm(bk.time, 1)}.` : 'Nobody has booked it for the next hour.'}</p><div class="act">${bk ? btn(`${bk.name} is here`, 'seatb', { id: bk.id }, 'main') : btn('Seat new guests', 'walkin', { t: t.id }, 'main')}${btn('Add an order', 'add', { t: t.id })}</div></div>`;
  const os = ordersOf(D(), s.id), due = owedSitting(D(), s), some = paidFor(D(), 'sitting', s.id), merged = merge(os.flatMap(o => o.lines));
  return `<div class="card" role="group" aria-labelledby="picked"><div class="hd"><h3 id="picked">Table ${both(s.tables)}</h3><span class="pill hot">Taken</span></div><p class="soft">${plural(sum(s.tables, id => D().tables.get(id)?.seats || 0), 'seat')}. ${esc(s.name === 'Walk-in' ? 'Guests' : s.name)}, since ${clock(s.at, 1)}.</p>
  ${merged.length ? `<ul class="rows">${merged.map(l => `<li data-key="${esc(l.id + (l.parts || ''))}"><b>${l.q}</b><span>${esc(l.n)}</span><span>${gbp(l.p * l.q)}</span></li>`).join('')}</ul><p class="total"><span>${some || s.disc ? 'Left to pay' : 'Bill'}</span><b>${gbp(due)}</b></p>` : '<p class="empty">No order yet.</p>'}
  <div class="act">${btn('Add an order', 'add', { t: t.id })}${merged.length ? btn('Paid by card', 'paid', { id: s.id, v: 'card' }) + btn('Paid by cash', 'paid', { id: s.id, v: 'cash' }) : btn('They left', 'leave', { id: s.id })}</div><div class="act">${merged.length ? quiet('Split, print or change the bill', 'bill', { id: s.id }) : ''}${quiet('Move tables', 'moveto', { id: s.id })}</div></div>`;
}
const merge = ls => Object.values(ls.reduce((m, l) => { const k = l.id + (l.parts || ''); (m[k] ||= { ...l, q: 0 }).q += l.q; return m; }, {}));
acts.table = b => { picked = +b.dataset.t; if (innerWidth < 1000) setTimeout(() => $('#picked')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30); };
acts.paid = b => { const s = sit(b.dataset.id), amt = owedSitting(D(), s), id = uid(); done('pay', { id, how: b.dataset.v, amt, sitting: s.id }, `Table ${both(s.tables)} paid ${gbp(amt)}`, amt > 0 ? [['unpay', { id }]] : null); };
acts.leave = b => { const s = sit(b.dataset.id); done('leave', { sitting: s.id }, `Table ${both(s.tables)} is free`); };
acts.walkin = b => open({ v: 'walkin', t: +b.dataset.t });
panels.walkin = () => `${head(`Seat guests at table ${ui.side.t}`)}<form class="ask" data-f="walkin">${field('Name, if you want it', 'name', '', 'maxlength="40"')}${field('People', 'party', D().tables.get(ui.side.t).seats, 'type="number" min="1" max="40" required')}<p class="err" role="alert">${esc(ui.side.err || '')}</p><button class="btn main">Seat them</button></form>`;
forms.walkin = f => { const t = ui.side.t, n = +f.party, id = uid(), a = { name: f.name.trim() || 'Guests', party: n }; if (!(n > 0)) return ui.side.err = 'How many people?'; if (n > D().tables.get(t).seats + 1) return open({ v: 'seat', ...a, tables: [t] }); if (done('seat', { id, tables: [t], ...a }, `Table ${t} is taken`, [['leave', { sitting: id }]])) { picked = t; open(null); } };
// "They're here": straight to the table that was kept, or a choice if it is not free yet
acts.seatb = b => { const k = D().bookings.get(b.dataset.id), ts = plan().got.get(k.id) || best(k.party, tables().filter(t => !openAt(D(), t.id))), ok = ts.length && ts.every(t => !openAt(D(), t)); if (!ok) return open({ v: 'seat', booking: k.id, party: k.party, name: k.name, tables: [] }); const id = uid(); if (done('seat', { id, tables: ts, party: k.party, name: k.name, booking: k.id }, `${k.name} is at table ${both(ts)}`, [['leave', { sitting: id, unseat: true }]])) picked = ts[0]; };
panels.seat = () => { const s = ui.side, f = tables().filter(t => !openAt(D(), t.id) || s.sitting && sit(s.sitting)?.tables.includes(t.id)), r = sum(s.tables, id => D().tables.get(id)?.seats || 0); return `${head(s.sitting ? 'Move to another table' : 'Choose a table for ' + (s.name || 'them'))}<p class="soft">${people(s.party)}. Press one table, or several to put them together.</p>
  ${f.length ? `<div class="tpick">${f.map(t => `<button type="button" data-a="tpick" data-t="${t.id}" data-key="p${t.id}" aria-pressed="${s.tables.includes(t.id)}"><b>${t.id}</b><small>${plural(t.seats, 'seat')}</small></button>`).join('')}</div>` : '<p class="empty">Every table is taken.</p>'}${s.tables.length && r < s.party ? `<p class="soft">These have ${r} seats, so you need more chairs.</p>` : ''}<div class="act">${btn(s.tables.length ? `Table ${both([...s.tables].sort((a, b) => a - b))}` : 'Choose a table', 'dosit', { disabled: !s.tables.length }, 'main')}</div>`; };
acts.tpick = b => { const t = +b.dataset.t, s = ui.side; s.tables = s.tables.includes(t) ? s.tables.filter(x => x !== t) : [...s.tables, t]; };
acts.dosit = () => { const s = ui.side; picked = s.tables[0]; if (s.sitting) { const old = sit(s.sitting).tables; if (done('move', { sitting: s.sitting, tables: s.tables }, 'Moved', [['move', { sitting: s.sitting, tables: old }]])) open(null); return; } const id = uid(); if (done('seat', { id, tables: s.tables, party: s.party, name: s.name || '', ...(s.booking ? { booking: s.booking } : {}) }, `${s.name} is at table ${both(s.tables)}`, [['leave', { sitting: id, unseat: true }]])) open(null); };
acts.moveto = b => { const s = sit(b.dataset.id); open({ v: 'seat', sitting: s.id, party: s.party, tables: [...s.tables] }); };
acts.addwait = () => open({ v: 'addwait' });
panels.addwait = () => `${head('Add to the waiting list')}<form class="ask" data-f="addwait">${field('Name', 'name', '', 'maxlength="40"')}${field('People', 'party', 2, 'type="number" min="1" max="20"')}<p class="err" role="alert">${esc(ui.side.err || '')}</p><button class="btn main">Add to the list</button></form>`;
forms.addwait = f => { const name = f.name.trim(), id = uid(); if (!name) return ui.side.err = 'Type a name.'; if (!(+f.party > 0)) return ui.side.err = 'How many people?'; if (done('book', { id, day: today(), time: lon(now()).min, name, party: +f.party, phone: '', note: '', state: 'waiting' }, `${name} is on the waiting list`, [['bookstate', { id, state: 'cancelled' }]])) open(null); };
// The owner's own tables
acts.arrange = () => open({ v: 'arrange', list: tables().map(t => ({ ...t })) });
panels.arrange = () => `${head('Your tables')}<p class="soft">Give each table its number and seats. Tables that can be pushed together should have numbers close to each other.</p><ul class="arrange">${ui.side.list.map((t, i) => `<li data-key="a${i}"><label class="unit">Table <input type="number" min="1" max="99" data-i="tset" data-n="${i}" data-d="id" value="${t.id}"></label><label class="unit"><input type="number" min="1" max="12" data-i="tset" data-n="${i}" data-d="seats" value="${t.seats}">seats</label>${quiet('Remove', 'trm', { n: i }, `table ${t.id}`)}</li>`).join('')}</ul><p class="err" role="alert">${esc(ui.side.err || '')}</p><div class="act">${btn('Add a table', 'tadd')}${btn('Save', 'tsave', {}, 'main')}</div>`;
inputs.tset = i => { ui.side.list[i.dataset.n][i.dataset.d] = Math.floor(+i.value); }; acts.trm = b => { ui.side.list.splice(b.dataset.n, 1); }; acts.tadd = () => { ui.side.list.push({ id: Math.max(0, ...ui.side.list.map(t => t.id || 0)) + 1, seats: 4 }); };
acts.tsave = () => { const l = ui.side.list; if (!l.length || l.some(t => !(t.id > 0 && t.seats > 0))) return ui.side.err = 'Every table needs a number and seats.'; if (l.some(t => t.id > 99 || t.seats > 12)) return ui.side.err = 'Table numbers go up to 99, and one table can have up to 12 seats.'; if (new Set(l.map(t => t.id)).size < l.length) return ui.side.err = 'Two tables have the same number.'; if (done('tables', { list: [...l].sort((a, b) => a.id - b.id).map((t, i) => ({ id: t.id, seats: t.seats, ...spot(i) })) }, 'Your tables are saved')) open(null); };

/* ---------- Bookings ---------- */
const TIMES = [720, 735, 750, 765, 780, 795, 810, 825, ...Array.from({ length: 23 }, (_, i) => 1020 + i * 15)];
const special = d => ({ '12-25': 'Christmas Day', '12-26': 'Boxing Day' })[d.slice(5)];
const dayWord = d => d === today() ? 'Today' : special(d) || dayShort(d);
function days() { const t = today(), l = new Set(Array.from({ length: 7 }, (_, i) => addDays(t, i))), y = +t.slice(0, 4); for (const b of vals(D().bookings)) if (b.day >= t && ['booked', 'asked'].includes(b.state)) l.add(b.day); for (const d of ['12-25', '12-26']) l.add([y, y + 1].map(y => `${y}-${d}`).find(x => x >= t)); l.add(bday); return [...l].sort().map(d => [d, dayWord(d)]); }
export const inRoom = (day, m) => { const inn = seated().filter(s => day === today()), ids = new Set(vals(D().sittings).map(s => s.booking)); return sum(vals(D().bookings).filter(b => b.day === day && (b.state === 'booked' || b.state === 'seated' && !ids.has(b.id)) && b.time <= m && m < b.time + STAY), b => b.party) + sum(inn.filter(s => { const a = lon(s.at).min; return a - 15 <= m && m < a + STAY; }), s => s.party); };
function bookings() {
  if (!bday || bday < today()) bday = today(); const is = bday === today(), l = vals(D().bookings).filter(b => b.day === bday), next = l.filter(b => ['booked', 'asked'].includes(b.state)).sort((a, b) => a.time - b.time), gone = l.filter(b => b.state === 'seated').sort((a, b) => a.time - b.time), p = plan(bday), cap = S().rules.capacity || 108, slots = Array.from({ length: 12 }, (_, i) => 1020 + i * 30);
  return `<section id="bookings" class="card booked" aria-labelledby="book-title"><div class="hd"><h2 id="book-title">Bookings</h2>${btn('Add booking', 'addb')}</div><label class="which"><span class="sr">Day</span>${choose('bday', bday, [...days(), ['other', 'Another day']])}</label>
  <div class="hd full"><h3>How full it is</h3><span class="soft">${sum(next.filter(b => b.state === 'booked'), b => b.party)} to come</span></div><div class="slots">${slots.map(m => { const n = inRoom(bday, m); return `<div><i><u style="height:${Math.min(100, n / cap * 100)}%"></u></i><b>${n}</b>${m % 60 ? '' : `<span>${m / 60 % 12}</span>`}</div>`; }).join('')}</div>
  ${next.length ? `<ul class="rows">${next.map(b => `<li data-key="${b.id}"><b>${hm(b.time, 1)}</b><span>${quietName(b)}, ${people(b.party)}<br><span class="soft">${b.state === 'asked' ? 'Waiting for an OK' : p.got.get(b.id)?.length ? `Table ${both(p.got.get(b.id))}` : 'No table free yet'}. By ${b.src === 'AI' ? 'the AI' : 'staff'}${b.note ? `. ${esc(b.note)}` : ''}</span></span><span class="act">${is && b.state === 'booked' ? btn("They're here", 'seatb', { id: b.id }, '', ': ' + b.name) : ''}${btn('Cancel', 'bstate', { id: b.id, v: 'cancelled' }, '', b.name)}</span></li>`).join('')}</ul>` : `<p class="empty">No bookings ${is ? 'still to come today' : 'for this day'}.</p>`}
  ${gone.length ? `<details class="been" data-key="been"><summary>Earlier today (${gone.length})</summary><ul class="rows">${gone.map(b => `<li><b>${hm(b.time, 1)}</b><span>${esc(b.name)}, ${people(b.party)}</span></li>`).join('')}</ul></details>` : ''}</section>`;
}
const quietName = b => `<button type="button" class="plain" data-a="bookd" data-id="${b.id}">${esc(b.name)}</button>`;
changes.bday = i => { if (i.value === 'other') { i.value = bday; return open({ v: 'bday' }); } bday = i.value; };
panels.bday = () => `${head('Choose a day')}<form class="ask" data-f="bday">${field('Day', 'day', bday, `type="date" min="${today()}" required`)}<button class="btn main">Show this day</button></form>`; forms.bday = f => { if (f.day >= today()) bday = f.day; open(null); };
acts.addb = () => open({ v: 'addb', day: bday || today() });
panels.addb = () => { const x = ui.side, b = x.id ? D().bookings.get(x.id) : { day: x.day || today(), party: 2, name: x.name || '', phone: x.phone || '', note: '' }, first = b.day === today() ? TIMES.find(m => m > minute()) ?? TIMES.at(-1) : 1140, list = TIMES.filter(m => x.id || b.day !== today() || m >= first); if (b.time && !list.includes(b.time)) list.push(b.time);
  return `${head(x.id ? 'Change the booking' : `Add a booking for ${b.day === today() ? 'today' : special(b.day) || dayLong(b.day)}`)}<form class="ask" data-f="booking">${field('Name', 'name', b.name, 'maxlength="40"')}${field('People', 'party', b.party, 'type="number" min="1" max="99"')}<label>Time<select name="time" id="f-time">${list.sort((a, b) => a - b).map(m => `<option value="${m}" ${m === (b.time || first) ? 'selected' : ''}>${hm(m, 1)}</option>`).join('')}</select></label>${field('Day', 'day', b.day, `type="date" min="${today()}"`)}${field('Phone', 'phone', b.phone, 'type="tel" maxlength="30"')}${field('Note', 'note', b.note, 'maxlength="120" placeholder="Birthday, high chair"')}<p class="err" role="alert">${esc(x.err || '')}</p><button class="btn main">${x.id ? 'Save changes' : 'Add booking'}</button></form>`; };
forms.booking = f => { const x = ui.side, id = x.id || uid(), a = { id, day: f.day, time: +f.time, name: f.name.trim(), phone: f.phone.trim(), party: +f.party, note: f.note.trim() }; if (!a.name) return x.err = 'Type a name.'; if (!(a.party > 0)) return x.err = 'How many people?'; if (!a.day || a.day < today()) return x.err = 'Choose today or a later day.'; const full = inRoom(a.day, a.time) + a.party - (S().rules.capacity || 108);
  if (done('book', a)) { const q = D().bookings.get(id).state === 'asked'; bday = a.day; open(null); toast(q ? `A table for ${a.party} needs a manager's OK. They have been asked.` : `${a.name} is booked for ${dayWord(a.day).toLowerCase() === 'today' ? 'today' : dayWord(a.day)} at ${hm(a.time, 1)}${full > 0 ? `. That is ${full} more than the room holds` : ''}`, x.id ? null : [['bookstate', { id, state: 'cancelled' }]]); } };
acts.bookd = b => open({ v: 'bookd', id: b.dataset.id });
panels.bookd = () => { const b = D().bookings.get(ui.side.id); return `${head(b.name)}<p>${people(b.party)}, ${dayLong(b.day)} at ${hm(b.time, 1)}.</p>${b.note ? `<p class="soft">${esc(b.note)}</p>` : ''}${b.phone ? `<p><a href="tel:${digits(b.phone)}">${esc(b.phone)}</a></p>` : ''}<div class="act">${btn('Change it', 'editb', { id: b.id })}${b.state === 'booked' && b.day === today() && b.time < minute() ? btn('They did not come', 'bstate', { id: b.id, v: 'noshow' }) : ''}</div>`; };
acts.editb = b => open({ v: 'addb', id: b.dataset.id }); acts.bstate = b => { const x = D().bookings.get(b.dataset.id); if (done('bookstate', { id: x.id, state: b.dataset.v }, x.state === 'waiting' ? `${x.name} is off the list` : b.dataset.v === 'noshow' ? `${x.name} did not come` : `The booking for ${x.name} is cancelled`, ['booked', 'waiting'].includes(x.state) ? [['bookstate', { id: x.id, state: x.state }]] : null)) open(null); };

/* ---------- The page ---------- */
pages.orders = () => {
  const r = link.me.role; if (r === 'driver') return drops(); if (r === 'kitchen') return `${top('Kitchen')}<div class="service only">${kitchen()}</div>`;
  return `${top('Orders and tables', '', btn('New order', 'new', {}, 'main'))}<p class="jump"><a href="#kitchen" data-a="jump">Kitchen</a><a href="#room" data-a="jump">Dining room</a><a href="#bookings" data-a="jump">Bookings</a></p><div class="service">${kitchen()}${room()}${bookings()}</div>`;
};
acts.jump = b => $(b.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth' });
function drops() {
  const l = vals(D().orders).filter(o => o.type === 'delivery' && !o.closed && !['held', 'cancelled'].includes(o.status)).sort((a, b) => FLOW.indexOf(b.status) - FLOW.indexOf(a.status) || (a.at < b.at ? -1 : 1));
  return `${top('Deliveries', l.length ? `${plural(l.length, 'order')} to take out.` : '')}<ul class="inbox">${l.map(o => `<li class="card" data-key="${o.id}"><div class="hd"><h3>${o.no} ${esc(o.name)}</h3><span class="pill ${o.status === 'ready' ? 'good' : o.status === 'done' ? '' : 'hot'}">${o.status === 'ready' ? 'Ready' : o.status === 'done' ? 'Taken out' : `In the kitchen, ${wait(o)} min`}</span></div><p>${esc(o.addr)}</p><p class="soft">${esc(o.phone)}. ${owedOrder(D(), o) > 0 && !APP.test(o.src) ? gbp(owedOrder(D(), o)) + ' to collect' : 'Paid'}${o.driver ? `. ${esc(o.driver)} is taking it` : ''}</p><p class="foot act"><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(o.addr)}">Directions</a><a class="btn" href="tel:${digits(o.phone)}">Call</a>${o.status === 'ready' ? btn('I am taking it', 'move', { id: o.id }, 'main') : ''}${o.status === 'done' ? btn('Take the payment', 'billo', { id: o.id }, 'main') : ''}</p></li>`).join('')}</ul>${l.length ? '' : '<p class="empty">Nothing to deliver just now.</p>'}`;
}
export { picked };

/* ---------- The order pad ---------- */
export let draft = null; const keepDraft = () => LS.set('draft', draft && { ...draft, known: null }); const saved = LS.get('draft');
export const restoreDraft = () => { if (saved && !draft && saved.lines?.length && !link.practice) { draft = saved; open({ v: 'order' }); } };
export function start(type, more = {}) { hush(); draft = { type, table: picked || tables()[0]?.id, party: '', name: '', phone: '', addr: '', src: 'Phone', allergy: '', time: '', lines: [], cat: '', q: '', err: '', ...more }; go('orders', { v: 'order' }); keepDraft(); }
acts.new = () => draft?.lines.length ? go('orders', { v: 'order' }) : start('table'); acts.add = b => start('table', { table: +b.dataset.t });
const sections = () => [...new Set(vals(D().items).filter(i => !i.hidden).sort((a, b) => a.sort - b.sort).map(sect))];
const STEP = ['Choose a starter', 'Choose a main', 'Choose a side or nan'];
function choices() {
  const all = grouped(vals(D().items).filter(i => !i.hidden).sort((a, b) => a.sort - b.sort)), q = draft.q.trim().toLowerCase(), words = q.split(/\s+/), sm = draft.set;
  let list = sm ? all.filter(i => sm.length === 0 ? i.cat === 'Starters' : sm.length === 1 ? !/^(Starters|Rice, Nan & Sides|Drinks)$/.test(i.cat) && !/Thali/.test(i.grp) : /^(Special Side|Nan Breads)$/.test(i.grp)) : q || !draft.cat ? all : all.filter(i => sect(i) === draft.cat);
  if (q) { list = list.filter(d => words.every(w => (d.name + ' ' + sect(d)).toLowerCase().includes(w))); const exact = d => d.name.toLowerCase() === q, inName = d => words.every(w => d.name.toLowerCase().includes(w)), starts = d => d.name.toLowerCase().startsWith(q); list.sort((a, b) => exact(b) - exact(a) || inName(b) - inName(a) || starts(b) - starts(a)); }
  else if (!sm && !draft.cat) list = [...list.filter(i => i.popular), ...list.filter(i => !i.popular)];
  return list;
}
function picks() {
  const sm = draft.set, n = id => sm ? 0 : sum(draft.lines.filter(l => l.id === id), l => l.q), q = draft.q.trim(), l = choices(), max = q || draft.cat || sm ? 80 : 24, meal = !sm && (draft.cat === 'Special Set Meal' || /^(set|special|meal)/i.test(q));
  return `${meal ? `<li data-key="meal"><button type="button" data-a="setgo">${shot(null)}<span>Special Set Meal<small>Starter, main, pulao rice and a side or nan, ${gbp(S().setMeal.price)}</small></span></button></li>` : ''}${(draft.cat === 'Special Set Meal' && !q && !sm ? [] : l.slice(0, max)).map(d => `<li data-key="${d.id}"><button type="button" data-a="dish" data-id="${d.id}" ${d.off ? 'disabled' : ''}>${shot(d)}<span>${esc(d.name)}<small>${esc(sect(d))}, ${d.off ? 'sold out' : sm ? sm.length === 1 && pricey(d) ? gbp(S().setMeal.extra) + ' extra' : 'included' : gbp(d.price)}</small></span>${n(d.id) ? `<b class="num got">${n(d.id)}</b>` : ''}</button></li>`).join('')}${!meal && !l.length ? '<li><p class="empty">No dish matches that.</p></li>' : ''}`;
}
const price = l => l.id === 'set' ? S().setMeal.price + (pricey(D().items.get(l.parts[1])) ? S().setMeal.extra : 0) : D().items.get(l.id)?.price || 0;
const dname = l => l.id === 'set' ? 'Special Set Meal' : D().items.get(l.id)?.name || 'Removed dish';
const sub = () => sum(draft.lines, l => price(l) * l.q);
function block() {
  const d = draft, t = sub(); if (!d.lines.length) return 'Add at least one dish.'; const out = d.lines.flatMap(l => l.parts || [l.id]).map(id => D().items.get(id)).find(i => !i || i.off); if (out !== undefined && (!out || out.off)) return `${out?.name || 'A dish'} is sold out. Take it off first.`;
  if (d.type === 'table') return d.table ? '' : 'Choose a table.'; if (!d.name.trim() || !d.phone.trim()) return 'Add their name and phone number.'; if (d.type === 'delivery' && !d.addr.trim()) return 'Add the address.';
  if (d.type === 'delivery' && t < S().delivery.min) return `Delivery starts at ${gbp(S().delivery.min)}. Add ${gbp(S().delivery.min - t)} more.`; return '';
}
function tips() { const d = draft, t = S().tips || {}, has = re => d.lines.some(l => re.test(D().items.get(l.id)?.grp || '')); if (d.type === 'table' || !d.lines.length) return ''; if (S().busy) return 'The kitchen is busy. Tell them to allow 15 minutes longer.'; if (t.nan && d.lines.length > 1 && !has(/Nan/) && !d.lines.some(l => l.id === 'set')) return 'No nan bread yet. Mention garlic nan.'; if (t.set && d.lines.length === 1 && d.lines[0].id !== 'set') return `Mention the ${gbp(S().setMeal.price)} set meal.`; return ''; }
const inp = (label, d, more = '') => `<label>${label}<input id="d-${d}" data-i="d" data-d="${d}" value="${esc(draft[d])}" autocomplete="off" ${more}></label>`;
panels.order = () => {
  const d = draft; if (!d) return head('New order'); const t = sub(), c = S().collection, off = d.type === 'collection' && t >= c.min ? Math.round(t * c.pct / 100) : 0, fee = d.type === 'delivery' && t ? S().delivery.fee : 0, tip = tips(), g = d.type === 'table' && openAt(D(), +d.table), k = d.known;
  return `${head('New order')}<div class="days" role="group" aria-label="Kind of order">${[['table', 'Eating in'], ['collection', 'Collection'], ['delivery', 'Delivery']].map(([v, n]) => `<button type="button" class="btn" data-a="type" data-v="${v}" data-key="${v}" aria-pressed="${d.type === v}">${n}</button>`).join('')}</div>
  <div class="till"><div>${d.set ? `<div class="hd"><strong>Set meal: ${STEP[d.set.length].toLowerCase()}</strong>${btn('Stop', 'setoff')}</div>` : ''}<div class="finds"><label class="wide">Find a dish<input type="search" id="d-q" data-i="find" value="${esc(d.q)}" autocomplete="off" enterkeyhint="done"></label>${d.set ? '' : `<label class="wide">Section${choose('dcat', d.cat, [['', 'All dishes'], 'Special Set Meal', ...sections()], 'id="d-cat"')}</label>`}</div><ul class="picks" id="picks">${picks()}</ul></div>
  <form class="bill" data-f="send" novalidate>${d.lines.length ? `<ul>${d.lines.map((l, i) => `<li data-key="${l.k}"><span>${esc(dname(l))}${l.parts ? `<small>${l.parts.map(p => esc(D().items.get(p)?.name)).join(', ')}, Pulao Rice</small>` : ''}${l.open || l.note ? '' : quiet('Add a note', 'note', { i }, `for ${dname(l)}`)}</span><span class="step"><button type="button" class="btn" data-a="qty" data-i="${i}" data-n="-1" aria-label="One less ${esc(dname(l))}">−</button>${l.q}<button type="button" class="btn" data-a="qty" data-i="${i}" data-n="1" aria-label="One more ${esc(dname(l))}">+</button></span><b>${gbp(price(l) * l.q)}</b>${l.open || l.note ? `<input id="n-${l.k}" data-i="note" data-n="${i}" value="${esc(l.note)}" placeholder="Mild, no onion" aria-label="Note for ${esc(dname(l))}" maxlength="80" autocomplete="off">` : ''}</li>`).join('')}</ul>` : '<p class="empty">Tap a dish to add it.</p>'}
  ${off ? `<p class="soft">${c.pct}% off for collection: −${gbp(off)}</p>` : ''}${fee ? `<p class="soft">Delivery: ${gbp(fee)}</p>` : ''}<p class="total"><span>Total</span><b>${gbp(t - off + fee)}</b></p>${tip ? `<p class="hold">${esc(tip)}</p>` : ''}
  ${d.type === 'table' ? `<label>Table${choose('dtable', d.table, tables().map(t => [t.id, `Table ${t.id}${openAt(D(), t.id) ? ', guests are there' : ''}`]), 'id="d-table"')}</label>${g ? '' : inp('People', 'party', `type="number" min="1" max="40" placeholder="${D().tables.get(+d.table)?.seats || 2}"`)}` : `<div class="two">${inp('Phone', 'phone', 'type="tel" maxlength="30"')}${inp('Name', 'name', 'maxlength="40"')}</div>${k ? `<p class="soft">Has ordered ${plural(k.n, 'time')} before.${k.note ? ' ' + esc(k.note) : ''}${k.allergy ? ' Last note: ' + esc(k.allergy) : ''}</p>` : ''}${d.type === 'delivery' ? inp('Address', 'addr', `maxlength="160" placeholder="Within ${S().delivery.radius} miles"`) : ''}<div class="two">${inp('Wanted for, if later', 'time', 'type="time"')}<label>Came from${choose('dsrc', d.src, ['Phone', 'Counter', 'Just Eat', 'Uber Eats', 'Website'], 'id="d-src"')}</label></div>`}
  ${inp('Note for the kitchen', 'allergy', 'maxlength="120" placeholder="Allergies go here"')}<p class="err" role="alert">${esc(d.err)}</p><button class="btn main">Send to the kitchen</button>${d.lines.length ? quiet('Start again', 'drop') : ''}</form></div>`;
};
acts.drop = () => { const old = draft; start(old.type, { table: old.table }); toast('The order is empty again', () => { draft = old; keepDraft(); open({ v: 'order' }); }); };
acts.type = b => { draft.type = b.dataset.v; draft.err = ''; keepDraft(); }; changes.dcat = i => { draft.cat = i.value; draft.q = ''; $('#d-q').value = ''; $('#picks').scrollTop = 0; }; changes.dtable = i => { draft.table = +i.value; keepDraft(); }; changes.dsrc = i => { draft.src = i.value; keepDraft(); };
acts.setgo = () => { draft.set = []; draft.q = ''; $('#d-q').value = ''; $('#picks').scrollTop = 0; }; acts.setoff = () => { draft.set = null; };
function addDish(id) {
  draft.err = '';
  if (draft.set) { draft.set.push(id); draft.q = ''; $('#d-q').value = ''; $('#picks').scrollTop = 0; if (draft.set.length === 3) { draft.lines.push({ k: uid(), id: 'set', q: 1, note: '', parts: draft.set }); draft.set = null; } }
  else { const l = draft.lines.find(l => l.id === id && !l.note && !l.open); l ? l.q++ : draft.lines.push({ k: uid(), id, q: 1, note: '' }); }
  keepDraft();
}
acts.dish = b => addDish(b.dataset.id);
acts.qty = b => { const l = draft.lines[b.dataset.i]; l.q = Math.min(99, l.q + +b.dataset.n); if (l.q < 1) draft.lines.splice(b.dataset.i, 1); keepDraft(); };
acts.note = b => { const l = draft.lines[b.dataset.i]; l.open = true; setTimeout(() => $('#n-' + CSS.escape(l.k))?.focus()); };
inputs.note = i => { draft.lines[i.dataset.n].note = i.value; keepDraft(); };
inputs.find = i => { draft.q = i.value; $('#picks').scrollTop = 0; app.draw(); };
let asked = 0;
inputs.d = async i => {
  draft[i.dataset.d] = i.value; draft.err = ''; keepDraft();
  if (i.dataset.d === 'phone' && digits(i.value).length >= 10) { const mine = ++asked, c = await customer(i.value).catch(() => null); if (mine !== asked || !draft) return; draft.known = c && { ...c, note: D().people.get(digits(i.value))?.note }; if (c) { draft.name ||= c.name; draft.addr ||= c.addr; } app.draw(); }
};
export const enterDish = () => { const d = draft?.q.trim() && choices().find(d => !d.off); if (d) { addDish(d.id); draft.q = ''; $('#d-q').value = ''; return true; } };
forms.send = () => {
  const why = block(); if (why) { draft.err = why; return; } const d = draft, id = uid(); let due_ = null, sitting = null;
  if (d.type === 'table') { const g = openAt(D(), +d.table); if (g) sitting = g.id; else { sitting = uid(); if (!act('seat', { id: sitting, tables: [+d.table], party: +d.party || D().tables.get(+d.table).seats, name: 'Guests' })) return; } picked = +d.table; }
  else if (d.time) { let t = moment(today(), mins(d.time)); if (mins(d.time) < 240) t += 864e5; if (t > now()) due_ = new Date(t).toISOString(); }
  if (!act('order', { id, type: d.type, ...(sitting ? { sitting } : { name: d.name.trim(), phone: d.phone.trim(), addr: d.type === 'delivery' ? d.addr.trim() : '', src: d.src }), allergy: d.allergy.trim(), due: due_, lines: d.lines.map(({ k, id, q, note, parts }) => ({ k, id, q, note: note.trim(), ...(parts ? { parts } : {}) })) })) return;
  const o = D().orders.get(id); draft = null; keepDraft(); open(null); o.status === 'held' ? toast("This large order needs a manager's OK before it cooks. They have been asked.") : toast(`Order ${o.no} is with the kitchen`, [['unsend', { order: id }]]);
};

/* ---------- The bill ---------- */
function owing() { const x = ui.side; if (x.order) { const o = D().orders.get(x.order); return { o, ls: o.lines, name: title(o), due: owedOrder(D(), o), t: total(o.lines), off: offOf(o), fee: o.fee, disc: o.disc, paid: paidFor(D(), 'order_id', o.id), closed: o.closed, key: { order: o.id }, pays: vals(D().payments).filter(p => p.order_id === o.id) }; } const s = sit(x.sitting), os = ordersOf(D(), s.id), ls = os.flatMap(o => o.lines); return { s, ls, name: 'Table ' + both(s.tables), due: owedSitting(D(), s), t: total(ls), off: 0, fee: 0, disc: s.disc, paid: paidFor(D(), 'sitting', s.id), closed: s.closed, key: { sitting: s.id }, pays: vals(D().payments).filter(p => p.sitting === s.id), cooking: os.some(o => o.status !== 'done') }; }
panels.bill = () => {
  const b = owing(), x = ui.side, n = x.split || 1; if (b.closed) return `${head(b.name)}<p>This has been paid.</p>`;
  const share = Math.min(b.due, n > 1 ? Math.ceil((b.due + b.paid) / n) : b.due), pct = b.disc ? Math.round((b.t - b.off + b.fee) * b.disc / 100) : 0, row = (a, c, k = '') => `<p class="${k}"><span>${a}</span><span>${c}</span></p>`;
  return `${head(x.hand ? `${b.name} is collecting` : b.name)}<div class="receipt" id="bill"><p>${esc(S().name)}</p>${merge(b.ls).map(l => row(`${l.q} ${esc(l.n)}`, gbp(l.p * l.q))).join('')}
  ${b.off ? row(`${b.o.off_pct}% off for collection`, '−' + gbp(b.off)) : ''}${b.fee ? row('Delivery', gbp(b.fee)) : ''}${pct ? row(`${b.disc}% off`, '−' + gbp(pct)) : ''}${b.paid ? row('Already paid', '−' + gbp(b.paid)) : ''}${row('To pay', gbp(b.due), 'due')}<p class="addr">${esc(S().address)}. ${esc(S().phone)}</p></div>
  <form class="ask" data-f="pay" novalidate>${b.s ? `<label>Split between<select data-c="split" data-now="${n}">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${i + 1 === n ? 'selected' : ''}>${i ? i + 1 + ' people' : 'One bill'}</option>`).join('')}</select></label>` : ''}<label>Paying now, £<input id="payamt" data-i="payamt" inputmode="decimal" autocomplete="off" value="${x.typed ?? (share / 100).toFixed(2)}"></label>${boss() && !b.o?.sitting ? `<label>Money off${choose('disc', b.disc, [[0, 'None'], [10, '10% off'], [20, '20% off'], [50, 'Half price'], [100, 'Free']])}</label>` : ''}
  ${b.cooking ? '<p class="soft full">Some of the food has not been served yet.</p>' : ''}<p class="err" role="alert">${esc(x.err || '')}</p></form><div class="act">${btn('Paid by card', 'pay', { v: 'card' }, 'main')}${btn('Paid by cash', 'pay', { v: 'cash' }, 'main')}${btn('Print', 'print')}</div>
  ${boss() && b.s && b.ls.length ? `<details class="been"><summary>Take a dish off</summary><ul class="rows">${ordersOf(D(), b.s.id).flatMap(o => o.lines.map(l => `<li data-key="${l.k}"><b>${l.q}</b><span>${esc(l.n)}</span>${btn('Take one off', 'void', { o: o.id, l: l.k }, '', l.n)}</li>`)).join('')}</ul></details>` : ''}<p class="soft">This only writes the payment down. Take the money on your card machine or till as usual.</p>`;
};
acts.bill = b => open({ v: 'bill', sitting: b.dataset.id }); acts.billo = b => open({ v: 'bill', order: b.dataset.id });
const setAmt = p => { const i = $('#payamt'); ui.side.typed = undefined; if (i) i.value = (p / 100).toFixed(2); };
changes.split = i => { const x = ui.side, o = owing(); x.split = +i.value; setAmt(Math.min(o.due, x.split > 1 ? Math.ceil((o.due + o.paid) / x.split) : o.due)); };
changes.disc = i => { if (done('disc', { ...owing().key, pct: +i.value })) setAmt(owing().due); }; inputs.payamt = i => { ui.side.typed = i.value; ui.side.err = ''; }; forms.pay = () => {};
acts.void = b => { const o = D().orders.get(b.dataset.o), l = o.lines.find(l => l.k === b.dataset.l); if (done('void', { order: o.id, k: l.k }, `Took one ${l.n} off`)) { const w = owing(); w.closed || !w.ls.length ? open(null) : setAmt(w.due); } };
acts.print = () => { document.body.classList.add('printing'); window.print(); document.body.classList.remove('printing'); };
acts.pay = b => {
  const o = owing(), x = ui.side, amt = pence($('#payamt').value), id = uid(), hand = x.hand; if (!(amt >= 0)) return x.err = 'Type the amount, for example 24.50'; if (amt > o.due) return x.err = `Only ${gbp(o.due)} is left to pay.`;
  if (!act('pay', { id, how: b.dataset.v, amt, ...o.key })) return; const left = o.due - amt;
  if (left > 0) { toast(`${gbp(amt)} paid, ${gbp(left)} to go`, [['unpay', { id }]]); setAmt(x.split > 1 ? Math.min(left, Math.ceil((o.due + o.paid) / x.split)) : left); return; }
  if (hand) act('status', { order: o.o.id, to: 'done' }); open(null); toast(hand ? `Order ${o.o.no} is handed over and paid` : `${o.name} paid ${gbp(amt)}`, [...(hand ? [['status', { order: o.o.id, to: 'ready' }]] : []), ...(amt ? [['unpay', { id }]] : [])]);
};
