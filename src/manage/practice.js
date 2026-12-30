// The demo day: a made-up Friday-style service on the restaurant's real menu. Nothing here touches the live system.
import { empty, apply, vals, sum, owedOrder, owedSitting, paidFor, openAt } from './rules.js';
import { beginning } from './start.js';
import { lon, addDays, workday, moment, rnd, num, digits, hm } from './util.js';
// The demo always opens at 7:42 in the evening, whatever the time is, and hurry() plays it forward
export let shift = 0; const now = () => Date.now() + shift;
export const hurry = ms => { shift += ms; };
const uid = () => crypto.randomUUID();
const NAMES = ['Harriet Cole', 'Ben Archer', 'Priya Nair', 'Elaine Doyle', 'Lewis Grant', 'Nora Webb', 'Oliver P', 'Hannah W', 'Sofia R', 'Alice M', 'Gwen Abbott', 'Sue Lambert', 'Malik Jones'], TEL = ['07700 900118', '07700 900302', '07700 900555', '07700 900745', '07700 900629', '07700 900777', '07700 900431', '07700 900188', '07700 900264', '07700 900596', '07700 900812', '07700 900347', '07700 900923'];
const tel = n => TEL[NAMES.indexOf(n)] || '07700 900' + (100 + num(n) % 899);
const ME = { id: 'p-owner', name: 'Owner', role: 'manager' }, AI = 'practice';
const HELLO = "AI: Hello, Indian Cottage Tandoori. I'm the restaurant's AI assistant, and I keep a written note of this call. Would you like to book a table or place an order?";

