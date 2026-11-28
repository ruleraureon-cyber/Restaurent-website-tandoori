/* "Ask the Cottage": a chat and voice helper for customers.
   Works on any website from the restaurant's own data (hours, delivery, menu, allergy care),
   can suggest meals, add them to the basket and start a booking. Where the page runs
   inside Claude it uses Claude for free-form questions; voice uses the browser's speech
   features where they exist. */
(function () {
  'use strict';
  const ICT = window.ICT = window.ICT || {};
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '£' + (+n).toFixed(2);
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SPK_ON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>', SPK_OFF = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M17 9l4 6M21 9l-4 6" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>';
  const ALLERGY = 'Please tell us about any allergy when you order, and remind your server or the person on the phone. Many of our dishes contain nuts (almonds, cashews, peanut butter), dairy (cream, ghee, yoghurt, cheese), wheat (nan, paratha, chapati) or egg, and everything is cooked in one kitchen, so we can’t promise any dish is free from an allergen. If an allergy is severe, please call us first on 01273 453379 so the chef can advise.';

  /* ---------- UI ---------- */
  const root = document.createElement('div'); root.className = 'ask'; root.innerHTML = `
    <button class="ask-fab glow" aria-expanded="false" aria-controls="askPanel"><span class="orb" aria-hidden="true"></span><span class="ask-l">Ask the Cottage</span></button>
    <section class="ask-panel" id="askPanel" role="dialog" aria-label="Ask the Cottage" hidden>
      <header><div><b>Ask the Cottage</b><small id="askMode">Here to help with food, orders and tables</small></div>
        <button class="ask-ic" id="askSpeak" aria-pressed="false" title="Read answers aloud" aria-label="Read answers aloud">🔈</button>
        <button class="ask-ic" id="askClose" aria-label="Close">×</button></header>
      <div class="ask-log" id="askLog" aria-live="polite"></div>
      <div class="ask-chips" id="askChips"></div>
      <form class="ask-in" id="askForm"><button type="button" class="ask-ic mic" id="askMic" aria-label="Speak your question" hidden>🎙</button>
        <input id="askQ" autocomplete="off" placeholder="Ask about food, delivery, allergies, tables…" aria-label="Your question"><button class="ask-send" aria-label="Send">→</button></form>
    </section>`;
  document.body.appendChild(root);
  const $ = s => root.querySelector(s), log = $('#askLog'), panel = $('#askPanel'), fab = $('.ask-fab');
  const CHIPS = ['Is it open now?', 'Suggest a meal for 2', 'Something mild', 'Meat-free ideas', 'Delivery to my area?', 'I have an allergy', 'Book a table', 'Directions'];
  $('#askChips').innerHTML = CHIPS.map(c => `<button type="button">${c}</button>`).join('');

  let opened = false;
  function open(on) {
    panel.hidden = !on; fab.setAttribute('aria-expanded', on); root.classList.toggle('open', on);
    if (on && !opened) { opened = true; bot(greeting()); }
    if (on) setTimeout(() => $('#askQ').focus(), 50);
  }
  fab.onclick = () => open(panel.hidden); $('#askClose').onclick = () => open(false);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) open(false); });
  $('#askChips').onclick = e => { const b = e.target.closest('button'); if (b) ask(b.textContent); };
  $('#askForm').onsubmit = e => { e.preventDefault(); const q = $('#askQ').value.trim(); if (q) { $('#askQ').value = ''; ask(q); } };

  function bubble(cls, html) { const d = document.createElement('div'); d.className = 'msg ' + cls; d.innerHTML = html; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
  function me(t) { bubble('me', esc(t)); }
  function bot(r) {
    const d = bubble('bot', `<p>${esc(r.text).replace(/\n/g, '<br>')}</p>`);
    if (r.items && r.items.length) {
      const total = r.items.reduce((s, i) => s + i.price, 0);
      d.insertAdjacentHTML('beforeend', `<ul class="ask-items">${[...r.items.reduce((m, i) => m.set(i.id, { i, n: (m.get(i.id) || { n: 0 }).n + 1 }), new Map()).values()].map(({ i, n }) => `<li><button type="button" data-open="${i.id}">${n > 1 ? n + ' \u00d7 ' : ''}${esc(i.name)}</button><span>${money(i.price * n)}</span></li>`).join('')}</ul><button type="button" class="ask-add" data-addall="${r.items.map(i => i.id).join(',')}">Add all to basket · ${money(total)}</button>`);
    }
    if (r.actions) d.insertAdjacentHTML('beforeend', `<div class="ask-acts">${r.actions.map(a => a.href ? `<a href="${esc(a.href)}" ${a.ext ? 'rel="noopener"' : ''}>${esc(a.label)}</a>` : `<button type="button" data-act="${esc(a.act)}">${esc(a.label)}</button>`).join('')}</div>`);
    if (speakOn) say(r.text);
    return d;
  }
  log.addEventListener('click', e => {
    const all = e.target.closest('[data-addall]');
    if (all) { all.dataset.addall.split(',').forEach(id => ICT.addItem && ICT.addItem(id)); all.textContent = 'Added to your basket ✓'; all.disabled = true; return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'setmeal') { open(false); ICT.openSetMeal && ICT.openSetMeal(); }
    if (act === 'basket') { open(false); ICT.openBasket && ICT.openBasket(); }
    if (act.startsWith('go:')) { open(false); const t = document.getElementById(act.slice(3)); if (t) (ICT.lenis ? ICT.lenis.scrollTo(t, { offset: -70, duration: 1.2 }) : t.scrollIntoView({ behavior: rm ? 'auto' : 'smooth' })); }
  });

  /* ---------- knowledge from the site's own data ---------- */
  const S = () => ICT.settings || {}, items = () => (ICT.menu && ICT.menu.items) || [];
  const fmt = t => { const [h, m] = t.split(':').map(Number); return ((h + 11) % 12 + 1) + (m ? ':' + String(m).padStart(2, '0') : '') + (h >= 12 ? 'pm' : 'am'); };
  const hrs = r => (r || []).map(x => fmt(x[0]) + '–' + fmt(x[1])).join(' and ');
  function greeting() {
    const open = ICT.open ? 'We’re open right now.' : 'We’re closed at the moment, but you can still plan an order or a table.';
    return { text: `Hello, and welcome to Indian Cottage Tandoori. ${open} I can suggest dishes, add them to your basket, help with delivery, allergies or a table booking. What would you like?` };
  }
  const MEAT_FREE = i => /^(vegetable|veg )|\b(dall?|dhall|aloo|gobi|bhindi|brinjol|mushroom|channa|ponir|poneer|onion bhajee|sag bhajee|sag aloo|bombay aloo|papadom|raitha|chapati|paratha|plain|pulao|lemon|garlic|coconut|peas|cheese nan|plain nan|peshwari|coriander|chips)\b/i.test(i.name) && !/keema|chicken|lamb|prawn|fish|egg|meat/i.test(i.name);
  const pick = (list, n, seed = Date.now()) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { seed = seed * 16807 % 2147483647; const j = seed % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
  const find = name => items().find(i => i.name.toLowerCase() === name.toLowerCase());

  function meal(q) {
    const people = Math.min(8, Math.max(1, +(q.match(/\b(\d{1,2})\b/) || [])[1] || (/\b(two|couple|both)\b/.test(q) ? 2 : /\b(three)\b/.test(q) ? 3 : /\b(four|family)\b/.test(q) ? 4 : /\b(one|me|myself|just me)\b/.test(q) ? 1 : 2)));
    const budget = +(q.match(/£\s?(\d+)/) || q.match(/(\d+)\s?(pounds|quid)/) || [])[1] || 0;
    const veg = /veg|meat.?free|no meat|plant/.test(q), mild = /mild|not spicy|no spice|kids?|child/.test(q), hot = /hot|spicy|fiery|vindaloo|phall|madras/.test(q);
    const prot = /prawn|seafood/.test(q) ? /prawn/ : /lamb/.test(q) ? /lamb/ : /chicken/.test(q) ? /chicken/ : null;
    let mains = items().filter(i => !['Starters', 'Rice, Nan & Sides'].includes(i.cat) && i.group !== 'Thali');
    if (veg) mains = mains.filter(MEAT_FREE);
    if (prot) mains = mains.filter(i => prot.test(i.name.toLowerCase()));
    if (mild) mains = mains.filter(i => /mild|medium/i.test(i.heat || 'medium') && !/hot/i.test(i.heat || ''));
    if (hot) mains = mains.filter(i => /hot/i.test(i.heat || ''));
    if (!mains.length) return { text: 'I couldn’t find dishes matching all of that. Try asking a little more broadly, for example “something mild with chicken”.' };
    const nM = people, picks = pick(mains, nM);
    const starters = pick(items().filter(i => i.cat === 'Starters' && (!veg || MEAT_FREE(i) || /bhajee|samosa|aloo chat|poneer/i.test(i.name) && !/meat|chicken/i.test(i.name))), Math.max(1, Math.round(people / 2)));
    const rice = find('Pulao Rice'), nan = find(veg || mild ? 'Plain Nan' : 'Garlic Nan'), pap = find('Papadom');
    let basket = [...starters, ...picks];
    for (let i = 0; i < Math.ceil(people / 2); i++) { if (rice) basket.push(rice); if (nan) basket.push(nan); }
    if (pap) for (let i = 0; i < people; i++) basket.push(pap);
    if (budget) { while (basket.reduce((s, i) => s + i.price, 0) > budget && basket.length > nM) { const k = basket.findIndex(i => i.cat === 'Starters' || i.name === 'Papadom'); if (k < 0) break; basket.splice(k, 1); } }
    const total = basket.reduce((s, i) => s + i.price, 0), c = S().collection || {};
    const note = (veg ? 'These are meat-free choices. ' : '') + (mild ? 'All mild to medium. ' : hot ? 'All on the hotter side. ' : '') + (budget && total > budget ? `That comes to ${money(total)}, a little over £${budget}. ` : '') + (c.on && total >= c.min ? `Collect it and you save ${c.discountPct}%.` : '');
    return { text: `Here’s a meal for ${people === 1 ? 'one' : people}: ${picks.map(i => i.name).join(', ')}, with starters, rice and nan. ${note}\nTap a dish to see it, or add the lot.`, items: basket, actions: [{ label: 'View basket', act: 'basket' }] };
  }

  function local(qRaw) {
    const q = qRaw.toLowerCase(), s = S();
    if (/allerg|nut|gluten|dairy|lactose|coeliac|celiac|intoleran|egg free|vegan|halal/.test(q)) {
      const extra = /vegan/.test(q) ? '\nFor vegan meals, please ask us: some vegetable dishes are cooked with ghee, cream or yoghurt.' : /halal/.test(q) ? '\nPlease call us to ask about how our meat is sourced.' : '';
      return { text: ALLERGY + extra, actions: [{ label: 'Call 01273 453379', href: 'tel:+441273453379' }] };
    }
    if (/open|close|hour|time.*(open|close)|when are you/.test(q) && !/book|table/.test(q)) {
      const h = s.hours || {};
      return { text: `${ICT.open ? 'Yes, we’re open now.' : 'We’re closed right now.'} Eating in, 7 days: ${hrs(h.eatIn)}. Takeaway and delivery: ${hrs(h.takeaway)}. We’re open on bank holidays too.` };
    }
    if (/deliver|postcode|area|radius|minimum|collect|takeaway|take away|pick ?up/.test(q)) {
      const d = s.delivery || {}, c = s.collection || {};
      return { text: `${d.on ? `We deliver ${d.fee ? 'for ' + money(d.fee) : 'free'} within ${d.radius} miles of the restaurant, minimum order ${money(d.min)}.` : 'Delivery is paused at the moment.'} ${c.on ? `Collect it yourself and get ${c.discountPct}% off orders over ${money(c.min)}.` : ''} If you’re not sure whether you’re in range, call us on 01273 453379 and we’ll check your postcode.`, actions: [{ label: 'Start an order', act: 'go:menu' }] };
    }
    if (/direction|where are you|address|find you|park|location|how do i get/.test(q)) {
      return { text: 'We’re at 74–76 High Street, Shoreham-by-Sea, West Sussex BN43 5DB, in the whitewashed cottage on the High Street.', actions: [{ label: 'Open directions', href: 'https://www.google.com/maps/dir/?api=1&destination=Indian+Cottage+Tandoori,+74-76+High+Street,+Shoreham-by-Sea+BN43+5DB', ext: true }, { label: 'Call us', href: 'tel:+441273453379' }] };
    }
    if (/book|table|reserv|seat/.test(q)) return { text: 'Lovely. Fill in the short booking form and we’ll call you back to confirm. For tonight, it’s quickest to ring 01273 453379.', actions: [{ label: 'Go to booking', act: 'go:book' }, { label: 'Call to book', href: 'tel:+441273453379' }] };
    if (/christmas|boxing/.test(q)) return { text: 'Christmas Day (Friday 25 December) is £44.95 per person and Boxing Day (Saturday 26 December) is £31.95, both 12:00pm to 10:00pm. You choose any starter and main with rice and a side or nan. We’re taking bookings now.', actions: [{ label: 'Plan your Christmas table', act: 'go:season' }] };
    if (/set meal|set menu|deal|offer|cheap|value/.test(q)) return { text: `Our Special Set Meal is ${money((s.setMeal || {}).price || 18.95)} per person: any starter, any main with pulao rice, a side dish or nan, plus papadom, onion salad, mango chutney, lime pickle and mint sauce. Fish, king prawn and lamb dishes are £2 extra.`, actions: [{ label: 'Build a set meal', act: 'setmeal' }] };
    if (/pay|card|cash|stripe/.test(q)) { const p = (s.payments || []).filter(x => x.on).map(x => x.label); return { text: p.length ? `You can pay by: ${p.join(', ')}.` : 'Please call us to arrange payment.' }; }
    if (/suggest|recommend|what should|hungry|ideas?|meal for|for \d|feed|mild|spicy|hot|veg|meat.?free|budget|£|under/.test(q)) return meal(q);
    if (/phone|call|number|contact|email/.test(q)) return { text: 'Call us on 01273 453379 or 01273 455288, or email info@indiancottagetandoori.com.', actions: [{ label: 'Call 01273 453379', href: 'tel:+441273453379' }] };
    if (/basket|checkout|my order/.test(q)) return { text: 'Here’s your basket.', actions: [{ label: 'Open basket', act: 'basket' }] };
    // a dish by name
    const STOP = /^(what|much|does|have|your|with|that|this|there|some|about|price|cost|please|would|like|want|tell|dish|dishes|which|from|they|them|good|best|order)$/;
    const words = q.replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.test(w));
    const score = i => { const n = i.name.toLowerCase(); return words.reduce((s, w) => s + (n.split(/\W+/).some(x => x.startsWith(w) || w.startsWith(x) && x.length > 3) ? 1 : 0), 0); };
    const best = words.length ? Math.max(0, ...items().map(score)) : 0;
    const hits = best ? items().filter(i => score(i) === best).sort((a, b) => a.name.length - b.name.length).slice(0, 6) : [];
    if (hits.length) { const i = hits[0], note = (ICT.menu.groupNotes || {})[i.group]; return { text: `${i.name} is ${money(i.price)}${i.heat ? ', ' + i.heat.toLowerCase() : ''}. ${i.desc && i.desc !== i.heat ? i.desc[0].toUpperCase() + i.desc.slice(1) + '. ' : ''}${note || ''}`.trim(), items: hits.length > 1 ? hits : [i] }; }
    return null;
  }

  /* ---------- Claude, when the page runs inside Claude ---------- */
  let sampleFn = null; const turns = [];
  (async () => { try { if (window.claude && claude.use) { sampleFn = await claude.use('sample'); if (sampleFn) $('#askMode').textContent = 'Here to help, powered by Claude'; } } catch (e) {} })();
  function facts() {
    const s = S(), menu = items().map(i => `${i.id}|${i.name}|${i.price.toFixed(2)}|${i.cat}${i.heat ? '|' + i.heat : ''}${i.desc && i.desc !== i.heat ? '|' + i.desc : ''}`).join('\n');
    return `You are the friendly host of Indian Cottage Tandoori, 74-76 High Street, Shoreham-by-Sea BN43 5DB (01273 453379 / 01273 455288). Be warm, brief (under 90 words) and helpful. Use only these facts; never invent dishes, prices, ingredients, allergen claims, reviews or offers. For any allergy question, give this caution: "${ALLERGY}"
Hours eating in: ${hrs((s.hours || {}).eatIn)}; takeaway and delivery: ${hrs((s.hours || {}).takeaway)}; open now: ${ICT.open ? 'yes' : 'no'}. Delivery: ${JSON.stringify(s.delivery)}. Collection: ${JSON.stringify(s.collection)}. Set meal: ${JSON.stringify(s.setMeal)} (any starter, any main with pulao rice, side or nan, papadom, onion salad, chutneys; fish/king prawn/lamb +£2). Christmas Day £44.95pp, Boxing Day £31.95pp, 12-10pm. Payments: ${(s.payments || []).filter(p => p.on).map(p => p.label).join(', ')}. Bookings are requests confirmed by phone.
Menu (id|name|price|section|heat|notes):\n${menu}
Reply with only JSON: {"reply":"text for the customer","add":["dish ids to suggest, may be empty"],"action":"none|book|setmeal|basket|menu|directions"}`;
  }
  async function viaClaude(q) {
    turns.push({ role: 'user', content: q });
    const input = [{ role: 'user', content: facts() + '\n\nCustomer: ' + turns.slice(-6).map(t => (t.role === 'user' ? 'Customer: ' : 'You: ') + t.content).join('\n') }];
    const r = await sampleFn.json(input, { modelTier: 'quick', cache: false });
    const by = id => items().find(i => i.id === id);
    const out = { text: String(r.reply || '').slice(0, 900), items: (Array.isArray(r.add) ? r.add : []).map(by).filter(Boolean).slice(0, 12) };
    const A = { book: { label: 'Go to booking', act: 'go:book' }, setmeal: { label: 'Build a set meal', act: 'setmeal' }, basket: { label: 'Open basket', act: 'basket' }, menu: { label: 'See the menu', act: 'go:menu' }, directions: { label: 'Open directions', href: 'https://www.google.com/maps/dir/?api=1&destination=Indian+Cottage+Tandoori,+74-76+High+Street,+Shoreham-by-Sea+BN43+5DB', ext: true } };
    if (A[r.action]) out.actions = [A[r.action]];
    turns.push({ role: 'assistant', content: out.text });
    return out.text ? out : null;
  }

  async function ask(q) {
    me(q);
    const typing = bubble('bot typing', '<span></span><span></span><span></span>');
    const lq = q.toLowerCase(), direct = local(q);
    let r = null;
    const simple = direct && /allerg|nut|gluten|dairy|open|hour|deliver|direction|address|book|table|set meal|christmas|phone|call|basket/.test(lq);
    if (sampleFn && !simple) { try { r = await viaClaude(q); } catch (e) { r = null; } }
    await new Promise(res => setTimeout(res, rm ? 0 : 450));
    typing.remove();
    bot(r || direct || { text: 'I’m not sure about that one. You can ask me about dishes, opening hours, delivery, allergies or booking a table, or call us on 01273 453379.', actions: [{ label: 'Call us', href: 'tel:+441273453379' }] });
  }

  /* ---------- voice ---------- */
  let speakOn = false;
  $('#askSpeak').onclick = () => { speakOn = !speakOn; $('#askSpeak').setAttribute('aria-pressed', speakOn); $('#askSpeak').textContent = speakOn ? '🔊' : '🔈'; if (!speakOn) stopSay(); };
  let tts = null; (async () => { try { if (window.claude && claude.use) tts = await claude.use('tts'); } catch (e) {} })();
  function say(t) {
    if (tts) { tts.speak(t.slice(0, 1800), { language: 'en' }).catch(() => {}); return; }
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; u.rate = 1.02;
    const v = speechSynthesis.getVoices().find(v => /en-GB/i.test(v.lang)); if (v) u.voice = v; speechSynthesis.speak(u);
  }
  function stopSay() { try { tts ? tts.stop() : speechSynthesis.cancel(); } catch (e) {} }
  const mic = $('#askMic'); let listening = false, dict = null, rec = null;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  (async () => { try { if (window.claude && claude.use) dict = await claude.use('dictation'); } catch (e) {} mic.hidden = !(dict || SR); if (dict) { dict.onPartial(({ text }) => { $('#askQ').value = text; }); dict.onFinal(({ text }) => { $('#askQ').value = ''; if (text.trim()) ask(text.trim()); }); dict.onState(({ state }) => { listening = state === 'listening'; mic.classList.toggle('on', listening); }); } })();
  mic.onclick = () => {
    if (dict) { if (listening) dict.stop().catch(() => {}); else dict.start().catch(() => { mic.hidden = true; }); return; }
    if (!SR) return;
    if (listening && rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'en-GB'; rec.interimResults = true;
    rec.onresult = e => { const r = e.results[e.results.length - 1]; $('#askQ').value = r[0].transcript; if (r.isFinal) { const t = r[0].transcript.trim(); $('#askQ').value = ''; if (t) ask(t); } };
    rec.onend = () => { listening = false; mic.classList.remove('on'); };
    rec.onerror = () => { listening = false; mic.classList.remove('on'); };
    listening = true; mic.classList.add('on'); try { rec.start(); } catch (e) { listening = false; mic.classList.remove('on'); }
  };
})();
