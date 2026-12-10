/* Signature dishes, on the lazy susan.
   A round stone table carries the restaurant's own dishes on ceramic plates. Spin it by dragging,
   with the arrows or the keyboard; the dish at the front names the section in giant letters and
   sets its colour. Tap a dish: the table dims, the camera leans in and a card offers it with its
   price and an Add to order button. Reads data/showcase.json and the menu. */
(function () {
  'use strict';
  const T = window.THREE, ICT = window.ICT = window.ICT || {};
  const sec = document.getElementById('table'), box = document.getElementById('showcase'); if (!sec || !box) return;
  const cv = box.querySelector('canvas'), card = document.getElementById('lsCard');
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches, lite = !!ICT.lite;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '£' + (+n).toFixed(2);
  // each dish's mood: the colour of the room, the colour of its name, and the short word for it
  const MOOD = {
    'tikka-masala': ['#f2c7a3', '#b3311d', 'Mossala'], 'mixed-grill': ['#3b130f', '#f2b33d', 'Mixed grill'], 'karahi': ['#2e4a2b', '#f3d35c', 'Khorai'],
    'biryani': ['#e8b54b', '#5b2a7b', 'Biriany'], 'chicken-tikka': ['#c3402b', '#fde6c6', 'Tikka'], 'lamb-curry': ['#5a2232', '#f1b47e', 'Lamb curry'],
    'prawn-curry': ['#1e3a5b', '#ffb58a', 'King prawn'], 'saag': ['#b8cea4', '#2c5a2a', 'Sag bhajee'], 'pilau': ['#f0db99', '#b4521c', 'Pulao'], 'naan': ['#e8d4bb', '#7a3c1c', 'Nan'] };
  let list = [], cur = 0, open = -1;

  /* ---------- the words and the clock ---------- */
  const word = document.getElementById('lsWord'), moment = document.getElementById('lsMoment'), clock = document.getElementById('lsClock'), hands = sec.querySelectorAll('.ls-dial [data-h]');
  function fitWord() { if (!word) return; word.style.fontSize = ''; const max = sec.clientWidth * .9; let fs = parseFloat(getComputedStyle(word).fontSize); while (word.scrollWidth > max && fs > 24) { fs -= 4; word.style.fontSize = fs + 'px'; } }
  function tickClock() {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    const h = +p.find(x => x.type === 'hour').value, m = +p.find(x => x.type === 'minute').value;
    if (clock) clock.textContent = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    if (moment) moment.textContent = h < 11 ? 'This morning' : h < 15 ? 'Lunchtime' : h < 18 ? 'This afternoon' : h < 21 ? 'This evening' : 'Tonight';
    if (hands.length === 2) { hands[0].setAttribute('transform', `rotate(${(h % 12) * 30 + m * .5} 30 30)`); hands[1].setAttribute('transform', `rotate(${m * 6} 30 30)`); }
  }
  tickClock(); setInterval(tickClock, 20000);
  function setMood(k) {
    const d = list[k]; if (!d) return; const md = MOOD[d.cut] || ['#3a1e14', '#f2c27a', d.name];
    sec.style.setProperty('--mood', md[0]); sec.style.setProperty('--ink-word', md[1]);
    const dark = parseInt(md[0].slice(1, 3), 16) * .299 + parseInt(md[0].slice(3, 5), 16) * .587 + parseInt(md[0].slice(5, 7), 16) * .114 < 140;
    sec.classList.toggle('ls-dark', dark);
    if (word) { word.classList.remove('in'); void word.offsetWidth; word.textContent = md[2]; word.classList.add('in'); fitWord(); }
    box.setAttribute('aria-label', `Signature dishes: ${d.name}, ${d.item ? money(d.item.price) : ''}. Use the arrow keys to spin the table, Enter to open it.`);
  }
  addEventListener('resize', fitWord);

  /* ---------- the dish card ---------- */
  function fillCard(k) {
    const d = list[k], it = d.item; if (!card || !it) return;
    const q = ICT.qtyOf ? ICT.qtyOf(it.id) : 0;
    card.innerHTML = `<button class="ls-x" data-close aria-label="Put it back">&#215;</button>
      <p class="ls-meta"><b>${String(k + 1).padStart(2, '0')}</b> / ${String(list.length).padStart(2, '0')}<i></i>${esc(it.cat)}</p>
      <p class="ls-when"><em>${esc(moment ? moment.textContent : '')}</em><span>${esc(clock ? clock.textContent : '')}</span></p>
      <h3>${esc(d.name)}</h3><p class="ls-desc">${esc(d.note || it.desc || '')}</p>
      <div class="ls-buy"><span class="ls-price">${money(it.price)}</span><button class="ls-add${q ? ' done' : ''}" data-add>${q ? 'Added · one more?' : 'Add to order'}<i aria-hidden="true">${q ? '&#10003;' : '&#8594;'}</i></button></div>
      <p class="ls-esc"><kbd>Esc</kbd> or tap outside to put it back · <button class="ls-more" data-more>Full details</button></p>`;
  }
  card && card.addEventListener('click', e => {
    const d = list[open]; if (!d) return;
    if (e.target.closest('[data-close]')) return closeCard();
    if (e.target.closest('[data-more]') && d.item) { closeCard(); ICT.openDish && ICT.openDish(d.item.id); return; }
    const b = e.target.closest('[data-add]'); if (b && d.item) { ICT.fly && ICT.fly(b); ICT.addItem && ICT.addItem(d.item.id); fillCard(open); card.querySelector('[data-add]').classList.add('pop'); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && open >= 0) closeCard(); });

  /* ---------- no 3D: a simple strip of the same dishes ---------- */
  function flatFallback() {
    sec.classList.add('sc-flat');
    box.querySelector('.sc-flatlist').innerHTML = list.map((d, k) => `<button data-k="${k}"><img src="img/dish/${esc(d.item ? d.item.img : '')}-480.jpg" alt="${esc(d.name)}" loading="lazy"><span>${esc(d.name)}<b>${d.item ? money(d.item.price) : ''}</b></span></button>`).join('');
    box.querySelector('.sc-flatlist').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { cur = +b.dataset.k; setMood(cur); openCard(cur); } };
  }
  let openCard = k => { open = k; fillCard(k); sec.classList.add('ls-focus'); card.hidden = false; card.querySelector('[data-add]').focus({ preventScroll: true }); };
  let closeCard = () => { open = -1; sec.classList.remove('ls-focus'); card.hidden = true; box.focus({ preventScroll: true }); };

  async function start() {
    const menu = ICT.menu || await new Promise(r => addEventListener('ict:menu', () => r(ICT.menu), { once: true }));
    const data = await fetch('data/showcase.json').then(r => r.json()).catch(() => []);
    list = data.map(d => ({ ...d, item: menu.items.find(i => i.name === d.dish) })).filter(d => d.item && d.item.img);
    if (!list.length) { sec.hidden = true; return; }
    setMood(0);
    if (!T || !cv) return flatFallback();
    let R; try { R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, premultipliedAlpha: true }); R.setClearColor(0x000000, 0); } catch (e) { return flatFallback(); }
    R.outputEncoding = T.sRGBEncoding;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 100), N = list.length;
    const C = h => new T.Color(h).convertSRGBToLinear();
    scene.add(new T.HemisphereLight(0xfff4e6, 0x4a3426, .55));
    const sun = new T.DirectionalLight(0xffe2bd, .75); sun.position.set(-4, 9, 5); scene.add(sun);

    /* the table: warm travertine with pores and veins, a carved ring of words round the edge, a brass pointer */
    const TR = 4.3;
    const stone = (() => { const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
      const bg = g.createRadialGradient(512, 512, 80, 512, 512, 520); bg.addColorStop(0, '#f1e3cb'); bg.addColorStop(1, '#e2cba6'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${170 + Math.random() * 40 | 0},${140 + Math.random() * 30 | 0},${100 + Math.random() * 20 | 0},.16)`; g.lineWidth = 1 + Math.random() * 3; g.beginPath(); const y = Math.random() * 1024; g.moveTo(0, y); for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + Math.sin(x * .01 + i) * 18 + (Math.random() - .5) * 10); g.stroke(); }
      for (let i = 0; i < 2600; i++) { const x = Math.random() * 1024, y = Math.random() * 1024, r = Math.random() * 3.2; g.fillStyle = `rgba(150,118,80,${.15 + Math.random() * .3})`; g.beginPath(); g.ellipse(x, y, r * 1.6, r, Math.random() * 3, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(140,104,66,.55)'; g.lineWidth = 3; [480, 418, 150].forEach(r => { g.beginPath(); g.arc(512, 512, r, 0, 7); g.stroke(); });
      g.fillStyle = 'rgba(120,86,52,.6)'; g.font = '600 24px Manrope, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const ring = 'INDIAN COTTAGE TANDOORI  ·  74–76 HIGH STREET  ·  SHOREHAM-BY-SEA  ·  01273 453379  ·  ';
      const txt = (ring + ring).split(''); const step = Math.PI * 2 / txt.length;
      txt.forEach((ch, i) => { g.save(); g.translate(512, 512); g.rotate(i * step); g.translate(0, -449); g.fillText(ch, 0, 0); g.restore(); });
      for (let i = 0; i < 60; i++) { g.save(); g.translate(512, 512); g.rotate(i * Math.PI / 30); g.fillRect(-1, -418, 2, i % 5 ? 8 : 16); g.restore(); }
      const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; })();
    const table = new T.Group(); scene.add(table);
    const topMat = new T.MeshStandardMaterial({ map: stone, roughness: .86, metalness: 0, color: 0xeeeeee }), sideMat = new T.MeshStandardMaterial({ color: C('#cdb28a'), roughness: .9 });
    const slab = new T.Mesh(new T.CylinderGeometry(TR, TR * .99, .34, 128, 1), sideMat); slab.position.y = -.17; table.add(slab);
    const top = new T.Mesh(new T.CircleGeometry(TR, 128), topMat); top.rotation.x = -Math.PI / 2; top.position.y = .002; table.add(top); // a flat disc keeps the carved words the right way round
    const base = new T.Mesh(new T.CylinderGeometry(TR * .96, TR * .94, .5, 96), new T.MeshStandardMaterial({ color: C('#b79a72'), roughness: .9 })); base.position.y = -.58; scene.add(base);
    const brass = new T.Mesh(new T.ShapeGeometry(new T.Shape([new T.Vector2(0, .36), new T.Vector2(-.2, -.12), new T.Vector2(.2, -.12)])), new T.MeshStandardMaterial({ color: C('#b8893c'), metalness: .7, roughness: .35, side: T.DoubleSide }));
    brass.rotation.x = -Math.PI / 2; brass.position.y = .012; scene.add(brass); // fixed: points at whoever sits at the front

    /* the plates: glazed ceramic rims, the restaurant's photographs as the food, a soft shadow under each */
    const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 10, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
    const loader = new T.TextureLoader(), RP = TR * .66, PR = Math.min(1.02, Math.PI * RP / N * .92);
    const smokeTex = [1, 2, 3].map(i => { const t = loader.load(`img/fx/smoke${i}.png`); t.encoding = T.sRGBEncoding; return t; });
    const plates = list.map((d, k) => {
      const a = k / N * Math.PI * 2, g = new T.Group(); g.position.set(Math.sin(a) * RP, 0, Math.cos(a) * RP); table.add(g);
      const sh = new T.Mesh(new T.PlaneGeometry(PR * 2.6, PR * 2.6), new T.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.set(.12, .004, .1); g.add(sh);
      const rimMat = new T.MeshStandardMaterial({ color: C(['#f6f1e7', '#eef0ea', '#f3ece0'][k % 3]), roughness: .28, metalness: 0 });
      const rim = new T.Mesh(new T.CylinderGeometry(PR, PR * .9, .08, 72), rimMat); rim.position.y = .04; g.add(rim);
      const foodMat = new T.MeshBasicMaterial({ color: 0xffffff });
      const food = new T.Mesh(new T.CircleGeometry(PR * .84, 72), foodMat); food.rotation.x = -Math.PI / 2; food.position.y = .085; g.add(food);
      loader.load(`img/dish/${d.item.img}-1200.jpg`, tex => { tex.encoding = T.sRGBEncoding; tex.anisotropy = 8; const ar = tex.image.width / tex.image.height;
        tex.repeat.set(ar > 1 ? 1 / ar : 1, ar > 1 ? 1 : ar); tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) / 2); foodMat.map = tex; foodMat.needsUpdate = true; });
      const steam = [];
      if (d.steam !== false) for (let s = 0; s < (lite ? 2 : 4); s++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: smokeTex[s % 3], color: 0xfff6ea, transparent: true, opacity: 0, depthWrite: false })); sp.userData = { t: s / 4, x: (Math.random() - .5) * PR * .8 }; g.add(sp); steam.push(sp); }
      return { g, a, rimMat, foodMat, steam, base: rimMat.color.clone() };
    });

    /* camera framing: the table fills the lower part of the section, its far rim tucked under the headline */
    let focusAmt = 0, focusTo = 0;
    const camRest = new T.Vector3(), lookRest = new T.Vector3(), camNow = new T.Vector3(), lookNow = new T.Vector3();
    function size() { const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; R.setPixelRatio(Math.min(devicePixelRatio, lite ? 1.25 : 2)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
      const a = cam.aspect, D = a < 1 ? 15 + (1 - a) * 16 : 14.5, el = (a < 1 ? 44 : 34) * Math.PI / 180; camRest.set(0, D * Math.sin(el), D * Math.cos(el)); lookRest.set(0, a < 1 ? -1.2 : -1.1, a < 1 ? -2.4 : -2.9); }
    new ResizeObserver(size).observe(cv); size(); camNow.copy(camRest); lookNow.copy(lookRest);

    /* spinning */
    let rot = 0, target = 0, vel = 0, drag = null, idle = 0;
    const angFor = k => -k / N * Math.PI * 2;
    function go(k, instant) { k = ((k % N) + N) % N; let d = angFor(k) - target; d = Math.atan2(Math.sin(d), Math.cos(d)); target += d; cur = k; setMood(k); if (instant) rot = target; idle = 0; }
    const ray = new T.Raycaster(), ptr = new T.Vector2();
    function pick(e) { const r = cv.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, cam);
      const hit = ray.intersectObjects(plates.map(p => p.g), true)[0]; if (!hit) return -1; return plates.findIndex(p => { let o = hit.object; while (o) { if (o === p.g) return true; o = o.parent; } return false; }); }
    cv.addEventListener('pointerdown', e => { if (open >= 0) return; drag = { x: e.clientX, r: target, moved: 0 }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (!drag) { cv.style.cursor = open < 0 && pick(e) >= 0 ? 'pointer' : 'grab'; return; }
      const dx = e.clientX - drag.x; drag.moved = Math.max(drag.moved, Math.abs(dx)); const nt = drag.r + dx / cv.clientWidth * 3.4; vel = nt - target; target = nt; idle = 0; });
    const end = e => { if (!drag) return; const moved = drag.moved; drag = null;
      if (moved < 6) { const k = pick(e); if (k >= 0) { go(k); openCard(k); } return; }
      go(Math.round(-(target + vel * 6) / (Math.PI * 2) * N)); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', () => { drag = null; go(cur); });
    sec.querySelector('[data-prev]').onclick = () => { if (open >= 0) closeCard(); go(cur - 1); };
    sec.querySelector('[data-next]').onclick = () => { if (open >= 0) closeCard(); go(cur + 1); };
    box.addEventListener('keydown', e => { if (open >= 0) return; if (e.key === 'ArrowLeft') { go(cur - 1); e.preventDefault(); } if (e.key === 'ArrowRight') { go(cur + 1); e.preventDefault(); } if (e.key === 'Enter') { openCard(cur); e.preventDefault(); } });
    sec.addEventListener('click', e => { if (open >= 0 && !e.target.closest('#lsCard') && !e.target.closest('canvas')) closeCard(); });
    cv.addEventListener('click', e => { if (open >= 0 && pick(e) !== open) closeCard(); });
    const baseOpen = openCard, baseClose = closeCard;
    openCard = k => { go(k); focusTo = 1; baseOpen(k); };
    closeCard = () => { focusTo = 0; baseClose(); };
    go(0, true);

    /* the loop: only while the section is on screen */
    let vis = false, running = false, last = performance.now(), t = 0;
    new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }, { rootMargin: '120px' }).observe(sec);
    const tmp = new T.Vector3(), focusCam = new T.Vector3(), focusLook = new T.Vector3();
    function tick(now) {
      const dt = Math.min((now - last) / 1000, .05); last = now; t += dt;
      if (!drag) { rot += (target - rot) * Math.min(1, dt * 4.2); idle += dt;
        if (!rm && open < 0 && idle > 6.5 && !sec.matches(':hover') && !box.contains(document.activeElement)) go(cur + 1); }
      else rot += (target - rot) * .5;
      table.rotation.y = rot;
      // leaning in on the chosen dish: it slides to the left of the card on wide screens, above it on phones
      focusAmt += (focusTo - focusAmt) * Math.min(1, dt * 3.2); const f = focusAmt * focusAmt * (3 - 2 * focusAmt);
      const fp = plates[cur].g.getWorldPosition(tmp), wide = cam.aspect >= 1;
      focusLook.copy(fp).add(wide ? new T.Vector3(2.1, .1, -.5) : new T.Vector3(0, -.2, 1.9));
      focusCam.copy(fp).add(wide ? new T.Vector3(1.4, 5.2, 5.4) : new T.Vector3(0, 8.4, 6.2));
      camNow.copy(camRest).lerp(focusCam, f); lookNow.copy(lookRest).lerp(focusLook, f);
      cam.position.copy(camNow); cam.lookAt(lookNow);
      // the room dims around the chosen dish
      const dim = 1 - f * .74; topMat.color.setScalar(dim); sideMat.color.copy(C('#cdb28a')).multiplyScalar(dim);
      plates.forEach((p, k) => { const on = k === cur || f < .01 ? 1 : dim; p.rimMat.color.copy(p.base).multiplyScalar(on); p.foodMat.color.setScalar(on);
        p.steam.forEach(sp => { const u = sp.userData; u.t = (u.t + dt * .22 * (rm ? 0 : 1)) % 1; const q = u.t; sp.position.set(u.x * (1 - q * .4), .25 + q * 1.4, 0); const z = .3 + q * .8; sp.scale.set(z * .6, z * 1.3, 1);
          sp.material.opacity = (k === cur ? 1 : .35) * Math.sin(q * Math.PI) * .28; }); });
      R.render(scene, cam);
      if (vis && !document.hidden) requestAnimationFrame(tick); else running = false;
    }
  }

  /* drifting spices in the light: chilli flakes, coriander leaves, cardamom */
  (function spices() {
    const c = sec.querySelector('.ls-spice'); if (!c || rm) return; const g = c.getContext('2d'), P = [];
    const size = () => { const d = Math.min(devicePixelRatio, 1.5); c.width = c.clientWidth * d; c.height = c.clientHeight * d; g.setTransform(d, 0, 0, d, 0, 0); };
    new ResizeObserver(size).observe(c); size();
    const kinds = [['#b8321d', 5, 2.4], ['#d1452a', 3.5, 1.8], ['#4f7d34', 7, 3.4], ['#6f9a45', 5, 2.6], ['#c9c08a', 5.5, 2.6], ['#e8b04a', 2.4, 2.4]];
    for (let i = 0; i < (lite ? 9 : 18); i++) P.push({ x: Math.random(), y: Math.random(), v: .018 + Math.random() * .03, w: Math.random() * 6, r: Math.random() * 6, s: .6 + Math.random() * .9, k: kinds[i % kinds.length] });
    let on = false, last = 0;
    new IntersectionObserver(es => { on = es[0].isIntersecting; if (on) { last = performance.now(); requestAnimationFrame(draw); } }).observe(sec);
    function draw(now) { if (!on) return; const dt = Math.min((now - last) / 1000, .05); last = now; const W = c.clientWidth, H = c.clientHeight; g.clearRect(0, 0, W, H);
      for (const p of P) { p.y += p.v * dt; p.x += Math.sin(now / 1400 + p.w) * .0006; p.r += dt * .6 * (p.w > 3 ? 1 : -1); if (p.y > 1.05) { p.y = -.05; p.x = Math.random(); }
        g.save(); g.translate(p.x * W, p.y * H); g.rotate(p.r); g.globalAlpha = .75; g.fillStyle = p.k[0]; g.beginPath(); g.ellipse(0, 0, p.k[1] * p.s, p.k[2] * p.s * .55, 0, 0, 7); g.fill(); g.restore(); }
      requestAnimationFrame(draw); }
  })();

  start();
})();
