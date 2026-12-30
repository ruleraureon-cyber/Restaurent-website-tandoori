// What waits for the owner's OK, and the AI team's ideas, worked out from what is really happening.
// Nothing here acts until someone says yes.
import { link, uid, actNow, act, now } from './link.js';
import { vals, sum, gbp, total } from './rules.js';
import { workday, plural, hm, dayLong, clock } from './util.js';
import { reply, readCall } from './receptionist.js';
export const TEAM = {
  receptionist: { name: 'Receptionist', job: 'Answers calls and messages, and takes phone orders.', asks: 'Allergies, complaints, refunds and big orders.' },
  orders: { name: 'Orders', job: 'Sends new orders to the kitchen and keeps the board up to date.', asks: 'Very large orders, and telling callers that the kitchen is busy.' },
  tables: { name: 'Tables', job: 'Books tables and keeps the right one free for each booking.', asks: 'Large groups.' },
  stock: { name: 'Stock', job: 'Counts portions, warns you early and stops selling what has run out.', asks: 'Supplier orders, and taking a dish off sale early.' },
  sales: { name: 'Sales', job: "Looks at today's orders and suggests ways to sell more.", asks: 'Every price or menu change.' },
};
const BUTTONS = { party: ['Accept booking', 'Turn down'], refund: ['Approve refund', 'Refuse'], order: ['Send to kitchen', 'Turn down'], supply: ['Approve order', 'Not now'], timeoff: ['Approve day off', 'Say no'] };
const andList = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l.at(-1) : l[0];

