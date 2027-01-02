// Clash of Realms: original roster, ki, beams, flight, arenas, finishers, Blender bodies.
const BODYMAP = { cinderhook: 'cutthroat', frostveil: 'thorvald', stormcantor: 'wraith', emberfist: 'hild', fanblade: 'sigrid', ironcrown: 'eirik', solren: 'pilgrim', vael: 'paladin', greenreach: 'ranger', solan: 'hild', cryon: 'shroud', perfected: 'berserker' };
const SKY = ['solren', 'vael', 'greenreach', 'solan', 'cryon', 'perfected'];
const IRON = ['cinderhook', 'frostveil', 'stormcantor', 'emberfist', 'fanblade', 'ironcrown'];
const ARENAS = {
  pit: { n: 'The Drop', sky: [.04, .03, .03], fog: [.08, .04, .03], floor: 0x3a2a22, sun: 0xffc090 },
  throne: { n: "The Iron Seat", sky: [.05, .03, .02], fog: [.1, .05, .03], floor: 0x4a3828, sun: 0xffb070 },
  reach: { n: 'The Green Reach', sky: [.12, .28, .16], fog: [.18, .32, .2], floor: 0x3d6a3a, sun: 0xd8ffd0 },
  ring: { n: 'The World Ring', sky: [.35, .55, .85], fog: [.45, .6, .8], floor: 0xc4b48a, sun: 0xfff2d0 },
};
let ARENA = 'pit', clashBeams = [], vsOn = 0, finishT = 0;
const clashCast = (id, n, t, plea, o) => {
  CAST[id] = { n, t, plea, hold: o.hold || 'box', s: o.s || 1, spd: o.spd || 3.6, pw: o.pw || 1, col: o.col, c: o.c, moves: o.moves || {}, el: o.el, tough: o.tough, boss: o.boss, form: o.form, sky: SKY.includes(id), S: { s0: o.S[0], s1: o.S[1], s2: o.S[2] }, sup: o.sup, sen: o.sen, end: o.end, sn: o.sn || 'strike' };
};
const beamMove = (n, d, o = {}) => sp(n, mv(o.clip || 'beamcast', o.s || 18, o.a || 22, o.r || 22, d, 16, 6.2, { fx: 'x', g: { k: 'beam', el: o.el }, multi: 5, k: .9, beam: 1, shot: 0, ...o }));
clashCast('cinderhook', 'Cinder Hook', 'Chain-hook of the ash road', 'Come closer. I only need one pull.', { el: 'fire', col: '#e07030', c: [2.4, .7, .15], hold: 'fence', spd: 3.9, S: [bolt('Chain Hook', { el: 'fire', geo: 'slug', v: 14 }, 8), bolt('Cinder Spit', { el: 'fire', geo: 'orb', v: 11 }, 8), dash('Ash Step', { clip: 'thrust', metal: 0 }, 10)], sup: 'The Long Pull', sen: 'Dragged Under', end: 'The ash road keeps its own. Cinder Hook coils the chain and does not look back.' });
clashCast('frostveil', 'Frost Veil', 'Warden of the still lake', 'Stand still. The cold will do the rest.', { el: 'ice', col: '#8fd0e8', c: [.7, 1.5, 2.1], hold: 'fence', spd: 3.5, S: [bolt('Ice Ball', { el: 'ice', geo: 'shard', v: 10 }, 8), bind('Still Lake', 6), dash('Rime Slide', { clip: 'sweep', metal: 0 }, 9)], sup: 'White Silence', sen: 'Kept Cold', end: 'Frost Veil leaves a pane of ice where the loser stood, and the lake is quiet again.' });
clashCast('stormcantor', 'Storm Cantor', 'Voice of the high weather', 'Count to three. That is all the warning you get.', { el: 'storm', col: '#8ab4ff', c: [.7, 1.2, 2.8], hold: 'regal', spd: 3.4, pw: 1.06, S: [sky('Three Strikes', { el: 'storm' }), blink('Skip the Air'), bolt('Sky Needle', { el: 'storm', geo: 'shard', v: 14 }, 8)], sup: 'The Whole Sky Answers', sen: 'Struck Clean', end: 'The storm spends itself and the Cantor walks off as if the floor were still cloud.' });
clashCast('emberfist', 'Ember Fist', 'Open-hand of the kiln school', 'Feet first. Then the fire.', { el: 'fire', col: '#ff6a32', c: [2.6, .7, .12], hold: 'box', spd: 4.1, S: [bolt('Kiln Ball', { el: 'fire', geo: 'orb', v: 12 }, 8), sp('Bicycle', mv('bicycle', 12, 22, 16, 3.2, 16, 1.8, { multi: 5, limb: 'ftR', k: 1.2, step: 3 })), dash('Rising Heel', { clip: 'upper', metal: 0, up: 8 }, 10)], sup: 'Kiln Without Walls', sen: 'Burned Out', end: 'Ember Fist bows to the empty ring and puts the fire back in his hands.' });
clashCast('fanblade', 'Fan Blade', 'Keeper of the twin fans', 'Pretty things cut too.', { el: 'leaf', col: '#e070a0', c: [1.6, .5, 1.1], hold: 'fence', spd: 4.3, pw: .94, s: .96, S: [bolt('Fan Cast', { el: 'leaf', geo: 'shard', n: 2, fan: 1.1, v: 12 }, 5), dash('Petal Rush', { clip: 'swing', metal: 0 }, 10), rise('Lift Cut', { el: 'leaf' }, 9)], sup: 'A Garden of Edges', sen: 'Folded Shut', end: 'Fan Blade closes both fans. The cut is already finished.' });
clashCast('ironcrown', 'Iron Crown', 'Who sits the high seat', 'Kneel, or be made to.', { el: 'fire', col: '#d4a24a', c: [2.2, 1.4, .4], hold: 'heavy', s: 1.16, spd: 2.9, pw: 1.16, tough: 1.22, boss: 1, S: [bolt('Crown Spear', { el: 'fire', geo: 'slug', v: 13 }, 9), dash('Seat Rush', { armor: 1 }, 13), wave('Floor Tithe', { el: 'fire' })], sup: 'The Seat Remains', sen: 'Unseated', end: 'Iron Crown sits again. The hall is quieter, which is how he likes it.' });
clashCast('solren', 'Sol Ren', 'Student of the high road', 'I can still go further.', { el: 'gold', col: '#f0b040', c: [2.3, 1.5, .4], hold: 'box', spd: 4.2, S: [beamMove('Sun Lance', 2.8, { el: 'gold' }), blink('Skip Step'), dash('Rising Knee', { clip: 'knee', metal: 0, up: 8 }, 10)], sup: 'Worldweight', sen: 'Sent Skyward', end: 'Sol Ren looks up, grins, and the gold leaves his hair as if it had only been borrowed.' });
CAST.solren.gold = 1;
clashCast('vael', 'Prince Vael', 'Heir with no patience', 'You are already finished. Catch up.', { el: 'gold', col: '#7aa0f0', c: [1.2, 1.4, 2.4], hold: 'box', spd: 3.9, pw: 1.08, S: [beamMove('Pride Lance', 2.7, { el: 'gold' }), beamMove('Final Gleam', 3.1, { el: 'gold', s: 22, a: 26 }), dash('Royal Knee', { clip: 'knee', metal: 0 }, 11)], sup: 'No Equal', sen: 'Cast Down', end: 'Vael turns away before the dust settles. He has already decided the result.' });
clashCast('greenreach', 'Green Reach', 'Guardian of the far groves', 'Leave the grove standing.', { el: 'leaf', col: '#6fbf62', c: [.6, 1.8, .5], hold: 'pole', spd: 3.7, s: 1.06, S: [beamMove('Needle Beam', 2.4, { el: 'leaf', a: 18 }), dash('Grove Rush', { metal: 0 }, 10), ward('Bark Ward', { el: 'leaf', heal: 6 }, 5)], sup: 'The Grove Answers', sen: 'Returned to Root', end: 'Green Reach sets a hand on the floor. Something small and green decides to live there.' });
clashCast('solan', 'Solan', 'Who followed the high road', 'I am not done growing.', { el: 'gold', col: '#f0c060', c: [2.2, 1.6, .5], hold: 'box', spd: 4.0, s: .94, S: [beamMove('Bright Lance', 2.5, { el: 'gold' }), dash('Sky Knee', { clip: 'knee', metal: 0, up: 7 }, 9), bolt('Star Shot', { el: 'gold', geo: 'orb', v: 12 }, 7)], sup: 'Second Dawn', sen: 'Sent Home', end: 'Solan bows twice, once to the winner and once to the road.' });
clashCast('cryon', 'Lord Cryon', 'Who counts worlds as rooms', 'You may scream. It changes nothing.', { el: 'void', col: '#d080e0', c: [1.6, .5, 2.2], hold: 'regal', spd: 3.8, pw: 1.08, S: [bolt('Needle Ray', { el: 'void', geo: 'shard', v: 16 }, 8), bolt('Halo Disc', { el: 'void', geo: 'coin', v: 11 }, 8), beamMove('Tyrant Beam', 2.6, { el: 'void' })], sup: 'Empty Orbit', sen: 'Unmade', end: 'Cryon smiles with no warmth at all and leaves the ring as if it had never been worth the trip.' });
clashCast('perfected', 'The Perfected', 'What the vats finished', 'I am the last draft.', { el: 'void', col: '#b8d080', c: [1.1, 1.6, .7], hold: 'heavy', s: 1.1, spd: 3.5, pw: 1.14, tough: 1.2, boss: 1, S: [beamMove('Perfect Beam', 2.7, { el: 'void' }), dash('Draft Rush', { armor: 1 }, 12), bind('Take What You Are', 6)], sup: 'Final Draft', sen: 'Undone', end: 'The Perfected comes apart into quiet pieces, and none of them try to stand up.' });

