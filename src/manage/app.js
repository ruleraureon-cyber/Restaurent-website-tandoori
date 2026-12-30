// Starts the system: sign-in, PIN, the frame around the pages, the assistant, and everything that happens on a tap.
import { ui, link, act, now, vals, D, S, boss, pages, panels, acts, forms, inputs, changes, open, go, toast, hush, head, field, app, LS, ROOT, ic, btn, quiet, can, photos } from './state.js';
import { account, desk, rpc, uid } from './link.js';
import { $, esc, morph, clock, plural, lon, workday, dayName } from './util.js';
import { live, restoreDraft, enterDish, draft, today } from './service.js';
import { forYou, forget, paperFile } from './office.js';
import { beginning } from './start.js';
import { evening, practiceMe, hurry, minutePasses, newOrder } from './practice.js';
import { chat, tell, restart, STARTERS } from './assistant.js';
// The setup code works however it is typed: small letters, spaces, any kind of dash or none
const tidyCode = c => (c.toUpperCase().replace(/[^A-Z0-9]/g, '').match(/.{1,4}/g) || []).join('-');

const NAV = [['dash', 'Dashboard'], ['orders', 'Orders and tables', 'Orders'], ['inbox', 'Inbox'], ['menu', 'Menu'], ['people', 'People', '', 1], ['reports', 'Reports', '', 1], ['settings', 'Settings', '', 1]];
const PRACTICE = !!document.documentElement.dataset.practice, home = () => can('dash') ? 'dash' : 'orders';
let gate = { v: 'wait' }, more = false, paused = false, news = '';

/* ---------- The frame ---------- */
function waitingAt(k) { return k === 'dash' ? forYou().length : k === 'inbox' && !boss() ? vals(D().messages).filter(m => m.state === 'new' || m.state === 'callback').length : 0; }
function side() {
  const at = ui.page.split('/')[0], list = NAV.map(([k, t, short, extra]) => [k === 'people' && !can('people') ? 'people/staff' : k, t, short, extra]).filter(([k]) => can(k)), few = list.length < 5;
  const link_ = ([k, t, short, extra]) => { const n = waitingAt(k), own = k.split('/')[0]; return `<a href="#${k}" data-a="go" data-v="${k}" data-key="nav${k}" class="${extra && !few ? 'extra' : ''}" ${own === at ? 'aria-current="page"' : ''}>${ic(own)}${short ? `<span class="long">${t}</span><span class="short">${short}</span>` : t}${n ? `<b>${n}<span class="sr"> waiting for you</span></b>` : ''}</a>`; };
  return `<header class="side"><a class="sign" href="#${home()}" data-a="go" data-v="${home()}">The Indian Cottage Tandoori</a><nav aria-label="Main" class="${more ? 'open' : ''}">${list.map(link_).join('')}${boss() ? `<button type="button" class="extra help" data-a="askopen" data-key="ask">${ic('ask')}Ask the AI</button>` : ''}<button type="button" class="extra help" data-a="help" data-key="help">${ic('help')}Help</button><button type="button" class="more" data-a="more" data-key="more" aria-expanded="${more}">${ic('more')}More</button></nav><button class="out" type="button" data-a="lock">${link.practice ? PRACTICE ? 'Sign out' : 'Leave the demo' : 'Lock screen'}</button></header>`;
}
const onShift = () => vals(D().shifts).some(s => s.staff_id === link.me.id && !s.stop);
function strip() {
  const time = `${dayName(today())} ${clock(now(), 1)}`;
  if (link.practice) return `<div class="demo"><p><strong>Demo, ${time}.</strong> Menu and prices are real. Sales, names and calls are made up. <span class="news">${esc(news)}</span></p><p>${ui.page === 'orders' ? '<button type="button" data-a="testorder">Send a test order</button>' : ''}<button type="button" data-a="pause">${paused ? 'Play the day' : 'Pause the day'}</button><button type="button" data-a="restart">Start over</button></p></div>`;
  if (link.trouble) return `<div class="demo bad" role="alert"><p><strong>No connection.</strong> ${link.waiting ? `${plural(link.waiting, 'change')} kept on this device and sent when it returns.` : 'You can keep working.'}</p></div>`;
  return `<div class="demo"><p><strong>${time}.</strong> Signed in as ${esc(link.me.name)}.</p><p><button type="button" data-a="clock">${onShift() ? 'Finish my shift' : 'Start my shift'}</button></p></div>`;
}
const frame = () => `<div class="app"><a class="skip" href="#main" data-a="skip">Skip to content</a>${side()}<div class="page">${strip()}<main id="main" tabindex="-1" data-page="${ui.page}">${pages[ui.page]()}</main></div></div>`;
acts.skip = () => $('#main').focus(); acts.more = () => { more = !more; };
const goo = acts.go; acts.go = b => { more = false; goo(b); };
acts.testorder = () => { const o = newOrder(D(), null, 'Just Eat'); if (act('order', o, 'assistant')) toast(`Test order ${D().orders.get(o.id).no} has arrived`); };
acts.pause = () => { paused = !paused; news = ''; }; acts.restart = () => { openDemo(); toast('The demo has started over'); };
acts.help = () => { more = false; open({ v: 'help' }); };
panels.help = () => `${head('How this works')}<ol class="steps">${(boss() ? [['Look at "Needs your OK"', 'It is on the Dashboard. Those are the only things waiting for you. Press one button for each.'], link.practice ? ['Leave the rest to the AI', 'It answers calls, sends orders to the kitchen and books tables. You can watch it in Orders and tables.'] : ['Ask the AI', 'Tell it what to change or approve, or ask for a PDF or spreadsheet of any part. It is in the menu.'], ['Pressed the wrong thing?', 'Press Undo in the message at the bottom of the screen.'], ['Want your staff to take over?', 'Turn off the Automation switch at the top of the Dashboard. Turn it on again at any time.']] : [['Watch the kitchen board', 'New orders arrive on the left of Orders and tables. Press the button on each order to move it along.'], ['Pressed the wrong thing?', 'Press Undo in the message at the bottom of the screen.'], ['Finished with this device?', 'Press Lock screen. The next person continues with their own PIN.']]).map(([h, p]) => `<li><strong>${h}</strong><p>${p}</p></li>`).join('')}</ol>${link.practice ? '<p class="soft">This is a demo. Nothing here calls, charges or messages anyone.</p>' : `<div class="act">${boss() ? btn('Open the demo day', 'practice') : ''}${btn('Sign this device out', 'signout')}</div>`}`;

