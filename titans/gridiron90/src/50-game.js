// Match rules, play calling, 22-player AI, user control.
const keys = {}, hits = {};
addEventListener('keydown', e => { if (!keys[e.code]) hits[e.code] = 1; keys[e.code] = 1; audioStart(); if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = 0; });
const mouse = { x: 0, y: 0, down: 0 };
addEventListener('mousedown', e => { mouse.down = 1; audioStart(); });
addEventListener('mouseup', () => { mouse.down = 0; });

const G = {
  screen: 'title', user: 'sf', home: 'sf', stadium: 'sf',
  poss: 'sf', dir: 1, ballOn: 35, down: 1, toGo: 10,
  score: { sf: 0, den: 0 }, q: 1, clock: 300, play: 25, running: 0,
  phase: 'call', msg: '', plays: 0, hype: 0.2, slow: 1, hitFlash: 0,
  offPlay: OFF_PLAYS[0], defPlay: DEF_PLAYS[0],
  players: [], ball: null, carrier: null, ctrl: null, thrown: null,
  quarterLen: 300
};

function other(t) { return t === 'sf' ? 'den' : 'sf'; }
function sideOf(p) { return p.team === G.poss ? 'off' : 'def'; }

function losZ() { return (G.ballOn - 50) * YD * G.dir; }
function yardLineFromZ(z) {
  const y = z / YD * G.dir + 50;
  return Math.max(0, Math.min(100, y));
}

function makeSide(team, offense) {
  const S = STARTERS[team], home = team === G.home, list = [];
  const add = (num, role) => {
    const rec = playerOf(team, num);
    const mesh = makePlayer(team, rec, home);
    list.push({
      team, num, name: rec[2], pos: rec[0], role, rec,
      spd: rec[3], acc: rec[4], agi: rec[5], str: rec[6], awr: rec[7], skill: rec[8],
      x: 0, z: 0, y: 0, vx: 0, vz: 0, yaw: offense ? (G.dir > 0 ? 0 : Math.PI) : (G.dir > 0 ? Math.PI : 0),
      stance: 'idle', mesh, route: null, block: null, cover: null, down: 0, rag: null, juke: 0, jukeCd: 0
    });
  };
  if (offense) {
    add(S.QB, 'QB'); add(S.RB, 'RB'); add(S.FB, 'FB'); add(S.WR[0], 'WR1'); add(S.WR[1], 'WR2'); add(S.TE, 'TE');
    S.OL.forEach((n, i) => add(n, 'OL' + i));
  } else {
    S.DL.forEach((n, i) => add(n, 'DL' + i));
    S.LB.forEach((n, i) => add(n, 'LB' + i));
    S.DB.forEach((n, i) => add(n, 'DB' + i));
  }
  return list;
}

function clearPlayers() {
  for (const p of G.players) scene.remove(p.mesh);
  G.players = [];
  if (G.ball && G.ball.mesh) scene.remove(G.ball.mesh);
}