COURT.length = 0; COURT.push(...IRON, ...SKY);
HALL.length = 0;
const openClash = id => !!CAST[id] && (!(CAST[id].boss) || store.won);

const UE2A = { pelvis: 'hips', spine_01: 'spine', spine_02: 'chest', spine_03: 'chest', neck_01: 'neck', head: 'head', upperarm_l: 'uaL', lowerarm_l: 'faL', hand_l: 'hdL', upperarm_r: 'uaR', lowerarm_r: 'faR', hand_r: 'hdR', thigh_l: 'thL', calf_l: 'shL', foot_l: 'ftL', thigh_r: 'thR', calf_r: 'shR', foot_r: 'ftR' };
const GLB = {};
async function loadClashBodies() {
  const loader = new GLTFLoader();
  const tags = [...document.querySelectorAll('.glb')];
  for (const e of tags) {
    const name = e.dataset.n, raw = Uint8Array.from(atob(e.textContent.trim()), c => c.charCodeAt(0));
    await new Promise((res, rej) => loader.parse(raw.buffer, '', g => { GLB[name] = g; res(); }, rej));
  }
}
function dressClash(f) {
  const g = GLB[f.id]; if (!g) return;
  const root = cloneSkinned(g.scene);
  root.traverse(o => { o.frustumCulled = false; if (o.isMesh || o.isSkinnedMesh) { o.castShadow = o.receiveShadow = true; if (o.material) { o.material = o.material.clone(); o.material.side = THREE.DoubleSide; } } });
  root.rotation.y = 0;
  // T-pose arms down toward the Actor rest
  const bones = {};
  root.traverse(o => { if (o.isBone) bones[o.name] = o; });
  if (bones.upperarm_l) bones.upperarm_l.rotation.z = -1.15;
  if (bones.upperarm_r) bones.upperarm_r.rotation.z = 1.15;
  f.a.mesh.visible = false;
  f.a.g.add(root);
  f.clash = { root, bones, rest: {} };
  for (const n in bones) f.clash.rest[n] = bones[n].quaternion.clone();
}
function syncClash(f) {
  if (!f.clash) return;
  const a = f.a, B = f.clash.bones, R0 = f.clash.rest;
  for (const ue in UE2A) {
    const src = a.b[UE2A[ue]], dst = B[ue];
    if (!src || !dst) continue;
    dst.quaternion.copy(R0[ue]).multiply(src.quaternion);
  }
  if (f.form > 0 && f.id === 'solren') {
    f.clash.root.traverse(o => { if ((o.isMesh || o.isSkinnedMesh) && /hair/i.test(o.name) && o.material && o.material.color) { o.material.color.setRGB(1.15, 0.82, 0.18); o.material.emissive && o.material.emissive.setRGB(0.45, 0.28, 0.04); } });
    if (!LITE && random() < 0.5) puff(f.x + rnd(-.3, .3), f.y + rnd(.2, 1.8), rnd(-.2, .2), { c: [2.4, 1.8, .4], l: .35, s: .08, g: -3, sp: .4, vy: 1.4 });
  }
}

