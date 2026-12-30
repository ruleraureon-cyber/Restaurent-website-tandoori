// The owner's assistant. With the paid AI connected it understands anything; without it, it still follows the plain commands in basic().
import { link, ask, actNow, uid, now, LS } from './link.js';
import { vals, gbp, owedOrder, owedSitting } from './rules.js';
import { lon, workday, addDays, clock, dayLong, dayShort, dayName, plural, mins, hm } from './util.js';
import { SECTIONS, DATED, section } from './sections.js';
import { makeFile } from './files.js';
import { describe } from './story.js';
import { decisions, answer } from './ideas.js';

export const chat = { log: [], busy: false, basic: false, on: () => {}, people: () => [], staffForm: () => {} };
let talk = [], turnNo = 0;
export const restart = () => { chat.log = []; talk = []; chat.busy = false; turnNo++; };
const say = x => { const m = { id: uid(), ...x }; chat.log.push(m); chat.on(); return m; };

/* ---------- What it can do ---------- */
const NEW = ['seat', 'order', 'pay', 'refund', 'supply'];
export const KINDS = ['answer', 'item', 'soldout', 'count', 'stockline', 'supply', 'arrive', 'book', 'bookstate', 'seat', 'move', 'leave', 'order', 'status', 'void', 'unsend', 'disc', 'pay', 'unpay', 'refund', 'message', 'person', 'staff', 'rota', 'shift', 'tables', 'settings'];
const SETTINGS = { auto: 'boolean', busy: 'boolean', name: 'string', address: 'string', phone: 'string', team: 'object', rules: 'object', tips: 'object', setMeal: 'object', collection: 'object', delivery: 'object', target: 'object', hours: 'object' };
const stop = m => { throw new Error(m); };
// Completes a short instruction with what the system already knows, so a price change does not have to repeat the whole dish
function fill(kind, d) {
  const D = link.D, had = (m, id, what) => m.get(id) || stop(`No ${what} has the id "${id}". Look it up first.`);
  if (kind === 'item') { const i = d.id ? had(D.items, d.id, 'dish') : { id: 'x' + uid().slice(0, 8), grp: '', descr: '', cut: '', kitchen: true, hidden: false, sort: 9999, stock: null }; const n = { ...i, ...d, id: i.id }; if (!Number.isInteger(n.price) || !n.name || !n.cat) stop('A dish needs a name, a menu section and a price in pence.'); return n; }
  if (kind === 'soldout') { had(D.items, d.id, 'dish'); if (typeof d.off !== 'boolean') stop('Say off: true or false.'); }
  if (kind === 'count') { had(D.stock, d.id, 'stock line'); if (!Number.isInteger(d.amount) || d.amount < 0) stop('Give a whole number.'); }
  if (kind === 'stockline') { const s = d.id ? had(D.stock, d.id, 'stock line') : { id: 's' + uid().slice(0, 8), low: 10, start: 0, cost: 0 }; const { amount, rev, ...n } = { ...s, ...d, id: s.id }; if (!n.name) stop('Give the stock line a name.'); return n; }
  if (kind === 'supply') had(D.stock, d.stock, 'stock line');
  if (kind === 'arrive') had(D.supplies, d.id, 'supply');
  if (kind === 'book') { const b = d.id ? had(D.bookings, d.id, 'booking') : { id: uid(), phone: '', note: '' }; const { state, ...n } = { ...b, ...d, id: b.id }; if (typeof n.time === 'string') n.time = mins(n.time); if (!/^\d{4}-\d\d-\d\d$/.test(n.day) || !Number.isInteger(n.time) || !n.name || !(n.party > 0)) stop('A booking needs a name, day (YYYY-MM-DD), time (HH:MM) and number of guests.'); return n; }
  if (kind === 'bookstate') had(D.bookings, d.id, 'booking');
  if (kind === 'order') return { ...d, id: uid(), lines: (d.lines || []).map(l => ({ note: '', q: 1, ...l, k: uid() })) };
  if (kind === 'message') { const m = d.id ? had(D.messages, d.id, 'message') : { id: uid(), via: 'Phone', state: 'new' }; const { at, by_staff, ...n } = { ...m, ...d, id: m.id }; return n; }
  if (kind === 'person') { const p = D.people.get(String(d.phone).replace(/\D/g, '')); return { name: p?.name, note: p?.note, ...d }; }
  if (kind === 'rota') { had(D.staff, d.staff, 'member of staff'); if (!['Off', 'Lunch', 'Evening', 'All day'].includes(d.shift) || !/^\d{4}-\d\d-\d\d$/.test(d.day)) stop('Give the day as YYYY-MM-DD and the shift as Off, Lunch, Evening or All day.'); }
  if (kind === 'staff') { if ('pin' in d || !d.id) { chat.staffForm(d); stop('PINs are private, so new staff and PIN changes are finished by the owner. The staff form is now open on the People page with these details filled in.'); } const { rev, ...s } = { ...had(D.staff, d.id, 'member of staff'), ...d }; return s; }
  if (kind === 'tables') { let list = vals(D.tables).filter(t => !t.gone).map(({ id, seats, x, y }) => ({ id, seats, x, y })); if (d.list) list = d.list.map((t, i) => ({ x: 9 + i % 5 * 20, y: 17 + Math.floor(i / 5) % 3 * 33, ...D.tables.get(t.id), ...t })).map(({ id, seats, x, y }) => ({ id, seats, x, y })); else if (d.remove) list = list.filter(t => t.id !== d.remove); else { const t = list.find(t => t.id === d.id); t ? Object.assign(t, d) : list.push({ x: 50, y: 50, seats: 4, ...d }); } return { list }; }
  if (kind === 'settings') { const S = D.settings, n = {}; for (const [k, v] of Object.entries(d)) { if (!SETTINGS[k] || typeof v !== SETTINGS[k] || v === null) stop(`"${k}" is not a setting, or has the wrong kind of value.`); if (SETTINGS[k] === 'object') { if (k !== 'tips') for (const [x, y] of Object.entries(v)) if (!(x in (S[k] || {})) || typeof y !== typeof S[k][x]) stop(`"${k}.${x}" is not a setting, or has the wrong kind of value.`); n[k] = { ...S[k], ...v }; } else n[k] = v; } return n; }
  return NEW.includes(kind) ? { ...d, id: uid() } : d;
}
const sentence = (kind, a) => { if (kind === 'answer') { const d = decisions(link.D, chat.people()).find(x => x.id === a.id); return `${a.ok ? 'Yes' : 'No'}: ${d?.title || link.D.asks.get(a.id)?.title || a.id}`; } if (kind === 'item') { const o = link.D.items.get(a.id); if (!o) return `New dish: ${a.name}, ${gbp(a.price)}`; return o.price !== a.price ? `${a.name}: ${gbp(o.price)} to ${gbp(a.price)}` : a.hidden !== o.hidden ? `${a.name}: ${a.hidden ? 'take off the menu' : 'back on the menu'}` : `Update ${a.name}`; } return describe(link.D, { kind, a }) || kind; };
const heavy = (kind, a) => ['refund', 'void', 'unsend'].includes(kind) || kind === 'staff' && a.active === false || kind === 'answer' && a.ok && link.D.asks.get(a.id)?.kind === 'refund';

