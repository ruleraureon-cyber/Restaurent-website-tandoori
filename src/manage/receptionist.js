// The AI receptionist's manners: how a call or a message is answered from the restaurant's own settings and menu.
// The phone line is not connected yet, so this runs the test call on the Inbox page and the practice day.
import { link, act, uid, now } from './link.js';
import { vals, sum, total, gbp, pricey } from './rules.js';
import { lon, workday, addDays, dayName, dayLong, hm, mins, digits, plural } from './util.js';
const S = () => link.D.settings, first = n => n.split(' ')[0];
export const short = () => S().name.replace(/^The /, '');
export const HELLO = () => `Hello, ${short()}. I'm the restaurant's AI assistant, and I keep a written note of this call. Would you like to book a table or place an order?`;
export const SAMPLES = [['Book a table', ['Hi, table for four tomorrow at 7:30 please', 'Jo Marsh', '07700 900461', 'Yes please']], ['Order a delivery', ["I'd like to order a delivery please", 'One chicken tikka mossala, one lamb bhuna, two pulao rice and a garlic naan', "That's all", '12 Ham Road, BN43 6PA', 'Ravi Patel', '07700 900238', 'No allergies', 'Yes']], ['Mention an allergy', ['Can you do something without nuts? My son has an allergy', 'Karen Holt', '07700 900872']], ['Order the set meal', ['Two set meals to collect please', "No that's all", 'Sean Kelly', '07700 900390', 'No', 'Yes please']], ['Big group', ['Table for 15 on Saturday at 8pm', 'Lucy Grey', '07700 900655', 'Yes']]];
export const openHours = () => { const h = S().hours, say = l => l.map(x => x.map(v => hm(mins(v), 1)).join(' to ')).join(' and '); return `We're open seven days a week, ${say(h.eatIn)}, including bank holidays. Takeaway and delivery stop at ${hm(mins(h.takeaway.at(-1)[1]), 1)}.`; };
const delivery = () => { const d = S().delivery; return `Yes, delivery is ${d.fee ? gbp(d.fee) : 'free'} within ${d.radius} miles, from ${gbp(d.min).replace('.00', '')}, until ${hm(mins(S().hours.takeaway.at(-1)[1]), 1)}.`; };

