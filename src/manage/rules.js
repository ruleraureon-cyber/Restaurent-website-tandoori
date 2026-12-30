// The same rules as manage-db/001_service.sql, so a tap shows its result at once. The database has the final say.
export const TABLES = ['staff', 'stock', 'items', 'tables', 'bookings', 'sittings', 'orders', 'payments', 'shifts', 'rota', 'ops', 'asks', 'messages', 'people', 'supplies'];
export const empty = () => ({ settings: null, ...Object.fromEntries(TABLES.map(t => [t, new Map()])) });
export const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
export const total = ls => sum(ls, l => l.p * l.q);
const less = (t, pct) => t - Math.round(t * pct / 100);
export const vals = m => [...m.values()];
export const paidFor = (D, k, id) => sum(vals(D.payments).filter(p => p[k] === id && !p.undone), p => p.amt);
export const offOf = o => { const t = total(o.lines); return t >= o.off_min ? Math.round(t * o.off_pct / 100) : 0; };
export const owedOrder = (D, o) => { const t = o.status === 'cancelled' ? 0 : total(o.lines); return less(t - offOf({ ...o, lines: t ? o.lines : [] }) + (t ? o.fee : 0), o.disc) - paidFor(D, 'order_id', o.id); };
export const ordersOf = (D, sid) => vals(D.orders).filter(o => o.sitting === sid && o.status !== 'cancelled');
export const owedSitting = (D, s) => less(sum(ordersOf(D, s.id), o => total(o.lines)), s.disc) - paidFor(D, 'sitting', s.id);
export const pricey = i => /lamb|king prawn|fish/i.test(i.name + ' ' + i.descr);
export const gbp = p => (p < 0 ? '-£' : '£') + (Math.abs(p) / 100).toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ',');
export const openAt = (D, t) => vals(D.sittings).find(s => !s.closed && s.tables.includes(t));

const bad = m => { throw Object.assign(new Error(m), { rule: true }); };
const BOSS = ['void', 'disc', 'item', 'tables', 'settings', 'staff', 'rota', 'shift', 'stockline', 'answer', 'supply'];

export function buildLines(D, lines) {
  return lines.map(l => {
    const base = { k: l.k, q: l.q, note: l.note || '', off: false };
    if (l.id === 'set') {
      const its = l.parts.map(p => D.items.get(p) || bad('A set meal dish is no longer on the menu.'));
      const out = its.find(i => i.off); if (out) bad(out.name + ' is sold out.');
      return { ...base, id: 'set', n: 'Set meal', p: D.settings.setMeal.price + (pricey(its[1]) ? D.settings.setMeal.extra : 0), parts: l.parts, names: [...its.map(i => i.name), 'Pulao Rice'], kit: true };
    }
    const i = D.items.get(l.id); if (!i || i.hidden) bad('One of those dishes is no longer on the menu.');
    if (i.off) bad(i.name + ' is sold out.');
    return { ...base, id: i.id, n: i.name, p: i.price, kit: i.kitchen };
  });
}
function putStock(D, lines, sign) {
  for (const l of lines) for (const id of [l.id, ...(l.parts || [])]) {
    const s = D.stock.get(D.items.get(id)?.stock); if (s && s.amount != null) D.stock.set(s.id, { ...s, amount: Math.max(0, s.amount + sign * l.q) });
  }
}

