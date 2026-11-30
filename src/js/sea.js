/* By the sea: a live three.js seascape behind the whole site, held at the same golden
   sunset as the opening shot: sunset clouds, the Downs in silhouette, boats and gulls.
   Move the pointer to turn the view; tap the closing section to drop a ripple. */
(function () {
  'use strict';
  const T = window.THREE, box = document.getElementById('final'); if (!T || !box) return;
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 760, lite = !!(window.ICT && window.ICT.lite);
  const cv = document.createElement('canvas'); cv.className = 'sea'; cv.setAttribute('aria-hidden', 'true');
  cv.className = 'sea seabg'; document.body.insertBefore(cv, document.body.firstChild);
  let R; try { R = new T.WebGLRenderer({ canvas: cv, antialias: !small, alpha: false, powerPreference: 'high-performance' }); } catch (e) { cv.remove(); return; }
  box.classList.add('has-sea'); document.documentElement.classList.add('sea-on');
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .1, 400);
  const C = (h) => new T.Color(h);

  /* time of day in Shoreham: 0 night .. 1 midday, with a warm band around sunset */
  function sky() {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false, month: 'numeric' }).formatToParts(new Date());
    const g = t => +p.find(x => x.type === t).value, h = g('hour') + g('minute') / 60, mo = g('month');
    const dom = new Date().getUTCDate();
    // day length in Shoreham (hours) at mid-month, and local solar noon (BST adds an hour)
    const L = [8.3, 9.9, 11.8, 13.7, 15.4, 16.3, 15.9, 14.4, 12.5, 10.6, 8.8, 7.9], i = mo - 1, j = dom < 15 ? (i + 11) % 12 : (i + 1) % 12;
    const f = Math.abs(dom - 15) / 30, len = L[i] * (1 - f) + L[j] * f, noon = (mo >= 4 && mo <= 10) ? 12.95 : 11.9;
    const rise = noon - len / 2, set = noon + len / 2;
    const e = Math.sin(Math.PI * (h - rise) / (set - rise)); // sun elevation proxy, <0 at night
    return { h, e, rise, set };
  }
  const U = {
    uTime: { value: 0 }, uSun: { value: new T.Vector3(0, .2, -1) }, uSunCol: { value: new T.Color() },
    uTop: { value: new T.Color() }, uHor: { value: new T.Color() }, uDeep: { value: new T.Color() },
    uNight: { value: 0 }, uRip: { value: [new T.Vector3(0, 0, -99), new T.Vector3(0, 0, -99), new T.Vector3(0, 0, -99), new T.Vector3(0, 0, -99)] }
  };
  const SKYFN = `
    vec3 skyCol(vec3 d){
      float y=clamp(d.y,-.05,1.);
      vec3 c=mix(uHor,uTop,pow(max(y,0.),.55));
      float s=max(dot(d,normalize(uSun)),0.);
      c=mix(c,uSunCol,clamp(pow(s,8.)*.35+pow(s,64.)*.55,0.,1.));
      c=mix(c,vec3(1.,.98,.94)*max(uSunCol.r,.8),smoothstep(.9985,.9992,s));
      return min(c,vec3(1.));
    }`;
  /* sky dome */
  const skyMat = new T.ShaderMaterial({ uniforms: U, side: T.BackSide, depthWrite: false, vertexShader: `varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 uSun,uSunCol,uTop,uHor;uniform float uNight,uTime;varying vec3 vD;${SKYFN}
      float hash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5),b=fract(sin(dot(i+vec2(1,0),vec2(12.9,78.2)))*43758.5),c=fract(sin(dot(i+vec2(0,1),vec2(12.9,78.2)))*43758.5),e=fract(sin(dot(i+vec2(1,1),vec2(12.9,78.2)))*43758.5);return mix(mix(a,b,f.x),mix(c,e,f.x),f.y);}
      float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<${lite ? 3 : 5};i++){v+=a*n2(p);p*=2.03;a*=.5;}return v;}
      void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);
        float az=atan(d.x,-d.z);float sunAz=atan(uSun.x,-uSun.z);float toward=exp(-pow(az-sunAz,2.)*1.6);
        // sunset clouds, lit gold towards the sun and rose further away
        float cl=fbm(vec2(az*4.+uTime*.006,d.y*16.));float band=smoothstep(.015,.09,d.y)*smoothstep(.5,.16,d.y);
        vec3 ccol=mix(vec3(.93,.55,.47),vec3(1.,.78,.5),toward)*mix(.85,1.08,cl);c=mix(c,ccol,smoothstep(.5,.78,cl)*band*.8);
        // the Downs in silhouette, the far range paler in the haze
        float h1=.05+.022*sin(az*2.3+1.3)+.012*sin(az*5.7+.4)+.005*sin(az*13.);float h2=.032+.016*sin(az*3.1-.6)+.008*sin(az*8.9+2.);
        if(d.y<h1&&d.y>-.02)c=mix(vec3(.43,.36,.47),uHor,.42);if(d.y<h2&&d.y>-.02)c=mix(vec3(.33,.27,.37),uHor,.22);
        if(uNight>0.){vec3 q=floor(d*320.);float st=step(.9975,hash(q))*smoothstep(.02,.35,d.y);c+=vec3(st)*uNight*(.6+.4*sin(uTime*2.+hash(q)*40.));}
        gl_FragColor=vec4(c,1.);}` });
  scene.add(new T.Mesh(new T.SphereGeometry(200, 32, 16), skyMat));

  /* the sea */
  const seg = small ? 110 : 200;
  const geo = new T.PlaneGeometry(260, 300, seg, Math.round(seg * 1.2)); geo.rotateX(-Math.PI / 2);
  const seaMat = new T.ShaderMaterial({ uniforms: U, vertexShader: `uniform float uTime;uniform vec3 uRip[4];varying vec3 vW;varying float vH;
      float wv(vec2 p,vec2 d,float f,float a,float s){return a*sin(dot(p,d)*f+uTime*s);}
      float H(vec2 p){float h=wv(p,normalize(vec2(1.,.3)),.18,.55,1.1)+wv(p,normalize(vec2(-.4,1.)),.27,.32,1.6)+wv(p,normalize(vec2(.7,-.6)),.55,.12,2.3)+wv(p,normalize(vec2(-1.,-.2)),1.1,.05,3.1);
        for(int i=0;i<4;i++){float t=uTime-uRip[i].z;if(t>0.&&t<6.){float r=length(p-uRip[i].xy);h+=.55*sin(r*1.6-t*5.)*exp(-r*.18)*exp(-t*.7)*smoothstep(t*4.5+2.,t*4.5,r);}}
        return h;}
      void main(){vec3 p=position;p.y=H(p.xz);vH=p.y;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float uTime,uNight;uniform vec3 uSun,uSunCol,uTop,uHor,uDeep,uRip[4];varying vec3 vW;varying float vH;${SKYFN}
      float wv(vec2 p,vec2 d,float f,float a,float s){return a*sin(dot(p,d)*f+uTime*s);}
      float H(vec2 p){float h=wv(p,normalize(vec2(1.,.3)),.18,.55,1.1)+wv(p,normalize(vec2(-.4,1.)),.27,.32,1.6)+wv(p,normalize(vec2(.7,-.6)),.55,.12,2.3)+wv(p,normalize(vec2(-1.,-.2)),1.1,.05,3.1)+wv(p,normalize(vec2(.2,1.)),2.3,.02,4.2);
        for(int i=0;i<4;i++){float t=uTime-uRip[i].z;if(t>0.&&t<6.){float r=length(p-uRip[i].xy);h+=.55*sin(r*1.6-t*5.)*exp(-r*.18)*exp(-t*.7)*smoothstep(t*4.5+2.,t*4.5,r);}}
        return h;}
      void main(){float e=.08;vec2 p=vW.xz;vec3 n=normalize(vec3(H(p-vec2(e,0.))-H(p+vec2(e,0.)),2.*e,H(p-vec2(0.,e))-H(p+vec2(0.,e))));
        vec3 v=normalize(cameraPosition-vW);float fr=.04+.96*pow(1.-max(dot(n,v),0.),5.);
        vec3 r=reflect(-v,n);r.y=abs(r.y);vec3 refl=skyCol(r);
        vec3 body=mix(uDeep,uDeep*1.8+vec3(.0,.04,.05),clamp(vH*.6+.4,0.,1.));
        vec3 c=mix(body,refl,clamp(fr,0.,1.));
        float g=pow(max(dot(r,normalize(uSun)),0.),900.)*6.+pow(max(dot(r,normalize(uSun)),0.),90.)*.5;c+=uSunCol*g;
        c+=vec3(1.)*smoothstep(.55,.95,vH)*.12;
        if(uNight>.5){float lights=smoothstep(.0,.002,.002-abs(r.y-.012))*step(.6,fract(sin(floor(r.x*90.)*12.9)*43758.5));c+=vec3(1.,.72,.4)*lights*.25*uNight;}
        float d=length(vW-cameraPosition);c=mix(c,uHor,smoothstep(60.,190.,d));
        gl_FragColor=vec4(c,1.);}` });
  scene.add(new T.Mesh(geo, seaMat));

  /* sailing boats against the sunset, and gulls passing */
  const boats = [[-26, -120, 1.3], [18, -150, 1], [44, -105, .85], [-60, -175, 1.5], [70, -200, 1.4]].map(([x, z, sc], i) => {
    const b = new T.Group(); const hm = new T.MeshBasicMaterial({ color: C('#2a2430') });
    const hull = new T.Mesh(new T.BoxGeometry(5, .9, 1.6), hm); hull.position.y = .3; b.add(hull);
    const mast = new T.Mesh(new T.CylinderGeometry(.06, .06, 7.5), hm); mast.position.set(.3, 4, 0); b.add(mast);
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute([.4, 1.1, 0, .4, 7.6, 0, 3.4, 1.1, 0, .2, 1.1, 0, .2, 6, 0, -2.2, 1.1, 0], 3));
    b.add(new T.Mesh(sg, new T.MeshBasicMaterial({ color: C(i % 2 ? '#e9b48f' : '#f3cba6'), side: T.DoubleSide })));
    b.scale.setScalar(sc); b.position.set(x, 0, z); b.rotation.y = i % 2 ? .5 : -.4; b.userData = { x, ph: i * 1.7 }; scene.add(b); return b; });
  const gullTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d'); g.strokeStyle = 'rgba(40,30,38,.85)'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(4, 18); g.quadraticCurveTo(18, 4, 32, 18); g.quadraticCurveTo(46, 4, 60, 18); g.stroke(); return new T.CanvasTexture(c); })();
  const gulls = [0, 1, 2, 3].map(i => { const sp = new T.Sprite(new T.SpriteMaterial({ map: gullTex, transparent: true, depthWrite: false })); sp.userData = { y: 9 + i * 2.2, dz: 26 + i * 9, v: 1.6 + i * .5, ph: i * 13, h: .6 - i * .08 }; sp.scale.set(1.2 - i * .15, .6, 1); scene.add(sp); return sp; });

  /* colours for the time of day */
  function setSky() {
    const night = 0, gold = 1; // the same golden hour as the opening shot, all the way down the page
    let top = C('#46557c'), hor = C('#f2b277'), deep = C('#1d2c42'), sunCol = C('#ffa25a'), elev = .055;
    if (false) { top = C('#1f4f86').lerp(C('#2a2350'), gold * .9); hor = C('#9fc4dc').lerp(C('#f08a4b'), gold); deep = C('#0b2a3a').lerp(C('#20140f'), gold * .6); sunCol = C('#fff3dd').lerp(C('#ff9a4a'), gold); }
    U.uTop.value.copy(top); U.uHor.value.copy(hor); U.uDeep.value.copy(deep); U.uSunCol.value.copy(sunCol); U.uNight.value = night;
    U.uSun.value.set(innerWidth < 760 ? .12 : .42, elev, -1).normalize(); // low over the sea, to the right, as in the opening
    box.dataset.sky = night ? 'night' : gold > .35 ? 'golden' : 'day';
    const lab = box.querySelector('.sky-note'); if (lab) lab.textContent = night ? 'Live: tonight’s sky over Shoreham' : gold > .35 ? 'Golden hour over Shoreham' : 'Live: the sky over Shoreham right now';
  }
  setSky(); setInterval(setSky, 60000);

  /* camera, pointer and ripples */
  let yaw = 0, pitch = 0, ty = 0, tp = 0, rip = 0;
  function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(lite ? .5 : Math.min(devicePixelRatio, 1) * .85); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener('resize', size); size();
  addEventListener('pointermove', e => { ty = (e.clientX / innerWidth - .5) * -.35; tp = (e.clientY / innerHeight - .5) * .08; }, { passive: true });
  document.addEventListener('pointerleave', () => { ty = tp = 0; });
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3();
  box.addEventListener('pointerdown', e => {
    if (e.target.closest('a,button')) return;
    ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: -(e.clientY / innerHeight * 2 - 1) }, cam);
    if (ray.ray.intersectPlane(plane, hit)) { U.uRip.value[rip % 4].set(hit.x, hit.z, U.uTime.value); rip++; }
  });

  let vis = false, running = false, last = performance.now(), t = 0, skip = 0, lastScroll = 0, camZ = 40, camX = 0;
  addEventListener('scroll', () => { lastScroll = performance.now(); }, { passive: true });
  const stage = document.getElementById('stage');
  const check = () => { const st = stage ? stage.getBoundingClientRect() : null; const v = !(st && st.bottom > innerHeight + 2) && !document.hidden; cv.style.opacity = v ? '' : '0'; if (v && !vis) { vis = true; if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } } vis = v; };
  addEventListener('scroll', check, { passive: true }); document.addEventListener('visibilitychange', check); check();
  function tick(now) {
    // phones: half frame rate, and no drawing at all while a finger is scrolling the page
    if (lite && ((skip ^= 1) || now - lastScroll < 160)) { if (vis && !rm) requestAnimationFrame(tick); else running = false; return; }
    const dt = Math.min((now - last) / 1000, .05); last = now; if (!rm) t += dt; U.uTime.value = t;
    yaw += (ty - yaw) * .04; pitch += (tp - pitch) * .04;
    const max = document.documentElement.scrollHeight - innerHeight, pg = max > 0 ? scrollY / max : 0;
    const along = pg * 70, end = Math.max(0, (pg - .9) / .1);
    camZ += (40 - along - camZ) * (lite ? .08 : 1); camX += (Math.sin(pg * 6) * 1.5 - camX) * (lite ? .08 : 1); // glide, rather than jump, after a pause
    cam.position.set(Math.sin(t * .07) * .6 + camX, 3.4 + Math.sin(t * .4) * .12 - end * .9, camZ);
    cam.rotation.set(-.06 + pitch, yaw, Math.sin(t * .3) * .006, 'YXZ');
    boats.forEach(b => { const u = b.userData; b.position.y = Math.sin(t * 1.1 + u.ph) * .3; b.rotation.z = Math.sin(t * .9 + u.ph) * .06; b.position.x = u.x + Math.sin(t * .05 + u.ph) * 6; });
    gulls.forEach(g => { const u = g.userData; g.position.set(((t * u.v + u.ph) % 80) - 40 + cam.position.x, u.y + Math.sin(t * .7 + u.ph) * .5, cam.position.z - u.dz); g.scale.y = u.h * (.5 + .5 * Math.abs(Math.sin(t * 4 + u.ph))); });
    R.render(scene, cam);
    if (vis && !document.hidden && !rm) requestAnimationFrame(tick); else running = false;
  }
  if (rm) requestAnimationFrame(tick);
})();
