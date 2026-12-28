// Starts the system: sign-in, PIN, the frame around the pages, the assistant's column, and everything that happens on a tap.
import { ui, link, act, now, vals, D, S, boss, pages, panels, acts, forms, inputs, open, go, ago, toast, head, field, app, LS, ROOT } from './state.js';
import { account, desk, rpc, uid } from './link.js';
import { owedOrder } from './rules.js';
import { $, esc, morph, clock, hm, plural, lon, workday, digits } from './util.js';
import { live, late, wait, title, coming, today, after, restoreDraft, enterDish, draft } from './service.js';
import { forYou, forget, paperFile } from './office.js';
import { beginning } from './start.js';
import { evening, practiceMe } from './practice.js';
import { chat, tell, restart, STARTERS } from './assistant.js';

const NAV = { tonight: ['Tonight', ['manager']], orders: ['Orders', ['manager', 'floor', 'kitchen', 'driver']], phone: ['Phone', ['manager', 'floor']], messages: ['Messages', ['manager', 'floor']], menu: ['Menu', ['manager', 'floor', 'kitchen']], people: ['People', ['manager', 'floor', 'kitchen', 'driver']], reports: ['Reports', ['manager']], improve: ['Ideas', ['manager']], settings: ['Settings', ['manager']] };
const mine = () => Object.keys(NAV).filter(k => NAV[k][1].includes(link.me.role));
let gate = { v: 'wait' }, more = false;