/* ---------- The assistant ---------- */
panels.ask = () => `${head('Ask the AI')}<div class="chat"><div class="talk" id="talk" role="log" aria-live="polite" tabindex="0" aria-label="Conversation">${chat.log.length ? chat.log.map(bubble).join('') : `<p class="lead">Tell me what to change, who to approve, or what you need as a PDF or spreadsheet.</p><div class="chips">${STARTERS.map(chip).join('')}</div>`}${chat.busy && !chat.log.at(-1)?.confirm ? '<p class="think" data-key="think">Working on it</p>' : ''}</div><form data-f="tell"><label class="sr" for="tellbox">Ask the AI</label><textarea id="tellbox" name="q" rows="1" placeholder="Type what you need" maxlength="2000"></textarea><button class="btn main" ${chat.busy ? 'disabled' : ''}>Send</button></form>${chat.log.length ? quiet('Start a new conversation', 'fresh') : ''}</div>`;
const chip = s => btn(s, 'say', { v: s }), list = (l, n, cls = '') => l?.length ? `<ul class="${cls}">${l.slice(0, n).map(x => `<li>${esc(x)}</li>`).join('')}${l.length > n ? `<li>and ${l.length - n} more</li>` : ''}</ul>` : '';
const bubble = m => m.who === 'you' ? `<p class="you" data-key="${m.id}">${esc(m.text)}</p>` : `<div class="it" data-key="${m.id}">${m.text ? m.text.split(/\n+/).map(p => `<p class="ai">${esc(p)}</p>`).join('') : ''}${list(m.lines, 99)}${m.more > 0 ? `<p class="ai">and ${m.more} more</p>` : ''}${list(m.done, 8, 'did')}${m.file ? paperFile(m.file) : ''}${m.confirm ? `<div class="paper"><b>${esc(m.confirm.title)}</b>${list(m.confirm.list, 12)}${m.said == null ? `<div class="act">${btn('Yes, do it', 'confirm', { id: m.id, v: 1 }, 'main')}${btn('No', 'confirm', { id: m.id, v: '' })}</div>` : `<small>${m.said ? 'You said yes' : 'You said no'}</small>`}</div>` : ''}${m.chips?.length ? `<div class="chips">${m.chips.map(chip).join('')}</div>` : ''}</div>`;
const bottom = () => { const t = $('#talk'); if (t) t.scrollTo({ top: 1e6, behavior: 'smooth' }); };
acts.askopen = () => { more = false; open({ v: 'ask' }); setTimeout(() => { $('#tellbox')?.focus(); bottom(); }); }; acts.fresh = () => { for (const m of chat.log) if (m.reply && m.said == null) m.reply(false); restart(); };
acts.say = b => { tell(typeof b === 'string' ? b : b.dataset.v); }; acts.confirm = b => { const m = chat.log.find(m => m.id === b.dataset.id); if (m.said != null) return; m.said = !!b.dataset.v; m.reply(m.said); };
forms.tell = f => { const b = $('#tellbox'); if (chat.busy || !f.q.trim()) return; b.value = ''; b.style.height = ''; tell(f.q); };
chat.on = () => { draw(); bottom(); };

