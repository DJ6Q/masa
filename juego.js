// MASA: gráficos, controles y sonido. Las reglas están en sim.js.
(() => {
  const $ = i => document.getElementById(i);
  if (!window.THREE) { $('card').innerHTML = '<p>No se ha podido cargar el motor 3D. Comprueba la conexión y recarga la página.</p>'; return; }
  const COL = [0x2f86ff, 0xff4b3e, 0x37c871, 0xa352ff], CSS = COL.map(c => '#' + c.toString(16).padStart(6, '0'));
  const ELC = { lava: 0xff7a00, hielo: 0x8fe9ff, metal: 0xa9b4c4 };
  const ELT = { lava: 'Lava: tus trozos queman', hielo: 'Hielo: tus trozos frenan', metal: 'Metal: tus trozos golpean más' };
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch { return null; } };

  // ---------- Progreso guardado ----------
  const BICHOS = [
    { id: 'gota', n: 'Gota', col: 0x2f86ff, p: 0, d: 'Equilibrada. Sin trucos, pero sin puntos débiles.' },
    { id: 'flan', n: 'Flan', col: 0xffb81c, p: 60, d: 'Empieza más grande, aunque es algo más lento.' },
    { id: 'chicle', n: 'Chicle', col: 0xff5fae, p: 140, d: 'Los trozos que fallan vuelven a su cuerpo.' },
    { id: 'boba', n: 'Boba', col: 0x9a5b34, p: 260, d: 'Lanza tres trozos en abanico, a poca distancia.' },
    { id: 'regaliz', n: 'Regaliz', col: 0x34304c, p: 420, d: 'Más rápido y con más alcance, pero empieza pequeño.' },
  ];
  const LIGAS = [[0, 'Cocina'], [30, 'Panadería'], [80, 'Pastelería'], [150, 'Obrador'], [250, 'Gran banquete']];
  const MIS = {
    hit: [25, 'Acierta 25 lanzamientos', 15], kill: [3, 'Revienta a 3 rivales', 20], eat: [80, 'Come 80 trozos', 12],
    pow: [4, 'Coge 4 poderes', 12], win: [2, 'Gana 2 partidas', 25], top: [4, 'Queda entre los 2 primeros 4 veces', 18],
    elhit: [10, 'Acierta 10 veces con un poder', 18], chew: [15, 'Pega 15 mordiscos a rivales más pequeños', 15], big: [2, 'Supera los 250 de masa en 2 partidas', 20],
  };
  const D = Object.assign({ g: 0, c: 0, own: ['gota'], ch: 'gota', games: 0, mis: [] }, store('masa-datos'));
  const save = () => store('masa-datos', D);
  D.mis = D.mis.filter(m => MIS[m.k]);
  const refill = (skip = []) => { const free = Object.keys(MIS).filter(k => !skip.includes(k) && !D.mis.some(m => m.k === k)); while (D.mis.length < 3) D.mis.push({ k: free.splice(Math.floor(Math.random() * free.length), 1)[0], n: 0 }); };
  refill();
  const bicho = id => BICHOS.find(b => b.id === id) || BICHOS[0], liga = () => LIGAS.filter(l => D.c >= l[0]).length - 1;
  let tally = {};
  const count = (k, n = 1) => { tally[k] = (tally[k] || 0) + n; };

  // ---------- Escena ----------
  let ren;
  try { ren = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
  catch { $('card').innerHTML = '<p>Este navegador no puede mostrar gráficos 3D. Prueba con Chrome o Safari actualizados.</p>'; return; }
  let dpr = Math.min(devicePixelRatio || 1, 1.75);
  ren.setPixelRatio(dpr);
  ren.shadowMap.enabled = true;
  ren.shadowMap.type = THREE.PCFSoftShadowMap;
  $('g').append(ren.domElement);
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 1, 160);
  sc.background = new THREE.Color(0x2bb8bd);
  sc.fog = new THREE.Fog(0x2bb8bd, 55, 120);
  sc.add(new THREE.HemisphereLight(0xffffff, 0xffb98a, 1.7));
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.3);
  sun.position.set(-14, 28, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 70 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .05;
  sc.add(sun);
  const phong = (color, o = {}) => new THREE.MeshPhongMaterial({ color, shininess: 60, specular: 0x555555, ...o });
  const mesh = (geo, mat, x = 0, y = 0, z = 0, par = sc, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; par.add(m); return m; };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), C = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3(1, 0, 0);
  const inst = (geo, mat, n, cast) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = !!cast; m.frustumCulled = false; m.count = 0; sc.add(m); return m; };
  const R0 = SIM.R0;

  // Mantel, plato y tarta
  const paint = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const cloth = paint(128, (x, n) => { x.fillStyle = '#35c4c7'; x.fillRect(0, 0, n, n); x.fillStyle = '#29b0b6'; x.fillRect(0, 0, n / 2, n / 2); x.fillRect(n / 2, n / 2, n / 2, n / 2); });
  cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping; cloth.repeat.set(22, 22);
  const table = mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshLambertMaterial({ map: cloth }), 0, -7.4, 0, sc, false); table.rotation.x = -Math.PI / 2;
  mesh(new THREE.CylinderGeometry(R0 + 7, R0 + 4, 1.2, 72), phong(0xffffff), 0, -6.6, 0, sc, false);
  const top = paint(1024, (x, n) => {
    x.fillStyle = '#ffe9bd'; x.fillRect(0, 0, n, n);
    const s = n / 14;
    x.fillStyle = '#ffdc9c';
    for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) if ((i + j) % 2) { x.beginPath(); x.roundRect(i * s + 3, j * s + 3, s - 6, s - 6, 16); x.fill(); }
    x.fillStyle = '#f2c57c';
    for (let i = 0; i < 260; i++) { x.beginPath(); x.arc(Math.random() * n, Math.random() * n, 1 + Math.random() * 3, 0, 7); x.fill(); }
  });
  const side = paint(256, (x, n) => { ['#e0a050', '#fff4dc', '#ff7fa8', '#fff4dc', '#d9924a'].forEach((c, i) => { x.fillStyle = c; x.fillRect(0, [0, .3, .4, .5, .6][i] * n, n, n); }); });
  const cake = mesh(new THREE.CylinderGeometry(R0 + .9, R0 + .9, 6, 80), [new THREE.MeshLambertMaterial({ map: side }), new THREE.MeshLambertMaterial({ map: top }), new THREE.MeshLambertMaterial({ color: 0xd9924a })], 0, -3, 0, sc, false);
  cake.receiveShadow = true;
  const cream = phong(0xff9dbd);
  mesh(new THREE.TorusGeometry(R0 + .7, .62, 12, 96), cream, 0, .02, 0).rotation.x = Math.PI / 2;
  const drips = inst(new THREE.CapsuleGeometry(.55, 1.2, 6, 10), cream, 64);
  for (let i = 0; i < 64; i++) { const a = i / 64 * 6.283, h = .6 + (Math.sin(i * 5.3) + 1) * .5; M4.compose(V.set(Math.cos(a) * (R0 + .95), -h, Math.sin(a) * (R0 + .95)), Q.identity(), V2.set(1, h, 1)); drips.setMatrixAt(i, M4); }
  drips.count = 64;
  const swirl = inst(new THREE.ConeGeometry(.85, 1.3, 14), phong(0xffffff), 28, true);
  for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; M4.makeTranslation(Math.cos(a) * (R0 + .75), .9, Math.sin(a) * (R0 + .75)); swirl.setMatrixAt(i, M4); }
  swirl.count = 28;
  const spr = inst(new THREE.CapsuleGeometry(.07, .3, 3, 6), phong(0xffffff), 170);
  for (let i = 0; i < 170; i++) {
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (R0 - .8);
    Q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, Math.random() * 6.283)); M4.compose(V.set(Math.cos(a) * r, .05, Math.sin(a) * r), Q, V2.set(1, 1, 1));
    spr.setMatrixAt(i, M4); spr.setColorAt(i, C.set([0xff4f87, 0x2bb8bd, 0xffc526, 0x7bd34a, 0xffffff][i % 5]));
  }
  spr.count = 170;
  // Obstáculos de cada mapa
  const PLACES = {}, bumpers = [];
  for (const id in SIM.MAPS) { PLACES[id] = new THREE.Group(); sc.add(PLACES[id]); for (const [x, z, r, t] of SIM.MAPS[id].rocks) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = x + z; PLACES[id].add(g);
    if (t === 'fresa') {
      const pts = []; for (let i = 0; i <= 14; i++) { const k = i / 14; pts.push(new THREE.Vector2(r * Math.sin(Math.PI * Math.pow(k, .62)) * 1.02 + .001, k * r * 1.9)); }
      mesh(new THREE.LatheGeometry(pts, 28), phong(0xf2263f, { shininess: 110, specular: 0x996666 }), 0, 0, 0, g);
      const seed = new THREE.SphereGeometry(.085, 6, 5), sm = phong(0xffd97a);
      for (let i = 0; i < 34; i++) { const k = .14 + i / 34 * .66, a = i * 2.4, q = r * Math.sin(Math.PI * Math.pow(k, .62)) * 1.03; mesh(seed, sm, Math.cos(a) * q, k * r * 1.9, Math.sin(a) * q, g, false); }
      for (let i = 0; i < 6; i++) { const l = mesh(new THREE.ConeGeometry(.3, 1.2, 5), phong(0x3fae3a), Math.cos(i * 1.047) * .5, r * 1.86, Math.sin(i * 1.047) * .5, g); l.rotation.set(Math.sin(i * 1.047) * 1.25, 0, -Math.cos(i * 1.047) * 1.25); }
    } else if (t === 'galleta') {
      for (let i = 0; i < 3; i++) {
        mesh(new THREE.CylinderGeometry(r, r, .55, 30), phong(i === 1 ? 0xfff3df : 0xb8692f, { shininess: 10 }), Math.sin(i * 2) * .1, .3 + i * .56, Math.cos(i * 3) * .1, g);
      }
      for (let i = 0; i < 9; i++) mesh(new THREE.SphereGeometry(.2, 8, 6), phong(0x4a1f10), Math.cos(i * 2.4) * r * .28 * Math.sqrt(i), 1.7, Math.sin(i * 2.4) * r * .28 * Math.sqrt(i), g, false);
    } else if (t === 'champi') {
      mesh(new THREE.CylinderGeometry(r * .5, r * .66, r * .95, 22), phong(0xfff1da, { shininess: 12 }), 0, r * .47, 0, g);
      const cap = mesh(new THREE.SphereGeometry(r * 1.12, 30, 14, 0, 6.284, 0, 1.6), phong(0xe9c79c, { shininess: 40 }), 0, r * .8, 0, g); cap.scale.y = .82;
      for (let i = 0; i < 7; i++) { const a = i * 2.4, k = i ? .75 : 0, y = Math.sqrt(1 - k * k * .8); const d = mesh(new THREE.SphereGeometry(r * .2, 12, 8), phong(0xffffff), Math.cos(a) * k * r, r * .8 + y * r * .88, Math.sin(a) * k * r, g, false); d.scale.y = .45; }
      bumpers.push({ g, x, z, k: 0, id });
    } else if (t === 'tomate') {
      const d = mesh(new THREE.SphereGeometry(r, 30, 14, 0, 6.284, 0, 1.6), phong(0xe8301f, { shininess: 150, specular: 0xaa8888 }), 0, 0, 0, g); d.scale.y = 1.1;
      for (let i = 0; i < 5; i++) { const l = mesh(new THREE.ConeGeometry(.24, 1, 5), phong(0x3fae3a), Math.cos(i * 1.257) * .4, r * 1.1, Math.sin(i * 1.257) * .4, g); l.rotation.set(Math.sin(i * 1.257) * 1.35, 0, -Math.cos(i * 1.257) * 1.35); }
    } else if (t === 'oliva') {
      const d = mesh(new THREE.SphereGeometry(r, 26, 18), phong(0x5d7a22, { shininess: 140 }), 0, r * .85, 0, g); d.scale.y = 1.05;
      mesh(new THREE.SphereGeometry(r * .36, 16, 10), phong(0xe8301f, { shininess: 120 }), 0, r * 1.8, 0, g).scale.y = .6;
    } else if (t === 'bola') {
      const m = phong(x < 0 ? 0xff8fb8 : 0x8a5a3c, { shininess: 30 });
      mesh(new THREE.SphereGeometry(r, 30, 18), m, 0, r * .62, 0, g);
      for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283; mesh(new THREE.SphereGeometry(r * .27, 10, 8), m, Math.cos(a) * r * .9, r * .1, Math.sin(a) * r * .9, g, false); }
      mesh(new THREE.SphereGeometry(r * .24, 16, 12), phong(0xf2263f, { shininess: 150 }), 0, r * 1.75, 0, g);
    } else if (t === 'cono') {
      // Un helado caído de cabeza: la bola abajo y el cucurucho encima
      const waffle = paint(128, (x, n) => { x.fillStyle = '#e8ab5c'; x.fillRect(0, 0, n, n); x.strokeStyle = '#c27f33'; x.lineWidth = 7; for (let k = -n; k < n * 2; k += 32) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + n, n); x.moveTo(k + n, 0); x.lineTo(k, n); x.stroke(); } });
      waffle.wrapS = THREE.RepeatWrapping; waffle.repeat.set(3, 1);
      mesh(new THREE.SphereGeometry(r, 26, 16), phong(0xfff0b8, { shininess: 30 }), 0, r * .45, 0, g).scale.y = .8;
      for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; mesh(new THREE.SphereGeometry(r * .3, 10, 8), phong(0xfff0b8, { shininess: 30 }), Math.cos(a) * r * .82, r * .12, Math.sin(a) * r * .82, g, false); }
      mesh(new THREE.ConeGeometry(r * .72, r * 1.9, 26), new THREE.MeshLambertMaterial({ map: waffle }), 0, r * 1.95, 0, g).rotation.set(.16, 0, .12);
    } else {
      const d = mesh(new THREE.SphereGeometry(r, 26, 14, 0, 6.284, 0, 1.6), phong(z > 0 ? 0xffb300 : 0xff8a3d, { shininess: 140, specular: 0xaaaaaa }), 0, 0, 0, g); d.scale.y = 1.25;
    }
  } }
  // Chocolate que sube por el borde
  const U = { t: { value: 0 }, r: { value: R0 + 3 }, c1: { value: new THREE.Vector3() }, c2: { value: new THREE.Vector3() }, c3: { value: new THREE.Vector3() } };
  const choc = new THREE.Mesh(new THREE.CircleGeometry(R0 + .5, 90), new THREE.ShaderMaterial({
    uniforms: U, transparent: true,
    vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform float t,r;uniform vec3 c1,c2,c3;
      void main(){float a=atan(p.y,p.x),d=length(p)-r-sin(a*9.+t*1.3)*.28-sin(a*17.-t*2.)*.14;if(d<0.)discard;
      float w=sin(p.x*1.4+t)+sin(p.y*1.7-t*.8)+sin((p.x+p.y)*.9+t*.6);
      vec3 c=mix(c1,c2,.5+w*.16);c+=vec3(.2,.12,.08)*smoothstep(1.9,2.6,w);c=mix(c3,c,smoothstep(0.,.35,d));
      gl_FragColor=vec4(c,.96);
      #include <colorspace_fragment>
      }` }));
  choc.rotation.x = -Math.PI / 2; choc.position.y = .16; sc.add(choc);

  // Aspecto de cada mapa. Las texturas se pintan la primera vez que hacen falta.
  const dots = (x, n, k, c, a, b) => { x.fillStyle = c; for (let i = 0; i < k; i++) { x.beginPath(); x.arc(Math.random() * n, Math.random() * n, a + Math.random() * b, 0, 7); x.fill(); } };
  const cloth2 = (a, b, c) => { const t = paint(128, (x, n) => { x.fillStyle = a; x.fillRect(0, 0, n, n); x.fillStyle = b; x.fillRect(0, 0, n / 2, n); x.fillRect(0, 0, n, n / 2); x.fillStyle = c; x.fillRect(0, 0, n / 2, n / 2); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(22, 22); return t; };
  const bands = l => paint(256, (x, n) => l.forEach((c, i) => { x.fillStyle = c; x.fillRect(0, i / l.length * n, n, n); }));
  const LOOK = {
    tarta: { n: 'Tarta', tip: '', sky: 0x2bb8bd, cream: 0xff9dbd, swirl: true, spr: [0xff4f87, 0x2bb8bd, 0xffc526, 0x7bd34a, 0xffffff], c: [[.05, .012, .004], [.12, .034, .012], [.4, .13, .04]], rise: 'el chocolate', tex: () => ({ top, side, cloth }) },
    pizza: { n: 'Pizza', tip: 'los champiñones te hacen rebotar', sky: 0xc9412f, cream: 0xd98f45, swirl: false, spr: [0x3f9b36, 0x5fb84a, 0x2f7d2b, 0x3f9b36, 0xc9471f], c: [[.42, .02, .006], [.62, .05, .012], [.9, .2, .05]], rise: 'la salsa', tex: () => ({
      top: paint(1024, (x, n) => {
        x.fillStyle = '#ffd566'; x.fillRect(0, 0, n, n); dots(x, n, 70, '#ffe390', 18, 46); dots(x, n, 60, '#f7b84a', 6, 18);
        for (let i = 0; i < 15; i++) { const a = i * 2.4, q = Math.sqrt((i + .6) / 15) * n * .43, X = n / 2 + Math.cos(a) * q, Y = n / 2 + Math.sin(a) * q; x.fillStyle = '#c9542f'; x.beginPath(); x.arc(X, Y, 46, 0, 7); x.fill(); x.fillStyle = '#dd6d42'; x.beginPath(); x.arc(X, Y, 39, 0, 7); x.fill(); x.fillStyle = '#eb8a5c'; for (let j = 0; j < 7; j++) { x.beginPath(); x.arc(X + Math.cos(j * 2.4) * 8 * Math.sqrt(j), Y + Math.sin(j * 2.4) * 8 * Math.sqrt(j), 4, 0, 7); x.fill(); } }
      }), side: bands(['#d98f45', '#ffd566', '#d0402a', '#f0c58a', '#e2a860', '#c98540']), cloth: cloth2('#fff4e6', '#f08a7c', '#d63a2c') }) },
    helado: { n: 'Helado', tip: 'el suelo resbala', sky: 0x7467e8, cream: 0xffffff, swirl: true, spr: [0xff4f87, 0x5b4be0, 0xffc526, 0x35c4c7, 0xff8a3d], c: [[.07, .01, .16], [.15, .03, .3], [.5, .12, .7]], rise: 'el sirope', tex: () => ({
      top: paint(1024, (x, n) => {
        x.fillStyle = '#c9f0ee'; x.fillRect(0, 0, n, n); x.lineWidth = 30; x.lineCap = 'round';
        for (let i = 0; i < 9; i++) { x.strokeStyle = i % 2 ? '#b3e6e6' : '#dcf8f5'; x.beginPath(); x.arc(n / 2, n / 2, 40 + i * 54, i, i + 4.6); x.stroke(); }
        dots(x, n, 120, '#ffffff', 2, 5); dots(x, n, 34, '#8f6a52', 3, 3);
      }), side: bands(['#ffffff', '#c9f0ee', '#ff9dbd', '#ff9dbd', '#e0a050', '#c98540']), cloth: cloth2('#8f84f5', '#8176ee', '#6e62e0') }) },
  };
  let place = '';
  function setPlace(id) {
    if (place === id) return;
    place = id;
    const L = LOOK[id], T = L.t || (L.t = L.tex());
    for (const k in PLACES) PLACES[k].visible = k === id;
    sc.background.set(L.sky); sc.fog.color.set(L.sky);
    cake.material[0].map = T.side; cake.material[1].map = T.top; table.material.map = T.cloth;
    cake.material[2].color.set(L.cream); cream.color.set(L.cream); swirl.visible = L.swirl; drips.visible = id !== 'pizza';
    for (let i = 0; i < 170; i++) spr.setColorAt(i, C.set(L.spr[i % 5]));
    spr.instanceColor.needsUpdate = true;
    ['c1', 'c2', 'c3'].forEach((k, i) => U[k].value.set(...L.c[i]));
  }

  // ---------- Bichos de gelatina ----------
  const VS = `uniform float t,wob,out_,ph;varying vec3 n,v;varying float h;
    void main(){vec3 p=position,q=normal;
    float w=sin(p.y*4.+t*9.+ph)*.035+sin(p.x*5.+t*7.+ph)*.025+sin(p.z*5.-t*8.)*.025;p+=q*w*(.55+wob*2.6);
    float b=smoothstep(.25,-1.,p.y);p.xz*=1.+b*.2;p.y=p.y<0.?p.y*.62:p.y*.98;p+=q*out_;
    h=position.y;n=normalize(normalMatrix*q);vec4 m=modelViewMatrix*vec4(p,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`;
  const FS = `uniform vec3 col,el;uniform float ek,hit,t;varying vec3 n,v;varying float h;
    void main(){vec3 N=normalize(n),V=normalize(v),L=normalize(vec3(-.45,.85,.45));
    vec3 c=mix(col,el,ek*(.34+.12*sin(t*6.)));float d=dot(N,L)*.5+.5;
    vec3 k=c*mix(.52,1.12,smoothstep(.18,.8,d));k+=c*.35*smoothstep(.1,-.9,h);
    float f=pow(1.-max(dot(N,V),0.),2.6);k+=mix(c,vec3(1.),.55)*f*.6;
    vec3 H=normalize(L+V);float s=pow(max(dot(N,H),0.),70.);k+=smoothstep(.25,.6,s)*.85;
    k+=vec3(1.)*pow(max(dot(N,normalize(vec3(.6,.35,.7))),0.),26.)*.22;
    gl_FragColor=vec4(mix(k,vec3(1.),hit*.65),1.);
    #include <colorspace_fragment>
    }`;
  const ball = new THREE.SphereGeometry(1, 44, 30), ey = new THREE.SphereGeometry(1, 18, 14), brow = new THREE.CapsuleGeometry(.07, .34, 4, 8);
  const white = phong(0xffffff, { shininess: 100 }), black = phong(0x24101f, { shininess: 120 }), rosy = phong(0x7a1033);
  const slimes = COL.map((c, i) => {
    const g = new THREE.Group(), body = new THREE.Group(), face = new THREE.Group(); sc.add(g); g.add(body); body.add(face);
    const u = { t: U.t, wob: { value: 0 }, out_: { value: 0 }, ph: { value: i * 2 }, col: { value: new THREE.Color(c) }, el: { value: new THREE.Color(c) }, ek: { value: 0 }, hit: { value: 0 } };
    const m = new THREE.Mesh(ball, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS })); m.castShadow = true; m.position.y = .6; body.add(m);
    const o = new THREE.Mesh(ball, new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...u, out_: { value: .055 }, dk: { value: new THREE.Color(c).multiplyScalar(.16) } }, vertexShader: VS, fragmentShader: 'uniform vec3 dk;void main(){gl_FragColor=vec4(dk,1.);\n#include <colorspace_fragment>\n}' })); o.position.y = .6; body.add(o);
    const eyes = [-1, 1].map(s => {
      const e = new THREE.Group(); e.position.set(s * .34, .95, .8); face.add(e);
      const w = mesh(ey, white, 0, 0, 0, e, false); w.scale.set(.29, .34, .2);
      const p = mesh(ey, black, 0, -.02, .14, e, false); p.scale.set(.15, .19, .1);
      const l = mesh(ey, white, -.05, .06, .23, e, false); l.scale.setScalar(.05);
      const b = mesh(brow, black, 0, .4, .1, e, false); b.rotation.z = Math.PI / 2;
      return { e, p, b, s };
    });
    const mouth = mesh(ey, rosy, 0, .5, .97, face, false); mouth.scale.set(.2, .1, .08);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.32, 1.5, 48), new THREE.MeshBasicMaterial({ color: i ? c : 0xffffff, transparent: true, opacity: i ? .35 : .95 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .07; g.add(ring);
    return { g, body, u, o, ring, eyes, mouth, r: 1.25, yaw: 0, sq: 0, sv: 0, bite: 0, pop: 0, blink: Math.random() * 3 };
  });
  // Adornos de cada personaje: también los lucen los rivales que tienen su habilidad
  slimes.forEach((s, n) => {
    const HATS = s.hats = {}, hat = id => { const g = new THREE.Group(); s.body.add(g); return HATS[id] = g; };
    if (n) hat('gota');
    let g = n ? new THREE.Group() : hat('gota');
    const tip = mesh(new THREE.ConeGeometry(.3, .62, 20), phong(0x7fc0ff, { shininess: 130 }), .06, 1.78, 0, g); tip.rotation.z = -.22;
    g = hat('flan');
    const cap = mesh(new THREE.SphereGeometry(1.09, 32, 12, 0, 6.284, 0, .95), phong(0x7a2f08, { shininess: 150, specular: 0xaa8866 }), 0, .6, -.04, g); cap.scale.y = 1.02;
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; if (Math.sin(a) > .8) continue; mesh(new THREE.CapsuleGeometry(.12, .16 + (i % 3) * .1, 4, 8), cap.material, Math.cos(a) * .92, 1.16 - (i % 3) * .05, Math.sin(a) * .92 - .04, g, false); }
    mesh(new THREE.SphereGeometry(.2, 16, 12), phong(0xf2263f, { shininess: 150 }), 0, 1.86, 0, g);
    g = hat('chicle');
    g.userData.b = mesh(new THREE.SphereGeometry(1, 22, 16), phong(0xffa3d1, { shininess: 160, specular: 0xffffff }), 0, .5, 1.05, g);
    g = hat('boba');
    const straw = mesh(new THREE.CylinderGeometry(.13, .13, 1.5, 14), phong(0xff4f87), .3, 1.9, -.15, g); straw.rotation.z = -.28;
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; mesh(new THREE.SphereGeometry(.17, 12, 9), phong(0x25100a, { shininess: 150 }), Math.cos(a) * 1.02, .2 + (i % 2) * .16, Math.sin(a) * 1.02, g, false); }
    g = hat('regaliz');
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const c = mesh(new THREE.TorusGeometry(.26 - i * .08, .055, 8, 22), phong(i % 2 ? 0xffffff : 0xff4b3e), k * .48, 1.62, 0, g); c.rotation.y = .2 * k; }
    dress(s, 'gota');
  });
  function dress(s, id) { for (const k in s.hats) s.hats[k].visible = k === id; }
  function wear(id) {
    const b = bicho(id), s = slimes[0];
    COL[0] = b.col; CSS[0] = '#' + b.col.toString(16).padStart(6, '0');
    s.u.col.value.set(b.col); s.o.material.uniforms.dk.value.set(b.col).multiplyScalar(.16);
    dress(s, b.id);
    s.sv = 9;
  }
  const jelly = phong(0xffffff, { shininess: 130, specular: 0x999999 });
  const dropsM = inst(new THREE.SphereGeometry(1, 14, 10), jelly, 300, true), shotsM = inst(new THREE.SphereGeometry(1, 16, 12), jelly, 60, true), partsM = inst(new THREE.SphereGeometry(1, 8, 6), jelly, 220);
  const firesM = inst(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff8a00 }), 200);
  // instanceColor debe existir antes del primer dibujo
  setPlace('tarta');
  for (const m of [dropsM, shotsM, partsM]) for (let i = 0; i < m.instanceMatrix.count; i++) m.setColorAt(i, C.set(0xffffff));
  const gems = Object.keys(ELC).map(k => {
    const g = new THREE.Group(); sc.add(g); g.visible = false;
    mesh(k === 'metal' ? new THREE.DodecahedronGeometry(.62) : k === 'hielo' ? new THREE.OctahedronGeometry(.8) : new THREE.SphereGeometry(.62, 20, 14), phong(ELC[k], { emissive: ELC[k], emissiveIntensity: .35, shininess: 160 }), 0, 1.15, 0, g);
    const h = new THREE.Mesh(new THREE.RingGeometry(.85, 1.15, 32), new THREE.MeshBasicMaterial({ color: ELC[k], transparent: true, opacity: .8 })); h.rotation.x = -Math.PI / 2; h.position.y = .08; g.add(h);
    return { k, g, h };
  });
  const arrow = new THREE.Mesh(new THREE.PlaneGeometry(.7, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, depthWrite: false }));
  arrow.geometry.translate(0, .5, 0); arrow.geometry.rotateX(Math.PI / 2); arrow.position.y = .1; arrow.visible = false; sc.add(arrow);

  // ---------- Sonido ----------
  let ac = null, mute = !!store('masa-mudo');
  const tone = (f, to, d, type = 'sine', v = .16, wait = 0) => {
    if (!ac || mute) return;
    const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
  };
  // Música: un bucle corto que se acelera cuando sube el nivel. Se programa un poco por delante.
  const CH = [[48, 64, 67, 72], [45, 60, 64, 69], [41, 60, 65, 69], [43, 59, 62, 67]], RIFF = [3, -1, 2, 3, -1, 1, 2, -1, 3, -1, 2, 1, -1, 2, 1, -1], hz = m => 440 * Math.pow(2, (m - 69) / 12);
  let beat = 0, step = 0;
  function music() {
    if (!ac || ac.state !== 'running') return;
    if (beat < ac.currentTime) { beat = ac.currentTime + .05; }
    while (beat < ac.currentTime + .15) {
      const c = CH[Math.floor(step / 16) % 4], i = step % 16, w = beat - ac.currentTime, hot = G.t < 42;
      if (i % 4 === 0) tone(hz(c[0] - (i % 8 ? 0 : 12)), hz(c[0] - 12), .2, 'triangle', .1, w);
      if (i % 4 === 2) tone(hz(c[2]), hz(c[2]), .07, 'triangle', .035, w);
      if (RIFF[i] >= 0) tone(hz(c[RIFF[i]] + 12), hz(c[RIFF[i]] + 12), .13, 'square', hot ? .017 : .012, w);
      step++; beat += 60 / (hot ? 150 : 122) / 4;
    }
  }
  const label = () => { $('mute').textContent = 'Sonido: ' + (mute ? 'no' : 'sí'); };
  $('mute').onclick = () => { mute = !mute; store('masa-mudo', mute); label(); $('mute').blur(); }; label();

  // ---------- Controles ----------
  const key = {}, stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, btn = { id: null, x: 0, y: 0, ax: 0, az: 0, drag: false }, mouse = { x: 0, y: 0, on: false, down: false };
  const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  addEventListener('keydown', e => { if (MOVE[e.code] || e.code === 'Space') { if (playing) e.preventDefault(); key[e.code] = 1; } });
  addEventListener('keyup', e => { key[e.code] = 0; });
  addEventListener('blur', () => { for (const k in key) key[k] = 0; mouse.down = false; });
  const area = $('g'), knob = $('stick').firstElementChild;
  area.addEventListener('pointerdown', e => {
    if (!playing) return;
    if (e.pointerType === 'mouse') { mouse.down = mouse.tap = true; mouse.on = true; mouse.x = e.clientX; mouse.y = e.clientY; return; }
    // Primer dedo: mover, o lanzar si es un toque corto. Segundo dedo: lanzar, y apuntar si se arrastra.
    const now = performance.now();
    area.setPointerCapture(e.pointerId);
    if (stick.id !== null) {
      if (btn.id === null) Object.assign(btn, { id: e.pointerId, x: e.clientX, y: e.clientY, ax: 0, az: 0, drag: false, t: now });
      return;
    }
    Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, far: false, t: now });
    Object.assign($('stick').style, { left: e.clientX + 'px', top: e.clientY + 'px' }); knob.style.transform = '';
  });
  area.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { mouse.on = true; mouse.x = e.clientX; mouse.y = e.clientY; return; }
    if (e.pointerId === btn.id) { btn.ax = e.clientX - btn.x; btn.az = e.clientY - btn.y; btn.drag = Math.hypot(btn.ax, btn.az) > 22; return; }
    if (e.pointerId !== stick.id) return;
    const x = e.clientX - stick.x, y = e.clientY - stick.y, l = Math.hypot(x, y), k = l > 46 ? 46 / l : 1;
    if (!stick.far && l < 10) return;       // el temblor de un toque no mueve al bicho
    stick.far = true; $('stick').hidden = false;
    stick.dx = x * k / 46; stick.dy = y * k / 46; knob.style.transform = `translate(${x * k}px,${y * k}px)`;
  });
  let shotAsked = 0;
  // Un toque lanza al rival que toques; si no tocas a ninguno, al más cercano.
  function tapShot(x, y) {
    let q = null, bd = 64;
    for (const p of G.ps) if (p.i && p.alive) {
      V.set(p.x, .8, p.z).project(cam);
      const d = Math.hypot((V.x + 1) / 2 * innerWidth - x, (1 - V.y) / 2 * innerHeight - y);
      if (d < bd) { bd = d; q = p; }
    }
    shotAsked = { q, x: 0, z: 0 };
  }
  const freeStick = () => { stick.id = null; stick.dx = stick.dy = 0; $('stick').hidden = true; };
  const off = e => {
    if (e.pointerType === 'mouse') mouse.down = false;
    const ok = playing && e.type === 'pointerup', now = performance.now();
    if (e.pointerId === stick.id) { if (ok && !stick.far && now - stick.t < 350) tapShot(e.clientX, e.clientY); freeStick(); }
    if (e.pointerId === btn.id) {
      if (ok && btn.drag) shotAsked = { x: btn.ax, z: btn.az };
      else if (ok && now - btn.t < 260) tapShot(e.clientX, e.clientY);
      btn.id = null; btn.drag = false;
    }
  };
  addEventListener('pointerup', off); addEventListener('pointercancel', off);
  addEventListener('contextmenu', e => e.preventDefault());

  const ray = new THREE.Raycaster(), ground = new THREE.Plane(UP, -.6), nd = new THREE.Vector2();
  function input(p) {
    let x = stick.dx, z = stick.dy;
    for (const k in MOVE) if (key[k]) { x += MOVE[k][0]; z += MOVE[k][1]; }
    p.in.x = x; p.in.z = z; p.in.fire = false; p.in.ax = p.in.az = 0;
    if (mouse.down || mouse.tap) {
      nd.set(mouse.x / innerWidth * 2 - 1, 1 - mouse.y / innerHeight * 2); ray.setFromCamera(nd, cam);
      if (ray.ray.intersectPlane(ground, V)) { p.in.fire = true; p.in.ax = V.x - p.x; p.in.az = V.z - p.z; }
      if (p.cd <= 0) mouse.tap = false;
    } else if (key.Space) p.in.fire = true;
    else if (btn.id !== null && !btn.drag && performance.now() - btn.t > 260) p.in.fire = true;
    if (shotAsked && p.cd <= 0) { const { q } = shotAsked; p.in.fire = true; p.in.ax = shotAsked.x; p.in.az = shotAsked.z; shotAsked = 0;
      if (q && q.alive) { const t = Math.hypot(q.x - p.x, q.z - p.z) / 25 * .8; p.in.ax = q.x + q.vx * t - p.x; p.in.az = q.z + q.vz * t - p.z; } }
    if (p.in.fire && p.cd <= 0 && p.m - SIM.cost(p.m) < SIM.MIN + 3 && !feedT) say('Eres muy pequeño: come antes de lanzar');
  }

  // ---------- Partida ----------
  let G = SIM.create(D.ch, liga()), playing = false, over = 0, slow = 0, shake = 0, parts = [], pops = [], feedT = 0, lastSec = 99, zoom = 1, cx = 0, cz = 0, deadAt = 0, dryAt = 0;
  $('rank').innerHTML = G.ps.map((p, i) => `<li><i style="background:${CSS[i]}"></i><span></span></li>`).join('');
  const rows = [...$('rank').children].map(li => ({ li, bar: li.firstChild, tx: li.lastChild }));
  const tags = G.ps.map(p => { const d = document.createElement('div'); d.className = 'tag'; d.textContent = p.name; $('tags').append(d); return d; });
  const popEls = [...Array(12)].map(() => { const d = document.createElement('div'); d.className = 'tag pop'; d.hidden = true; $('tags').append(d); return d; });
  $('keys').textContent = fine ? 'Muévete con WASD o las flechas. Lanza con el ratón, o con la barra espaciadora.' : 'Arrastra un dedo para moverte. Toca en cualquier sitio para lanzar.';
  const say = t => { $('feed').textContent = t; $('feed').classList.add('on'); feedT = 2; };
  const spray = (x, y, z, c, n, f) => { if (calm) n = Math.ceil(n / 3); for (let i = 0; i < n && parts.length < 220; i++) { const a = Math.random() * 6.283, v = (.4 + Math.random()) * f; parts.push({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 3 + Math.random() * f, s: .1 + Math.random() * .17, c, t: .7 }); } };
  const pop = (x, z, t, c) => { const o = pops.length >= 12 ? pops.shift() : { el: popEls.find(e => !pops.some(p => p.el === e)) }; Object.assign(o, { x, z, t: .8 }); o.el.textContent = t; o.el.style.color = c; o.el.hidden = false; pops.push(o); };

  // Prepara la escena del menú con el personaje elegido en primer plano.
  const OPEN = ['tarta', 'pizza', 'helado'];
  let map = 'tarta';
  const nextMap = up => { const l = OPEN.slice(0, liga() + 1); map = up && l.length === liga() + 1 ? l[l.length - 1] : l.length > 1 ? l.filter(m => m !== map)[Math.floor(Math.random() * (l.length - 1))] : l[0]; };
  function pose(id) {
    G = SIM.create(id, liga(), map); setPlace(map); wear(id); G.ps.forEach((p, i) => { if (i) dress(slimes[i], p.ch); });
    [[4.6, 7], [-3, 1.5], [9, 1.5], [0, -7]].forEach(([x, z], i) => { const p = G.ps[i]; p.x = x; p.z = z; p.dx = i ? 4.6 - x : .25; p.dz = i ? 7 - z : 1; });
    G.drops = G.drops.filter(d => Math.hypot(d.x - 4.6, d.z - 7) > 3.2 && !(d.z > 7 && Math.abs(d.x - 4.6) < 4));
    slimes.forEach(s => { s.pop = 0; s.g.visible = true; });
  }
  let pick = D.ch;
  const cherry = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14C10 8 13 4 19 3" fill="none" stroke="#3a8f2e" stroke-width="2.4" stroke-linecap="round"/><circle cx="9" cy="16" r="6.4" fill="#e8213c"/><circle cx="7" cy="14" r="1.6" fill="#fff"/></svg>';
  function paintMenu() {
    const l = liga(), next = LIGAS[l + 1], b = bicho(pick), own = D.own.includes(pick);
    $('purse').innerHTML = `${cherry}<b>${D.g}</b>`;
    $('league').textContent = next ? `${LIGAS[l][1]}: ${D.c} de ${next[0]} copas` : `${LIGAS[l][1]}: ${D.c} copas`;
    const lk = LOOK[map]; $('map').textContent = `Mapa: ${lk.n}${lk.tip ? ', ' + lk.tip : ''}`; $('soon').textContent = OPEN[l + 1] ? `En la próxima liga se abre el mapa ${LOOK[OPEN[l + 1]].n}` : '';
    $('lbar').style.width = (next ? (D.c - LIGAS[l][0]) / (next[0] - LIGAS[l][0]) * 100 : 100) + '%';
    $('pick').innerHTML = BICHOS.map(x => { const o = D.own.includes(x.id); return `<button data-id="${x.id}" aria-pressed="${x.id === pick}" class="${o ? '' : 'lock'}"><i style="background:#${x.col.toString(16).padStart(6, '0')}"></i>${x.n}<small>${o ? 'Tuyo' : cherry + x.p}</small></button>`; }).join('');
    $('desc').textContent = b.d;
    $('tagline').hidden = $('keys').hidden = D.games > 0;
    $('pick').hidden = $('desc').hidden = $('map').hidden = !D.games;
    $('mis').innerHTML = D.mis.map(m => { const [n, t, p] = MIS[m.k]; return `<li><div>${t} (${Math.min(m.n, n)}/${n})<span class="bar"><i style="width:${Math.min(100, m.n / n * 100)}%"></i></span></div><b>${cherry}${p}</b></li>`; }).join('');
    $('go').textContent = own ? ($('final').hidden ? 'Jugar' : 'Revancha') : D.g >= b.p ? `Conseguir por ${b.p} guindas` : `Te faltan ${b.p - D.g} guindas`;
    $('go').classList.toggle('no', !own && D.g < b.p);
    $('go').disabled = !!net && !net.host; $('friends').hidden = !!net; $('change').textContent = net ? 'Salir de la sala' : 'Cambiar de personaje';
    if (net) { $('map').hidden = true; $('go').textContent = net.host ? 'Otra partida' : 'Empieza el anfitrión'; $('go').classList.toggle('no', !net.host); }
  }
  $('pick').onclick = e => {
    const el = e.target.closest('button'); if (!el) return;
    pick = el.dataset.id; if (D.own.includes(pick)) { D.ch = pick; save(); }
    pose(pick); paintMenu(); $('pick').querySelector(`[data-id=${pick}]`).focus({ preventScroll: true });
    if (ac) tone(420, 760, .12, 'triangle');
  };
  $('change').onclick = () => { if (net) return leaveNet(); $('final').hidden = true; $('intro').hidden = false; $('change').hidden = true; pose(pick); paintMenu(); };
  function main() {
    if (net) { if (net.host) launch(); return; }
    const b = bicho(pick);
    if (D.own.includes(pick)) return begin();
    if (D.g < b.p) return;
    D.g -= b.p; D.own.push(pick); D.ch = pick; save(); pose(pick); paintMenu();
    spray(4.6, 1.4, 7, b.col, 40, 7); audio(); [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .2, 'triangle', .16, i * .1));
  }
  // Premio de la partida: guindas, copas y misiones.
  function reward(p) {
    count('kill', p.kills); if (p.place === 1) count('win'); if (p.place < 3) count('top'); if (p.max >= 250) count('big');
    const g = [12, 7, 4, 2][p.place - 1] + p.kills * 3, was = liga(), dc = net ? 0 : Math.max(-D.c, [10, 4, -2, -5][p.place - 1]), done = [], keys = [];
    D.c += dc; D.games++;
    let extra = 0;
    D.mis = D.mis.filter(m => { m.n += tally[m.k] || 0; if (m.n < MIS[m.k][0]) return true; done.push(MIS[m.k][1]); keys.push(m.k); extra += MIS[m.k][2]; return false; });
    D.g += g + extra; refill(keys); save();
    return { g: g + extra, dc, done, up: liga() > was ? LIGAS[liga()][1] : null };
  }
  // Crear el sonido tarda medio segundo: se hace al cargar y se activa con el primer toque.
  const makeAudio = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch {} } };
  setTimeout(makeAudio, 60);
  const audio = () => { makeAudio(); ac?.resume?.(); };

  function begin(g) {
    $('card').classList.remove('net');
    pick = D.ch; wear(D.ch); tally = {}; dryAt = 0;
    G = g || SIM.create(D.ch, liga(), map); setPlace(G.map); tags.forEach((d, i) => { d.textContent = G.ps[i].name; }); G.ps.forEach((p, i) => { if (i) dress(slimes[i], p.ch); }); beat = 0; playing = true; over = 0; parts = []; lastSec = 99; shotAsked = 0; mouse.tap = false; deadAt = 0; $('menu').scrollTop = 0;
    pops.forEach(p => p.el.hidden = true); pops = [];
    $('menu').hidden = true; $('hud').hidden = false;
    slimes.forEach(s => { s.pop = 0; s.g.visible = true; });
    audio();
    say(LOOK[place].tip ? `¡Ojo! ${LOOK[place].tip[0].toUpperCase() + LOOK[place].tip.slice(1)}` : '¡A por ellos!'); tone(330, 660, .25, 'triangle');
    document.activeElement?.blur();
  }
  function finish() {
    playing = false;
    const p = G.ps[0], old = store('masa-record') || 0, best = Math.max(old, Math.round(p.max));
    store('masa-record', best);
    const w = G.ps.find(q => q.place === 1), won = reward(p);
    $('intro').hidden = true; $('final').hidden = false; $('rules').hidden = true; $('mis').hidden = false;
    $('ft').textContent = p.place === 1 ? '¡Has ganado!' : `Has quedado ${p.place}.º`;
    $('fp').textContent = p.place === 1 ? `${{ tarta: 'La tarta entera', pizza: 'La pizza entera', helado: 'El helado entero' }[place]} es para ti.` : p.alive ? `${w.name} ha acabado más grande que tú.` : p.last >= 0 ? `Te ha reventado ${G.ps[p.last].name}.` : p.dry > SIM.DRY && !p.choc ? 'Te has secado por no atacar.' : `${LOOK[place].rise[0].toUpperCase() + LOOK[place].rise.slice(1)} ha podido contigo.`;
    $('res').innerHTML = `<div><b>${Math.round(p.max)}</b>masa máxima</div><div><b>${p.kills}</b>rivales reventados</div><div><b>${best}</b>tu récord</div>`;
    $('gain').innerHTML = `<b>${cherry}+${won.g} guindas</b><b>${net ? 'Amistoso, sin copas' : (won.dc < 0 ? '−' + -won.dc : '+' + won.dc) + ' copas'}</b>`;
    $('news').textContent = [won.up && `Subes de liga: ${won.up}. ${OPEN[liga()] ? 'Mapa nuevo: ' + LOOK[OPEN[liga()]].n + '.' : 'Los rivales apuntan mejor.'}`, ...won.done.map(t => `Misión cumplida: ${t.toLowerCase()}.`)].filter(Boolean).join(' ');
    $('change').hidden = false; $('hud').hidden = true; over = 0; nextMap(won.up); pose(D.ch); paintMenu();
    $('menu').hidden = false; freeStick(); btn.id = null; mouse.down = false;
    (p.place === 1 ? [523, 659, 784, 1046] : [392, 330, 262]).forEach((f, i) => tone(f, f, .22, 'triangle', .16, i * .13));
    $('go').focus({ preventScroll: true });
  }
  $('go').onclick = main;

  // ---------- Con amigos ----------
  // net: conexión abierta. El anfitrión calcula la partida; los demás mandan sus controles y reciben copias.
  let net = null, sendT = 0;
  const tidy = v => String(v ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 12) || 'Amigo';
  const WHY = { cuenta: 'Para jugar con amigos hay que abrir el enlace con una cuenta de Claude que tenga invitación.', sala: 'No encuentro esa sala. Revisa el código.', red: 'No se ha podido conectar. Prueba otra vez.' };
  const stat = t => { $('nstat').textContent = t; };
  const names = () => [tidy($('nick').value), ...[...net.peers.values()].slice(0, 3).map(q => q.n)];
  function lobby(list) {
    $('entry').hidden = !!net; $('lobby').hidden = !net;
    if (!net) return;
    $('roomcode').textContent = net.code.toUpperCase();
    $('who').replaceChildren(...list.map(n => { const li = document.createElement('li'); li.textContent = n; return li; }));
    $('startnet').hidden = !net.host; $('startnet').textContent = list.length > 1 ? `Empezar (${list.length} jugadores)` : 'Empezar cuando entre alguien'; $('startnet').disabled = list.length < 2;
    stat(net.host ? 'Pasa este código a tus amigos. Los huecos los ocupa la máquina.' : 'Estás dentro. Empieza quien ha creado la sala.');
  }
  const hello = () => net.link.send({ n: tidy($('nick').value), ch: D.ch, i: [net.x || 0, net.z || 0, net.shots, ...net.aim] });
  const publish = () => {
    if (!net?.link) return;
    if (!net.game) return net.link.send({ h: 1, k: 'l', ps: names() });
    const now = performance.now(); net.evs = net.evs.filter(e => now - e.at < 500).slice(-24);
    net.link.send({ h: 1, k: 'g', id: net.game, map: G.map, nm: net.nm, ch: G.ps.map(p => p.ch), st: net.seats, ...RED.pack(G, net.seq, net.evs) });
  };
  function leaveNet(msg) {
    const was = net; net = null; was?.link?.close();
    playing = false; over = 0; $('hud').hidden = true; $('menu').hidden = false; $('final').hidden = true; $('intro').hidden = false; $('change').hidden = true; freeStick(); btn.id = null; mouse.down = false;
    pose(D.ch); paintMenu(); $('card').classList.toggle('net', !!msg); lobby(); stat(msg || '');
  }
  async function connect(code, host) {
    audio(); store('masa-nombre', tidy($('nick').value));
    const mine = { host, code, peers: new Map(), shots: 0, aim: [0, 0], evs: [], seq: 0, seen: performance.now() }, on = {
      data: (id, d) => { if (net === mine && d && typeof d === 'object') try { (host ? fromPeer : fromHost)(id, d); } catch (e) { console.warn('copia no válida', e); } },
      left: id => { if (net === mine) gone(id); }, lost: () => { if (net === mine) leaveNet(WHY.red); },
    };
    net = mine; $('make').disabled = $('join').disabled = true; stat('Conectando…');
    try {
      const link = await RED.open(code, host, on);
      if (net !== mine) return link.close();
      mine.link = link;
      if (host) { publish(); lobby(names()); }
      else { hello(); stat('Buscando la sala…'); setTimeout(() => { if (net === mine && !mine.from) leaveNet(WHY.sala); }, 8000); }
    } catch (e) {
      if (net !== mine) return;
      net = null;
      if (e.message === 'usado') return connect(newCode(), true);
      lobby(); stat(WHY[e.message] || WHY.red);
    } finally { $('make').disabled = $('join').disabled = false; }
  }
  const newCode = () => Array.from({ length: 4 }, () => 'bcdfghjklmnpqrstvwxz'[Math.floor(Math.random() * 20)]).join('');
  // Anfitrión: llegan los controles de un amigo.
  function fromPeer(id, d) {
    if (d.h || (!net.peers.has(id) && net.peers.size >= 3)) return;
    const c = (v, k) => Math.max(-k, Math.min(k, Number(v) || 0)), a = Array.isArray(d.i) ? d.i : [], isNew = !net.peers.has(id);
    const q = { n: tidy(d.n), ch: SIM.CHARS[d.ch] ? d.ch : 'gota', i: [c(a[0], 1), c(a[1], 1), c(a[2], 1e9), c(a[3], 999), c(a[4], 999)] };
    net.peers.set(id, q);
    if (isNew && !net.game) { publish(); lobby(names()); tone(520, 780, .15, 'triangle'); }
    if (isNew && net.game && !playing) $('news').textContent = `${q.n} se ha unido. Juega en la próxima.`;
    const p = net.game && G.ps.find(p => p.seat === id);
    if (!p) return;
    if (!p.net) { p.net = id; p.ai = null; p.nn = q.i[2]; }
    p.in.x = q.i[0]; p.in.z = q.i[1];
    if (q.i[2] !== p.nn) { p.nn = q.i[2]; p.pend = [q.i[3], q.i[4]]; }
  }
  const peerShots = () => { for (const p of G.ps) if (p.net) { p.in.fire = !!p.pend && p.cd <= 0; if (p.in.fire) { [p.in.ax, p.in.az] = p.pend; p.pend = null; } } };
  function gone(id) {
    if (!net.host) { if (id === net.from) leaveNet('La sala se ha cerrado.'); return; }
    const q = net.peers.get(id); if (!q) return;
    net.peers.delete(id);
    const p = net.game && G.ps.find(p => p.net === id);
    if (p) { p.net = null; p.pend = null; p.wx = p.wz = 0; p.ai = { chase: .8, greedy: 1, wait: 1.6, err: .3 }; if (playing) say(`${q.n} se ha ido: sigue la máquina`); }
    if (!net.game) { publish(); lobby(names()); }
  }
  function launch() {
    if (!net.peers.size) return leaveNet('No queda nadie en la sala.');
    const l = OPEN.filter(m => m !== net.map), g = SIM.create(D.ch, 1, net.map = l[Math.floor(Math.random() * l.length)]);
    net.seats = [net.link.me];
    [...net.peers].slice(0, 3).forEach(([id, q], i) => { const p = g.ps[i + 1]; net.seats.push(id); Object.assign(p, { ai: null, net: id, seat: id, nn: q.i[2], name: q.n, ch: q.ch, c: SIM.CHARS[q.ch] }); p.m = p.max = p.c.m; });
    net.nm = [tidy($('nick').value), ...g.ps.slice(1).map(p => p.name)];
    net.game = Math.floor(Math.random() * 1e9) + 1; net.evs = [];
    begin(g); publish();
  }
  // Invitado: llega el estado de la sala o de la partida.
  function fromHost(id, d) {
    if (d.h !== 1 || (net.from && net.from !== id)) return;
    net.from = id; net.seen = performance.now();
    if (d.k === 'l') return lobby((Array.isArray(d.ps) ? d.ps : []).slice(0, 4).map(tidy));
    const me = Array.isArray(d.st) ? d.st.indexOf(net.link?.me) : -1;
    if (me < 0) { if (!playing && !net.game) { lobby([tidy($('nick').value)]); stat('Hay una partida en marcha. Entras en la siguiente.'); } return; }
    if (d.id !== net.game) {
      if (d.o || !SIM.MAPS[d.map]) return;
      const g = SIM.create('gota', 1, d.map), w = i => i === me ? 0 : i === 0 ? me : i;
      g.drops = [];
      g.ps.forEach(p => { p.ai = null; });
      for (let i = 0; i < 4; i++) { const p = g.ps[w(i)]; p.ch = SIM.CHARS[d.ch[i]] ? d.ch[i] : 'gota'; p.c = SIM.CHARS[p.ch]; if (i !== me) p.name = tidy(d.nm[i]); }
      net.game = d.id; net.last = d.ev[0]; begin(g);
    }
    if (playing && !G.over) net.last = RED.apply(G, d, me, net.last);
  }
  function netStep(dt) {
    const p = G.ps[0];
    if (p.alive && p.in.fire && p.cd <= 0 && p.m - SIM.cost(p.m) >= SIM.MIN + 3) { net.shots++; net.aim = [Math.round(p.in.ax * 10) / 10, Math.round(p.in.az * 10) / 10]; p.cd = .3; sendT = 1; }
    net.x = Math.round(p.in.x * 100) / 100; net.z = Math.round(p.in.z * 100) / 100;
    const ev = G.ev; G.ev = []; RED.glide(G, dt); G.ev = ev;
  }
  function netTick(real) {
    sendT += real;
    if (sendT > (net.host ? 1 / 16 : 1 / 20)) { sendT = 0; if (net.host) publish(); else hello(); }
    if (!net.host) { const w = performance.now() - net.seen; if (w > 12000) leaveNet('Se ha perdido la conexión con la sala.'); else if (w > 2500 && !feedT) say('Esperando al anfitrión…'); }
  }
  $('nick').value = store('masa-nombre') || '';
  $('friends').onclick = () => { $('card').classList.add('net'); lobby(); stat(''); };
  $('back').onclick = () => leaveNet();
  $('make').onclick = () => connect(newCode(), true);
  $('join').onclick = () => { const c = $('code').value.toLowerCase().replace(/[^a-z]/g, ''); if (c.length === 4) connect(c, false); else stat('El código tiene 4 letras.'); };
  $('code').onkeydown = e => { if (e.key === 'Enter') $('join').click(); };
  $('startnet').onclick = launch;

  const NAME = i => G.ps[i].name;
  function events() {
    if (net?.host) for (const e of G.ev) { net.evs.push({ ...e, at: performance.now() }); net.seq++; }
    for (const e of G.ev) {
      const s = slimes[e.p], me = e.p === 0 || e.by === 0;
      if (e.e === 'shot') { s.sv -= 5; if (e.p === 0) tone(520, 190, .12, 'sine', .15); }
      if (e.e === 'hit') {
        s.sv += 7; s.u.hit.value = 1; spray(e.x, 1, e.z, COL[e.p], 9, 5);
        if (me) { pop(e.x, e.z, '−' + Math.round(e.m), e.p === 0 ? '#ff8a7a' : '#ffffff'); tone(e.p === 0 ? 150 : 260, 70, .16, 'square', .09); }
        if (e.p === 0) { shake = Math.min(1, shake + .45); navigator.vibrate?.(25); }
        if (e.by === 0) { if (!net) slow = .045; count('hit'); if (e.el) count('elhit'); }
      }
      if (e.e === 'splat') spray(e.x, .4, e.z, e.c < 0 ? 0xffffff : COL[e.c], 4, 3);
      if (e.e === 'eat') { s.sv += 1.6; s.bite = .16; if (e.p === 0) count('eat'), tone(560 + Math.random() * 160, 880, .07, 'sine', .07); }
      if (e.e === 'chew') { spray(e.x, 1, e.z, COL[e.q], 3, 4); s.bite = .2; if (e.p === 0) count('chew'); if (e.p === 0 || e.q === 0) tone(190, 120, .06, 'square', .05); }
      if (e.e === 'back') { s.sv += 3; if (e.p === 0) tone(300, 620, .1, 'sine', .1); }
      if (e.e === 'bump') { s.sv -= 9; for (const b of bumpers) if (b.id === place && b.x === e.x && b.z === e.z) b.k = 1; spray(e.x, 1.6, e.z, 0xfff1da, 6, 5); if (e.p === 0) { shake = Math.min(1, shake + .25); tone(180, 620, .18, 'triangle', .16); } }
      if (e.e === 'spawn') spray(e.x, 1, e.z, ELC[e.kind], 12, 4);
      if (e.e === 'pow') { s.sv += 6; spray(e.x, 1, e.z, ELC[e.kind], 16, 6); if (e.p === 0) { count('pow'); say(ELT[e.kind]); tone(440, 990, .3, 'triangle'); } }
      if (e.e === 'kill') {
        spray(e.x, 1.2, e.z, COL[e.p], 34, 9); shake = Math.min(1, shake + .5); tone(220, 40, .4, 'sawtooth', .12);
        say(e.p === 0 ? (e.by < 0 ? (G.ps[0].choc ? `${LOOK[place].rise[0].toUpperCase() + LOOK[place].rise.slice(1)} te ha tragado` : 'Te has secado') : `¡${NAME(e.by)} te ha reventado!`) : e.by === 0 ? `¡Has reventado a ${NAME(e.p)}!` : `${NAME(e.p)} ha reventado`);
        if (e.p === 0) deadAt = .001;
      }
      if (e.e === 'end') over = .001;
    }
    G.ev.length = 0;
  }

  // ---------- Dibujo ----------
  function size() { const w = area.clientWidth || innerWidth, h = area.clientHeight || innerHeight; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  const ro = new ResizeObserver(size); ro.observe(area); size();
  const put = (el, x, y, z, dy = 0) => { V.set(x, y, z).project(cam); el.style.transform = `translate(${((V.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - V.y) / 2 * innerHeight + dy).toFixed(1)}px) translate(-50%,-50%)`; };
  // Los rivales fuera de la pantalla se marcan en el borde.
  function tag(i, p) {
    const el = tags[i], W = innerWidth, H = innerHeight;
    V.set(p.x, 1, p.z).project(cam);
    const x = (V.x + 1) / 2 * W, y = (1 - V.y) / 2 * H, out = i > 0 && (x < 0 || x > W || y < 0 || y > H);
    if (el.classList.contains('off') !== out) { el.classList.toggle('off', out); el.style.background = out ? CSS[i] : ''; }
    if (!out) return put(el, p.x, slimes[i].r * 1.9, p.z, -14);
    el.style.transform = `translate(${Math.max(44, Math.min(W - 44, x)).toFixed(1)}px,${Math.max(150, Math.min(H - 150, y)).toFixed(1)}px) translate(-50%,-50%)`;
  }
  const ang = (a, b, k) => { let d = (b - a) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832; return a + d * k; };

  function draw(dt, real) {
    const t = U.t.value += dt;
    U.r.value += ((G.t > 42 ? R0 + 3 : G.R) - U.r.value) * Math.min(1, dt * 3);
    G.ps.forEach((p, i) => {
      const s = slimes[i];
      if (!p.alive) { s.pop += dt * 5; if (s.pop > 1) { s.g.visible = false; return; } }
      s.r += (SIM.radius(Math.max(p.m, 5)) - s.r) * Math.min(1, dt * 12);
      s.sv += (-s.sq * 190 - s.sv * 9) * dt; s.sq = Math.max(-.4, Math.min(.4, s.sq + s.sv * dt));
      const v = Math.hypot(p.vx, p.vz), st = Math.min(.16, v * .014), hop = Math.abs(Math.sin(t * 9 + i)) * Math.min(1, v / 5);
      s.yaw = ang(s.yaw, Math.atan2(p.dx, p.dz), Math.min(1, dt * 13));
      s.g.position.set(p.x, 0, p.z);
      s.body.rotation.y = s.yaw; s.body.position.y = hop * .22 * s.r;
      const y = 1 + s.sq + (hop - .5) * .1 * Math.min(1, v / 5) + Math.sin(t * 3 + i) * .02, k = p.alive ? 1 : 1 + s.pop * .6;
      s.body.scale.set(s.r * k / Math.sqrt(y), s.r * k * y, s.r * k / Math.sqrt(y) * (1 + st));
      s.g.children[1].scale.setScalar(s.r);
      s.u.wob.value += (Math.min(1, Math.abs(s.sv) * .12 + p.hurt * .5) - s.u.wob.value) * Math.min(1, dt * 8);
      s.u.hit.value = Math.max(0, s.u.hit.value - dt * 6);
      if (p.el) s.u.el.value.set(ELC[p.el]);
      s.u.ek.value += ((p.el ? 1 : p.slow > 0 ? .8 : 0) - s.u.ek.value) * Math.min(1, dt * 6);
      if (!p.el && p.slow > 0) s.u.el.value.set(ELC.hielo);
      if ((s.blink -= dt) < 0) s.blink = 1.5 + Math.random() * 3;
      s.bite = Math.max(0, s.bite - dt);
      if (p.ch === 'chicle') { const b = s.hats.chicle.userData.b, q = s.bite > 0 ? .08 : .2 + .17 * (1 + Math.sin(t * 2.2)); b.scale.setScalar(q); b.position.z = .98 + q * .8; }
      const dry = p.dry > SIM.DRY && playing ? .45 : 0; s.dry = (s.dry || 0) + (dry - (s.dry || 0)) * Math.min(1, dt * 3);
      if (s.dry > .02 || s.wasDry) { s.u.col.value.set(COL[i]).lerp(C.set(0xb9ab98), s.dry); s.wasDry = s.dry > .02; }
      const small = p.m < 45, shut = s.blink < .1 || p.hurt > .6 ? .15 : 1;
      for (const e of s.eyes) { e.e.scale.set(small ? 1.22 : 1, (small ? 1.22 : 1) * shut, 1); e.b.rotation.z = Math.PI / 2 + e.s * (small ? -.42 : .38); e.b.position.y = small ? .47 : .36; e.p.position.x = Math.sin(t * .9 + i) * .04; }
      s.mouth.scale.set(small ? .13 : .22, s.bite > 0 ? .24 : small ? .14 : .09, .08);
    });
    for (const b of bumpers) if (b.k > 0) { b.k = Math.max(0, b.k - dt * 2.4); const q = Math.sin(b.k * 14) * b.k * .28; b.g.scale.set(1 + q, 1 - q, 1 + q); }
    // Trozos
    let n = 0; const seen = {};
    for (const d of G.drops) {
      if (d.kind) { seen[d.kind] = d; continue; }
      if (n >= 300) break;
      const r = .17 + Math.cbrt(d.m) * .13, b = d.y > 0 ? 1.15 : .72 + Math.sin(t * 5 + d.id) * .07;
      M4.compose(V.set(d.x, d.y + r * b, d.z), Q.identity(), V2.set(r / Math.sqrt(b), r * b, r / Math.sqrt(b))); dropsM.setMatrixAt(n, M4);
      dropsM.setColorAt(n++, C.set(d.c < 0 ? [0xff6fa3, 0xffffff, 0xffc526][d.id % 3] : COL[d.c]));
    }
    dropsM.count = n; dropsM.instanceMatrix.needsUpdate = true; dropsM.instanceColor.needsUpdate = true;
    for (const g of gems) { const d = seen[g.k]; g.g.visible = !!d; if (d) { g.g.position.set(d.x, Math.sin(t * 3) * .12, d.z); g.g.rotation.y = t * 1.6; g.h.scale.setScalar(1 + Math.sin(t * 5) * .12); } }
    n = 0;
    for (const s of G.shots) {
      if (n >= 60) break;
      const r = .24 + Math.cbrt(s.m) * .16;
      Q.setFromUnitVectors(AX, V.set(s.dx, 0, s.dz));
      M4.compose(V.set(s.x, .9 + Math.sin(Math.min(1, s.d / s.max) * Math.PI) * .7, s.z), Q, V2.set(r * 1.5, r * .82, r * .82)); shotsM.setMatrixAt(n, M4);
      shotsM.setColorAt(n++, C.set(s.el ? ELC[s.el] : COL[s.o]));
      if (Math.random() < dt * 22 && parts.length < 200) parts.push({ x: s.x, y: .9, z: s.z, vx: 0, vy: 1, vz: 0, s: .1, c: s.el ? ELC[s.el] : COL[s.o], t: .35 });
    }
    shotsM.count = n; shotsM.instanceMatrix.needsUpdate = true; shotsM.instanceColor.needsUpdate = true;
    n = 0;
    parts = parts.filter(p => (p.t -= dt) > 0);
    for (const p of parts) {
      p.vy -= 20 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y = Math.max(.08, p.y + p.vy * dt);
      M4.makeScale(p.s, p.s, p.s).setPosition(p.x, p.y, p.z); partsM.setMatrixAt(n, M4); partsM.setColorAt(n++, C.set(p.c));
    }
    partsM.count = n; partsM.instanceMatrix.needsUpdate = true; partsM.instanceColor.needsUpdate = true;
    n = 0;
    for (const f of G.fires) for (let i = 0; i < 9 && n < 200; i++) {
      const a = i * 2.4 + f.id, r = .45 * Math.sqrt(i), q = Math.min(1, f.t) * (.3 + .13 * Math.sin(t * 11 + i * 2));
      M4.makeScale(q, q * 2.1, q).setPosition(f.x + Math.cos(a) * r, q, f.z + Math.sin(a) * r); firesM.setMatrixAt(n++, M4);
    }
    firesM.count = n; firesM.instanceMatrix.needsUpdate = true;

    // Cámara
    const me = G.ps[0], foc = me.alive ? me : G.ps.filter(p => p.alive).sort((a, b) => b.m - a.m)[0] || me;
    const show = !playing && !over, tall = cam.aspect < .8;
    if (show) { const a = calm ? 0 : Math.sin(t * .4) * .16, k = tall ? 1.6 : 1; cam.position.set(4.6 + Math.sin(a) * 11 * k, 5.2 * k, 7 + Math.cos(a) * 11 * k); cam.lookAt(4.6, tall ? -3.1 : .9, 7); if (!tall) cam.translateX(-3.2); }
    else {
      const k = Math.min(1, real * 5);
      cx += (foc.x + foc.vx * .22 - cx) * k; cz += (foc.z + foc.vz * .22 - cz) * k;
      zoom += ((tall ? 1.72 : 1.08) * (.86 + SIM.radius(Math.max(20, foc.m)) * .13) - zoom) * Math.min(1, real * 2);
      shake = Math.max(0, shake - real * 2.4); const q = calm ? 0 : shake * shake * .7;
      cam.position.set(cx + (Math.random() - .5) * q, 20 * zoom, cz + 13.5 * zoom + (Math.random() - .5) * q); cam.lookAt(cx, 0, cz + .6);
    }
    // Línea de apuntado
    arrow.visible = playing && me.alive && (btn.drag && btn.id !== null || fine && mouse.on);
    if (arrow.visible) {
      let x = btn.ax, z = btn.az;
      if (!(btn.drag && btn.id !== null)) { nd.set(mouse.x / innerWidth * 2 - 1, 1 - mouse.y / innerHeight * 2); ray.setFromCamera(nd, cam); if (ray.ray.intersectPlane(ground, V)) { x = V.x - me.x; z = V.z - me.z; } }
      const r = SIM.radius(me.m); arrow.rotation.y = Math.atan2(x, z); const l = Math.hypot(x, z) || 1; arrow.position.set(me.x + x / l * r * 1.5, .12, me.z + z / l * r * 1.5); arrow.scale.set(1, 1, 7);
    }
    ren.render(sc, cam);
    if (!$('hud').hidden) hud(real, foc);
  }
  function hud(dt) {
    const sec = Math.ceil(G.t), me = G.ps[0];
    if (sec !== lastSec) { lastSec = sec; $('time').textContent = sec; $('time').className = sec <= 10 ? 'hot' : ''; if (playing && sec === 42) say(`¡Sube ${LOOK[place].rise}!`); if (playing && sec <= 5 && sec > 0) tone(880, 880, .08, 'square', .06); }
    const o = [...G.ps].sort((a, b) => (b.alive - a.alive) || (b.alive ? b.m - a.m : a.place - b.place)), top = Math.max(1, ...G.ps.map(p => p.alive ? p.m : 0));
    o.forEach((p, i) => { const r = rows[i]; r.bar.style.background = CSS[p.i]; r.bar.style.transform = `scaleX(${p.alive ? (p.m / top).toFixed(3) : 0})`; const x = p.alive ? `${p.name} ${Math.round(p.m)}` : p.name; if (r.tx.textContent !== x) r.tx.textContent = x; r.li.className = p.alive ? '' : 'dead'; });
    G.ps.forEach((p, i) => { tags[i].hidden = !p.alive; if (p.alive) tag(i, p); });
    pops = pops.filter(p => { p.t -= dt; if (p.t <= 0) { p.el.hidden = true; return false; } put(p.el, p.x, 2.4 + (.8 - p.t) * 3, p.z); p.el.style.opacity = Math.min(1, p.t * 3); return true; });
    if (feedT > 0 && (feedT = Math.max(0, feedT - dt)) === 0) $('feed').classList.remove('on');
    const dry = playing && me.alive && me.dry > SIM.DRY - 4;
    if (dry && !dryAt) { dryAt = 1; tone(300, 160, .3, 'triangle'); } else if (!dry) dryAt = 0;
    $('el').classList.toggle('dry', dry);
    $('el').hidden = !((me.el || dry) && me.alive); if (dry) $('el').textContent = me.dry > SIM.DRY ? '¡Te secas! Acierta a un rival' : 'Ataca o te secarás'; else if (me.el) $('el').textContent = `${ELT[me.el]} (${Math.ceil(me.elT)} s)`;
  }

  // Prepara todos los materiales antes de jugar, para que no haya tirones en la partida.
  nextMap(); pose(D.ch); $('rules').hidden = D.games > 0; $('mis').hidden = !D.games; paintMenu();
  { const m = [dropsM, shotsM, partsM, firesM]; m.forEach(x => x.count = 1); gems.forEach(g => g.g.visible = true); arrow.visible = true;
    cam.position.set(0, 60, 1); cam.lookAt(0, 0, 0); ren.render(sc, cam); m.forEach(x => x.count = 0); gems.forEach(g => g.g.visible = false); }

  // ---------- Bucle ----------
  let prev = 0, acc = 0, fT = 0, fN = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    const real = Math.min(.05, (now - prev) / 1000 || .016); prev = now;
    let dt = real;
    if (slow > 0) { slow -= real; dt *= .15; }
    if (playing) {
      if (!over && !deadAt) music();
      acc += dt;
      while (acc >= 1 / 60) { acc -= 1 / 60; input(G.ps[0]); if (net && !net.host) netStep(1 / 60); else { if (net) peerShots(); SIM.step(G, 1 / 60); } events(); }
      if (net) netTick(real);
      if (over) { over += real; if (over > 1.3) { if (net?.host) publish(); finish(); } }
      else if (deadAt && !net) { deadAt += real; if (deadAt > 2.2) { const live = G.ps.filter(p => p.alive).sort((a, b) => b.m - a.m); live.forEach((p, i) => p.place = i + 1); finish(); } }
    }
    draw(dt, real);
    // Si el dispositivo va justo, baja la resolución y después quita sombras.
    fT += real; fN++;
    if (fT > 2.5) { quality(fN / fT); fT = fN = 0; }
  }
  requestAnimationFrame(tick);
  // Si bajar la calidad no mejora la fluidez, el límite es de la pantalla: se deja como estaba.
  const full = dpr; let level = 0, before = 0;
  function apply() { dpr = level > 0 ? Math.min(full, 1) : full; ren.setPixelRatio(dpr); size(); sun.castShadow = level < 2; }
  function quality(f) {
    if (document.hidden || level < 0) return;
    if (before) { const better = f > before * 1.15; before = 0; if (!better) { level = 0; apply(); level = -1; return; } }
    if (f < 42 && level < 2) { before = f; level++; if (level === 1 && full <= 1) level = 2; apply(); }
  }
  window.MASA = { D, get net() { return net; }, paintMenu, get g() { return G; }, begin, draw, fps: () => fN / fT, look: (m, c) => { map = m; pose(c || D.ch); paintMenu(); }, info: () => ({ dpr, shadows: sun.castShadow, calls: ren.info.render.calls, tris: ren.info.render.triangles }) };
})();