/* ---------- The frame ---------- */
function headline() {
  const t = clock(now()), l = live(), slow = l.find(late), ready = l.find(o => o.status === 'ready'), b = coming()[0], a = (x, id, s) => `<button data-a="${x}" data-id="${id}" data-k="head">${esc(s)}</button>`, out = b && (b.time - lon(now()).min);
  if (ui.page === 'tonight') { const n = forYou().length; return `${S().auto ? 'Running by itself.' : 'Your staff are in charge.'} ${n ? plural(n, 'decision') + ' for you.' : 'Nothing needs you.'}`; }
  if (slow) return `${t}. ${a('look', slow.id, title(slow))} has waited ${wait(slow)} minutes.`;
  if (ready) return `${t}. ${a('look', ready.id, title(ready))} is ready to go out.`;
  if (b && out < 20 && ['manager', 'floor'].includes(link.me.role)) return `${t}. ${a('seatb', b.id, b.name)}, party of ${b.party}, ${out < 0 ? 'was due' : 'arrives'} at ${hm(b.time)}.`;
  return `${t}. ${l.length ? `${plural(l.length, 'order')} cooking, all on time.` : 'The room is calm.'}`;
}
function badge(k) { return k === 'tonight' ? forYou().length : k === 'messages' ? vals(D().messages).filter(m => m.state === 'new').length : k === 'phone' ? vals(D().messages).filter(m => m.state === 'callback').length : k === 'orders' ? live().filter(late).length : 0; }
const navb = k => { const n = badge(k); return `<button data-a="go" data-v="${k}" data-k="nav${k}" aria-current="${ui.page === k ? 'page' : 'false'}">${NAV[k][0]}${n ? `<i aria-label="${n} waiting">${n}</i>` : ''}</button>`; };
function frame() {
  const nav = mine(), small = nav.length > 5 ? ['tonight', 'orders', 'phone'].filter(k => nav.includes(k)) : nav, rest = nav.filter(k => !small.includes(k)), takes = ['manager', 'floor'].includes(link.me.role), side = ui.side?.v || (ui.page === 'orders' ? takes ? 'book' : '' : boss() ? 'ask' : ''), on = vals(D().shifts).some(s => s.staff_id === link.me.id && !s.stop);
  return `<header><p class="name">The Indian Cottage</p><h1 id="head">${headline()}</h1><div class="tools">${takes ? '<button data-a="new" data-k="new" class="btn main">New order</button>' : ''}<button class="me" data-a="me" data-k="me">${esc(link.me.name)}</button></div></header>
  ${nav.length > 1 ? `<nav class="nav" aria-label="Pages">${nav.map(navb).join('')}</nav>` : ''}
  ${link.practice ? '<p class="strip"><span>Practice evening. Everyone here is made up, and nothing reaches the live system.</span><button data-a="practice">Leave</button></p>' : link.trouble ? `<p class="strip bad">No connection. ${link.waiting ? plural(link.waiting, 'change') + ' kept on this device and sent when it returns.' : 'You can keep working.'}</p>` : ''}
  <main class="${side ? '' : 'alone'} p-${ui.page}"><div id="stage" data-page="${ui.page}">${pages[ui.page]()}</div>${side ? `<aside id="panel" class="v-${side} ${ui.side ? 'sheet' : ''}">${side === 'me' ? mePanel(on) : panels[side]()}</aside>` : ''}</main>
  ${nav.length > 1 ? `<nav class="bar" aria-label="Pages">${small.map(navb).join('')}${boss() ? `<button data-a="askopen" data-k="askopen" class="askb">Ask</button>` : ''}${rest.length ? `<button data-a="more" data-k="more" aria-expanded="${more}">More${rest.some(badge) ? '<i></i>' : ''}</button>` : ''}</nav>${more ? `<div class="morebg" data-a="more"></div><div class="morelist">${rest.map(navb).join('')}</div>` : ''}` : ''}`;
}
const mePanel = on => `${head(link.me.name)}<div class="act"><button class="btn main" data-a="clock">${on ? 'Finish my shift' : 'Start my shift'}</button><button class="btn" data-a="lock">Lock this screen</button></div>${boss() ? '' : '<button class="quiet" data-a="timeoff">Ask for a day off</button>'}<p class="mu">Lock the screen when you hand the device to someone else. They continue with their own PIN.</p>`;
panels.me = () => ''; acts.me = () => open(ui.side?.v === 'me' ? null : { v: 'me' }); acts.more = () => { more = !more; }; const goo = acts.go; acts.go = b => { more = false; goo(b); };
acts.clock = () => { const on = vals(D().shifts).some(s => s.staff_id === link.me.id && !s.stop); if (act('clock', on ? { on: false } : { on: true, id: uid() })) toast(on ? 'Your shift has ended' : 'Your shift has started'); };
acts.look = b => { const o = D().orders.get(b.dataset.id); go('orders', o.sitting && link.me.role !== 'kitchen' ? { v: 'table', sitting: o.sitting } : null); setTimeout(() => document.querySelector(`[data-o="${o.id}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })); };

/* ---------- The assistant's column ---------- */
panels.ask = () => `<div class="ph"><h2 tabindex="-1">Ask the Cottage</h2><span>${chat.log.length ? '<button class="quiet" data-a="fresh">Start again</button>' : ''}<button class="quiet onlysmall" data-a="shut">Close</button></span></div>
  <div class="talk" id="talk" role="log" aria-live="polite">${chat.log.length ? chat.log.map(bubble).join('') : `<p class="lead">Tell me what to change, who to approve, or what you need on paper.</p><div class="chips">${STARTERS.map(s => `<button data-a="say" data-v="${esc(s)}">${esc(s)}</button>`).join('')}</div>`}${chat.busy && !chat.log.at(-1)?.confirm ? '<p class="think" data-key="think"><i></i><i></i><i></i><span class="sr">Working on it</span></p>' : ''}</div>
  <form data-f="tell" class="tell"><textarea id="tellbox" name="q" rows="1" placeholder="Ask or tell me anything" aria-label="Ask the assistant" maxlength="2000"></textarea><button class="btn main" aria-label="Send" ${chat.busy ? 'disabled' : ''}>Send</button></form>`;
const bubble = m => m.who === 'you' ? `<p class="you" data-key="${m.id}">${esc(m.text)}</p>` : `<div class="it" data-key="${m.id}">${m.text ? m.text.split(/\n+/).map(p => `<p>${esc(p)}</p>`).join('') : ''}${m.lines?.length ? `<ul class="mini">${m.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>${m.more > 0 ? `<p class="mu">and ${m.more} more</p>` : ''}` : ''}${m.done ? `<ul class="did">${m.done.slice(0, 8).map(d => `<li>${esc(d)}</li>`).join('')}${m.done.length > 8 ? `<li>and ${m.done.length - 8} more</li>` : ''}</ul>` : ''}${m.file ? paperFile(m.file) : ''}${m.confirm ? `<div class="fileslip"><b>${esc(m.confirm.title)}</b>${m.confirm.list.length ? `<ul>${m.confirm.list.slice(0, 12).map(l => `<li>${esc(l)}</li>`).join('')}${m.confirm.list.length > 12 ? `<li>and ${m.confirm.list.length - 12} more</li>` : ''}</ul>` : ''}${m.said == null ? `<div class="act"><button class="btn main" data-a="confirm" data-id="${m.id}" data-v="1">Yes, do it</button><button class="btn" data-a="confirm" data-id="${m.id}" data-v="">No</button></div>` : `<small>${m.said ? 'You said yes' : 'You said no'}</small>`}</div>` : ''}${m.chips?.length ? `<div class="chips">${m.chips.map(c => `<button data-a="say" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}</div>`;
acts.askopen = () => { more = false; open({ v: 'ask' }); setTimeout(() => $('#tellbox')?.focus()); }; acts.fresh = () => { for (const m of chat.log) if (m.reply && m.said == null) m.reply(false); restart(); };
acts.say = b => { tell(typeof b === 'string' ? b : b.dataset.v); }; acts.confirm = b => { const m = chat.log.find(m => m.id === b.dataset.id); if (m.said != null) return; m.said = !!b.dataset.v; m.reply(m.said); };
forms.tell = f => { const b = $('#tellbox'); if (chat.busy || !f.q.trim()) return; b.value = ''; b.style.height = ''; tell(f.q); };
chat.on = () => { draw(); const t = $('#talk'); if (t) t.scrollTo({ top: 1e6, behavior: 'smooth' }); };

/* ---------- Drawing ---------- */
const still = matchMedia('(prefers-reduced-motion: reduce)');
function draw() {
  if (gate) return morph($('#app'), gates[gate.v]());
  if (!pages[ui.page] || !mine().includes(ui.page)) ui.page = mine()[0];
  const was = new Map(); if (!still.matches) document.querySelectorAll('[data-flip]').forEach(e => was.set(e.dataset.key, e.getBoundingClientRect()));
  morph($('#app'), frame()); document.body.className = `r-${link.me.role} at-${ui.page} ${ui.side ? 'sheeted' : ''}`; after();
  document.querySelectorAll('[data-flip]').forEach(e => { const a = was.get(e.dataset.key), b = e.getBoundingClientRect(); if (a && Math.abs(a.left - b.left) + Math.abs(a.top - b.top) > 4) e.animate([{ translate: `${a.left - b.left}px ${a.top - b.top}px` }, { translate: '0 0' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
}
app.draw = draw; let lastSide = '';
function drawAndFocus() { draw(); const s = ui.side && ui.side.v + (ui.side.id || ui.side.sitting || ''); if (s && s !== lastSide && !$('#panel')?.contains(document.activeElement)) $('#panel h2')?.focus({ preventScroll: true }); lastSide = s; }

/* ---------- Taps and typing ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return; const f = gate ? gacts[b.dataset.a] || (b.dataset.a === 'practice' && acts.practice) : acts[b.dataset.a]; if (!f) return; wake();
  const r = f(b); drawAndFocus(); if (r?.then) { await r; draw(); }
});
document.addEventListener('input', e => { const i = e.target; if (i.id === 'tellbox') { i.style.height = ''; i.style.height = Math.min(140, i.scrollHeight) + 'px'; } inputs[i.dataset?.i]?.(i); });
document.addEventListener('change', e => { if (e.target.nodeName === 'SELECT') inputs[e.target.dataset.i]?.(e.target); });
document.addEventListener('submit', async e => { e.preventDefault(); const k = e.target.dataset.f, f = Object.fromEntries(new FormData(e.target)); if (gate) return gform(k, f, e.target); forms[k]?.(f); drawAndFocus(); });
document.addEventListener('keydown', e => {
  if (gate) { if (gate.v === 'pin' && /^\d$/.test(e.key) && e.target.nodeName !== 'INPUT') { gacts.digit({ dataset: { v: e.key } }); draw(); } else if (gate.v === 'pin' && e.key === 'Backspace') { gacts.digit({ dataset: { v: '' } }); draw(); } else if (gate.v === 'pin' && e.key === 'Enter' && e.target.nodeName !== 'BUTTON') { gacts.pin().then(draw); } return; }
  if (e.key === 'Enter' && e.target.id === 'd-q') { e.preventDefault(); if (enterDish()) draw(); }
  if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'tellbox') { e.preventDefault(); e.target.form.requestSubmit(); }
  if (e.key === 'Escape' && (ui.side || more)) { more = false; if (ui.side?.v !== 'order' || !draft?.lines.length) open(null); draw(); }
});
addEventListener('popstate', () => { const p = location.hash.slice(1); if (pages[p]) { ui.page = p; open(null); draw(); } });

/* ---------- Sounds, screen and lock ---------- */
let sound, idle = Date.now(), lockS, heard = new Set(), begun = false;
function wake() { idle = Date.now(); try { sound ||= new AudioContext(); if (sound.state === 'suspended') sound.resume(); } catch {} if (link.me?.role === 'kitchen' && !lockS) navigator.wakeLock?.request('screen').then(l => { lockS = l; l.onrelease = () => lockS = null; }, () => {}); }
document.addEventListener('pointerdown', wake); document.addEventListener('keydown', () => { idle = Date.now(); });
function ring(notes) { if (!sound || sound.state !== 'running') return; notes.forEach((f, i) => { const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime + i * .16; o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + .9); o.connect(g).connect(sound.destination); o.start(t); o.stop(t + 1); }); }
function listen() { let cook = false, up = false, ask = false; for (const o of live()) { const k = o.id + o.status; if (!heard.has(k)) { heard.add(k); if (o.status === 'cooking') cook = true; else up = true; } } for (const d of forYou()) if (!heard.has(d.id)) { heard.add(d.id); ask = true; } if (begun) { if (cook && link.me.role === 'kitchen') ring([880, 1175]); else if (up && link.me.role !== 'kitchen') ring([1318, 1046]); else if (ask) ring([988]); } begun = true; }
setInterval(() => { if (gate) return; if (boss() && !link.practice && Date.now() - idle > 15 * 6e4) return acts.lock(), draw(); const f = document.activeElement; if (f?.nodeName === 'SELECT') return; draw(); }, 10000);
acts.lock = () => { if (link.practice) return acts.practice(); desk.lock(); reset(); gate = { v: 'pin', pin: '' }; };
const reset = () => { ui.side = null; ui.people = []; ui.file = null; forget(); heard = new Set(); begun = false; restart(); };

/* ---------- Practice ---------- */
const files = () => Promise.all(['menu', 'settings'].map(f => fetch(`${ROOT}/data/${f}.json`).then(r => r.json())));
acts.practice = async () => { if (link.practice) { link.practice = false; link.me = null; reset(); return begin(); } const [m, w] = await files(); if (!gate) desk.lock(); reset(); gate = null; desk.practice(evening(m, w), practiceMe); ui.page = 'tonight'; draw(); };

/* ---------- Getting in ---------- */
const wall = (t, body) => `<div class="gate"><div class="photo" style="background-image:url(${ROOT}/${document.documentElement.dataset.photo || 'img/exterior.jpg'})"></div><div class="door"><p class="name">The Indian Cottage</p><h1>${t}</h1>${gate.bad ? `<p class="warnt" role="alert">${esc(gate.bad)}</p>` : ''}${gate.good ? `<p>${esc(gate.good)}</p>` : ''}${body}</div></div>`;
const busy = () => gate.busy ? 'disabled' : '', email = () => field('Email', 'email', gate.email || '', 'type="email" required').replace('autocomplete="off"', 'autocomplete="username"'), pw = (l, n) => field(l, 'password', '', `type="password" required minlength="${n}"`).replace('autocomplete="off"', `autocomplete="${n > 1 ? 'new' : 'current'}-password"`), other = '<button type="button" class="quiet" data-a="practice">Open a practice evening</button>';
const gates = {
  wait: () => wall('One moment', '<p class="mu">Opening the restaurant.</p>'),
  in: () => wall('Good to see you', `<form data-f="in" class="form">${email()}${pw('Password', 1)}<button class="btn main" ${busy()}>Sign in</button></form><div class="act low"><button class="quiet" data-a="up">First time here</button><button class="quiet" data-a="forgot">Forgotten password</button>${other}</div>`),
  up: () => wall('Set up your account', `<p class="mu">One account for the restaurant. Each device signs in once, then everyone uses their own PIN.</p><form data-f="up" class="form">${email()}${pw('Choose a password, 10 letters or more', 10)}<button class="btn main" ${busy()}>Create the account</button></form><button class="quiet" data-a="in">I already have one</button>`),
  forgot: () => wall('Forgotten password', `<form data-f="forgot" class="form">${email()}<button class="btn main" ${busy()}>Send me a link</button></form><button class="quiet" data-a="in">Back</button>`),
  newpw: () => wall('Choose a new password', `<form data-f="newpw" class="form">${pw('New password, 10 letters or more', 10)}<button class="btn main" ${busy()}>Save it</button></form>`),
  setup: () => wall('Open the restaurant', `<p class="mu">Your menu, prices and hours are copied from your website. You can change all of it later.</p><form data-f="setup" class="form">${field('Setup code', 'code', '', 'required autocapitalize="characters"')}${field('Your first name', 'name', '', 'required maxlength="40"')}<label>Choose your PIN, 4 to 6 digits<input name="pin" type="password" inputmode="numeric" pattern="\\d{4,6}" maxlength="6" required autocomplete="new-password"></label><button class="btn main" ${busy()}>Open</button></form><button class="quiet" data-a="outall">Use a different account</button>`),
  stranger: () => wall('This account is not linked', '<p>The restaurant already has its own account. Sign in with that one.</p><button class="btn main" data-a="outall">Sign in again</button>'),
  offline: () => wall('No connection', `<p class="mu">This device needs the internet to open. Orders already taken here are safe.</p><button class="btn main" data-a="again">Try again</button>`),
  pin: () => wall('Your PIN', `<p class="dots4" aria-label="${gate.pin.length} digits typed">${Array.from({ length: Math.max(4, gate.pin.length) }, (_, i) => `<i class="${i < gate.pin.length ? 'on' : ''}"></i>`).join('')}</p><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-a="digit" data-v="${n}">${n}</button>`).join('')}<button data-a="digit" data-v="" aria-label="Delete">⌫</button><button data-a="digit" data-v="0">0</button><button data-a="pin" class="ok" ${gate.pin.length < 4 || gate.busy ? 'disabled' : ''}>Go</button></div><div class="act low">${other}<button class="quiet" data-a="outall">Sign this device out</button></div>`),
};
const gacts = {
  in: () => gate = { v: 'in' }, up: () => gate = { v: 'up' }, forgot: () => gate = { v: 'forgot' }, again: () => begin(), outall: () => { account.out(); gate = { v: 'in' }; },
  digit: b => { const v = b.dataset.v; gate.bad = ''; gate.pin = v ? (gate.pin + v).slice(0, 6) : gate.pin.slice(0, -1); },
  async pin() { if (gate.pin.length < 4 || gate.busy) return; gate.busy = true; draw(); try { await desk.unlock(gate.pin); enter(); } catch (e) { if (gate) gate = { v: 'pin', pin: '', bad: e.message || 'No connection. Try again.' }; } },
};
acts.signout = () => { if (link.waiting) return toast('Some changes have not been sent yet. Wait for the connection first.', null, true); desk.lock(); account.out(); reset(); gate = { v: 'in' }; };
async function gform(k, f, el) {
  if (gate.busy) return; const keep = gate.v; gate = { ...gate, busy: true, bad: '', good: '', email: f.email }; draw();
  try {
    if (k === 'in') { await account.in(f.email.trim(), f.password); return begin(); }
    if (k === 'up') { if (await account.up(f.email.trim(), f.password)) return begin(); gate = { v: 'in', email: f.email, good: 'Check your email and open the link in it. Then sign in here.' }; }
    if (k === 'forgot') { await account.forgot(f.email.trim()); gate = { v: 'in', email: f.email, good: 'If that address has an account, a link is on its way.' }; }
    if (k === 'newpw') { await account.password(f.password); return begin(); }
    if (k === 'setup') { const [m, w] = await files(); await rpc('setup', { code: f.code, name: f.name.trim(), pin: f.pin, start: beginning(m, w) }); await desk.unlock(f.pin); enter(); toast('The restaurant is open'); return draw(); }
  } catch (e) { gate = { v: keep, email: f.email, bad: e.message === 'Failed to fetch' ? 'No connection. Try again.' : e.message }; }
  draw();
}
function enter() { gate = null; const p = location.hash.slice(1); ui.page = mine().includes(p) ? p : mine()[0]; restoreDraft(); wake(); listen(); draw(); }
async function begin() {
  gate = { v: 'wait' }; draw(); const l = account.fromLink();
  if (l === 'recovery') { gate = { v: 'newpw' }; return draw(); } if (l === 'error') { gate = { v: 'in', bad: 'That link has run out. Ask for a new one.' }; return draw(); }
  if (!account.on) { gate = { v: document.documentElement.dataset.practice ? 'wait' : 'in' }; draw(); if (document.documentElement.dataset.practice) acts.practice(); return; }
  try { const h = await rpc('hello'); if (!h.member) gate = { v: h.fresh ? 'setup' : 'stranger' }; else if (desk.saved) { try { await desk.open(desk.saved); if (link.ready) return enter(); } catch { } gate = { v: 'pin', pin: '' }; } else gate = { v: 'pin', pin: '' }; }
  catch (e) { gate = e.signout ? { v: 'in' } : { v: 'offline' }; }
  draw();
}
link.on = () => { if (!gate) { listen(); draw(); } }; link.fail = m => toast(m, null, true);
link.lost = why => { reset(); gate = why === 'pin' ? { v: 'pin', pin: '', bad: 'Enter your PIN again.' } : why === 'member' ? { v: 'stranger' } : { v: 'in', bad: 'Sign in again.' }; draw(); };
chat.basic = !!LS.get('basic');
if ('serviceWorker' in navigator && location.protocol === 'https:' && !document.documentElement.dataset.practice) navigator.serviceWorker.register('sw.js').catch(() => {});
begin();