function lineup(kind) {
  clearPlayers();
  const off = makeSide(G.poss, true), def = makeSide(other(G.poss), false);
  G.players = off.concat(def);
  const los = losZ(), d = G.dir;
  const put = (role, x, dz) => { const p = G.players.find(q => q.role === role && q.team === (role.startsWith('D') ? other(G.poss) : G.poss)); if (!p) return; p.x = x; p.z = los + dz * d; };
  // offense, yards behind LOS are negative dz
  put('QB', 0, G.offPlay.form === 'Shotgun' ? -5 : -1.4);
  put('RB', 0, G.offPlay.form === 'Shotgun' ? -3.2 : -6.5);
  put('FB', 0, -4.2);
  put('WR1', -18, -0.8); put('WR2', 18, -0.8); put('TE', 8.5, -0.6);
  [-4.2, -2.1, 0, 2.1, 4.2].forEach((x, i) => put('OL' + i, x, -0.4));
  [-3.2, 0, 3.2].forEach((x, i) => put('DL' + i, x, 1.1));
  const lbX = G.defPlay.form === 'Nickel' ? [-6, -2, 2] : [-7, -2.4, 2.4, 7];
  lbX.forEach((x, i) => put('LB' + i, x, 4.2));
  if (G.defPlay.form === 'Nickel') put('LB3', 12, -0.5);
  put('DB0', -18, 6); put('DB1', 18, 6); put('DB2', -8, 12); put('DB3', 8, 13);
  if (kind === 'kickoff') {
    const kicker = G.players.find(p => p.role === 'QB');
    // reuse skill players as coverage; kicker stands deep
    G.players.filter(p => p.team === G.poss).forEach((p, i) => { p.x = -20 + i * 4; p.z = los - 2 * d; });
    if (kicker) { kicker.x = 0; kicker.z = los - 8 * d; kicker.role = 'K'; }
    G.players.filter(p => p.team !== G.poss).forEach((p, i) => { p.x = -16 + (i % 6) * 6; p.z = los + (18 + Math.floor(i / 6) * 8) * d; });
    const ret = G.players.find(p => p.team !== G.poss && p.role === 'RB') || G.players.find(p => p.team !== G.poss);
    ret.x = 0; ret.z = los + 42 * d; ret.role = 'KR';
  }
  for (const p of G.players) { p.mesh.position.set(p.x, 0, p.z); p.stance = p.team === G.poss ? (p.role.startsWith('OL') ? 'stance' : 'idle') : 'idle'; }
  if (!G.ball) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: 0x6b3a22, roughness: 0.45 }));
    mesh.scale.set(1, 0.72, 0.72); mesh.castShadow = true; scene.add(mesh);
    G.ball = { mesh, x: 0, y: 0.4, z: los, vx: 0, vy: 0, vz: 0, live: 0 };
  }
  G.ball.x = 0; G.ball.y = 0.35; G.ball.z = los; G.ball.live = 0; G.ball.mesh.position.set(0, 0.35, los);
  G.carrier = null; G.thrown = null;
  G.ctrl = G.players.find(p => p.team === G.user && (G.user === G.poss ? p.role === 'QB' : p.role === 'LB1' || p.role === 'LB0'));
}

function assignRoutes() {
  const play = G.offPlay;
  const recs = ['WR1', 'WR2', 'TE', 'RB'];
  recs.forEach((role, i) => {
    const p = G.players.find(q => q.team === G.poss && q.role === role);
    if (!p) return;
    const r = (play.routes && play.routes[i]) || (play.kind === 'run' ? 'block' : 'curl');
    p.route = { kind: r, t: 0, side: Math.sign(p.x) || 1 };
  });
  const dbs = G.players.filter(p => p.team !== G.poss && p.role.startsWith('DB'));
  const targets = G.players.filter(p => p.team === G.poss && ['WR1', 'WR2', 'TE', 'RB'].includes(p.role));
  dbs.forEach((db, i) => { db.cover = targets[i % targets.length]; });
}

function snapBall() {
  if (G.phase !== 'presnap' && G.phase !== 'call') return;
  G.phase = 'live'; G.running = 1; G.play = 25;
  SFX.snap(); SFX.whistle();
  crowdTo(G.down >= 3 ? 0.55 : 0.28);
  assignRoutes();
  const qb = G.players.find(p => p.team === G.poss && p.role === 'QB');
  G.carrier = qb; G.ball.live = 1;
  if (G.user === G.poss) G.ctrl = qb;
  hideCall();
  banner(G.offPlay.name);
}

function startKickoff() {
  G.phase = 'kickoff'; G.offPlay = { id: 'ko', name: 'Kickoff', kind: 'kickoff' };
  G.ballOn = 35; G.dir = G.poss === G.home ? 1 : -1;
  // kicking team is not possession; receiving team is G.poss after we set kicker as other
  lineup('kickoff');
  G.phase = 'presnap';
  banner('Kickoff');
  showKickPrompt();
}

