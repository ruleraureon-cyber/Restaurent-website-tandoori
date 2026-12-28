// Every part of the system as a plain table. The assistant reads these, and the PDF and spreadsheet files are made from them.
import { link, report, customers, now } from './link.js';
import { vals, sum, total, gbp, owedOrder, owedSitting } from './rules.js';
import { lon, workday, addDays, hm, clock, dayShort, dayFull, plural, cap } from './util.js';
import { describe } from './story.js';

export const SECTIONS = {
  takings: 'Takings', payments: 'Payments', orders: 'Orders', dishes: 'Dishes sold', bookings: 'Bookings', menu: 'Menu and prices', stock: 'Stock', buying: 'Buying list', customers: 'Customers', messages: 'Messages and calls',
  staff: 'Staff', rota: 'Rota', hours: 'Hours worked', approvals: 'Needs your OK', activity: 'What happened', tables: 'Tables', settings: 'Settings',
};
export const DATED = ['takings', 'payments', 'orders', 'dishes', 'bookings', 'rota', 'hours'];
const T = h => ({ h }), M = h => ({ h, k: 'money' }), N = h => ({ h, k: 'num' });
const WAY = { table: 'Dining room', collection: 'Collection', delivery: 'Delivery' };
export const worked = s => ((s.stop ? Date.parse(s.stop) : now()) - Date.parse(s.start)) / 36e5;
export const orderName = o => o.sitting ? 'Table ' + (link.D.sittings.get(o.sitting)?.tables.join(' + ') || '') : o.name;

