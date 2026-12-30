// Keeps this device in step with the restaurant's database. Changes show at once, are kept on the device
// until the database has them, and survive a lost connection or a reload.
import { URL_, KEY } from './config.js';
import { TABLES, empty, apply } from './rules.js';
import { practiceReport, practiceCustomers, shift } from './practice.js';
import { digits } from './util.js';
const LS = { get(k) { try { return JSON.parse(localStorage.getItem('cottage-' + k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('cottage-' + k) : localStorage.setItem('cottage-' + k, JSON.stringify(v)); } catch {} } };
export { LS };
export const uid = () => crypto.randomUUID();
const base = new URLSearchParams(location.search).get('api') && location.hostname === 'localhost' ? location.origin : URL_;

/* Sign-in */
let ses = LS.get('session');
const auth = async (path, body, token, method = 'POST') => {
  const r = await fetch(`${base}/auth/v1/${path}`, { method, headers: { apikey: KEY, 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.msg || j.error_description || j.message || 'Sign-in did not work.'), { status: r.status, code: j.error_code });
  return j;
};
const keepSes = j => { ses = { a: j.access_token, r: j.refresh_token, x: Date.now() + (j.expires_in - 60) * 1000 }; LS.set('session', ses); };
const here = () => encodeURIComponent(location.origin + location.pathname);
export const account = {
  get on() { return !!ses; },
  async in(email, password) { keepSes(await auth('token?grant_type=password', { email, password })); },
  async up(email, password) { const j = await auth('signup?redirect_to=' + here(), { email, password }); if (j.access_token) { keepSes(j); return true; } return false; },
  forgot: email => auth('recover?redirect_to=' + here(), { email }),
  password: p => fresh().then(t => auth('user', { password: p }, t, 'PUT')),
  out() { auth('logout?scope=local', {}, ses?.a).catch(() => {}); ses = null; ['session', 'desk', 'data', 'queue'].forEach(k => LS.set(k, null)); },
  // Links in confirmation and reset emails come back with the sign-in in the address
  fromLink() { const h = new URLSearchParams(location.hash.slice(1)); if (!h.get('access_token')) return h.get('error_description') ? 'error' : null; keepSes({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_in: +h.get('expires_in') || 3600 }); history.replaceState(null, '', location.pathname + location.search); return h.get('type'); },
};
let refreshing;
function fresh() {
  if (!ses) return Promise.reject(Object.assign(new Error('Sign in again.'), { signout: true }));
  if (Date.now() < ses.x) return Promise.resolve(ses.a);
  return refreshing ||= (async () => {
    const other = LS.get('session'); if (other && other.x > Date.now()) { ses = other; return ses.a; }
    try { keepSes(await auth('token?grant_type=refresh_token', { refresh_token: ses.r })); return ses.a; }
    catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 429) { ses = null; LS.set('session', null); e.signout = true; } throw e; }
  })().finally(() => refreshing = null);
}
export async function rpc(fn, args = {}) {
  const t = await fresh(), c = new AbortController(), timer = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(`${base}/rest/v1/rpc/${fn}`, { method: 'POST', signal: c.signal, headers: { apikey: KEY, authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify(args) });
    const txt = await r.text(), j = txt ? JSON.parse(txt) : null;
    if (!r.ok) throw Object.assign(new Error(j?.message || 'The database did not answer.'), { code: j?.code, status: r.status, rule: r.status >= 400 && r.status < 500 && ![401, 403, 408, 429].includes(r.status), pin: j?.code === '28000' });
    return j;
  } finally { clearTimeout(timer); }
}

/* The shared state */
export const link = { D: empty(), me: null, practice: false, trouble: false, waiting: 0, ready: false, on: () => {}, fail: () => {}, lost: () => {} };
let core = empty(), rev = 0, queue = [], skew = 0, token = null, busy = false, timer;
export const now = () => Date.now() + (link.practice ? shift : skew);
const clone = d => ({ ...d, ...Object.fromEntries(TABLES.map(t => [t, new Map(d[t])])) });
function rebuild() { link.D = clone(core); for (const op of queue) try { apply(link.D, op, link.me, op.t); } catch {} link.waiting = queue.length; }
const store = () => { LS.set('queue', queue.length ? { me: link.me?.id, queue } : null); };
function merge(r) {
  skew = r.now - Date.now(); if (r.rev === rev && !r.me) return false;
  if (r.full) core = empty(); rev = r.rev; if (r.settings) core.settings = r.settings;
  for (const t of TABLES) for (const row of r[t] || []) core[t].set(row.id, row);
  return true;
}
async function pull() { const r = await rpc('sync', { k: token, since: rev }); const ch = merge(r); if (r.me) { link.me = r.me; } link.ready = true; return ch; }
async function turn() {
  if (busy || !token) return; busy = true; clearTimeout(timer); let changed = false, wait = 2500;
  try {
    const sent = [];
    while (queue.length > sent.length) {
      const op = queue[sent.length];
      try { await rpc('act', { k: token, uid: op.uid, kind: op.kind, a: op.via ? { ...op.a, _via: op.via } : op.a }); }
      catch (e) { if (!e.rule) throw e; op.no ? op.no(e) : link.fail(e.message); changed = true; }
      op.yes?.(); sent.push(op);
    }
    changed = await pull() || changed; if (sent.length) { queue = queue.filter(o => !sent.includes(o)); changed = true; store(); }
    if (link.trouble) { link.trouble = false; changed = true; }
  } catch (e) {
    if (e.signout) { busy = false; token = null; return link.lost('account'); }
    if (e.pin) { busy = false; token = null; LS.set('desk', null); return link.lost('pin'); }
    if (e.code === '42501') { busy = false; token = null; return link.lost('member'); }
    if (!link.trouble) { link.trouble = true; changed = true; } wait = 4000;
  }
  busy = false; if (changed) { rebuild(); link.on(); }
  timer = setTimeout(turn, queue.length && !link.trouble ? 0 : document.hidden ? 20000 : wait);
}
addEventListener('online', turn); document.addEventListener('visibilitychange', () => document.hidden || turn());

export function act(kind, a, via) {
  const op = { uid: uid(), kind, a, t: now(), via }, next = clone(link.D);
  try { apply(next, op, link.me, op.t); } catch (e) { if (!e.rule) throw e; link.fail(e.message); return false; }
  link.D = next; if (link.practice) core = next; else { queue.push(op); link.waiting = queue.length; store(); turn(); }
  return true;
}
// The same, but waits for the database and throws its refusal: used by the assistant, which must know what really happened
export function actNow(kind, a, via) {
  const op = { uid: uid(), kind, a, t: now(), via }, next = clone(link.D);
  try { apply(next, op, link.me, op.t); } catch (e) { return Promise.reject(e); }
  link.D = next; if (link.practice) { core = next; return Promise.resolve(); }
  return new Promise((yes, no) => { queue.push(Object.defineProperties(op, { yes: { value: yes }, no: { value: no } })); link.waiting = queue.length; store(); turn(); setTimeout(() => no(new Error('There is no connection just now. The change is saved on this device and will be sent when it returns.')), 20000); });
}
export const desk = {
  get saved() { return LS.get('desk'); },
  async unlock(pin) { const r = await rpc('unlock', { pin }); if (r.error) throw new Error(r.error); LS.set('desk', r); await desk.open(r); },
  async open(r) {
    token = r.token; link.me = { id: r.id, name: r.name, role: r.role }; link.practice = false; core = empty(); rev = 0; link.ready = false;
    // Changes made before a reload or lock are sent under the next PIN on this device
    queue = LS.get('queue')?.queue || []; await turn(); if (token && !link.ready) throw new Error('No connection to the database. Check the internet and try again.');
  },
  lock() { clearTimeout(timer); if (token) rpc('lock_desk', { k: token }).catch(() => {}); token = null; LS.set('desk', null); },
  practice(d, me) { clearTimeout(timer); token = null; queue = []; skew = 0; core = d; link.me = me; link.practice = true; link.ready = true; link.D = clone(core); },
};
// The assistant's server: it holds the paid key, checks the manager's PIN session and passes the conversation on
export async function ask(messages) {
  const t = await fresh(), r = await fetch(`${base}/functions/v1/assistant`, { method: 'POST', headers: { apikey: KEY, authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify({ k: token, messages }) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'The assistant did not answer. Try again.'), { status: r.status, code: j.code }); return j;
}
export const report = async (d1, d2) => link.practice ? practiceReport(link.D, d1, d2) : rpc('report', { k: token, d1, d2 });
export const customers = async () => link.practice ? practiceCustomers(link.D) : rpc('customers', { k: token });
export const customer = async tel => link.practice ? (await customers()).filter(c => c.phone === digits(tel)).map(c => ({ name: c.name, n: c.visits, addr: '', allergy: '' }))[0] || null : rpc('customer', { k: token, tel });