async function change(changes) {
  if (!Array.isArray(changes) || !changes.length) stop('Send a list of changes.'); if (changes.length > 300) stop('That is more than 300 changes. Do it in parts.');
  const ready = changes.map(({ kind, details }) => { try { if (!KINDS.includes(kind)) stop(`"${kind}" is not a kind of change.`); const a = fill(kind, details || {}); return { kind, a, text: sentence(kind, a) }; } catch (e) { return { error: e.message }; } });
  const good = ready.filter(r => !r.error);
  if (good.length > 5 || good.some(r => heavy(r.kind, r.a))) {
    const yes = await new Promise(ok => say({ who: 'it', confirm: { title: good.length > 1 ? `Make these ${good.length} changes?` : good[0].text + '?', list: good.length > 1 ? good.map(r => r.text) : [] }, reply: ok }));
    if (!yes) return { done: [], note: 'The owner looked at this and said no. Nothing was changed.' };
  }
  const done = [], failed = ready.filter(r => r.error).map(r => r.error);
  for (const r of good) { try { if (r.kind === 'answer') { const d = decisions(link.D, chat.people()).find(x => x.id === r.a.id) || stop('That is no longer waiting for an answer.'); await answer(d, !!r.a.ok, 'assistant'); } else await actNow(r.kind, r.a, 'assistant'); done.push(r.text); } catch (e) { failed.push(`${r.text}: ${e.message}`); } }
  if (done.length) say({ who: 'it', done });
  return { done, ...(failed.length ? { failed } : {}) };
}
async function files(list, format, title) {
  const tabs = []; for (const s of list) { const t = await section(s.section, s); t.from = s.from; t.to = s.to || s.from; tabs.push(t); }
  const f = await makeFile(tabs, format === 'pdf' ? 'pdf' : 'spreadsheet', title); say({ who: 'it', file: f }); return f;
}
const TOOLS = {
  async look({ section: s, from, to, find }) {
    if (s === 'approvals') return { waiting: decisions(link.D, chat.people()).map(d => ({ id: d.id, what: d.title, why: d.why, if_yes: d.yes })), money_unit: 'pounds in text' };
    if (s === 'orders' && !from) { const D = link.D; return { note: 'Open orders now. Use from and to for past orders.', orders: vals(D.orders).filter(o => !o.closed && o.status !== 'cancelled').map(o => ({ id: o.id, for: o.sitting ? 'Table ' + D.sittings.get(o.sitting)?.tables.join(' + ') : o.name, sitting: o.sitting || undefined, type: o.type, state: o.status, taken: clock(o.at, 1), dishes: o.lines.map(l => ({ k: l.k, dish: l.n, q: l.q, note: l.note || undefined })), still_to_pay_pence: o.sitting ? owedSitting(D, D.sittings.get(o.sitting)) : owedOrder(D, o) })) }; }
    if (s === 'settings') return link.D.settings;
    const t = await section(s, { from, to, find }), max = 300;
    return { period: t.sub, columns: ['id', ...t.cols.map(c => c.h + (c.k === 'money' ? ' (pence)' : ''))], rows: t.rows.slice(0, max).map((r, i) => [t.ids[i] || '', ...r]), total: t.total, ...(t.rows.length > max ? { note: `Showing ${max} of ${t.rows.length}. Narrow it with find or dates.` } : {}) };
  },
  change: ({ changes }) => change(changes),
  async make_file({ format, sections, title }) { const f = await files(sections, format, title); return { made: f.name, rows: f.rows, note: 'The owner now sees the file with buttons to download it or send it from their phone.' }; },
};