function kickNow() {
  const k = G.players.find(p => p.role === 'K') || G.players.find(p => p.team !== G.poss);
  SFX.kick();
  G.ball.live = 1; G.ball.x = k.x; G.ball.z = k.z; G.ball.y = 0.4;
  G.ball.vx = (Math.random() - 0.5) * 2; G.ball.vy = 14; G.ball.vz = G.dir * 22;
  G.phase = 'live'; G.running = 1; G.carrier = null; G.thrown = 'kick';
  k.stance = 'kick';
}

function moveToward(p, tx, tz, speed, dt) {
  const dx = tx - p.x, dz = tz - p.z, dist = Math.hypot(dx, dz) || 1;
  const sp = speed * (0.55 + p.spd / 180);
  const vx = dx / dist * sp, vz = dz / dist * sp;
  p.vx += (vx - p.vx) * Math.min(1, dt * (6 + p.acc / 20));
  p.vz += (vz - p.vz) * Math.min(1, dt * (6 + p.acc / 20));
  p.x += p.vx * dt; p.z += p.vz * dt;
  if (Math.hypot(p.vx, p.vz) > 0.4) p.yaw = Math.atan2(p.vx, p.vz);
  p.x = Math.max(-HALF_W - 1, Math.min(HALF_W + 1, p.x));
}

function routeTarget(p, los) {
  const r = p.route; if (!r) return [p.x, p.z + G.dir * 8];
  const t = r.t, side = r.side, d = G.dir;
  if (r.kind === 'go') return [p.x, los + d * (6 + t * 9)];
  if (r.kind === 'slant') return t < 0.45 ? [p.x, los + d * (2 + t * 8)] : [p.x - side * (t - 0.45) * 10, los + d * (6 + (t - 0.45) * 6)];
  if (r.kind === 'curl') return t < 0.7 ? [p.x, los + d * (3 + t * 8)] : [p.x, los + d * 8];
  if (r.kind === 'flat') return [p.x + side * t * 8, los + d * (1 + t * 2)];
  if (r.kind === 'out') return t < 0.5 ? [p.x, los + d * (2 + t * 8)] : [p.x + side * (t - 0.5) * 12, los + d * 6];
  if (r.kind === 'post') return t < 0.55 ? [p.x, los + d * (3 + t * 9)] : [p.x - side * (t - 0.55) * 10, los + d * (8 + (t - 0.55) * 8)];
  if (r.kind === 'corner') return t < 0.55 ? [p.x, los + d * (3 + t * 9)] : [p.x + side * (t - 0.55) * 10, los + d * (8 + (t - 0.55) * 8)];
  if (r.kind === 'seam') return [p.x * 0.4, los + d * (4 + t * 9)];
  if (r.kind === 'drag') return [p.x - side * t * 10, los + d * 3];
  if (r.kind === 'hitch') return [p.x, los + d * Math.min(5, 2 + t * 6)];
  return [p.x, p.z];
}

