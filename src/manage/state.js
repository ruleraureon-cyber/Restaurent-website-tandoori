// What is on screen, shared by all pages
import { link, act, now, LS } from './link.js';
import { vals } from './rules.js';
import { esc, morph, $ } from './util.js';
export const ROOT = document.documentElement.dataset.root || '..';
export const ui = { page: 'dash', side: null, people: [], undo: null };
export const boss = () => link.me?.role === 'manager';
export const D = () => link.D;
export const S = () => link.D.settings;
// pages draw into the page, panels into the dialog; acts answer taps, forms and inputs typing, changes switches and lists
export const pages = {}, panels = {}, acts = {}, forms = {}, inputs = {}, changes = {};
export const app = { draw: () => {} };
export const open = side => { ui.side = side; };
export const go = (page, side = null) => { const moved = ui.page !== page; ui.page = page; open(side); if (location.hash !== '#' + page) history.pushState(null, '', '#' + page); if (moved) scrollTo(0, 0); };
export const ago = t => (now() - Date.parse(t)) / 6e4;

let timer; const box = () => $('#toast');
const hide = () => { ui.undo = null; box().classList.remove('on'); };
export function toast(text, undo, bad) {
  clearTimeout(timer); ui.undo = undo || null; const b = box();
  morph(b, `<span>${esc(text)}</span>${undo ? '<button data-a="undo">Undo</button>' : ''}`); b.classList.toggle('bad', !!bad); b.classList.add('on');
  try { b.hidePopover(); } catch {} try { b.showPopover(); } catch {}
  timer = setTimeout(hide, bad ? 9000 : 7000);
}
export const hush = () => { clearTimeout(timer); hide(); };
// Runs a change and says so; undo is a list of changes that puts it back
export function done(kind, a, text, undo) { const ok = act(kind, a); if (ok && text) toast(text, undo); return ok; }
acts.undo = () => { const u = ui.undo; hush(); typeof u === 'function' ? u() : u?.forEach(([k, a]) => act(k, a)); };

/* Pieces every page uses */
const IC = { dash: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z', orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', inbox: 'M4 5h16v11H10l-5 4v-4H4z', menu: 'M5 4h6a1 1 0 0 1 1 1v15a2 2 0 0 0-2-2H5zM19 4h-6a1 1 0 0 0-1 1v15a2 2 0 0 1 2-2h5z', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.2.8 3.5 2.6 3.5 5.5', reports: 'M4 18l6-6 4 4 7-9M15 7h6v6', settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 16.5h.01', more: 'M5 12h.01M12 12h.01M19 12h.01', dish: 'M3 16h18M5 16a7 7 0 0 1 14 0M12 9V7M2 19h20', ask: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16v4M17 18h4' };
export const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
export const to = (page, text, more = '') => `<a href="#${page}" data-a="go" data-v="${page}" ${more}>${text}</a>`;
export const top = (h, p = '', right = '') => `<div class="top"><div><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div>${right}</div>`;
// Which jobs can open which pages
const WHO = { dash: 'manager', orders: 'manager floor kitchen driver', inbox: 'manager floor', menu: 'manager floor kitchen', people: 'manager floor', 'people/staff': 'manager floor kitchen driver', reports: 'manager', settings: 'manager' };
export const can = p => (WHO[p] || WHO[p.split('/')[0]] || '').includes(link.me?.role || '?');
const TABS = { inbox: ['Inbox', [['inbox', 'Calls'], ['inbox/messages', 'Messages'], ['inbox/reviews', 'Reviews']]], menu: ['Menu', [['menu', 'Dishes'], ['menu/stock', 'Stock and suppliers']]], people: ['People', [['people', 'Customers'], ['people/staff', 'Staff']]], reports: ['Reports', [['reports', 'Money'], ['reports/ideas', 'How to improve']]], settings: ['Settings', [['settings', 'AI team'], ['settings/limits', 'Limits'], ['settings/details', 'Restaurant']]] };
export const tabs = k => `<nav class="tabs" aria-label="${TABS[k][0]}">${TABS[k][1].filter(([v]) => can(v)).map(([v, t]) => to(v, t, ui.page === v ? 'aria-current="page"' : '')).join('')}</nav>`;
export const seg = (a, now_, list, label = '') => `<div class="days" role="group" aria-label="${label}">${list.map(([v, t]) => `<button type="button" class="btn" data-a="${a}" data-v="${esc(v)}" data-key="${a}${esc(v)}" aria-pressed="${String(now_) === String(v)}">${t}</button>`).join('')}</div>`;
export const head = t => `<div class="hd"><h2 id="modal-title" tabindex="-1">${esc(t)}</h2><button class="btn" data-a="shut">Close</button></div>`;
export const field = (label, name, value = '', more = '') => `<label>${esc(label)}<input name="${name}" id="f-${name}" value="${esc(value)}" autocomplete="off" ${more}></label>`;
export const area = (label, name, value = '', more = '') => `<label class="full">${esc(label)}<textarea name="${name}" id="f-${name}" ${more}>${esc(value)}</textarea></label>`;
const opts = (value, list) => list.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`; }).join('');
export const pick = (label, name, value, list) => `<label>${esc(label)}<select name="${name}" id="f-${name}">${opts(value, list)}</select></label>`;
// A list or switch that acts as soon as it changes
export const choose = (c, value, list, more = '') => `<select data-c="${c}" data-now="${esc(value)}" ${more}>${opts(value, list)}</select>`;
export const sw = (c, on, more = '') => `<input class="sw" type="checkbox" role="switch" data-c="${c}" ${on ? 'checked' : ''} ${more}>`;
// A button that runs an action; anything in data is passed to it
export const btn = (text, a, data = {}, cls = '', sr = '') => `<button type="button" class="btn ${cls}" data-a="${a}" ${Object.entries(data).map(([k, v]) => v === true ? k : v === false || v == null ? '' : `data-${k}="${esc(v)}"`).join(' ')}>${esc(text)}${sr ? `<span class="sr"> ${esc(sr)}</span>` : ''}</button>`;
export const quiet = (text, a, data = {}, sr = '') => btn(text, a, data, '', sr).replace('class="btn "', 'class="quiet"');
// Dish photos: the owner's own if there is one, otherwise the website's example
export const photos = new Map();
export const shot = (i, big) => { const src = i?.photo || photos.has(i?.id) && `${ROOT}/img/dish/${photos.get(i.id)}-480.jpg`; return `<span class="dish ${big ? 'big' : ''}">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : ic('dish')}</span>`; };
const OWN = /^(Jalfrazi|Mossala|Balti|Rice, Nan)/, NAMED = { 'Special Side': 'Side Dishes', Sundry: 'Sundries', English: 'English Dishes', 'Chicken Tikka': 'Chicken Tikka Dishes' };
export const sect = i => { const n = OWN.test(i.cat) && i.grp || i.cat; return NAMED[n] || n; };
export const pence = v => Math.round(parseFloat(String(v).replace(/[£,\s]/g, '')) * 100);
export const pounds = p => (p / 100).toFixed(2);
acts.shut = () => { open(null); };
acts.go = b => { const { v, to } = b.dataset; go(v); if (to) setTimeout(() => document.getElementById(to)?.scrollIntoView({ behavior: 'smooth' })); };
export { link, act, now, LS, vals };