/* ---------- The conversation ---------- */
export async function tell(text) {
  text = text.trim(); if (!text || chat.busy) return; const mine = ++turnNo; say({ who: 'you', text }); chat.busy = true; chat.on();
  try { link.practice || chat.basic ? await basic(text) : await clever(text, mine); }
  catch (e) { if (mine === turnNo) say({ who: 'it', text: e.message || 'Something went wrong. Try again.' }); }
  if (mine === turnNo) { chat.busy = false; chat.on(); }
}
async function clever(text, mine) {
  const t = now(), l = lon(t), mark = talk.length;
  talk.push({ role: 'user', content: `[${dayLong(l.day)} ${l.day.slice(0, 4)} (${l.day}), ${clock(t, 1)}. The working day is ${workday(t)}. Speaking: ${link.me.name}, manager.]\n${text}` });
  try {
    for (let i = 0; i < 16; i++) {
      const r = await ask(talk); if (mine !== turnNo) return;
      if (r.stop_reason === 'refusal') { talk.length = mark; say({ who: 'it', text: 'I cannot help with that one. Try asking in a different way.' }); return; }
      talk.push({ role: 'assistant', content: r.content });
      const words = r.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim(); if (words) say({ who: 'it', text: words });
      if (r.stop_reason !== 'tool_use') { if (r.stop_reason === 'max_tokens') say({ who: 'it', text: 'That was too long to finish. Ask for a smaller part.' }); return; }
      const results = []; for (const b of r.content.filter(b => b.type === 'tool_use')) { let out, bad = false; try { out = await (TOOLS[b.name] || stop)(b.input || {}); } catch (e) { out = e.message; bad = true; } results.push({ type: 'tool_result', tool_use_id: b.id, content: typeof out === 'string' ? out : JSON.stringify(out), ...(bad ? { is_error: true } : {}) }); if (mine !== turnNo) return; }
      talk.push({ role: 'user', content: results });
    }
    talk.length = mark; say({ who: 'it', text: 'I stopped there because it was taking too many steps. Ask for one part at a time.' });
  } catch (e) {
    talk.length = mark; if (e.code === 'nokey') { chat.basic = true; LS.set('basic', true); return basic(text); } throw e;
  }
}

