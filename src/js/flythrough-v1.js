/* Opening scene: a drone-style flight to the cottage on Shoreham High Street, through
   the front door and into the dining room. Built from two photographs with depth maps
   (img/*-depth.png): near things move more than far things as the camera travels, so it
   reads like footage rather than a zooming picture. Scroll flies the camera; the pointer
   sways it a little. Finished with letterbox bars, film grain and a warm grade. */
(function () {
  'use strict';
  const cv = document.getElementById('gl'), T = window.THREE, ICT = window.ICT = window.ICT || {};
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 760;
  const fail = () => document.documentElement.classList.add('no-gl');
  if (!cv || !T) return fail();
  let R; try { R = new T.WebGLRenderer({ canvas: cv, antialias: false, alpha: true, premultipliedAlpha: true }); R.setClearColor(0x000000, 0); } catch (e) { return fail(); }
  R.outputEncoding = T.sRGBEncoding;
  const L = new T.TextureLoader(), tex = (src, color) => { const t = L.load(src, () => { loaded++; if (loaded === 4) begin(); }); if (color) t.encoding = T.sRGBEncoding; t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t; };
  let loaded = 0;
  const U = {
    tA: { value: tex('img/exterior.jpg', true) }, dA: { value: tex('img/exterior-depth.png') },
    tB: { value: tex('img/window-table.jpg', true) }, dB: { value: tex('img/window-table-depth.png') },
    aA: { value: 733 / 452 }, aB: { value: 599 / 797 }, uRes: { value: new T.Vector2(1, 1) },
    uP: { value: 0 }, uT: { value: 0 }, uIntro: { value: rm ? 1 : 0 }, uM: { value: new T.Vector2() }, uNight: { value: 0 }, uGlow: { value: 1 }
  };
  const FS = `precision highp float;
    uniform sampler2D tA,dA,tB,dB;uniform float aA,aB,uP,uT,uIntro,uNight,uGlow;uniform vec2 uRes,uM;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    vec2 cover(vec2 q,float ia){float sa=uRes.x/uRes.y;return vec2(.5)+(q-.5)*vec2(min(1.,sa/ia),min(1.,ia/sa));}
    // one camera pass over a photo with depth: focus point, zoom, sway, dolly parallax
    vec3 shot(sampler2D t,sampler2D d,float ia,vec2 q,vec2 f,float zoom,vec2 sway,float dolly,float dofAt){
      vec2 uv=f+(cover(q,ia)-.5)/zoom;
      for(int i=0;i<2;i++){float z=texture2D(d,uv).r;uv=f+(uv-f)*(1.-(z-.45)*dolly)+sway*(z-.45);}
      uv=clamp(uv,.002,.998);
      float z=texture2D(d,uv).r,blur=clamp(abs(z-dofAt)*2.2-.12,0.,1.)*.0045;
      vec3 c=texture2D(t,uv).rgb*.36;
      c+=texture2D(t,uv+vec2(blur,0.)).rgb*.16+texture2D(t,uv-vec2(blur,0.)).rgb*.16+texture2D(t,uv+vec2(0.,blur)).rgb*.16+texture2D(t,uv-vec2(0.,blur)).rgb*.16;
      return c;}
    void main(){
      vec2 q=gl_FragCoord.xy/uRes;float intro=uIntro*uIntro*(3.-2.*uIntro);
      float a=clamp(uP/.6,0.,1.),ea=a*a*(3.-2.*a);
      vec2 door=vec2(.565,.29);
      // exterior: descend from above, then glide to the front door
      float sa=uRes.x/uRes.y;vec2 st=sa<1.?vec2(.6,.36+.1*(1.-intro)):vec2(.5,.52+.16*(1.-intro));
      vec2 fA=mix(st,door,smoothstep(.0,.85,ea));
      float zA=mix(1.05-.03*(1.-intro),3.0,pow(ea,1.5));
      vec2 sw=vec2(sin(uT*.13)*.012+uM.x*.03+ea*.04,cos(uT*.11)*.008+uM.y*.02);
      vec3 cA=shot(tA,dA,aA,q,fA,zA,sw*.7,.07+ea*.22,mix(.45,.5,ea));
      // warm light from the doorway as we arrive (stronger at night)
      vec2 dq=(q-.5)*vec2(uRes.x/uRes.y,1.);cA+=vec3(1.,.62,.3)*exp(-dot(dq,dq)*mix(30.,6.,ea))*ea*(.25+.45*uNight)*uGlow;
      // interior: drift past the window table
      float b=clamp((uP-.6)/.4,0.,1.),eb=b*b*(3.-2.*b);
      vec2 fB=mix(vec2(.42,.6),vec2(.6,.47),eb);
      vec3 cB=shot(tB,dB,aB,q,fB,mix(1.45,1.12,eb),sw*.45+vec2(eb*.012,0.),.08,mix(.7,.45,eb));
      // through the doorway: iris closes on the door, opens on the room
      float r=length(dq);
      float shut=smoothstep(.48,.6,uP),open=smoothstep(.6,.74,uP);
      float iris=mix(1.4,.0,shut);vec3 c=cA*smoothstep(iris,iris-.25,r);
      c=mix(c,cB*smoothstep(mix(0.,1.5,open),mix(0.,1.5,open)-.35,r),step(.6,uP));
      // grade: warm evening, cooler at night, vignette, grain, letterbox
      c=pow(c,vec3(1.06))*mix(vec3(1.07,1.,.88),vec3(.82,.86,1.02),uNight*.55);
      c*=1.-.55*smoothstep(.45,1.05,length((q-.5)*vec2(1.15,1.)));
      c+=(hash(q*uRes+fract(uT*7.))-.5)*.05;
      float bar=.055*intro;c*=step(q.y,1.-bar);
      float fadeA=smoothstep(0.,.24,q.y);  // melt into the page below
      gl_FragColor=vec4(c*fadeA,fadeA);}`;
  const scene = new T.Scene(), cam = new T.Camera();
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: U, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FS })));
  function size() { const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; const pr = Math.min(devicePixelRatio, small ? 1.25 : 1.5); R.setPixelRatio(pr); R.setSize(w, h, false); U.uRes.value.set(w * pr, h * pr); }
  new ResizeObserver(size).observe(cv); size();

  /* scroll flies the camera through the opening stage */
  const stage = document.getElementById('stage'); let target = 0, p = 0;
  const onScroll = () => { if (!stage) return; const r = stage.getBoundingClientRect(), span = r.height - innerHeight; target = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0; };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  let mx = 0, my = 0;
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });

  let vis = true, running = false, last = 0, t0 = 0, began = false;
  function begin() { began = true; t0 = performance.now(); document.documentElement.classList.add('fly-ready'); loop(); }
  new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) loop(); }).observe(cv);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });
  function loop() { if (running || !began || document.hidden) return; running = true; last = performance.now(); requestAnimationFrame(tick); }
  function tick(now) {
    const dt = Math.min((now - last) / 1000, .05); last = now;
    if (!rm) { U.uT.value += dt; U.uIntro.value = Math.min(1, (now - t0) / 4200); }
    p += (target - p) * (rm ? 1 : Math.min(1, dt * 4)); U.uP.value = p;
    const m = U.uM.value; m.x += (mx - m.x) * .05; m.y += (-my - m.y) * .05;
    const mood = ICT.mood || {}; U.uNight.value += ((mood.night ? 1 : 0) - U.uNight.value) * .05; U.uGlow.value = mood.glow == null ? 1 : .6 + .4 * mood.glow;
    R.render(scene, cam);
    if (vis && !document.hidden && (!rm || Math.abs(target - p) > .001)) requestAnimationFrame(tick); else running = false;
  }
  if (rm) addEventListener('scroll', loop, { passive: true });
})();
