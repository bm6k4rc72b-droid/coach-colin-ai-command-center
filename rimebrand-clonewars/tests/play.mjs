// Headless play of Clone Wars: The Outer Rim. SHOT=dir saves pictures.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
const SH = process.env.SHOT || '';
const url = pathToFileURL(new URL('../index.html', import.meta.url).pathname).href + '?test&hold';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = [];
p.on('pageerror', e => errs.push(e.message));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto(url, { timeout: 120000 });
await p.waitForFunction(() => window.RB || /could not start/.test(document.body.innerText), null, { timeout: 90000 });
const fail = await p.evaluate(() => /This page could not start.*/.exec(document.body.innerText));
if (fail) throw Error(fail[0]);
await p.addStyleTag({ content: '#load{display:none!important}' });
const shot = async n => { if (!SH) return; await p.evaluate(() => { document.querySelector('#load')?.classList.add('off'); for (let i = 0; i < 4; i++) RB.renderAll(); }); await p.screenshot({ path: SH + '/' + n + '.png', timeout: 60000 }); };
const ev = (f, a) => p.evaluate(f, a);
let bad = 0;
const ok = (n, v, x = '') => { console.log((v ? 'ok   ' : 'FAIL ') + n + (x !== '' ? '  ' + x : '')); if (!v) bad++; };

const title = await ev(() => ({ title: document.title, h1: document.querySelector('h1').textContent, mode: RB.G.mode }));
ok('title screen', title.title.includes('Clone Wars') && title.h1 === 'Clone Wars' && title.mode === 'title', JSON.stringify(title));
await shot('clonewars-title');

await ev(() => { RB.store.coat = 'anakin'; RB.dress('anakin'); RB.store.view = 'out'; RB.begin(0); RB.view(true); RB.igniteToggle(true); for (let i = 0; i < 24; i++) RB.step(1 / 30); });
const anakin = await ev(() => ({ coat: RB.store.coat, saber: RB.saber.on, obj: RB.story.obj()[0], look: !!RB.bodyA.cwRoot }));
ok('Anakin starts the span', anakin.coat === 'anakin' && anakin.saber && anakin.look && /cave-in|span|Ignite/i.test(anakin.obj), JSON.stringify(anakin));
await shot('clonewars-anakin');

await ev(() => { RB.dress('obiwan'); RB.view(true); for (let i = 0; i < 12; i++) RB.step(1 / 30); });
const obi = await ev(() => ({ coat: RB.store.coat, look: !!RB.bodyA.cwRoot }));
ok('Obi-Wan is playable', obi.coat === 'obiwan' && obi.look, JSON.stringify(obi));
await shot('clonewars-obiwan');

await ev(() => {
  RB.dress('anakin'); RB.view(true); RB.me.pos.set(0, .1, 20); RB.me.inv = 99;
  RB.FOES.slice().forEach(f => f.drop && f.drop()); RB.FOES.length = 0;
  new RB.Foe('guard', 0, 23, { ry: Math.PI, wake: 1 });
  new RB.Foe('berserker', 2.2, 24, { ry: Math.PI, wake: 1 });
  RB.cam.yaw = 0; RB.cam.pitch = .05;
  for (let i = 0; i < 20; i++) RB.step(1 / 30);
  RB.press('M0'); for (let i = 0; i < 10; i++) RB.step(1 / 30); RB.release('M0');
});
const fight = await ev(() => ({ n: RB.FOES.filter(f => f.alive()).length, names: RB.FOES.map(f => f.n), hp: RB.FOES.map(f => f.hp) }));
ok('droids take saber hits', fight.n >= 1 && fight.names.every(n => /droid|B1|B2/i.test(n)) && fight.hp.some(h => h < 200), JSON.stringify(fight));
await shot('clonewars-combat');