function setArena(id) {
  ARENA = ARENAS[id] ? id : 'pit';
  const A = ARENAS[ARENA];
  scene.background = new THREE.Color(...A.sky);
  if (scene.fog) { scene.fog.color.setRGB(...A.fog); scene.fog.density = ARENA === 'ring' ? 0.012 : ARENA === 'reach' ? 0.02 : 0.03; }
  sun.color.setHex(A.sun);
  if (floorM) floorM.color.setHex(A.floor);
  scene.userData.arena = ARENA;
  // Courthouse dressing stays, but each arena shifts the light and floor so the four places read apart.
  hemi.color.setHex(ARENA === 'reach' ? 0x8fbf78 : ARENA === 'ring' ? 0xcfe4ff : ARENA === 'throne' ? 0xc48a62 : 0x5f8290);
  backL.color.setHex(ARENA === 'reach' ? 0xb6e0a0 : ARENA === 'ring' ? 0xfff4d8 : 0x7fc4d8);
}

// beam clash
function beamTick() {
  const beams = shots.filter(s => s.beam);
  for (let i = 0; i < beams.length; i++) for (let j = i + 1; j < beams.length; j++) {
    const a = beams[i], b = beams[j];
    if (a.f === b.f) continue;
    if (abs(a.x - b.x) < 0.7 && abs(a.y - b.y) < 0.6) {
      if (!R.clash) { R.clash = { a: a.f, b: b.f, t: 0, pa: 0, pb: 0, x: (a.x + b.x) / 2 }; cry('Beam Clash', 'mash punch', 2); }
      a.hold = b.hold = 1;
    }
  }
  if (R && R.clash) {
    const c = R.clash; c.t++;
    const mash = f => { const o = f.i === 1 && R.mode === 'case' ? { J: random() < 0.08 + (R.lv || .5) * 0.1 } : human(f.i); if (o.J || o.K || o.L) { if (f === c.a) c.pa++; else c.pb++; } };
    mash(c.a); mash(c.b);
    const mid = c.x + (c.pa - c.pb) * 0.04;
    flash(V3(mid, 1.3, .4), [2.2, 2.0, 1.2], 18, .12, 8);
    if (c.t > 90 || abs(c.pa - c.pb) > 14) {
      const win = c.pa === c.pb ? null : c.pa > c.pb ? c.a : c.b;
      shots.forEach(s => { if (s.beam) s.t = 999; });
      if (win) { const lose = foe(win); strike(win, lose, { ...BASE.dk, d: 16, k: 6, up: 4, big: 1, sp: 1, beam: 1, superHit: 1 }); }
      R.clash = null; cry(win ? win.C.n : 'Even', win ? 'breaks the clash' : '', 1.2);
    }
  }
}

