// What is on screen, shared by all pages
import { link, act, now, LS } from './link.js';
import { vals } from './rules.js';
import { esc, morph, $ } from './util.js';
export const ROOT = document.documentElement.dataset.root || '..';
export const ui = { page: 'tonight', side: null, people: [], undo: null };
export const boss = () => link.me?.role === 'manager';
export const D = () => link.D;
export const S = () => link.D.settings;
export const pages = {}, panels = {}, acts = {}, forms = {}, inputs = {}, titles = {};
export const app = { draw: () => {} };
export const open = side => { ui.side = side; const p = $('#panel'); if (p) p.scrollTop = 0; };
export const go = (page, side = null) => { ui.page = page; open(side); if (location.hash !== '#' + page) history.pushState(null, '', '#' + page); $('#stage')?.scrollTo(0, 0); };
export const ago = t => (now() - Date.parse(t)) / 6e4;
let timer;
export function toast(text, undo, bad) {
  clearTimeout(timer); ui.undo = undo || null;
  morph($('#toast'), `<div class="${bad ? 'bad' : ''}"><span>${esc(text)}</span>${undo ? '<button data-a="undo">Undo</button>' : ''}</div>`); timer = setTimeout(() => { morph($('#toast'), ''); ui.undo = null; }, bad ? 8000 : 6000);
}
export const hush = () => { clearTimeout(timer); ui.undo = null; morph($('#toast'), ''); };
// Runs a change and says so; undo is a list of changes that puts it back
export function done(kind, a, text, undo) { const ok = act(kind, a); if (ok && text) toast(text, undo); return ok; }
acts.undo = () => { const u = ui.undo; ui.undo = null; morph($('#toast'), ''); typeof u === 'function' ? u() : u?.forEach(([k, a]) => act(k, a)); };
export const seg = (a, now_, list, more = '') => `<div class="seg" role="group">${list.map(([v, t]) => `<button type="button" data-a="${a}" data-v="${v}" ${more} data-k="${a}${v}" aria-pressed="${String(now_) === String(v)}">${esc(t)}</button>`).join('')}</div>`;
export const head = (t, close = 'Close') => `<div class="ph"><h2 tabindex="-1">${esc(t)}</h2>${close ? `<button class="quiet" data-a="shut" data-k="shut">${close}</button>` : ''}</div>`;
export const field = (label, name, value = '', more = '') => `<label>${esc(label)}<input name="${name}" id="f-${name}" value="${esc(value)}" autocomplete="off" ${more}></label>`;
export const area = (label, name, value = '', more = '') => `<label>${esc(label)}<textarea name="${name}" id="f-${name}" ${more}>${esc(value)}</textarea></label>`;
export const pick = (label, name, value, list) => `<label>${esc(label)}<select name="${name}" id="f-${name}">${list.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
export const tick = (a, on, label, more = '') => `<button type="button" class="switch" role="switch" aria-checked="${!!on}" data-a="${a}" data-k="${a}${more.replace(/\W/g, '')}" ${more} aria-label="${esc(label)}"><i></i></button>`;
export const pence = v => Math.round(parseFloat(String(v).replace(/[£,\s]/g, '')) * 100);
export const pounds = p => (p / 100).toFixed(2);
acts.shut = () => { open(null); };
acts.go = b => go(b.dataset.v);
export { link, act, now, LS, vals };