await ev(() => { RB.begin(0); RB.store.run = { cp: 6, lv: 4, xp: 0, pts: 0, perks: {}, pot: 2, gold: 0, wreck: 0, rune: 0 }; RB.begin(1); RB.view(true); RB.me.pos.set(0, .1, 123); for (let i = 0; i < 8; i++) RB.step(1 / 30); });
const late = await ev(() => { const n = (() => { for (let i = 0; i < 280; i++) { RB.step(1 / 30); if (RB.drake && RB.drake.st === 'stand') return i; } return 0; })(); return { n, name: RB.drake && RB.drake.n, story: RB.story.s }; });
ok('Grievous lands in the court', late.n > 0 && /Grievous/.test(late.name || ''), JSON.stringify(late));
await shot('clonewars-grievous');

await ev(() => { RB.warBegin(0); RB.view(true); for (let i = 0; i < 30; i++) RB.step(1 / 30); });
const war = await ev(() => ({ id: RB.W && RB.W.id, name: RB.W && RB.W.n, allies: RB.ALLIES.map(a => a.n), foes: RB.FOES.filter(f => f.alive()).map(f => f.n).slice(0, 4), folk: RB.CWOPEN ? RB.CWOPEN.folk.length : 0, splat: !!(RB.CWOPEN && RB.CWOPEN.splat) }));
ok('Geonosis battle starts with clones and droids', war.id === 0 && war.name === 'Geonosis' && war.allies.includes('Captain Rex') && war.foes.some(n => /droid/i.test(n)), JSON.stringify(war));
ok('civilians and a splat backdrop are in the war', war.folk >= 3 && war.splat, JSON.stringify(war));
await shot('clonewars-geonosis');

await ev(() => { RB.warBegin(1); RB.view(true); RB.me.pos.set(RB.W.ox, RB.H(RB.W.ox, 10) + .1, 10); for (let i = 0; i < 16; i++) RB.step(1 / 30); });
const fel = await ev(() => ({ id: RB.W && RB.W.id, flora: !!(RB.CWOPEN && RB.CWOPEN.flora && RB.CWOPEN.flora.children.length) }));
ok('Felucia grows WeedsJS cover', fel.id === 1 && fel.flora, JSON.stringify(fel));
await shot('clonewars-felucia');

await ev(async () => { RB.audioStart(); if (RB.AC && RB.AC.state !== 'running') await RB.AC.resume(); });
await p.waitForFunction(() => RB.SB && RB.SB.hum && RB.SB['swing-3-aggressive'] && RB.SB['lost-hum'] && RB.SB['training-blaster'], null, { timeout: 20000 });
const audio = await ev(() => ({ hum: RB.SB.hum.duration, swing: RB.SB['swing-3-aggressive'].duration, lost: RB.SB['lost-ignite'].duration, bolt: RB.SB['training-blaster'].duration, synth: RB.SB.hum.numberOfChannels }));
ok('recorded saber clips decoded', audio.hum > 1 && audio.swing > .8 && audio.lost > .5 && audio.bolt > .05, JSON.stringify(audio));
await ev(() => { RB.title(); RB.openForge(); RB.SAB.hilt = 4; RB.SAB.crystal = 'tempest'; RB.SAB.bank = 1; RB.forge.s.make(); RB.forge.s.on = false; RB.forge.s.ign = 0; RB.drawForge(); document.querySelector('#opts').scrollTop = 180; });
await ev(() => { for (let i = 0; i < 10; i++) RB.step(1 / 30); RB.renderAll(); });
await shot('clonewars-revan-hilt');
await ev(() => { RB.SAB.hilt = 7; RB.SAB.crystal = 'red'; RB.SAB.bank = 4; RB.forge.s.make(); RB.forge.s.on = true; RB.forge.s.ign = 1; RB.drawForge(); document.querySelector('#opts').scrollTop = 0; for (let i = 0; i < 8; i++) RB.step(1 / 30); RB.renderAll(); });
const menu = await ev(() => ({ hilts: [...document.querySelectorAll('[data-o=hilt]')].map(b => b.textContent), crystals: [...document.querySelectorAll('[data-o=crystal]')].map(b => b.getAttribute('aria-label')) }));
ok('forge lists lab hilts and crystal banks', menu.hilts.includes('Darksaber') && menu.hilts.includes('Qui-Gon') && menu.crystals.includes('Lost and Found') && menu.crystals.includes('Tierfon') && menu.crystals.includes('Jedi blue'), JSON.stringify(menu));
await shot('clonewars-crystal-menu');