export function ideas(D, people) {
  const S = D.settings, out = [], today = workday(now()), on = k => S.auto && S.team[k], add = (agent, id, title, why, yes, no, todo) => on(agent) && !D.asks.has(id) && out.push({ id, kind: 'idea', agent, title, why, yes, no, todo });
  const orders = vals(D.orders).filter(o => o.status !== 'cancelled' && workday(o.at) === today), away = orders.filter(o => o.type !== 'table'), phone = away.filter(o => o.src === 'Phone'), items = vals(D.items).filter(i => !i.hidden);
  for (const s of vals(D.stock)) { const mine = items.filter(i => i.stock === s.id && !i.off); if (s.amount > 0 && s.amount <= s.low && mine.length) add('stock', `idea-stock:${s.id}:${today}`, `${s.name} is running low`, `${s.amount} of ${s.start} portions are left after today's orders. You can stop selling it now, before a customer is let down.`, 'Stop selling it', 'Keep selling', () => mine.map(i => ['soldout', { id: i.id, off: true }])); }
  const cooking = orders.filter(o => ['new', 'cooking'].includes(o.status)).length;
  if (cooking >= 7 && !S.busy) add('orders', `idea-busy:${today}`, 'Tell callers the kitchen is busy', `${cooking} orders are waiting or cooking. If you agree, callers are asked to allow 15 minutes longer.`, 'Yes, tell them', 'No thanks', () => [['settings', { busy: true }]]);
  const twice = {}; for (const i of items) if (/Starters|Rice, Nan & Sides/.test(i.cat)) (twice[i.name] ||= []).push(i);
  for (const [n, l] of Object.entries(twice)) if (l.length === 2 && l[0].price !== l[1].price) { const hi = Math.max(l[0].price, l[1].price), at = c => l.find(i => (i.cat === 'Starters') === c)?.price; add('sales', 'idea-price:' + l[0].id, `${n} has two prices`, `It's ${gbp(at(true) ?? l[0].price)} as a starter and ${gbp(at(false) ?? l[1].price)} as a side, so callers have to be asked which one they mean. Both prices are on your website.`, `Use ${gbp(hi)} for both`, 'Keep both prices', () => l.filter(i => i.price !== hi).map(i => ['item', { ...i, price: hi }])); }
  if (!S.tips?.set && phone.length >= 3 && !phone.some(o => o.lines.some(l => l.id === 'set'))) add('sales', 'idea-set', `Mention the ${gbp(S.setMeal.price)} set meal on calls`, `None of today's ${phone.length} phone orders included it. If you agree, it is mentioned once per order.`, 'Yes, mention it', 'No thanks', () => [['settings', { tips: { ...S.tips, set: true } }]]);
  const plain = away.filter(o => !o.lines.some(l => D.items.get(l.id)?.grp === 'Nan Breads' || l.id === 'set')).length;
  if (!S.tips?.nan && away.length >= 5 && plain / away.length >= .3) add('sales', 'idea-nan', 'Mention nan bread on calls', `${plain} of today's ${away.length} takeaway orders had no nan bread. If you agree, garlic nan is mentioned once when an order has none.`, 'Yes, mention it', 'No thanks', () => [['settings', { tips: { ...S.tips, nan: true } }]]);
  const sold = {}; for (const o of orders) for (const l of o.lines) if (D.items.get(l.id) && !/Rice, Nan/.test(D.items.get(l.id).cat)) sold[l.id] = (sold[l.id] || 0) + l.q;
  const top = Object.entries(sold).sort((a, b) => b[1] - a[1])[0], best = top && D.items.get(top[0]);
  if (best && top[1] >= 5 && !best.popular && !best.off) add('sales', 'idea-popular:' + best.id, `Mark ${best.name} as popular`, `It's today's best seller, with ${top[1]} sold. It will be marked on the Menu page and come first when an order is taken.`, 'Mark as popular', 'No thanks', () => [['item', { ...best, popular: true }]]);
  const quiet = (people || []).filter(p => p.visits >= 3 && now() - Date.parse(p.last) > S.rules.awayDays * 864e5).slice(0, 8);
  if (quiet.length) add('sales', `idea-winback:${today.slice(0, 7)}`, `Win back ${plural(quiet.length, 'regular')}`, `${andList(quiet.map(p => p.name))} ${quiet.length > 1 ? 'have' : 'has'} not ordered for two months. If you agree, they go on your call-back list, with 10% off their next order to offer.`, 'Add to call-backs', 'No thanks', () => quiet.map(p => ['message', { id: uid(), via: 'Phone', name: p.name, contact: p.phone, text: `Regular, ${plural(p.visits, 'order')}${p.likes ? ', usually has ' + p.likes : ''}. Offer 10% off the next order.`, state: 'callback' }]));
  return out;
}
const plainMsg = ({ at, by_staff, ...m }) => m;
// An open question in the words the owner sees
function dress(D, a) {
  const S = D.settings, from = D.staff.get(a.by_staff)?.name, d = a.data || {}, x = { ...a, yes: BUTTONS[a.kind]?.[0] || 'Yes', no: BUTTONS[a.kind]?.[1] || 'No', from };
  if (a.kind === 'party') { const b = D.bookings.get(d.booking); if (b) { x.title = `Table for ${b.party}, ${dayLong(b.day)} at ${hm(b.time, 1)}`; x.why = `${b.name} ${b.src === 'AI' ? 'called' : 'asked'}${b.note ? ` (${b.note})` : ''}. The AI may only book up to ${S.rules.partyMax} people without asking you.`; } }
  if (a.kind === 'supply') { const s = D.stock.get(d.stock); if (s) { x.title = `Order more ${s.name.toLowerCase()}, ${gbp(d.cost)}`; x.why = `${s.amount} portions are left at ${clock(now(), 1)}. This buys ${d.qty} more. ${d.cost ? '' : 'No cost has been set yet.'}`; } }
  if (a.kind === 'refund') x.why = `${a.why ? a.why + ' ' : ''}Every refund needs your OK. Check the order first.`;
  if (a.kind === 'order') { const o = D.orders.get(d.order); if (o) { x.title = `Large order for ${o.name}, ${gbp(total(o.lines))}`; x.why = `Orders over ${gbp(S.rules.orderMax)} wait for you. The kitchen has not been told yet.`; } }
  return x;
}
// Messages and calls that only a person should finish
function people_(D) {
  const out = []; for (const m of vals(D.messages).sort((a, b) => a.at < b.at ? 1 : -1)) {
    const id = 'msg:' + m.id; if (m.state === 'answered' || D.asks.has(id)) continue; const n = m.name.split(' ')[0];
    if (m.state === 'callback') { const c = readCall(m); out.push({ id, kind: 'callback', msg: m.id, at: m.at, title: `Call back ${m.name}`, why: c.lines.length ? `${/allerg/i.test(m.text) ? 'Allergy question. ' : ''}They said: “${c.asked}”` : m.text, tel: m.contact, yes: "I've called them", no: '', todo: () => [['message', { ...plainMsg(m), state: 'answered' }]], undo: [['message', plainMsg(m)]] }); }
    else { const text = m.reply || reply(m).text; out.push({ id, kind: 'reply', msg: m.id, at: m.at, title: `Reply to ${m.name}`, why: `${m.stars ? `${n} left ${plural(m.stars, 'star')} on ${m.via}` : `${n} wrote ${m.via === 'Email' ? 'by email' : 'on ' + m.via}`}: “${m.text}”`, draft: text, yes: 'Approve reply', no: "I'll answer it", todo: () => [['message', { ...plainMsg(m), reply: text, state: 'answered' }]], undo: [['message', plainMsg(m)]] }); }
  }
  return out.sort((a, b) => (a.kind === 'callback') - (b.kind === 'callback'));
}
// Everything that needs an OK, without the ideas
export const needs = D => { const rank = { order: 0, refund: 1, party: 2, timeoff: 3, supply: 4 }, open = vals(D.asks).filter(a => a.state === 'open').sort((a, b) => rank[a.kind] - rank[b.kind] || (a.at < b.at ? -1 : 1)).map(a => dress(D, a)); return [...open.filter(a => a.kind === 'order'), ...people_(D), ...open.filter(a => a.kind !== 'order')]; };
export const decisions = (D, people) => [...needs(D), ...ideas(D, people)];
export async function answer(d, ok, via) {
  const go = via ? actNow : async (...x) => { if (!act(...x)) throw new Error(''); };
  if (d.todo) { if (ok) for (const [k, a] of d.todo()) await go(k, a, via); if (!ok || d.kind === 'idea') await go('answer', { id: d.id, ok, kind: 'idea', title: d.title, why: d.why.slice(0, 300) }, via); }
  else await go('answer', { id: d.id, ok }, via);
}
export { sum };
