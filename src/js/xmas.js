/* Christmas at the Cottage: live countdown, a table you set for your guests,
   a cracker to pull, and snow while the section is on screen. */
(function () {
  'use strict';
  const box = document.getElementById('season'); if (!box) return;
  const $ = s => box.querySelector(s), rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PRICE = { 25: 44.95, 26: 31.95 }, money = n => '£' + n.toFixed(2);
  let day = 25, n = 4;

  /* countdown to Christmas Day lunch, 12:00 in Shoreham (GMT in December) */
  const target = Date.parse('2026-12-25T12:00:00Z');
  function tick() {
    const ms = target - Date.now(), el = $('#xmCount');
    if (ms <= 0) { el.innerHTML = '<p>Merry Christmas from all of us at the Cottage.</p>'; return; }
    const s = Math.floor(ms / 1000), v = { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
    for (const k in v) { const b = el.querySelector(`[data-u="${k}"]`); const t = String(v[k]).padStart(2, '0'); if (b && b.textContent !== t) { b.textContent = t; if (!rm) { b.classList.remove('flip'); void b.offsetWidth; b.classList.add('flip'); } } }
  }
  tick(); setInterval(tick, 1000);

  /* the table: one plate per guest around the cloth */
  function plates() {
    const g = $('#xmPlates'); let h = '';
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + i / n * Math.PI * 2, x = 200 + Math.cos(a) * 112, y = 150 + Math.sin(a) * 70;
      h += `<g class="pl" style="--d:${i * 40}ms"><ellipse cx="${x.toFixed(1)}" cy="${(y + 3).toFixed(1)}" rx="21" ry="13" fill="rgba(0,0,0,.18)"/><ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="21" ry="13" fill="#fff" stroke="#b03a2e" stroke-width="1.5"/><ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="12" ry="7" fill="${i % 3 === 0 ? '#c2541c' : i % 3 === 1 ? '#d9a21c' : '#8a3a12'}" opacity=".9"/></g>`;
    }
    g.innerHTML = h;
    $('#xmN').textContent = n; $('#xmTotal').textContent = money(n * PRICE[day]);
  }
  plates();
  box.addEventListener('click', e => {
    const g = e.target.closest('[data-g]'); if (g) { n = Math.min(12, Math.max(1, n + +g.dataset.g)); plates(); return; }
    const d = e.target.closest('[data-day]'); if (d) { day = +d.dataset.day; box.querySelectorAll('[data-day]').forEach(b => b.setAttribute('aria-pressed', b === d)); plates(); return; }
    if (e.target.closest('#xmBook')) {
      const date = document.getElementById('bkDate'), gs = document.getElementById('bkGuests'), notes = document.getElementById('bkNotes');
      if (date) { const iso = `2026-12-${day}`; if (!date.max || iso <= date.max) { date.value = iso; date.dispatchEvent(new Event('change')); } }
      if (gs) gs.value = String(n);
      if (notes && !/christmas|boxing/i.test(notes.value)) notes.value = (day === 25 ? 'Christmas Day menu' : 'Boxing Day menu') + (notes.value ? '. ' + notes.value : '');
      const bk = document.getElementById('book'); const L = window.ICT && window.ICT.lenis;
      L ? L.scrollTo(bk, { offset: -70, duration: 1.4 }) : bk.scrollIntoView({ behavior: rm ? 'auto' : 'smooth' });
      setTimeout(() => { const nm = document.getElementById('bkName'); nm && nm.focus({ preventScroll: true }); }, 1200);
    }
  });

  /* the cracker */
  const LINES = [
    ['Why did the paratha need a holiday?', 'Too many layers to unpack.'],
    ['What do you call a curry that’s fallen asleep?', 'A korma-tose.'],
    ['What did the tandoor say to the naan?', '“You’re looking hot tonight.”'],
    ['Why was the poppadom so calm all year?', 'It never cracked under pressure. Until now.'],
    ['What’s a chef’s favourite Christmas carol?', 'Silent Naan.'],
    ['Why did the onion bhajee blush?', 'It saw the salad dressing.'],
  ];
  const WISH = ['However your year has gone, there’s a seat for you here.', 'Bring the people you love. We’ll keep the naan coming.', 'Here’s to full tables and second helpings.', 'Merry Christmas from all of us at the Cottage.'];
  let k = Math.floor(Math.random() * LINES.length), busy = false;
  const ck = $('#cracker'), msg = $('#ckMsg');
  function pop() {
    if (busy) return; busy = true; ck.classList.add('pulled');
    setTimeout(() => {
      const [q, a] = LINES[k % LINES.length]; k++;
      msg.innerHTML = `<p class="q"></p><p class="a"></p><p class="wish"></p>`;
      msg.querySelector('.q').textContent = q; msg.querySelector('.a').textContent = a; msg.querySelector('.wish').textContent = WISH[k % WISH.length];
      msg.classList.remove('show'); void msg.offsetWidth; msg.classList.add('show');
      if (!rm) confetti();
    }, 260);
    setTimeout(() => { ck.classList.remove('pulled'); busy = false; }, 1900);
  }
  ck.addEventListener('click', pop);
  let sx = null;
  ck.addEventListener('pointerdown', e => { sx = e.clientX; ck.setPointerCapture(e.pointerId); });
  ck.addEventListener('pointermove', e => { if (sx === null) return; const d = Math.min(40, Math.abs(e.clientX - sx)); ck.style.setProperty('--pull', d + 'px'); if (d >= 40) { sx = null; ck.style.setProperty('--pull', '0px'); pop(); } });
  ck.addEventListener('pointerup', () => { sx = null; ck.style.setProperty('--pull', '0px'); });

  function confetti() {
    const r = ck.getBoundingClientRect(), wrap = document.createElement('div'); wrap.className = 'confetti'; document.body.appendChild(wrap);
    const C = ['#c0392b', '#e0a06a', '#2f5d3a', '#f3e7d0', '#c9a45c'];
    for (let i = 0; i < 26; i++) {
      const p = document.createElement('i'); p.style.left = r.left + r.width / 2 + 'px'; p.style.top = r.top + r.height / 2 + 'px'; p.style.background = C[i % C.length]; wrap.appendChild(p);
      const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 140;
      p.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v + 120}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }], { duration: 1100 + Math.random() * 500, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' });
    }
    setTimeout(() => wrap.remove(), 1800);
  }

  /* gentle snow while the section is on screen */
  const cv = box.querySelector('.snow'); if (!cv || rm) return;
  const ctx = cv.getContext('2d'), F = []; let W, H, on = false, last = 0;
  const size = () => { const d = Math.min(devicePixelRatio, 1.5); W = box.clientWidth; H = box.clientHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
  for (let i = 0; i < (innerWidth < 700 ? 40 : 80); i++) F.push({ x: Math.random(), y: Math.random(), r: .8 + Math.random() * 2.2, v: 12 + Math.random() * 26, w: Math.random() * 6 });
  new ResizeObserver(size).observe(box);
  new IntersectionObserver(es => { on = es[0].isIntersecting; if (on) { last = performance.now(); requestAnimationFrame(fall); } }).observe(box);
  function fall(t) {
    if (!on) return; const dt = Math.min((t - last) / 1000, .05); last = t; ctx.clearRect(0, 0, W, H); ctx.fillStyle = 'rgba(255,250,240,.75)';
    for (const f of F) { f.y += f.v * dt / H; f.x += Math.sin(t / 1400 + f.w) * .0004; if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); } ctx.globalAlpha = .35 + f.r / 5; ctx.beginPath(); ctx.arc(f.x * W, f.y * H, f.r, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1; requestAnimationFrame(fall);
  }
})();
