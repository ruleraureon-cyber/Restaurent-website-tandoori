/* Opening scene: a drone shot of the cottage.
   The camera starts high above Shoreham in the clouds, swoops down to a full view of the
   cottage on the High Street, and the front doors swing open with warm light spilling out.
   Then it stays alive: the palm sways, clouds drift, gulls pass, the windows and wall lamps
   glow (more at dusk and night, following the real time in Shoreham), and the camera
   breathes and follows the pointer. The cottage is the restaurant's own photo, raised into
   relief with a depth map; the doors are separate 3D panels cut from the same photo. */
(function () {
  'use strict';
  const cv = document.getElementById('gl'), T = window.THREE, ICT = window.ICT = window.ICT || {};
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 760;
  const fail = () => document.documentElement.classList.add('no-gl');
  if (!cv || !T) return fail();
  let R; try { R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); } catch (e) { return fail(); }
  R.outputEncoding = T.sRGBEncoding;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, .1, 400);
  const W = 16, H = W * 452 / 733; // the photo's proportions in world units
  const DOOR = { u0: .679, u1: .779, v0: .08, v1: .318 };
  const wx = u => (u - .5) * W, wy = v => v * H;

  /* time of day in Shoreham (same rules as the sea) */
  function daylight() {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false, month: 'numeric' }).formatToParts(new Date());
    const g = t => +p.find(x => x.type === t).value, h = g('hour') + g('minute') / 60, mo = g('month'), dom = new Date().getUTCDate();
    const Ls = [8.3, 9.9, 11.8, 13.7, 15.4, 16.3, 15.9, 14.4, 12.5, 10.6, 8.8, 7.9], i = mo - 1, j = dom < 15 ? (i + 11) % 12 : (i + 1) % 12, f = Math.abs(dom - 15) / 30;
    const len = Ls[i] * (1 - f) + Ls[j] * f, noon = (mo >= 4 && mo <= 10) ? 12.95 : 11.9;
    const e = Math.sin(Math.PI * (h - (noon - len / 2)) / len);
    return { night: e < -.05 ? 1 : e < .12 ? (.12 - e) / .17 : 0, gold: Math.max(0, 1 - Math.abs(e) / .45) };
  }
  const D = { night: 0, gold: 0 }; // the opening always matches the photo's real daylight (daylight() kept for reference)
  const C = h => new T.Color(h);
  const skyTop = C('#2c5c8c').lerp(C('#33305a'), D.gold * .8).lerp(C('#070b1c'), D.night);
  const skyHor = C('#b9cfdc').lerp(C('#f19a5c'), D.gold).lerp(C('#1e2542'), D.night);
  scene.fog = new T.Fog(skyHor.clone(), 18, 80);

  /* sky dome */
  scene.add(new T.Mesh(new T.SphereGeometry(200, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: skyTop }, hor: { value: skyHor }, night: { value: D.night } },
    vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,hor;uniform float night;varying vec3 v;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,45.1)))*43758.5);}void main(){vec3 c=mix(hor,top,pow(max(v.y,0.),.6));vec3 q=floor(v*300.);c+=vec3(step(.997,h(q)))*night*smoothstep(.05,.4,v.y);gl_FragColor=vec4(c,1.);}' })));

  /* textures */
  const L = new T.TextureLoader(); let pending = 3;
  const tex = (src, color) => { const t = L.load(src, () => { if (--pending === 0) begin(); }, undefined, () => { if (--pending === 0) begin(); }); if (color) t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; };
  const tFacade = tex('img/exterior.jpg', true), tDepth = tex('img/exterior-depth.png'), tFx = tex('img/exterior-fx.png');

  /* the cottage, in relief */
  const U = { map: { value: tFacade }, dep: { value: tDepth }, fx: { value: tFx }, uT: { value: 0 }, uOpen: { value: 0 }, uNight: { value: D.night }, uGold: { value: D.gold }, uGust: { value: 0 }, uFront: { value: 1 } };
  const facade = new T.Mesh(new T.PlaneGeometry(W, H, small ? 160 : 260, small ? 100 : 160), new T.ShaderMaterial({ uniforms: U, transparent: true,
    vertexShader: `uniform sampler2D dep;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;float d=texture2D(dep,uv).r;p.z+=(d-.42)*1.8*step(.12,d);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform sampler2D map,dep,fx;uniform float uT,uOpen,uNight,uGold,uGust,uFront;varying vec2 vUv;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
      void main(){vec2 uv=vUv;
        if(uOpen>.02&&uv.x>${DOOR.u0}&&uv.x<${DOOR.u1}&&uv.y>${DOOR.v0}&&uv.y<${DOOR.v1})discard;
        vec4 m=texture2D(fx,uv);float lift=.35+.65*smoothstep(.3,.7,uv.y);
        uv+=vec2(sin(uT*1.5+uv.y*14.)*.0035+sin(uT*3.1+uv.x*30.)*.001,sin(uT*1.2+uv.x*12.)*.0015)*m.g*lift*(1.+uGust*3.);
        float d=texture2D(dep,uv).r;if(d<.06)discard;
        vec3 c=texture2D(map,uv).rgb;
        
        float fl=.85+.15*sin(uT*7.+h(floor(uv*40.))*30.)*sin(uT*2.3+h(floor(uv*20.))*9.);
        
        if(vUv.x<.16||vUv.x>.975||vUv.y<.035)discard;
        float a=smoothstep(.16,.19,vUv.x)*smoothstep(.975,.95,vUv.x)*smoothstep(.1,.26,d)*uFront;
        gl_FragColor=vec4(c,a);}` }));
  facade.position.y = H / 2; scene.add(facade);

  /* the street in front, fading into the haze */
  const roadTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#6b6765'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5000; i++) { const v = 80 + Math.random() * 60 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 8},.35)`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(100, 100); t.encoding = T.sRGBEncoding; return t; })();
  const ground = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshBasicMaterial({ map: roadTex, color: C('#ffffff').multiplyScalar(.72 - D.night * .45) }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.02, 0); scene.add(ground);

  /* the doors: two leaves cut from the photo, hinged at the frame */
  const dz = .06, dW = wx(DOOR.u1) - wx(DOOR.u0), dH = wy(DOOR.v1) - wy(DOOR.v0);
  function leaf(u0, u1, side) {
    const g = new T.PlaneGeometry(dW / 2, dH), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), DOOR.v0 + uv.getY(i) * (DOOR.v1 - DOOR.v0));
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: tFacade, side: T.DoubleSide, color: C('#ffffff').multiplyScalar(1 - D.night * .6) }));
    const pivot = new T.Group(); m.position.x = side * dW / 4; pivot.add(m);
    pivot.position.set(side > 0 ? wx(DOOR.u0) : wx(DOOR.u1), wy(DOOR.v0) + dH / 2, dz); scene.add(pivot); return pivot;
  }
  const um = (DOOR.u0 + DOOR.u1) / 2, leftLeaf = leaf(DOOR.u0, um, 1), rightLeaf = leaf(um, DOOR.u1, -1);
  /* inside the doorway: the dining room, lit warm */
  const inside = new T.Mesh(new T.PlaneGeometry(dW * 1.9, dH * 1.35), new T.MeshBasicMaterial({ color: C('#0e0805'), fog: false }));
  inside.position.set(wx(um), wy(DOOR.v0) + dH * .62, -1.6); scene.add(inside);
  inside.material.map = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 80, 2, 32, 80, 70); gr.addColorStop(0, '#4a2610'); gr.addColorStop(.6, '#1a0d06'); gr.addColorStop(1, '#0b0604'); g.fillStyle = gr; g.fillRect(0, 0, 64, 128); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; })(); inside.material.color = C('#ffffff');
  const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const glow = (col, s, x, y, z) => { const sp = new T.Sprite(new T.SpriteMaterial({ map: soft, color: col, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 })); sp.scale.set(s, s, 1); sp.position.set(x, y, z); scene.add(sp); return sp; };
  const doorGlow = glow(0xffa860, dW * 4.2, wx(um), wy(DOOR.v0) + dH * .55, -.4);
  const spill = new T.Mesh(new T.PlaneGeometry(dW * 2.6, 3.2), new T.MeshBasicMaterial({ map: soft, color: 0xffa860, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }));
  spill.rotation.x = -Math.PI / 2; spill.position.set(wx(um), .02, 1.5);
  const lamps = [[.66, .30], [.803, .30]].map(([u, v]) => glow(0xffc27a, .9, wx(u), wy(v), .25));

  /* ---- the cottage in 3D, so the drone can fly all the way round ---- */
  const N = D.night, shade = (c, k) => C(c).multiplyScalar(k * (1 - N * .62));
  const canvasTex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
  const wallTex = (wins) => canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#ece5d8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 205 + Math.random() * 40 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 16},.25)`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 2 + Math.random() * 4); }
    g.fillStyle = 'rgba(60,55,50,.25)'; g.fillRect(0, h - 26, w, 26);
    wins.forEach(([x, y, ww, hh]) => { const X = x * w, Y = y * h, WW = ww * w, HH = hh * h; g.fillStyle = '#16120f'; g.fillRect(X - 6, Y - 6, WW + 12, HH + 12); g.fillStyle = '#2a2622'; g.fillRect(X, Y, WW, HH);
      g.strokeStyle = 'rgba(150,140,120,.55)'; g.lineWidth = 1.5; for (let d = -HH; d < WW; d += 16) { g.beginPath(); g.moveTo(X + d, Y); g.lineTo(X + d + HH, Y + HH); g.moveTo(X + d + HH, Y); g.lineTo(X + d, Y + HH); g.stroke(); } });
  });
  const slateTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#2e2c2e'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 24; r++) for (let c = 0; c < 18; c++) { const v = 38 + Math.random() * 26 | 0; g.fillStyle = `rgb(${v},${v - 1},${v + 3})`; g.fillRect(c * 29 + (r % 2) * 14, r * 22, 27, 20); } }, [4, 2]);
  const lit = (map, col, side) => new T.MeshBasicMaterial({ map, color: col, side: side || T.FrontSide });
  const B = { x0: -5.2, x1: 7.5, y1: 5.15, z0: -5.9, z1: -.12, ridge: 8.45 }, zc = (B.z0 + B.z1) / 2;
  const house = new T.Group(); scene.add(house); const frontParts = [];
  const quad = (pts, uvs, mat) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts.flat(), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs.flat(), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); const m = new T.Mesh(g, mat); house.add(m); return m; };
  // front wall carries the photo itself, for the moments the relief fades at an angle
  const pu = x => x / W + .5, pv = y => y / H;
  frontParts.push(quad([[B.x0, 0, B.z1], [B.x1, 0, B.z1], [B.x1, B.y1, B.z1], [B.x0, B.y1, B.z1]], [[pu(B.x0), 0], [pu(B.x1), 0], [pu(B.x1), pv(B.y1)], [pu(B.x0), pv(B.y1)]], lit(tFacade, shade('#ffffff', 1))));
  quad([[B.x1, 0, B.z0], [B.x0, 0, B.z0], [B.x0, B.y1, B.z0], [B.x1, B.y1, B.z0]], [[0, 0], [1, 0], [1, 1], [0, 1]], lit(wallTex([[.12, .2, .1, .3], [.36, .2, .1, .3], [.62, .2, .1, .3], [.12, .6, .09, .28], [.5, .58, .16, .32], [.8, .55, .09, .33]]), shade('#ffffff', .82)));
  [[B.x1, -1], [B.x0, 1]].forEach(([x, sgn]) => quad([[x, 0, sgn > 0 ? B.z0 : B.z1], [x, 0, sgn > 0 ? B.z1 : B.z0], [x, B.y1, sgn > 0 ? B.z1 : B.z0], [x, B.y1, sgn > 0 ? B.z0 : B.z1]], [[0, 0], [1, 0], [1, 1], [0, 1]], lit(wallTex([[.3, .25, .14, .32], [.62, .6, .1, .26]]), shade('#ffffff', .7))));
  // gable ends and the slate roof
  [B.x0, B.x1].forEach((x, i) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([x, B.y1, B.z0, x, B.y1, B.z1, x, B.ridge, zc], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, .5, 1], 2)); const m = new T.Mesh(g, lit(wallTex([[.45, .25, .1, .3]]), shade('#ffffff', i ? .68 : .74), T.DoubleSide)); house.add(m); });
  const ov = .35;
  frontParts.push(quad([[B.x0 - ov, B.y1 - .2, B.z1 + .45], [B.x1 + ov, B.y1 - .2, B.z1 + .45], [B.x1 + ov, B.ridge + .05, zc], [B.x0 - ov, B.ridge + .05, zc]], [[0, 0], [1, 0], [1, 1], [0, 1]], lit(slateTex, shade('#ffffff', .95), T.DoubleSide)));
  quad([[B.x1 + ov, B.y1 - .2, B.z0 - .45], [B.x0 - ov, B.y1 - .2, B.z0 - .45], [B.x0 - ov, B.ridge + .05, zc], [B.x1 + ov, B.ridge + .05, zc]], [[0, 0], [1, 0], [1, 1], [0, 1]], lit(slateTex, shade('#ffffff', .72), T.DoubleSide));
  // the lower wing on the left, and the chimneys
  const box = (w, h, d, x, y, z, col) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: col })); m.position.set(x, y, z); house.add(m); return m; };
  box(4.4, 3.3, 4.6, -7.45, 1.65, -3.1, shade('#e6dfd2', .8));
  const wingRoof = new T.Mesh(new T.CylinderGeometry(.01, 2.9, 4.8, 4, 1), new T.MeshBasicMaterial({ map: slateTex, color: shade('#ffffff', .85) })); wingRoof.rotation.set(0, Math.PI / 4, 0); wingRoof.scale.set(1.05, .32, 1.1); wingRoof.position.set(-7.45, 4.05, -3.1); house.add(wingRoof);
  const chimneys = [[1.36, 9.6], [-4.35, 9.4]].map(([x, top]) => box(.95, top - B.ridge + .6, 1, x, (top + B.ridge - .6) / 2, zc, shade('#d9d2c6', .85)));
  // pavement, road, neighbours, lamp posts
  const flat = (w, d, x, z, y, col) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ color: col })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m); return m; };
  [[-30, 12, 5.8, '#ebe2d0'], [31, 13, 6.4, '#f1ece3'], [-46, 11, 5.2, '#d9cbb3'], [47, 12, 5.6, '#e4dccd']].forEach(([x, w, h, c]) => { const m = box(w, h, 7, x, h / 2, -4.2, shade(c, .78)); house.remove(m); scene.add(m);
    const r = new T.Mesh(new T.CylinderGeometry(.01, w * .74, 7.4, 4, 1), new T.MeshBasicMaterial({ map: slateTex, color: shade('#ffffff', .7) })); r.rotation.y = Math.PI / 4; r.scale.set(1, .22, .62); r.position.set(x, h + .8, -4.2); scene.add(r); });
  const post = x => { const m = new T.Mesh(new T.CylinderGeometry(.07, .09, 4.2, 8), new T.MeshBasicMaterial({ color: shade('#1a1816', 1) })); m.position.set(x, 2.1, 3); scene.add(m); return m; };
  [-7.2, 10.2].forEach(post);

  /* ---- decorations ---- */
  const bulbs = [];
  const bulb = (x, y, z, col) => { const sp = new T.Sprite(new T.SpriteMaterial({ map: soft, color: col, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); sp.scale.set(.32, .32, 1); sp.position.set(x, y, z); sp.userData.ph = Math.random() * 6; scene.add(sp); bulbs.push(sp); return sp; };
  for (let i = 0; i <= 34; i++) { const t = i / 34, x = B.x0 + .1 + t * (B.x1 - B.x0 - .2); bulb(x, B.y1 - .32 - Math.sin(t * Math.PI * 9) ** 2 * .22, .52, i % 2 ? 0xffd49a : 0xffb46a); }
  for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; bulb(wx(um) - Math.cos(a) * dW * .62, wy(DOOR.v1) + .1 + Math.sin(a) * .5, .45, 0xffe1b0); }
  [-7.2, 10.2].forEach(x => { bulbs.push(glow(0xffcf8a, 1.4, x, 4.3, 3)); });
  // planters either side of the door
  [wx(DOOR.u0) - .55, wx(DOOR.u1) + .55].forEach(x => {
    const pl = new T.Mesh(new T.BoxGeometry(.8, .55, .55), new T.MeshBasicMaterial({ color: shade('#3a2617', 1) })); pl.position.set(x, .28, .55); scene.add(pl);
    for (let i = 0; i < 16; i++) { const f = new T.Mesh(new T.SphereGeometry(.09 + Math.random() * .05, 8, 6), new T.MeshBasicMaterial({ color: shade(['#c0392b', '#f3e7d0', '#8e44ad', '#e67e22', '#2f6d3a', '#2f6d3a'][i % 6], 1) })); f.position.set(x + (Math.random() - .5) * .62, .6 + Math.random() * .22, .55 + (Math.random() - .5) * .36); scene.add(f); }
  });
  // a Christmas wreath on the door until Boxing Day
  const mo = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', month: 'numeric' }).format(new Date()), dd = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric' }).format(new Date());
  if (mo === 12 && dd <= 26 || mo === 11 && dd >= 20) {
    const wr = new T.Group(); wr.add(new T.Mesh(new T.TorusGeometry(.26, .09, 10, 28), new T.MeshBasicMaterial({ color: C('#0c2a16') })));
    for (let i = 0; i < 8; i++) { const b = new T.Mesh(new T.SphereGeometry(.035, 6, 4), new T.MeshBasicMaterial({ color: 0xc0392b })); const a = i / 8 * Math.PI * 2; b.position.set(Math.cos(a) * .27, Math.sin(a) * .27, .07); wr.add(b); }
    const bow = new T.Mesh(new T.SphereGeometry(.08, 8, 6), new T.MeshBasicMaterial({ color: 0xa8231a })); bow.scale.set(1.6, .8, .6); bow.position.set(0, -.27, .08); wr.add(bow);
    wr.position.set(-dW / 4, dH * .22, .05); rightLeaf.children[0].add(wr); wr.position.set(0, dH * .22, .05);
  }
  // smoke from the chimney
  const smokeT = [1, 2, 3].map(i => L.load(`img/fx/smoke${i}.png`));
  const smoke = []; for (let i = 0; i < 7; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: smokeT[i % 3], color: shade('#f2eee8', 1.1), transparent: true, depthWrite: false, opacity: 0 })); sp.userData = { t: i / 7 }; scene.add(sp); smoke.push(sp); }
  chimneys.forEach(c => frontParts.push(c)); frontParts.forEach(m => { m.material.transparent = true; });
  const C0 = chimneys[0].position;

  /* clouds: thick around the camera's starting height, thin and high in the sky later */
  const cloudTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 26; i++) { const x = 30 + Math.random() * 196, y = 40 + Math.random() * 50, r = 18 + Math.random() * 34, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } return new T.CanvasTexture(c); })();
  const cloudCol = C('#ffffff').lerp(C('#f3b98a'), D.gold * .6).lerp(C('#3a405c'), D.night);
  const clouds = [];
  for (let i = 0; i < 22; i++) { const low = i < 13, sp = new T.Sprite(new T.SpriteMaterial({ map: cloudTex, color: cloudCol, transparent: true, depthWrite: false, fog: false, opacity: low ? .9 : .5 }));
    const s = low ? 18 + Math.random() * 16 : 26 + Math.random() * 20; sp.scale.set(s, s * .5, 1);
    sp.position.set((Math.random() - .5) * (low ? 46 : 120), low ? 18 + Math.random() * 14 : 22 + Math.random() * 18, low ? 6 + Math.random() * 30 : -40 - Math.random() * 60);
    sp.userData = { v: .3 + Math.random() * .6, low }; scene.add(sp); clouds.push(sp); }

  /* gulls */
  const gullTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d'); g.strokeStyle = 'rgba(30,28,32,.9)'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(4, 18); g.quadraticCurveTo(18, 4, 32, 18); g.quadraticCurveTo(46, 4, 60, 18); g.stroke(); return new T.CanvasTexture(c); })();
  const gulls = D.night > .6 ? [] : [0, 1, 2].map(i => { const sp = new T.Sprite(new T.SpriteMaterial({ map: gullTex, transparent: true, depthWrite: false, fog: false })); sp.scale.set(.9 - i * .2, .45 - i * .1, 1); sp.userData = { y: 8 + i * 1.3, z: -2 - i * 4, sp: .9 + i * .3, ph: i * 7, h: .45 - i * .1 }; scene.add(sp); return sp; });

  /* the bottom of the shot melts into the page below (multiplies colour and alpha) */
  const melt = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true,
    blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.SrcAlphaFactor,
    vertexShader: 'varying float y;void main(){y=position.y*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'varying float y;void main(){gl_FragColor=vec4(0.,0.,0.,smoothstep(0.,.22,y));}' }));
  melt.frustumCulled = false; melt.renderOrder = 999; scene.add(melt);

  /* camera: from the clouds to the full front view */
  function endPose() {
    const a = cam.aspect, tv = Math.tan(T.MathUtils.degToRad(cam.fov / 2));
    const zW = (W * .48) / (tv * a), zH = (H * .53) / tv, z = a >= 1 ? Math.min(zW, zH) : zH * .95;
    if (a < 1) return { pos: new T.Vector3(wx(um) * .85, 3.4, zH * (a < .8 ? .95 : 1.05)), look: new T.Vector3(wx(um) * .85, a < .8 ? -.2 : 1.1, 0) };
    return { pos: new T.Vector3(.4, H * .47, z), look: new T.Vector3(.4, H * .45, 0) };
  }
  const P = [new T.Vector3(-7, 34, 30), new T.Vector3(8, 22, 34), new T.Vector3(5, 9, 24)];
  const bez = (a, b, c, d, t) => { const u = 1 - t; return a.clone().multiplyScalar(u * u * u).add(b.clone().multiplyScalar(3 * u * u * t)).add(c.clone().multiplyScalar(3 * u * t * t)).add(d.clone().multiplyScalar(t * t * t)); };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function size() { const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; R.setPixelRatio(Math.min(devicePixelRatio, small ? 1.25 : 1.6)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  new ResizeObserver(size).observe(cv); size();

  const veil = document.createElement('div'); veil.className = 'cloudveil'; veil.setAttribute('aria-hidden', 'true'); cv.after(veil);
  let mx = 0, my = 0, gust = 0;
  let yaw = 0, yawT = 0, dragging = false, dx0 = 0, lastDrag = 0;
  const hero = cv.parentElement;
  hero.addEventListener('pointerdown', e => { if (e.target.closest('a,button')) return; dragging = true; dx0 = e.clientX; lastDrag = performance.now(); });
  addEventListener('pointermove', e => { if (!dragging) return; yawT = Math.max(-1.4, Math.min(1.4, yawT - (e.clientX - dx0) / innerWidth * 2.4)); dx0 = e.clientX; lastDrag = performance.now(); }, { passive: true });
  addEventListener('pointerup', () => { dragging = false; lastDrag = performance.now(); });
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });
  cv.parentElement.addEventListener('pointerdown', () => { gust = 1; }, { passive: true });

  const FLY = 12, OPEN = 2.6; let t0 = 0, began = false, vis = true, running = false, last = 0, clock = 0;
  const replay = document.createElement('button'); replay.className = 'replay'; replay.textContent = 'Replay the flight';
  const hint = document.createElement('p'); hint.className = 'drag-hint'; hint.textContent = 'Drag to look around the cottage'; cv.parentElement.appendChild(hint); replay.hidden = true;
  replay.onclick = () => { t0 = performance.now(); document.documentElement.classList.remove('arrived'); replay.hidden = true; };
  cv.parentElement.appendChild(replay);
  function begin() { began = true; t0 = performance.now() - (rm ? (FLY + OPEN) * 1000 : 0); document.documentElement.classList.add('fly-ready'); loop(); }
  new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) loop(); }).observe(cv);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });
  function loop() { if (running || !began || document.hidden) return; running = true; last = performance.now(); requestAnimationFrame(tick); }
  const look = new T.Vector3(), start = new T.Vector3(0, 1, 6);
  function tick(now) {
    const dt = Math.min((now - last) / 1000, .05); last = now; clock += rm ? 0 : dt; U.uT.value = clock;
    const s = (now - t0) / 1000, k = ease(Math.min(1, s / FLY)), E = endPose();
    const CEN = new T.Vector3(1.2, 3.2, zc), th = -Math.PI * 2 * (1 - k), rr = 30 + (E.pos.z - zc - 30) * k, hh = 22 + (E.pos.y - 22) * k;
    const orbit = new T.Vector3(CEN.x + rr * Math.sin(th), hh, CEN.z + rr * Math.cos(th)), land = Math.min(1, Math.max(0, (k - .86) / .14));
    cam.position.copy(orbit.lerp(E.pos, land * land * (3 - 2 * land)));
    look.copy(CEN).lerp(E.look, Math.min(1, Math.max(0, (k - .7) / .3)));
    if (k >= 1) { yaw += (yawT - yaw) * Math.min(1, dt * 4); if (!dragging && performance.now() - lastDrag > 2500) yawT *= Math.pow(.2, dt);
      const rel = cam.position.clone().sub(CEN).applyAxisAngle(new T.Vector3(0, 1, 0), yaw); cam.position.copy(CEN).add(rel);
      const rl = look.clone().sub(CEN).applyAxisAngle(new T.Vector3(0, 1, 0), yaw); look.copy(CEN).add(rl); }
    { const dx = cam.position.x - CEN.x, dz = cam.position.z - CEN.z, ct = dz / Math.max(.001, Math.hypot(dx, dz)); U.uFront.value = Math.min(1, Math.max(0, (ct - .62) / .26)); frontParts.forEach(m => { m.material.opacity = 1 - U.uFront.value; m.visible = U.uFront.value < .99; }); }
    if (k >= 1 && !dragging && Math.abs(yaw) < .05) { // arrived: breathe, sway with the pointer
      cam.position.x += Math.sin(clock * .25) * .12 + mx * 1.1; cam.position.y += Math.sin(clock * .33) * .06 - my * .5;
      look.x += mx * .4;
    }
    cam.lookAt(look);
    const o = ease(Math.min(1, Math.max(0, (s - FLY + .3) / OPEN))); U.uOpen.value = o;
    leftLeaf.rotation.y = -o * 1.85; rightLeaf.rotation.y = o * 1.85;
    doorGlow.material.opacity = o * .07 * (.92 + .08 * Math.sin(clock * 6)); spill.material.opacity = o * (.35 + D.night * .3);
    lamps.forEach((l, i) => { l.material.opacity = (.35 + D.night * .55 + D.gold * .2) * (.85 + .15 * Math.sin(clock * 5 + i * 2)); });
    if (o > .35 && !document.documentElement.classList.contains('arrived')) { document.documentElement.classList.add('arrived'); replay.hidden = rm; }
    clouds.forEach(c => { c.position.x += c.userData.v * dt * (c.userData.low ? 1.4 : .5); if (c.position.x > 70) c.position.x = -70; c.material.opacity = c.userData.low ? .75 * Math.min(1, Math.max(0, (cam.position.y - 17) / 5)) : .45; });
    gulls.forEach(g => { const u = g.userData, x = ((clock * u.sp + u.ph) % 30) - 15; g.position.set(x, u.y + Math.sin(clock * .7 + u.ph) * .4, u.z); g.scale.y = u.h * (.55 + .45 * Math.abs(Math.sin(clock * 4 + u.ph))); });
    veil.style.opacity = Math.min(1, Math.max(0, (cam.position.y - 18) / 4)).toFixed(3); veil.style.setProperty('--cx', (clock * 18 % 400) + 'px');
    bulbs.forEach(b => { b.material.opacity = (.55 + N * .45 + D.gold * .2) * (.7 + .3 * Math.sin(clock * 3 + b.userData.ph * 3)); });
    smoke.forEach(sp => { const u = sp.userData; u.t = (u.t + dt * .09) % 1; const q = u.t; sp.position.set(C0.x + q * 1.6 + Math.sin(clock * .6 + q * 5) * .25, C0.y + .9 + q * 4.2, C0.z + q * .6); const z = .8 + q * 3.2; sp.scale.set(z * .7, z * 1.2, 1); sp.material.opacity = Math.sin(q * Math.PI) * .35; });
    gust *= Math.pow(.3, dt); U.uGust.value = gust;
    R.render(scene, cam);
    if (vis && !document.hidden) requestAnimationFrame(tick); else running = false;
  }
})();