/* ---------- Drawing ---------- */
const WIDE = new Set(['order', 'item', 'ask', 'arrange', 'house']), box = $('#modal'); let shown = '';
function dialog() {
  const s = !gate && ui.side && panels[ui.side.v] ? ui.side : null, k = s ? [s.v, s.id, s.sitting].join() : '';
  if (!s) { shown = ''; if (box.open) box.close(); return; }
  if (k !== shown) box.replaceChildren(); morph(box, panels[s.v]()); box.className = `modal ${WIDE.has(s.v) ? '' : 'small'}`; if (!box.open) box.showModal();
  if (k !== shown) { shown = k; box.scrollTop = 0; $('#modal-title')?.focus({ preventScroll: true }); if ($('#toast').matches(':popover-open')) hush(); }
}
function draw() {
  if (gate) { dialog(); return morph($('#app'), gates[gate.v]()); }
  if (!pages[ui.page] || !can(ui.page)) ui.page = home();
  morph($('#app'), frame()); dialog(); document.title = `The Indian Cottage Tandoori, ${link.practice ? 'demo' : 'manager'}`;
  // Switches and lists always show what is saved
  document.querySelectorAll('.sw').forEach(i => { i.checked = i.hasAttribute('checked'); }); document.querySelectorAll('select[data-now]').forEach(s => { if (s !== document.activeElement) s.value = s.dataset.now; });
}
app.draw = draw;

/* ---------- Taps and typing ---------- */
const closable = () => ui.side?.v !== 'order' || !draft?.lines.length;
document.addEventListener('click', async e => {
  if (e.target === box) { const r = box.getBoundingClientRect(); if ((e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) && closable()) { open(null); draw(); } return; }
  const b = e.target.closest('[data-a]'); if (!b) { if (more && !e.target.closest('nav')) { more = false; draw(); } return; } if (b.nodeName === 'A') { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); }
  if (b.disabled || b.getAttribute('aria-disabled') === 'true') return; const f = gate ? gacts[b.dataset.a] || (b.dataset.a === 'practice' && acts.practice) : acts[b.dataset.a]; if (!f) return; wake();
  const r = f(b); draw(); if (r?.then) { await r; draw(); }
});
box.addEventListener('cancel', e => { e.preventDefault(); if (closable()) { open(null); draw(); } });
box.addEventListener('close', () => { if (ui.side && shown) { open(null); draw(); } });
document.addEventListener('input', e => { const i = e.target; if (i.id === 'tellbox') { i.style.height = ''; i.style.height = Math.min(140, i.scrollHeight) + 'px'; } inputs[i.dataset?.i]?.(i); });
document.addEventListener('change', async e => { const f = changes[e.target.dataset?.c]; if (gate || !f) return; const r = f(e.target); draw(); if (r?.then) { await r; draw(); } });
document.addEventListener('submit', async e => { e.preventDefault(); const k = e.target.dataset.f, f = Object.fromEntries(new FormData(e.target)); if (gate) return gform(k, f, e.target); const r = forms[k]?.(f, e.target); draw(); if (r?.then) { await r; draw(); } });
document.addEventListener('keydown', e => {
  if (gate) { if (gate.v === 'pin' && /^\d$/.test(e.key) && e.target.nodeName !== 'INPUT') { gacts.digit({ dataset: { v: e.key } }); draw(); } else if (gate.v === 'pin' && e.key === 'Backspace') { gacts.digit({ dataset: { v: '' } }); draw(); } else if (gate.v === 'pin' && e.key === 'Enter' && e.target.nodeName !== 'BUTTON') { gacts.pin().then(draw); } return; }
  if (e.key === 'Enter' && e.target.id === 'd-q') { e.preventDefault(); if (enterDish()) draw(); }
  if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'tellbox') { e.preventDefault(); e.target.form.requestSubmit(); }
  if (e.key === 'Escape' && more) { more = false; draw(); }
});
addEventListener('popstate', () => { const p = location.hash.slice(1); if (!gate && pages[p]) { ui.page = p; open(null); draw(); scrollTo(0, 0); } });