function watch(D, T) {
  const c = D.settings, stocked = i => D.stock.get(i.stock);
  for (const i of vals(D.items)) if (i.ran_out && stocked(i)?.amount !== 0) D.items.set(i.id, { ...i, off: false, ran_out: false });
  if (!c.auto || !c.team.stock) return;
  for (const i of vals(D.items)) if (!i.off && stocked(i)?.amount === 0) D.items.set(i.id, { ...i, off: true, ran_out: true });
  for (const s of vals(D.stock)) if (s.start > 0 && s.amount != null && s.amount <= s.low && !vals(D.supplies).some(x => x.stock === s.id && !x.arrived)) {
    const cost = s.start * s.cost, id = `supply:${s.id}:${T.slice(0, 10)}`;
    if (cost && cost <= c.rules.supplyMax) { const u = crypto.randomUUID(); D.supplies.set(u, { id: u, stock: s.id, qty: s.start, cost, at: T, arrived: null }); }
    else if (!D.asks.has(id)) D.asks.set(id, { id, kind: 'supply', title: 'Buy more ' + s.name.toLowerCase(), why: `${s.amount} portions are left. This puts ${s.start} more on the buying list.`, data: { stock: s.id, qty: s.start, cost }, state: 'open', at: T });
  }
}
const long = (day, time) => new Date(day + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + ' at ' + (Math.floor(time / 60) % 12 || 12) + ':' + String(time % 60).padStart(2, '0') + (time < 720 ? ' am' : ' pm');

export function apply(D, { uid, kind, a, via }, me, now) {
  const T = new Date(now).toISOString();
  const set = (t, id, patch) => D[t].set(id, { ...D[t].get(id), ...patch });
  if (BOSS.includes(kind) && me.role !== 'manager') bad('Ask a manager to do this.');
  let s = a.sitting && (D.sittings.get(a.sitting) || bad('That table has already been cleared.'));
  let o = a.order && (D.orders.get(a.order) || bad('That order no longer exists.'));
  const boss = me.role === 'manager', helps = t => !boss && D.settings.auto && D.settings.team[t], rl = D.settings.rules;
  const ask = (id, kind, title, why, data) => D.asks.set(id, { id, kind, title, why, data, state: 'open', at: T, by_staff: me.id });
  const free = (ts, except) => { if (!ts.length) bad('Choose a table.'); for (const t of ts) { const g = openAt(D, t); if (g && g.id !== except) bad(`Table ${t} is already taken.`); } };
  const K = {
    seat() {
      free(a.tables);
      if (a.booking) { if (!['booked', 'waiting'].includes(D.bookings.get(a.booking)?.state)) bad('That booking has already been seated or cancelled.'); set('bookings', a.booking, { state: 'seated' }); }
      D.sittings.set(a.id, { id: a.id, tables: [...a.tables].sort((x, y) => x - y), party: a.party, name: a.name || 'Walk-in', booking: a.booking || null, at: T, closed: null, disc: 0 });
    },
    move() { if (s.closed) bad('That table has already been cleared.'); free(a.tables, s.id); set('sittings', s.id, { tables: [...a.tables].sort((x, y) => x - y) }); },
    leave() {
      if (ordersOf(D, s.id).length) bad('This table has an order. Take the payment, or ask a manager to remove the dishes.');
      set('sittings', s.id, { closed: T }); if (a.unseat && s.booking) set('bookings', s.booking, { state: 'booked' });
    },
    order() {
      if (a.type === 'table' && (!s || s.closed)) bad('That table has already been cleared.');
      const lines = buildLines(D, a.lines), c = D.settings;
      if (a.type !== 'table' && !(a.name || '').trim() || a.type !== 'table' && !(a.phone || '').trim()) bad('Add a name and phone number.'); if (a.type === 'delivery' && !(a.addr || '').trim()) bad('Add the delivery address.');
      if (a.type === 'delivery' && total(lines) < c.delivery.min) bad('That is below the smallest delivery order.');
      putStock(D, lines, -1); watch(D, T);
      const held = a.type !== 'table' && helps('orders') && total(lines) > rl.orderMax;
      D.orders.set(a.id, { id: a.id, type: a.type, sitting: a.sitting || null, name: a.name || '', phone: a.phone || '', addr: a.addr || '', src: a.type === 'table' ? 'Dining room' : a.src || 'Phone', allergy: a.allergy || '', at: T, due: a.due || null, status: held ? 'held' : lines.some(l => l.kit) ? 'new' : 'done', no: Math.max(400, ...vals(D.orders).map(x => x.no || 0)) + 1, driver: '', lines,
        off_pct: a.type === 'collection' ? c.collection.pct : 0, off_min: c.collection.min, fee: a.type === 'delivery' ? c.delivery.fee : 0, disc: 0, closed: null });
      if (held) ask('order:' + a.id, 'order', 'A large order for ' + a.name, `It comes to ${gbp(total(lines))}. The kitchen has not been told yet.`, { order: a.id });
    },
    status() { if (o.status === 'cancelled' || o.status === 'held') bad('That order was cancelled or still needs an OK.'); set('orders', o.id, { status: a.to, closed: o.type === 'table' ? o.closed : a.to === 'done' && owedOrder(D, o) <= 0 ? T : null }); },
    driver() { set('orders', o.id, { driver: a.driver || '' }); },
    strike() { set('orders', o.id, { lines: o.lines.map(l => l.k === a.k ? { ...l, off: a.off } : l) }); },
    void() {
      if (o.closed || o.status === 'cancelled') bad('That order is already closed.');
      const l = kind === 'unsend' ? [] : o.lines.map(l => l.k === a.k ? { ...l, q: l.q - 1 } : l).filter(l => l.q > 0);
      const n = l.length ? { ...o, lines: l } : { ...o, status: 'cancelled', closed: T };
      const t = new Map(D.orders); D.orders.set(o.id, n);
      if ((o.sitting ? owedSitting(D, D.sittings.get(o.sitting)) : owedOrder(D, n)) < 0) { D.orders = t; bad('More has been paid than would be left. Refund the payment first.'); }
      putStock(D, o.lines, 1); putStock(D, l, -1); watch(D, T);
    },
    unsend() { K.void(); },
    disc() {
      if ((s || o).closed || o?.sitting || o?.status === 'cancelled') bad('This has already been paid.');
      if ((s ? owedSitting(D, { ...s, disc: a.pct }) : owedOrder(D, { ...o, disc: a.pct })) < 0) bad('More has already been paid than that would leave.');
      s ? set('sittings', s.id, { disc: a.pct }) : set('orders', o.id, { disc: a.pct });
    },
    pay() {
      if (o && (o.sitting || o.status === 'held')) bad('Choose what is being paid.');
      if ((s || o).closed) bad('This has already been paid.');
      const due = s ? owedSitting(D, s) : owedOrder(D, o);
      if (a.amt > due || a.amt < 0 || (!a.amt && due > 0)) bad(`Only ${gbp(due)} is left to pay.`);
      if (due > 0) D.payments.set(a.id, { id: a.id, sitting: s?.id || null, order_id: o?.id || null, type: s ? 'table' : o.type, how: a.how, amt: a.amt, at: T, refund_of: null, undone: false, by_staff: me.id });
      if (a.amt === due) { if (s) { set('sittings', s.id, { closed: T }); ordersOf(D, s.id).forEach(x => set('orders', x.id, { closed: T, status: 'done' })); } else if (o.status === 'done') set('orders', o.id, { closed: T }); }
    },
    unpay() {
      const p = D.payments.get(a.id); if (!p || p.undone || p.refund_of || vals(D.payments).some(x => x.refund_of === p.id && !x.undone)) bad('This payment can no longer be undone. A manager can refund it.');
      if (p.sitting) {
        const g = D.sittings.get(p.sitting); if (g.closed) free(g.tables, g.id);
        set('sittings', g.id, { closed: null }); ordersOf(D, g.id).forEach(x => set('orders', x.id, { closed: null }));
      } else set('orders', p.order_id, { closed: null });
      set('payments', p.id, { undone: true });
    },
    refund() {
      if (!boss && a.amt > rl.refundMax) bad('A manager needs to OK this refund.');
      const p = D.payments.get(a.payment); if (!p) return; // older than this device remembers: the database checks it
      if (p.undone || p.amt < 0) bad('That payment was not found.');
      const left = p.amt + sum(vals(D.payments).filter(x => x.refund_of === p.id), x => x.amt); if (a.amt < 1 || a.amt > left) bad(`You can refund up to ${gbp(left)}.`);
      D.payments.set(a.id, { ...p, id: a.id, amt: -a.amt, at: T, refund_of: p.id, by_staff: me.id });
    },
    book() {
      const held = helps('tables') && a.party > rl.partyMax && a.state !== 'waiting';
      D.bookings.set(a.id, { state: 'booked', phone: '', note: '', src: via ? 'AI' : 'Staff', ...D.bookings.get(a.id), ...a, ...(held ? { state: 'asked' } : {}) });
      if (held) ask('party:' + a.id, 'party', `A table for ${a.party}, ${a.name}`, `${long(a.day, a.time)}. ${a.note || ''}`, { booking: a.id });
    },
    bookstate() {
      const q = D.asks.get('party:' + a.id);
      if (!boss && D.bookings.get(a.id)?.state === 'asked' && a.state !== 'cancelled') bad('A manager needs to OK this booking.');
      if (q?.state === 'open' && a.state === 'cancelled') set('asks', q.id, { state: 'no', done_by: me.id, done_at: T });
      set('bookings', a.id, { state: a.state }); },
    soldout() { set('items', a.id, { off: a.off, ran_out: false }); },
    count() { set('stock', a.id, { amount: a.amount }); watch(D, T); },
    stockline() { D.stock.set(a.id, { amount: null, start: 0, cost: 0, ...D.stock.get(a.id), ...a }); },
    item() { D.items.set(a.id, { off: false, ran_out: false, popular: false, grp: '', cut: '', sort: 9999, hidden: false, kitchen: true, descr: '', allergens: '', photo: '', ...D.items.get(a.id), ...a, stock: a.stock || null }); },
    tables() {
      const ids = a.list.map(t => t.id); for (const g of vals(D.sittings)) if (!g.closed) for (const t of g.tables) if (!ids.includes(t)) bad(`Table ${t} has guests, so it cannot be removed yet.`);
      for (const t of vals(D.tables)) if (!ids.includes(t.id)) set('tables', t.id, { gone: true }); for (const t of a.list) D.tables.set(t.id, { ...t, gone: false });
    },
    settings() { D.settings = { ...D.settings, ...a }; },
    staff() { const { pin, ...x } = a; if (pin && !/^\d{4,6}$/.test(pin)) bad('Use 4 to 6 digits for the PIN.'); if (!pin && !D.staff.has(a.id)) bad('Give them a PIN.'); set('staff', a.id, x); if (!vals(D.staff).some(x => x.active && x.role === 'manager')) { bad('There must be at least one manager.'); } },
    clock() { const who = boss && a.staff || me.id, c = vals(D.shifts).find(x => x.staff_id === who && !x.stop); if (a.on) { if (!c) D.shifts.set(a.id, { id: a.id, staff_id: who, start: T, stop: null }); } else if (c) set('shifts', c.id, { stop: T }); },
    shift() { set('shifts', a.id, { start: a.start, stop: a.stop }); },
    rota() { D.rota.set(a.staff + a.day, { id: a.staff + a.day, staff_id: a.staff, day: a.day, shift: a.shift }); },
    ask() { const p = D.payments.get(a.data.payment); if (p && (p.undone || p.amt < a.data.amt)) bad('That payment was not found.'); ask(a.id, a.kind, a.title, a.why || '', a.kind === 'timeoff' ? { ...a.data, staff: me.id } : a.data); },
    answer() {
      const q = D.asks.get(a.id), state = a.ok ? 'yes' : 'no', done = { state, done_by: me.id, done_at: T };
      if (!q) { D.asks.set(a.id, { id: a.id, kind: a.kind || 'idea', title: a.title || '', why: a.why || '', data: {}, at: T, ...done }); return; }
      if (q.state !== 'open') bad('That has already been answered.');
      set('asks', q.id, done); const d = q.data;
      if (q.kind === 'party') { if (D.bookings.get(d.booking)?.state === 'asked') set('bookings', d.booking, { state: a.ok ? 'booked' : 'cancelled' }); }
      else if (q.kind === 'order') { const x = D.orders.get(d.order); if (x?.status === 'held') { if (!a.ok) { putStock(D, x.lines, 1); watch(D, T); } set('orders', x.id, a.ok ? { status: 'new', at: T } : { status: 'cancelled', closed: T }); } }
      else if (!a.ok) return;
      else if (q.kind === 'refund') { a = { id: crypto.randomUUID(), payment: d.payment, amt: d.amt }; K.refund(); }
      else if (q.kind === 'supply') { const u = crypto.randomUUID(); D.supplies.set(u, { id: u, ...d, at: T, arrived: null }); }
      else if (q.kind === 'timeoff') D.rota.set(d.staff + d.day, { id: d.staff + d.day, staff_id: d.staff, day: d.day, shift: 'Off' });
    },
    supply() { D.supplies.set(a.id, { cost: 0, ...a, at: T, arrived: null }); },
    arrive() { const x = D.supplies.get(a.id); if (!x || x.arrived) bad('That delivery has already been counted in.'); set('supplies', x.id, { arrived: T }); set('stock', x.stock, { amount: (D.stock.get(x.stock).amount || 0) + x.qty }); watch(D, T); },
    message() { D.messages.set(a.id, { contact: '', stars: null, reply: '', state: 'new', at: T, by_staff: me.id, ...D.messages.get(a.id), ...a }); },
    person() { const phone = a.phone.replace(/\D/g, ''); D.people.set(phone, { id: phone, phone, name: a.name || '', note: a.note || '' }); },
  };
  K[kind]();
  if ((boss || D.all) && uid && kind !== 'strike' && kind !== 'clock') { const { pin, photo, ...x } = a; D.ops.set(uid, { id: uid, at: T, staff: me.id, kind, a: x, via: via || '' }); }
}
