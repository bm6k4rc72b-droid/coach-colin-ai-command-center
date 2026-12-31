// The squad follows, holds, flanks, hacks and rockets. Trust and memory carry from Ombra's idea of a team that answers.
const MATES = [];
function spawnSquad() {
  MATES.length = 0;
  const marks = { rex: 0x3d6ad6, cody: 0xd08930, echo: 0x7aa0b8, fives: 0x3a78c8 };
  [['rex', -2.2, -22], ['cody', 2.4, -22.4], ['echo', -3.6, -24], ['fives', 3.8, -24.2]].forEach(([id, x, z], i) => {
    const body = makeHuman('clone', marks[id]);
    const m = { id, C: CREW[id], side: 'squad', kind: 'clone', pos: V3(x, H(x, z), z), yaw: 0, hp: 120, max: 120, alive: true, gun: id === 'fives' ? 'dc15a' : 'dc15a', ammo: 28, reserve: 160, cool: 0, order: null, role: 'WITH YOU', g: body.g, bones: body.bones, mo: null, tgt: null, hackT: 0 };
    m.g.position.copy(m.pos); MATES.push(m); mindOf(id);
  });
}
function command(text, src = 'text') {
  text = String(text || '').trim(); if (!text) return null;
  caption('me', text); STAT.orders++;
  const r = hear(text);
  if (r.act === 'quietmode') { RULE.fire = 'hold'; return r; }
  if (r.act === 'loudmode') { RULE.fire = 'free'; MATES.forEach(m => m.order = { act: 'snipe' }); return r; }
  if (!r.act) { const id = r.who[0] || 'rex'; say(id, 'nack'); return r; }
  let who = r.who.map(id => MATES.find(m => m.id === id)).filter(Boolean);
  if (!who.length) who = r.act === 'hack' ? [MATES.find(m => m.id === 'echo')] : r.act === 'rocket' ? [MATES.find(m => m.id === 'fives')] : MATES.slice();
  for (const m of who) {
    const mind = mindOf(m.id);
    if (mind.trust < 28 && (r.act === 'rocket' || r.act === 'flank') && mind.asked !== r.act) { mind.asked = r.act; say(m.id, 'nack'); toast(m.C.n + ' wants the order again', 'Ask once more and they will go.'); continue; }
    m.order = { act: r.act, t: 0 }; m.role = ({ rocket: 'ROCKET', hack: 'HACKING CONSOLE', flank: 'FLANKING', suppress: 'COVERING', hold: 'HOLD', follow: 'WITH YOU', snipe: 'FIRING', move: 'MOVING' })[r.act] || 'ORDER';
    say(m.id, r.act === 'rocket' || r.act === 'hack' || r.act === 'hold' || r.act === 'flank' ? r.act : 'ack');
    train(mind, r.act === 'hack' ? 'hack' : r.act === 'rocket' ? 'demo' : 'aim', 1.4);
    trust(mind, .6, text);
  }
  LASTORD = text; return r;
}
let LASTORD = '';
function squadTick(dt) {
  for (const m of MATES) {
    if (!m.alive) continue;
    m.cool = Math.max(0, m.cool - dt);
    const o = m.order;
    let tx = me.pos.x + (m.id === 'rex' ? -2 : m.id === 'cody' ? 2 : m.id === 'echo' ? -3.4 : 3.4);
    let tz = me.pos.z - 2.2, sp = 0;
    if (o) {
      o.t += dt;
      if (o.act === 'hold') { tx = m.pos.x; tz = m.pos.z; m.role = 'HOLD'; }
      if (o.act === 'flank') { tx = TOWER.pos.x + (m.id === 'cody' ? 16 : -16); tz = TOWER.pos.z - 6; m.role = 'FLANKING'; }
      if (o.act === 'hack') { tx = TERM.pos.x; tz = TERM.pos.z + 1.2; m.role = 'HACKING CONSOLE'; if (hypot(m.pos.x - TERM.pos.x, m.pos.z - TERM.pos.z) < 2.2) hackTick(m, dt); }
      if (o.act === 'rocket') { tx = m.pos.x; tz = m.pos.z; m.role = 'ROCKET'; if (o.t > .6 && !TOWER.down) { rocketAt(m.pos.clone().setY(m.pos.y + 1.4), V3(TOWER.pos.x - m.pos.x, 8, TOWER.pos.z - m.pos.z).normalize(), m); m.order = { act: 'hold', t: 0 }; } }
      if (o.act === 'suppress' || o.act === 'snipe') m.role = o.act === 'suppress' ? 'COVERING' : 'FIRING';
      if (o.act === 'follow') m.order = null;
    }
    const dx = tx - m.pos.x, dz = tz - m.pos.z, d = hypot(dx, dz);
    if (d > .6) { const v = (o && o.act === 'flank' ? 5.2 : 3.6); m.pos.x += dx / d * v * dt; m.pos.z += dz / d * v * dt; sp = v; m.yaw = atan2(dx, dz); }
    m.pos.y = H(m.pos.x, m.pos.z); m.g.position.copy(m.pos); m.g.rotation.y = m.yaw;
    walkPose(m, G.t + m.pos.x, sp);
    const foe = nearestFoe(m.pos, 46);
    m.tgt = foe;
    if (foe && (RULE.fire === 'free' || foe.fight || (o && (o.act === 'snipe' || o.act === 'suppress')))) { m.yaw = atan2(foe.pos.x - m.pos.x, foe.pos.z - m.pos.z); fireWeapon(m); }
  }
}
function nearestFoe(p, R) { let b = null, bd = R; for (const f of FOES) if (f.alive) { const d = f.pos.distanceTo(p); if (d < bd) { bd = d; b = f; } } return b; }
function hackTick(m, dt) {
  if (TERM.used) return;
  TERM.prog = Math.min(1, TERM.prog + dt / (4.2 - mindOf(m.id).sk.hack / 80));
  m.hackT += dt; if (m.hackT > .4) { m.hackT = 0; snd('hack'); }
  if (TERM.prog >= 1) { TERM.used = true; MISSION.path = 'hack'; MISSION.hacked = true; collapseTower(); trust(mindOf('echo'), 6, 'hacked the tower'); say('echo', 'ack'); caption('echo', 'Tower power is cut. It is coming down.'); }
}