function fireBeam(f) {
  const y = 1.28 * f.C.s, x = f.x + f.face * .9;
  const E = EL[f.C.el] || EL.gold;
  const o = new THREE.Mesh(g3('beam'), beamMat(E.c.map(v => .6 + v * .9), E.c));
  scene.add(o);
  shots.push({ f, m: f.m, t: 0, beam: 1, x, y, p: V3(x, y, .05), vx: f.face * 7.5, o, l: 70, E });
  E.snd();
}

// wrap shot step end to draw beams and clash
const _shotsStep = shotsStep;
shotsStep = function () {
  for (const s of shots) if (s.beam && s.o && !s.hold) {
    const L = 2.4; s.o.scale.set(L, .16 + .03 * sin(s.t), .16); s.o.position.set(s.x + s.vx * 0.02, s.y, .05);
    s.o.material.uniforms.L.value = L * 5;
  }
  _shotsStep();
  for (const s of shots) if (s.beam && s.o) { s.o.rotation.set(0, s.vx < 0 ? PI : 0, 0); s.o.position.set(s.x, s.y, .05); }
  beamTick();
};

const _fire = fire;
fire = function (f, fx) {
  if (f.m && f.m.beam) return fireBeam(f);
  return _fire(f, fx);
};

const _moveFx = moveFx;
moveFx = function (f) {
  if (f.m && f.m.beam && f.t === f.m.s) fireBeam(f);
  return _moveFx(f);
};