function userMove(dt) {
  const p = G.ctrl; if (!p || p.rag || G.phase !== 'live') return;
  let ax = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  let az = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const pad = pads && pads[0];
  if (pad) {
    if (Math.abs(pad.axes[0]) > 0.18) ax = pad.axes[0];
    if (Math.abs(pad.axes[1]) > 0.18) az = -pad.axes[1];
    if (pad.buttons[0] && pad.buttons[0].pressed) hits.Space = hits.Space || 1;
    if (pad.buttons[1] && pad.buttons[1].pressed) hits.KeyQ = 1;
    if (pad.buttons[2] && pad.buttons[2].pressed) hits.KeyE = 1;
    if (pad.buttons[5] && pad.buttons[5].pressed) hits.ShiftLeft = 1;
  }
  const sprint = keys.ShiftLeft || keys.ShiftRight ? 1.18 : 1;
  const sp = (3.4 + p.spd / 22) * sprint;
  if (ax || az) {
    const len = Math.hypot(ax, az) || 1;
    p.vx += ((ax / len) * sp - p.vx) * Math.min(1, dt * 8);
    p.vz += ((az / len) * sp - p.vz) * Math.min(1, dt * 8);
    p.x += p.vx * dt; p.z += p.vz * dt;
    p.yaw = Math.atan2(p.vx, p.vz);
  }
  if (hits.KeyQ && p.jukeCd <= 0) { p.juke = ax >= 0 ? 1 : -1; p.jukeCd = 0.45; p.x += p.juke * 0.8; SFX.hit(0); }
  if (hits.KeyE) { p.stance = 'dive'; p.vz += G.dir * 2; }
  p.jukeCd = Math.max(0, p.jukeCd - dt); if (p.jukeCd <= 0) p.juke = 0;
}

function throwTo(rec) {
  const qb = G.carrier; if (!qb || qb.role !== 'QB' || G.thrown) return;
  const dist = Math.hypot(rec.x - qb.x, rec.z - qb.z);
  const t = Math.max(0.35, dist / (16 + qb.skill / 12));
  G.ball.x = qb.x; G.ball.y = 1.7; G.ball.z = qb.z;
  G.ball.vx = (rec.x + rec.vx * t - qb.x) / t;
  G.ball.vz = (rec.z + rec.vz * t - qb.z) / t;
  G.ball.vy = (1.2 - G.ball.y) / t + 0.5 * 9.8 * t;
  G.thrown = rec; G.carrier = null; qb.stance = 'throw';
  banner(rec.name.split(' ').pop());
}

function tackle(def, car, force) {
  const closing = Math.hypot(def.vx - car.vx, def.vz - car.vz);
  const power = (def.str / 100) * (0.6 + closing / 8) * (force ? 1.6 : 1);
  const big = power > 1.15 || force;
  const ix = car.x - def.x, iz = car.z - def.z, il = Math.hypot(ix, iz) || 1;
  SFX.hit(big); cam.shake = big ? 0.55 : 0.18;
  if (big) {
    spawnRagdoll(car, ix / il, iz / il, 6 + power * 5);
    car.flat = 1.6;
    G.slow = 0.28; G.hitFlash = 1; cam.mode = 'hit';
    crowdTo(0.85); banner('BIG HIT');
  } else car.down = 0.7;
  endPlay(big ? 'Hit out of bounds of the play' : 'Tackle', car);
}

function endPlay(why, car) {
  if (G.phase !== 'live') return;
  G.phase = 'dead'; G.running = 0; SFX.whistle();
  const z = car ? car.z : G.ball.z;
  const yds = yardLineFromZ(z);
  const gained = (yds - G.ballOn) * (G.dir === (G.poss === G.home ? 1 : -1) || true ? 1 : 1);
  // ballOn is yards from offense's own goal. Convert spot:
  let spot = yds;
  // yardLineFromZ returns 0..100 from south goal. Offense direction G.dir +1 means own goal is 0.
  if (G.dir < 0) spot = 100 - yds;
  const gain = spot - G.ballOn;
  G.msg = why;
  setTimeout(() => afterPlay(spot, gain), TEST ? 1400 : 900);
}

function afterPlay(spot, gain) {
  if (G.holdDead) return;
  cam.mode = 'broadcast'; G.slow = 1;
  if (spot >= 100) { scoreTD(); return; }
  if (spot <= 0) { scoreSafety(); return; }
  G.ballOn = Math.max(1, Math.min(99, spot));
  G.toGo -= gain;
  if (G.toGo <= 0) { G.down = 1; G.toGo = Math.min(10, 100 - G.ballOn); banner('First down'); crowdTo(0.6); }
  else {
    G.down++;
    if (G.down > 4) { changePoss(100 - G.ballOn); banner('Turnover on downs'); return; }
  }
  G.plays++;
  beginCall();
}

