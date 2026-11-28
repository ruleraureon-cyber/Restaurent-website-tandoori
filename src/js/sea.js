/* By the sea: a live three.js seascape behind the closing section.
   The sky follows the real time in Shoreham (day, golden hour, dusk, night with moon and
   harbour lights). Move the pointer to turn the view; tap to drop a ripple. */
(function () {
  'use strict';
  const T = window.THREE, box = document.getElementById('final'); if (!T || !box) return;
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 760;
  const cv = document.createElement('canvas'); cv.className = 'sea'; cv.setAttribute('aria-hidden', 'true');
  cv.className = 'sea seabg'; document.body.insertBefore(cv, document.body.firstChild);
  let R; try { R = new T.WebGLRenderer({ canvas: cv, antialias: !small, alpha: false, powerPreference: 'high-performance' }); } catch (e) { cv.remove(); return; }
  box.classList.add('has-sea'); document.documentElement.classList.add('sea-on');
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .1, 400);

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
      void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);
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

  /* colours for the time of day */
  const C = (h) => new T.Color(h);
  function setSky() {
    const { e } = sky(); const night = e < -.05 ? 1 : 0;
    const gold = 1 - Math.min(1, Math.abs(e) / .45); // near sunrise/sunset
    let top, hor, deep, sunCol, elev = Math.max(e, -.2) * .55 + .03;
    if (e < -.05) { top = C('#060b1c'); hor = C('#1d2440'); deep = C('#03070f'); sunCol = C('#c9d4ff').multiplyScalar(.55); elev = .22; } // the moon
    else { top = C('#1f4f86').lerp(C('#2a2350'), gold * .9); hor = C('#9fc4dc').lerp(C('#f08a4b'), gold); deep = C('#0b2a3a').lerp(C('#20140f'), gold * .6); sunCol = C('#fff3dd').lerp(C('#ff9a4a'), gold); }
    U.uTop.value.copy(top); U.uHor.value.copy(hor); U.uDeep.value.copy(deep); U.uSunCol.value.copy(sunCol); U.uNight.value = night;
    U.uSun.value.set(innerWidth < 760 ? -.06 : -.25, elev, -1).normalize();
    box.dataset.sky = night ? 'night' : gold > .35 ? 'golden' : 'day';
    const lab = box.querySelector('.sky-note'); if (lab) lab.textContent = night ? 'Live: tonight’s sky over Shoreham' : gold > .35 ? 'Live: golden hour over Shoreham' : 'Live: the sky over Shoreham right now';
  }
  setSky(); setInterval(setSky, 60000);

  /* camera, pointer and ripples */
  let yaw = 0, pitch = 0, ty = 0, tp = 0, rip = 0;
  function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(small ? .6 : Math.min(devicePixelRatio, 1) * .85); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener('resize', size); size();
  addEventListener('pointermove', e => { ty = (e.clientX / innerWidth - .5) * -.35; tp = (e.clientY / innerHeight - .5) * .08; }, { passive: true });
  document.addEventListener('pointerleave', () => { ty = tp = 0; });
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3();
  box.addEventListener('pointerdown', e => {
    if (e.target.closest('a,button')) return;
    ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: -(e.clientY / innerHeight * 2 - 1) }, cam);
    if (ray.ray.intersectPlane(plane, hit)) { U.uRip.value[rip % 4].set(hit.x, hit.z, U.uTime.value); rip++; }
  });

  let vis = false, running = false, last = performance.now(), t = 0, skip = 0;
  const stage = document.getElementById('stage');
  const check = () => { const st = stage ? stage.getBoundingClientRect() : null; const v = !(st && st.bottom > innerHeight * .98) && !document.hidden; cv.style.opacity = v ? '' : '0'; if (v && !vis) { vis = true; if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } } vis = v; };
  addEventListener('scroll', check, { passive: true }); document.addEventListener('visibilitychange', check); check();
  function tick(now) {
    if (small && (skip ^= 1)) { if (vis && !rm) requestAnimationFrame(tick); else running = false; return; }
    const dt = Math.min((now - last) / 1000, .05); last = now; if (!rm) t += dt; U.uTime.value = t;
    yaw += (ty - yaw) * .04; pitch += (tp - pitch) * .04;
    const max = document.documentElement.scrollHeight - innerHeight, pg = max > 0 ? scrollY / max : 0;
    const along = pg * 70, end = Math.max(0, (pg - .9) / .1);
    cam.position.set(Math.sin(t * .07) * .6 + Math.sin(pg * 6) * 1.5, 3.4 + Math.sin(t * .4) * .12 - end * .9, 40 - along);
    cam.rotation.set(-.06 + pitch, yaw, Math.sin(t * .3) * .006, 'YXZ');
    R.render(scene, cam);
    if (vis && !document.hidden && !rm) requestAnimationFrame(tick); else running = false;
  }
  if (rm) requestAnimationFrame(tick);
})();
