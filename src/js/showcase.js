/* Signature dishes: cut-out dishes floating on a turntable in three.js.
   Drag or swipe to turn it, arrows or keyboard to step, move the pointer to tilt
   the dish, click it to open it. Reads data/showcase.json. */
(function () {
  'use strict';
  const T = window.THREE, ICT = window.ICT = window.ICT || {};
  const box = document.getElementById('showcase'); if (!box) return;
  const cv = box.querySelector('canvas'), cap = box.querySelector('.sc-cap');
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '£' + (+n).toFixed(2);
  let list = [], cur = 0;

  function caption() {
    const d = list[cur]; if (!d) return;
    const it = d.item;
    cap.innerHTML = `<p class="sc-n">${String(cur + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}</p><h3>${esc(d.name)}</h3><p class="sc-d">${esc(d.note || (it && it.desc) || '')}</p>
      <div class="sc-row">${it ? `<span class="pr">${money(it.price)}</span><button class="btn p" data-sc-add>ADD TO ORDER${ICT.qtyOf && ICT.qtyOf(it.id) ? ' \u00b7 ' + ICT.qtyOf(it.id) + ' in basket' : ''}</button><button class="btn s" data-sc-open>DETAILS</button>` : ''}</div>${d.example ? '<p class="fine">Example photo, not this kitchen’s plate.</p>' : ''}`;
    box.querySelectorAll('.sc-dots button').forEach((b, k) => b.setAttribute('aria-current', k === cur));
  }
  box.addEventListener('click', e => {
    const d = list[cur]; if (!d || !d.item) return;
    if (e.target.closest('[data-sc-add]')) { ICT.fly && ICT.fly(e.target); ICT.addItem && ICT.addItem(d.item.id); caption(); }
    if (e.target.closest('[data-sc-open]')) ICT.openDish && ICT.openDish(d.item.id);
  });

  function flatFallback() {
    box.classList.add('sc-flat');
    box.querySelector('.sc-flatlist').innerHTML = list.map((d, k) => `<button data-k="${k}"><img src="${d.item && d.item.img ? `img/dish/${esc(d.item.img)}-480.jpg` : `img/cut/${esc(d.cut)}.webp`}" alt="${esc(d.name)}" loading="lazy"></button>`).join('');
    box.querySelector('.sc-flatlist').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { cur = +b.dataset.k; caption(); } };
    caption();
  }

  async function start() {
    const menu = ICT.menu || await new Promise(r => addEventListener('ict:menu', () => r(ICT.menu), { once: true }));
    const data = await fetch('data/showcase.json').then(r => r.json()).catch(() => []);
    list = data.map(d => ({ ...d, item: menu.items.find(i => i.name === d.dish) })).filter(d => d.cut);
    if (!list.length) { box.hidden = true; return; }
    box.querySelector('.sc-dots').innerHTML = list.map((d, k) => `<button aria-label="Show ${esc(d.name)}" data-go="${k}"></button>`).join('');
    if (!T || !cv) return flatFallback();
    let R; try { R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, premultipliedAlpha: true }); R.setClearColor(0x000000, 0); } catch (e) { return flatFallback(); }
    R.outputEncoding = T.sRGBEncoding;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 100);
    const loader = new T.TextureLoader(), N = list.length, RAD = Math.max(3.2, N * .55);
    const ring = new T.Group(); scene.add(ring);
    const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
    const smokeTex = [1, 2, 3].map(i => { const t = loader.load(`img/fx/smoke${i}.png`); t.encoding = T.sRGBEncoding; return t; });
    // each dish is a photograph with softly rounded, feathered edges, like a print held up to the light
    const pool = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
      g.filter = 'blur(5px)'; g.fillStyle = '#fff'; g.beginPath(); g.roundRect ? g.roundRect(10, 10, 236, 236, 26) : g.rect(10, 10, 236, 236); g.fill(); return new T.CanvasTexture(c); })();
    const nodes = list.map((d, k) => {
      const g = new T.Group(), a = k / N * Math.PI * 2;
      g.position.set(Math.sin(a) * RAD, 0, Math.cos(a) * RAD); g.rotation.y = a;
      // light falls off into shadow before it fades out, so white tablecloths never glow at the edges
      const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: null }, pool: { value: pool }, tint: { value: new T.Color(1, 1, 1) }, opacity: { value: 1 } },
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform sampler2D map,pool;uniform vec3 tint;uniform float opacity;varying vec2 vUv;void main(){vec4 t=texture2D(map,vUv);float p=texture2D(pool,vUv).r;vec2 q=(vUv-.5)*vec2(1.,1.1);float vg=smoothstep(.66,.12,length(q));vec3 c=t.rgb*tint*mix(.2,1.06,vg*vg*(3.-2.*vg));c=c*vec3(1.07,1.,.9)+vec3(.035,.016,0.)*(1.-vg);gl_FragColor=linearToOutputTexel(vec4(c,p*opacity));}' });
      Object.defineProperty(mat, 'map', { get: () => mat.uniforms.map.value, set: v => { mat.uniforms.map.value = v; } });
      Object.defineProperty(mat, 'color', { get: () => mat.uniforms.tint.value });
      const plane = new T.Mesh(new T.PlaneGeometry(2.05, 2.05), mat); plane.position.y = .25; g.add(plane);
      loader.load(d.item && d.item.img ? `img/dish/${d.item.img}-1200.jpg` : `img/cut/${d.cut}.webp`, tex => { tex.encoding = T.sRGBEncoding; tex.anisotropy = 8; mat.map = tex; mat.needsUpdate = true; const ar = tex.image.width / tex.image.height; plane.scale.set(ar >= 1 ? 1 : ar, ar >= 1 ? 1 / ar : 1, 1); });
      const sh = new T.Mesh(new T.PlaneGeometry(2.6, 1), new T.MeshBasicMaterial({ map: soft, color: 0x000000, transparent: true, opacity: .75, depthWrite: false }));
      sh.rotation.x = -Math.PI / 2; sh.position.y = -.62; g.add(sh);
      const glow = new T.Mesh(new T.PlaneGeometry(4, 4), new T.MeshBasicMaterial({ map: soft, color: 0x7a3f1c, transparent: true, opacity: 0, depthWrite: false }));
      glow.position.set(0, .3, -.3); g.add(glow);
      const steam = [];
      if (d.steam !== false) for (let s = 0; s < 5; s++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: smokeTex[s % 3], color: 0xfff6ea, transparent: true, opacity: 0, depthWrite: false })); sp.userData = { t: s / 7, x: (Math.random() - .5) * .9, sp: .1 + Math.random() * .06 }; g.add(sp); steam.push(sp); }
      ring.add(g); return { g, plane, mat, sh, glow, steam, ph: Math.random() * 6 };
    });
    /* a name and price under every dish, riding round with the turntable */
    const tagLayer = document.createElement('div'); tagLayer.className = 'sc-tags'; cv.after(tagLayer);
    const tags = list.map((d, k) => { const b = document.createElement('button'); b.className = 'sc-tag'; b.type = 'button';
      b.innerHTML = `<b>${esc(d.name)}</b>${d.item ? `<em>${money(d.item.price)}</em>` : ''}`; b.setAttribute('aria-label', `Show ${d.name}`);
      b.onclick = () => { if (k === cur) { ICT.openDish && d.item && ICT.openDish(d.item.id); } else go(k); }; tagLayer.appendChild(b); return b; });
    const placeTags = () => { tagLayer.style.left = cv.offsetLeft + 'px'; tagLayer.style.top = cv.offsetTop + 'px'; tagLayer.style.width = cv.offsetWidth + 'px'; tagLayer.style.height = cv.offsetHeight + 'px'; };
    const pv = new T.Vector3();
    let rot = 0, target = 0, vel = 0, drag = null, tilt = { x: 0, y: 0 }, tt = { x: 0, y: 0 }, intro = rm ? 1 : 0;
    const angFor = k => -k / N * Math.PI * 2;
    function go(k, instant) {
      k = ((k % N) + N) % N; const base = angFor(k); let d = base - target; d = Math.atan2(Math.sin(d), Math.cos(d)); target += d; cur = k; caption();
      if (instant) rot = target;
    }
    function size() { const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; R.setPixelRatio(Math.min(devicePixelRatio, ICT.lite ? 1.25 : 2)); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < 700 ? 40 : 30; cam.updateProjectionMatrix(); }
    new ResizeObserver(() => { size(); placeTags(); }).observe(cv); size(); placeTags();
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, r: target, moved: 0 }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect(); tt.x = ((e.clientX - r.left) / r.width - .5); tt.y = ((e.clientY - r.top) / r.height - .5);
      if (!drag) return; const dx = e.clientX - drag.x; drag.moved = Math.max(drag.moved, Math.abs(dx)); const nt = drag.r + dx / r.width * 2.4; vel = nt - target; target = nt;
    });
    const end = e => { if (!drag) return; const moved = drag.moved; drag = null; if (moved < 6) { ICT.openDish && list[cur].item && ICT.openDish(list[cur].item.id); return; } const k = Math.round(-(target + vel * 6) / (Math.PI * 2) * N); go(k); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', () => { drag = null; go(cur); });
    cv.addEventListener('pointerleave', () => { tt.x = tt.y = 0; });
    box.querySelector('[data-prev]').onclick = () => go(cur - 1);
    box.querySelector('[data-next]').onclick = () => go(cur + 1);
    box.querySelector('.sc-dots').onclick = e => { const b = e.target.closest('[data-go]'); if (b) go(+b.dataset.go); };
    box.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { go(cur - 1); e.preventDefault(); } if (e.key === 'ArrowRight') { go(cur + 1); e.preventDefault(); } });
    go(0, true);
    let vis = false, running = false, last = performance.now(), t = 0;
    new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }, { rootMargin: '100px' }).observe(cv);
    let auto = 0;
    function tick(now) {
      const dt = Math.min((now - last) / 1000, .05); last = now; t += dt;
      if (!rm) intro = Math.min(1, intro + dt * .6);
      if (!drag) { rot += (target - rot) * Math.min(1, dt * 5); auto += dt; if (auto > 7 && !rm && !box.matches(':hover') && !box.contains(document.activeElement)) { auto = 0; go(cur + 1); } } else { rot += (target - rot) * .5; auto = 0; }
      ring.rotation.y = rot;
      tilt.x += (tt.x - tilt.x) * Math.min(1, dt * 4); tilt.y += (tt.y - tilt.y) * Math.min(1, dt * 4);
      const e = 1 - Math.pow(1 - intro, 3);
      cam.position.set(tilt.x * -.6, 1.15 + (1 - e) * 2.2 - tilt.y * .3, RAD + 5.2 + (1 - e) * 4); cam.lookAt(0, .15, RAD - .4);
      const cp = new T.Vector3(); nodes[cur].g.getWorldPosition(cp); cp.project(cam); const cxS = (cp.x + 1) / 2 * tagLayer.clientWidth;
      nodes.forEach((n, k) => {
        const wp = new T.Vector3(); n.g.getWorldPosition(wp);
        const front = Math.max(0, (wp.z - (-RAD)) / (2 * RAD)); const f = Math.pow(front, 3);
        n.g.rotation.y = -ring.rotation.y; // always face the camera
        const bob = rm ? 0 : Math.sin(t * 1.1 + n.ph) * .06;
        n.plane.position.y = .25 + bob + f * .1;
        n.plane.rotation.x = -.18 + (k === cur ? tilt.y * .35 : 0); n.plane.rotation.y = k === cur ? tilt.x * .45 : 0;
        const s = .55 + f * .55; n.plane.scale.multiplyScalar(1); n.g.scale.setScalar(s);
        const c = .25 + f * .75; n.mat.color.setRGB(c, c * .96, c * .9); n.mat.uniforms.opacity.value = .35 + f * .65;
        n.sh.material.opacity = .25 + f * .5; n.sh.scale.set(1 - bob * 1.5, 1, 1);
        n.glow.material.opacity = k === cur ? .18 + Math.sin(t * 1.7) * .04 : 0;
        { pv.set(0, -.72, 0); n.g.localToWorld(pv); pv.project(cam); const W = tagLayer.clientWidth, H = tagLayer.clientHeight, tg = tags[k];
          const x = (pv.x + 1) / 2 * W, y = (1 - pv.y) / 2 * H, sc = .55 + f * .52, edge = Math.min(1, Math.max(0, Math.min(x - 70, W - 70 - x) / 60)), clear = k === cur ? 1 : Math.min(1, Math.max(0, (Math.abs(x - cxS) - W * .17) / (W * .06))), op = Math.min(1, .35 + front) * e * edge * clear;
          tg.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,0) scale(${sc.toFixed(3)})`; tg.style.opacity = op.toFixed(3); tg.style.zIndex = Math.round(front * 100);
          tg.style.pointerEvents = op > .25 ? 'auto' : 'none'; tg.tabIndex = op > .25 ? 0 : -1; if ((k === cur) !== tg.classList.contains('on')) tg.classList.toggle('on', k === cur); }
        n.steam.forEach(sp => { const u = sp.userData; u.t = (u.t + dt * u.sp * .55 * (rm ? 0 : 1)) % 1; const q = u.t; sp.position.set(u.x * (1 - q * .4) + Math.sin(t + u.x * 9) * .15 * q, .5 + q * 1.8, .1); const z = .35 + q * .9; sp.scale.set(z * .6, z * 1.5, 1); sp.material.rotation = Math.sin(t * .5 + u.x * 7) * .25; sp.material.opacity = Math.sin(q * Math.PI) * .32 * f; });
      });
      R.render(scene, cam);
      if (vis && !document.hidden) requestAnimationFrame(tick); else running = false;
    }
  }
  start();
})();