function scoreTD() {
  G.score[G.poss] += 6; SFX.td(); SFX.pa('td'); banner('TOUCHDOWN ' + TEAMS[G.poss].name);
  G.score[G.poss] += 1; // automatic PAT in the slice, documented
  G.plays++;
  kickoffBy(G.poss);
}
function scoreSafety() {
  G.score[other(G.poss)] += 2; banner('Safety'); kickoffBy(G.poss);
}
function changePoss(spot) { G.poss = other(G.poss); G.dir *= -1; G.ballOn = Math.max(1, Math.min(99, spot)); G.down = 1; G.toGo = Math.min(10, 100 - G.ballOn); beginCall(); }
function kickoffBy(team) {
  G.poss = other(team); // receiving team
  G.dir = G.poss === 'sf' ? 1 : -1;
  // receiving team attacks toward the kicking team's end; keep dir consistent with home orientation
  G.dir = 1;
  G.ballOn = 25; G.down = 1; G.toGo = 10;
  startKickoff();
}

function beginCall() {
  G.phase = 'call'; G.running = 0;
  G.offPlay = OFF_PLAYS[0]; G.defPlay = DEF_PLAYS[0];
  lineup('scrimmage');
  G.phase = 'call';
  showCall();
}

function cpuPick() {
  if (G.user !== G.poss) G.offPlay = OFF_PLAYS[(Math.random() * OFF_PLAYS.length) | 0];
  if (G.user === G.poss) G.defPlay = DEF_PLAYS[(Math.random() * DEF_PLAYS.length) | 0];
}

function tickLive(dt) {
  const los = losZ();
  userMove(dt);
  for (const p of G.players) {
    if (p.rag) continue;
    if (p.down > 0) { p.down -= dt; p.stance = 'idle'; continue; }
    if (p === G.ctrl) continue;
    if (p.team === G.poss) offenseAI(p, dt, los);
    else defenseAI(p, dt, los);
  }
  // ball
  if (G.carrier) {
    G.ball.x = G.carrier.x; G.ball.z = G.carrier.z; G.ball.y = 1.05;
    // handoff on run plays
    if (G.offPlay.kind === 'run' && G.carrier.role === 'QB') {
      const rb = G.players.find(p => p.team === G.poss && p.role === (G.offPlay.id === 'counter' ? 'FB' : 'RB'));
      if (rb && Math.hypot(rb.x - G.carrier.x, rb.z - G.carrier.z) < 1.3) { G.carrier = rb; if (G.user === G.poss) G.ctrl = rb; }
    }
  } else if (G.ball.live) {
    G.ball.vy -= 9.8 * dt;
    G.ball.x += G.ball.vx * dt; G.ball.y += G.ball.vy * dt; G.ball.z += G.ball.vz * dt;
    if (G.ball.y < 0.2) { G.ball.y = 0.2; G.ball.vy *= -0.25; G.ball.vx *= 0.6; G.ball.vz *= 0.6; }
    let best = null, bd = 1.15;
    for (const p of G.players) {
      if (p.rag || p.down > 0) continue;
      const d = Math.hypot(p.x - G.ball.x, p.z - G.ball.z);
      if (d < bd && G.ball.y < 2.3) { bd = d; best = p; }
    }
    if (best && G.ball.y < 2.4) {
      const catchSkill = best.skill / 100;
      if (best.team === G.poss || G.thrown === 'kick' || Math.random() < 0.35 + catchSkill * 0.5) {
        G.carrier = best; G.thrown = null; G.ball.live = 1;
        if (best.team === G.user) G.ctrl = best;
        if (G.thrown !== 'kick' && best.team !== G.poss) { banner('INTERCEPTION'); changePoss(100 - yardSpot(best)); return; }
      }
    }
    if (G.ball.y <= 0.25 && Math.hypot(G.ball.vx, G.ball.vz) < 2 && !G.carrier) {
      endPlay('Incomplete', { z: losZ(), x: G.ball.x });
      return;
    }
  }
  G.ball.mesh.position.set(G.ball.x, G.ball.y, G.ball.z);

  // tackles
  if (G.carrier && G.phase === 'live') {
    for (const d of G.players) {
      if (d.team === G.carrier.team || d.rag) continue;
      const dist = Math.hypot(d.x - G.carrier.x, d.z - G.carrier.z);
      if (dist < 1.05) {
        const force = d.stance === 'dive' || Math.hypot(d.vx, d.vz) > 7;
        const evade = G.carrier.juke && Math.random() < 0.45;
        if (!evade) { tackle(d, G.carrier, force); return; }
      }
    }
    if (Math.abs(G.carrier.x) > HALF_W) { endPlay('Out of bounds', G.carrier); return; }
    const spot = yardSpot(G.carrier);
    if (spot >= 100) { endPlay('Touchdown', G.carrier); return; }
  }

  // pass keys
  if (G.carrier && G.carrier.role === 'QB' && G.user === G.poss) {
    const map = { Digit1: 'WR1', Digit2: 'WR2', Digit3: 'TE', Digit4: 'RB', Digit5: 'FB' };
    for (const k in map) if (hits[k]) { const rec = G.players.find(p => p.team === G.poss && p.role === map[k]); if (rec) throwTo(rec); }
    if (mouse.down && G.phase === 'live') {
      const rec = nearestReceiver(); if (rec) throwTo(rec);
      mouse.down = 0;
    }
  }
  if (hits.Tab && G.user !== G.poss) switchDefender();
  if (G.running) {
    G.clock = Math.max(0, G.clock - dt);
    if (G.clock <= 0) { G.clock = G.quarterLen; G.q++; if (G.q > 4) { G.phase = 'final'; banner('FINAL'); showFinal(); } }
  }
}

