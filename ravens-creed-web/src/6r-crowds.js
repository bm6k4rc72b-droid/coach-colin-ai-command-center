// ===== Crowds: every realm beyond Valdrheim gets its own people walking its streets. Each has a name, a look that
// fits the place and something to say (E to talk). They stop to watch a fight, run from blades, gunfire and
// explosions, and can be struck down (Solmar's law will notice). They are built the first time you arrive and
// only move while you are there. =====
const CROWD = { list: [], defs: {}, built: {}, pts: {}, queue: [] };
const SYL = { a: ['Ar', 'Bel', 'Cor', 'Da', 'El', 'Fen', 'Gry', 'Hal', 'Is', 'Jo', 'Ka', 'Lu', 'Ma', 'Ne', 'Ol', 'Pe', 'Ro', 'Sa', 'Te', 'Vi', 'Wy', 'Ze'], b: ['ra', 'lin', 'do', 'mir', 'ssa', 'ren', 'ta', 'vo', 'nia', 'bel', 'ric', 'mo', 'sie', 'van'] };
const crowdName = () => pick(SYL.a) + pick(SYL.b);
function defineCrowd(realm, d) { CROWD.defs[realm] = Object.assign({ realm, count: 30 }, d); }

class Walker {
  constructor(def, p) {
    const look = def.look(); this.def = def; this.realm = def.realm; this.name = look.who || crowdName(); look.name = look.name || this.name;
    this.ch = new Char(look); scene.add(this.ch.root); this.k = (look.height || 1.75) / 1.75;
    this.pos = p.clone(); this.yaw = rand() * TAU; this.visY = p.y; this.state = 'idle'; this.timer = rr(0, 5); this.alive = true; this.hits = 0; this.fear = 0; this.from = new THREE.Vector3(); this.wp = null; this.stuck = 0; this.last = p.clone();
    this.speed = rr(1.1, 1.5) * (look.height < 1.5 ? 1.15 : 1); this.chat = def.lines ? pick(def.lines) : '';
    CROWD.list.push(this);
  }
  kill(by, dir) {
    if (!this.alive) return; this.alive = false; this.state = 'dead'; this.timer = 0; this.ch.action = null;
    const c = _v.set(this.pos.x, this.visY + 1.1 * this.k, this.pos.z); bloodBurst(c, dir ? dir.x : rr(-1, 1), dir ? dir.z : rr(-1, 1), 16); sfx('enemyDie');
    crowdScare(this.pos, 26); if (by === 'player') CRIME('murder', this.pos, this);
  }
  strike(by, dx, dz) { this.hits++; bloodBurst(_v.set(this.pos.x, this.visY + 1.1 * this.k, this.pos.z), dx, dz, 8); if (this.hits >= 2) { this.kill(by, _v.set(dx, 0, dz).clone()); return; } this.ch.play('hurt', 0.4); this.scare(player.pos, 9); if (by === 'player') CRIME('assault', this.pos, this); }
  shove(dir) { this.pos.x += dir.x * 1.5; this.pos.z += dir.z * 1.5; this.ch.play('hurt', 0.4); this.scare(this.pos.clone().sub(dir), 6); }
  scare(from, t = 8) { if (!this.alive) return; this.from.copy(from); this.fear = Math.max(this.fear, t); this.state = 'flee'; if (rand() < 0.3) floatText(_v.set(this.pos.x, this.visY + 2.1 * this.k, this.pos.z).clone(), pick(['Aaah!', 'Run!', 'Help!', 'No no no!', 'Get away!']), 'hurt'); }
  update(dt, dp) {
    const ch = this.ch, D = this.def;
    if (!this.alive) { ch.setState('lie'); this.timer += dt; if (this.timer > 40 && dp > 45) this.respawn(); }
    else if (UI_STATE.dialog && UI_STATE.dialog.walker === this || this.talkT > 0) { this.talkT -= dt; const ty = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z); this.yaw += angDiff(this.yaw, ty) * Math.min(1, dt * 6); ch.setState('idle'); }
    else if (this.state === 'flee') {
      this.fear -= dt; if (this.fear <= 0) { this.state = 'idle'; this.timer = rr(1, 3); }
      const ty = Math.atan2(this.pos.x - this.from.x, this.pos.z - this.from.z) + Math.sin(COMBAT.now * 0.7 + this.speed * 9) * 0.5; this.yaw += angDiff(this.yaw, ty) * Math.min(1, dt * 6);
      this.step(dt, 5.2); ch.setState('run');
    } else if (this.state === 'walk') {
      const dx = this.wp.x - this.pos.x, dz = this.wp.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.8) { this.state = 'idle'; this.timer = rr(2, 8); }
      else { this.yaw += angDiff(this.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 4); this.step(dt, this.speed); ch.setState('walk'); }
      this.stuck += dt; if (this.stuck > 1.5) { if (this.pos.distanceTo(this.last) < 0.6) { this.state = 'idle'; this.timer = 0.5; } this.last.copy(this.pos); this.stuck = 0; }
    } else {
      ch.setState('idle'); this.timer -= dt;
      // a fight nearby draws a crowd at a safe distance, a blade drawn close by sends them off
      if (COMBAT.inFight && dp < 22) this.scare(player.pos, 6);
      else if (this.timer < 0) { const P = crowdPoints(this.realm); if (P.length) { let q = pick(P); for (let i = 0; i < 4 && q.distanceTo(this.pos) > 60; i++) q = pick(P); this.wp = q; this.state = 'walk'; this.stuck = 0; this.last.copy(this.pos); } this.timer = rr(3, 8); }
    }
    if (this.alive) { this.pos.y = groundAt(this.pos.x, this.pos.z, this.pos.y + 0.5); if (D.inBounds && !D.inBounds(this.pos.x, this.pos.z)) { const P = crowdPoints(this.realm); if (P.length) this.pos.copy(pick(P)); } }
    this.visY += (this.pos.y - this.visY) * Math.min(1, dt * 12);
    const toP = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z); ch.look = angDiff(this.yaw, toP); ch.lookOn = this.alive && dp < 5 && Math.abs(ch.look) < 1.6;
    ch.root.position.set(this.pos.x, this.visY, this.pos.z); ch.root.rotation.y = this.yaw;
    if (dp < 45) ch.animate(dt); else if ((this.skip = (this.skip || 0) + 1) % 3 === 0) ch.animate(dt * 3);
  }
  step(dt, sp) {
    this.pos.x += Math.sin(this.yaw) * sp * dt; this.pos.z += Math.cos(this.yaw) * sp * dt; this.ch.phase += sp * dt / (1.6 * this.k) * TAU;
    const bx = this.pos.x, bz = this.pos.z; collideCircle(this.pos, 0.35, 1.7 * this.k); if (Math.hypot(this.pos.x - bx, this.pos.z - bz) > 0.02 && this.state === 'flee') this.yaw += rr(-1.2, 1.2) * dt * 6;
  }
  respawn() { const P = crowdPoints(this.realm); const far = P.filter((q) => q.distanceTo(player.pos) > 50); if (!far.length) return; this.pos.copy(pick(far)); this.alive = true; this.hits = 0; this.state = 'idle'; this.timer = rr(1, 4); this.fear = 0; this.visY = this.pos.y; }
}
// walkable points: the realm's own list, or sampled round its centre and kept where nothing stands
function crowdPoints(realm) {
  if (CROWD.pts[realm]) return CROWD.pts[realm];
  const D = CROWD.defs[realm]; if (!D) return [];
  let P = D.points ? D.points() : [];
  if (!P.length && D.centre) for (let i = 0; i < 900 && P.length < 260; i++) { const a = rand() * TAU, r = Math.sqrt(rand()) * D.radius, x = D.centre.x + Math.cos(a) * r, z = D.centre.z + Math.sin(a) * r; if (D.inBounds && !D.inBounds(x, z)) continue; const y = groundAt(x, z, 4); if (y < -2 || y > 3) continue; if (pointBlocked(x, y + 1, z) || pointBlocked(x + 0.8, y + 1, z) || pointBlocked(x - 0.8, y + 1, z) || pointBlocked(x, y + 1, z + 0.8) || pointBlocked(x, y + 1, z - 0.8)) continue; P.push(new THREE.Vector3(x, y, z)); }
  return (CROWD.pts[realm] = P);
}
function crowdScare(p, r) { for (const w of CROWD.list) if (w.alive && w.pos.distanceTo(p) < r) w.scare(p, rr(6, 11)); }
NOISE = (p, r) => crowdScare(p, r);
// strikes that miss every foe can still land on a bystander
const _resolveHitCrowd = resolveHit;
resolveHit = function (A, name) {
  _resolveHitCrowd(A, name);
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  for (const w of CROWD.list) { if (!w.alive) continue; const dx = w.pos.x - player.pos.x, dz = w.pos.z - player.pos.z, d = Math.hypot(dx, dz); if (d > A.range + 0.4 || Math.abs(w.pos.y - player.pos.y) > 2.5) continue; if (A.arc < Math.PI && Math.acos(clamp((dx * fx + dz * fz) / (d || 1), -1, 1)) > A.arc) continue; w.strike('player', dx / (d || 1), dz / (d || 1)); }
};
// E: talk to whoever is closest
const _findInteractCrowd = findInteract;
findInteract = function () {
  const b = _findInteractCrowd(); if (b) return b;
  let best = null, bd = 2.6; for (const w of CROWD.list) { if (!w.alive || w.state === 'flee') continue; const d = Math.hypot(w.pos.x - player.pos.x, w.pos.z - player.pos.z); if (d < bd) { bd = d; best = w; } }
  return best ? { label: `Talk to ${best.name}`, walker: best } : null;
};
const _interactCrowd = interact;
interact = function () {
  const it = PROMPT_TARGET; if (it && it.walker && !UI_STATE.dialog) { const w = it.walker; w.talkT = 4; w.ch.play('talk', 2.5); player.yaw = Math.atan2(w.pos.x - player.pos.x, w.pos.z - player.pos.z); sfx('greet'); const line = w.def.lines ? (rand() < 0.5 ? w.chat : pick(w.def.lines)) : '…'; toast(`${w.name}: “${line}”`); return; }
  return _interactCrowd();
};
function updateCrowds(dt) {
  const here = realmAt(player.pos.x, player.pos.z);
  // only the realm you stand in keeps its people: the rest are freed, so crowds never pile up in memory
  if (here !== CROWD.cur) { CROWD.cur = here; CROWD.queue.length = 0; for (let i = CROWD.list.length - 1; i >= 0; i--) { const w = CROWD.list[i]; if (w.realm === here) continue; scene.remove(w.ch.root); w.ch.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); CROWD.list.splice(i, 1); CROWD.built[w.realm] = false; } }
  if (here && CROWD.defs[here] && !CROWD.built[here]) { CROWD.built[here] = true; const D = CROWD.defs[here], P = crowdPoints(here); for (let i = 0; i < D.count && P.length; i++) CROWD.queue.push([D, pick(P)]); }
  for (let n = 0; n < 2 && CROWD.queue.length; n++) { const [D, p] = CROWD.queue.shift(); try { new Walker(D, p); } catch (e) { console.warn('walker', e); } }
  for (const w of CROWD.list) {
    const on = w.realm === here; if (!on) { w.ch.root.visible = false; continue; }
    const dp = Math.hypot(player.pos.x - w.pos.x, player.pos.z - w.pos.z); w.ch.root.visible = dp < 150; if (dp > 150 && w.alive && w.state !== 'flee') continue;
    w.update(dt, dp);
  }
}
const _updHudCrowd = updateCombatHud;
updateCombatHud = function (dt) { try { updateCrowds(dt); } catch (e) { console.warn('crowds', e); } _updHudCrowd(dt); };