export function evening(menu, web) {
  const b = beginning(menu, web), D = { ...empty(), all: true }; shift = moment(workday(Date.now()), 1182) - Date.now(); const t0 = now(), today = workday(t0), T = m => moment(today, m);
  D.settings = { ...b.settings };
  for (const t of ['stock', 'items', 'tables']) for (const x of b[t]) D[t].set(x.id, { off: false, ran_out: false, popular: false, hidden: false, gone: false, allergens: '', photo: '', ...x });
  const cost = { chicken: 160, lamb: 290, 'king-prawn': 340, prawn: 210, nan: 35 }, left = { chicken: 45, lamb: 13, 'king-prawn': 4, prawn: 12, nan: 43 };
  for (const s of vals(D.stock)) D.stock.set(s.id, { ...s, amount: 200, cost: cost[s.id] });
  [['p-owner', 'Owner', 'manager', 0], ['p-anwar', 'Anwar', 'kitchen', 1900], ['p-selina', 'Selina', 'kitchen', 1650], ['p-tom', 'Tom', 'kitchen', 1300], ['p-maya', 'Maya', 'floor', 1400], ['p-josh', 'Josh', 'floor', 1300], ['p-sam', 'Sam', 'driver', 1300], ['p-lee', 'Lee', 'driver', 1300]].forEach(([id, name, role, rate]) => D.staff.set(id, { id, name, role, rate, active: true }));
  const byName = new Map(); for (const i of vals(D.items)) if (!byName.has(i.name)) byName.set(i.name, i);
  const plan = [], at = (m, f) => plan.push([m, f]), as = (id, kind, a, m, via) => apply(D, { uid: uid(), kind, a, via }, id === ME.id ? ME : D.staff.get(id), T(m));
  const lines = str => str.split(', ').map(t => { const [, q, n] = t.match(/^(\d+) (.+)$/); return { k: uid(), id: byName.get(n).id, q: +q, note: '' }; });
  const sat = {}; at(655, () => {});
  // One order: when, who or which table, where from, what, and how far it has got
  const order = (m, who, src, str, state = 'done', more = {}) => {
    const table = typeof who === 'number', id = uid(), via = src === 'Phone' ? AI : '';
    at(m, () => { if (table && !(sat[who] && !D.sittings.get(sat[who]).closed)) { sat[who] = uid(); as('p-maya', 'seat', { id: sat[who], tables: [who], party: more.party || 2, name: 'Guests' }, m - 6); } const s = sat[who]; as('p-maya', 'order', { id, ...(table ? { type: 'table', sitting: s } : { type: more.type || 'delivery', name: who, phone: tel(who), addr: more.addr || '14 Buckingham Road, BN43 5UA', src }), allergy: more.note || '', lines: lines(str) }, m, via); });
    if (state !== 'new') at(m + 6, () => as('p-anwar', 'status', { order: id, to: 'cooking' }, m + 6)); if (['ready', 'done'].includes(state)) at(m + 20, () => as('p-anwar', 'status', { order: id, to: 'ready' }, m + 20));
    if (state === 'done') at(m + 27, () => { as('p-maya', 'status', { order: id, to: 'done' }, m + 27); if (more.open) return; const s = table && D.sittings.get(sat[who]), pay = () => { const o = D.orders.get(id), due = s ? owedSitting(D, s) : owedOrder(D, o); as('p-maya', 'pay', { id: more.pay || uid(), how: more.how || 'card', amt: due, ...(s ? { sitting: s.id } : { order: id }) }, m + (table ? 48 : 27)); }; table ? plan.push([m + 48, pay]) : pay(); });
    return id;
  };
  const refundPay = uid();
  order(734, 3, '', '1 Chicken Tikka, 1 Lamb Bhuna, 1 Pulao Rice, 1 Garlic Nan, 1 Shami Kebab, 1 Chicken Kurma, 1 Plain Rice, 1 Peshwari Nan, 1 Sag Aloo'); order(766, 'Ben Archer', 'Phone', '1 Lamb Bhuna, 1 Pulao Rice, 2 Papadom', 'done', { type: 'collection', how: 'cash', note: 'Caller said no allergies' }); order(751, 'Hannah W', 'Just Eat', '1 Chicken Tikka Mossala, 1 Lamb Kurma, 2 Pulao Rice, 1 Garlic Nan'); order(790, 9, '', '2 Shami Kebab, 1 Prawn Rogan, 1 Chicken Tikka Dupiaza, 2 Plain Rice', 'done', { how: 'cash' });
  order(1027, 'Priya Nair', 'Uber Eats', '1 Lamb Biriany, 1 Chicken Tikka Mossala, 1 Garlic Nan', 'done', { pay: refundPay }); order(1035, 4, '', '1 Tandoori Mixed Grill, 1 Lamb Kurma, 2 Pulao Rice, 1 Plain Nan, 2 Dall or Mulligatawny Soup', 'done', { how: 'cash' }); order(1043, 'Oliver P', 'Just Eat', '1 Chicken Tikka Nobabi, 1 Mushroom Rice, 1 Prawn Puree'); order(1058, 2, '', '1 King Prawn Tikka, 1 Chicken Tikka Jalfrazi, 1 Lamb Ceylon, 1 Pulao Rice, 1 Garlic Nan'); order(1064, 'Elaine Doyle', 'Phone', '1 King Prawn Madras, 1 Chicken Kurma, 2 Garlic Nan, 1 Bombay Aloo', 'done', { addr: '31 Ham Road, BN43 6PA', how: 'cash', note: 'Caller said no allergies', open: true });
  order(1070, 10, '', '1 Chicken Tikka Nobabi, 1 Prawn Dansak, 2 Vegetable Rice, 1 Prawn Puree'); order(1081, 'Alice M', 'Uber Eats', '1 Lamb Kurma, 1 Plain Rice, 1 King Prawn Tikka, 1 Papadom'); order(1092, 'Sofia R', 'Just Eat', '2 Chicken Tikka Mossala, 2 Pulao Rice, 1 Onion Bhajee'); order(1100, 13, '', '1 Lamb Jalfrazi, 1 Prawn Patia, 1 Shami Kebab, 1 Keema Rice, 1 Pulao Rice'); order(1113, 'Hannah W', 'Uber Eats', '1 King Prawn Dansak, 1 Plain Rice, 1 Dall or Mulligatawny Soup');
  order(1121, 6, '', '1 Prawn Patia, 1 Stuffed Paratha, 1 Prawn Dansak, 1 Puree, 1 Lamb Ceylon, 1 Keema Puree, 1 Papadom', 'done', { open: true, party: 2 }); order(1128, 'Oliver P', 'Just Eat', '1 Tandoori Mixed Grill, 1 Lamb Rogan, 1 Vegetable Rice, 1 Tarka Dhall'); order(1142, 7, '', '2 Lamb Bhuna, 1 Chicken Tikka Mossala, 1 Lamb Biriany, 2 Pulao Rice, 1 Plain Rice, 2 Garlic Nan, 1 Peshwari Nan, 1 Sag Aloo, 1 Shami Kebab', 'done', { open: true, party: 4 });
  order(1149, 'Hannah W', 'Uber Eats', '1 Lamb Jalfrazi, 1 Shami Kebab, 1 Cheese and Chilli Nan, 1 Balti Vegetable, 1 Chicken Chat, 1 Chapati, 1 Chicken Tandoori, 1 Garlic and Chilli Nan', 'ready'); order(1158, 'Sofia R', 'Just Eat', '1 Chicken Kurma, 1 Keema Rice, 1 Papadom, 1 Sag Aloo', 'cooking'); order(1166, 14, '', '1 Poneer Tikka Mossala, 1 Papadom, 1 Prawn Rogan, 1 Dall or Mulligatawny Soup, 1 Stuffed Paratha', 'cooking'); order(1171, 'Alice M', 'Uber Eats', '1 Chicken Tandoori, 1 Prawn Cocktail, 1 Egg Paratha, 1 King Prawn Dansak, 1 Vegetable Rice', 'cooking');
  order(1176, 'Lewis Grant', 'Phone', '2 Chicken Tikka Jalfrazi, 1 Mushroom Rice, 1 Peshwari Nan', 'new', { type: 'collection', note: 'Caller said no allergies' }); order(1177, 'Hannah W', 'Just Eat', '1 Chicken Tikka Dupiaza, 1 Plain Rice, 1 King Prawn & Sag, 1 Chicken Pakora, 1 Vegetable Rice', 'new');
  const book = (m, time, name, party, day = today, by = 'p-maya', via = '', note = '') => at(m, () => as(by, 'book', { id: uid(), day, time, name, party, note, phone: name === 'Tom Reed' ? '07700 900341' : tel(name) }, m, via));
  let sixteenth = addDays(today, 8); while (new Date(sixteenth + 'T12:00Z').getUTCDay() !== 6) sixteenth = addDays(sixteenth, 1);
  book(738, 1170, 'Harriet Cole', 5, today, 'p-maya', AI); [[1200, 'Kate Lowe', 4], [1200, 'Simon Dell', 2], [1230, 'Office party, Wendy', 8], [1260, 'Ivan Petrov', 3], [750, 'Joan Pryce', 2], [1080, 'Neil Baxter', 4], [1110, 'Farah Aziz', 6]].forEach(([t, n, p]) => book(700, t, n, p));
  book(701, 1140, 'Dana Hope', 2, addDays(today, 1)); book(701, 1200, 'Mr Clarke', 6, addDays(today, 1)); book(701, 1170, 'Ruth Allen', 4, addDays(today, 2)); book(1089, 1140, 'Tom Reed', 14, sixteenth, 'p-maya', AI);
  at(1182, () => { for (const x of vals(D.bookings)) if (x.day === today && x.time < 1140) D.bookings.set(x.id, { ...x, state: 'seated' }); });
  at(1126, () => as('p-maya', 'ask', { id: 'refund:' + uid(), kind: 'refund', title: 'Refund £13.45 to Priya Nair', why: 'They said: “My lamb biryani was missing from my delivery”', data: { payment: refundPay, amt: 1345 } }, 1126, AI));
  // Calls and messages
  const call = (m, name, state, outcome, talk) => at(m, () => as('p-maya', 'message', { id: uid(), via: 'Phone', name, contact: talk.join(' ').match(/07700 \d{6}/)?.[0] || '', text: `[${outcome}]\n${[HELLO, ...talk.map((t, i) => (i % 2 ? 'AI: ' : 'Caller: ') + t)].join('\n')}`, stars: null, reply: '', state }, m, AI));
  const worth = name => { const o = vals(D.orders).filter(o => o.name === name).at(-1); return '£' + ((owedOrder(D, o) + paidFor(D, 'order_id', o.id)) / 100).toFixed(2); }, day16 = new Date(sixteenth + 'T12:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  call(738.2, 'Harriet Cole', 'answered', 'Booked a table for 5', ['Hi, table for five tonight at 7:30 please', 'What name is that under?', 'Harriet Cole', "Thanks, Harriet Cole. What's the best phone number for you?", '07700 900118', "So that's a table for 5, today at 7:30 pm, under Harriet Cole. Shall I book it?", 'Yes', "That's booked: 5 people, today at 7:30 pm. See you then, Harriet Cole!"]);
  at(766.2, () => {}); const takes = (m, name, how, talk) => at(m, () => { const w = worth(name); as('p-maya', 'message', { id: uid(), via: 'Phone', name, contact: tel(name), text: `[${how} order, ${w}]\n${[HELLO, ...talk.map((t, i) => (i % 2 ? 'AI: ' : 'Caller: ') + t.replace('£££', w))].join('\n')}`, stars: null, reply: '', state: 'answered' }, m, AI); });
  takes(766.2, 'Ben Archer', 'Collection', ['Can I order a lamb bhuna, a pulao rice and two papadoms to collect', "I've got 1 Lamb Bhuna, 1 Pulao Rice, 2 Papadom. Anything else?", "No that's all", 'What name is that under?', 'Ben Archer', "Thanks, Ben Archer. What's the best phone number for you?", '07700 900302', 'Before I place this: does anyone eating have a food allergy?', 'No', "Your order is 1 Lamb Bhuna, 1 Pulao Rice, 2 Papadom, for collection. With 10% off for collection, that's £££. Shall I send it to the kitchen?", 'Yes', "Thank you, Ben Archer. Your order is with the kitchen, and they'll confirm the time. Goodbye!"]);
  call(1027.5, 'Unknown caller', 'answered', 'Answered a question', ['What time do you close tonight?', "We're open seven days a week, 12:00 pm to 2:30 pm and 5:00 pm to 11:30 pm, including bank holidays. Takeaway and delivery stop at 11:00 pm. Can I book you a table or take an order?", 'No thanks', 'Thank you for calling. Goodbye!']);
  takes(1064.2, 'Elaine Doyle', 'Delivery', ["I'd like to order a delivery please", 'What would you like to order?', 'One king prawn madras, one chicken korma, two garlic naan and a bombay aloo', "I've got 1 King Prawn Madras, 1 Chicken Kurma, 2 Garlic Nan, 1 Bombay Aloo. Anything else?", "That's all", "What's the full address, with the postcode?", '31 Ham Road, BN43 6PA', 'What name is that under?', 'Elaine Doyle', "Thanks, Elaine Doyle. What's the best phone number for you?", '07700 900745', 'Before I place this: does anyone eating have a food allergy?', 'No', "Your order is 1 King Prawn Madras, 1 Chicken Kurma, 2 Garlic Nan, 1 Bombay Aloo, for delivery. That's £££. Shall I send it to the kitchen?", 'Yes please', "Thank you, Elaine Doyle. Your order is with the kitchen, and they'll confirm the time. Goodbye!"]);
  call(1089.2, 'Tom Reed', 'answered', 'Waiting for your OK', [`Table for 14 on ${day16} at 7pm`, 'What name is that under?', 'Tom Reed', "Thanks, Tom Reed. What's the best phone number for you?", '07700 900341', `So that's a table for 14, ${day16} at 7:00 pm, under Tom Reed. Shall I book it?`, 'Yes', "For a group of 14, the owner needs to confirm. We'll call you on 07700 900341. Thank you, Tom Reed."]);
  call(1126.2, 'Priya Nair', 'answered', 'Waiting for your OK', ['My lamb biryani was missing from my delivery', "I'm sorry about the Lamb Biriany. What name was the order under?", 'Priya Nair', "Thanks, Priya Nair. What's the best phone number for you?", '07700 900555', "Thank you, Priya Nair. I've sent this to the owner, and we'll call you on 07700 900555. Sorry again."]);
  call(1151, 'Nora Webb', 'callback', 'Passed to staff', ['Hello, is there a dairy allergy menu?', "Allergies always go to a person, so nothing gets guessed. I won't place an order until a member of staff has spoken to you. I'll ask someone to call you back. What's your name, please?", 'Nora Webb', "Thanks, Nora Webb. What's the best phone number for you?", '07700 900777', 'Thank you, Nora Webb. A member of staff will call you on 07700 900777. Goodbye.']);
  takes(1176.2, 'Lewis Grant', 'Collection', ['Two chicken tikka jalfrezi, a mushroom rice and a peshwari naan for collection please', "I've got 2 Chicken Tikka Jalfrazi, 1 Mushroom Rice, 1 Peshwari Nan. Anything else?", 'No', 'What name is that under?', 'Lewis Grant', "Thanks, Lewis Grant. What's the best phone number for you?", '07700 900629', 'Before I place this: does anyone eating have a food allergy?', 'No allergies', "Your order is 2 Chicken Tikka Jalfrazi, 1 Mushroom Rice, 1 Peshwari Nan, for collection. With 10% off for collection, that's £££. Shall I send it to the kitchen?", 'Yes', "Thank you, Lewis Grant. Your order is with the kitchen, and they'll confirm the time. Goodbye!"]);
  [[745, 'Email', 'Diane Moss', 'What time do you open on Sunday?', null, "We're open seven days a week, 12:00 pm to 2:30 pm and 5:00 pm to 11:30 pm, including bank holidays. Takeaway and delivery stop at 11:00 pm."], [1035, 'Google', 'Joyce Lane', 'Best lamb bhuna in Shoreham. We come every month.', 5, "Thank you, Joyce. We're so pleased you enjoyed it, and we look forward to seeing you again."], [1040, 'Facebook', 'Marcus Bell', 'Do you deliver, and is there a minimum?', null, 'Yes, delivery is free within 3 miles, from £15, until 11:00 pm.'], [1100, 'Google', 'Phil Dunn', 'Great curry, and quick to collect.', 4, "Thank you, Phil. We're so pleased you enjoyed it, and we look forward to seeing you again."], [1138, 'Instagram', 'Yasmin Ali', 'Can you cater for a garden party of 60 in June?', null, '']]
    .forEach(([m, via, name, text, stars, reply]) => at(m, () => as('p-maya', 'message', { id: uid(), via, name, contact: '', text, stars, state: reply ? 'answered' : 'new', reply }, m, AI)));
  // Everything happens in the order it was made up to happen; paying can add to the plan, so it is sorted as it goes
  while (plan.length) { plan.sort((a, b) => a[0] - b[0]); const [m, f] = plan.shift(); if (m <= 1182) f(); }
  for (const s of vals(D.stock)) D.stock.set(s.id, { ...s, amount: left[s.id] }); as('p-owner', 'count', { id: 'king-prawn', amount: 4 }, 1182);
  vals(D.staff).slice(1).forEach((s, i) => { for (let d = 0; d < 14; d++) D.rota.set(s.id + addDays(today, d), { id: s.id + addDays(today, d), staff_id: s.id, day: addDays(today, d), shift: d && (d + i * 2) % 7 < 2 ? 'Off' : i === 0 || i === 3 ? 'All day' : 'Evening' }); const id = uid(); D.shifts.set(id, { id, staff_id: s.id, start: new Date(T(990)).toISOString(), stop: null }); if (i === 0 || i === 3) { const l = uid(); D.shifts.set(l, { id: l, staff_id: s.id, start: new Date(T(690)).toISOString(), stop: new Date(T(870)).toISOString() }); } });
  D.ops = new Map(vals(D.ops).filter(o => ['order', 'book', 'ask', 'message'].includes(o.kind) && !(o.kind === 'book' && !o.via) && !(o.kind === 'message' && o.a.via === 'Phone' && o.a.state !== 'callback')).map(o => [o.id, { ...o, via: AI }]));
  return D;
}
export const practiceMe = ME;

/* The day playing by itself: one minute at a time */
const pickOne = l => l[Math.floor(Math.random() * l.length)], WHO = ['Hannah W', 'Oliver P', 'Sofia R', 'Alice M', 'Ben Archer', 'Jack T', 'Mina K', 'Rob S'];
export function newOrder(D, name, src = pickOne(['Just Eat', 'Uber Eats', 'Phone', 'Phone'])) {
  const open = vals(D.items).filter(i => !i.off && !i.hidden), mains = open.filter(i => i.price > 750 && !/Drinks|Thali/.test(i.cat + i.grp)), sides = open.filter(i => /^(Rice|Nan Breads)$/.test(i.grp)), n = 1 + Math.floor(Math.random() * 2), who = name || pickOne(WHO);
  return { id: uid(), type: src === 'Phone' ? 'collection' : 'delivery', name: who, phone: tel(who), addr: '14 Buckingham Road, BN43 5UA', src, allergy: src === 'Phone' ? 'Caller said no allergies' : '', lines: [...Array.from({ length: n }, () => pickOne(mains)), ...Array.from({ length: n + 1 }, () => pickOne(sides))].map(i => ({ k: uid(), id: i.id, q: 1, note: '' })) };
}
export function minutePasses(D, run) { // run(kind, details) makes a change and says if it worked
  const t = now(), S = D.settings, m = lon(t).min, age = o => (t - Date.parse(o.at)) / 6e4, news = []; if (!S.auto || m < 720) return news; const tell = (ok, text) => ok && news.push(text);
  for (const o of vals(D.orders).filter(o => !o.closed)) {
    const who = o.sitting ? 'Table ' + D.sittings.get(o.sitting)?.tables.join(' and ') : o.name;
    if (o.status === 'new' && age(o) > 6) tell(run('status', { order: o.id, to: 'cooking' }), `Order ${o.no} is cooking`); else if (o.status === 'cooking' && age(o) > 21 + o.no % 5) tell(run('status', { order: o.id, to: 'ready' }), `Order ${o.no} for ${who} is ready`);
    else if (o.status === 'ready' && age(o) > 32 + o.no % 5) { if (o.type !== 'table' && owedOrder(D, o) > 0) run('pay', { id: uid(), how: 'card', amt: owedOrder(D, o), order: o.id }); tell(run('status', { order: o.id, to: 'done' }), `Order ${o.no} has been handed over`); }
  }
  for (const s of vals(D.sittings).filter(s => !s.closed)) { const os = vals(D.orders).filter(o => o.sitting === s.id && o.status !== 'cancelled'), due = owedSitting(D, s); if (os.length && os.every(o => o.status === 'done') && age(s) > 75) tell(run('pay', { id: uid(), how: 'card', amt: due, sitting: s.id }), `Table ${s.tables.join(' and ')} has paid`); }
  if (m % 6 === 0 && m < 1375) { const o = newOrder(D); tell(run('order', o), `New order from ${o.name}`); }
  return news;
}
export { openAt, sum, hm, digits };

/* The weeks before tonight */
function past(D, day) {
  const s = num(day), wd = new Date(day + 'T12:00Z').getUTCDay(), n = 26 + Math.floor(rnd(s) * 7) + (wd === 5 || wd === 6 ? 14 : wd === 0 ? 7 : 0), mains = vals(D.items).filter(i => i.price > 700 && i.cat !== 'Vegetarian').slice(0, 60), sides = vals(D.items).filter(i => /Rice|Nan Breads/.test(i.grp));
  return Array.from({ length: n }, (_, i) => {
    const r = k => rnd(s * 13 + i * 7 + k), type = r(1) < .52 ? 'table' : r(1) < .78 ? 'collection' : 'delivery', src = type === 'table' ? 'Dining room' : r(2) < .5 ? 'Phone' : r(2) < .8 ? 'Just Eat' : 'Uber Eats', who = NAMES[Math.floor(r(3) ** 1.3 * NAMES.length)], covers = type === 'table' ? 2 + Math.floor(r(4) * 3) : 1 + Math.floor(r(4) * 2);
    const ls = []; for (let c = 0; c < covers; c++) { const m = mains[Math.floor(rnd(s + i * 3 + c) ** 1.7 * mains.length)], d = sides[Math.floor(r(9 + c) * sides.length)]; ls.push([m.name, 1, m.price], [d.name, 1, d.price]); }
    const sum = ls.reduce((t, l) => t + l[2], 0), amt = type === 'collection' ? Math.round(sum * .9) : sum, at = new Date(moment(day, r(12) < .14 ? 730 + Math.floor(r(5) * 80) : 1022 + Math.floor((r(5) + r(6)) / 2 * 350))).toISOString();
    return { id: `past-${day}-${i}`, type, src, who: type === 'table' ? 'Table ' + (1 + Math.floor(r(7) * 14)) : who, phone: type === 'table' || r(11) > .3 ? '' : tel(who), amt, how: r(8) < .76 ? 'card' : 'cash', at, lines: ls, covers };
  });
}
export function practiceReport(D, d1, d2) {
  const out = { payments: [], orders: [], bookings: [], shifts: [], guests: 0 }, today = workday(now());
  for (let d = d1; d <= d2 && d < today; d = addDays(d, 1)) {
    for (const x of past(D, d)) { out.payments.push({ id: x.id, type: x.type, how: x.how, amt: x.amt, at: x.at, refund_of: null, who: x.who, by: 'Maya' }); out.orders.push({ id: x.id, type: x.type, src: x.src, name: x.who, phone: x.phone, total: x.amt, at: x.at, lines: x.lines.map(l => [l[0], l[1]]) }); if (x.type === 'table') out.guests += x.covers; }
    for (const s of vals(D.staff)) if (rnd(num(d + s.id)) > .3) out.shifts.push({ id: d + s.id, staff_id: s.id, start: new Date(moment(d, 1005)).toISOString(), stop: new Date(moment(d, 1380 + Math.floor(rnd(num(s.id + d)) * 40))).toISOString() });
  }
  if (d2 >= today && d1 <= today) {
    const name = o => o.sitting ? 'Table ' + D.sittings.get(o.sitting).tables.join(' + ') : o.name;
    for (const p of vals(D.payments)) if (!p.undone) out.payments.push({ ...p, who: p.sitting ? 'Table ' + D.sittings.get(p.sitting).tables.join(' + ') : D.orders.get(p.order_id).name, by: D.staff.get(p.by_staff)?.name });
    for (const o of vals(D.orders)) if (o.status !== 'cancelled') out.orders.push({ id: o.id, type: o.type, src: o.src, name: name(o), phone: o.phone, total: owedOrder(D, o) + paidFor(D, 'order_id', o.id) || sum(o.lines, l => l.p * l.q), at: o.at, lines: o.lines.map(l => [l.n, l.q]) });
    out.guests += vals(D.sittings).reduce((t, s) => t + s.party, 0); out.shifts.push(...vals(D.shifts));
  }
  out.bookings = vals(D.bookings).filter(b => b.day >= d1 && b.day <= d2); out.payments.sort((a, b) => a.at < b.at ? 1 : -1); return out;
}
export function practiceCustomers(D) {
  const today = workday(now()), m = new Map(), side = new Set(vals(D.items).filter(i => i.cat === 'Rice, Nan & Sides').map(i => i.name)), quiet = ['Gwen Abbott', 'Sue Lambert', 'Malik Jones'];
  for (const o of practiceReport(D, addDays(today, -90), today).orders) { const away = quiet.includes(o.name), old = workday(o.at) < today; if (!o.phone || old && !away && /Eat/.test(o.src) || away && o.at > addDays(today, -66) || old && !away && num(o.id) % 3) continue; const c = m.get(o.phone) || { phone: o.phone.replace(/\D/g, ''), name: o.name, visits: 0, spent: 0, last: '', dishes: {} }; c.visits++; c.spent += o.total; if (o.at > c.last) c.last = o.at; for (const [n, q] of o.lines) c.dishes[n] = (c.dishes[n] || 0) + q; m.set(o.phone, c); }
  return [...m.values()].map(({ dishes, ...c }) => ({ ...c, likes: Object.entries(dishes).sort((a, b) => side.has(a[0]) - side.has(b[0]) || b[1] - a[1])[0][0] })).sort((a, b) => a.last < b.last ? 1 : -1);
}
