/* Indian Cottage Tandoori \u2014 page systems.
   Data (menu.json, credits.json, settings) is kept apart from presentation.
   Sections: SettingsManager \u00b7 MenuManager \u00b7 CartManager \u00b7 SetMeal \u00b7 Checkout \u00b7 Reservations \u00b7 ExperienceManager */
(function () {
  'use strict';
  const ICT = window.ICT = window.ICT || {};
  // phones, tablets and low-power devices get a lighter page: same look, far less work per frame
  ICT.lite = matchMedia('(hover: none)').matches || innerWidth < 900 || (navigator.deviceMemory && navigator.deviceMemory <= 4);
  if (ICT.lite) document.documentElement.classList.add('lite');
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '\u00a3' + (Math.round(n * 100) / 100).toFixed(2);
  const safeUrl = u => /^https:\/\/[^\s"'<>]+$/.test(String(u || '')) ? String(u) : '';
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let toastT; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2000); };

  /* ---------------- SettingsManager: everything the owner may change ---------------- */
  const DEFAULTS = {
    hours: { eatIn: [['12:00', '14:30'], ['17:00', '23:30']], takeaway: [['12:00', '14:00'], ['17:00', '23:00']] },
    collection: { on: true, discountPct: 10, min: 10 },
    delivery: { on: true, min: 15, radius: 3, fee: 0 },
    payments: [
      { id: 'pay-collect', label: 'Pay when you collect', note: 'At the counter when you pick up', on: true, collect: true, delivery: false, link: '' },
      { id: 'pay-door', label: 'Pay on delivery', note: 'Pay the driver at the door', on: true, collect: false, delivery: true, link: '' },
      { id: 'card-phone', label: 'Card payment by phone', note: 'We call you to take payment', on: false, collect: true, delivery: true, link: '' },
      { id: 'online', label: 'Pay online now', note: 'Secure card payment through Stripe', on: false, collect: true, delivery: true, link: '' }
    ],
    orderEmail: 'info@indiancottagetandoori.com', phone1: '01273 453379', phone2: '01273 455288',
    setMeal: { price: 18.95, surcharge: 2 }
  };
  let S = structuredClone(DEFAULTS);
  const merge = (d, s) => { const o = structuredClone(d); if (!s || typeof s !== 'object') return o; for (const k in d) { if (s[k] === undefined) continue; if (Array.isArray(d[k])) o[k] = Array.isArray(s[k]) ? s[k] : d[k]; else if (d[k] && typeof d[k] === 'object') o[k] = merge(d[k], s[k]); else if (typeof s[k] === typeof d[k]) o[k] = s[k]; } return o; };
  const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
  const fmtT = m => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = m % 60; return ((h + 11) % 12 + 1) + (mm ? ':' + String(mm).padStart(2, '0') : '') + (h >= 12 ? 'pm' : 'am'); };
  const nowLondon = () => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).split(':'); return +p[0] * 60 + +p[1]; };

  /* ---------------- live kitchen status (ExperienceManager) ---------------- */
  ICT.mood = ICT.mood || { glow: 1, night: 1 };
  function live() {
    const m = nowLondon(), el = $('#live'), sp = el.querySelector('span');
    const H = S.hours.eatIn.map(r => r.map(toMin)), T = S.hours.takeaway.map(r => r.map(toMin));
    const cur = H.find(r => m >= r[0] && m < r[1]), tk = T.find(r => m >= r[0] && m < r[1]);
    if (cur) {
      el.classList.add('on');
      const left = (tk ? tk[1] : cur[1]) - m;
      sp.textContent = tk && left <= 45 ? `Open now \u00b7 last takeaway orders in ${left} min` : `Open now \u00b7 until ${fmtT(cur[1])}`;
    } else {
      el.classList.remove('on');
      const nx = H.find(r => m < r[0]);
      sp.textContent = nx ? `Closed now \u00b7 opens at ${fmtT(nx[0])}` : `Closed now \u00b7 opens tomorrow at ${fmtT(H[0][0])}`;
    }
    ICT.mood.glow = cur ? 1 : .55; ICT.mood.night = (m >= 1020 || m < 420) ? 1 : 0;
    ICT.open = !!cur; ICT.takeawayOpen = !!tk;
  }

  /* ---------------- data ---------------- */
  let MENU = { categories: [], items: [], groupNotes: {} }, CREDITS = [];
  const BY = {};
  const CAT_IMG = { 'Starters': 'onion-bhaji', 'Tandoori': 'tandoori-chicken', 'Chicken Tikka': 'chicken-tikka', 'Jalfrazi, Khorai & Chatoki': 'jalfrezi', 'Vegetarian': 'dal', 'Mossala & Passanda': 'tikka-masala', "Balti & Chef's Selection": 'lamb-curry', 'Curries': 'prawn-curry', 'Dansak & Patia': 'saag', 'Biriany': 'biryani', 'Cottage Specials & Thali': 'tandoor', 'Rice, Nan & Sides': 'naan' };
  const COLD = new Set(['chips', 'nuggets', 'raita', 'papadum', 'chutneys', 'prawn-cocktail', 'chaat', 'samosa', 'pakora', 'onion-bhaji', 'butterfly-prawn']);
  const dimg = (i, big) => { const id = i.img; if (!id) return `<span class="noimg">${esc(i.name)}</span>`; return `<img src="img/dish/${id}-${big ? 1200 : 480}.jpg" srcset="img/dish/${id}-480.jpg 480w, img/dish/${id}-1200.jpg 1200w" sizes="${big ? '(max-width:560px) 100vw, 520px' : '(max-width:560px) 120px, (max-width:900px) 45vw, 290px'}" alt="${i.own ? '' : 'Example: '}${esc(i.name)}" loading="${big ? 'eager' : 'lazy'}" decoding="async">`; };
  // a dish shot like a food photographer would: warm key light, shallow depth of field, bokeh, steam
  const cine = (i, big) => `<span class="cine${big ? ' big' : ''}">${dimg(i, big)}${i.img ? `<i class="dof" aria-hidden="true" style="background-image:url(img/dish/${i.img}-480.jpg)"></i><i class="bokeh" aria-hidden="true"></i>` : ''}${COLD.has(i.kind) || !i.img ? '' : '<i class="steam" aria-hidden="true"><b></b><b></b><b></b></i>'}<i class="glint" aria-hidden="true"></i></span>`;
  const img = (id, sizes = '(max-width:900px) 100vw, 50vw', alt = '') => `<img src="img/food/${id}-800.jpg" srcset="img/food/${id}-800.jpg 800w, img/food/${id}-1600.jpg 1600w" sizes="${sizes}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
  const HEAT = ['Very mild', 'Mild', 'Medium', 'Fairly hot', 'Hot', 'Very hot', 'Extra hot'];
  const heatBadge = h => h ? `<span class="hb h${Math.max(0, HEAT.indexOf(h) - 1)}">${esc(h)}</span>` : '';
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  /* ---------------- CartManager ---------------- */
  let cart = store.get('ict-cart', []); // [{key,name,price,qty,detail}]
  let mode = store.get('ict-mode', 'collection');
  const saveCart = () => { store.set('ict-cart', cart); store.set('ict-mode', mode); drawCart(); };
  function addLine(line) {
    const ex = cart.find(l => l.key === line.key);
    if (ex) ex.qty += line.qty || 1; else cart.push({ qty: 1, ...line });
    saveCart(); ['#basketBtn', '#mbBasket'].forEach(q => { const b = $(q); b.classList.remove('bump', 'flash'); void b.offsetWidth; b.classList.add('bump', 'flash'); });
    if (!line.silent) toast('Added ' + line.name);
  }
  const qtyOf = id => (cart.find(l => l.key === id) || {}).qty || 0;
  const qc = (i) => { const n = qtyOf(i.id); return `<div class="qc${n ? ' on' : ''}" data-qc="${i.id}">${n
    ? `<button class="qb" data-dec="${i.id}" aria-label="One fewer ${esc(i.name)}">\u2212</button><b aria-live="polite">${n}</b><button class="qb" data-add="${i.id}" aria-label="One more ${esc(i.name)}">+</button>`
    : `<button class="addbtn" data-add="${i.id}" aria-label="Add ${esc(i.name)} to your order"><span>Add</span><i aria-hidden="true">+</i></button>`}</div>`; };
  function syncQty() { $$('[data-qc]').forEach(el => { const i = BY[el.dataset.qc]; if (!i) return; const n = qtyOf(i.id), had = el.classList.contains('on'); if (!!n === had && n && el.querySelector('b')) { const b = el.querySelector('b'); if (b.textContent !== String(n)) { b.textContent = n; b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); } return; } if (!!n === had && !n) return; const foc = el.contains(document.activeElement); el.outerHTML = qc(i); if (foc) { const n2 = document.querySelector(`[data-qc="${i.id}"] button:last-child`); n2 && n2.focus({ preventScroll: true }); } }); }
  function decItem(id) { const l = cart.find(x => x.key === id); if (!l) return; l.qty -= 1; if (l.qty < 1) cart = cart.filter(x => x !== l); saveCart(); }
  function fly(from) {
    if (rm || !from) return; const card = from.closest('.dish, .fcard, .showcase'); const src = card && card.querySelector('img'); const dst = document.querySelector(innerWidth <= 760 ? '#mbBasket' : '#basketBtn');
    if (!src || !dst) return; const a = src.getBoundingClientRect(), b = dst.getBoundingClientRect(); if (!a.width) return;
    const g = src.cloneNode(); g.removeAttribute('srcset'); g.className = 'flyer'; Object.assign(g.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    document.body.appendChild(g);
    g.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1, borderRadius: '2px' }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(.08)`, opacity: .4, borderRadius: '50%' }], { duration: 700, easing: 'cubic-bezier(.5,-.2,.6,1)' }).onfinish = () => g.remove();
  }
  const addItem = id => { const it = BY[id]; if (it) addLine({ key: id, name: it.name, price: it.price }); };
  function totals() {
    const sub = cart.reduce((s, l) => s + l.price * l.qty, 0), n = cart.reduce((s, l) => s + l.qty, 0);
    const c = S.collection, d = S.delivery;
    const disc = mode === 'collection' && c.on && sub >= c.min ? Math.round(Math.round(sub * 100) * c.discountPct / 100) / 100 : 0;
    const fee = mode === 'delivery' && d.on ? +d.fee || 0 : 0;
    let warn = '';
    if (n && mode === 'collection' && sub < c.min) warn = `Collection orders need a minimum of ${money(c.min)}. Add ${money(c.min - sub)} more.`;
    if (n && mode === 'delivery' && sub < d.min) warn = `Delivery needs a minimum order of ${money(d.min)}. Add ${money(d.min - sub)} more.`;
    if ((mode === 'collection' && !c.on) || (mode === 'delivery' && !d.on)) warn = `${mode === 'collection' ? 'Collection' : 'Delivery'} isn't available right now.`;
    return { sub, n, disc, fee, total: sub - disc + fee, warn };
  }
  function drawCart() {
    const t = totals();
    ['#basketBtn', '#mbBasket'].forEach(q => $(q).classList.toggle('has', t.n > 0));
    $('#bCount').textContent = t.n; $('#bTotal').textContent = money(t.total); $('#mbTotal').textContent = money(t.total);
    $('#obTotal').textContent = money(t.total);
    $('#obMsg').textContent = t.n ? `${t.n} item${t.n > 1 ? 's' : ''} \u00b7 ${mode === 'collection' ? 'collection' : 'delivery'}${t.disc ? ' \u00b7 ' + S.collection.discountPct + '% off applied' : ''}` : 'Your basket is empty';
    if ($('#sheet').dataset.view === 'basket') openBasket(true);
    syncQty();
  }

  /* ---------------- sheet (one dialog layer) ---------------- */
  let lastFocus = null;
  function openSheet(view, html) {
    lastFocus = lastFocus || document.activeElement;
    const sh = $('#sheet'); sh.dataset.view = view; $('#sheetBody').innerHTML = html; sh.hidden = false; $('#veil').hidden = false;
    if (!rm) $$('.cine', sh).forEach(c => c.classList.add('inview'));
    document.body.style.overflow = 'hidden';
    const f = sh.querySelector('h2'); if (f) { f.tabIndex = -1; f.focus({ preventScroll: true }); }
  }
  function closeSheet() {
    const sh = $('#sheet'); sh.hidden = true; $('#veil').hidden = true; sh.dataset.view = ''; document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); lastFocus = null;
  }
  $('#sheetX').onclick = closeSheet; $('#veil').onclick = closeSheet;
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });

  /* ---------------- MenuManager ---------------- */
  let heatF = '', q = '';
  function curryFamilies() {
    const fam = {};
    MENU.items.filter(i => i.cat === 'Curries').forEach(i => { (fam[i.group] = fam[i.group] || []).push(i); });
    return fam;
  }
  function dishRow(i, opts) {
    const desc = i.desc && i.desc !== i.heat ? esc(i.desc) : '';
    return `<article class="dish dc v${(+String(i.id).replace(/\D/g, '') || 0) % 4}" data-t="${esc((i.name + ' ' + i.desc + ' ' + i.cat + ' ' + i.group).toLowerCase())}" data-h="${esc(i.heat || '')}">
      <button class="dc-img" data-open="${i.id}" aria-label="See ${esc(i.name)}" tabindex="-1">${cine(i)}</button>
      <div class="dc-b"><button class="dn" data-open="${i.id}">${esc(i.name)}</button>${heatBadge(i.heat)}
      ${desc ? `<p class="dd">${desc}</p>` : ''}
      <div class="dc-f"><span class="pr">${opts ? '<small>from</small>' : ''}${money(i.price)}</span>${opts ? `<button class="addbtn" data-open="${i.id}" aria-label="Choose options for ${esc(i.name)}"><span>Choose</span><i aria-hidden="true">\u203a</i></button>` : qc(i)}</div></div></article>`;
  }
  function renderMenu() {
    const fam = curryFamilies();
    let tabs = '', html = '';
    MENU.categories.forEach(c => {
      const id = 'm-' + slug(c.name), items = MENU.items.filter(i => i.cat === c.name);
      tabs += `<a href="#${id}" data-tab="${id}">${esc(c.name)}</a>`;
      html += `<section class="mcat" id="${id}" data-cat><div class="mcat-h">${img(CAT_IMG[c.name] || 'tandoor', '160px', '')}<div><h3>${esc(c.name)}</h3>${c.note ? `<p>${esc(c.note)}</p>` : ''}</div></div>`;
      if (c.name === 'Curries') {
        html += '<div class="dishes">';
        Object.entries(fam).forEach(([g, list]) => { const base = list.slice().sort((a, b) => a.price - b.price)[0]; html += dishRow({ ...base, name: g === 'Curry' ? 'Curry' : g, desc: base.desc }, true).split(`data-open="${base.id}"`).join(`data-fam="${esc(g)}"`); });
        html += '</div>';
      } else {
        let g = null, open = false;
        items.forEach(i => {
          if (i.group !== g) { if (open) html += '</div>'; g = i.group; const note = MENU.groupNotes[g] || ''; if (g) html += `<h4 class="mgroup">${esc(g)}${note ? `<small>${esc(note)}</small>` : ''}</h4>`; html += '<div class="dishes">'; open = true; }
          html += dishRow(i);
        });
        if (open) html += '</div>';
      }
      html += '</section>';
    });
    html = html.split('<div class="dishes">').join('<div class="dishes dgrid">');
    $('#tabs').innerHTML = tabs; $('#mlist').innerHTML = html + '<p class="empty" id="mEmpty" hidden>No dishes match. Try another word, or clear the heat filter.</p>';
    $('#menuMeta').textContent = `${MENU.items.length} dishes across ${MENU.categories.length} sections. Prices from the restaurant's own menu.`;
    $('#heatF').innerHTML = ['All', 'Mild', 'Medium', 'Hot'].map(h => `<button class="chip" data-heat="${h === 'All' ? '' : h}" aria-pressed="${h === 'All'}">${h === 'All' ? 'Any heat' : h === 'Mild' ? 'Mild' : h === 'Medium' ? 'Medium' : 'Hot and above'}</button>`).join('');
    spy(); liveCards();
  }
  let liveIO = null;
  function liveCards() {
    if (rm || !('IntersectionObserver' in window)) return;
    liveIO = liveIO || new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('inview', e.isIntersecting)), { rootMargin: '60px 0px' });
    $$('.cine').forEach(c => liveIO.observe(c));
  }
  const heatMatch = h => !heatF || (heatF === 'Mild' ? /mild/i.test(h) : heatF === 'Medium' ? h === 'Medium' || h === 'Fairly hot' : ['Hot', 'Very hot', 'Extra hot'].includes(h));
  function filterMenu() {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean); let any = false;
    $$('#mlist .dish').forEach(d => { const ok = words.every(w => d.dataset.t.includes(w)) && heatMatch(d.dataset.h); d.hidden = !ok; any = any || ok; });
    $$('#mlist .mgroup').forEach(h => { const box = h.nextElementSibling; h.hidden = !$$('.dish', box).some(d => !d.hidden); });
    $$('#mlist [data-cat]').forEach(s => { s.hidden = !$$('.dish', s).some(d => !d.hidden); });
    $('#mEmpty').hidden = any;
  }
  $('#q').addEventListener('input', e => { q = e.target.value.trim(); filterMenu(); });
  $('#heatF').addEventListener('click', e => { const b = e.target.closest('[data-heat]'); if (!b) return; heatF = b.dataset.heat; $$('#heatF .chip').forEach(c => c.setAttribute('aria-pressed', c === b)); filterMenu(); });
  function spy() {
    const tabs = $$('#tabs a'); if (!tabs.length) return;
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { tabs.forEach(t => t.classList.toggle('on', t.dataset.tab === e.target.id)); const on = $('#tabs a.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); } }), { rootMargin: '-40% 0px -55% 0px' });
    $$('#mlist [data-cat]').forEach(s => io.observe(s));
  }

  function openDish(id) {
    const i = BY[id]; if (!i) return;
    let qty = 1;
    const draw = () => openSheet('dish', `${cine(i, true)}
      <h2 id="sheetTitle">${esc(i.name)}</h2>
      <p class="note">${esc(i.cat)}${i.group && i.group !== i.cat ? ' \u00b7 ' + esc(i.group) : ''}${i.heat ? ' \u00b7 ' + esc(i.heat) : ''}</p>
      ${i.desc && i.desc !== i.heat ? `<p>${esc(i.desc)}</p>` : ''}${MENU.groupNotes[i.group] ? `<p class="note">${esc(MENU.groupNotes[i.group])}</p>` : ''}
      <p class="note">${i.own ? 'Photographed at Indian Cottage Tandoori.' : 'Photo is a typical example, not this kitchen\'s plate.'} Tell us about allergies when you order.</p>
      <div class="foot-row"><div class="qty"><button data-q="-1" aria-label="One fewer">\u2212</button><b id="dq">1</b><button data-q="1" aria-label="One more">+</button></div>
      <button class="btn p" id="dAdd">ADD \u00b7 ${money(i.price)}</button></div>`);
    draw();
    $('#sheetBody').onclick = e => { const b = e.target.closest('[data-q]'); if (b) { qty = Math.max(1, qty + +b.dataset.q); $('#dq').textContent = qty; $('#dAdd').textContent = 'ADD \u00b7 ' + money(i.price * qty); } if (e.target.id === 'dAdd') { addLine({ key: i.id, name: i.name, price: i.price, qty }); closeSheet(); } };
  }
  function openFamily(g) {
    const list = curryFamilies()[g]; if (!list) return; let sel = list[0].id, qty = 1;
    const it = () => BY[sel];
    openSheet('dish', `${cine(list[0], true)}
      <h2 id="sheetTitle">${esc(g === 'Curry' ? 'Curry' : g)}</h2><p class="note">${esc(list[0].desc)}${list[0].heat && list[0].heat !== list[0].desc ? ' \u00b7 ' + esc(list[0].heat) : ''}</p>
      <div class="opts" role="radiogroup" aria-label="Choose your main ingredient">${list.map((x, k) => `<label class="opt"><span style="color:var(--ink)"><input type="radio" name="fam" value="${x.id}" ${k ? '' : 'checked'}> ${esc(x.protein || x.name)}</span><span>${money(x.price)}</span></label>`).join('')}</div>
      <div class="foot-row"><div class="qty"><button data-q="-1" aria-label="One fewer">\u2212</button><b id="dq">1</b><button data-q="1" aria-label="One more">+</button></div><button class="btn p" id="dAdd">ADD \u00b7 ${money(list[0].price)}</button></div>`);
    const upd = () => { $('#dq').textContent = qty; $('#dAdd').textContent = 'ADD \u00b7 ' + money(it().price * qty); };
    $('#sheetBody').onchange = e => { if (e.target.name === 'fam') { sel = e.target.value; upd(); } };
    $('#sheetBody').onclick = e => { const b = e.target.closest('[data-q]'); if (b) { qty = Math.max(1, qty + +b.dataset.q); upd(); } if (e.target.id === 'dAdd') { addLine({ key: sel, name: it().name, price: it().price, qty }); closeSheet(); } };
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-add]'); if (a) { const first = !qtyOf(a.dataset.add); if (first) fly(a); addItem(a.dataset.add); return; }
    const dn = e.target.closest('[data-dec]'); if (dn) { decItem(dn.dataset.dec); return; }
    const o = e.target.closest('[data-open]'); if (o) { openDish(o.dataset.open); return; }
    const f = e.target.closest('[data-fam]'); if (f) { openFamily(f.dataset.fam); return; }
    const c = e.target.closest('[data-goto]'); if (c) { e.preventDefault(); const el = document.getElementById(c.dataset.goto); if (el) el.scrollIntoView({ behavior: rm ? 'auto' : 'smooth' }); }
  });

  /* ---------------- SetMeal builder ---------------- */
  const pricey = i => /lamb|king prawn|fish/i.test(i.name + ' ' + i.desc);
  function openSetMeal() {
    const starters = MENU.items.filter(i => i.cat === 'Starters');
    const mains = MENU.items.filter(i => !['Starters', 'Rice, Nan & Sides'].includes(i.cat) && i.group !== 'Thali');
    const sides = MENU.items.filter(i => i.group === 'Special Side' || i.group === 'Nan Breads' || i.group === 'Special Side Dishes');
    const sel = { s: '', m: '', x: '' };
    const opt = (list, k) => `<option value="">Choose\u2026</option>` + [...new Set(list.map(i => i.cat))].map(c => `<optgroup label="${esc(c)}">${list.filter(i => i.cat === c).map(i => `<option value="${i.id}">${esc(i.name)}${k === 'm' && pricey(i) ? ` (+${money(S.setMeal.surcharge)})` : ''}</option>`).join('')}</optgroup>`).join('');
    openSheet('setmeal', `${img('chutneys', '520px', 'Chutneys and pickles').replace('<img', '<img class="hero-img"')}
      <h2 id="sheetTitle">Special Set Meal</h2><p class="note">${money(S.setMeal.price)} per person. Papadom, onion salad, mango chutney, lime pickle and mint sauce included.</p>
      <label class="fl">1 \u00b7 Starter<select id="smS">${opt(starters, 's')}</select></label>
      <label class="fl">2 \u00b7 Main dish, with pulao rice<select id="smM">${opt(mains, 'm')}</select></label>
      <label class="fl">3 \u00b7 Side dish or nan<select id="smX">${opt(sides, 'x')}</select></label>
      <p class="note">Fish, king prawn and lamb mains are ${money(S.setMeal.surcharge)} extra.</p>
      <p class="err" id="smErr"></p>
      <div class="foot-row"><button class="btn p" id="smAdd">ADD SET MEAL \u00b7 ${money(S.setMeal.price)}</button></div>`);
    const price = () => S.setMeal.price + (sel.m && pricey(BY[sel.m]) ? S.setMeal.surcharge : 0);
    $('#sheetBody').onchange = e => { const k = { smS: 's', smM: 'm', smX: 'x' }[e.target.id]; if (k) { sel[k] = e.target.value; e.target.removeAttribute('aria-invalid'); $('#smAdd').textContent = 'ADD SET MEAL \u00b7 ' + money(price()); } };
    $('#sheetBody').onclick = e => {
      if (e.target.id !== 'smAdd') return;
      const miss = [['s', 'smS', 'a starter'], ['m', 'smM', 'a main dish'], ['x', 'smX', 'a side dish or nan']].filter(([k]) => !sel[k]);
      miss.forEach(([, id]) => $('#' + id).setAttribute('aria-invalid', 'true'));
      if (miss.length) { $('#smErr').textContent = 'Please choose ' + miss.map(m => m[2]).join(', ') + '.'; return; }
      addLine({ key: 'set:' + sel.s + ':' + sel.m + ':' + sel.x, name: 'Special Set Meal', price: price(), detail: `${BY[sel.s].name} \u00b7 ${BY[sel.m].name} with pulao rice \u00b7 ${BY[sel.x].name}` });
      closeSheet();
    };
  }
  $('#smOpen').onclick = openSetMeal;

  /* ---------------- Basket + Checkout ---------------- */
  function modeSeg() {
    return `<div class="seg" role="group" aria-label="Collection or delivery">
      <button data-mode="collection" aria-pressed="${mode === 'collection'}" ${S.collection.on ? '' : 'disabled'}>Collection<small>${S.collection.discountPct}% off \u00b7 min ${money(S.collection.min)}</small></button>
      <button data-mode="delivery" aria-pressed="${mode === 'delivery'}" ${S.delivery.on ? '' : 'disabled'}>Delivery<small>${S.delivery.fee ? money(S.delivery.fee) : 'Free'} within ${S.delivery.radius} miles \u00b7 min ${money(S.delivery.min)}</small></button></div>`;
  }
  function totalsHtml(t) {
    return `<div class="tot"><div><span>Subtotal</span><span>${money(t.sub)}</span></div>${t.disc ? `<div><span>Collection discount (${S.collection.discountPct}%)</span><span>\u2212${money(t.disc)}</span></div>` : ''}${mode === 'delivery' ? `<div><span>Delivery</span><span>${t.fee ? money(t.fee) : 'Free'}</span></div>` : ''}<div class="t"><span>Total</span><span>${money(t.total)}</span></div></div>`;
  }
  function openBasket(keep) {
    const t = totals();
    const lines = cart.map((l, k) => `<div class="bl"><span>${esc(l.name)}</span><div class="qty"><button data-bq="${k}:-1" aria-label="One fewer ${esc(l.name)}">\u2212</button><b>${l.qty}</b><button data-bq="${k}:1" aria-label="One more ${esc(l.name)}">+</button></div><span class="lt">${money(l.price * l.qty)}</span>${l.detail ? `<small>${esc(l.detail)}</small>` : ''}</div>`).join('');
    const html = `<h2 id="sheetTitle">Your order</h2>${modeSeg()}
      ${cart.length ? lines + totalsHtml(t) : '<p class="note">Your basket is empty. Add dishes from the menu or build a set meal.</p>'}
      ${t.warn ? `<p class="warn">${esc(t.warn)}</p>` : ''}${!ICT.takeawayOpen && cart.length ? `<p class="note">The kitchen isn't taking takeaway orders right now. You can still send your order for the next opening.</p>` : ''}
      <div class="foot-row">${cart.length ? `<button class="btn s" id="bClear">EMPTY</button><button class="btn p" id="bGo" ${t.warn ? 'disabled' : ''}>CHECKOUT \u00b7 ${money(t.total)}</button>` : `<a class="btn p" href="#menu" id="bMenu">BROWSE THE MENU</a>`}</div>`;
    if (keep && !$('#sheet').hidden) { $('#sheetBody').innerHTML = html; } else openSheet('basket', html);
    $('#sheetBody').onclick = e => {
      const q = e.target.closest('[data-bq]'); if (q) { const [k, d] = q.dataset.bq.split(':').map(Number); cart[k].qty += d; if (cart[k].qty < 1) cart.splice(k, 1); saveCart(); return; }
      const m = e.target.closest('[data-mode]'); if (m) { mode = m.dataset.mode; saveCart(); return; }
      if (e.target.id === 'bClear') { cart = []; saveCart(); return; }
      if (e.target.id === 'bGo') openCheckout();
      if (e.target.id === 'bMenu') closeSheet();
    };
  }
  ['#basketBtn', '#mbBasket', '#obGo'].forEach(s => $(s).addEventListener('click', () => openBasket()));

  function payOptions() { return S.payments.filter(p => p.on && (mode === 'collection' ? p.collect : p.delivery) && (p.id !== 'online' || safeUrl(p.link))); }
  function openCheckout() {
    const t = totals(), pays = payOptions(), saved = store.get('ict-details', {});
    openSheet('checkout', `<h2 id="sheetTitle">Checkout</h2><p class="note">${mode === 'collection' ? 'Collection from 74\u201376 High Street' : `Delivery within ${S.delivery.radius} miles`} \u00b7 ${t.n} item${t.n > 1 ? 's' : ''} \u00b7 <b>${money(t.total)}</b></p>
      <form id="coForm" novalidate>
        <label class="fl">Name<input id="coName" autocomplete="name" value="${esc(saved.name || '')}" required></label>
        <label class="fl">Phone<input id="coPhone" type="tel" autocomplete="tel" value="${esc(saved.phone || '')}" required></label>
        ${mode === 'delivery' ? `<label class="fl">Delivery address<textarea id="coAddr" rows="2" autocomplete="street-address" required>${esc(saved.addr || '')}</textarea></label><label class="fl">Postcode<input id="coPc" autocomplete="postal-code" value="${esc(saved.pc || '')}" required></label>` : ''}
        <label class="fl">Collection or delivery time<select id="coWhen"><option>As soon as possible</option>${slots(S.hours.takeaway).map(s => `<option>${s}</option>`).join('')}</select></label>
        <label class="fl">Notes and allergies<textarea id="coNotes" rows="2" placeholder="Please tell us about any allergies"></textarea></label>
        <fieldset style="border:0;padding:0;margin:0"><legend class="note">How would you like to pay?</legend><div class="opts">${pays.length ? pays.map((p, k) => `<label class="opt"><span style="color:var(--ink)"><input type="radio" name="pay" value="${esc(p.id)}" ${k ? '' : 'checked'}> ${esc(p.label)}<br><small class="note">${esc(p.note)}</small></span></label>`).join('') : '<p class="warn">No payment method is set up for this order type. Please call to order.</p>'}</div></fieldset>
        <p class="err" id="coErr" role="alert"></p>
        <div class="foot-row"><button type="button" class="btn s" id="coBack">BACK</button><button class="btn p" type="submit" ${pays.length ? '' : 'disabled'}>PLACE ORDER</button></div>
      </form>`);
    $('#coBack').onclick = () => openBasket();
    $('#coForm').onsubmit = e => {
      e.preventDefault();
      const v = id => ($('#' + id)?.value || '').trim(), bad = [];
      if (!v('coName')) bad.push(['coName', 'your name']);
      if (v('coPhone').replace(/\D/g, '').length < 10) bad.push(['coPhone', 'a phone number we can call']);
      if (mode === 'delivery') { if (!v('coAddr')) bad.push(['coAddr', 'a delivery address']); if (!/^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(v('coPc'))) bad.push(['coPc', 'a valid postcode']); }
      $$('#coForm [aria-invalid]').forEach(x => x.removeAttribute('aria-invalid')); bad.forEach(([id]) => $('#' + id).setAttribute('aria-invalid', 'true'));
      if (bad.length) { $('#coErr').textContent = 'Please add ' + bad.map(b => b[1]).join(', ') + '.'; $('#' + bad[0][0]).focus(); return; }
      store.set('ict-details', { name: v('coName'), phone: v('coPhone'), addr: v('coAddr'), pc: v('coPc') });
      const pay = S.payments.find(p => p.id === (document.querySelector('input[name=pay]:checked') || {}).value) || {};
      const ticket = [`ORDER \u00b7 ${mode.toUpperCase()}`, `Name: ${v('coName')}`, `Phone: ${v('coPhone')}`, mode === 'delivery' ? `Address: ${v('coAddr')}, ${v('coPc').toUpperCase()}` : '', `When: ${v('coWhen')}`, `Payment: ${pay.label || '-'}`, v('coNotes') ? `Notes: ${v('coNotes')}` : '', '', ...cart.map(l => `${l.qty} \u00d7 ${l.name}${l.detail ? ' (' + l.detail + ')' : ''}  ${money(l.price * l.qty)}`), '', `Subtotal ${money(t.sub)}`, t.disc ? `Collection discount \u2212${money(t.disc)}` : '', mode === 'delivery' ? `Delivery ${t.fee ? money(t.fee) : 'free'}` : '', `TOTAL ${money(t.total)}`].filter(x => x !== '').join('\n');
      showTicket(ticket, pay, t);
    };
  }
  function showTicket(ticket, pay, t) {
    const mail = `mailto:${encodeURIComponent(S.orderEmail)}?subject=${encodeURIComponent('Online order \u00b7 ' + mode)}&body=${encodeURIComponent(ticket)}`;
    const link = pay.id === 'online' ? safeUrl(pay.link) : '';
    openSheet('ticket', `<h2 id="sheetTitle">Your order is ready to send</h2>
      <p class="okbox">This site doesn't send orders automatically yet. Send it to the kitchen by email or phone below. <b>Your order isn't confirmed until the restaurant replies.</b></p>
      ${link ? `<p><a class="btn p" href="${esc(link)}" rel="noopener">PAY ${money(t.total)} ONLINE</a></p><p class="note">Opens secure Stripe checkout. Enter the total shown above if asked.</p>` : ''}
      <pre class="ticket" id="ticket">${esc(ticket)}</pre>
      <div class="foot-row"><a class="btn p" href="${mail}">EMAIL ORDER</a><button class="btn s" id="tCopy">COPY ORDER</button></div>
      <p class="note">Or call <a href="tel:+441273453379">${esc(S.phone1)}</a> or <a href="tel:+441273455288">${esc(S.phone2)}</a> and read out your order. Email: ${esc(S.orderEmail)}</p>
      <div class="foot-row"><button class="btn s" id="tDone">START A NEW ORDER</button></div>`);
    $('#tCopy').onclick = async () => { try { await navigator.clipboard.writeText(ticket); toast('Order copied'); } catch (e) { toast('Copy isn\'t available here. Select the text instead.'); } };
    $('#tDone').onclick = () => { cart = []; saveCart(); closeSheet(); };
  }
  function slots(ranges, step = 15, lead = 30) {
    const now = nowLondon(), out = [];
    ranges.map(r => r.map(toMin)).forEach(([a, b]) => { for (let m = a + lead; m <= b; m += step) if (m > now + lead) out.push(fmtT(m)); });
    return out;
  }

  /* ---------------- Reservations ---------------- */
  function bookingSetup() {
    const d = $('#bkDate'), today = new Date(), iso = x => new Date(x.getTime() - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    d.min = iso(today); const max = new Date(today); max.setDate(max.getDate() + 90); d.max = iso(max); if (!d.value) d.value = d.min;
    const fill = () => {
      const isToday = d.value === d.min, now = nowLondon(), opts = [];
      S.hours.eatIn.map(r => r.map(toMin)).forEach(([a, b]) => { for (let m = a; m <= b - 60; m += 15) if (!isToday || m > now + 30) opts.push(m); });
      const cur = $('#bkTime').value;
      $('#bkTime').innerHTML = opts.length ? '<option value="">Choose a time</option>' + opts.map(m => `<option value="${fmtT(m)}">${fmtT(m)}</option>`).join('') : '<option value="">No times left today</option>';
      if (opts.map(fmtT).includes(cur)) $('#bkTime').value = cur;
    };
    d.onchange = fill; fill();
    $('#bkGuests').innerHTML = Array.from({ length: 12 }, (_, k) => `<option value="${k + 1}" ${k === 1 ? 'selected' : ''}>${k + 1} ${k ? 'guests' : 'guest'}</option>`).join('') + '<option value="13+">13 or more</option>';
    $('#bookForm').onsubmit = e => {
      e.preventDefault();
      const v = id => $('#' + id).value.trim(), bad = [];
      if (!v('bkName')) bad.push(['bkName', 'your name']);
      if (v('bkPhone').replace(/\D/g, '').length < 10) bad.push(['bkPhone', 'a phone number']);
      if (!v('bkDate') || v('bkDate') < d.min) bad.push(['bkDate', 'a date from today']);
      if (!v('bkTime')) bad.push(['bkTime', 'a time']);
      $$('#bookForm [aria-invalid]').forEach(x => x.removeAttribute('aria-invalid')); bad.forEach(([id]) => $('#' + id).setAttribute('aria-invalid', 'true'));
      if (bad.length) { $('#bkErr').textContent = 'Please add ' + bad.map(b => b[1]).join(', ') + '.'; $('#' + bad[0][0]).focus(); return; }
      $('#bkErr').textContent = '';
      const when = new Date(v('bkDate') + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
      const msg = `TABLE REQUEST\nName: ${v('bkName')}\nPhone: ${v('bkPhone')}\nDate: ${when}\nTime: ${v('bkTime')}\nGuests: ${v('bkGuests')}${v('bkNotes') ? '\nNotes: ' + v('bkNotes') : ''}`;
      const mail = `mailto:${encodeURIComponent(S.orderEmail)}?subject=${encodeURIComponent('Table request \u00b7 ' + when)}&body=${encodeURIComponent(msg)}`;
      openSheet('booking', `<h2 id="sheetTitle">Your table request</h2><p class="okbox">Send this to the restaurant by email, or call. <b>Your table is booked once we call you back to confirm.</b></p><pre class="ticket">${esc(msg)}</pre><div class="foot-row"><a class="btn p" href="${mail}">EMAIL REQUEST</a><a class="btn s" href="tel:+441273453379">CALL ${esc(S.phone1)}</a></div><p class="note">Email: ${esc(S.orderEmail)}</p>`);
    };
  }

  /* ---------------- static sections from data ---------------- */
  function renderSections() {
    const PIC = ['Tandoori Mixed Grill', 'Chicken Tikka Mossala', 'Chicken Biriany', 'Garlic Nan', 'Onion Bhajee', 'Vegetable Curry']; // the dish each card's photo shows
    const C = [['kebab-fire', 'From the Tandoor', 'Tandoori', 'm-tandoori'], ['tikka-masala', 'Mossala & Passanda', 'Mossala', 'm-mossala-passanda'], ['biryani', 'Biriany', 'Biriany', 'm-biriany'], ['naan', 'Nan & Breads', 'Rice, Nan & Sides', 'm-rice-nan-sides'], ['onion-bhaji', 'Starters', 'Starters', 'm-starters'], ['dal', 'Vegetarian', 'Vegetarian', 'm-vegetarian']];
    $('#cgrid').innerHTML = C.map(([im, t, c, id], k) => { const n = MENU.items.filter(i => i.cat.startsWith(c) || i.group === c).length; const inC = i => i.cat.startsWith(c) || i.group === c, mine = MENU.items.filter(inC), low = mine.reduce((m, i) => Math.min(m, i.price), Infinity);
      const pic = mine.find(i => i.name === PIC[k]) || mine.slice().sort((x, y) => x.price - y.price)[0];
      return `<a class="cg rv" href="#${id}" data-goto="${id}">${img(im, k ? '(max-width:900px) 50vw, 33vw' : '(max-width:900px) 100vw, 50vw', 'Example: ' + (CREDITS.find(x => x.id === im) || {}).alt)}<span><h3>${esc(t)}</h3>${n ? `<small>${n} dishes</small>` : ''}</span>${pic ? `<div class="cg-dish"><b>${esc(pic.name)}</b><em>${money(pic.price)}</em>${mine.length > 1 && low < pic.price ? `<i>from ${money(low)}</i>` : ''}</div>` : ''}</a>`; }).join('');
    { const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('shown'); io.unobserve(x.target); } }), { threshold: .6 }) : null;
      document.querySelectorAll('.cg-dish').forEach(el => io ? io.observe(el) : el.classList.add('shown')); } // the dish name and price rise into place
    const FAV = [['Chicken Tikka Mossala', 'tikka-masala'], ['Tandoori Mixed Grill', 'tandoori-chicken'], ['Prawn Biriany', 'biryani'], ['Chicken Tikka Jalfrazi', 'jalfrezi'], ['Sheek Kebab', 'kebab-fire'], ['Onion Bhajee', 'onion-bhaji'], ['Tarka Dhall', 'dal'], ['Garlic Nan', 'naan']];
    $('#fav').innerHTML = FAV.map(([n, im]) => { const i = MENU.items.find(x => x.name === n && (n !== 'Onion Bhajee' || x.cat === 'Starters') && (n !== 'Sheek Kebab' || x.cat === 'Starters')); if (!i) return ''; return `<article class="fcard rv"><button class="dc-img" data-open="${i.id}" tabindex="-1" aria-label="See ${esc(i.name)}">${cine(i)}</button><div><h3>${esc(i.name)}</h3><p>${esc(i.desc && i.desc !== i.heat ? i.desc : MENU.groupNotes[i.group] || (MENU.categories.find(c => c.name === i.cat) || {}).note || i.cat)}</p><div class="row"><span class="pr">${money(i.price)}</span>${qc(i)}</div></div></article>`; }).join('');
    liveCards();
    const c = S.collection, d = S.delivery;
    $('#ways').innerHTML = `<div class="way rv"><h3>Dine in</h3><p>White linen, leaded windows and the whole menu, seven days including bank holidays.</p><b>${S.hours.eatIn.map(r => fmtT(toMin(r[0])) + '\u2013' + fmtT(toMin(r[1]))).join(' \u00b7 ')}</b></div>
      <div class="way rv"><h3>Collection</h3><p>${c.on ? `${c.discountPct}% off collection orders over ${money(c.min)}.` : 'Collection is paused at the moment.'}</p><b>${S.hours.takeaway.map(r => fmtT(toMin(r[0])) + '\u2013' + fmtT(toMin(r[1]))).join(' \u00b7 ')}</b></div>
      <div class="way rv"><h3>Delivery</h3><p>${d.on ? `${d.fee ? money(d.fee) : 'Free'} home delivery within ${d.radius} miles, minimum order ${money(d.min)}.` : 'Delivery is paused at the moment.'}</p><b>${S.hours.takeaway.map(r => fmtT(toMin(r[0])) + '\u2013' + fmtT(toMin(r[1]))).join(' \u00b7 ')}</b></div>`;
    $('#hours').innerHTML = `<div class="${ICT.open ? 'now' : ''}"><span>Eating in \u00b7 7 days</span><b>${S.hours.eatIn.map(r => fmtT(toMin(r[0])) + '\u2013' + fmtT(toMin(r[1]))).join('<br>')}</b></div><div class="${ICT.takeawayOpen ? 'now' : ''}"><span>Takeaway and delivery</span><b>${S.hours.takeaway.map(r => fmtT(toMin(r[0])) + '\u2013' + fmtT(toMin(r[1]))).join('<br>')}</b></div><div><span>Bank holidays</span><b>Open</b></div>`;
    $('#creditList').innerHTML = CREDITS.map(c => `<li>${esc(c.alt)}: \u201c${esc(c.title)}\u201d by ${esc(c.author || 'unknown')}, <a href="${esc(safeUrl(c.licenseUrl) || safeUrl(c.source))}" rel="noopener">${esc(c.license)}</a>, via <a href="${esc(safeUrl(c.source))}" rel="noopener">Wikimedia Commons</a>. ${esc(c.changes)}.</li>`).join('');
    reveal();
  }

  /* ---------------- Owner settings (db) ---------------- */
  let DB = null, canEdit = false;
  async function connectSettings() {
    if (!window.claude || !window.claude.use) return;
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (db) {
        DB = db; const ref = db.doc('settings/site');
        let got = false; const tm = setTimeout(() => { if (!got) console.warn('settings: using defaults'); }, 10000);
        ref.onSnapshot(snap => { got = true; clearTimeout(tm); if (snap.exists) { S = merge(DEFAULTS, snap.data()); applySettings(); } }, err => { got = true; clearTimeout(tm); console.warn('settings unavailable', err && err.code); });
      }
      if (user) { canEdit = !!(await user.canEdit()); $('#ownerBox').hidden = !(canEdit && DB); }
    } catch (e) { console.warn(e); }
  }
  function applySettings() { live(); renderSections(); drawCart(); bookingSetup(); }
  function openSettings() {
    const s = structuredClone(S);
    const draw = () => openSheet('settings', `<div class="settings"><h2 id="sheetTitle">Restaurant settings</h2><p class="note">Changes save for everyone who opens this site. Customers can't see this panel.</p>
      <h3>Payment options</h3>${s.payments.map((p, k) => `<div class="pm"><input type="checkbox" data-pk="${k}" data-f="on" ${p.on ? 'checked' : ''} aria-label="Offer ${esc(p.label)}"><div><input type="text" data-pk="${k}" data-f="label" value="${esc(p.label)}" aria-label="Name shown to customers"></div>
        <input type="text" data-pk="${k}" data-f="note" value="${esc(p.note)}" aria-label="Short explanation">
        <span style="grid-column:2;display:flex;gap:16px;font-size:.85rem;color:var(--mu)"><label><input type="checkbox" data-pk="${k}" data-f="collect" ${p.collect ? 'checked' : ''} style="width:auto;min-height:0"> Collection</label><label><input type="checkbox" data-pk="${k}" data-f="delivery" ${p.delivery ? 'checked' : ''} style="width:auto;min-height:0"> Delivery</label></span>
        ${p.id === 'online' ? `<input type="url" data-pk="${k}" data-f="link" value="${esc(p.link)}" placeholder="Stripe Payment Link, https://buy.stripe.com/\u2026" aria-label="Stripe Payment Link">` : ''}
        ${['pay-collect', 'pay-door', 'card-phone', 'online'].includes(p.id) ? '' : `<button class="del" data-del="${k}">Remove this option</button>`}</div>`).join('')}
      <div class="foot-row"><button class="btn s" id="pmAdd">ADD A PAYMENT OPTION</button></div>
      <h3>Collection and delivery</h3>
      <div class="row2"><label class="fl">Collection discount %<input type="number" min="0" max="50" step="1" data-n="collection.discountPct" value="${s.collection.discountPct}"></label><label class="fl">Collection minimum \u00a3<input type="number" min="0" step="0.5" data-n="collection.min" value="${s.collection.min}"></label>
      <label class="fl">Delivery minimum \u00a3<input type="number" min="0" step="0.5" data-n="delivery.min" value="${s.delivery.min}"></label><label class="fl">Delivery fee \u00a3<input type="number" min="0" step="0.5" data-n="delivery.fee" value="${s.delivery.fee}"></label>
      <label class="fl">Delivery radius (miles)<input type="number" min="0" step="0.5" data-n="delivery.radius" value="${s.delivery.radius}"></label><label class="fl">Set meal price \u00a3<input type="number" min="0" step="0.05" data-n="setMeal.price" value="${s.setMeal.price}"></label></div>
      <label class="fl"><span><input type="checkbox" data-b="collection.on" ${s.collection.on ? 'checked' : ''} style="width:auto;min-height:0"> Taking collection orders</span></label>
      <label class="fl"><span><input type="checkbox" data-b="delivery.on" ${s.delivery.on ? 'checked' : ''} style="width:auto;min-height:0"> Taking delivery orders</span></label>
      <h3>Opening hours</h3>
      <div class="row2">${['eatIn', 'takeaway'].map(w => s.hours[w].map((r, k) => `<label class="fl">${w === 'eatIn' ? 'Eating in' : 'Takeaway'} ${k ? 'evening' : 'lunch'}<input type="text" data-h="${w}.${k}" value="${esc(r[0] + '-' + r[1])}" pattern="\\d{1,2}:\\d{2}-\\d{1,2}:\\d{2}" placeholder="17:00-23:30"></label>`).join('')).join('')}</div>
      <h3>Where orders go</h3><label class="fl">Order email<input type="email" data-t="orderEmail" value="${esc(s.orderEmail)}"></label>
      <p class="err" id="setErr" role="alert"></p>
      <div class="foot-row"><button class="btn s" id="setReset">RESTORE DEFAULTS</button><button class="btn p" id="setSave">SAVE CHANGES</button></div></div>`);
    draw();
    const body = $('#sheetBody');
    body.oninput = body.onchange = e => {
      const t = e.target, k = t.dataset.pk;
      if (k !== undefined) { const f = t.dataset.f; s.payments[k][f] = t.type === 'checkbox' ? t.checked : t.value; }
      if (t.dataset.n) { const [a, b] = t.dataset.n.split('.'); s[a][b] = Math.max(0, parseFloat(t.value) || 0); }
      if (t.dataset.b) { const [a, b] = t.dataset.b.split('.'); s[a][b] = t.checked; }
      if (t.dataset.t) s[t.dataset.t] = t.value.trim();
      if (t.dataset.h) { const [w, i] = t.dataset.h.split('.'); const m = t.value.replace(/\s/g, '').match(/^(\d{1,2}:\d{2})-(\d{1,2}:\d{2})$/); t.setAttribute('aria-invalid', !m); if (m) s.hours[w][i] = [m[1].padStart(5, '0'), m[2].padStart(5, '0')]; }
    };
    body.onclick = async e => {
      const del = e.target.closest('[data-del]'); if (del) { s.payments.splice(+del.dataset.del, 1); const keep = structuredClone(s); Object.assign(s, keep); draw(); return; }
      if (e.target.id === 'pmAdd') { s.payments.push({ id: 'custom-' + Date.now().toString(36), label: 'New payment option', note: '', on: false, collect: true, delivery: true, link: '' }); draw(); return; }
      if (e.target.id === 'setReset') { Object.assign(s, structuredClone(DEFAULTS)); draw(); return; }
      if (e.target.id === 'setSave') {
        const on = s.payments.find(p => p.id === 'online');
        if (on && on.on && !safeUrl(on.link)) { $('#setErr').textContent = 'Add a Stripe Payment Link starting with https:// before turning on online payment.'; return; }
        if ($$('[data-h][aria-invalid=true]', body).length) { $('#setErr').textContent = 'Write each set of hours like 17:00-23:30.'; return; }
        if (!DB) { $('#setErr').textContent = 'Settings storage isn\'t available in this view.'; return; }
        e.target.disabled = true; e.target.textContent = 'SAVING\u2026';
        try { await DB.doc('settings/site').set(JSON.parse(JSON.stringify(s))); S = merge(DEFAULTS, s); applySettings(); closeSheet(); toast('Settings saved'); }
        catch (err) { e.target.disabled = false; e.target.textContent = 'SAVE CHANGES'; $('#setErr').textContent = err && err.code === 'permission_denied' ? 'Only the owner and editors can change settings.' : 'Couldn\'t save. Please try again.'; }
      }
    };
  }
  $('#setOpen').onclick = openSettings;

  /* ---------------- AnimationManager / ScrollController ---------------- */
  function reveal() {
    if (rm || !window.gsap || !window.ScrollTrigger) return;
    document.documentElement.classList.add('js-motion');
    $$('.rv:not([data-rv])').forEach(el => { el.dataset.rv = 1; gsap.to(el, { opacity: 1, y: 0, duration: ICT.lite ? .45 : 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: ICT.lite ? 'top 108%' : 'top 88%', once: true, toggleActions: 'play play play play' } }); });
    ScrollTrigger.refresh();
  }
  function motion() {
    const nav = $('#nav'), mbar = $('#mbar');
    const onScroll = () => { const y = scrollY, h = $('#stage').offsetHeight - innerHeight; nav.classList.toggle('solid', y > 40); mbar.classList.toggle('show', y > h * .6); };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    if (rm || !window.gsap || !window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    const tl = gsap.timeline({ scrollTrigger: { trigger: '#stage', start: 'top top', end: 'bottom bottom', scrub: .6 } });
    tl.to('#heroCopy', { opacity: 0, y: -40, duration: .3 }, .05).to('.scroll-cue', { opacity: 0, duration: .1 }, 0).to('#expCopy', { opacity: 1, y: 0, duration: .3 }, .45).to('#expCopy', { opacity: 0, y: -20, duration: .2 }, .85);
    gsap.fromTo('#finalBg', { scale: 1.15 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '#final', start: 'top bottom', end: 'bottom top', scrub: true } });
    $$('.cg').forEach((el, k) => gsap.fromTo(el, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.2, ease: 'power3.inOut', delay: (k % 3) * .08, scrollTrigger: { trigger: el, start: 'top 90%', once: true, toggleActions: 'play play play play' } }));
  }

  /* glow follows the pointer across glowing buttons */
  document.addEventListener('pointermove', e => { const g = e.target.closest && e.target.closest('.glow'); if (!g) return; const r = g.getBoundingClientRect(); g.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%'); g.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%'); }, { passive: true });
  document.addEventListener('pointerdown', e => { const g = e.target.closest && e.target.closest('.glow'); if (!g) return; g.classList.remove('zap'); void g.offsetWidth; g.classList.add('zap'); }, { passive: true });

  /* ---------------- boot ---------------- */
  async function boot() {
    { const d = new Date(), end = new Date('2026-12-27T00:00:00'); $('#season').hidden = !(d < end && d > new Date('2026-09-01')); }
    live(); setInterval(live, 30000); motion(); bookingSetup(); drawCart();
    try {
      const [m, c, cfg] = await Promise.all([fetch('data/menu.json').then(r => r.json()), fetch('data/credits.json').then(r => r.json()).catch(() => []), fetch('data/settings.json').then(r => r.ok ? r.json() : null).catch(() => null)]);
      if (cfg) { S = merge(DEFAULTS, cfg); live(); bookingSetup(); }
      MENU = m; CREDITS = c; MENU.items.forEach(i => BY[i.id] = i);
      cart = cart.filter(l => l.key.startsWith('set:') ? l.key.split(':').slice(1).every(id => BY[id]) : BY[l.key]);
      renderMenu(); renderSections(); drawCart();
      ICT.menu = MENU; ICT.openSetMeal = openSetMeal; ICT.openBasket = () => openBasket(); Object.defineProperty(ICT, 'settings', { get: () => S, configurable: true }); ICT.openDish = openDish; ICT.addItem = addItem; ICT.qtyOf = qtyOf; ICT.fly = fly; dispatchEvent(new Event('ict:menu'));
    } catch (e) { $('#mlist').innerHTML = '<p class="warn">The menu couldn\'t load. Please call 01273 453379 to order.</p>'; }
    connectSettings();
  }
  boot();
})();
