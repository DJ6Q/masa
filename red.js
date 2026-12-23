// MASA en red: salas, conexión y copia compacta de la partida.
// El anfitrión calcula la partida. Cada participante publica solo su último estado; lo que se pierda, lo tapa el siguiente.
const RED = (() => {
  // ---------- Copia compacta (debe caber en 4 KB) ----------
  const AB = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter(c => c !== '\\').join(''), B = AB.length;
  const lim = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
  const e1 = v => AB[lim(Math.round(v), 0, B - 1)], e2 = v => { v = lim(Math.round(v), 0, B * B - 1); return AB[Math.floor(v / B)] + AB[v % B]; };
  const pos = v => e2((v + 26) * 150);
  const reader = s => { let i = 0; const n = () => Math.max(0, AB.indexOf(s[i++])); return { more: () => i < s.length, n, n2: () => n() * B + n(), pos() { return this.n2() / 150 - 26; } }; };
  const KINDS = ['lava', 'hielo', 'metal'], EV = ['shot', 'hit', 'splat', 'eat', 'chew', 'spawn', 'pow', 'kill', 'end', 'back', 'bump'];
  const r1 = v => Math.round(v * 10), r2 = v => Math.round(v * 100);

  const packEvent = e => e1(EV.indexOf(e.e)) + e1((e.p ?? -1) + 1) + e1((e.by ?? e.q ?? e.c ?? -1) + 1) + pos(e.x || 0) + pos(e.z || 0) + e1(e.m || 0) + e1(KINDS.indexOf(e.el || e.kind) + 1);
  function pack(g, seq, evs) {
    const o = {
      t: r2(g.t), R: r2(g.R), o: g.over ? 1 : 0,
      ps: g.ps.map(p => [r2(p.x), r2(p.z), r1(p.vx), r1(p.vz), r2(p.dx), r2(p.dz), r1(p.m), Math.round(p.max), p.kills, KINDS.indexOf(p.el) + 1, r1(Math.max(0, p.elT)), p.slow > 0 ? 1 : 0, p.alive ? 1 : 0, p.place, r1(p.hurt), p.last, r1(p.dry), p.choc ? 1 : 0]),
      sh: g.shots.slice(-50).map(s => e2(s.id % 8000) + pos(s.x) + pos(s.z) + e2((Math.atan2(s.dz, s.dx) + 3.1416) * 1000) + e1(s.o * 4 + KINDS.indexOf(s.el) + 1) + e1(s.d * 5) + e1(s.m)).join(''),
      fi: g.fires.slice(-30).map(f => e2(f.id % 8000) + pos(f.x) + pos(f.z) + e1(f.t * 20)).join(''),
      ev: [seq, evs.map(packEvent).join('')],
    };
    // Los poderes van primero, para que nunca se queden fuera si hay demasiados trozos.
    const all = [...g.drops.filter(d => d.kind), ...g.drops.filter(d => !d.kind).slice(-255)];
    o.dr = all.map(d => e2(d.id % 8000) + pos(d.x) + pos(d.z) + e1((d.kind ? 5 + KINDS.indexOf(d.kind) : d.c + 1) * 11 + Math.min(10, Math.round(Math.cbrt(d.m) * 2.5)))).join('');
    return o;
  }

  // Vuelca una copia recibida en la partida local. me = mi puesto en la partida del anfitrión; aquí siempre soy el 0.
  function apply(g, s, me, last) {
    const w = i => i === me ? 0 : i === 0 ? me : i, num = (v, a, b) => lim(Number(v), a, b);
    g.t = num(s.t, 0, 9000) / 100; g.R = num(s.R, 0, 2200) / 100;
    const first = !g.synced; g.synced = true;
    s.ps.slice(0, 4).forEach((a, i) => {
      const p = g.ps[w(i)], [x, z, vx, vz, dx, dz, m, max, kills, el, elT, slow, alive, place, hurt, lst, dry, choc] = a.map(v => num(v, -99999, 99999));
      p.sx = lim(x / 100, -24, 24); p.sz = lim(z / 100, -24, 24); p.svx = vx / 10; p.svz = vz / 10;
      if (first || Math.hypot(p.sx - p.x, p.sz - p.z) > 4) { p.x = p.sx; p.z = p.sz; }
      p.dx = dx / 100; p.dz = dz / 100; p.m = lim(m / 10, 0, 5000); p.max = max; p.kills = kills;
      p.el = KINDS[el - 1] || null; p.elT = elT / 10; p.slow = slow; p.alive = !!alive; p.place = place; p.hurt = hurt / 10; p.last = lst < 0 ? -1 : w(lim(lst, 0, 3)); p.dry = dry / 10; p.choc = !!choc;
    });
    const keep = (old, str, make) => { const by = new Map(old.map(o => [o.id, o])), out = [], r = reader(String(str).slice(0, 4000)); while (r.more()) { const id = r.n2(), n = make(r); n.id = id; const o = by.get(id); out.push(o ? Object.assign(o, n) : Object.assign(n, { x: n.sx ?? n.x, z: n.sz ?? n.z, fresh: true })); } return out; };
    g.shots = keep(g.shots, s.sh, r => { const x = r.pos(), z = r.pos(), a = r.n2() / 1000 - 3.1416, q = r.n(), d = r.n() / 5, m = r.n(); return { x, z, dx: Math.cos(a), dz: Math.sin(a), o: w(Math.min(3, q >> 2)), el: KINDS[(q & 3) - 1] || null, d, m, max: 13.5 }; });
    g.fires = keep(g.fires, s.fi, r => ({ x: r.pos(), z: r.pos(), t: r.n() / 20 }));
    g.drops = keep(g.drops, s.dr, r => { const sx = r.pos(), sz = r.pos(), q = r.n(), c = Math.floor(q / 11); return { sx, sz, m: Math.pow(q % 11 / 2.5, 3), kind: c > 4 ? KINDS[c - 5] : null, c: c > 4 ? -1 : c > 0 ? w(c - 1) : -1 }; });
    for (const d of g.drops) if (d.fresh) { d.fresh = false; d.y = first ? 0 : .8; d.vy = first ? 0 : 3; }
    // Sucesos nuevos desde la última copia
    const [seq, str] = s.ev, r = reader(String(str).slice(0, 400)), evs = [];
    while (r.more()) {
      const e = EV[r.n()], p = r.n() - 1, q = r.n() - 1, x = r.pos(), z = r.pos(), m = r.n(), k = KINDS[r.n() - 1] || null, b = q < 0 ? -1 : w(Math.min(3, q));
      evs.push({ e, p: p < 0 ? 0 : w(Math.min(3, p)), by: b, q: Math.max(0, b), c: b, x, z, m, el: k, kind: k || 'lava' });
    }
    evs.forEach((e, i) => { if (e.e && e.e !== 'end' && seq - evs.length + i >= last) g.ev.push(e); });
    if (s.o && !g.over) { g.over = true; g.ev.push({ e: 'end', p: 0 }); }
    return Number(seq) || 0;
  }
  // Avance entre copias: mi bicho responde al momento y los demás se mueven con suavidad.
  function glide(g, dt) {
    const me = g.ps[0];
    g.t = Math.max(0, g.t - dt); me.cd -= dt;
    for (const p of g.ps) if (p.alive) {
      p.sx += p.svx * dt; p.sz += p.svz * dt;
      const k = Math.min(1, dt * (p === me ? 3.5 : 11));
      if (p === me) SIM.move(g, p, dt); else { p.vx = p.svx; p.vz = p.svz; p.x += p.vx * dt; p.z += p.vz * dt; }
      const f = p === me ? .08 : 0;
      p.x += (p.sx + p.svx * f - p.x) * k; p.z += (p.sz + p.svz * f - p.z) * k;
    }
    for (const s of g.shots) { s.x += s.dx * 25 * dt; s.z += s.dz * 25 * dt; s.d += 25 * dt; }
    for (const f of g.fires) f.t -= dt;
    const k = Math.min(1, dt * 12);
    for (const d of g.drops) { d.vy -= 22 * dt; d.y = Math.max(0, d.y + d.vy * dt); d.x += (d.sx - d.x) * k; d.z += (d.sz - d.z) * k; }
  }

  // ---------- Conexión ----------
  const late = (p, ms, why) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error(why)), ms))]);
  // Dentro de Claude: sala del propio artifact.
  async function viaRoom(code, host, on) {
    const room = await late(window.claude.use('room'), 15000, 'cuenta');
    if (!room) throw Error('cuenta');
    const n = await late(room.join('masa-' + code), 12000, 'red').catch(e => { throw Error(e.code === 'not_granted' || e.code === 'not_permitted' ? 'cuenta' : 'red'); });
    const lost = () => on.lost();
    n.onPeers(c => {
      for (const p of [...c.joined, ...c.updated]) if (!p.sameTab && p.kind === 'viewer' && p.presence.d) on.data(p.peer, p.presence.d);
      for (const p of c.left) on.left(p.peer);
    }, lost);
    let me = null;
    for (let i = 0; i < 50 && !me; i++) { me = n.peers().find(p => p.sameTab)?.peer; if (!me) await new Promise(r => setTimeout(r, 100)); }
    if (!me) { n.leave(); throw Error('red'); }
    return { me, send: d => { n.presence({ d }).catch(() => {}); }, close: () => { n.leave().catch(() => {}); } };
  }
  // En una web propia: conexión directa entre navegadores.
  const lib = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'; s.onload = ok; s.onerror = () => no(Error('red')); document.head.append(s); });
  async function viaPeer(code, host, on) {
    await lib();
    const id = 'masa-tarta-' + code, peer = host ? new Peer(id) : new Peer(), conns = new Map();
    let last = null;
    const wire = c => {
      c.on('open', () => { conns.set(c.peer, c); if (last) c.send(last); });
      c.on('data', d => on.data(c.peer, d));
      const bye = () => { if (conns.delete(c.peer)) on.left(c.peer); };
      c.on('close', bye); c.on('error', bye);
    };
    await late(new Promise((ok, no) => {
      peer.on('error', e => no(Error(e.type === 'unavailable-id' ? 'usado' : e.type === 'peer-unavailable' ? 'sala' : 'red')));
      peer.on('open', () => {
        if (host) { peer.on('connection', wire); return ok(); }
        const c = peer.connect(id, { serialization: 'json', reliable: true }); wire(c); c.on('open', ok);
      });
    }), 15000, 'sala').catch(e => { peer.destroy(); throw e; });
    return { me: peer.id, send: d => { last = d; for (const c of conns.values()) c.send(d); }, close: () => peer.destroy() };
  }
  const open = (code, host, on) => (window.claude?.use ? viaRoom : viaPeer)(code, host, on);
  return { pack, apply, glide, open };
})();
if (typeof module !== 'undefined') module.exports = RED;
