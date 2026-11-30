/* Living photographs: curtains and plants in the restaurant photos sway gently,
   and a breeze follows the visitor's finger or cursor across them.
   Each photo has a mask (img/<name>-mask.png): red = curtain (hangs from the top),
   green = plant (rooted at the bottom). The original <img> stays for search engines,
   screen readers and as the fallback. */
(function () {
  'use strict';
  const T = window.THREE; if (!T) return;
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const FS = `precision highp float;varying vec2 vUv;uniform sampler2D uTex,uMask;uniform float uTime,uCalm;uniform vec4 uCover;uniform vec3 uGust;uniform vec2 uAspect;
    void main(){
      vec2 uv=vUv*uCover.xy+uCover.zw;
      vec4 m=texture2D(uMask,uv);
      vec2 d=(vUv-uGust.xy)*uAspect;float g=uGust.z*exp(-dot(d,d)/.045);
      float wind=.55+.45*sin(uTime*.31)+.25*sin(uTime*.77+1.3);
      float top=1.-uv.y;
      // curtains: fixed at the rail, swinging more towards the hem
      float hang=smoothstep(.02,.45,top);
      float cx=(sin(uTime*1.05+uv.y*9.+uv.x*4.)*.0045*wind+sin(uTime*2.4+uv.y*21.)*.0013)*hang*(1.+g*7.);
      // plants: rooted low, leaves moving more at the top and edges
      float lift=.35+.65*uv.y;
      float px=(sin(uTime*1.6+uv.x*14.+uv.y*9.)*.0032*wind+sin(uTime*3.1+uv.y*25.)*.001)*lift*(1.+g*9.);
      float py=sin(uTime*1.3+uv.x*11.)*.0014*lift*(1.+g*5.);
      vec2 off=vec2(cx*m.r+px*m.g,py*m.g)*uCalm;
      vec3 c=texture2D(uTex,uv+off).rgb;
      gl_FragColor=vec4(c*vec3(1.01,.96,.88)*.93,1.);  // same warm grade as the other photos
    }`;

  function live(img) {
    const fig = img.closest('figure'); if (!fig || fig.querySelector('canvas.livephoto')) return;
    const name = img.dataset.live, cv = document.createElement('canvas'); cv.className = 'livephoto'; cv.setAttribute('aria-hidden', 'true');
    let R; try { R = new T.WebGLRenderer({ canvas: cv, antialias: false, alpha: false }); } catch (e) { return; }
    R.outputEncoding = T.sRGBEncoding;
    const L = new T.TextureLoader(), U = {
      uTex: { value: null }, uMask: { value: null }, uTime: { value: 0 }, uCalm: { value: rm ? 0 : 1 },
      uCover: { value: new T.Vector4(1, 1, 0, 0) }, uGust: { value: new T.Vector3(.5, .5, 0) }, uAspect: { value: new T.Vector2(1, 1) }
    };
    const scene = new T.Scene(), cam = new T.Camera();
    scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS })));
    let iw = 1, ih = 1, ready = 0;
    const done = () => { if (++ready === 2) { fig.insertBefore(cv, img.nextSibling); fig.classList.add('is-live'); size(); start(); } };
    L.load(img.currentSrc || img.src, t => { t.encoding = T.sRGBEncoding; t.minFilter = T.LinearFilter; t.generateMipmaps = false; iw = t.image.width; ih = t.image.height; U.uTex.value = t; done(); });
    L.load(`img/${name}-mask.png`, t => { t.minFilter = T.LinearFilter; t.generateMipmaps = false; U.uMask.value = t; done(); }, undefined, () => {});
    function size() {
      const w = fig.clientWidth, h = fig.clientHeight; if (!w || !h) return;
      R.setPixelRatio(Math.min(devicePixelRatio, window.ICT && window.ICT.lite ? 1.25 : 2)); R.setSize(w, h, false);
      const fa = w / h, ia = iw / ih; // object-fit: cover
      if (fa > ia) U.uCover.value.set(1, ia / fa, 0, (1 - ia / fa) / 2); else U.uCover.value.set(fa / ia, 1, (1 - fa / ia) / 2, 0);
      U.uAspect.value.set(fa, 1);
    }
    new ResizeObserver(size).observe(fig);
    let gx = .5, gy = .5, gs = 0, lx = null, ly = null;
    const move = e => {
      const r = fig.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height;
      const sp = lx === null ? .4 : Math.min(1.2, Math.hypot(x - lx, y - ly) * 14); lx = x; ly = y;
      gx += (x - gx) * .5; gy += (y - gy) * .5; gs = Math.min(1.4, gs + sp * .5 + (e.pointerType === 'touch' ? .25 : 0));
    };
    fig.addEventListener('pointermove', move, { passive: true });
    fig.addEventListener('pointerdown', e => { move(e); gs = Math.min(1.5, gs + .6); }, { passive: true });
    fig.addEventListener('pointerleave', () => { lx = ly = null; });
    let vis = false, running = false, last = 0, t = Math.random() * 20;
    function start() { new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }, { rootMargin: '80px' }).observe(fig); }
    function tick(now) {
      const dt = Math.min((now - last) / 1000, .05); last = now; if (!rm) t += dt;
      gs *= Math.pow(.25, dt); U.uTime.value = t; U.uGust.value.set(gx, gy, gs);
      R.render(scene, cam);
      if (vis && !document.hidden && !rm) requestAnimationFrame(tick); else running = false;
    }
  }
  const go = () => document.querySelectorAll('img[data-live]').forEach(i => i.complete ? live(i) : i.addEventListener('load', () => live(i), { once: true }));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