export async function section(name, opt = {}) {
  const D = link.D, today = workday(now()), from = opt.from || today, to = opt.to || from, staff = id => D.staff.get(id)?.name || '';
  if (!SECTIONS[name]) throw new Error('There is no section called ' + name + '.');
  if (to < from) throw new Error('The end date is before the start date.');
  const rep = () => report(from, to), out = await ({
    async takings() {
      const r = await rep(), days = {}; for (let d = from; d <= to; d = addDays(d, 1)) days[d] = { table: 0, collection: 0, delivery: 0, card: 0, cash: 0, n: 0 };
      for (const p of r.payments) { const d = days[workday(p.at)]; if (d) { d[p.type] += p.amt; d[p.how] += p.amt; if (p.amt > 0) d.n++; } }
      return { cols: [T('Day'), N('Payments'), M('Dining room'), M('Collection'), M('Delivery'), M('Card'), M('Cash'), M('Total')], rows: Object.entries(days).map(([d, x]) => [dayShort(d), x.n, x.table, x.collection, x.delivery, x.card, x.cash, x.card + x.cash]), foot: true };
    },
    async payments() { const r = await rep(); return { cols: [T('Day'), T('Time'), T('For'), T('Kind'), T('Paid by'), T('Taken by'), M('Amount')], ids: r.payments.map(p => p.id), rows: r.payments.map(p => [dayShort(workday(p.at)), clock(p.at, 1), p.who, p.refund_of ? 'Refund' : WAY[p.type], cap(p.how), p.by || '', p.amt]), foot: true }; },
    async orders() {
      const r = await rep(), st = id => { const o = D.orders.get(id); return o ? { held: 'Needs your OK', new: 'New', cooking: 'Cooking', ready: 'Ready', done: 'Done' }[o.status] || o.status : 'Done'; };
      return { cols: [T('Day'), T('Time'), T('For'), T('Came from'), T('Dishes'), T('State'), M('Total')], ids: r.orders.map(o => o.id), rows: r.orders.map(o => [dayShort(workday(o.at)), clock(o.at, 1), o.name, o.src || WAY[o.type], o.lines.map(([n, q]) => q + ' ' + n).join(', '), st(o.id), o.total]), foot: true };
    },
    async dishes() { const m = {}; for (const o of (await rep()).orders) for (const [n, q] of o.lines) m[n] = (m[n] || 0) + q; return { cols: [T('Dish'), N('Sold')], rows: Object.entries(m).sort((a, b) => b[1] - a[1]), foot: true }; },
    async bookings() { const b = (from >= today ? vals(D.bookings).filter(b => b.day >= from && b.day <= (opt.to || (opt.from ? from : '9999'))) : (await rep()).bookings).sort((a, b) => a.day + String(a.time).padStart(4, 0) < b.day + String(b.time).padStart(4, 0) ? -1 : 1); return { cols: [T('Day'), T('Time'), T('Name'), N('Guests'), T('Phone'), T('Note'), T('State')], ids: b.map(x => x.id), rows: b.map(x => [dayShort(x.day), hm(x.time, 1), x.name, x.party, x.phone, x.note, { asked: 'Needs your OK', booked: 'Booked', waiting: 'Waiting for a table', seated: 'Seated', cancelled: 'Cancelled', noshow: 'Did not come' }[x.state]]) }; },
    menu() { const i = vals(D.items).sort((a, b) => a.sort - b.sort); return { cols: [T('Section'), T('Dish'), T('Description'), T('State'), M('Price')], ids: i.map(x => x.id), rows: i.map(x => [x.cat + (x.grp ? ', ' + x.grp : ''), x.name, x.descr, x.hidden ? 'Hidden' : x.off ? 'Sold out' : x.popular ? 'Popular' : 'On sale', x.price]) }; },
    stock() { const s = vals(D.stock); return { cols: [T('Item'), N('Portions left'), N('Warn at'), N('Full amount'), M('Cost each'), T('State')], ids: s.map(x => x.id), rows: s.map(x => [x.name, x.amount ?? 'Not counted', x.low, x.start, x.cost, x.amount == null ? '' : !x.amount ? 'Run out' : x.amount <= x.low ? 'Low' : 'Enough']) }; },
    buying() { const s = vals(D.supplies).sort((a, b) => a.at < b.at ? 1 : -1); return { cols: [T('Added'), T('Item'), N('Portions'), T('State'), M('Cost')], ids: s.map(x => x.id), rows: s.map(x => [dayShort(workday(x.at)), D.stock.get(x.stock)?.name, x.qty, x.arrived ? 'Arrived ' + dayShort(workday(x.arrived)) : 'To buy', x.cost]), foot: true }; },
    async customers() { const c = await customers(); return { cols: [T('Name'), T('Phone'), N('Visits'), T('Last came'), T('Has most often'), T('Note'), M('Spent')], ids: c.map(x => x.phone), rows: c.map(x => [D.people.get(x.phone)?.name || x.name, x.phone, x.visits, dayShort(workday(x.last)), x.likes || '', D.people.get(x.phone)?.note || '', x.spent]) }; },
    messages() { const m = vals(D.messages).sort((a, b) => a.at < b.at ? 1 : -1); return { cols: [T('When'), T('Came by'), T('From'), T('Contact'), T('Message'), N('Stars'), T('State'), T('Reply')], ids: m.map(x => x.id), rows: m.map(x => [dayShort(workday(x.at)) + ' ' + clock(x.at), x.via, x.name, x.contact, x.text, x.stars ?? '', { new: 'Waiting', callback: 'Call back', answered: 'Answered' }[x.state], x.reply]) }; },
    staff() { const s = vals(D.staff); return { cols: [T('Name'), T('Job'), M('Pay an hour'), T('State')], ids: s.map(x => x.id), rows: s.map(x => [x.name, ROLE[x.role], x.rate || 0, x.active ? vals(D.shifts).some(z => z.staff_id === x.id && !z.stop) ? 'Clocked in' : 'Not in now' : 'Left']) }; },
    rota() { const end = opt.to || addDays(from, 6), ds = []; for (let d = from; d <= end && ds.length < 14; d = addDays(d, 1)) ds.push(d); const s = vals(D.staff).filter(x => x.active); return { cols: [T('Name'), ...ds.map(d => T(dayShort(d)))], ids: s.map(x => x.id), rows: s.map(x => [x.name, ...ds.map(d => D.rota.get(x.id + d)?.shift || '')]) }; },
    async hours() { const r = (await rep()).shifts, by = {}; for (const s of r) (by[s.staff_id] ||= []).push(worked(s)); const rows = Object.entries(by).map(([id, h]) => { const t = sum(h, x => x); return [staff(id), h.length, Math.round(t * 100) / 100, D.staff.get(id)?.rate || 0, Math.round(t * (D.staff.get(id)?.rate || 0))]; }); return { cols: [T('Name'), N('Shifts'), N('Hours'), M('Pay an hour'), M('Pay')], rows, foot: [1, 2, 4] }; },
    approvals() { const a = vals(D.asks).sort((a, b) => a.at < b.at ? 1 : -1); return { cols: [T('Asked'), T('What'), T('Why'), T('Answer'), T('By')], ids: a.map(x => x.id), rows: a.map(x => [clock(x.at, 1), x.title, x.why, { open: 'Waiting for you', yes: 'Yes', no: 'No' }[x.state], staff(x.done_by)]) }; },
    activity() { const a = vals(D.ops).sort((a, b) => a.at < b.at ? 1 : -1); return { cols: [T('Time'), T('What'), T('Who')], rows: a.map(x => [clock(x.at, 1), describe(D, x), staff(x.staff) + (x.via ? ', through the assistant' : '')]).filter(r => r[1]) }; },
    tables() { const t = vals(D.tables).filter(t => !t.gone).sort((a, b) => a.id - b.id); return { cols: [N('Table'), N('Seats'), T('Now'), M('Still to pay')], ids: t.map(x => { const s = vals(D.sittings).find(s => !s.closed && s.tables.includes(x.id)); return s ? 'sitting ' + s.id : ''; }), rows: t.map(x => { const s = vals(D.sittings).find(s => !s.closed && s.tables.includes(x.id)); return [x.id, x.seats, s ? `${s.name}, party of ${s.party}, since ${clock(s.at, 1)}` : 'Free', s ? owedSitting(D, s) : 0]; }) }; },
    settings() { const s = D.settings, h = a => a.map(x => x.join(' to ')).join(' and '); return { cols: [T('Setting'), T('Now')], rows: [['Automation', s.auto ? 'On' : 'Off'], ...Object.entries(s.team).map(([k, v]) => [cap(k) + ' helper', v ? 'On' : 'Off']), ['Largest booking without your OK', plural(s.rules.partyMax, 'guest')], ['Largest takeaway without your OK', gbp(s.rules.orderMax)], ['Largest refund without your OK', gbp(s.rules.refundMax)], ['Largest supply cost without your OK', gbp(s.rules.supplyMax)], ['Set meal', gbp(s.setMeal.price)], ['Extra for lamb, fish or king prawn', gbp(s.setMeal.extra)], ['Collection discount', `${s.collection.pct}% from ${gbp(s.collection.min)}`], ['Smallest delivery', gbp(s.delivery.min)], ['Delivery fee', gbp(s.delivery.fee)], ['Eat in', h(s.hours.eatIn)], ['Takeaway', h(s.hours.takeaway)]] }; },
  }[name])();
  out.ids ||= out.rows.map(() => '');
  if (opt.find) { const w = String(opt.find).toLowerCase().split(/\s+/), keep = out.rows.map(r => w.every(x => r.join(' ').toLowerCase().includes(x))); out.rows = out.rows.filter((_, i) => keep[i]); out.ids = out.ids.filter((_, i) => keep[i]); }
  if (out.foot && out.rows.length > 1) { const which = out.foot === true ? out.cols.map((c, i) => c.k ? i : -1) : out.foot; out.total = out.cols.map((c, i) => i ? which.includes(i) ? Math.round(sum(out.rows, r => +r[i] || 0) * 100) / 100 : '' : 'Total'); if (out.cols[0].k) out.total[0] = 'Total'; }
  out.title = opt.title || SECTIONS[name]; out.name = name;
  out.sub = DATED.includes(name) ? name === 'bookings' && !opt.from ? 'From today on' : name === 'rota' && !opt.to ? 'Week from ' + dayFull(from) : from === to ? dayFull(from) : `${dayFull(from)} to ${dayFull(to)}` : `As of ${clock(now(), 1)}, ${dayFull(lon(now()).day)}`;
  return out;
}
export const ROLE = { manager: 'Manager', floor: 'Front of house', kitchen: 'Kitchen', driver: 'Driver' };