function yardSpot(p) {
  let y = p.z / YD + 50;
  if (G.dir < 0) y = 100 - y;
  // our los uses dir, ballOn is from own goal. Convert z back.
  const fromOwn = (p.z / YD) * G.dir + 50;
  return fromOwn;
}

function offenseAI(p, dt, los) {
  const car = G.carrier;
  if (p.role === 'QB') {
    if (G.offPlay.kind === 'pass' && car === p) {
      const drop = G.offPlay.drop || 5;
      p.stance = 'drop';
      moveToward(p, 0, los - G.dir * drop, 4.2, dt);
      p.yaw = G.dir > 0 ? 0 : Math.PI;
      if (G.user !== G.poss && Math.abs(p.z - (los - G.dir * drop)) < 0.6) {
        const rec = bestOpen(); if (rec) throwTo(rec);
      }
    } else if (G.offPlay.kind === 'run' && car === p) {
      const rb = G.players.find(q => q.team === p.team && q.role === 'RB');
      if (rb) moveToward(p, rb.x, rb.z, 3.2, dt);
    }
    return;
  }
  if (p.role === 'RB' || p.role === 'FB' || p.role === 'KR') {
    if (car === p) { moveToward(p, p.x * 0.2, p.z + G.dir * 12, 6.4, dt); p.stance = 'run'; }
    else if (G.offPlay.kind === 'run') moveToward(p, (G.offPlay.hole || 0) * 2.2, los + G.dir * 1.5, 5.5, dt);
    else { const [tx, tz] = routeTarget(p, los); p.route && (p.route.t += dt); moveToward(p, tx, tz, 5.6, dt); }
    return;
  }
  if (p.role.startsWith('WR') || p.role === 'TE') {
    if (p.route) p.route.t += dt;
    const [tx, tz] = routeTarget(p, los);
    moveToward(p, tx, tz, 6.2, dt); p.stance = 'run';
    return;
  }
  if (p.role.startsWith('OL')) {
    p.stance = G.offPlay.kind === 'pass' ? 'passset' : 'stance';
    const dl = G.players.filter(q => q.team !== p.team).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (dl) moveToward(p, dl.x, dl.z, G.offPlay.kind === 'pass' ? 2.2 : 3.4, dt);
  }
}