/* ---------- Understanding ---------- */
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, couple: 2 }, SPELL = [[/naans?\b/g, 'nan'], [/jalfrezi|jalfrazie/g, 'jalfrazi'], [/korma/g, 'kurma'], [/biryani|biriyani/g, 'biriany'], [/pap+adoms?|poppadoms?/g, 'papadom'], [/masala/g, 'mossala'], [/bhajis?|bhajees/g, 'bhajee'], [/saag/g, 'sag'], [/pilau/g, 'pulao'], [/dhal|daal|\bdal\b/g, 'dall'], [/plain nan/g, 'plain nan'], [/dopiaza/g, 'dupiaza']];
const amount = w => NUM[w] || (/^\d{1,2}$/.test(w) ? +w : 0);
export function dishesIn(text) {
  let t = text.toLowerCase(); for (const [a, b] of SPELL) t = t.replace(a, b); const items = vals(link.D.items).filter(i => !i.hidden && !i.off), out = [];
  for (const part of t.split(/,|\band\b|\bplus\b|\bwith\b/)) {
    const w = part.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(x => x && !/^(can|i|i'd|id|like|to|order|the|please|for|of|some|get|have|collection|collect|delivery|deliver|takeaway|ll|d|me|would|want|could)$/.test(x)); if (!w.length) continue;
    const q = amount(w[0]) || 1, name = (amount(w[0]) ? w.slice(1) : w).map(x => x.length > 4 ? x.replace(/s$/, '') : x); if (!name.length) continue;
    if (/set meal/.test(name.join(' '))) { out.push({ set: true, q }); continue; }
    const hit = items.filter(i => { const n = i.name.toLowerCase(); return name.every(x => n.includes(x)); }).sort((a, b) => a.name.length - b.name.length)[0]; if (hit) out.push({ id: hit.id, q });
  }
  return out;
}
export function whenIn(text) {
  const t = text.toLowerCase(), today = workday(now()); let day = today, said = false, m;
  if (/tomorrow/.test(t)) { day = addDays(today, 1); said = true; } else if (/today|tonight/.test(t)) said = true;
  else if (m = t.match(/\b(sun|mon|tues?|wednes|thurs|fri|satur)day\b/)) { said = true; do day = addDays(day, 1); while (!dayName(day).toLowerCase().startsWith(m[1].slice(0, 3))); }
  else if (m = t.match(/(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/)) { said = true; const mo = String('janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2]) / 3 + 1).padStart(2, '0'), md = `-${mo}-${m[1].padStart(2, '0')}`; day = today.slice(0, 4) + md; if (day < today) day = +today.slice(0, 4) + 1 + md; }
  const h = t.match(/\bat (\d{1,2})(?:[:.](\d\d))?\s*(am|pm)?/) || t.match(/\b(\d{1,2})(?:[:.](\d\d))?\s*(am|pm)\b/) || t.match(/\b(\d{1,2})[:.](\d\d)()\b/); let time = null; if (h) { let x = +h[1]; if (x < 12 && h[3] !== 'am') x += 12; time = x * 60 + +(h[2] || 0); }
  const p = t.match(/(?:for|of|party of|group of)\s+(\w+)(?!\s*(?:am|pm|[:.]\d))/) || t.match(/(\w+) (?:people|of us|guests)/);
  return { day: said || time != null ? day : null, time, party: p ? amount(p[1]) : 0 };
}
const phoneIn = t => { const m = t.match(/\+?\d[\d ]{8,}\d/); return m ? m[0].trim() : ''; };
const when = (d, t) => { const td = workday(now()); return `${d === td ? 'today' : d === addDays(td, 1) ? 'tomorrow' : dayLong(d)} at ${hm(t, 1)}`; };
const isOpen = t => S().hours.eatIn.some(([a, b]) => t >= mins(a) && t <= mins(b) - 45);
export function roomFor(day, time, party) { const near = vals(link.D.bookings).filter(b => b.day === day && ['booked', 'asked'].includes(b.state) && Math.abs(b.time - time) < 90); return sum(near, b => b.party) + party <= (S().rules.capacity || 108); }

/* ---------- A call ---------- */
// save(kind, details) stores what the call leads to. A test call in the live system is given one that stores nothing.
export function newCall(save) {
  const c = { log: [], on: true, name: '', phone: '', outcome: ['Hung up', ''] }, ai = t => { c.log.push(['AI', t]); }; let want = '', ask = '', book = {}, lines = [], kind = '', addr = '', note = '';
  ai(HELLO());
  const end = (t, outcome, pill, state = 'answered') => { ai(t); c.on = false; c.outcome = [outcome, pill]; c.state = state; };
  const list = () => lines.map(l => `${l.q} ${l.n}`).join(', ');
  const who = next => { if (!c.name) { ask = 'name'; ai('What name is that under?'); return; } if (!c.phone) { ask = 'phone'; ai(`Thanks, ${c.name}. What's the best phone number for you?`); return; } next(); };
  const person = why => { want = 'person'; note = why; };
  function go() {
    if (want === 'book') {
      if (!book.party) { ask = 'party'; return ai('How many people is it for?'); } if (!book.day || book.time == null) { ask = 'when'; return ai('What day and time would you like?'); }
      if (!isOpen(book.time)) { ask = 'when'; book.time = null; return ai(`Sorry, we don't seat guests then. ${openHours()} What time would suit you?`); }
      if (!roomFor(book.day, book.time, book.party) && book.party <= S().rules.partyMax) { ask = 'when'; const t = hm(book.time, 1); book.time = null; return ai(`Sorry, we're full around ${t}. Would another time work?`); }
      return who(() => { ask = 'bookok'; ai(`So that's a table for ${book.party}, ${when(book.day, book.time)}, under ${c.name}. Shall I book it?`); });
    }
    if (want === 'order') {
      if (!lines.length) { ask = 'dishes'; return ai('What would you like to order?'); } if (ask !== 'more-done' && !go.full) { ask = 'more'; return ai(`I've got ${list()}. Anything else?`); }
      if (!kind) { ask = 'kind'; return ai('Is that for collection or delivery?'); }
      if (kind === 'delivery' && sum(lines, l => l.p * l.q) < S().delivery.min) { ask = 'dishes'; go.full = false; return ai(`Delivery starts at ${gbp(S().delivery.min)}, and that's ${gbp(sum(lines, l => l.p * l.q))}. What would you like to add?`); }
      if (kind === 'delivery' && !addr) { ask = 'addr'; return ai("What's the full address, with the postcode?"); }
      return who(() => { if (!go.safe) { ask = 'allergy'; return ai('Before I place this: does anyone eating have a food allergy?'); } const t = sum(lines, l => l.p * l.q), off = kind === 'collection' && t >= S().collection.min ? Math.round(t * S().collection.pct / 100) : 0, due = t - off + (kind === 'delivery' ? S().delivery.fee : 0); go.due = due; ask = 'orderok'; ai(`Your order is ${list()}, for ${kind}. ${off ? `With ${S().collection.pct}% off for collection, that's ${gbp(due)}` : `That's ${gbp(due)}`}. Shall I send it to the kitchen?`); });
    }
    if (want === 'person') return who(() => { save('message', { state: 'callback' }); end(`Thank you, ${c.name}. A member of staff will call you on ${c.phone}. Goodbye.`, 'Passed to staff', 'wait', 'callback'); c.why = note; });
    ai('Sorry, I missed that. I can book a table, take an order or answer a question about our hours, delivery and offers.');
  }
  c.say = raw => {
    const text = raw.trim(), t = text.toLowerCase(); if (!text || !c.on) return; c.log.push(['Caller', text]); const yes = /^(yes|yeah|yep|ok|okay|sure|please do|go ahead|that's right)/.test(t), no = /^(no|nope|that's all|thats all|nothing|that is all)/.test(t); phoneIn(text) && (c.phone = phoneIn(text));
    if (want !== 'person' && ask !== 'allergy' && /allerg|gluten|coeliac|intoleran|nut free|dairy|without nuts/.test(t)) { person('Allergy question'); ai("Allergies always go to a person, so nothing gets guessed. I won't place an order until a member of staff has spoken to you. I'll ask someone to call you back."); c.log.at(-1)[1] += c.name ? '' : " What's your name, please?"; ask = 'name'; return c.name && go(); }
    if (!want && /missing|cold|wrong|refund|complain|disappoint|terrible/.test(t)) { person('Complaint'); ai("I'm sorry about that. I'll ask the owner to call you. What name was the order under?"); ask = 'name'; return; }
    if (ask === 'name') { c.name = text.replace(/^(it's|its|my name is|under|i'm|im)\s+/i, '').replace(/[.!]$/, '').slice(0, 40); ask = ''; return go(); }
    if (ask === 'phone') { if (digits(text).length < 10) return ai('Could you say the full number for me?'); ask = ''; return go(); }
    if (ask === 'party') { book.party = whenIn('for ' + t).party || amount(t.replace(/\D/g, '')); return go(); }
    if (ask === 'when') { const w = whenIn(/^\d/.test(t) ? 'at ' + t : t); book.day = w.day || book.day; book.time = w.time ?? book.time; return go(); }
    if (ask === 'bookok') { if (!yes) { want = ''; ask = ''; return ai('No problem. What would you like to change?'); } const big = book.party > S().rules.partyMax; save('book', { day: book.day, time: book.time, party: book.party, name: c.name, phone: c.phone, note: '' }, big); return big ? end(`For a group of ${book.party}, the owner needs to confirm. We'll call you on ${c.phone}. Thank you, ${c.name}.`, 'Waiting for your OK', 'wait') : end(`That's booked: ${plural(book.party, 'person', 'people')}, ${when(book.day, book.time)}. See you then, ${c.name}!`, `Booked a table for ${book.party}`, 'good'); }
    if (ask === 'more' && no) { go.full = true; ask = ''; return go(); }
    if (ask === 'kind') { kind = /deliver/.test(t) ? 'delivery' : /collect|pick/.test(t) ? 'collection' : ''; return go(); }
    if (ask === 'addr') { addr = text; ask = ''; return go(); }
    if (ask === 'allergy') { if (!no) { person('Allergy question'); ai("Thank you for telling me. I won't place the order until a member of staff has spoken to you."); return go(); } go.safe = true; ask = ''; return go(); }
    if (ask === 'orderok') { if (!yes) { go.full = false; ask = 'dishes'; return ai('No problem. What would you like to change?'); } const big = sum(lines, l => l.p * l.q) > S().rules.orderMax; save('order', { type: kind, name: c.name, phone: c.phone, addr, src: 'Phone', allergy: 'Caller said no allergies', lines: lines.map(({ id, q, parts }) => ({ k: uid(), id, q, note: '', ...(parts ? { parts } : {}) })) }, big); return big ? end(`Thank you, ${c.name}. For an order this size, the owner needs to confirm. We'll call you on ${c.phone}.`, 'Waiting for your OK', 'wait') : end(`Thank you, ${c.name}. Your order is with the kitchen, and they'll confirm the time. Goodbye!`, `${kind === 'collection' ? 'Collection' : 'Delivery'} order, ${gbp(go.due)}`, 'good'); }
    if (/\b(book|table|reserv)/.test(t) && want !== 'order') { want = 'book'; const w = whenIn(t); book = { party: w.party, day: w.day, time: w.time }; return go(); }
    if (/deliver/.test(t) && !want && /\?|do you|is there/.test(t) && !/order/.test(t)) { c.outcome = ['Answered a question', '']; return ai(delivery() + ' Would you like to place an order?'); }
    const got = want === 'book' ? [] : dishesIn(t); if (/collect|pick ?up/.test(t)) kind = 'collection'; else if (/deliver/.test(t)) kind = 'delivery';
    if (got.length || /\border|takeaway/.test(t)) {
      want = 'order'; for (const g of got) { if (g.set) { const it = vals(link.D.items).filter(i => !i.off && !i.hidden), parts = [it.find(i => i.name === 'Onion Bhajee' && i.cat === 'Starters'), it.find(i => i.name === 'Chicken Tikka Mossala'), it.find(i => i.name === 'Garlic Nan')].filter(Boolean); if (parts.length === 3) { lines.push({ id: 'set', q: g.q, n: 'Set Meal', p: S().setMeal.price, parts: parts.map(p => p.id) }); ai('Set meals come with a starter, a main, a side or nan, and pulao rice. The restaurant will confirm your choices when they call.'); } continue; } const i = link.D.items.get(g.id); lines.push({ id: i.id, q: g.q, n: i.name, p: i.price }); } return go();
    }
    if (ask === 'dishes' || ask === 'more') return ai('Sorry, I couldn\'t find that on the menu. Could you say the dish another way?');
    if (/open|close|hours|time/.test(t)) { c.outcome = ['Answered a question', '']; return ai(openHours() + ' Can I book you a table or take an order?'); }
    if (/offer|deal|set meal|discount/.test(t)) { c.outcome = ['Answered a question', '']; return ai(`You get ${S().collection.pct}% off when you collect, from ${gbp(S().collection.min)}. The set meal is ${gbp(S().setMeal.price)} per person. Would you like to order?`); }
    if (no || /bye|thank/.test(t)) return end('Thank you for calling. Goodbye!', c.outcome[0] === 'Hung up' ? 'No action needed' : c.outcome[0], '');
    if (go.lost) { person('Question the AI could not answer'); return go(); } go.lost = true; go();
  };
  return c;
}
export const written = c => `[${c.outcome[0]}]\n` + c.log.map(([w, t]) => `${w}: ${t}`).join('\n');
// Reads a stored call back into its parts
export function readCall(m) {
  const tag = m.text.match(/^\[(.+?)\]\n/), lines = tag ? m.text.slice(tag[0].length).split('\n').map(l => l.match(/^(AI|Caller): (.*)$/)).filter(Boolean).map(x => [x[1], x[2]]) : [];
  const label = tag?.[1] || (m.state === 'callback' ? 'Call back' : 'Noted by staff'), pill = /order,|^Booked/.test(label) ? 'good' : /Waiting|Passed|Call back/.test(label) ? 'wait' : '';
  return { label, pill, lines, plain: tag ? '' : m.text, asked: lines.find(l => l[0] === 'Caller')?.[1] || m.text, alone: !!tag && pill !== 'wait' };
}

/* ---------- Messages and reviews ---------- */
// The reply the AI would send, and whether it knows enough to send it alone
export function reply(m) {
  const s = S(), t = m.text.toLowerCase(), n = first(m.name), ok = text => ({ text, sure: true }), check = text => ({ text, sure: false });
  if (m.stars >= 4) return ok(`Thank you, ${n}. We're so pleased you enjoyed it, and we look forward to seeing you again.`);
  if (m.stars || /cold|wrong|missing|late\b|waited|refund|terrible|disappoint/.test(t)) return check(`Hi ${n}, we are sorry. This is not the evening we want anyone to have. Please call us on ${s.phone} and ask for the manager, so that we can put it right.`);
  if (/allerg|gluten|vegan|dairy|\bnuts?\b/.test(t)) return check(`Hi ${n}, thank you for asking. Please call us on ${s.phone} and tell us what you need to avoid, so that we can check each dish with the kitchen.`);
  if (/deliver/.test(t)) return ok(delivery());
  if (/\bopen|close|hours/.test(t)) return ok(openHours());
  if (/set meal|offer|deal|price/.test(t)) return ok(`The set meal is ${gbp(s.setMeal.price)}: a starter, a main, a side or nan, and pulao rice. You also get ${s.collection.pct}% off when you collect, from ${gbp(s.collection.min)}.`);
  if (/\b(book|table|reserv)/.test(t)) { const w = whenIn(t), p = phoneIn(m.text); if (w.party && w.day && w.time != null && p && isOpen(w.time) && w.party <= s.rules.partyMax && roomFor(w.day, w.time, w.party)) return { text: `That's booked, ${n}: ${plural(w.party, 'person', 'people')}, ${when(w.day, w.time)}. See you then!`, sure: true, book: { day: w.day, time: w.time, party: w.party, name: m.name, phone: p, note: '' } }; return check(`Thank you, ${n}. We would love to have you. Please send the day, the time, how many of you there are and a phone number, and we will book it.`); }
  return check(`Thank you for your message, ${n}. A member of staff will reply today.`);
}
export { act, total, pricey, lon };