// ---------------------------------------------------------------- who lives where
const _hx = (a) => pick(a);
defineCrowd('dream', { centre: REALM.dream, radius: 120, count: 28,
  look: () => { const kid = rand() < 0.25; return { height: kid ? rr(1.15, 1.4) : rr(1.62, 1.9), skin: pick(SKINS), hair: pick(HAIRS), hairStyle: pick(['short', 'long', 'bun']), eyes: 0x2a1a10, top: _hx([0xff7aa8, 0x7ac8ff, 0xffd84a, 0x9aef8a, 0xffffff, 0xc89aff]), sleeve: _hx([0xffffff, 0xffe0f0, 0xd0f0ff]), pants: _hx([0x3a4a8a, 0xd8c8a8, 0x2a2a3a, 0xff9ab8]), boots: 0xffffff, trim: 0xffd84a, belt: 0x6a4a2a, gloves: 0xf0d0b0, bareArms: rand() < 0.5 }; },
  lines: ['Have you ridden the great wheel yet? You can see the whole park from the top!', 'The fireworks start at nightfall. Get a spot by the fountain.', 'My daughter wished on the fountain for a dragon. I hope it was a small one.', 'The castle bells play a different song every hour.', 'Try the honey-cakes by the carousel. Trust me.', 'The Locksmith sells keys to doors that are not there. I bought three.', 'I came for one day. That was a year ago. I do not mind.'] });
