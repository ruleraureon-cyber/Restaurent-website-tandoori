/* Opening scene: a drone shot of the cottage on Shoreham's seafront.
   The camera glides in from above the street, with the sea, the shingle, beach huts, boats,
   a lighthouse and the Downs behind, settles on the front door, and the doors swing open.
   The shot ends there: no view inside, the page moves straight on to the next section.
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
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, .1, 2000);
  const W = 16, H = W * 900 / 1600; // the photo's proportions in world units
  const DOOR = { u0: .626, u1: .738, v0: .079, v1: .318 }, ABOARD = [.691, .158]; // the A-board's left edge and top, as photo fractions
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
  const C = h => new T.Color(h).convertSRGBToLinear(); // colours are written in sRGB, the renderer works in linear
  const skyTop = C('#050916');
  const skyHor = C('#1c2946');
  const SUN = new T.Vector3(.27, .15, -.95).normalize(); // the moon: over the sea, just right of the cottage
  scene.fog = new T.Fog(C('#111a2e'), 60, 420);

  /* sky dome: a soft English-coast sky, brighter towards a low winter sun over the sea */
  const skyU = { top: { value: skyTop }, hor: { value: skyHor }, sun: { value: SUN }, uT: { value: 0 } };
  scene.add(new T.Mesh(new T.SphereGeometry(900, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    uniforms: skyU,
    vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,hor,sun;uniform float uT;varying vec3 v;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,45.1)))*43758.5);}void main(){float y=max(v.y,0.);vec3 c=mix(hor,top,pow(y,.42));float s=max(dot(v,sun),0.);c+=vec3(.5,.6,.82)*(pow(s,10.)*.3+pow(s,90.)*.45);vec3 q=floor(v*340.);float st=step(.9965,h(q))*smoothstep(.04,.3,v.y);c+=vec3(.92,.95,1.)*st*(.45+.55*sin(uT*(1.5+h(q+1.)*3.)+h(q)*40.));c=mix(c,hor*.9,smoothstep(.0,-.08,v.y));gl_FragColor=linearToOutputTexel(vec4(c,1.));}' })));

  /* textures */
  const L = new T.TextureLoader(); let pending = 4;
  const tex = (src, color) => { const t = L.load(src, () => { if (--pending === 0) begin(); }, undefined, () => { if (--pending === 0) begin(); }); if (color) t.encoding = T.sRGBEncoding; t.anisotropy = 16; return t; };
  const HD = !(small || ICT.lite); // 3200x1800 on large screens, 1600x900 on phones and tablets
  const tFacade = tex(HD ? 'img/exterior-hd.jpg' : 'img/exterior.jpg', true), tDepth = tex('img/exterior-depth.png'), tFx = tex('img/exterior-fx.png'), tMatte = tex('img/exterior-matte.png');

  /* the cottage, in relief */
  const U = { map: { value: tFacade }, dep: { value: tDepth }, fx: { value: tFx }, uT: { value: 0 }, uOpen: { value: 0 }, uNight: { value: D.night }, uGold: { value: D.gold }, uGust: { value: 0 }, uFront: { value: 1 }, matte: { value: tMatte }, haze: { value: C('#1a2540') } };
  const facade = new T.Mesh(new T.PlaneGeometry(W, H, small ? 160 : 260, small ? 100 : 160), new T.ShaderMaterial({ uniforms: U, transparent: true,
    vertexShader: `uniform sampler2D dep;varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec3 p=position;float d=texture2D(dep,uv).r;p.z+=(d-.42)*1.5*smoothstep(.05,.3,d);vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform sampler2D map,dep,fx,matte;uniform vec3 haze;uniform float uT,uOpen,uNight,uGold,uGust,uFront;varying vec2 vUv;varying vec3 vW;
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5),b=fract(sin(dot(i+vec2(1,0),vec2(12.9,78.2)))*43758.5),c=fract(sin(dot(i+vec2(0,1),vec2(12.9,78.2)))*43758.5),e=fract(sin(dot(i+vec2(1,1),vec2(12.9,78.2)))*43758.5);return mix(mix(a,b,f.x),mix(c,e,f.x),f.y);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
      void main(){vec2 uv=vUv;
        if(uOpen>.02&&uv.x>${DOOR.u0}&&uv.x<${DOOR.u1}&&uv.y>${DOOR.v0}&&uv.y<${DOOR.v1}&&!(uv.x>${ABOARD[0]}&&uv.y<${ABOARD[1]}))discard; // the A-board stays out on the pavement
        vec4 m=texture2D(fx,uv);float lift=.35+.65*smoothstep(.3,.7,uv.y);
        uv+=vec2(sin(uT*1.5+uv.y*14.)*.0035+sin(uT*3.1+uv.x*30.)*.001,sin(uT*1.2+uv.x*12.)*.0015)*m.g*lift*(1.+uGust*3.);
        float d=texture2D(dep,uv).r;float mt=texture2D(matte,vUv).r;if(mt<.004)discard;
        vec3 c=texture2D(map,uv).rgb;
        { vec2 e=vec2(1./${HD ? 3200 : 1600}.,0.);vec3 bl=(texture2D(map,uv+e.xy).rgb+texture2D(map,uv-e.xy).rgb+texture2D(map,uv+e.yx*1.778).rgb+texture2D(map,uv-e.yx*1.778).rgb)*.25;c=max(c+(c-bl)*.55,0.); } // a light unsharp mask
        
        float fl=.85+.15*sin(uT*7.+h(floor(uv*40.))*30.)*sin(uT*2.3+h(floor(uv*20.))*9.);
        
        if(vUv.y<.035)discard;
        // light it like the rest of the coast: low sun from the left, drifting cloud shadows, glints on the leaded glass
        float fl2=.5+.5*sin(uT*5.3+h(floor(vUv*24.))*40.)*sin(uT*2.1+h(floor(vUv*12.))*20.);c*=1.+m.r*(.1*fl2-.03);c+=m.r*vec3(.06,.03,0.)*fl2;
        // moonlight: the walls, roof and chimneys take the cool night light, brighter on the side facing the moon;
        // anything that gives off its own warm light (lit windows, lanterns, the glow inside the doors) stays warm
        { vec3 sm=texture2D(map,uv,4.5).rgb; float slum=dot(sm,vec3(.3,.59,.11)); // a soft, blurred look at the light, so the grade never goes blotchy
          float spill=smoothstep(.3,.62,sm.r-sm.b)*smoothstep(.12,.45,slum);            // lantern and window light falling on the walls
          float lit=smoothstep(.55,.85,c.r-c.b)*smoothstep(.3,.7,dot(c,vec3(.3,.59,.11))); // the lamps and lit glass themselves
          float own=clamp(max(lit,spill*.7),0.,1.); // (the glass map also covers lamp-lit wall, so it's left out here)
          vec3 moon=c*vec3(.3,.37,.56)*(.8+.34*smoothstep(.15,1.,vUv.x))+vec3(.008,.013,.03);
          c=mix(moon,c*1.04,own); }
        c=mix(c,haze,.04);
        float a=mt*smoothstep(0.,.03,vUv.x)*smoothstep(1.,.985,vUv.x)*smoothstep(.035,.078,vUv.y)*uFront;
        gl_FragColor=linearToOutputTexel(vec4(c,a));}` }));
  facade.position.y = H / 2; scene.add(facade);

  const canvasTexEarly = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.wrapS = T.RepeatWrapping; return t; };
  /* the street in front, fading into the haze */
  const roadTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#6b6765'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5000; i++) { const v = 80 + Math.random() * 60 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 8},.35)`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(100, 100); t.encoding = T.sRGBEncoding; return t; })();
  /* the High Street: a paved footway, kerbs, tarmac with its markings, and street lamps */
  const streetTex = canvasTexEarly(1024, 1024, (g, w, h) => {
    g.fillStyle = '#5b5955'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const v = 70 + Math.random() * 50 | 0; g.fillStyle = `rgba(${v},${v - 2},${v - 5},.45)`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.5, 1 + Math.random() * 2.5); }
    // footway slabs nearest the cottage (top of the texture), kerb, then the road
    const fw = h * .2; g.fillStyle = '#77716c'; g.fillRect(0, 0, w, fw);
    g.strokeStyle = 'rgba(60,56,52,.55)'; g.lineWidth = 2; for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, fw); g.stroke(); } for (let y = 0; y < fw; y += 52) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let i = 0; i < 5000; i++) { const v = 90 + Math.random() * 40 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 10},.35)`; g.fillRect(Math.random() * w, Math.random() * fw, 2, 2); }
    g.fillStyle = '#8a847a'; g.fillRect(0, fw, w, 10); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, fw + 10, w, 4);
    g.fillStyle = '#d9b545'; g.fillRect(0, fw + 30, w, 7); g.fillRect(0, fw + 44, w, 7); // double yellow lines
    g.fillStyle = '#e8e6e0'; for (let x = 0; x < w; x += 160) g.fillRect(x, h * .62, 90, 9); // the centre line
  });
  streetTex.repeat.set(10, 1); streetTex.wrapT = T.ClampToEdgeWrapping;
  const ground = new T.Mesh(new T.PlaneGeometry(240, 18), new T.MeshBasicMaterial({ map: streetTex, color: C('#7b8096') }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.02, 7.2); scene.add(ground); // the footway runs under the cottage's front
  const far = new T.Mesh(new T.PlaneGeometry(480, 240), new T.MeshBasicMaterial({ map: roadTex, color: C('#3d4152') }));
  far.rotation.x = -Math.PI / 2; far.position.set(0, -.03, 135); scene.add(far); // meets the street at z=15, no gap
  roadTex.repeat.set(60, 15);
  const promTex = canvasTexEarly(512, 256, (g, w, h) => { g.fillStyle = '#c9c1b4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 170 + Math.random() * 50 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 16},.4)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = 'rgba(120,112,100,.4)'; g.lineWidth = 1.5; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } });
  promTex.wrapT = T.RepeatWrapping; promTex.repeat.set(40, 4);
  const behind = new T.Mesh(new T.PlaneGeometry(240, 14.5), new T.MeshBasicMaterial({ map: promTex, color: C('#596079') }));
  behind.rotation.x = -Math.PI / 2; behind.position.set(0, -.03, -15);
  const under = new T.Mesh(new T.PlaneGeometry(240, 6.2), new T.MeshBasicMaterial({ map: roadTex, color: C('#4c5064') })); // the footway carries on under the cottage
  under.rotation.x = -Math.PI / 2; under.position.set(0, -.025, -4.8); scene.add(under); scene.add(behind);

  /* the cottage sits on the street: a soft contact shadow along its foot */
  const foot = new T.Mesh(new T.PlaneGeometry(W * 1.02, 1.6), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x000000,
    alphaMap: canvasTexEarly(8, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#000'); gr.addColorStop(.5, '#444'); gr.addColorStop(1, '#bbb'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), opacity: .5 }));
  foot.material.alphaMap.encoding = T.LinearEncoding; foot.rotation.x = -Math.PI / 2; foot.position.set(0, .015, .75); scene.add(foot);
  /* cloud shadows drifting over the street, the promenade and the beach */
  const CS = { uT: { value: 0 } };
  const cloudShade = new T.Mesh(new T.PlaneGeometry(320, 110), new T.ShaderMaterial({ uniforms: CS, transparent: true, depthWrite: false,
    blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor,
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform float uT;varying vec3 w;float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5),b=fract(sin(dot(i+vec2(1,0),vec2(12.9,78.2)))*43758.5),c=fract(sin(dot(i+vec2(0,1),vec2(12.9,78.2)))*43758.5),e=fract(sin(dot(i+vec2(1,1),vec2(12.9,78.2)))*43758.5);return mix(mix(a,b,f.x),mix(c,e,f.x),f.y);}
      void main(){float cs=n2(w.xz*.07+vec2(uT*.045,uT*.012))*.65+n2(w.xz*.17-vec2(uT*.03,0.))*.35;gl_FragColor=vec4(vec3(1.-.2*smoothstep(.48,.78,cs)),1.);}` }));
  cloudShade.rotation.x = -Math.PI / 2; cloudShade.position.set(0, .03, -15); cloudShade.renderOrder = 2; // kept for daytime looks; not shown at dusk

  /* ---- the seaside: shingle, beach huts, the sea, boats, a lighthouse and the Downs ---- */
  const coast = new T.Group(); scene.add(coast);
  const shingleTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#b9ab95'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 7000; i++) { const v = 140 + Math.random() * 90 | 0; g.fillStyle = `rgba(${v},${v - 10},${v - 26},.55)`; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2.2, .8 + Math.random() * 1.4, Math.random() * 3, 0, 7); g.fill(); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(70, 8); t.encoding = T.sRGBEncoding; return t; })();
  const shingle = new T.Mesh(new T.PlaneGeometry(400, 34, 1, 8), new T.MeshBasicMaterial({ map: shingleTex, color: C('#666c83') }));
  { const a = shingle.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, (a.getY(i) + 17) / 34 * -.9); }
  shingle.rotation.x = -Math.PI / 2; shingle.position.set(0, .02, -39); coast.add(shingle);
  // a promenade rail along the top of the beach
  const rail = new T.Mesh(new T.BoxGeometry(400, .08, .08), new T.MeshBasicMaterial({ color: C('#a7b2cd') })); rail.position.set(0, 1, -22.2); coast.add(rail);
  for (let x = -120; x <= 120; x += 4) { const pst = new T.Mesh(new T.BoxGeometry(.08, 1, .08), rail.material); pst.position.set(x, .5, -22.2); coast.add(pst); }
  // a row of beach huts in seaside colours
  const hutCols = ['#e8b6b0', '#9cc7d6', '#f3e1a0', '#b9d8b4', '#f4f1ea', '#d8a7c7', '#a9bfe6', '#f2c49b'];
  for (let i = 0; i < 26; i++) { const x = -78 + i * 6.2 + (i > 12 ? 10 : 0), col = hutCols[i % hutCols.length], hut = new T.Group();
    const body = new T.Mesh(new T.BoxGeometry(3.2, 2.6, 2.6), new T.MeshBasicMaterial({ color: C(col).multiply(C('#77819e')) })); body.position.y = 1.3; hut.add(body);
    const roof = new T.Mesh(new T.CylinderGeometry(.01, 2.35, 1.1, 4, 1), new T.MeshBasicMaterial({ color: C('#98a3c0') })); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, .84); roof.position.y = 3.15; hut.add(roof);
    const door = new T.Mesh(new T.PlaneGeometry(1.1, 1.8), new T.MeshBasicMaterial({ color: C(col).multiplyScalar(.72) })); door.position.set(0, 1.05, 1.31); hut.add(door);
    hut.position.set(x, 0, -26); coast.add(hut); }
  // the sea, moving, with the sun glittering on it
  const SU = { uT: { value: 0 }, sun: { value: SUN }, deep: { value: C('#07101e') }, shallow: { value: C('#142338') }, haze: { value: C('#1a2540') } };
  const sea = new T.Mesh(new T.PlaneGeometry(1800, 900, small ? 120 : 220, small ? 60 : 110), new T.ShaderMaterial({ uniforms: SU,
    vertexShader: `uniform float uT;varying vec3 wp;varying float wv;void main(){vec3 p=position;vec4 w=modelMatrix*vec4(p,1.);
      float a=sin(w.x*.09+uT*.9)*.22+sin(w.z*.14-uT*1.3)*.28+sin((w.x+w.z)*.05+uT*.6)*.35;w.y+=a*smoothstep(-40.,-90.,w.z)+a*.35;wv=a;wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float uT;uniform vec3 sun,deep,shallow,haze;varying vec3 wp;varying float wv;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 V=normalize(cameraPosition-wp);float d=length(cameraPosition-wp);
        vec2 q=wp.xz*.35;float r=n(q+vec2(uT*.4,uT*.25))*.6+n(q*2.3-vec2(uT*.7,0.))*.4;
        vec3 N=normalize(vec3((r-.5)*.5+wv*.08,1.,(n(q*1.7+uT*.3)-.5)*.5));
        float fr=pow(1.-max(dot(N,V),0.),3.);vec3 c=mix(shallow,deep,smoothstep(-40.,-160.,wp.z));c=mix(c,haze*.92,fr*.55);
        vec3 Rf=reflect(-V,N);float sp=pow(max(dot(Rf,sun),0.),180.)*2.2+pow(max(dot(Rf,sun),0.),18.)*.18;c+=vec3(.86,.9,1.)*sp*1.5;
        float foam=smoothstep(.55,.95,n(vec2(wp.x*.25+uT*.2,uT*.5)))*smoothstep(-50.,-53.5,wp.z)*smoothstep(-60.,-55.,wp.z);c=mix(c,vec3(.95,.97,.96),foam*.75);
        c=mix(c,haze,smoothstep(120.,620.,d));gl_FragColor=linearToOutputTexel(vec4(c,1.));}` }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -.25, -500); coast.add(sea);
  // a shingle breakwater and the lighthouse on it
  const stoneM = new T.MeshBasicMaterial({ color: C('#8e8a80') });
  const groyne = new T.Mesh(new T.BoxGeometry(3, .9, 46), stoneM); groyne.position.set(-62, .2, -74); coast.add(groyne);
  const lh = new T.Group(); lh.position.set(-62, .6, -97); coast.add(lh);
  const tower = new T.Mesh(new T.CylinderGeometry(1.1, 1.6, 11, 20), new T.MeshBasicMaterial({ color: C('#f5f3ee') })); tower.position.y = 5.5; lh.add(tower);
  [2.2, 6.4].forEach(y => { const band = new T.Mesh(new T.CylinderGeometry(1.36 - y * .02, 1.42 - y * .02, 1.5, 20), new T.MeshBasicMaterial({ color: C('#b8352c') })); band.position.y = y; lh.add(band); });
  const lamp = new T.Mesh(new T.CylinderGeometry(.8, .8, 1.3, 16), new T.MeshBasicMaterial({ color: C('#fff1c9') })); lamp.position.y = 11.6; lh.add(lamp);
  const cap = new T.Mesh(new T.ConeGeometry(1.1, 1.2, 16), new T.MeshBasicMaterial({ color: C('#2c2f33') })); cap.position.y = 12.85; lh.add(cap);
  // sailing boats and a fishing boat, bobbing
  const boats = [];
  [[-30, -120, 1.2, '#ffffff'], [24, -165, 1, '#f6efe2'], [70, -110, .9, '#ffffff'], [-95, -190, 1.3, '#fbe9d6'], [118, -240, 1.4, '#ffffff']].forEach(([x, z, sc, sail], i) => {
    const b = new T.Group(); const hull = new T.Mesh(new T.BoxGeometry(5, .9, 1.6), new T.MeshBasicMaterial({ color: C(i % 2 ? '#24384f' : '#7b2f2a') })); hull.position.y = .3; b.add(hull);
    const mast = new T.Mesh(new T.CylinderGeometry(.06, .06, 7.5), new T.MeshBasicMaterial({ color: C('#3a3a3a') })); mast.position.set(.3, 4, 0); b.add(mast);
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute([.4, 1.1, 0, .4, 7.6, 0, 3.4, 1.1, 0, .2, 1.1, 0, .2, 6, 0, -2.2, 1.1, 0], 3));
    b.add(new T.Mesh(sg, new T.MeshBasicMaterial({ color: C(sail), side: T.DoubleSide })));
    b.scale.setScalar(sc); b.position.set(x, 0, z); b.rotation.y = i % 2 ? .5 : -.4; b.userData = { ph: i * 1.7, x }; coast.add(b); boats.push(b); });
  // people strolling along the promenade, one with a dog
  const walkerTex = (coat, legs, hat, step) => canvasTexEarly(64, 160, (g, w, h) => {
    g.fillStyle = legs; const sw = step ? 7 : -7; g.save(); g.translate(32, 104); g.rotate(sw * .03); g.fillRect(-9, 0, 7, 52); g.restore(); g.save(); g.translate(32, 104); g.rotate(-sw * .03); g.fillRect(2, 0, 7, 52); g.restore();
    g.fillStyle = coat; g.beginPath(); g.moveTo(18, 44); g.lineTo(46, 44); g.lineTo(50, 108); g.lineTo(14, 108); g.closePath(); g.fill();
    g.save(); g.translate(18, 50); g.rotate(-sw * .04); g.fillRect(-6, 0, 7, 46); g.restore(); g.save(); g.translate(46, 50); g.rotate(sw * .04); g.fillRect(-1, 0, 7, 46); g.restore();
    g.fillStyle = '#e2b8a0'; g.beginPath(); g.arc(32, 30, 12, 0, 7); g.fill(); if (hat) { g.fillStyle = hat; g.beginPath(); g.arc(32, 26, 13, Math.PI, 0); g.fill(); g.fillRect(17, 24, 30, 4); }
  });
  const walkers = [];
  [['#2f4b6e', '#2a2a2e', '#b33a32', -60, .9, -19.6], ['#8a3b33', '#33302d', null, -20, -1.1, -18.8], ['#d9c9a6', '#3a3a40', '#2e5a3e', 10, .8, -20.2], ['#3c6b5a', '#262628', null, 44, -.9, -19.2], ['#6a4d7a', '#2c2b30', '#e0c25a', -95, 1, -18.6], ['#c7d4dd', '#30343a', null, 78, -.85, -20]].forEach(([coat, legs, hat, x, v, z], i) => {
    const t0 = walkerTex(coat, legs, hat, 0), t1 = walkerTex(coat, legs, hat, 1);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: t0, transparent: true })); sp.scale.set(.72, 1.8, 1); sp.position.set(x, .9, z); sp.userData = { v, x, t0, t1, ph: i * 1.3 }; scene.add(sp); walkers.push(sp);
    if (i === 1) { const dog = new T.Sprite(new T.SpriteMaterial({ map: canvasTexEarly(64, 40, (g) => { g.fillStyle = '#5a3d28'; g.fillRect(10, 12, 38, 14); g.beginPath(); g.arc(50, 12, 8, 0, 7); g.fill(); g.fillRect(12, 24, 5, 14); g.fillRect(40, 24, 5, 14); g.fillRect(4, 10, 8, 4); }), transparent: true }));
      dog.scale.set(.75, .47, 1); dog.position.set(x - .9, .24, z + .1); dog.userData = { v, x: x - .9, ph: 9, dog: true }; scene.add(dog); walkers.push(dog); }
  });

  // the South Downs and the headland, hazy in the distance
  const hillM = c => new T.MeshBasicMaterial({ color: C(c), fog: false }); // dark silhouettes against the night sky
  [[-340, -420, 260, 46, '#0e1424'], [-120, -470, 220, 34, '#151c30'], [260, -440, 300, 52, '#0b101d'], [460, -360, 200, 40, '#182036']].forEach(([x, z, w, h, c]) => {
    const m = new T.Mesh(new T.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), hillM(c)); m.scale.set(w, h, 60); m.position.set(x, -2, z); coast.add(m); });
  const sunGlow = (() => { const sp = new T.Sprite(new T.SpriteMaterial({ map: null, color: 0xfff0d2, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, opacity: .55 })); return sp; })();

  /* the doors: two leaves cut from the photo, hinged at the frame */
  const dz = .34, dW = wx(DOOR.u1) - wx(DOOR.u0), dH = wy(DOOR.v1) - wy(DOOR.v0);
  // the A-board in front of the right-hand door stays on the pavement: cut it out of the swinging leaf
  const boardCut = (() => { const c = document.createElement('canvas'); c.width = 320; c.height = 180; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 180); g.fillStyle = '#000'; g.fillRect(ABOARD[0] * 320, (1 - ABOARD[1]) * 180, 40, 180); return new T.CanvasTexture(c); })();
  function leaf(u0, u1, side) {
    const g = new T.PlaneGeometry(dW / 2, dH), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), DOOR.v0 + uv.getY(i) * (DOOR.v1 - DOOR.v0));
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: tFacade, alphaMap: boardCut, alphaTest: .5, side: T.DoubleSide, color: C('#8792b4') })); // the same moonlight as the walls
    const pivot = new T.Group(); m.position.x = side * dW / 4; pivot.add(m);
    pivot.position.set(side > 0 ? wx(DOOR.u0) : wx(DOOR.u1), wy(DOOR.v0) + dH / 2, dz); scene.add(pivot); return pivot;
  }
  const um = (DOOR.u0 + DOOR.u1) / 2, leftLeaf = leaf(DOOR.u0, um, 1), rightLeaf = leaf(um, DOOR.u1, -1);
  /* behind the open doors: just darkness, nothing of the room */
  const inside = new T.Mesh(new T.PlaneGeometry(dW * 1.04, dH * 1.12), new T.MeshBasicMaterial({ color: C('#060403'), fog: false }));
  inside.position.set(wx(um), wy(DOOR.v0) + dH * .5 - dH * .05, -.08); inside.visible = false; scene.add(inside); // reaches below the threshold so no pavement shows through
  const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const glow = (col, s, x, y, z) => { const sp = new T.Sprite(new T.SpriteMaterial({ map: soft, color: col, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 })); sp.scale.set(s, s, 1); sp.position.set(x, y, z); scene.add(sp); return sp; };
  sunGlow.material.map = soft; sunGlow.material.color.set(0x9fb4e8); sunGlow.material.opacity = .42; sunGlow.scale.set(300, 300, 1); sunGlow.position.copy(SUN).multiplyScalar(700); scene.add(sunGlow);
  // the crescent moon, with faint craters
  { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const disc = g.createRadialGradient(118, 116, 10, 128, 128, 96); disc.addColorStop(0, '#fffaf0'); disc.addColorStop(1, '#e9dfc6'); g.fillStyle = disc; g.beginPath(); g.arc(128, 128, 94, 0, 7); g.fill();
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(190,180,160,${.15 + Math.random() * .2})`; g.beginPath(); g.arc(70 + Math.random() * 100, 70 + Math.random() * 120, 4 + Math.random() * 12, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(172, 104, 96, 0, 7); g.fill();
    const mt = new T.CanvasTexture(c); mt.encoding = T.sRGBEncoding;
    const moon = new T.Sprite(new T.SpriteMaterial({ map: mt, transparent: true, depthWrite: false, fog: false })); moon.scale.set(58, 58, 1); moon.position.copy(SUN).multiplyScalar(690); scene.add(moon); }
  const doorGlow = glow(0xffa860, dW * 4.2, wx(um), wy(DOOR.v0) + dH * .55, -.4);
  const spill = new T.Mesh(new T.PlaneGeometry(dW * 2.6, 3.2), new T.MeshBasicMaterial({ map: soft, color: 0xffa860, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }));
  spill.rotation.x = -Math.PI / 2; spill.position.set(wx(um), .02, 1.5);
  const lamps = [[.2875, .385], [.6075, .33], [.7705, .303]].map(([u, v]) => glow(0xffb45e, 1.1, wx(u), wy(v), .35));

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
  const neighbours = [];
  [[-30, 12, 5.8, '#ebe2d0'], [31, 13, 6.4, '#f1ece3'], [-46, 11, 5.2, '#d9cbb3'], [47, 12, 5.6, '#e4dccd']].forEach(([x, w, h, c]) => { const m = box(w, h, 7, x, h / 2, -4.2, shade(c, .78)); house.remove(m); scene.add(m); neighbours.push(m);
    const r = new T.Mesh(new T.CylinderGeometry(.01, w * .74, 7.4, 4, 1), new T.MeshBasicMaterial({ map: slateTex, color: shade('#ffffff', .7) })); r.rotation.y = Math.PI / 4; r.scale.set(1, .22, .62); r.position.set(x, h + .8, -4.2); scene.add(r); neighbours.push(r); });
  const post0 = x => { const m = new T.Mesh(new T.CylinderGeometry(.07, .09, 4.2, 8), new T.MeshBasicMaterial({ color: shade('#1a1816', 1) })); m.position.set(x, 2.1, 3); scene.add(m); return m; };

  // Victorian-style street lamps along the far side of the street
  [-26, -12, 16, 30].forEach(x => { const pm = new T.MeshBasicMaterial({ color: C('#23262a') });
    const pole = new T.Mesh(new T.CylinderGeometry(.08, .12, 4.4, 10), pm); pole.position.set(x, 2.2, 16.6); scene.add(pole);
    const head = new T.Mesh(new T.CylinderGeometry(.22, .3, .5, 6), new T.MeshBasicMaterial({ color: C('#f3dfae') })); head.position.set(x, 4.6, 16.6); scene.add(head);
    const hat = new T.Mesh(new T.ConeGeometry(.36, .3, 6), pm); hat.position.set(x, 5, 16.6); scene.add(hat);
    const lg = new T.Sprite(new T.SpriteMaterial({ map: soft, color: 0xffb45e, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .8 })); lg.scale.set(2.4, 2.4, 1); lg.position.set(x, 4.6, 16.7); scene.add(lg); });

  /* ---- decorations ---- */
  const bulbs = [];
  const bulb = (x, y, z, col) => { const sp = new T.Sprite(new T.SpriteMaterial({ map: soft, color: col, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); sp.scale.set(.32, .32, 1); sp.position.set(x, y, z); sp.userData.ph = Math.random() * 6; scene.add(sp); bulbs.push(sp); return sp; };
  if (false) for (let i = 0; i <= 34; i++) { const t = i / 34, x = B.x0 + .1 + t * (B.x1 - B.x0 - .2); bulb(x, B.y1 - .32 - Math.sin(t * Math.PI * 9) ** 2 * .22, .52, i % 2 ? 0xffd49a : 0xffb46a); }
  if (false) for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; bulb(wx(um) - Math.cos(a) * dW * .62, wy(DOOR.v1) + .1 + Math.sin(a) * .5, .45, 0xffe1b0); }
  // a Christmas wreath on the door until Boxing Day
  const mo = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', month: 'numeric' }).format(new Date()), dd = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric' }).format(new Date());
  if (mo === 12 && dd <= 26 || mo === 11 && dd >= 20) {
    // a painted wreath: layered fir, pine cones, holly berries and a red velvet bow
    const wreathTex = canvasTexEarly(512, 512, (g, w, h) => {
      const cx = 256, cy = 240, R = 150;
      for (let i = 0; i < 1400; i++) { const a = Math.random() * Math.PI * 2, r = R + (Math.random() - .5) * 80, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, l = 14 + Math.random() * 22, d = a + Math.PI / 2 + (Math.random() - .5) * 1.6;
        const v = Math.random(); g.strokeStyle = v < .3 ? '#0f3a22' : v < .6 ? '#1a5233' : v < .85 ? '#2c6b44' : '#4f8a5c'; g.lineWidth = 3 + Math.random() * 3; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(d) * l, y + Math.sin(d) * l); g.stroke(); }
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + .3, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; g.fillStyle = '#6b4526'; g.beginPath(); g.ellipse(x, y, 11, 17, a, 0, 7); g.fill();
        g.strokeStyle = '#3e2714'; g.lineWidth = 2; for (let k = -12; k < 14; k += 6) { g.beginPath(); g.moveTo(x - 9, y + k * .6); g.lineTo(x + 9, y + k * .6); g.stroke(); } }
      for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, r = R + (Math.random() - .5) * 50, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        const gr = g.createRadialGradient(x - 3, y - 3, 1, x, y, 9); gr.addColorStop(0, '#ff8a7a'); gr.addColorStop(.35, '#d22a22'); gr.addColorStop(1, '#6e0d0b'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
      // the bow
      const bx = cx, by = cy + R - 6, bg = g.createLinearGradient(0, by - 50, 0, by + 70); bg.addColorStop(0, '#e2453a'); bg.addColorStop(.5, '#a61b16'); bg.addColorStop(1, '#5e0a08'); g.fillStyle = bg;
      [-1, 1].forEach(sd => { g.beginPath(); g.moveTo(bx, by); g.bezierCurveTo(bx + sd * 30, by - 70, bx + sd * 110, by - 50, bx + sd * 92, by + 4); g.bezierCurveTo(bx + sd * 70, by + 30, bx + sd * 24, by + 18, bx, by); g.fill();
        g.beginPath(); g.moveTo(bx, by + 6); g.lineTo(bx + sd * 46, by + 110); g.lineTo(bx + sd * 30, by + 104); g.lineTo(bx + sd * 22, by + 118); g.lineTo(bx + sd * 6, by + 14); g.fill(); });
      g.fillStyle = '#7e1210'; g.beginPath(); g.ellipse(bx, by + 2, 20, 16, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,200,190,.35)'; g.beginPath(); g.ellipse(bx - 5, by - 4, 8, 5, -.4, 0, 7); g.fill();
    });
    const wr = new T.Mesh(new T.PlaneGeometry(.78, .78), new T.MeshBasicMaterial({ map: wreathTex, transparent: true, alphaTest: .05, side: T.DoubleSide }));
    rightLeaf.children[0].add(wr); wr.position.set(0, dH * .2, .03);
  }
  // smoke from the chimney
  const smokeT = [1, 2, 3].map(i => L.load(`img/fx/smoke${i}.png`));
  const smoke = []; for (let i = 0; i < 7; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: smokeT[i % 3], color: shade('#f2eee8', 1.1), transparent: true, depthWrite: false, opacity: 0 })); sp.userData = { t: i / 7 }; scene.add(sp); smoke.push(sp); }
  house.traverse(o => { if (o.isMesh && !frontParts.includes(o)) frontParts.push(o); }); neighbours.forEach(o => frontParts.push(o)); frontParts.forEach(m => { m.material.transparent = true; });
  const C0 = new T.Vector3(wx(.523), H - .45, .15); // the brick chimney in the photo
  { const pot = new T.Mesh(new T.CylinderGeometry(.17, .2, .42, 14), new T.MeshBasicMaterial({ color: C('#9a4a2c') })); pot.position.set(wx(.523), H + .2, .15); scene.add(pot);
    const rim = new T.Mesh(new T.CylinderGeometry(.21, .21, .07, 14), new T.MeshBasicMaterial({ color: C('#7c3a22') })); rim.position.set(wx(.523), H + .42, .15); scene.add(rim);
    const capL = new T.Mesh(new T.BoxGeometry(wx(.146) - wx(.068) + .1, .12, .5), new T.MeshBasicMaterial({ color: C('#d9cbb4') })); capL.position.set((wx(.068) + wx(.146)) / 2, H + .04, .05); scene.add(capL); }

  /* clouds: thick around the camera's starting height, thin and high in the sky later */
  const cloudTex = (() => { const W2 = 384, H2 = 192, c = document.createElement('canvas'); c.width = W2; c.height = H2; const g = c.getContext('2d'), img = g.createImageData(W2, H2), d = img.data;
    const rnd = []; for (let i = 0; i < 512; i++) rnd.push(Math.random());
    const hsh = (x, y) => rnd[((x * 73856093) ^ (y * 19349663)) & 511], vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      return (hsh(xi, yi) * (1 - u) + hsh(xi + 1, yi) * u) * (1 - v) + (hsh(xi, yi + 1) * (1 - u) + hsh(xi + 1, yi + 1) * u) * v; };
    const fbm = (x, y) => { let a = .5, t = 0; for (let o = 0; o < 5; o++) { t += a * vn(x, y); x *= 2.03; y *= 2.03; a *= .5; } return t; };
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      const nx = x / W2, ny = y / H2, shape = Math.sin(Math.PI * nx) * Math.pow(Math.sin(Math.PI * Math.min(1, ny * 1.15)), .8);   // a soft billowing mass
      const n = fbm(nx * 6, ny * 4.5), dens = Math.max(0, Math.min(1, (n * shape - .26) * 3.2));
      const lit = Math.max(0, Math.min(1, fbm(nx * 6, (ny - .05) * 4.5) - n + .55 - ny * .5));                              // brighter on the moon-facing tops
      const r = 34 + lit * 170, gg = 44 + lit * 168, b = 76 + lit * 170, i4 = (y * W2 + x) * 4;
      d[i4] = r; d[i4 + 1] = gg; d[i4 + 2] = b; d[i4 + 3] = dens * 235; }
    g.putImageData(img, 0, 0); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; })();
  const cloudCol = new T.Color(1, 1, 1); // the moonlight is painted into the clouds
  const clouds = [];
  for (let i = 0; i < 26; i++) { const low = i < 17, sp = new T.Sprite(new T.SpriteMaterial({ map: cloudTex, color: cloudCol, transparent: true, depthWrite: false, fog: false, opacity: low ? .9 : .5 }));
    const s = low ? 150 + Math.random() * 110 : 130 + Math.random() * 90; sp.scale.set(s, s * .46, 1);
    sp.position.set((Math.random() - .5) * 820, low ? 28 + Math.random() * 50 : 120 + Math.random() * 90, -360 - Math.random() * 400);
    sp.userData = { v: .3 + Math.random() * .6, low }; scene.add(sp); clouds.push(sp); }

  /* gulls */
  const gullTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d'); g.strokeStyle = 'rgba(52,56,62,.85)'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(4, 18); g.quadraticCurveTo(18, 4, 32, 18); g.quadraticCurveTo(46, 4, 60, 18); g.stroke(); return new T.CanvasTexture(c); })();
  const swanTex = [0, 1, 2].map(f => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    const wing = [-46, -8, 34][f]; // up, level, down
    const body = g.createLinearGradient(0, 50, 0, 90); body.addColorStop(0, '#ffffff'); body.addColorStop(1, '#c9d0e2');
    g.fillStyle = body; g.beginPath(); g.ellipse(132, 70, 46, 15, -.04, 0, 7); g.fill();                           // body
    g.strokeStyle = '#f4f6fb'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(92, 66); g.quadraticCurveTo(52, 58, 30, 64); g.stroke(); // long neck, stretched forward
    g.fillStyle = '#f7f8fc'; g.beginPath(); g.ellipse(27, 64, 9, 6.5, 0, 0, 7); g.fill();                             // head
    g.fillStyle = '#e07a3a'; g.beginPath(); g.moveTo(19, 62); g.lineTo(6, 66); g.lineTo(19, 68); g.closePath(); g.fill(); // beak
    g.fillStyle = '#20242e'; g.beginPath(); g.moveTo(20, 61); g.lineTo(14, 64.5); g.lineTo(20, 66); g.fill();
    const wg = g.createLinearGradient(0, 70 + wing, 0, 70); wg.addColorStop(0, '#ffffff'); wg.addColorStop(1, '#d6dcea'); g.fillStyle = wg;  // wing
    g.beginPath(); g.moveTo(108, 66); g.quadraticCurveTo(140, 70 + wing * 1.05, 214, 66 + wing * 1.35); g.quadraticCurveTo(170, 72 + wing * .4, 160, 70); g.closePath(); g.fill();
    g.fillStyle = '#eef1f8'; g.beginPath(); g.moveTo(176, 70); g.lineTo(206, 64); g.lineTo(200, 76); g.closePath(); g.fill(); // tail
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; });
  const swans = [0, 1, 2, 3, 4].map(i => { const sp = new T.Sprite(new T.SpriteMaterial({ map: swanTex[1], transparent: true, depthWrite: false, fog: false }));
    const sc = 9.5 - i * .9; sp.scale.set(sc, sc * .5, 1); sp.userData = { y: 13.5 + (i % 2) * 2.4 + i * 1.1, z: -24 - i * 5, sp: 2.6 + (i % 3) * .25, off: i * 4, ph: i * 1.3 }; scene.add(sp); return sp; });
  const gulls = [] && [0, 1, 2, 3, 4].map(i => { const sp = new T.Sprite(new T.SpriteMaterial({ map: gullTex, transparent: true, depthWrite: false, fog: false })); sp.scale.set(.9 - i * .1, .45 - i * .06, 1); sp.userData = { y: 9 + i * 1.6, z: -6 - i * 6, sp: .8 + i * .25, ph: i * 7, h: .45 - i * .06 }; scene.add(sp); return sp; });

  /* the bottom of the shot melts into the page below (multiplies colour and alpha) */
  const melt = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true,
    blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.SrcAlphaFactor,
    vertexShader: 'varying float y;void main(){y=position.y*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'varying float y;void main(){gl_FragColor=vec4(0.,0.,0.,smoothstep(0.,.22,y));}' }));
  melt.frustumCulled = false; melt.renderOrder = 999; scene.add(melt);

  /* camera: from the clouds to the full front view */
  const smoother = t => t * t * t * (t * (t * 6 - 15) + 10); // starts and ends with zero speed and zero acceleration
  function fullPose() { // the whole restaurant in frame, whatever the screen shape
    const a = cam.aspect, th = Math.tan(cam.fov * Math.PI / 360), halfW = a < 1 ? 8 : 9.3, halfH = 5.7;
    const d = Math.max(halfW / (th * a), halfH / th), lk = new T.Vector3(.15, 4.3, 0);
    return { pos: new T.Vector3(.15, lk.y + d * .085, d), look: lk };
  }
  // the camera path and the aim path, rebuilt only when the screen shape changes
  const CEN = new T.Vector3(1.2, 3.2, zc); let pathKey = '', pathCache = null;
  function shotPath() {
    const key = cam.aspect.toFixed(3); if (key === pathKey) return pathCache;
    const F = fullPose(), Z = doorPose();
    const cam1 = new T.CatmullRomCurve3([new T.Vector3(F.pos.x - .4, F.pos.y + Math.max(6, F.pos.z * .34), F.pos.z + Math.max(26, F.pos.z * 1.5)), new T.Vector3(F.pos.x - .15, F.pos.y + Math.max(2.5, F.pos.z * .14), F.pos.z + Math.max(9, F.pos.z * .5)), F.pos.clone(), Z.pos.clone()], false, 'centripetal'); // straight in from high over the coast road; further out on tall screens so the sweep feels the same
    const look1 = new T.CatmullRomCurve3([new T.Vector3(F.look.x, F.look.y + .3, -6), new T.Vector3(F.look.x, F.look.y + .1, -2.5), F.look.clone(), Z.look.clone()], false, 'centripetal');
    const L = cam1.getLengths(300), uF = L[200] / L[300]; // the full view is the third of the four points: t = 2/3
    // how close the camera is to what it looks at, along the path; the log of that is how 'zoomed in' it feels
    const N = 600, q = new Float32Array(N + 1); let lo = 0;
    const d0 = cam1.getPointAt(0).distanceTo(look1.getPointAt(0)), d1 = cam1.getPointAt(1).distanceTo(look1.getPointAt(1));
    for (let i = 0; i <= N; i++) { const u = i / N, d = cam1.getPointAt(u).distanceTo(look1.getPointAt(u)); lo = Math.max(lo, Math.log(d0 / d) / Math.log(d0 / d1)); q[i] = lo; }
    q[N] = 1; const qF = q[Math.round(uF * N)];
    pathKey = key; pathCache = { cam: cam1, look: look1, uF, q, N, qF }; return pathCache;
  }
  // time -> position along the path: eases in and out, slows (but never stops) while passing the full view
  const paceQ = t => .78 * t + .22 * smoother(t); // a steady pace, easing softly in and out
  function shotU(t, SH) { // time -> position on the path, so the view closes in at an even rate
    const want = paceQ(t), q = SH.q; let a = 0, b = SH.N;
    while (b - a > 1) { const m = (a + b) >> 1; if (q[m] < want) a = m; else b = m; }
    const f = q[b] > q[a] ? (want - q[a]) / (q[b] - q[a]) : 0; return (a + f) / SH.N;
  }
  function fullAt(SH) { // when (0..1 of the shot) the camera passes the full restaurant view
    let a = 0, b = 1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (paceQ(m) < SH.qF) a = m; else b = m; } return a;
  }
  function doorPose() { // right into the dark doorway
    const dc = new T.Vector3(wx(um), wy(DOOR.v0) + dH * .5, 0);
    return { pos: new T.Vector3(dc.x, dc.y + .2, 3.4), look: new T.Vector3(dc.x, dc.y, -1) }; // the open doorway fills the view
  }
  function endPose() { // close on the front door and its sign
    const a = cam.aspect, x = wx(um);
    if (a < 1) return { pos: new T.Vector3(x, 2.3, a < .8 ? 9.6 : 8.6), look: new T.Vector3(x, a < .8 ? 1.25 : 1.6, 0) };
    return { pos: new T.Vector3(x - .3, 2.6, 7.6), look: new T.Vector3(x - .3, 2.25, 0) };
  }
  const P = [new T.Vector3(-7, 34, 30), new T.Vector3(8, 22, 34), new T.Vector3(5, 9, 24)];
  const bez = (a, b, c, d, t) => { const u = 1 - t; return a.clone().multiplyScalar(u * u * u).add(b.clone().multiplyScalar(3 * u * u * t)).add(c.clone().multiplyScalar(3 * u * t * t)).add(d.clone().multiplyScalar(t * t * t)); };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function size() { const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; R.setPixelRatio(Math.min(devicePixelRatio, ICT.lite ? 1.1 : 1.6)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  new ResizeObserver(size).observe(cv); size();

  const veil = document.createElement('div'); veil.className = 'cloudveil'; veil.setAttribute('aria-hidden', 'true'); cv.after(veil);
  let mx = 0, my = 0, gust = 0;

  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });
  cv.parentElement.addEventListener('pointerdown', () => { gust = 1; }, { passive: true });

  const SHOT = +(new URLSearchParams(location.search).get('shot') || -1); // for reviewing a single moment of the shot
  const SHOT_T = 7.2, T_FULL = .6, OPEN = 1.8, FLY = SHOT_T * T_FULL, HOLD = 0; /* 7.2s in all, at a steady cinematic pace */ let autoEnter = !rm && SHOT < 0, entered = false, scrolled = false, enterAt = 0, enterAmt = 0; let t0 = 0, began = false, vis = true, running = false, last = 0, clock = 0;
  const replay = document.createElement('button'); replay.className = 'replay'; replay.textContent = 'Replay the flight';
 replay.hidden = true;
  replay.onclick = () => { t0 = performance.now(); document.documentElement.classList.remove('arrived'); replay.hidden = true; autoEnter = false; entered = false; enterAmt = 0; };
  // no replay button: the flight plays once
  function begin() { began = true; t0 = performance.now() - (rm ? SHOT_T * fullAt(shotPath()) * 1000 : 0); document.documentElement.classList.add('fly-ready'); if (rm) document.documentElement.classList.add('arrived'); loop(); } // reduced motion: rest on the full view
  new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) loop(); }).observe(cv);
  // play the flight again whenever the visitor comes back up to the opening
  const stageEl = document.getElementById('stage') || cv.parentElement; let away = false, replayAt = 0;
  const easeIO = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  let glideId = 0;
  function glideTo(y, ms) {
    if (ICT.lenis) { ICT.lenis.scrollTo(y, { duration: ms / 1000, easing: easeIO }); return; }
    const from = scrollY, id = ++glideId, t1 = performance.now();
    const stop = () => { glideId++; };
    addEventListener('touchstart', stop, { once: true, passive: true }); addEventListener('wheel', stop, { once: true, passive: true });
    (function step(now) { if (id !== glideId) return; const k = Math.min(1, (now - t1) / ms); scrollTo({ top: from + (y - from) * easeIO(k), behavior: 'instant' }); if (k < 1) requestAnimationFrame(step); })(t1);
  }
  function replayFlight() {
    t0 = replayAt = performance.now(); entered = false; scrolled = false; snapCam = true; autoEnter = !rm && SHOT < 0;
    document.documentElement.classList.remove('arrived');
    cv.style.transition = 'none'; cv.style.opacity = '0'; void cv.offsetWidth; // fade the new take in
    requestAnimationFrame(() => { cv.style.transition = 'opacity 1s ease'; cv.style.opacity = ''; });
    loop();
  }
  addEventListener('scroll', () => {
    if (!began || rm || SHOT >= 0) return; const r = stageEl.getBoundingClientRect();
    if (r.bottom < innerHeight * .1) away = true; // the opening has gone off screen
    else if (away && r.bottom > innerHeight * .35) { away = false; replayFlight(); }
  }, { passive: true });
  // if the visitor scrolls during a replay, let them: don't carry them down the page
  ['wheel', 'touchmove', 'keydown'].forEach(ev => addEventListener(ev, () => { if (replayAt && !entered && performance.now() - replayAt > 1200) autoEnter = false; }, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });
  function loop() { if (running || !began || document.hidden) return; running = true; last = performance.now(); requestAnimationFrame(tick); }
  const look = new T.Vector3(), start = new T.Vector3(0, 1, 6), camF = new T.Vector3(), lookF = new T.Vector3(); let snapCam = true, smx = 0, smy = 0;
  ICT.heroCam = cam; // read-only handle, used for smoothness checks
  function tick(now) {
    const dt = Math.min((now - last) / 1000, .05); last = now; clock += rm ? 0 : dt; U.uT.value = clock;
    // the shot: one continuous move — in from the coast, easing past the whole restaurant, then on into the doorway
    const s = SHOT >= 0 ? SHOT : (now - t0) / 1000, SH = shotPath();
    const u = shotU(Math.min(1, Math.max(0, s / SHOT_T)), SH);
    cam.position.copy(SH.cam.getPointAt(u)); look.copy(SH.look.getPointAt(u));
    const k = u; // kept for anything that asks how far along the shot is
    { const dx = cam.position.x - CEN.x, dz = cam.position.z - CEN.z, ct = dz / Math.max(.001, Math.hypot(dx, dz));
      const el = Math.atan2(cam.position.y - 4, Math.hypot(dx, dz)), ef = 1 - Math.min(1, Math.max(0, (el - .45) / .3));
      U.uFront.value = Math.min(1, Math.max(0, (ct - .62) / .26)) * ef; frontParts.forEach(m => { m.material.opacity = 1 - U.uFront.value; m.visible = U.uFront.value < .99; }); }
    // the doors swing open as the camera eases past the full view
    const o = smoother(Math.min(1, Math.max(0, (s - SHOT_T * fullAt(SH) + .15) / OPEN))); U.uOpen.value = o;
    if (o >= .9 && autoEnter && !entered && scrollY < 40) { entered = true; enterAt = now; }
    if (entered && !scrolled) { scrolled = true; const next = document.getElementById('cuisine'); if (next) glideTo(next.getBoundingClientRect().top + scrollY - 64, 1200); }
    if (snapCam) { camF.copy(cam.position); lookF.copy(look); snapCam = false; }
    else { const g = 1 - Math.exp(-dt * 9); camF.lerp(cam.position, g); lookF.lerp(look, g); }
    cam.position.copy(camF); cam.lookAt(lookF);
    inside.visible = o > .005;
    leftLeaf.rotation.y = o * 1.75; rightLeaf.rotation.y = -o * 1.75; // swing inwards
    doorGlow.material.opacity = o * .03; spill.material.opacity = 0;
    lamps.forEach((l, i) => { l.material.opacity = (.35 + D.night * .55 + D.gold * .2) * (.85 + .15 * Math.sin(clock * 5 + i * 2)); });
    if (o > .35 && !document.documentElement.classList.contains('arrived')) { document.documentElement.classList.add('arrived'); }
    clouds.forEach(c => { c.position.x += c.userData.v * dt * 2; if (c.position.x > 380) c.position.x = -380; c.material.opacity = c.userData.low ? .92 : .45; });
    swans.forEach(w => { const u = w.userData, x = 70 - ((clock * u.sp + u.off * 3) % 140); w.position.set(x, u.y + Math.sin(clock * .5 + u.ph) * .6, u.z);
      const beat = Math.sin(clock * 3.1 + u.ph); w.material.map = swanTex[beat > .45 ? 0 : beat < -.45 ? 2 : 1]; });
    skyU.uT.value = clock;
    gulls.forEach(g => { const u = g.userData, x = ((clock * u.sp + u.ph) % 60) - 30; g.position.set(x, u.y + Math.sin(clock * .7 + u.ph) * .4, u.z); g.scale.y = u.h * (.55 + .45 * Math.abs(Math.sin(clock * 4 + u.ph))); });
    veil.style.opacity = Math.min(1, Math.max(0, (cam.position.y - 27) / 8)).toFixed(3); veil.style.setProperty('--cx', (clock * 18 % 400) + 'px');
    bulbs.forEach(b => { b.material.opacity = (.55 + N * .45 + D.gold * .2) * (.7 + .3 * Math.sin(clock * 3 + b.userData.ph * 3)); });
    smoke.forEach(sp => { const u = sp.userData; u.t = (u.t + dt * .09) % 1; const q = u.t; sp.position.set(C0.x + q * 1.6 + Math.sin(clock * .6 + q * 5) * .25, C0.y + .9 + q * 4.2, C0.z + q * .6); const z = .8 + q * 3.2; sp.scale.set(z * .7, z * 1.2, 1); sp.material.opacity = Math.sin(q * Math.PI) * .35; });
    CS.uT.value = clock;
    walkers.forEach(w => { const u = w.userData; let x = u.x + clock * u.v; x = ((x + 130) % 260 + 260) % 260 - 130; w.position.x = x; const ph = clock * 3.2 + u.ph;
      if (u.dog) { w.position.y = .24 + Math.abs(Math.sin(ph * 1.6)) * .05; w.scale.x = (u.v > 0 ? 1 : -1) * .75; } else { w.position.y = .9 + Math.abs(Math.sin(ph)) * .04; w.material.map = Math.sin(ph) > 0 ? u.t0 : u.t1; } });
    SU.uT.value = clock; boats.forEach(b => { const u = b.userData; b.position.y = Math.sin(clock * 1.1 + u.ph) * .25; b.rotation.z = Math.sin(clock * .9 + u.ph) * .06; b.position.x = u.x + Math.sin(clock * .05 + u.ph) * 6; });
    lamp.material.color.setScalar(.85 + .15 * Math.sin(clock * 2));
    gust *= Math.pow(.3, dt); U.uGust.value = gust;
    R.render(scene, cam);
    if (vis && !document.hidden) requestAnimationFrame(tick); else running = false;
  }
})();