await ev(() => { RB.begin(0); RB.view(true); RB.me.pos.set(2.2, RB.H(2.2, -26) + .1, -26); RB.cam.yaw = 0; for (let i = 0; i < 12; i++) RB.step(1 / 30); });
const before = await ev(() => ({ walls: RB.CWFRAC.walls.length, alive: RB.CWFRAC.walls[0] ? RB.CWFRAC.walls[0].net.alive : 0, panes: RB.CWFRAC.panes.length }));
ok('Christophsis has a bonded brick wall and a crystal pane', before.walls === 1 && before.alive > 10 && before.panes === 1, JSON.stringify(before));
await ev(() => { RB.camera.position.set(2.2, 1.6, -28.2); RB.camera.lookAt(2.6, 1.1, -24); RB.camera.updateMatrixWorld(true); RB.renderAll(); });
await shot('clonewars-wall-before');
const broke = await ev(() => { const n = RB.cwFracBreakTest(); for (let i = 0; i < 24; i++) RB.step(1 / 30); return { n, alive: RB.CWFRAC.walls[0].net.alive, bits: RB.CWFRAC.bits.length }; });
ok('a heavy hit breaks bonds in the brick wall', broke.n > 0 && broke.alive < before.alive, JSON.stringify(broke));
await ev(() => { RB.camera.position.set(2.2, 1.6, -28.2); RB.camera.lookAt(2.6, 1.1, -24); RB.camera.updateMatrixWorld(true); RB.renderAll(); });
await shot('clonewars-wall-after');
await ev(() => { RB.warBegin(2); for (let i = 0; i < 8; i++) RB.step(1 / 30); });
const kamino = await ev(() => RB.CWFRAC.panes.filter(p => p.kind === 'glass').length);
ok('Kamino has glass windows', kamino >= 3, String(kamino));
await ev(() => { RB.warBegin(4); for (let i = 0; i < 8; i++) RB.step(1 / 30); });
const dock = await ev(() => ({ walls: RB.CWFRAC.walls.length, crates: RB.CWFRAC.crates.length, crystal: RB.CWFRAC.panes.length }));
ok('Christophsis dock has brick, crystal and crates', dock.walls === 1 && dock.crates >= 2 && dock.crystal === 1, JSON.stringify(dock));
await ev(() => { RB.warBegin(5); for (let i = 0; i < 8; i++) RB.step(1 / 30); });
const cato = await ev(() => ({ walls: RB.CWFRAC.walls.length, crates: RB.CWFRAC.crates.length }));
ok('Cato Neimoidia has a brick wall and crates', cato.walls === 1 && cato.crates >= 2, JSON.stringify(cato));