defineCrowd('raven', { centre: REALM.raven, radius: 170, count: 32, inBounds: (x, z) => Math.abs(x - REALM.raven.x) < 172 && Math.abs(z - REALM.raven.z) < 172,
  look: () => ({ height: rr(1.62, 1.92), skin: pick(SKINS), hair: pick(HAIRS), hairStyle: pick(['short', 'long']), eyes: 0x2a1a10, top: _hx([0x2a2a2e, 0x3a3230, 0x1e2228, 0x4a3a2a, 0x2a2a3a]), sleeve: _hx([0x2a2a2e, 0x1a1a1e, 0x3a3a40]), pants: _hx([0x1a1a1e, 0x2a2a30, 0x3a3228]), boots: 0x141414, trim: _hx([0x8a2a2a, 0x6a6a70, 0xa08a50]), belt: 0x1a1414, gloves: 0x1a1a1a, hood: rand() < 0.3 ? 0x1a1a1e : undefined }),
  lines: ['Keep your head down after dark. The Gutter-Reavers own the night here.', 'They say a man in a raven mask hunts the hunters. I say good.', 'The rain has not stopped in nine years.', 'The Belfry Yard? Nobody goes there. Something lives on the clock tower.', 'That black car with the wings, did you see it? Faster than sin.', 'There is a door by the old rift that glows pink. People come back from it sunburnt.', 'The coffee here tastes of rust. Everything does.'] });
