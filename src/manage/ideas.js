// The AI team's suggestions, worked out from what is really happening. Nothing here acts until someone says yes.
import { link, uid, actNow, act, now } from './link.js';
import { vals, sum, gbp } from './rules.js';
import { workday, plural } from './util.js';
export const TEAM = {
  receptionist: { name: 'Receptionist', job: 'Finds a caller by phone number, drafts replies to messages and reviews, and keeps the call-back list.', asks: 'every reply before it goes out', off: 'you write every reply yourself' },
  orders: { name: 'Orders', job: 'Sends new orders to the kitchen, watches the wait and warns when the kitchen is busy.', asks: 'very large takeaways', off: 'every order goes straight through' },
  tables: { name: 'Tables', job: 'Holds the best table for each booking and finds another when the room fills.', asks: 'large groups', off: 'any size of booking is accepted' },
  stock: { name: 'Stock', job: 'Counts portions as dishes sell, warns early, and stops selling what has run out.', asks: 'expensive supplies, and taking a dish off early', off: 'nothing is stopped or put on the buying list' },
  sales: { name: 'Sales', job: 'Looks for ways to sell more, from your own orders and customers.', asks: 'every price and menu change', off: 'no suggestions are made' },
};
export const BUTTONS = { party: ['Accept booking', 'Turn down'], refund: ['Approve refund', 'Refuse'], order: ['Send to kitchen', 'Turn down'], supply: ['Add to buying list', 'Not now'], timeoff: ['Approve day off', 'Say no'], callback: ['I have called them', ''], reply: ['Read and answer', ''] };

export function ideas(D, people) {
  const S = D.settings, out = [], today = workday(now()), on = k => S.auto && S.team[k], add = (agent, id, title, why, yes, todo) => on(agent) && !D.asks.has(id) && out.push({ id, kind: 'idea', agent, title, why, yes, no: 'No thanks', todo });
  const orders = vals(D.orders).filter(o => o.status !== 'cancelled' && workday(o.at) === today), away = orders.filter(o => o.type !== 'table'), items = vals(D.items).filter(i => !i.hidden);
  for (const s of vals(D.stock)) { const mine = items.filter(i => i.stock === s.id && !i.off); if (s.amount > 0 && s.amount <= s.low * .45 && mine.length) add('stock', `idea-stock:${s.id}:${today}`, `${s.name} is running low`, `${plural(s.amount, 'portion')} left. Stop selling the ${plural(mine.length, 'dish', 'dishes')} that use it now, before a guest is let down.`, 'Stop selling it', () => mine.map(i => ['soldout', { id: i.id, off: true }])); }
  const cooking = orders.filter(o => o.status === 'cooking').length;
  if (cooking >= 6 && !S.busy) add('orders', `idea-busy:${today}`, 'Tell callers the kitchen is busy', `${cooking} orders are cooking. The phone page and order pad will remind staff to allow 15 minutes longer.`, 'Yes, remind them', () => [['settings', { busy: true }]]);
  const twice = {}; for (const i of items) if (/Starters|Rice, Nan & Sides/.test(i.cat)) (twice[i.name] ||= []).push(i);
  for (const [n, l] of Object.entries(twice)) if (l.length === 2 && l[0].price !== l[1].price) { const hi = Math.max(l[0].price, l[1].price); add('sales', 'idea-price:' + l[0].id, `${n} has two prices`, `It is ${gbp(l[0].price)} in ${l[0].cat} and ${gbp(l[1].price)} in ${l[1].cat}, so staff have to ask which one the guest means.`, `Make both ${gbp(hi)}`, () => l.filter(i => i.price !== hi).map(i => ['item', { ...i, price: hi }])); }
  const sold = {}; for (const o of orders) for (const l of o.lines) if (D.items.get(l.id) && !/Rice, Nan/.test(D.items.get(l.id).cat)) sold[l.id] = (sold[l.id] || 0) + l.q;
  const top = Object.entries(sold).sort((a, b) => b[1] - a[1])[0], best = top && D.items.get(top[0]);
  if (best && top[1] >= 5 && !best.popular && !best.off) add('sales', 'idea-popular:' + best.id, `Mark ${best.name} as popular`, `It is the best seller today, with ${top[1]} sold. It will come first on the order pad.`, 'Mark it popular', () => [['item', { ...best, popular: true }]]);
  const plain = away.filter(o => !o.lines.some(l => D.items.get(l.id)?.grp === 'Nan Breads' || l.id === 'set')).length;
  if (!S.tips?.nan && away.length >= 5 && plain / away.length >= .3) add('sales', 'idea-nan', 'Offer nan bread on the phone', `${plain} of the ${away.length} takeaway orders today had no nan bread. The order pad will suggest one.`, 'Yes, suggest it', () => [['settings', { tips: { ...S.tips, nan: true } }]]);
  if (!S.tips?.set && orders.length >= 8 && !orders.some(o => o.lines.some(l => l.id === 'set'))) add('sales', 'idea-set', `Mention the ${gbp(S.setMeal.price)} set meal`, `None of the ${orders.length} orders today included it. The order pad will remind staff once per order.`, 'Yes, remind them', () => [['settings', { tips: { ...S.tips, set: true } }]]);
  const quiet = (people || []).filter(p => p.visits >= 3 && now() - Date.parse(p.last) > S.rules.awayDays * 864e5).slice(0, 8);
  if (quiet.length) add('sales', `idea-winback:${today.slice(0, 7)}`, `Win back ${plural(quiet.length, 'regular')}`, `${quiet.map(p => p.name).join(', ')} ${quiet.length > 1 ? 'have' : 'has'} not been in for two months. This puts them on the call-back list.`, 'Add to call-backs', () => quiet.map(p => ['message', { id: uid(), via: 'Phone', name: p.name, contact: p.phone, text: `Regular, ${p.visits} visits${p.likes ? ', usually has ' + p.likes : ''}. Has not been in since ${workday(p.last)}. Call to say hello.`, state: 'callback' }]));
  return out;
}
// Everything that waits for the owner, most urgent first
export function decisions(D, people) {
  const rank = { order: 0, refund: 1, party: 2, timeoff: 3, supply: 4 }, open = vals(D.asks).filter(a => a.state === 'open').sort((a, b) => rank[a.kind] - rank[b.kind] || (a.at < b.at ? -1 : 1)).map(a => ({ ...a, yes: BUTTONS[a.kind]?.[0] || 'Yes', no: BUTTONS[a.kind]?.[1] || 'No', from: D.staff.get(a.by_staff)?.name }));
  return [...open, ...ideas(D, people)];
}
export async function answer(d, ok, via) {
  const go = via ? actNow : async (...x) => { if (!act(...x)) throw new Error(''); };
  if (d.todo) { if (ok) for (const [k, a] of d.todo()) await go(k, a, via); await go('answer', { id: d.id, ok, kind: 'idea', title: d.title, why: d.why }, via); }
  else await go('answer', { id: d.id, ok }, via);
}