await ev(() => { RB.store.coat = 'anakin'; RB.begin(0); RB.view(true); RB.igniteToggle(true); for (let i = 0; i < 16; i++) RB.step(1 / 30); });
const hero = await ev(() => { const root = RB.CWHERO && RB.CWHERO.root, v = new RB.THREE.Vector3(); if (!root) return { loaded: false }; const head = root.getObjectByName('Head').getWorldPosition(v).y, foot = root.getObjectByName('LeftFoot').getWorldPosition(new RB.THREE.Vector3()).y; const tip = RB.bodyA.saber.tipW(1), hilt = RB.bodyA.saber.tipW(0), blade = tip.clone().sub(hilt).normalize(); const face = RB.bodyA.ry || 0, fwd = blade.x * Math.sin(face) + blade.z * Math.cos(face); return { loaded: true, bones: RB.CWHERO.pairs ? RB.CWHERO.pairs.length : 0, socket: !!(RB.bodyA && RB.bodyA.saberSocket && RB.bodyA.saberSocket.name === 'saber_socket'), tall: head - foot, fwd, bladeY: blade.y, tipY: tip.y }; });
ok('realistic Anakin stands upright with the blade forward', hero.loaded && hero.bones >= 15 && hero.socket && hero.tall > 1.35 && hero.fwd > .75 && hero.bladeY > -.2 && hero.tipY > .45, JSON.stringify(hero));
await ev(() => { RB.camera.position.set(RB.me.pos.x + 1.3, RB.me.pos.y + 1.35, RB.me.pos.z + 2.1); RB.camera.lookAt(RB.me.pos.x, RB.me.pos.y + 1.05, RB.me.pos.z); RB.camera.updateMatrixWorld(true); RB.renderAll(); });
await shot('clonewars-anakin-idle');
await ev(() => { RB.me.st = 100; RB.key.KeyW = 1; RB.key.ShiftLeft = 1; for (let i = 0; i < 22; i++) { RB.FOES.length = 0; RB.step(1 / 30); } });
const run = await ev(() => { let sep = 0, tipY = 9, fwd = 1; for (let i = 0; i < 12; i++) { RB.FOES.length = 0; RB.step(1 / 30); const V = RB.THREE.Vector3, root = RB.CWHERO.root, lf = root.getObjectByName('LeftFoot').getWorldPosition(new V()), rf = root.getObjectByName('RightFoot').getWorldPosition(new V()); const tip = RB.bodyA.saber.tipW(1), hilt = RB.bodyA.saber.tipW(0), blade = tip.clone().sub(hilt).normalize(); const face = RB.bodyA.ry || 0; sep = Math.max(sep, Math.hypot(lf.x - rf.x, lf.z - rf.z)); tipY = Math.min(tipY, tip.y); fwd = Math.min(fwd, blade.x * Math.sin(face) + blade.z * Math.cos(face)); } return { speed: RB.me.speed || 0, sep, tipY, fwd }; });
ok('run strides and keeps the blade forward', run.speed > 5.5 && run.sep > .9 && run.tipY > .55 && run.fwd > .7, JSON.stringify(run));
await ev(() => { RB.camera.position.set(RB.me.pos.x + 1.6, RB.me.pos.y + 1.3, RB.me.pos.z + 1.8); RB.camera.lookAt(RB.me.pos.x, RB.me.pos.y + 1.0, RB.me.pos.z); RB.camera.updateMatrixWorld(true); RB.renderAll(); });
await shot('clonewars-anakin-run');
await ev(() => { RB.key.KeyW = 0; RB.key.ShiftLeft = 0; for (let i = 0; i < 8; i++) RB.step(1 / 30); RB.me.combo = 0; RB.me.comboT = 0; RB.melee('cut'); for (let i = 0; i < 24; i++) { RB.step(1 / 30); if (RB.me.act && RB.me.act.t >= RB.me.act.tt) break; } });
const cut = await ev(() => { const tip = RB.bodyA.saber.tipW(1), hilt = RB.bodyA.saber.tipW(0), blade = tip.clone().sub(hilt).normalize(); const rh = RB.CWHERO.root.getObjectByName('RightHand').getWorldPosition(new RB.THREE.Vector3()); return { tipY: tip.y, rhY: rh.y, up: blade.y, act: !!(RB.me.act && RB.me.act.k === 'cut') }; });
ok('light cut raises the blade across the body', cut.act && cut.tipY > .9 && cut.rhY > 1.05, JSON.stringify(cut));
await ev(() => { RB.camera.position.set(RB.me.pos.x + 1.5, RB.me.pos.y + 1.35, RB.me.pos.z + 1.7); RB.camera.lookAt(RB.me.pos.x, RB.me.pos.y + 1.05, RB.me.pos.z); RB.camera.updateMatrixWorld(true); RB.renderAll(); });
await shot('clonewars-anakin-swing');
await ev(() => { for (let i = 0; i < 40; i++) { RB.step(1 / 30); if (!RB.me.act) break; } RB.me.combo = 1; RB.me.comboT = 1; RB.melee('cut'); for (let i = 0; i < 24; i++) { RB.step(1 / 30); if (RB.me.act && RB.me.act.t >= RB.me.act.tt) break; } });
const cut2 = await ev(() => { const tip = RB.bodyA.saber.tipW(1), hilt = RB.bodyA.saber.tipW(0), blade = tip.clone().sub(hilt).normalize(); const face = RB.bodyA.ry || 0, side = blade.x * Math.cos(face) - blade.z * Math.sin(face); const rh = RB.CWHERO.root.getObjectByName('RightHand').getWorldPosition(new RB.THREE.Vector3()); return { tipY: tip.y, rhY: rh.y, side, up: blade.y, act: !!(RB.me.act && RB.me.act.k === 'cut' && RB.me.act.i === 1) }; });
ok('return cut keeps the blade up and across to the right', cut2.act && cut2.tipY > .9 && cut2.rhY > 1.05 && cut2.side > .45 && cut2.up > -.35, JSON.stringify(cut2));
await ev(() => { for (let i = 0; i < 40; i++) { RB.step(1 / 30); if (!RB.me.act) break; } RB.melee('heavy'); for (let i = 0; i < 30; i++) { RB.step(1 / 30); if (RB.me.act && RB.me.act.t > RB.me.act.tt * .55) break; } });
const heavy = await ev(() => { const tip = RB.bodyA.saber.tipW(1); return { tipY: tip.y, act: !!(RB.me.act && RB.me.act.k === 'heavy') }; });
ok('heavy cut raises the blade overhead', heavy.act && heavy.tipY > 2.2, JSON.stringify(heavy));
await ev(() => { for (let i = 0; i < 40; i++) { RB.step(1 / 30); if (!RB.me.act) break; } RB.key.KeyC = 1; for (let i = 0; i < 6; i++) RB.step(1 / 30); });
const guard = await ev(() => { const V = RB.THREE.Vector3, rh = RB.CWHERO.root.getObjectByName('RightHand').getWorldPosition(new V()), lh = RB.CWHERO.root.getObjectByName('LeftHand').getWorldPosition(new V()); const tip = RB.bodyA.saber.tipW(1); return { hands: rh.distanceTo(lh), tipY: tip.y, rhY: rh.y }; });
ok('guard brings both hands up together', guard.hands < .45 && guard.tipY > 1.2 && guard.rhY > 1.05, JSON.stringify(guard));
await ev(() => { RB.key.KeyC = 0; });
const t0 = Date.now(); await ev(() => { for (let i = 0; i < 30; i++) { RB.step(1 / 30); RB.renderAll(); } }); const ms = Date.now() - t0;
ok('hero frames stay within a loose budget', ms < 20000, ms + ' ms for 30 frames');
await ev(() => { RB.dress('obiwan'); RB.cwDressLook && RB.cwDressLook(); });
const obiHero = await ev(() => ({ kind: RB.bodyA.cwKind, hero: !!(RB.CWHERO && RB.CWHERO.root) }));
ok('Obi-Wan stays on the earlier mesh', obiHero.kind === 'obiwan' && !obiHero.hero, JSON.stringify(obiHero));

ok('no page errors', !errs.length, errs.slice(0, 4).join(' | '));
await b.close();
console.log(bad ? bad + ' FAILED' : 'ALL PASS');
process.exit(bad ? 1 : 0);