const _connect = connect;
connect = function (f, m, src) {
  const r = _connect(f, m, src);
  return r;
};

const _strike = strike;
strike = function (f, e, m, src) {
  _strike(f, e, m, src);
  if (e && e.hp > 0) hitImpulse(f, e, m);
  else if (e) startRagdoll(e, f.face, 0.6, 14, 1);
  // squash
  if (e && e.a) { e.a.g.scale.y = e.C.s * 0.92; setTimeout(() => { if (e.a) e.a.g.scale.y = e.C.s; }, 80); }
};

const _control = control;
control = function (f, o) {
  if (R && R.clash) return;
  // flight / hover for sky fighters
  if (f.C.sky && f.airb && o.u && f.st !== 'atk') { f.fly = 1; f.vy = lerp(f.vy, 0.4, 0.2); f.vx = o.x * f.spd * 1.15; f.st = 'jump'; f.a.fly = 1; if (!LITE && f.t % 3 === 0) { const ghost = f.a.g; void ghost; puff(f.x - f.vx * .04, f.y + 1, 0, { c: f.C.c, a: .25, l: .25, s: .2, g: 0, sp: 0 }); } }
  else if (!f.airb) { f.fly = 0; f.a.fly = 0; }
  // air dash
  if (f.airb && o.x && f.lastTap !== o.x && G.t - (f.tapT || -9) < .24 && f.tapD === o.x) { f.vx = o.x * f.spd * 2.8; f.tapT = -9; }
  // transform
  if (f.id === 'solren' && o.O && o.d && f.meter >= 200 && f.form <= 0 && f.free) { f.meter -= 200; f.form = 720; f.a.play('transform', 1.2); say(f.i, 'Gold Road', 'hair and aura'); SFX.super(f.id); return; }
  return _control(f, o);
};

const _body = body;
body = function (f) {
  if (f.fly && f.airb) { f.vy *= 0.86; f.y = max(0.4, f.y); }
  _body(f);
  // head track
  const e = foe(f); if (e && f.a && f.free) f.a.look = clamp((e.x - f.x) * f.face * 0.15, -0.6, 0.6);
};

const _dress = dress;
dress = function (f, dt) {
  _dress(f, dt);
  syncClash(f);
  if (f.form > 0 && f.a.mat && f.a.mat.u) f.a.mat.u.rage.value = 0.55;
};

const _ko = ko;
ko = function (f, e, m) {
  _ko(f, e, m);
  if (R.st === 'verdict') { cry('Finish Him', 'press Special', 3.2); finishT = 1; }
};