defineCrowd('galdra', { count: 22,
  points: () => { const C = GAL.C, P = []; const add = (x0, x1, z0, z1, n) => { for (let i = 0; i < n; i++) { const x = C.x + rr(x0, x1), z = C.z + rr(z0, z1); if (!pointBlocked(x, 1, z)) P.push(new THREE.Vector3(x, 0, z)); } }; add(-3.5, 3.5, 25, 168, 70); add(-55, 55, -146, -84, 60); add(-18, 18, -190, -152, 30); add(-4.5, 4.5, -72, 12, 20); return P; },
  look: () => { const s = rand() < 0.6; return { height: s ? rr(1.45, 1.7) : rr(1.65, 1.9), skin: pick(SKINS), hair: pick(HAIRS), hairStyle: pick(['short', 'long', 'bun']), eyes: 0x2a1a10, top: _hx([0x1a1a2a, 0x2a1a2e, 0x1e1e1e]), sleeve: _hx([0x1a1a2a, 0x222230]), pants: 0x1a1a22, boots: 0x141414, trim: _hx([0x3a5a8a, 0x8a3a2a, 0x2e5a36, 0x5a3a7a]), belt: 0x2a1a10, gloves: 0x1a1a1a, hood: rand() < 0.4 ? 0x1a1a2a : undefined }; },
  lines: ['Second-years are not allowed in the Undercroft. Neither is anyone, actually.', 'The candles in the Great Hall have not been lit by hand in four hundred years.', 'Vígdís made my staff. It sneezes when it is cold.', 'Do not feed the owls in the owlery. They remember.', 'The Star Tower clock is three minutes fast. On purpose. Nobody knows why.', 'I failed rune-singing again. My tea turned into a frog.', 'Something under the castle has been breathing louder this winter.'] });