function defenseAI(p, dt, los) {
  const car = G.carrier;
  const target = car || (G.ball.live ? G.ball : null);
  if (p.role.startsWith('DL')) {
    p.stance = 'run';
    if (target) moveToward(p, target.x, target.z, 5.2, dt);
    else moveToward(p, p.x, los - G.dir * 0.2, 3, dt);
    return;
  }
  if (p.role.startsWith('LB')) {
    if (G.defPlay.blitz && target) moveToward(p, target.x, target.z, 5.8, dt);
    else if (car) moveToward(p, car.x, car.z, 5.4, dt);
    else moveToward(p, p.x * 0.7, los + G.dir * 5, 4.2, dt);
    return;
  }
  if (p.role.startsWith('DB')) {
    if (car && Math.hypot(car.x - p.x, car.z - p.z) < 8) { moveToward(p, car.x, car.z, 6.2, dt); return; }
    if (p.cover) {
      p.stance = G.defPlay.cover === 1 ? 'run' : 'backpedal';
      const c = p.cover;
      if (G.defPlay.cover === 1) moveToward(p, c.x, c.z - G.dir * 1.2, 6.0, dt);
      else moveToward(p, c.x * 0.6, Math.max(c.z, los + G.dir * 8) , 5.2, dt);
      if (G.defPlay.cover !== 1) p.yaw = G.dir > 0 ? Math.PI : 0;
    }
  }
}

function bestOpen() {
  const recs = G.players.filter(p => p.team === G.poss && ['WR1', 'WR2', 'TE', 'RB'].includes(p.role));
  let best = recs[0], score = -1;
  for (const r of recs) {
    let near = 99;
    for (const d of G.players) if (d.team !== r.team) near = Math.min(near, Math.hypot(d.x - r.x, d.z - r.z));
    const s = near + r.skill / 40;
    if (s > score) { score = s; best = r; }
  }
  return best;
}
function nearestReceiver() {
  const recs = G.players.filter(p => p.team === G.poss && p.role !== 'QB' && !p.role.startsWith('OL'));
  return recs.sort((a, b) => b.z * G.dir - a.z * G.dir)[0];
}
function switchDefender() {
  const defs = G.players.filter(p => p.team === G.user);
  const i = Math.max(0, defs.indexOf(G.ctrl));
  G.ctrl = defs[(i + 1) % defs.length];
}

function tickAnims(t) {
  for (const p of G.players) {
    if (p.rag || p.flat > 0) {
      if (p.rag) syncRagdollMesh(p.mesh, p.rag);
      p.mesh.rotation.x = 1.4; p.mesh.position.y = 0.15;
      p.flat = Math.max(0, (p.flat || 0) - 0.004);
    } else posePlayer(p.mesh, p, t);
  }
}

function forceBigHit() {
  const car = G.carrier || G.players.find(p => p.role === 'RB' && p.team === G.poss);
  const def = G.players.find(p => p.team !== (car && car.team) && p.role.startsWith('LB')) || G.players.find(p => p.team !== G.poss);
  if (!car || !def) return false;
  if (G.phase !== 'live') { G.phase = 'presnap'; snapBall(); }
  G.carrier = car; car.x = 0; car.z = losZ() + G.dir * 4; def.x = 0.4; def.z = car.z - G.dir * 0.6;
  def.vx = 0; def.vz = G.dir * 8; def.stance = 'dive';
  tackle(def, car, true);
  return true;
}
