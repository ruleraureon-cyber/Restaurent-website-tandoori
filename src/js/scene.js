/* ThreeDEngine: the copper handi hero. Real-time, scroll-driven, mood follows the live kitchen status. */
(function () {
  const cv = document.getElementById('gl');
  const T = window.THREE;
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fallback = (msg) => { document.documentElement.classList.add('no-gl'); if (msg) console.warn(msg); };
  if (!cv || !T) return fallback('three.js unavailable');
  let R;
  try { R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return fallback('WebGL unavailable'); }
  R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.physicallyCorrectLights = true;
  const scene = new T.Scene(); scene.fog = new T.Fog(0x0e0c0b, 9, 20);
  const cam = new T.PerspectiveCamera(32, 1, .1, 60);

  // warm studio environment for copper reflections
  const pm = new T.PMREMGenerator(R); const es = new T.Scene(); es.background = new T.Color(0x0a0605);
  const em = (c, i, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
  em(0xffb070, 6, 4, 3, -5, 5, 4); em(0xff8a3c, 3, 6, 1, 6, 2, -3); em(0xffe0b0, 2, 2, 2, 0, 8, 0); em(0x40261a, 1, 20, 4, 0, -3, 0); em(0xc06030, 1.5, 3, 6, 4, 1, 6);
  scene.environment = pm.fromScene(es, .04).texture;

  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const cvT = (w, h, f, color = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (color) t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; };

  const bump = cvT(512, 512, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * 9, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }, false);
  bump.wrapS = bump.wrapT = T.RepeatWrapping; bump.repeat.set(3, 1);
  const copper = new T.MeshPhysicalMaterial({ color: 0xc4743f, metalness: 1, roughness: .3, clearcoat: .5, clearcoatRoughness: .25, bumpMap: bump, bumpScale: .02, side: T.DoubleSide });
  const brass = new T.MeshPhysicalMaterial({ color: 0xc9a050, metalness: 1, roughness: .35 });

  const pot = new T.Group(); scene.add(pot);
  const pr = [[0, 0], [.7, 0], [1.05, .08], [1.35, .3], [1.5, .6], [1.47, .85], [1.33, 1.05], [1.24, 1.16], [1.3, 1.26], [1.42, 1.31], [1.44, 1.35], [1.38, 1.37], [1.28, 1.3], [1.2, 1.2], [1.24, 1.06]].map(p => new T.Vector2(p[0], p[1]));
  const body = new T.Mesh(new T.LatheGeometry(pr, 128), copper); body.castShadow = true; pot.add(body);
  const foot = new T.Mesh(new T.TorusGeometry(.78, .06, 16, 96), brass); foot.rotation.x = Math.PI / 2; foot.position.y = .03; pot.add(foot);
  for (const s of [-1, 1]) { const h = new T.Mesh(new T.TorusGeometry(.26, .045, 16, 48, Math.PI), brass); h.position.set(s * 1.5, .95, 0); h.rotation.set(0, Math.PI / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2); pot.add(h); }

  const curry = cvT(1024, 1024, (g, w, h) => {
    const c = w / 2; const gr = g.createRadialGradient(c, c, 40, c, c, c); gr.addColorStop(0, '#c2541c'); gr.addColorStop(.6, '#a63e12'); gr.addColorStop(1, '#6e2309'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const x = c + (rnd() - .5) * w * .9, y = c + (rnd() - .5) * h * .9, r = 6 + rnd() * 26; const o = g.createRadialGradient(x, y, 0, x, y, r); o.addColorStop(0, 'rgba(240,150,40,.55)'); o.addColorStop(1, 'rgba(240,150,40,0)'); g.fillStyle = o; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.lineCap = 'round'; for (let k = 0; k < 3; k++) { g.strokeStyle = `rgba(246,230,200,${.55 - k * .12})`; g.lineWidth = 14 - k * 3; g.beginPath(); for (let a = 0; a < 6.2; a += .04) { const r = 50 + a * 48 + k * 8 + Math.sin(a * 5 + k) * 14; g.lineTo(c + Math.cos(a + k * .7) * r, c + Math.sin(a + k * .7) * r * .92); } g.stroke(); }
    for (let i = 0; i < 70; i++) { const x = c + (rnd() - .5) * w * .7, y = c + (rnd() - .5) * h * .7; g.save(); g.translate(x, y); g.rotate(rnd() * 6); g.fillStyle = rnd() > .25 ? '#3f6e1f' : '#5d8a2a'; g.beginPath(); g.ellipse(0, 0, 10 + rnd() * 10, 6 + rnd() * 5, 0, 0, 7); g.fill(); g.restore(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(120,20,8,.8)'; g.beginPath(); g.arc(c + (rnd() - .5) * w * .75, c + (rnd() - .5) * h * .75, 2 + rnd() * 3, 0, 7); g.fill(); }
  });
  const surf = new T.Mesh(new T.CircleGeometry(1.25, 96), new T.MeshPhysicalMaterial({ map: curry, roughness: .32, clearcoat: .8, clearcoatRoughness: .15 })); surf.rotation.x = -Math.PI / 2; surf.position.y = 1.12; pot.add(surf);

  const wood = cvT(1024, 1024, (g, w, h) => { g.fillStyle = '#1c120c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 220; i++) { g.strokeStyle = `rgba(${50 + rnd() * 30 | 0},${30 + rnd() * 16 | 0},18,${.06 + rnd() * .12})`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); const y = rnd() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * .006 + i) * 10 + Math.sin(x * .03 + i * 3) * 2); g.stroke(); } });
  wood.wrapS = wood.wrapT = T.RepeatWrapping; wood.repeat.set(2, 2);
  const table = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshStandardMaterial({ map: wood, roughness: .55 })); table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);

  const bowlP = [[0, 0], [.3, 0], [.42, .05], [.5, .2], [.48, .22], [.4, .1], [0, .08]].map(p => new T.Vector2(p[0], p[1]));
  for (const [c, x, z] of [[0xb8401a, -2.0, 1.0], [0xd9a21c, 2.1, 1.2], [0x5a3a22, 1.3, 2.3]]) {
    const b = new T.Mesh(new T.LatheGeometry(bowlP, 48), brass); b.position.set(x, 0, z); b.castShadow = true; pot.add(b);
    const s = new T.Mesh(new T.SphereGeometry(.4, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: c, roughness: .95 })); s.scale.y = .35; s.position.set(x, .1, z); pot.add(s);
  }

  const key = new T.SpotLight(0xffc48a, 260, 30, .5, .7, 1.6); key.position.set(-3, 7, 4); key.target = pot; key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0004; scene.add(key);
  const rim = new T.PointLight(0xff7a30, 40, 12, 2); rim.position.set(3.2, 2.6, -2.5); scene.add(rim);
  scene.add(new T.HemisphereLight(0x5a3a26, 0x0a0605, .35));

  const soft = cvT(128, 128, (g, w) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const steam = []; for (let i = 0; i < 22; i++) { const m = new T.Sprite(new T.SpriteMaterial({ map: soft, color: 0xfff1e0, transparent: true, opacity: 0, depthWrite: false })); m.userData = { t: rnd(), x: (rnd() - .5) * 1.2, z: (rnd() - .5) * 1.2, sp: .06 + rnd() * .05, ph: rnd() * 6 }; pot.add(m); steam.push(m); }
  for (let i = 0; i < 14; i++) { const m = new T.Sprite(new T.SpriteMaterial({ map: soft, color: new T.Color().setHSL(.07 + rnd() * .04, .8, .55), transparent: true, opacity: .18 + rnd() * .2, depthWrite: false, fog: false, blending: T.AdditiveBlending })); const s = .8 + rnd() * 1.6; m.scale.set(s, s, 1); m.position.set((rnd() - .5) * 22, 1.5 + rnd() * 5, -9 - rnd() * 6); scene.add(m); }
  const N = 70, mg = new T.BufferGeometry(), mp = new Float32Array(N * 3), mv = []; for (let i = 0; i < N; i++) { mp.set([(rnd() - .5) * 6, rnd() * 4, (rnd() - .5) * 4], i * 3); mv.push(.02 + rnd() * .05); }
  mg.setAttribute('position', new T.BufferAttribute(mp, 3));
  scene.add(new T.Points(mg, new T.PointsMaterial({ map: soft, color: 0xe8a050, size: .06, transparent: true, opacity: .7, depthWrite: false, blending: T.AdditiveBlending })));

  // ExperienceManager hooks: mood and scroll progress come from the page
  const ICT = window.ICT = window.ICT || {};
  const mood = ICT.mood = ICT.mood || { glow: 1, night: 1 };
  const st = { p: 0 }, look = new T.Vector3(0, 1, 0), mouse = { x: 0, y: 0 };
  let wide = true;
  function size() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    R.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 1.5 : 2)); R.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix(); wide = w > 760; pot.position.x = wide ? Math.min(2.2, cam.aspect * 1.05) : 0;
  }
  const ro = new ResizeObserver(size); ro.observe(cv); size();
  const A = { pos: new T.Vector3(), tgt: new T.Vector3() };
  function frame() {
    const p = st.p, px = pot.position.x;
    A.pos.set(px + (-.4 + p * .9) + mouse.x * .35, (wide ? 4.2 : 4.4) - p * 1.9 + (wide ? 0 : mouse.y * .2), (wide ? 8.6 : 10.8) - p * (wide ? 5.4 : 6.4));
    A.tgt.set(px + (wide ? -.9 * (1 - p) : 0), wide ? 1 : -1.1 + p * 1.6, 0);
    cam.position.lerp(A.pos, .08); look.lerp(A.tgt, .08); cam.lookAt(look);
  }
  if (window.gsap && window.ScrollTrigger && !rm) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.to(st, { p: 1, ease: 'none', scrollTrigger: { trigger: '#stage', start: 'top top', end: 'bottom bottom', scrub: .8 } });
  }
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; }, { passive: true });
  addEventListener('touchmove', e => { const t = e.touches[0]; if (t) mouse.x = t.clientX / innerWidth - .5; }, { passive: true });

  // PerformanceManager: render only while visible, drop resolution if frames are slow
  let vis = true, running = false, slow = 0;
  const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) loop(); }); io.observe(cv);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });
  const clock = new T.Clock(), tmpC = new T.Color(); let wind = 0, still = false;
  cam.position.set(0, 4, 9);
  function loop() { if (running || document.hidden) return; running = true; clock.getDelta(); requestAnimationFrame(tick); }
  function tick() {
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
    if (dt > .04 && ++slow > 40 && R.getPixelRatio() > 1) { R.setPixelRatio(1); size(); slow = -1e9; }
    wind += ((mouse.x * -1.6) - wind) * .03;
    for (const s of steam) { const u = s.userData; u.t = (u.t + dt * u.sp * (rm ? 0 : 1)) % 1; const k = u.t; s.position.set(u.x * (1 - k * .3) + Math.sin(t * .6 + u.ph) * .25 * k + wind * k * k, 1.2 + k * 2.8, u.z + Math.cos(t * .5 + u.ph) * .2 * k); const sc = .5 + k * 1.8; s.scale.set(sc, sc, 1); s.material.opacity = Math.sin(k * Math.PI) * .13 * (.6 + .4 * mood.glow); }
    if (!rm) { const a = mg.attributes.position; for (let i = 0; i < N; i++) { let y = a.getY(i) + mv[i] * dt * 3; if (y > 4.5) y = 0; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t * .4 + i) * .0015); } a.needsUpdate = true; pot.rotation.y = t * .05; }
    rim.intensity = (38 + Math.sin(t * 2.1) * 3 + Math.sin(t * 5.3) * 1.5) * mood.glow;
    key.intensity += ((mood.night ? 240 : 300) * mood.glow - key.intensity) * .05; key.color.lerp(tmpC.set(mood.night ? 0xffb877 : 0xffe2c0), .05);
    R.toneMappingExposure += ((mood.night ? 1.0 : 1.15) * (.75 + .25 * mood.glow) - R.toneMappingExposure) * .05;
    frame(); R.render(scene, cam);
    if (!still && t > 1.6) { still = true; try { ICT.onStill && ICT.onStill(cv.toDataURL('image/jpeg', .82)); } catch (e) {} }
    if (vis && !document.hidden) requestAnimationFrame(tick); else running = false;
  }
  loop();
})();
