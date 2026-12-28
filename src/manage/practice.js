// A made-up evening on the restaurant's real menu, for training. Nothing here touches the live system.
import { empty, apply, total, vals } from './rules.js';
import { beginning } from './start.js';
import { lon, addDays, workday, moment, rnd, num } from './util.js';
// Practice always happens at half past seven in the evening, whatever the time is
export let shift = 0; const now = () => Date.now() + shift;
const uid = () => crypto.randomUUID();
const NAMES = ['Amy Porter', 'Dev Sharma', 'Chris Nolan', 'Laura Finch', 'Sadia Khan', 'Paul Dean', 'Molly Reid', 'Ian Webster', 'Tina Oakes', 'Jess Howe', 'Alan Pike', 'Rita Shah', 'Owen Blake', 'Hana Lowe'];
const tel = i => '07700 900' + (211 + i * 23);
const ME = { id: 'p-asha', name: 'Asha', role: 'manager' };

export function evening(menu, web) {
  const b = beginning(menu, web), D = { ...empty(), all: true }, t0 = (shift = moment(workday(Date.now()), 1170) - Date.now(), now()), today = workday(t0), nowMin = lon(t0).min;
  D.settings = { ...b.settings, rules: { ...b.settings.rules, partyMax: 8 } };
  for (const t of ['stock', 'items', 'tables']) for (const x of b[t]) D[t].set(x.id, { off: false, ran_out: false, popular: false, hidden: false, gone: false, ...x });
  const cost = { chicken: 160, lamb: 290, 'king-prawn': 340, prawn: 210, nan: 35 }, left = { chicken: 58, lamb: 21, 'king-prawn': 5, prawn: 19, nan: 41 };
  for (const s of vals(D.stock)) D.stock.set(s.id, { ...s, amount: left[s.id] + 12, cost: cost[s.id] });
  [['p-asha', 'Asha', 'manager', 1600], ['p-josh', 'Josh', 'floor', 1250], ['p-maya', 'Maya', 'floor', 1250], ['p-rafi', 'Rafi', 'kitchen', 1500], ['p-imran', 'Imran', 'kitchen', 1350], ['p-leo', 'Leo', 'driver', 1250]].forEach(([id, name, role, rate]) => D.staff.set(id, { id, name, role, rate, active: true }));
  const byName = new Map(vals(D.items).map(i => [i.name, i]));
  const as = (id, kind, a, ago) => { const at = t0 - ago * 6e4; apply(D, { uid: uid(), kind, a, t: at }, id === 'p-asha' ? ME : D.staff.get(id), at); };
  const lines = str => str.split(', ').map(t => { const [, q, n, , note] = t.match(/^(\d+) ([^(]+?)( \((.+)\))?$/); return { k: uid(), id: byName.get(n).id, q: +q, note: note || '' }; });
  const sit = (t, party, name, ago) => { const id = uid(); as('p-josh', 'seat', { id, tables: [t], party, name }, ago); return id; };
  const put = (a, ago, to, str) => { const id = uid(); as('p-josh', 'order', { id, ...a, lines: lines(str) }, ago); if (to) as('p-rafi', 'status', { order: id, to }, Math.max(1, ago - 14)); return id; };
  const at = (s, ago, to, str, allergy = '') => put({ type: 'table', sitting: s, allergy }, ago, to, str);
  at(sit(7, 4, 'Walk-in', 41), 23, '', '1 Chicken Tikka Jalfrazi, 1 Lamb Bhuna, 1 Vegetable Kurma, 1 Balti Chicken, 2 Pulao Rice, 1 Garlic Nan, 1 Sag Aloo');
  at(sit(2, 3, 'Harriet Cole', 32), 15, '', '1 Tandoori Mixed Grill, 2 Chicken Tikka Mossala, 3 Pulao Rice, 1 Peshwari Nan', 'Nut allergy, one guest');
  at(sit(9, 6, 'Nair', 58), 40, 'done', '2 Chicken Tikka Mossala, 1 Chicken Tikka Biriany, 1 King Prawn Tikka Khorai, 1 Sag Aloo, 2 Pulao Rice, 2 Garlic Nan');
  at(sit(4, 2, 'Walk-in', 66), 52, 'done', '1 Chicken Madras, 1 Chicken Kurma, 1 Pulao Rice, 1 Plain Nan');
  at(sit(12, 2, 'Lambert', 24), 17, 'ready', '1 Lamb Dansak, 1 Tandoori Mixed Grill, 1 Plain Rice, 1 Garlic Nan');
  sit(5, 2, 'Walk-in', 6);
  put({ type: 'collection', name: 'Amy Porter', phone: tel(0) }, 9, '', '1 Chicken Tikka Mossala, 1 Pulao Rice, 1 Garlic Nan');
  put({ type: 'delivery', name: 'Chris Nolan', phone: tel(2), addr: '18 Ham Road, BN43 6PA' }, 18, '', '2 Chicken Madras (Extra hot), 1 Bombay Aloo, 2 Plain Rice, 4 Papadom');
  put({ type: 'collection', name: 'Dev Sharma', phone: tel(1), src: 'Just Eat' }, 3, '', '2 Onion Bhajee, 1 Chicken Tikka Biriany, 1 Tarka Dhall');
  const paid = [['table', 4, '2 Chicken Tikka Mossala, 2 Pulao Rice, 1 Garlic Nan, 2 Onion Bhajee', 'card', 150], ['collection', 3, '1 Lamb Bhuna, 1 Plain Rice, 1 Plain Nan', 'cash', 130], ['table', 5, '2 Tandoori Mixed Grill, 1 Lamb Dansak, 1 Balti Chicken, 3 Pulao Rice, 2 Peshwari Nan', 'card', 110], ['delivery', 6, '1 Chicken Tikka Biriany, 1 Vegetable Kurma, 2 Garlic Nan', 'card', 96], ['collection', 7, '1 Chicken Tikka Mossala, 1 Sag Aloo, 1 Pulao Rice', 'cash', 88], ['table', 1, '2 Chicken Madras, 1 Sag Aloo, 2 Plain Rice, 2 Plain Nan', 'card', 74]];
  let firstPay;
  for (const [type, i, str, how, ago] of paid) {
    const s = type === 'table' ? sit(3, 2, NAMES[i], ago) : null, o = put(s ? { type, sitting: s } : { type, name: NAMES[i], phone: tel(i), addr: '9 Buckingham Road', src: i === 6 ? 'Uber Eats' : 'Phone' }, ago, '', str);
    as('p-rafi', 'status', { order: o, to: 'done' }, ago - 15); const x = D.orders.get(o), due = total(x.lines) - (type === 'collection' && total(x.lines) >= 1000 ? Math.round(total(x.lines) / 10) : 0), id = uid(); if (type === 'delivery') firstPay ||= id;
    as('p-josh', 'pay', { id, how, amt: due, ...(s ? { sitting: s } : { order: o }) }, ago - 25);
  }
  const r5 = m => Math.min(1430, Math.ceil((nowMin + m) / 5) * 5);
  [[5, 'Elaine Doyle', 4, 'High chair please'], [15, 'Nora Webb', 2, 'Dairy allergy'], [40, 'Grant', 6, 'Birthday'], [65, 'Ben Archer', 2, ''], [90, 'Finch', 4, '']].forEach(([m, name, party, note], i) => as('p-josh', 'book', { id: uid(), day: lon(t0).day, time: r5(m), name, party, note, phone: tel(20 + i) }, 300 + i));
  as('p-josh', 'book', { id: uid(), day: addDays(today, 5), time: 1200, name: 'Laura Finch', party: 10, phone: tel(3), note: 'Leaving do' }, 34);
  as('p-josh', 'ask', { id: 'refund:' + uid(), kind: 'refund', title: 'Refund £8.45 to Molly Reid', why: 'The korma arrived cold on their delivery.', data: { payment: firstPay, amt: 845 } }, 21);
  as('p-josh', 'ask', { id: 'timeoff:' + uid(), kind: 'timeoff', title: 'Josh asks for a day off', why: 'Family wedding.', data: { day: addDays(today, 6) } }, 12);
  for (const s of vals(D.stock)) D.stock.set(s.id, { ...s, amount: left[s.id] });
  [['Instagram', 'Jess Howe', 'jess.howe', 'Hi, do you deliver to Southwick?', null, 'new', '', 26], ['Google', 'Carol Finn', '', 'Lovely food and very friendly staff. The nan was perfect.', 5, 'new', '', 48], ['Google', 'Dean Hart', '', 'Waited over an hour for my delivery on Saturday.', 2, 'new', '', 95], ['Phone', 'Ian Webster', tel(7), 'Asked what is safe for a nut allergy. Wants a call back before 7.', null, 'callback', '', 14], ['Email', 'Alan Pike', 'alan@example.com', 'Are you open on New Year\'s Day?', null, 'answered', 'Thank you for asking, Alan. We will confirm our New Year hours this week.', 180]]
    .forEach(([via, name, contact, text, stars, state, reply, ago]) => as('p-josh', 'message', { id: uid(), via, name, contact, text, stars, state, reply }, ago));
  as('p-josh', 'person', { phone: tel(0), name: 'Amy Porter', note: 'Likes the masala mild. Usually collects.' }, 400);
  const mon = addDays(today, -((new Date(today + 'T12:00Z').getUTCDay() + 6) % 7));
  vals(D.staff).forEach((s, i) => { for (let d = 0; d < 14; d++) as('p-asha', 'rota', { staff: s.id, day: addDays(mon, d), shift: (d + i * 2) % 7 < 2 ? 'Off' : i % 3 === 1 ? 'All day' : 'Evening' }, 5000); if (i < 5) { const id = uid(); D.shifts.set(id, { id, staff_id: s.id, start: new Date(t0 - (170 - i * 9) * 6e4).toISOString(), stop: null }); } });
  D.ops = new Map(vals(D.ops).filter(o => !['rota', 'message', 'person'].includes(o.kind)).map(o => [o.id, o]));
  return D;
}
export const practiceMe = ME;

/* The weeks before tonight */
function past(D, day) {
  const s = num(day), wd = new Date(day + 'T12:00Z').getUTCDay(), n = 15 + Math.floor(rnd(s) * 8) + (wd === 5 || wd === 6 ? 12 : wd === 0 ? 5 : 0), mains = vals(D.items).filter(i => i.price > 700 && i.cat !== 'Vegetarian').slice(0, 60), sides = vals(D.items).filter(i => /Rice|Nan Breads/.test(i.grp));
  return Array.from({ length: n }, (_, i) => {
    const r = k => rnd(s * 13 + i * 7 + k), type = r(1) < .52 ? 'table' : r(1) < .78 ? 'collection' : 'delivery', src = type === 'table' ? 'Dining room' : r(2) < .5 ? 'Phone' : r(2) < .8 ? 'Just Eat' : 'Uber Eats', who = Math.floor(r(3) * NAMES.length), covers = type === 'table' ? 2 + Math.floor(r(4) * 3) : 1 + Math.floor(r(4) * 2);
    const ls = []; for (let c = 0; c < covers; c++) { const m = mains[Math.floor(rnd(s + i * 3 + c) ** 1.7 * mains.length)], d = sides[Math.floor(r(9 + c) * sides.length)]; ls.push([m.name, 1, m.price], [d.name, 1, d.price]); }
    const sum = ls.reduce((t, l) => t + l[2], 0), amt = type === 'collection' ? Math.round(sum * .9) : sum, at = new Date(moment(day, 1025 + Math.floor((r(5) + r(6)) / 2 * 320))).toISOString();
    return { id: `past-${day}-${i}`, type, src, who: type === 'table' ? 'Table ' + (1 + Math.floor(r(7) * 14)) : NAMES[who], phone: type === 'table' || r(11) > .16 ? '' : tel(who), amt, how: r(8) < .76 ? 'card' : 'cash', at, lines: ls, covers };
  });
}
export function practiceReport(D, d1, d2) {
  const out = { payments: [], orders: [], bookings: [], shifts: [], guests: 0 }, today = workday(now());
  for (let d = d1; d <= d2 && d < today; d = addDays(d, 1)) {
    for (const x of past(D, d)) { out.payments.push({ id: x.id, type: x.type, how: x.how, amt: x.amt, at: x.at, refund_of: null, who: x.who, by: 'Josh' }); out.orders.push({ id: x.id, type: x.type, src: x.src, name: x.who, phone: x.phone, total: x.amt, at: x.at, lines: x.lines.map(l => [l[0], l[1]]) }); if (x.type === 'table') out.guests += x.covers; }
    for (const s of vals(D.staff)) if (rnd(num(d + s.id)) > .3) out.shifts.push({ id: d + s.id, staff_id: s.id, start: new Date(moment(d, 1005)).toISOString(), stop: new Date(moment(d, 1380 + Math.floor(rnd(num(s.id + d)) * 40))).toISOString() });
  }
  if (d2 >= today && d1 <= today) {
    const name = o => o.sitting ? 'Table ' + D.sittings.get(o.sitting).tables.join(' + ') : o.name;
    for (const p of vals(D.payments)) if (!p.undone) out.payments.push({ ...p, who: p.sitting ? 'Table ' + D.sittings.get(p.sitting).tables.join(' + ') : D.orders.get(p.order_id).name, by: D.staff.get(p.by_staff)?.name });
    for (const o of vals(D.orders)) if (o.status !== 'cancelled') out.orders.push({ id: o.id, type: o.type, src: o.src, name: name(o), phone: o.phone, total: total(o.lines), at: o.at, lines: o.lines.map(l => [l.n, l.q]) });
    out.guests += vals(D.sittings).reduce((t, s) => t + s.party, 0); out.shifts.push(...vals(D.shifts));
  }
  out.bookings = vals(D.bookings).filter(b => b.day >= d1 && b.day <= d2); out.payments.sort((a, b) => a.at < b.at ? 1 : -1); return out;
}
export function practiceCustomers(D) {
  const today = workday(now()), m = new Map(), side = new Set(vals(D.items).filter(i => i.cat === 'Rice, Nan & Sides').map(i => i.name)), quiet = ['Owen Blake', 'Hana Lowe'];
  for (const o of practiceReport(D, addDays(today, -90), today).orders) { if (!o.phone || quiet.includes(o.name) && o.at > addDays(today, -66)) continue; const c = m.get(o.phone) || { phone: o.phone.replace(/\D/g, ''), name: o.name, visits: 0, spent: 0, last: '', dishes: {} }; c.visits++; c.spent += o.total; if (o.at > c.last) c.last = o.at; for (const [n, q] of o.lines) c.dishes[n] = (c.dishes[n] || 0) + q; m.set(o.phone, c); }
  return [...m.values()].map(({ dishes, ...c }) => ({ ...c, likes: Object.entries(dishes).sort((a, b) => side.has(a[0]) - side.has(b[0]) || b[1] - a[1])[0][0] })).sort((a, b) => a.last < b.last ? 1 : -1);
}
