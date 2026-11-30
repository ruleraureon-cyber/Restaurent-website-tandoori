/* Cinematic layer for the whole page: weighted smooth scroll, word-by-word headings,
   3D tilt, parallax depth, sections that swing into place, drifting embers, a warm
   cursor light and a scroll-progress line. Off entirely under reduced motion. */
(function () {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const G = window.gsap, ST = window.ScrollTrigger, ICT = window.ICT = window.ICT || {};
  const fine = matchMedia('(pointer: fine)').matches, small = innerWidth < 760, lite = !!ICT.lite;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* progress line */
  const bar = document.createElement('div'); bar.className = 'progress'; document.body.appendChild(bar);

  /* weighted smooth scroll (desktop pointers only; phones keep native scrolling) */
  let lenis = null;
  if (window.Lenis && fine) {
    lenis = new Lenis({ lerp: .085, wheelMultiplier: .9 });
    document.documentElement.classList.add('smooth');
    if (ST) lenis.on('scroll', () => ST.update());
    const raf = t => { try { lenis.raf(t); } catch (e) {} requestAnimationFrame(raf); }; requestAnimationFrame(raf);
    ICT.lenis = lenis;
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented) return;
      const id = a.getAttribute('href').slice(1), t = id ? document.getElementById(id) : document.body; if (!t) return;
      e.preventDefault(); lenis.scrollTo(t, { offset: id === 'top' || !id ? 0 : -70, duration: 1.4, easing: x => 1 - Math.pow(1 - x, 4) });
    });
    const sheet = document.getElementById('sheet');
    if (sheet) { sheet.setAttribute('data-lenis-prevent', ''); new MutationObserver(() => sheet.hidden ? lenis.start() : lenis.stop()).observe(sheet, { attributes: true, attributeFilter: ['hidden'] }); }
  }
  addEventListener('scroll', () => { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`; }, { passive: true });

  if (!G || !ST) return;
  G.registerPlugin(ST);

  /* headings rise word by word, with a little 3D */
  function splitHeads(root = document) {
    $$('.band h2:not([data-split]), .final h2:not([data-split])', root).forEach(h => {
      h.dataset.split = 1; h.setAttribute('aria-label', h.textContent.trim());
      h.innerHTML = h.textContent.trim().split(/\s+/).map(w => `<span class="w" aria-hidden="true"><span>${w.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</span></span>`).join(' ');
      G.from(h.querySelectorAll('.w > span'), { yPercent: lite ? 60 : 115, rotateX: lite ? 0 : -55, opacity: 0, duration: lite ? .5 : 1.1, ease: 'power4.out', stagger: lite ? .035 : .07, scrollTrigger: { trigger: h, start: lite ? 'top 104%' : 'top 88%', once: true, toggleActions: 'play play play play' } });
    });
  }

  /* sections swing up into place */
  function swing() {
    $$('.band > .in > .head, .ways, .rgrid, .vgrid, .bk, .sm, .ssn').forEach(el => {
      if (el.dataset.swing) return; el.dataset.swing = 1;
      G.from(el, lite ? { y: 18, opacity: 0, duration: .45, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 108%', once: true } } : { y: 70, rotateX: 9, opacity: 0, transformPerspective: 1400, transformOrigin: '50% 0%', duration: 1.3, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true, toggleActions: 'play play play play' } });
    });
    $$('.dgrid').forEach(grid => {
      if (lite || grid.dataset.swing) return; grid.dataset.swing = 1; // on phones the menu cards are simply there as you scroll to them
      ST.batch(grid.querySelectorAll('.dc'), { start: 'top 94%', once: true, onEnter: els => G.from(els, { y: 50, rotateX: 14, opacity: 0, transformPerspective: 1000, transformOrigin: '50% 0%', duration: .9, ease: 'power3.out', stagger: .06, clearProps: 'transform,opacity' }) });
    });
  }

  /* parallax depth on photographs */
  function parallax() {
    if (lite) return; // scroll-scrubbed motion costs main-thread work on every scroll frame
    $$('.cg img, .rgrid img, .sm-pic img, .mcat-h img').forEach(img => {
      if (img.dataset.px) return; img.dataset.px = 1;
      const box = img.parentElement; box.style.overflow = 'hidden';
      G.fromTo(img, { yPercent: -7, scale: 1.14 }, { yPercent: 7, scale: 1.14, ease: 'none', scrollTrigger: { trigger: box, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  }

  /* 3D tilt toward the cursor */
  if (fine) {
    const TILT = '.dc, .fcard, .way, .cg, .sm-pic, .rgrid figure, .ssn-d';
    let cur = null, raf = 0, ev = null;
    const apply = () => {
      raf = 0; if (!cur || !ev) return; const r = cur.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width - .5, y = (ev.clientY - r.top) / r.height - .5, k = cur.matches('.cg, .rgrid figure, .sm-pic, .map') ? 5 : 8;
      cur.style.transform = `perspective(900px) rotateY(${(x * k).toFixed(2)}deg) rotateX(${(-y * k).toFixed(2)}deg) translateY(-4px)`;
      cur.style.setProperty('--lx', (x * 100 + 50).toFixed(1) + '%'); cur.style.setProperty('--ly', (y * 100 + 50).toFixed(1) + '%');
    };
    document.addEventListener('pointermove', e => {
      const t = e.target.closest && e.target.closest(TILT);
      if (t !== cur) { if (cur) { cur.style.transform = ''; cur.classList.remove('tilting'); } cur = t; if (cur) cur.classList.add('tilting'); }
      ev = e; if (cur && !raf) raf = requestAnimationFrame(apply);
    }, { passive: true });
    document.addEventListener('pointerleave', () => { if (cur) { cur.style.transform = ''; cur.classList.remove('tilting'); cur = null; } });
  }

  /* drifting embers and spice sparks over the page */
  if (!lite) { const cv = document.createElement('canvas'); cv.className = 'embers'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
  const ctx = cv.getContext('2d'), N = small ? 14 : 34, P = [];
  let W = 0, H = 0, dpr = 1, run = true, last = performance.now();
  const size = () => { dpr = Math.min(devicePixelRatio, 1.5); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  size(); addEventListener('resize', size);
  const spawn = (p, fresh) => { p.x = Math.random() * W; p.y = fresh ? Math.random() * H : H + 10; p.r = .6 + Math.random() * 1.8; p.v = 8 + Math.random() * 22; p.w = Math.random() * 6; p.a = .25 + Math.random() * .55; p.h = Math.random() < .7 ? 28 : 40; return p; };
  for (let i = 0; i < N; i++) P.push(spawn({}, true));
  let sy = scrollY, push = 0;
  addEventListener('scroll', () => { push += (scrollY - sy) * .15; sy = scrollY; }, { passive: true });
  document.addEventListener('visibilitychange', () => { run = !document.hidden; if (run) { last = performance.now(); requestAnimationFrame(draw); } });
  function draw(now) {
    if (!run) return; const dt = Math.min((now - last) / 1000, .05); last = now; push *= .9;
    ctx.clearRect(0, 0, W, H);
    for (const p of P) {
      p.y -= (p.v * dt) + push * dt * 6; p.x += Math.sin(now / 1000 * .6 + p.w) * .25;
      if (p.y < -10) spawn(p); if (p.y > H + 20) p.y = -10;
      const tw = .6 + .4 * Math.sin(now / 300 + p.w * 7);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
      g.addColorStop(0, `hsla(${p.h},95%,70%,${p.a * tw})`); g.addColorStop(1, `hsla(${p.h},95%,55%,0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4, 0, 7); ctx.fill();
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw); }

  /* warm light that follows the cursor */
  if (fine) {
    const l = document.createElement('div'); l.className = 'cursor-light'; l.setAttribute('aria-hidden', 'true'); document.body.appendChild(l);
    let tx = innerWidth / 2, ty = innerHeight / 2, x = tx, y = ty;
    addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; l.style.opacity = 1; }, { passive: true });
    document.addEventListener('pointerleave', () => { l.style.opacity = 0; });
    (function follow() { x += (tx - x) * .12; y += (ty - y) * .12; l.style.transform = `translate3d(${x - 300}px,${y - 300}px,0)`; requestAnimationFrame(follow); })();
  }

  /* run now, and again whenever the menu or sections re-render */
  const all = () => { splitHeads(); swing(); parallax(); ST.refresh(); };
  if (ICT.menu) all(); else addEventListener('ict:menu', () => setTimeout(all, 50), { once: true, toggleActions: 'play play play play' });
  setTimeout(all, 1500);
})();