/* ---------- Sounds, screen and lock ---------- */
let sound, idle = Date.now(), lockS, heard = new Set(), begun = false;
function wake() { idle = Date.now(); try { sound ||= new AudioContext(); if (sound.state === 'suspended') sound.resume(); } catch {} if (link.me?.role === 'kitchen' && !lockS) navigator.wakeLock?.request('screen').then(l => { lockS = l; l.onrelease = () => lockS = null; }, () => {}); }
document.addEventListener('pointerdown', wake); document.addEventListener('keydown', () => { idle = Date.now(); });
function ring(notes) { if (!sound || sound.state !== 'running') return; notes.forEach((f, i) => { const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime + i * .16; o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + .9); o.connect(g).connect(sound.destination); o.start(t); o.stop(t + 1); }); }
function listen() { let cook = false, up = false, ask = false; for (const o of live()) { const k = o.id + o.status; if (!heard.has(k)) { heard.add(k); if (o.status === 'new' || o.status === 'cooking' && !heard.has(o.id + 'new')) cook = true; else if (o.status === 'ready') up = true; } } for (const d of forYou()) if (!heard.has(d.id)) { heard.add(d.id); ask = true; } if (begun) { if (cook && link.me.role === 'kitchen') ring([880, 1175]); else if (up && link.me.role !== 'kitchen') ring([1318, 1046]); else if (ask) ring([988]); } begun = true; }
setInterval(() => { if (gate || link.practice) return; if (boss() && Date.now() - idle > 15 * 6e4) return acts.lock(), draw(); if (document.activeElement?.nodeName !== 'SELECT') draw(); }, 10000);
acts.lock = () => { if (link.practice) return PRACTICE ? leave() : acts.practice(); desk.lock(); reset(); gate = { v: 'pin', pin: '' }; };
acts.clock = (old => b => b.dataset.id ? old(b) : old({ dataset: { id: link.me.id, v: onShift() ? '' : '1' } }))(acts.clock);
const reset = () => { hush(); ui.side = null; ui.people = []; ui.file = null; more = false; forget(); heard = new Set(); begun = false; restart(); };

/* ---------- The demo day: one minute passes every two seconds ---------- */
const files = () => Promise.all(['menu', 'settings'].map(f => fetch(`${ROOT}/data/${f}.json`).then(r => r.json())));
let web = null; const load = async () => { web ||= await files(); for (const i of web[0].items) if (i.img) photos.set(i.id, i.img); return web; };
const openDemo = () => { reset(); gate = null; paused = false; news = ''; desk.practice(evening(...web), practiceMe); };
setInterval(() => {
  if (gate || !link.practice || paused || document.hidden || chat.busy) return; hurry(60000);
  const fail = link.fail; link.fail = () => {}; let l = []; try { l = minutePasses(D(), (k, a) => act(k, a, 'assistant')); } finally { link.fail = fail; } if (l.length) news = l.at(-1) + '.';
  if (document.activeElement?.nodeName !== 'SELECT') draw();
}, 2000);
acts.practice = async () => { if (link.practice) { link.practice = false; link.me = null; reset(); return begin(); } await load(); if (!gate) desk.lock(); openDemo(); ui.page = 'dash'; };
const leave = () => { link.practice = false; reset(); gate = { v: 'left' }; };