function takeClash(k) {
  if (!openClash(k)) return;
  SFX.pick(); const i = chosen[0] ? 1 : 0; chosen[i] = k; if (i === 0) { store.last = k; keep(); }
  if (mode === 'case') { ladder = { me: k, i: 0, run: [...IRON, ...SKY].filter(q => q !== k && !CAST[q].boss).sort(() => random() - .5).slice(0, 4).concat(SKY.includes(k) ? 'ironcrown' : 'perfected') }; return showVs(ladder.me, ladder.run[0], () => nextCase()); }
  picked = null; if (i === 0) return cards(); showVs(chosen[0], chosen[1], () => enter(mode, chosen[0], chosen[1]));
}
function showVs(a, b, then) {
  vsOn = 1; screenTo('vs'); G.mode = 'vs';
  const A = CAST[a], B = CAST[b];
  $('#vs').innerHTML = `<div class="vsbox"><div><b style="color:${A.col}">${A.n}</b><span>${A.t}</span></div><em>VS</em><div><b style="color:${B.col}">${B.n}</b><span>${B.t}</span></div></div><div class="arenas">${Object.entries(ARENAS).map(([k, v]) => `<button data-ar="${k}" class="${(store.arena || 'pit') === k ? 'sel' : ''}">${v.n}</button>`).join('')}</div><button class="main" id="vsgo">Fight</button>`;
  document.querySelectorAll('[data-ar]').forEach(btn => btn.onclick = () => { store.arena = btn.dataset.ar; keep(); setArena(store.arena); showVs(a, b, then); });
  $('#vsgo').onclick = () => { vsOn = 0; then(); };
}
function clashCards() {
  const n = chosen[0] ? 1 : 0; $('#select .who').textContent = mode === 'versus' ? (n ? 'Second player, choose' : 'First player, choose') : mode === 'practice' && n ? 'Choose who to practise on' : 'Choose a fighter';
  $('#tabs').innerHTML = ['Iron path', 'Sky path'].map((n, i) => `<button data-tab="${i}" class="${i === tab ? 'sel' : ''}">${n}</button>`).join('');
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { SFX.ui(); tab = +b.dataset.tab; clashCards(); hover([IRON, SKY][tab].includes(cursor) ? cursor : [IRON, SKY][tab][0]); });
  const list = [IRON, SKY][tab];
  $('#cards').innerHTML = list.map(k => `<button data-f="${k}" style="--c:${CAST[k].col}" ${openClash(k) ? '' : 'disabled'}><b>${openClash(k) ? CAST[k].n : 'Sealed'}</b><span>${openClash(k) ? CAST[k].t : 'Win a ladder to open'}</span></button>`).join('');
  document.querySelectorAll('#cards button').forEach(b => { b.onpointerenter = b.onfocus = () => hover(b.dataset.f); b.onclick = () => { if (touchOn && picked !== b.dataset.f) { picked = b.dataset.f; SFX.ui(); return hover(picked); } takeClash(b.dataset.f); }; });
}
function clashHover(k) {
  if (!CAST[k] || !COURT.includes(k)) k = COURT[0];
  cursor = k; look(k);
  const C = CAST[k];
  $('#bio').innerHTML = `<h2 style="color:${C.col}">${C.n}</h2><p>${C.t}. ${C.plea}</p><ul>${['s0', 's1', 's2'].map(s => `<li><span>${CMD[s].map(c => `<kbd>${c}</kbd>`).join('')}</span>${C.S[s].n}</li>`).join('')}<li><span><kbd>O</kbd></span>${C.sup}</li>${C.gold ? '<li><span><kbd>Down</kbd><kbd>O</kbd></span>Gold Road form</li>' : ''}</ul>`;
  document.querySelectorAll('#cards button').forEach(b => b.classList.toggle('sel', b.dataset.f === k));
}
function clashAfterBegin() {
  setArena(store.arena || 'pit');
  for (const f of P) dressClash(f);
  if (R && R.mode !== 'practice') cry('Round ' + (R.round || 1), 'Fight', 1.1);
}
function clashAfterSentence(f) {
  const e = foe(f);
  startRagdoll(e, f.face, 1, 16, 1);
  if (f.C.sky) { e.vy = 14; e.vx = f.face * 2; cry(f.C.sen, 'skyward', 2); }
  else cry(f.C.sen, '', 2);
}
