// Playwright smoke test for Raven's Creed. Serves ravens-creed.html with the CDN importmap pointed at the pinned packages
// in node_modules (so it runs offline), boots the game in headless Chromium and checks each system end to end:
// post-processing, meshoptimizer LODs, the invasion quest, the lightning storm, a Rapier ragdoll, the dragon mount and
// "Say it your way" (with a stand-in embedder, so the 23 MB model isn't downloaded). Usage: npm test [-- --shots dir]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const here = join(dirname(fileURLToPath(import.meta.url)), '..');
const shotsDir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const CDN = 'https://cdn.jsdelivr.net/npm/';
const srv = createServer(async (q, r) => {
  try {
    if (q.url.startsWith('/nm/')) {
      const f = join(here, 'node_modules', decodeURIComponent(q.url.slice(4).split('?')[0])), body = await readFile(f);
      r.writeHead(200, { 'content-type': f.endsWith('.wasm') ? 'application/wasm' : 'text/javascript', 'access-control-allow-origin': '*' }); r.end(body); return;
    }
    // CDN URLs → local packages (versions are pinned in package.json to match the importmap)
    if (q.url !== '/' && !q.url.startsWith('/?')) { r.writeHead(404); r.end(); return; }
    const html = (await readFile(join(here, 'ravens-creed.html'), 'utf8')).replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/((?:@[^/@]+\/)?[^/@]+)@[^/]+\//g, '/nm/$1/');
    r.writeHead(200, { 'content-type': 'text/html' }); r.end(html);
  } catch { r.writeHead(404); r.end(); }
}).listen(0);
const url = `http://localhost:${srv.address().port}/?lite`;
const exe = process.env.CHROMIUM_PATH; // set to /opt/pw-browsers/chromium if the installed Playwright can't find its browser
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
const results = []; let failed = 0;
const check = async (name, fn) => {
  if (process.env.ONLY && !process.env.ONLY.split('|').some((o) => name.includes(o))) return; // ONLY=<part of a name>[|<another>] runs just the matching checks
  try { const out = await page.evaluate(fn); const ok = out && out.ok; results.push([ok ? 'PASS' : 'FAIL', name, JSON.stringify(out)]); if (!ok) failed++; }
  catch (e) { results.push(['FAIL', name, e.message.split('\n')[0]]); failed++; }
  if (shotsDir) await page.screenshot({ path: join(shotsDir, name.replace(/\W+/g, '-') + '.png') });
};
try {
  await page.goto(url);
  await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 300000 });
  await page.evaluate(() => { window.__game.start(); window.__game.sim(1); });
  await check('postprocessing', () => { const { PP } = window.__game._y(); return { ok: PP.ok && !!PP.caPass, dof: !!PP.dof }; });
  await check('meshopt LODs', () => { const g = window.__game; g.sim(4); const { LOD } = g._y(); return { ok: LOD.ready && LOD.all.length > 10 && LOD.tris[2] < LOD.tris[0] * 0.2, built: LOD.all.length, tris: LOD.tris.map(Math.round) }; });
  await check('blender longships', () => { let n = 0; window.__game._t().scene.traverse((o) => { if (o.name === 'Longship_Hull') n++; }); return { ok: n === 5, ships: n }; });
  await check('pbr hero model', () => { const g = window.__game, ch = g._t().player.ch, m = ch.mesh; g.sim(1); const y = ch.J.hips.position.y; return { ok: ['rc-hero-pbr', 'rc-charbaby-skin', 'rc-charbaby-skin-lite'].includes(m.material.customProgramCacheKey()) && !!m.material.map && m.skeleton.bones.length === 15 && y > 0.6 && y < 0.85, verts: m.geometry.attributes.position.count, hipY: +y.toFixed(3) }; });
  await check('pbr cast models', async () => { const g = window.__game, t = g._t(); for (let i = 0; i < 240 && Object.keys(g._y().CAST.models).length < 10; i++) await new Promise((r) => setTimeout(r, 250)); g.sim(0.2); const dressed = ['Eirik', 'Thorvald', 'Hild', 'Sigrid', 'Ulfhild', 'Grani'].filter((k) => t.PEOPLE[k] && t.PEOPLE[k].ch.model).length, cast = t.ENEMIES.filter((e) => g._y().CAST.foe[e.type]), foes = cast.filter((e) => e.ch.model).length; return { ok: dressed === 6 && foes > 0 && foes === cast.length, models: Object.keys(g._y().CAST.models).length, npcs: dressed, enemies: foes + '/' + cast.length + ' (of ' + t.ENEMIES.length + ')' }; });
  await check('arsenal and armour', () => { const g = window.__game, z = g._z(), t = g._t(), base = t.ATK.slash1.mult; z.setGear('weapon', 'jotunbane'); z.setGear('helm', 'jarl'); z.setGear('shoulders', 'dragon'); z.setGear('cape', 'crimson'); g.sim(0.3); const heavy = t.ATK.slash1.mult, ok1 = t.COMBAT.sword && z.GEAR.weapon === 'jotunbane' && heavy > base && !!z.GEAR.parts.helm && !!z.GEAR.parts.cape; z.setGear('weapon', 'axe'); return { ok: !!ok1 && Object.keys(z.WEAPONS).length >= 7, base: +base.toFixed(2), buster: +heavy.toFixed(2), parts: Object.keys(z.GEAR.parts).filter((k) => z.GEAR.parts[k]) }; });
  await check('market and forge shop', () => { const g = window.__game, z = g._z(), m = g._m(); z.openShop('forge'); const open = z.UI.forge && document.getElementById('forgeUI').style.display !== 'none'; z.closeShop(); return { ok: !!open && !z.UI.forge && Object.keys(m.MARKET_SITES).length === 4, sites: Object.keys(m.MARKET_SITES) }; });
  await check('imax lut grade', () => { const G = window.__game._grade(), I = G.IMAX; const before = I.preset; G.cycleGrade(); const changed = I.preset !== before; while (I.preset !== 0) G.cycleGrade(); return { ok: !!I.effect && Object.keys(I.luts).length >= 5 && I.luts.imax.image.width === 32 && changed, preset: I.names[I.preset] }; });
  await check('combat metal score', async () => { const M = window.__game._metal(); const buf = await M.metalPreview(6, 3); const d = buf.getChannelData(0); let pk = 0, rms = 0; for (let i = 0; i < d.length; i++) { pk = Math.max(pk, Math.abs(d[i])); rms += d[i] * d[i]; } rms = Math.sqrt(rms / d.length); return { ok: pk > 0.2 && pk <= 1.05 && rms > 0.05, peak: +pk.toFixed(3), rms: +rms.toFixed(3) }; });
  await check('stormwraith hero', async () => { const g = window.__game, h = g._h(), ch = g._t().player.ch; await h.setHero('wraith'); const w = ch.model === h.HERO_SEL.models.wraith && !!ch.model; await h.setHero('bjorn'); return { ok: w && ch.model === h.HERO_SEL.models.bjorn && ch.mesh.skeleton.bones.length === 15, hero: h.GEAR.hero }; });
  await check('simulated blast', () => { const g = window.__game, { player, camera } = g._t(), at = player.pos || player.ch.root.position, d = camera.getWorldDirection(at.clone()).setY(0).normalize(), p = at.clone().addScaledVector(d, 9); p.y = g._gnd(p.x, p.z, at.y + 2); g._arc().worldBlast({ p, kind: 'ground', n: at.clone().set(0, 1, 0) }, 4, 60); const on = g._flips().list.length; g.sim(0.35); const mid = g._flips().list.length; return { ok: on === 2 && mid === 2, on, mid }; });
  await check('solvangr skyline', () => { const S = window.__game._sol(); return { ok: !!S.stone && S.spires.length >= 20 && S.motes.geometry.attributes.position.count >= 200, spires: S.spires.length, motes: S.motes.geometry.attributes.position.count }; });
  await check('solvangr district', () => { const S = window.__game._sv(), g = window.__game._gnd; const plaza = g(-14, 318, 7), mid = S.path.getPoint(0.5); return { ok: !!S.king && S.foes.length >= 10 && Math.abs(plaza - 6) < 0.2 && g(mid.x, mid.z, 9) > 2 && Math.abs(g(S.stairTop.x, S.stairTop.z, 19) - 18) < 0.3, foes: S.foes.length, plaza }; });
  await check('key-swords', () => { const K = window.__game._keys(); return { ok: K.list.length >= 5 && Object.keys(K.KEY_ELEM).length === 5, keys: K.list.length }; });
  await check('armour sets', () => { const H = window.__game._h().HEROES, A = window.__game._arm().ARMOUR_SETS; return { ok: H.length >= 6 && ['shroud', 'pilgrim', 'paladin', 'ranger'].every((id) => A[id] && A[id].src), heroes: H.length }; });
  await check('exile and pale blade', () => { const A = window.__game._arm().ARMOUR_SETS, W = window.__game._z().WEAPONS; return { ok: !!(A.exile && A.exile.src && A.folvir && A.folvir.src) && ['bandvargr', 'langnott'].every((id) => W.some((w) => w.id === id)) }; });
  await check('dream and raven realms', () => { const { REALM, realmAt } = window.__game._rm(), g = window.__game._gnd; return { ok: REALM.built && realmAt(1600, 0) === 'dream' && realmAt(-1600, 0) === 'raven' && Math.abs(g(1600, 160, 2)) < 0.3 && REALM.foes.length >= 10 && !!REALM.boss && Object.keys(REALM.doors).length >= 2, foes: REALM.foes.length }; });
  await check('galdraholl and undercroft', () => { const { GAL, realmAt } = window.__game._gal(), g = window.__game._gnd, W = window.__game._z().WEAPONS; return { ok: GAL.built && realmAt(2600, 0) === 'galdra' && realmAt(2600, 560) === 'galdra' && Math.abs(g(2600, 150, 2)) < 0.3 && GAL.foes.length > 10 && !!GAL.boss && ['stjornustafr', 'hrimstafr', 'eldstafr', 'ormstafr'].every((id) => W.some((w) => w.id === id)), foes: GAL.foes.length }; });
  await check('phantom combat and plasma blades', () => { const P = window.__game._ph(), W = window.__game._z().WEAPONS, A = window.__game._arm().ARMOUR_SETS; return { ok: typeof P.phantomFlurry === 'function' && P.PH.max === 100 && ['skuggeldr', 'himinbrandr', 'grasvigr', 'fjolubrandr'].every((id) => W.some((w) => w.id === id && w.plasma)) && !!(A.shogun && A.shogun.src) }; });
  await check('saber lab recordings', async () => { const S = window.__game._saber(), A = S.slAudio, L = S.SABERLAB;
    if (!S.AUD.ctx) S.initAudio(); if (!S.AUD.ctx) return { ok: true, skipped: 'no AudioContext' };
    A.ready(); await A.loading; const names = S.SL_SAMPLES.filter((n) => A.buffers[n] && A.buffers[n].duration > 0.2);
    const old = L.bank, picks = {};
    for (const b of ['unicorn', 'orig', 'lost', 'red', 'tierfon']) { L.bank = b; A.ready(); const before = A.swingIndex; const s1 = A.sampleFor('swing'), s2 = A.sampleFor('swing'), bl = A.sampleFor('saber-block'); A.swingIndex = before;
      picks[b] = [s1, s2, bl].map((x) => Object.keys(A.buffers).find((k) => A.buffers[k] === x)).join(','); }
    L.bank = old; A.ready(); let threw = null; try { for (const k of ['ignite', 'swing', 'clash', 'blaster', 'blaster-block', 'lightning', 'hit', 'retract']) A.event(k); } catch (e) { threw = e.message; }
    const hum = A.humBuffer() && A.humBuffer().duration;
    return { ok: A.recorded && names.length === S.SL_SAMPLES.length && names.length === 63 && picks.unicorn === 'unicorn-swing1,unicorn-swing2,unicorn-block' && picks.orig === 'swing-1-aggressive,swing-2-aggressive,clash' && picks.red === 'red-swing1,red-swing2,red-block' && picks.tierfon.startsWith('tierfon-swing1') && !threw && hum > 0.4,
      recorded: A.recorded, n: names.length, picks, threw, hum }; });
  await check('audio repos: smoothswing, howler, omnitone, walzer, tone', async () => { const g = window.__game, S = g._sonic(), N = S.SONIC, Z = g._z(), T = g._t(), A = S.slAudio;
    if (!S.AUD.ctx) S.initAudio(); if (!S.AUD.ctx) return { ok: true, skipped: 'no AudioContext' };
    A.ready(); await A.loading; const fx = ['fx-swing-a', 'fx-swing-b', 'fx-lockup', 'fx-clash-sizzle', 'lu-blade-swish', 'lu-shield-block'].filter((k) => A.buffers[k] && A.buffers[k].duration > 0.2).length;
    Z.setGear('weapon', 'tvieggr', true); g.sim(0.6); const loops = !!(A.ssSrc && A.ssSrc.a && A.ssSrc.b && A.ssSrc.h && A.ssSrc.lock);
    N.omega = 650; A.update(20, true); const swing = +N.swing.toFixed(2); N.omega = 0; A.update(0, true); const still = N.swing;
    T.COMBAT.block = true; let threw = null; try { A.event('saber-block'); A.event('clash'); A.event('blaster-block'); } catch (e) { threw = e.message; } const lock = N.lockT > 0; T.COMBAT.block = false;
    Z.setGear('weapon', 'axe', true); g.sim(0.2);
    const libs = ['howler', 'omnitone', 'walzer', 'tone', 'track'], settled = () => libs.every((k) => N.ready[k] || N.errors[k]);
    for (let t0 = performance.now(); !settled() && performance.now() - t0 < 40000;) await new Promise((r) => setTimeout(r, 250));
    const thunder = S.sonicPlay('thunderNear') !== null, spell = S.sonicPlay('ice') !== null; g.sim(0.3);
    let track = null; if (N.track) { const tick = async (ms) => { for (let i = 0; i < ms / 50; i++) { g.sim(0.05); await new Promise((r) => setTimeout(r, 50)); } };
      N.forceCombat = 1; await tick(600); const on = !!N.trackSrc && N.trackGain.gain.value > 0.2 && T.COMBAT && S.METAL.state === 'play';
      N.forceCombat = 0; await tick(200); N.trackEnd = S.AUD.ctx.currentTime - 1; await tick(200); delete N.forceCombat;
      track = { dur: +N.track.duration.toFixed(2), on, off: !N.trackSrc, loop: S.SONIC_TRACK.loopEnd <= N.track.duration && S.SONIC_TRACK.loopStart > 5 }; }
    try { N.Howler._unlockAudio(); N.Howler.unload(); S.AUD.ctx.close(); } catch (e) { /* guarded */ } await new Promise((r) => setTimeout(r, 300)); const alive = S.AUD.ctx.state === 'running' && N.Howler.ctx === S.AUD.ctx && !!N.howls.rune;
    return { ok: fx === 6 && loops && swing > 0.3 && still === 0 && lock && !threw && libs.every((k) => N.ready[k]) && thunder && spell && !!N.saberPan && !!N.amb && alive && track && track.on && track.off && track.loop && track.dur > 50,
      track, alive, rate: S.AUD.ctx.sampleRate, fx, loops, swing, still, lock, threw, ready: N.ready, errors: N.errors, thunder, spell, sounds: Object.keys(N.howls).length }; });
  await check('saber lab', async () => { const g = window.__game, S = g._saber(), Z = g._z(), L = S.SABERLAB, T = g._t();
    Z.setGear('weapon', 'tvieggr', true); L.mode = 'staff'; L.crystal = 'obsidian'; L.hilt = 0; S.applySaberLab(); S.openSaberLab(); S.closeSaberLab();
    g.sim(0.6); const sw = T.COMBAT.sword, n = S.slBladesOf(sw).length, aura = !!S.slBladesOf(sw)[0].userData.aura, caps = S.slBladesOf(sw)[0].userData.inner.children.filter((o) => o.isMesh).length, ign = L.ign;
    L.mode = 'dual'; L.crystal = 'tempest'; S.applySaberLab(); const off = !!L.offhand;
    T.COMBAT.block = true; T.COMBAT.parryT = T.COMBAT.now; const p = T.player.pos, from = new T.THREE.Vector3(p.x + Math.sin(T.player.yaw) * 10, p.y + 1.4, p.z + Math.cos(T.player.yaw) * 10); const hp = T.COMBAT.hp; const def = S.slTryDeflectShot(from, 9, [2.4, 1.7, 0.6]); T.COMBAT.block = false;
    S.startSaberTraining(); const tr = !!L.train; g.sim(3); S.stopSaberTraining(true);
    let bank = null; S.slAudio.ready(); if (S.slAudio.loading) { await S.slAudio.loading; bank = Object.keys(S.slAudio.buffers).length; }
    L.mode = 'single'; L.crystal = 'revenant'; S.applySaberLab(); Z.setGear('weapon', 'axe', true);
    return { ok: n === 2 && aura && caps === 7 && ign > 0.5 && off && def && T.COMBAT.hp === hp && tr && !L.train && (bank === null || bank >= 8), n, aura, caps, ign: +ign.toFixed(2), off, def, bank }; });
  await check('draumheim quest', () => { const g = window.__game, D = g._dk(), T = g._t(), K = D.DK;
    const cast = ['DkQueen', 'DkBersi', 'DkVigdis', 'DkSaeunn', 'DkDagny', 'DkFolvi'].every((id) => !!D.PEOPLE[id]);
    g.teleport(K.cw.x, K.cw.z + 6); D.scriptEvent('DK_Start'); const s1 = D.dkQ();
    for (const L of K.lanterns) { D.dkStartWave(L); for (const e of K.wave.foes) e.die(); g.sim(0.2); }
    const lit = D.dkLit(), s2 = D.dkQ();
    g.teleport(K.bridge.x, K.bridge.z + 8); g.sim(0.3); const rivalOn = !!K.rivalOn; K.rival.die(); g.sim(1.2); const s3 = D.dkQ(), fol = !D.PEOPLE.DkFolvi.gone;
    D.scriptEvent('DK_FolviKey'); D.dkOpenGate(); const fadeWait = new Promise((r) => setTimeout(r, 2300));
    return fadeWait.then(() => { g.sim(0.6); const bossOn = K.boss.active && T.COMBAT.boss === K.boss, wings = !!K.boss.wings; g.sim(9); const moths = K.moths.length; K.boss.die(); g.sim(0.3); const s5 = D.dkQ();
      D.scriptEvent('DK_Finale', D.PEOPLE.DkQueen); const s6 = D.dkQ(), key = D.GEAR.owned.has('weapon:draumlykill');
      g.teleport(1600, 160); g.sim(0.3);
      return { ok: cast && s1 === 1 && lit === 3 && s2 === 2 && rivalOn && s3 === 3 && fol && bossOn && wings && s5 === 5 && s6 === 6 && key, cast, s1, lit, s2, rivalOn, s3, fol, bossOn, wings, moths, s5, s6, key }; }); });
  await check('arcana spells and destruction', async () => { const g = window.__game, A = g._arc(), T = g._t(), S = A.SPELL;
    const menu = !!document.getElementById('cmdWin') && document.body.classList.contains('ffui');
    g.teleport(0, 40); g.sim(0.3); const casts = {}; for (const s of A.SPELLS) { S.fp = 100; T.COMBAT.atk = null; casts[s.id] = A.castSpell(s.id, true) || JSON.stringify({ sc: !!S.cast, atk: T.COMBAT.atk && T.COMBAT.atk.name, dead: T.COMBAT.dead, dlg: !!T.ENV && !!window.__game.dialog(), mode: T.player.mode }); g.sim(s.id === 'storm' ? 4.6 : 1.6); }
    // pick a building collider near town and blow it up
    const c = A.COLL.find((o) => o.on && o.hx > 2 && o.hx < 12 && o.hz > 2 && o.hz < 12 && o.y1 - o.y0 > 3 && !o.collapsed && Math.hypot(o.cx, o.cz) < 300);
    let erased = 0, wasOn = !!c; if (c) { const before = A.ARC.collapsed; A.worldBlast({ p: new T.THREE.Vector3(c.cx, c.y0 + 1.5, c.cz), kind: 'wall', c, n: new T.THREE.Vector3(1, 0, 0) }, 2, 99999); erased = A.ARC.collapsed - before; }
    g.sim(0.5); return { ok: menu && Object.values(casts).every((v) => v === true) && erased === 1 && !c.on, menu, casts, erased }; });
  await check('cinema grade and bus', () => { const g = window.__game, Cn = g._cine(); const names = Cn.IMAX.names, film = ['t800', 'portra', 'velvia', 'ektar'].every((k) => !!Cn.IMAX.luts['film_' + k]);
    return { ok: film && names.length >= 8 && !!Cn.FILM_LUTS.t800, film, n: names.length, pass: !!Cn.CINEMA.pass }; });
  await check('black tide tanker', () => { const g = window.__game, o = g._tk(), T = o.TK, t = g._t();
    g.teleport(T.spawn.x, T.spawn.z, 0.3); o.tkArrive(); g.sim(1); const deck = T.foes.length, onDeck = Math.abs(t.player.pos.y) < 0.5;
    for (const e of T.foes) e.die(0, 1); g.sim(4); const q2 = o.tkQ(), walkers = T.walkers.length; g.sim(4); const up = T.walkers.every((w) => w.pos.y > -1 && w.rise === 1);
    for (const w of T.walkers) w.die(0, 1); for (const e of T.foes) if (!e.dead) e.die(0, 1); g.sim(1); g.teleport(T.C.x, T.C.z - 26); g.sim(1); const ninja = !!T.ninja;
    T.ninja.die(0, 1); g.sim(1); g.teleport(T.C.x, T.C.z - 60); g.sim(1); const boss = !!T.boss; T.boss.die(0, 1); g.sim(1);
    const ok = g._rm().realmAt(T.C.x, T.C.z) === 'tanker' && deck === 8 && onDeck && q2 === 2 && walkers === 2 && up && ninja && boss && o.tkQ() === 5 && o.FLAGS.TK_DONE === 1;
    g.teleport(T.valdOut.x, T.valdOut.z); g.sim(1); return { ok, deck, onDeck, q2, walkers, up, ninja, boss, q: o.tkQ() }; });
  await check('jolt, recast, effekseer and fastnoise', async () => {
    const g = window.__game, t = g._t(), A = g._arc(), V = t.THREE.Vector3;
    for (let i = 0; i < 240 && !(g._nz().NZ.ready && g._nav().NAV.ready && g._jolt().JOLT.ready && g._fx().EFK.ready && Object.keys(g._fx().EFK.loaded || {}).length >= 4); i++) await new Promise((r) => setTimeout(r, 250));
    const Z = g._nz().NZ, N = g._nav(), J = g._jolt(), F = g._fx(), E = F.EFK;
    // FastNoise: wind gusts and noise-drawn clouds
    g.sim(0.3); const noise = Z.ready && Z.clouds > 10 && t.ENV.wind.length() > 0.05;
    // Recast: a navmesh round a house, and a path from one side of it to the other that bends round the walls
    const h = A.COLL.filter((c) => c.on && !c.collapsed && c.hx > 5 && Math.hypot(c.cx - 140, c.cz - 6) < 1).sort((a, b) => a.y0 - b.y0)[0];
    const side = (k) => { const x = h.cx - h.sin * (h.hz + 3) * k, z = h.cz + h.cos * (h.hz + 3) * k; return { x, y: g._gnd(x, z, h.y0 + 1), z }; }; // either side of the house, across its short axis
    const a = side(-1), b = side(1); g.teleport(b.x, b.z, b.y); g.sim(0.1);
    const built = N.buildNav(h.cx, h.cz);
    const pr = N.NAV.query.computePath(a, b, { halfExtents: { x: 2.5, y: 6, z: 2.5 } }); let plen = 0; if (pr.success) for (let i = 1; i < pr.path.length; i++) plen += Math.hypot(pr.path[i].x - pr.path[i - 1].x, pr.path[i].z - pr.path[i - 1].z); const bends = pr.success && plen > Math.hypot(b.x - a.x, b.z - a.z) + 1.5;
    // Jolt: collapse a house and see the masonry fall
    const c = A.COLL.filter((c) => c.on && !c.collapsed && c.hx > 5 && Math.hypot(c.cx - 140, c.cz + 12) < 1).sort((a, b) => a.y0 - b.y0)[0];
    A.collapseBuilding(c, { x: c.cx, y: c.y0 + 2, z: c.cz + c.hz }); const n0 = J.JOLT.blocks.length, f = J.JOLT.lastFoot; g.sim(3);
    let low = 0; for (const k of J.JOLT.blocks) if (k.pos.y < f.y0 + 1.3) low++;
    // Effekseer: effects play and the pass draws inside the composer
    const d0 = E.draws, hnd = F.fxPlay('ToonHit', new V(t.player.pos.x, t.player.pos.y + 1, t.player.pos.z), { must: true }); g.sim(0.2); await new Promise((r) => setTimeout(r, 1500));
    return { ok: noise && built && bends && n0 > 60 && low > n0 * 0.35 && E.ready && !!hnd && !!E.pass && E.draws > d0, noise, clouds: Z.clouds, nav: { built, ms: N.NAV.ms, polys: N.NAV.polys, bends, path: pr.success ? +plen.toFixed(1) : pr.error, house: [h.cx, h.cz, h.hx, h.hz] }, jolt: { blocks: n0, low, steps: J.JOLT.steps }, fx: { loaded: Object.keys(E.loaded), draws: E.draws - d0 } };
  });
  await check('stormflight and grapples', () => { const g = window.__game, F = g._fly(), t = g._t(), A = g._arc(), V = t.THREE.Vector3, P = t.player;
    g.teleport(20, 60); g.sim(0.3); F.takeOff(); F.KEYS.KeyW = true; g.look(0, -0.2, 6); g.sim(1.2); const fly = F.FLY.on && F.FLY.spd > 12 && P.pos.y - g._gnd(P.pos.x, P.pos.z, P.pos.y) > 2, cape = F.CAPE.on || F.gearCape();
    F.KEYS.ShiftLeft = true; g.sim(1.4); const fast = F.FLY.spd > 40; F.KEYS.ShiftLeft = false; F.KEYS.KeyW = false; F.land(false); g.sim(1.5);
    const mk = () => { g.teleport(20, 60); g.sim(0.2); return new F.Enemy('cutthroat', new V(P.pos.x + Math.sin(P.yaw) * 1.5, P.pos.y + 0.2, P.pos.z + Math.cos(P.yaw) * 1.5)); };
    const res = {}; for (const kind of ['suplex', 'swing', 'slam']) { const e = mk(); e.active = true; g.sim(0.05); F.FLY.moveI = ['suplex', 'swing', 'slam'].indexOf(kind); F.grab(); const k = F.WR.kind; g.sim(4.5); res[kind] = k === kind && (e.dead || e.hp < e.maxHp) && !e.held; }
    F.KEYS.Digit8 = true; g.sim(0.5); const beam = !!F.FLY.beam && F.FLY.beam.core[0].visible; F.KEYS.Digit8 = false; g.sim(0.1);
    return { ok: fly && cape && fast && res.suplex && res.swing && res.slam && beam, fly, cape, fast, spd: F.FLY.spd, res, beam }; });
  await check('vehicles', async () => { const V = window.__game._veh(), kit = (v) => !!v.spec.kit || /^s[A-Z]/.test(v.type); for (let i = 0; i < 240 && V.VEH.list.some((v) => !v.dead && !kit(v) && !v.body); i++) await new Promise((r) => setTimeout(r, 250)); const bare = V.VEH.list.filter((v) => !v.dead && !kit(v) && !v.body).length, city = V.VEH.list.filter(kit).length; return { ok: V.VEH.list.length >= 30 && city >= 25 && ['coupe', 'police', 'heli', 'jet', 'nightcar', 'sSedan', 'sTaxi', 'sSport', 'sSuper', 'sMuscle', 'sSuv', 'sPickup', 'sVan', 'sCabrio', 'sPolice', 'sFbi', 'sArmy', 'sBoat'].every((k) => V.VSPEC[k]) && bare === 0, n: V.VEH.list.length, city, bare }; });
  await check('night warden', () => { const W = window.__game._war(); return { ok: !!W.boss && W.boss.T.boss && !!W.car && W.car.type === 'nightcar' }; });
  await check('neon gate in valdrheim', () => { const o = window.__game._solmar(), v = o.SOL.valdOut; return { ok: !!v && !!o.SOL.valdDisc && Math.hypot(v.x - 88, v.z - 46) < 5 && window.__game._rm().realmAt(v.x, v.z) !== 'solmar', out: v && [v.x | 0, v.y.toFixed(1), v.z | 0] }; });
  await check('solmar and wanted', async () => { const g = window.__game, o = g._solmar(), gr = g._gnd; g.teleport(o.SOL.spawn.x, o.SOL.spawn.z); g.sim(1); for (let i = 0; i < 160 && !(o.FLEET.parts && o.SPEOPLE.m); i++) await new Promise((r) => setTimeout(r, 250)); g.sim(1); const people = Object.keys(o.SPEOPLE.m || {}).length, dressed = o.CROWD.list.filter((w) => w.realm === 'solmar' && w.ch.model).length, hero = !!(o.SPL.hero && o.SPL.hero.ch.model); o.setHeat(1.2); g.sim(3); const law = o.SOL.law.length; o.clearWanted(); return { ok: o.SOL.built && g._rm().realmAt(-2600, 0) === 'solmar' && Math.abs(gr(-2600 + 199, 4, 2) - 0.2) < 0.3 && o.SOL.traffic.length >= 20 && law >= 1 && !!o.FLEET.parts && people === 21 && dressed >= 10 && hero, people, dressed, hero, law, traffic: o.SOL.traffic.length }; });
  await check('summons', () => { const U = window.__game._sum(); return { ok: U.SUMMONS.length === 4 && typeof U.startSummon === 'function' && U.SUMMONS.filter((s) => s.src).length === 3, n: U.SUMMONS.length }; });
  await check('summon colossus, aim, charge and destruction', () => {
    const g = window.__game, U = g._sum(), X = g._sumx(), S = U.SUMMON, A = g._arc(), V = g._t().THREE.Vector3;
    const ok = (c) => c.on && !c.collapsed && c.tag !== 1 && c.hx > 4 && c.hx < 40 && c.hz < 40 && c.y1 - c.y0 > 2;
    const c = A.COLL.find((c) => ok(c) && Math.hypot(c.cx - 96, c.cz - 40) < 1) || A.COLL.filter(ok).sort((a, b) => Math.hypot(a.cx - 82, a.cz - 16) - Math.hypot(b.cx - 82, b.cz - 16))[0];
    const yaw = -0.9, tg = new V(c.cx + Math.sin(yaw) * 10, 0, c.cz + Math.cos(yaw) * 10);
    g.teleport(c.cx + Math.sin(yaw) * 26, c.cz + Math.cos(yaw) * 26); g.look(yaw, 0.05, 6); g.sim(0.2); S.cd = 0;
    X.beginAim(0); g.sim(0.3); const aimed = !!X.SUMX.aim && !!X.SUMX.aim.p; X.cancelAim(); const cancelled = !X.SUMX.aim && !S.on && S.cd === 0;
    const h0 = g.heights(tg.x, tg.z, tg.z)[0][1];
    X.summonNow(0, tg); const on = !!S.on && S.on.id === 'elder';
    let n = 0; while (S.on && S.t < 5.5 && n++ < 600) g.sim(1 / 30);
    X.SUMX.hold = true; while (S.on && S.t < 7.4 && n++ < 1200) g.sim(1 / 30); X.SUMX.hold = false;
    const charge = X.SUMX.charge, dark = X.SUMX.dark, colo = !!X.SUMX.colo && !!X.SUMX.colo.spear;
    while (S.on && n++ < 2000) g.sim(1 / 30); g.sim(1.5);
    const h1 = g.heights(tg.x, tg.z, tg.z)[0][1], st = X.SUMX.stats;
    return { ok: aimed && cancelled && on && colo && charge > 0.6 && dark > 0.6 && st.craters >= 5 && st.collapsed >= 1 && st.fissures >= 10 && h1 < h0 - 1 && !S.on && X.SUMX.dark < 0.2, aimed, cancelled, on, colo, charge: +charge.toFixed(2), dark: +dark.toFixed(2), dug: +(h0 - h1).toFixed(2), stats: st, darkAfter: +X.SUMX.dark.toFixed(2) };
  });
  await check('iron warden and jade ronin', async () => {
    const g = window.__game, F = g._forge(), ch = g._t().player.ch, out = {};
    for (const id of ['warden', 'ronin']) {
      await F.setHero(id); g.sim(0.4);
      const m = F.HERO_SEL.models[id], mat = ch.mesh.material;
      out[id] = { on: !!m && ch.model === m, glow: !!mat.emissiveMap, bones: ch.mesh.skeleton.bones.length, hud: document.querySelector('#stats .hero')?.textContent, hipY: +ch.J.hips.position.y.toFixed(3) };
    }
    await F.setHero('bjorn');
    const weps = {};
    for (const id of ['thunderwarden', 'gutseax', 'jadelongrifle', 'tidefork']) {
      F.setGear('weapon', id); g.sim(0.2); const sw = F.COMBAT.sword, w = F.WEAPONS.find((x) => x.id === id);
      weps[id] = !!sw && !!sw.userData.tip && (w.kind !== 'gunblade' || !!sw.userData.muzzle);
    }
    F.setGear('weapon', 'axe'); g.sim(0.2);
    const ok = ['warden', 'ronin'].every((id) => out[id].on && out[id].glow && out[id].bones >= 15 && out[id].hud === F.FORGE[id].hud && out[id].hipY > 0.6 && out[id].hipY < 1.1) && Object.values(weps).every(Boolean);
    return { ok, ...out, weps };
  });
  await check('crimson raven hero', async () => {
    const g = window.__game, C = g._crimson(), ch = g._t().player.ch;
    await C.setHero('crimson'); g.sim(0.5);
    const m = C.HERO_SEL.models.crimson, on = !!m && ch.model === m, mat = ch.mesh.material;
    const glow = !!mat.emissiveMap, bones = ch.mesh.skeleton.bones.length, hud = document.querySelector('#stats .hero')?.textContent;
    const y = ch.J.hips.position.y;
    await C.setHero('bjorn');
    return { ok: on && glow && bones >= 15 && hud === 'The Crimson Raven' && y > 0.6 && y < 1.1 && ch.model === C.HERO_SEL.models.bjorn, on, glow, bones, hud, hipY: +y.toFixed(3) };
  });
  await check('charbaby skin and hair shaders', async () => {
    const g = window.__game, t = g._t(), CB = g._charbaby;
    for (let i = 0; i < 180 && !CB.upgraded; i++) await new Promise((r) => setTimeout(r, 500));
    const mats = new Set(); t.scene.traverse((o) => { if (o.isSkinnedMesh && o.material && o.material.userData && o.material.userData.charbabySkin !== undefined) mats.add(o.material); });
    const m = [...mats][0], skin = m ? m.userData.charbabySkin : 0;
    if (m) { const probe = new t.THREE.Mesh(new t.THREE.BoxGeometry(), m); probe.position.copy(t.camera.position).add(new t.THREE.Vector3(0, 0, -3).applyQuaternion(t.camera.quaternion)); t.scene.add(probe); t.renderer.compile(t.scene, t.camera); t.renderer.render(t.scene, t.camera); t.scene.remove(probe); }
    const progs = t.renderer.info.programs.map((p) => p.cacheKey).join('|'), skinProg = progs.includes('rc-charbaby-skin'), charProg = progs.includes('rc-char-v2-cb');
    const vendored = typeof g._charbabyUpgrade === 'function';
    return { ok: CB.on && CB.masks > 0 && CB.upgraded > 0 && !!m && m.isMeshPhysicalMaterial && skin > 0.003 && skinProg && charProg && vendored, masks: CB.masks, upgraded: CB.upgraded, onScene: mats.size, skin: +skin.toFixed(3), skinProg, charProg, vendored };
  });
  await check('invasion quest', () => { const g = window.__game, x = g._x(); x.FORCE.fastInvasion = true; g.sim(2); return { ok: x.INV.state === 'battle' && x.INV.spawned.length > 0, state: x.INV.state, reavers: x.INV.spawned.length, guards: x.GUARDS.length }; });
  await check('lightning storm', () => { const g = window.__game, x = g._x(), t = g._t(); x.SPELL.fp = 100; const p = t.player.pos.clone().add(new t.THREE.Vector3(0, 0, 8)); x.castStorm(p); const cast = !!x.SPELL.cast; g.sim(3); return { ok: cast && x.SPELL.fp < 100, fp: x.SPELL.fp }; });
  await check('rapier ragdoll', () => { const g = window.__game, t = g._t(), e = t.ENEMIES.find((e) => !e.dead && e.active !== false); g.teleport(e.pos.x + 2, e.pos.z); g.sim(0.2); e.trueKill = true; e.die(-1, 0); g.sim(0.3); const n = g._y().RAG.list.length; return { ok: g._x().PHYS.ready && n > 0, ragdolls: n }; });
  await check('dragon mount', () => { const g = window.__game, x = g._x(); x.summonDragon(); for (let i = 0; i < 40 && x.DRAGON2.state !== 'landed'; i++) g.sim(0.5); x.mountDragon(); return { ok: x.MOUNT.on, state: x.DRAGON2.state }; });
  await check('say it your way', async () => {
    const g = window.__game, x = g._x(); if (x.MOUNT.on) x.dismount(); g.sim(0.5);
    const hash = (w) => { let h = 7; for (const c of w) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 384; };
    g.force.embed = async (ts) => ts.map((t) => { const v = new Array(384).fill(0); for (const w of t.toLowerCase().match(/[a-z]+/g) || []) v[hash(w)]++; const n = Math.hypot(...v) || 1; return v.map((a) => a / n); });
    const h = g._t().PEOPLE.Hild; g.teleport(h.pos.x + 1.5, h.pos.z); g.sim(0.2); g.talk('Hild', 'DLG_DrownedOath_Hild', 'H0'); const shown = !document.getElementById('speakForm').hidden;
    document.getElementById('speakIn').value = 'let me carry the rest up for you'; document.getElementById('speakForm').requestSubmit();
    await new Promise((r) => setTimeout(r, 400)); const d = g.dialog(); g.force.embed = null;
    return { ok: shown && d && d.node === 'H_HELPED', node: d && d.node };
  });
  await check('arc war zone', async () => {
    const g = window.__game, Z = g._wz(), W = Z.WZ, t = g._t(), V = t.THREE.Vector3;
    if (g._x().MOUNT.on) g._x().dismount();
    g.teleport(W.spawn.x, W.spawn.z, W.spawn.y + 0.05); t.cam.yaw = 0; t.cam.pitch = 0.04; g.sim(0.3);
    for (let i = 0; i < 60 && !(W.Y && W.bvh); i++) { await new Promise((r) => setTimeout(r, 100)); g.sim(0.1); }
    const entered = W.on && document.body.classList.contains('wz') && W.allies.length >= 10 && !!W.m;
    // a Vharr warrior 12 m ahead: the rifle hits it, then a headshot finishes it
    const p = t.player.pos, u = new Z.WzUnit('vharr', new V(p.x, p.y, p.z - 12)); const hp0 = u.hp + u.sh, k0 = W.prof.kills, xp0 = W.prof.xp + W.prof.lvl * 1e6;
    const aim = () => { const c = u.center(new V()).sub(t.camera.position); t.cam.yaw = Math.atan2(-c.x, -c.z); t.cam.pitch = -Math.asin(c.y / c.length()); };
    W.trig = true; W.trigEdge = true; for (let i = 0; i < 12; i++) { aim(); g.sim(0.05); } W.trig = false; const hurt = u.dead || u.hp + u.sh < hp0;
    for (let i = 0; i < 3 && !u.dead; i++) Z.wzDamage(u, 999, { from: 'player', wpn: Z.WZ_WPN.storm, head: true, type: 'ballistic' }); g.sim(0.2);
    const scored = u.dead && W.prof.kills === k0 + 1 && W.prof.xp + W.prof.lvl * 1e6 > xp0 && W.prof.medals.head > 0;
    // first person, the Armory and the save
    Z.wzToggleView(); g.sim(0.1); const fp = W.view === 'first' && W.vm.visible && !W.rig.root.visible; Z.wzToggleView(); g.sim(0.1);
    Z.wzOpenUI('armour'); Z.wzUIClick({ visor: 'silver' }); Z.wzUIClick({ tab: 'medals' }); const ui = !document.getElementById('wzUI').hidden && document.querySelectorAll('#wzUI .mg img').length > 25; Z.wzCloseUI();
    let saved = null; try { saved = JSON.parse(localStorage.getItem('rc-wz-v1')).equip.visor; } catch (e) { /* none */ }
    // the war goes on: landers bring the Vharr in
    let foes = 0; for (let i = 0; i < 36; i++) { g.sim(0.5); foes = Math.max(foes, W.foes.filter((f) => !f.dead).length); } const war = foes >= 3;
    const grade = window.__game._grade().IMAX.war > 0.5;
    g.teleport(W.gate.out.x, W.gate.out.z, W.gate.out.y + 0.05); g.sim(0.3); const left = !W.on && !document.body.classList.contains('wz');
    return { ok: entered && hurt && scored && fp && ui && saved === 'silver' && war && left, entered, hurt, scored, fp, ui, saved, war, grade, left, foes, allies: W.allies.length, mission: W.m && W.m.M.id };
  });
} catch (e) { results.push(['FAIL', 'boot', e.message.split('\n')[0]]); failed++; }
if (errors.length) { results.push(['FAIL', 'page errors', errors.slice(0, 5).join(' | ')]); failed++; }
for (const r of results) console.log(r.join('  '));
console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
await browser.close(); srv.close(); process.exit(failed ? 1 : 0);