/* ---------- Plain commands, no paid AI needed ---------- */
const WORDS = [['takings', /taking|taken|how much|revenue|sales|money|earn/], ['dishes', /dishes sold|best sell|top dish|what sold/], ['payments', /payment/], ['orders', /order/], ['bookings', /booking|reservation/], ['menu', /menu|price list|prices/], ['stock', /stock/], ['buying', /buying|shopping|supplies|supply/], ['customers', /customer|regular/], ['messages', /message|review|calls\b/], ['hours', /hours|wages|payroll|pay for staff/], ['rota', /rota|shift/], ['staff', /staff|team/], ['approvals', /approval|needs? your ok|needs? my ok|decision|waiting for me/], ['activity', /activity|what happened|log\b/], ['tables', /tables/], ['settings', /settings|rules/]];
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function period(t, today) {
  const wd = (new Date(today + 'T12:00Z').getUTCDay() + 6) % 7, mon = addDays(today, -wd), first = today.slice(0, 8) + '01', m = t.match(/last (\d+) days/);
  const dates = [...t.matchAll(/(\d{4}-\d\d-\d\d)|(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+(\d{4}))?/g)].map(x => { if (x[1]) return x[1]; const md = '-' + String(MON.indexOf(x[3]) + 1).padStart(2, '0') + '-' + x[2].padStart(2, '0'); return x[4] ? x[4] + md : today.slice(0, 4) + md > addDays(today, 200) ? today.slice(0, 4) - 1 + md : today.slice(0, 4) + md; });
  if (dates.length) return { from: dates[0], to: dates[1] || dates[0] };
  if (m) return { from: addDays(today, 1 - m[1]), to: today };
  if (/yesterday/.test(t)) return { from: addDays(today, -1), to: addDays(today, -1) }; if (/tomorrow/.test(t)) return { from: addDays(today, 1), to: addDays(today, 1) };
  if (/last week/.test(t)) return { from: addDays(mon, -7), to: addDays(mon, -1) }; if (/next week/.test(t)) return { from: addDays(mon, 7), to: addDays(mon, 13) }; if (/week/.test(t)) return { from: mon, to: addDays(mon, 6) };
  if (/last month/.test(t)) { const e = addDays(first, -1); return { from: e.slice(0, 8) + '01', to: e }; } if (/month/.test(t)) return { from: first, to: today };
  if (/today|tonight/.test(t)) return { from: today, to: today };
  return {};
}
function findDish(t) {
  t = t.replace(/^(the|all)\s+/, '').trim(); const [, name, where] = t.match(/^(.*?)(?: (?:in|from) (.+))?$/), all = vals(link.D.items).filter(i => !i.hidden), low = s => s.toLowerCase(), inCat = i => !where || low(i.cat + ' ' + i.grp).includes(where);
  const exact = all.filter(i => low(i.name) === name && inCat(i)); return exact.length ? exact : all.filter(i => name.split(' ').every(w => low(i.name).includes(w)) && inCat(i));
}
async function basic(raw) {
  const t = raw.toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').replace(/^(please|can you|could you|hey)\s+/g, ''), today = workday(now()), D = link.D; let m;
  const which = (l, make) => { say({ who: 'it', text: l.length ? `Which one do you mean?` : 'I could not find that dish on the menu.', chips: l.slice(0, 8).map(i => make(`${i.name}${l.filter(x => x.name === i.name).length > 1 ? ' in ' + i.cat : ''}`)) }); };
  const wanted = WORDS.filter(([, re]) => re.test(t)).map(([k]) => k), p = period(t, today); if (p.to > today && !/book|rota/.test(t)) p.to = today;
  if (/\b(pdf|spreadsheets?|spreadshits?|excel|xlsx|csv|sheet|file|export|download)\b/.test(t)) {
    const all = /everything|whole system|all sections/.test(t) ? Object.keys(SECTIONS) : wanted;
    if (!all.length) return say({ who: 'it', text: 'Which part would you like as a file?', chips: ['takings this week', 'orders today', 'bookings', 'menu', 'stock', 'hours last week'].map(s => `${/pdf/.test(t) ? 'PDF' : 'Spreadsheet'} of ${s}`) });
    const both = /pdf/.test(t) && /spreadsh|excel|xlsx|sheet/.test(t); for (const f of both ? ['pdf', 'spreadsheet'] : [/pdf/.test(t) ? 'pdf' : 'spreadsheet']) await files(all.map(s => ({ section: s, ...(DATED.includes(s) ? p : {}) })), f); return;
  }
  if (m = t.match(/^(approve|accept|agree to|say yes to|refuse|decline|turn down|reject|say no to)\s+(.+)$/)) {
    const ok = /^(approve|accept|agree|say yes)/.test(m[1]), open = decisions(D, chat.people()), all = /^(all|everything|them all)/.test(m[2]), w = m[2].replace(/^the /, '').split(' ').filter(x => !['from', 'for', 'of', 'the', 'to'].includes(x));
    const hit = all ? open.filter(d => !d.todo) : open.filter(d => w.every(x => (d.title + ' ' + d.kind + ' ' + (d.from || '') + ' ' + d.why).toLowerCase().includes(x)));
    if (!hit.length) return say({ who: 'it', text: open.length ? 'I could not match that. These are waiting for you:' : 'Nothing is waiting for your OK.', chips: open.slice(0, 6).map(d => (ok ? 'Approve ' : 'Refuse ') + d.title) });
    if (hit.length > 1 && !all) return say({ who: 'it', text: 'More than one matches. Which one?', chips: hit.slice(0, 6).map(d => (ok ? 'Approve ' : 'Refuse ') + d.title) });
    const r = await change(hit.map(d => ({ kind: 'answer', details: { id: d.id, ok } }))); if (r.failed) say({ who: 'it', text: r.failed.join('\n') }); else if (r.note) say({ who: 'it', text: 'Nothing was changed.' }); return;
  }
  if (m = t.match(/^(?:mark |put |take |we(?:'re| are) out of )?(.+?)\s+(?:as |is |are )?(sold out|off the menu tonight|back on sale|back on|available)$/) || (/^we(?:'re| are) out of (.+)$/.test(t) && [0, t.replace(/^we(?:'re| are) out of /, ''), 'sold out'])) {
    const off = !/back|available/.test(m[2]), l = findDish(m[1]); if (l.length !== 1) return which(l, n => `${n} ${off ? 'sold out' : 'back on sale'}`); await change([{ kind: 'soldout', details: { id: l[0].id, off } }]); return;
  }
  if (m = t.match(/^(?:change|set|make|put|raise|lower)?\s*(?:the )?(?:price of |price for )?(.+?)(?:'s price)? (?:to|at|cost|costs|=) £?(\d+(?:\.\d{1,2})?)$/)) { const l = findDish(m[1]), pence = Math.round(m[2] * 100); if (l.length !== 1) return which(l, n => `Change ${n} to £${(pence / 100).toFixed(2)}`); const r = await change([{ kind: 'item', details: { id: l[0].id, price: pence } }]); if (r.failed) say({ who: 'it', text: r.failed[0] }); return; }
  if (m = t.match(/automation (on|off)|turn (on|off) automation|turn automation (on|off)/)) { await change([{ kind: 'settings', details: { auto: (m[1] || m[2] || m[3]) === 'on' } }]); return; }
  if (m = raw.match(/^(?:please )?book (.+?)(?:,| for) (?:a )?(?:table for |party of )?(\d+)(.*?) at (\d{1,2})(?:[:.](\d\d))?\s*(am|pm)?/i)) {
    let h = +m[4]; if (m[6]?.toLowerCase() === 'pm' && h < 12 || !m[6] && h < 11) h += 12; const w = m[3].toLowerCase(), wd = DAYS.findIndex(d => w.includes(d)); let day = period(w, today).from || today; if (wd >= 0 && !/\d/.test(w)) { day = today; while (new Date(day + 'T12:00Z').getUTCDay() !== wd) day = addDays(day, 1); }
    const r = await change([{ kind: 'book', details: { name: m[1].trim(), party: +m[2], day, time: h * 60 + +(m[5] || 0) } }]); if (r.failed) say({ who: 'it', text: r.failed[0] }); return;
  }
  if (wanted.length) {
    const s = await section(wanted[0], DATED.includes(wanted[0]) ? p : {}), i = s.cols.map(c => c.k).lastIndexOf('money'), one = s.total || (s.rows.length === 1 && s.foot ? s.rows[0] : null), line = r => r.map((v, j) => s.cols[j].k === 'money' && typeof v === 'number' ? gbp(v) : v).filter(v => v !== '').slice(0, 5).join(', ');
    return say({ who: 'it', text: `${s.title}. ${s.sub}.${one && i > 0 && one[i] ? ` ${gbp(one[i])} in all.` : ''}${s.rows.length ? '' : ' Nothing there.'}`, lines: s.rows.slice(0, 6).map(line), more: s.rows.length - 6, chips: [`PDF of ${s.title.toLowerCase()}${p.from ? ` ${p.from}${p.to !== p.from ? ' to ' + p.to : ''}` : ''}`, `Spreadsheet of ${s.title.toLowerCase()}${p.from ? ` ${p.from}${p.to !== p.from ? ' to ' + p.to : ''}` : ''}`] });
  }
  say({ who: 'it', text: 'I did not follow that. I can do things like these:', chips: STARTERS });
}
export const STARTERS = ['What is waiting for me', 'PDF of takings this week', 'Spreadsheet of orders today', 'King Prawn Butterfly sold out', 'Book Sam for 4 tomorrow at 7:30'];