/* ---------- Getting in ---------- */
const wall = (t, body, form = '', after = '') => `<main class="login"><${form ? `form data-f="${form}"` : 'form'}><p class="name">The Indian Cottage Tandoori</p><h1>${t}</h1>${gate.bad ? `<p class="err" role="alert">${esc(gate.bad)}</p>` : ''}${gate.good ? `<p>${esc(gate.good)}</p>` : ''}${body}${after ? `<div class="act">${after}</div>` : ''}</form></main>`;
const busy = () => gate.busy ? 'disabled' : '', go_ = t => `<button class="btn main" ${busy()}>${t}</button>`, email = () => field('Email', 'email', gate.email || '', 'type="email" required').replace('autocomplete="off"', 'autocomplete="username"'), pw = (l, n) => field(l, 'password', '', `type="password" required minlength="${n}"`).replace('autocomplete="off"', `autocomplete="${n > 1 ? 'new' : 'current'}-password"`), other = quiet('Open the demo day', 'practice');
const gates = {
  wait: () => wall('One moment', '<p class="soft">Opening the restaurant.</p>'),
  left: () => wall('Signed out', `<p>This is the demo, so there is no password.</p>${btn('Open the demo day', 'practice', {}, 'main')}`),
  in: () => wall('Sign in', `${email()}${pw('Password', 1)}${go_('Sign in')}`, 'in', quiet('First time here', 'up') + quiet('Forgotten password', 'forgot') + other),
  up: () => wall('Set up your account', `<p>One account for the restaurant. Each device signs in once, then everyone uses their own PIN.</p>${email()}${pw('Choose a password, 10 letters or more', 10)}${go_('Create the account')}`, 'up', quiet('I already have one', 'in')),
  forgot: () => wall('Forgotten password', `${email()}${go_('Send me a link')}`, 'forgot', quiet('Back', 'in')),
  newpw: () => wall('Choose a new password', `${pw('New password, 10 letters or more', 10)}${go_('Save it')}`, 'newpw'),
  setup: () => wall('Open the restaurant', `<p>Your menu, prices and hours are copied from your website. You can change all of it later.</p>${field('Setup code', 'code', '', 'required autocapitalize="characters"')}${field('Your first name', 'name', '', 'required maxlength="40"')}<label>Choose your PIN, 4 to 6 digits<input name="pin" type="password" inputmode="numeric" pattern="\\d{4,6}" maxlength="6" required autocomplete="new-password"></label>${go_('Open')}`, 'setup', quiet('Use a different account', 'outall')),
  stranger: () => wall('This account is not linked', `<p>The restaurant already has its own account. Sign in with that one.</p>${btn('Sign in again', 'outall', {}, 'main')}`),
  offline: () => wall('No connection', `<p>This device needs the internet to open. Orders already taken here are safe.</p>${btn('Try again', 'again', {}, 'main')}`),
  pin: () => wall('Your PIN', `<p class="dots4" aria-label="${gate.pin.length} digits typed">${Array.from({ length: Math.max(4, gate.pin.length) }, (_, i) => `<i class="${i < gate.pin.length ? 'on' : ''}"></i>`).join('')}</p><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-a="digit" data-v="${n}">${n}</button>`).join('')}<button type="button" data-a="digit" data-v="" aria-label="Delete">⌫</button><button type="button" data-a="digit" data-v="0">0</button><button type="button" data-a="pin" class="ok" ${gate.pin.length < 4 || gate.busy ? 'disabled' : ''}>Go</button></div>`, '', other + quiet('Sign this device out', 'outall')),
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
    if (k === 'setup') { const [m, w] = await load(); await rpc('setup', { code: tidyCode(f.code), name: f.name.trim(), pin: f.pin, start: beginning(m, w) }); await desk.unlock(f.pin); enter(); toast('The restaurant is open'); return draw(); }
  } catch (e) { gate = { v: keep, email: f.email, bad: e.message === 'Failed to fetch' ? 'No connection. Try again.' : e.message }; }
  draw();
}
function enter() { gate = null; load().then(draw, () => {}); const p = location.hash.slice(1); ui.page = pages[p] && can(p) ? p : home(); restoreDraft(); wake(); listen(); draw(); }
async function begin() {
  gate = { v: 'wait' }; draw(); const l = account.fromLink();
  if (l === 'recovery') { gate = { v: 'newpw' }; return draw(); } if (l === 'error') { gate = { v: 'in', bad: 'That link has run out. Ask for a new one.' }; return draw(); }
  if (!account.on) { gate = { v: PRACTICE ? 'wait' : 'in' }; draw(); if (PRACTICE) { await acts.practice(); const p = location.hash.slice(1); if (pages[p]) ui.page = p; draw(); } return; }
  try { const h = await rpc('hello'); if (!h.member) gate = { v: h.fresh ? 'setup' : 'stranger' }; else if (desk.saved) { try { await desk.open(desk.saved); if (link.ready) return enter(); } catch { } gate = { v: 'pin', pin: '' }; } else gate = { v: 'pin', pin: '' }; }
  catch (e) { gate = e.signout ? { v: 'in' } : { v: 'offline' }; }
  draw();
}
link.on = () => { if (!gate) { listen(); draw(); } }; link.fail = m => toast(m, null, true);
link.lost = why => { reset(); gate = why === 'pin' ? { v: 'pin', pin: '', bad: 'Enter your PIN again.' } : why === 'member' ? { v: 'stranger' } : { v: 'in', bad: 'Sign in again.' }; draw(); };
chat.basic = !!LS.get('basic');
if ('serviceWorker' in navigator && location.protocol === 'https:' && !PRACTICE) navigator.serviceWorker.register('sw.js').catch(() => {});
begin();
