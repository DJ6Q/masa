// MASA: reglas del juego y rivales. Sin gráficos, para poder simular partidas.
const SIM = (() => {
  const T = 90, R0 = 22, R1 = 7;            // duración, radio inicial y final de la tarta
  const MIN = 9;                            // por debajo de esta masa, revientas
  const ROCKS = [                           // obstáculos: x, z, radio, tipo
    [0, 0, 2.1, 'fresa'], [9.5, -7, 1.7, 'galleta'], [-9.5, 7, 1.7, 'galleta'],
    [-8.5, -8.5, 1.6, 'fresa'], [8.5, 8.5, 1.6, 'fresa'], [0, 14.5, 1.5, 'gominola'], [0, -14.5, 1.5, 'gominola'],
  ];
  // Mapas: obstáculos y regla propia. grip = agarre del suelo (bajo = resbala). Los champiñones hacen rebotar.
  const MAPS = {
    tarta: { rocks: ROCKS, grip: 8 },
    pizza: { grip: 8, rocks: [[0, 0, 1.7, 'champi'], [9.5, 0, 1.4, 'champi'], [-9.5, 0, 1.4, 'champi'], [0, 11, 1.4, 'champi'], [0, -10.5, 1.4, 'champi'], [8.5, -9, 1.8, 'tomate'], [-8.5, 9, 1.8, 'tomate'], [-7.5, -8.5, 1.2, 'oliva'], [10, 9, 1.2, 'oliva']] },
    helado: { grip: 2.6, rocks: [[-6, 0, 2.3, 'bola'], [6, -3.5, 2.3, 'bola'], [0, -12.5, 1.5, 'cono'], [-8.5, 10.5, 1.5, 'cono'], [12, 7, 1.5, 'gominola'], [-12, -8, 1.6, 'galleta']] },
  };
  const KINDS = ['lava', 'hielo', 'metal'];
  // Personajes: masa inicial, velocidad, daño, alcance y habilidad propia.
  const CHARS = {
    gota: { m: 100, v: 1, dmg: 1, far: 13.5 },
    flan: { m: 122, v: .93, dmg: 1, far: 13.5 },
    chicle: { m: 96, v: 1, dmg: .9, far: 12.5, back: true },
    boba: { m: 100, v: 1, dmg: .92, far: 9.5, fan: 3 },
    regaliz: { m: 90, v: 1.12, dmg: 1.05, far: 15 },
  };
  const LEVELS = [[2, 2.4], [1.35, 1.5], [1.12, 1.2], [.86, .8], [.74, .62]];   // por liga: pausa entre tiros y error de los rivales
  const DRY = 13;                           // segundos sin acertar antes de empezar a secarse
  const radius = m => 1.25 * Math.pow(m / 100, .42);
  const speed = m => Math.max(5.2, Math.min(11.5, 8.6 * Math.pow(100 / m, .24)));
  const cost = m => Math.max(4, m * .09);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const hyp = Math.hypot;

  function create(ch = 'gota', lvl = 2, map = 'tarta') {
    const L = LEVELS[lvl];
    const g = { map, rocks: MAPS[map].rocks, grip: MAPS[map].grip, t: T, R: R0, over: false, ps: [], shots: [], drops: [], fires: [], ev: [], id: 1, sug: 0, pow: 7 };
    const who = [['Tú', null], ['Glotón', { chase: .5, greedy: 1.5, wait: 1.7, err: .26 }], ['Matón', { chase: 1.5, greedy: .8, wait: 1.4, err: .24 }], ['Listillo', { chase: .3, greedy: 1, wait: 1.35, err: .2 }]];
    const a0 = Math.random() * 6.28;
    who.forEach(([name, ai], i) => {
      const a = i ? a0 + i * Math.PI / 2 : a0;
      // Desde la tercera liga, algunos rivales también tienen habilidad.
      const id = i ? (Math.random() < [0, 0, .3, .5, .7][lvl] ? ['flan', 'chicle', 'boba', 'regaliz'][Math.floor(Math.random() * 4)] : 'gota') : ch, c = CHARS[id];
      if (ai) { ai.wait *= L[0]; ai.err *= L[1]; }
      g.ps.push({ i, name, ai, c, ch: id, dry: 0, x: Math.cos(a) * 14, z: Math.sin(a) * 14, vx: 0, vz: 0, kx: 0, kz: 0, dx: -Math.cos(a), dz: -Math.sin(a), m: c.m, max: c.m, kills: 0, cd: 1, el: null, elT: 0, slow: 0, alive: true, place: 0, hurt: 0, last: -1, in: { x: 0, z: 0, fire: false, ax: 0, az: 0 }, th: rnd(0, .3), wx: 0, wz: 0, sh: rnd(1.5, 3) });
    });
    for (let i = 0; i < 26; i++) sugar(g);
    return g;
  }
  function free(g, x, z, r) { return !g.rocks.some(o => hyp(o[0] - x, o[1] - z) < o[2] + r); }
  function spot(g, k) {
    for (let i = 0; i < 20; i++) {
      const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * (g.R - 1.5) * k, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (free(g, x, z, .8)) return [x, z];
    }
    return [3, 3];
  }
  function drop(g, x, z, m, c, kind, vx = 0, vz = 0) {
    if (g.drops.length > 280) g.drops.shift();
    g.drops.push({ id: g.id++, x, z, y: .8, vy: 3, vx, vz, m, c, kind, age: 0 });
  }
  const sugar = g => { const [x, z] = spot(g, 1); drop(g, x, z, 4, -1, null); };
  function burst(g, x, z, m, c, n, f, bx = 0, bz = 0) {
    n = Math.max(1, Math.min(n, Math.round(m / 2.5)));
    for (let i = 0; i < n; i++) { const a = i / n * 6.28 + rnd(-.4, .4), v = rnd(.5, 1) * f; drop(g, x, z, m / n, c, null, Math.cos(a) * v + bx, Math.sin(a) * v + bz); }
  }
  function hurt(g, p, dmg, by) {
    dmg = Math.min(dmg, p.m);
    p.m -= dmg; p.hurt = 1;
    if (by >= 0 && by !== p.i) p.last = by;
    if (p.m < MIN) die(g, p);
    return dmg;
  }
  function die(g, p) {
    if (!p.alive) return;
    p.alive = false;
    p.place = g.ps.filter(q => q.alive).length + 1;
    burst(g, p.x, p.z, Math.max(p.m, 0) + 26, p.i, 10, 7);
    const k = g.ps[p.last];
    if (k && k.alive) k.kills++;
    g.ev.push({ e: 'kill', p: p.i, by: k ? k.i : -1, x: p.x, z: p.z });
  }
  function fire(g, p, ax, az) {
    const c = cost(p.m);
    if (p.cd > 0 || p.m - c < MIN + 3) return false;
    const l = hyp(ax, az) || 1; ax /= l; az /= l;
    const r = radius(p.m);
    p.m -= c; p.cd = .3; p.dx = ax; p.dz = az;
    p.kx -= ax * 2.2; p.kz -= az * 2.2;
    const n = p.c.fan || 1;
    for (let i = 0; i < n; i++) {
      const e = (i - (n - 1) / 2) * .2, X = ax * Math.cos(e) - az * Math.sin(e), Z = ax * Math.sin(e) + az * Math.cos(e);
      g.shots.push({ id: g.id++, o: p.i, m: c / n, el: p.el, x: p.x + X * r, z: p.z + Z * r, dx: X, dz: Z, d: 0, max: p.c.far });
    }
    g.ev.push({ e: 'shot', p: p.i, x: p.x, z: p.z });
    return true;
  }
  const clear = (g, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, l = hyp(dx, dz) || 1;
    return !g.rocks.some(o => { const t = Math.max(0, Math.min(l, ((o[0] - ax) * dx + (o[1] - az) * dz) / l)); return hyp(ax + dx / l * t - o[0], az + dz / l * t - o[1]) < o[2] + .3; });
  };
  // Apunta al rival visible más cercano, adelantándose a su movimiento.
  function aim(g, p, far = 13) {
    let b = null, bd = far;
    for (const q of g.ps) if (q !== p && q.alive) {
      const d = hyp(q.x - p.x, q.z - p.z) - radius(q.m);
      if (d < bd && clear(g, p.x, p.z, q.x, q.z)) { b = q; bd = d; }
    }
    if (!b) return null;
    const t = hyp(b.x - p.x, b.z - p.z) / 25 * .8;
    return { q: b, d: bd, x: b.x + b.vx * t - p.x, z: b.z + b.vz * t - p.z };
  }
  function think(g, p, dt) {
    const A = p.ai;
    p.sh -= dt; p.th -= dt;
    if (p.th <= 0) {
      p.th = rnd(.14, .3);
      let x = 0, z = 0;
      const r = radius(p.m), add = (dx, dz, w) => { const l = hyp(dx, dz) || 1; x += dx / l * w; z += dz / l * w; };
      let bd = null, bs = 0;
      for (const d of g.drops) {
        if (d.age < .5 || hyp(d.x, d.z) > g.R - .8) continue;
        const s = (d.kind ? 22 : d.m) / (hyp(d.x - p.x, d.z - p.z) + 1.5);
        if (s > bs) { bs = s; bd = d; }
      }
      if (bd) add(bd.x - p.x, bd.z - p.z, A.greedy);
      for (const q of g.ps) if (q !== p && q.alive) {
        const d = hyp(q.x - p.x, q.z - p.z) - r - radius(q.m);
        if (q.m > p.m * 1.3 && d < 4.5) add(p.x - q.x, p.z - q.z, 2.6);
        else if (q.m < p.m * .72 && d < 8) add(q.x - p.x, q.z - p.z, A.chase);
      }
      for (const s of g.shots) if (s.o !== p.i) {
        const ex = p.x - s.x, ez = p.z - s.z, f = ex * s.dx + ez * s.dz;
        if (f > 0 && f < 8 && Math.abs(ex * -s.dz + ez * s.dx) < r + .5 && Math.random() < .45) add(-s.dz, s.dx, (ex * -s.dz + ez * s.dx) > 0 ? 2 : -2);
      }
      for (const f of g.fires) if (hyp(f.x - p.x, f.z - p.z) < r + 2) add(p.x - f.x, p.z - f.z, 1.5);
      const c = hyp(p.x, p.z);
      if (c > g.R - r - 2) add(-p.x, -p.z, 3.5);
      for (const o of g.rocks) {
        const ox = o[0] - p.x, oz = o[1] - p.z, d = hyp(ox, oz) - o[2] - r;
        if (d < 1.2 && ox * x + oz * z > 0) { const s = -oz * x + ox * z > 0 ? 1 : -1; add(-oz * s, ox * s, 1.8); }
      }
      const l = hyp(x, z); p.wx = l > .1 ? x / l : 0; p.wz = l > .1 ? z / l : 0;
    }
    p.in.x += (p.wx - p.in.x) * Math.min(1, dt * 9); p.in.z += (p.wz - p.in.z) * Math.min(1, dt * 9);
    if (p.sh <= 0) {
      const a = p.m > 34 ? aim(g, p, 11) : null;
      if (a) {
        const e = rnd(-1, 1) * A.err * 1.6, c = Math.cos(e), s = Math.sin(e);
        fire(g, p, a.x * c - a.z * s, a.x * s + a.z * c);
      }
      p.sh = A.wait * rnd(.7, 1.6);
    }
  }
  function move(g, p, dt) {
    const l = hyp(p.in.x, p.in.z), v = speed(p.m) * p.c.v * (p.slow > 0 ? .5 : 1), n = l > 1 ? 1 / l : 1;
    const a = Math.min(1, dt * 8);
    const gr = Math.min(1, dt * g.grip);
    p.vx += (p.in.x * n * v - p.vx) * gr; p.vz += (p.in.z * n * v - p.vz) * gr;
    p.kx *= Math.exp(-5 * dt); p.kz *= Math.exp(-5 * dt);
    p.x += (p.vx + p.kx) * dt; p.z += (p.vz + p.kz) * dt;
    if (l > .15 && p.cd < .05) { p.dx += (p.in.x / l - p.dx) * a; p.dz += (p.in.z / l - p.dz) * a; }
    const r = radius(p.m), c = hyp(p.x, p.z), lim = R0 - r * .6;
    if (c > lim) { p.x *= lim / c; p.z *= lim / c; }
    for (const o of g.rocks) { const ox = p.x - o[0], oz = p.z - o[1], d = hyp(ox, oz) || .01, w = o[2] + r * .85; if (d < w) { p.x = o[0] + ox / d * w; p.z = o[1] + oz / d * w; if (o[3] === 'champi') { p.kx = ox / d * 17; p.kz = oz / d * 17; g.ev.push({ e: 'bump', p: p.i, x: o[0], z: o[1] }); } } }
  }
  function step(g, dt) {
    if (g.over) return;
    g.t = Math.max(0, g.t - dt);
    const k = Math.max(0, Math.min(1, (42 - g.t) / 34));
    g.R = R0 + (R1 - R0) * k;
    if ((g.sug -= dt) < 0) { g.sug = .7; if (g.drops.length < 60) sugar(g); }
    if ((g.pow -= dt) < 0) {
      g.pow = 10;
      if (g.drops.filter(d => d.kind).length < 2) { const [x, z] = spot(g, .7), kind = KINDS[Math.floor(Math.random() * 3)]; drop(g, x, z, 6, -1, kind); g.ev.push({ e: 'spawn', x, z, kind }); }
    }
    for (const p of g.ps) {
      if (!p.alive) continue;
      if (p.ai) think(g, p, dt);
      else if (p.in.fire) { const a = p.in.ax || p.in.az ? { x: p.in.ax, z: p.in.az } : aim(g, p) || { x: p.dx, z: p.dz }; fire(g, p, a.x, a.z); }
      p.cd -= dt; p.slow = Math.max(0, p.slow - dt); p.hurt = Math.max(0, p.hurt - dt * 3);
      if (p.el && (p.elT -= dt) <= 0) p.el = null;
      // Quien no ataca se seca: esconderse no puede ser la mejor idea.
      p.dry += dt;
      if (p.dry > DRY) { p.m -= p.m * Math.min(.05, .012 + (p.dry - DRY) * .003) * dt; if (p.m < MIN) { p.last = -1; die(g, p); continue; } }
      move(g, p, dt);
      p.choc = hyp(p.x, p.z) > g.R;
      if (p.choc) { p.last = -1; hurt(g, p, (9 + p.m * .1) * dt, -1); }
      if (p.m > 220) p.m -= (p.m - 220) * .03 * dt;
      p.max = Math.max(p.max, p.m);
    }
    for (const f of g.fires) {
      f.t -= dt;
      for (const p of g.ps) if (p.alive && p.i !== f.o && hyp(p.x - f.x, p.z - f.z) < 1.5 + radius(p.m) * .5) hurt(g, p, 13 * dt, f.o);
    }
    g.fires = g.fires.filter(f => f.t > 0);
    // Contacto: el grande mastica al pequeño; los parecidos rebotan.
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
      let a = g.ps[i], b = g.ps[j];
      if (!a.alive || !b.alive) continue;
      if (a.m < b.m) [a, b] = [b, a];
      const dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz) || .01, ra = radius(a.m), rb = radius(b.m);
      if (d >= (ra + rb) * .92) continue;
      const push = ((ra + rb) * .92 - d);
      if (a.m > b.m * 1.5) {
        const x = hurt(g, b, (9 + b.m * .1) * dt, a.i);
        a.m += x * .8; a.dry = 0;
        b.kx += dx / d * 26 * dt; b.kz += dz / d * 26 * dt;
        if (Math.random() < dt * 9) g.ev.push({ e: 'chew', p: a.i, q: b.i, x: b.x, z: b.z });
        b.x += dx / d * push * .12; b.z += dz / d * push * .12;
      } else {
        const wa = b.m / (a.m + b.m);
        a.x -= dx / d * push * wa; a.z -= dz / d * push * wa; b.x += dx / d * push * (1 - wa); b.z += dz / d * push * (1 - wa);
        a.kx -= dx / d * 1.2; a.kz -= dz / d * 1.2; b.kx += dx / d * 1.2; b.kz += dz / d * 1.2;
      }
    }
    // Disparos
    g.shots = g.shots.filter(s => {
      const v = 25 * dt, w = g.ps[s.o];
      if (s.back) {
        const dx = w.x - s.x, dz = w.z - s.z, l = hyp(dx, dz) || 1;
        if (!w.alive) { drop(g, s.x, s.z, s.m, s.o, null); return false; }
        if (l < radius(w.m) + .4) { w.m += s.m; g.ev.push({ e: 'back', p: s.o, x: s.x, z: s.z }); return false; }
        s.dx = dx / l; s.dz = dz / l; s.x += s.dx * v * .8; s.z += s.dz * v * .8; return true;
      }
      s.x += s.dx * v; s.z += s.dz * v; s.d += v;
      for (const p of g.ps) if (p.alive && p.i !== s.o && hyp(p.x - s.x, p.z - s.z) < radius(p.m) + .3) {
        const x = hurt(g, p, (s.m * .95 + p.m * .02 / (w.c.fan || 1)) * w.c.dmg * (s.el === 'metal' ? 1.7 : 1), s.o);
        w.dry = 0;
        p.kx += s.dx * 6; p.kz += s.dz * 6;
        if (s.el === 'hielo') p.slow = 1.8;
        burst(g, s.x, s.z, x + s.m, p.i, 6, 5, -s.dx * 7, -s.dz * 7);
        g.ev.push({ e: 'hit', p: p.i, by: s.o, m: x, x: s.x, z: s.z, el: s.el });
        if (s.el === 'lava') g.fires.push({ x: s.x, z: s.z, t: 2.6, o: s.o, id: g.id++ });
        return false;
      }
      if (s.d > s.max || hyp(s.x, s.z) > R0 || !free(g, s.x, s.z, .1)) {
        if (w.c.back && w.alive) { s.back = true; if (s.el === 'lava') g.fires.push({ x: s.x, z: s.z, t: 2.6, o: s.o, id: g.id++ }); return true; }
        drop(g, s.x - s.dx * .4, s.z - s.dz * .4, s.m, s.o, null, s.dx * 2, s.dz * 2);
        g.ev.push({ e: 'splat', x: s.x, z: s.z, c: s.o });
        if (s.el === 'lava') g.fires.push({ x: s.x, z: s.z, t: 2.6, o: s.o, id: g.id++ });
        return false;
      }
      return true;
    });
    // Trozos en el suelo
    g.drops = g.drops.filter(d => {
      d.age += dt; d.vy -= 22 * dt; d.y = Math.max(0, d.y + d.vy * dt);
      const f = Math.exp(-4 * dt); d.vx *= f; d.vz *= f; d.x += d.vx * dt; d.z += d.vz * dt;
      const c = hyp(d.x, d.z);
      if (c > R0 - .5) { d.x *= (R0 - .5) / c; d.z *= (R0 - .5) / c; }
      if (c > g.R + .5) return false;
      for (const o of g.rocks) { const ox = d.x - o[0], oz = d.z - o[1], e = hyp(ox, oz) || .01, w = o[2] + .35; if (e < w) { d.x = o[0] + ox / e * w; d.z = o[1] + oz / e * w; } }
      if (d.age < .45) return true;
      for (const p of g.ps) if (p.alive) {
        const dx = p.x - d.x, dz = p.z - d.z, e = hyp(dx, dz) || .01, r = radius(p.m);
        if (e < r + .25) {
          p.m += d.m;
          if (d.kind) { p.el = d.kind; p.elT = 11; g.ev.push({ e: 'pow', p: p.i, kind: d.kind, x: d.x, z: d.z }); }
          else g.ev.push({ e: 'eat', p: p.i, x: d.x, z: d.z });
          return false;
        }
        if (e < r + 1.5) { d.x += dx / e * 9 * dt; d.z += dz / e * 9 * dt; }
      }
      return true;
    });
    const live = g.ps.filter(p => p.alive);
    if (g.t <= 0 || live.length <= 1) {
      g.over = true;
      live.sort((a, b) => b.m - a.m).forEach((p, i) => p.place = i + 1);
      g.ev.push({ e: 'end' });
    }
  }
  return { create, step, move, radius, speed, cost, aim, think, MAPS, R0, T, MIN, DRY, CHARS };
})();
if (typeof module !== 'undefined') module.exports = SIM;
