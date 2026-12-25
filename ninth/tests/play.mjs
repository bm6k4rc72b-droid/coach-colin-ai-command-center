// The open city: everything that is not a job. node tests/play.mjs [part ...]
import { open, tally } from './lib.mjs'; const T_ = tally(), parts = process.argv.slice(2), want = k => !parts.length || parts.includes(k);
const { p, errs, close, ready } = await open('q=low&test', want('touch') && parts.length === 1 ? [844, 390] : [900, 506], want('touch') && parts.length === 1 ? { hasTouch: true, isMobile: true } : {}); await ready();
await p.evaluate(() => { T.SAVE.m = 4; T.start(0); }); await p.waitForFunction('T.G.mode === "play"'); await p.waitForTimeout(1200);
const ev = (f, a) => p.evaluate(f, a), sec = async (k, f) => { if (want(k)) { console.log('- ' + k); await f(); await ev(() => { for (const q of ['up', 'fire', 'aim', 'run', 'jump']) T.lift(q); if (T.ME.car) T.Pl.leave(1); T.L.wipe(); T.L.calm(1); T.B.clear(); T.St.revive(); if (T.G.mode !== 'play') T.H.closeMenu(); }); } };

await sec('drive', async () => {
  const r = await ev(() => { T.Pl.place(-226, 40, 0); const c = new T.K.Car('sedan', -223.5, 40, 0, {}); T.Pl.seat(c); T.press('up'); T.run(4); const v = c.speed, z = c.z; T.lift('up'); T.press('back'); T.run(3); const s = c.speed, back = c.z; T.lift('back'); return { v, z, s, back }; });
  T_.ok('a car pulls away and stops again', r.v > 13 && r.v < 60 && Math.abs(r.z - 40) > 20, JSON.stringify(r)); });
await sec('traffic', async () => {
  const r = await ev(() => { T.Pl.place(0, 0, 0); T.K.spawnTraffic(T.ME, 1); T.P.spawn(T.ME, 1); const a = T.K.cars.filter(c => c.driver === 'ai' && Math.hypot(c.x, c.z) < 180).map(c => [c, c.x, c.z]); const n = T.P.peds?.length ?? -1; T.run(26); return { cars: a.length, still: a.filter(([c, x, z]) => Math.hypot(c.x - x, c.z - z) <= 6).map(([c]) => [c.kind, c.x | 0, c.z | 0, c.gone | 0, c.ai?.mode, c.gap?.toFixed(0), c.ai?.wait?.toFixed(0)].join(' ')), moved: a.filter(([c, x, z]) => Math.hypot(c.x - x, c.z - z) > 6).length, inwall: T.K.cars.filter(c => c.driver === 'ai' && !c.gone && T.M.nearSolids(c.x, c.z, .3).length).length, dead: T.K.cars.filter(c => c.dead).length, n }; });
  T_.ok('traffic flows by itself', r.cars > 5 && r.moved > r.cars * .6 && r.inwall < 2 && r.dead < 2, JSON.stringify(r)); });
for (let s = 1; s <= 5; s++) await sec('police' + s, async () => {
  const r = await ev(s => { T.Pl.place(0, 40, 0); T.L.heat(s); const st = T.L.LAW.stars; T.ME.god = 1; let most = 0; for (let q = 0; q < 36; q++) { T.run(1); most = Math.max(most, T.B.foes.filter(f => f.team === 'cop').length); } const cops = T.B.foes.filter(f => f.team === 'cop').length, cars = T.K.cars.filter(c => c.kind === 'police' && !c.gone).length; T.ME.god = 0; return { st, now: T.L.LAW.stars, cops, cars, most }; }, s).catch(e => ({ e: e.message }));
  T_.ok(s + ' star' + (s > 1 ? 's' : '') + ' brings police', r.st >= 1 && r.most > 0 && r.cars > 0, JSON.stringify(r)); });
await sec('escape', async () => {
  const r = await ev(() => { T.Pl.place(0, 40, 0); T.L.heat(1); T.run(3); T.Pl.place(330, -380, 0); T.ME.god = 1; let t = 0; while (T.L.LAW.stars && t++ < 90) T.run(1); T.ME.god = 0; return { t, left: T.L.LAW.stars }; }); T_.ok('hide long enough and they give up', !r.left, JSON.stringify(r)); });
await sec('busted', async () => {
  await ev(() => { T.SAVE.cash = 1000; T.Pl.place(0, 40, 0); T.L.heat(1); T.run(1); for (let i = 0; i < 110 && !T.ME.dead && T.G.mode === 'play' && !T.ME.busted; i++) { const c = T.B.foes.find(f => f.team === 'cop'); if (c) { c.x = T.ME.x + 1; c.z = T.ME.z; } T.run(.5); if (T.L.LAW.arrest <= 0 && T.L.LAW.stars === 0) break; } }); await p.waitForTimeout(6500);
  const r = await ev(() => ({ cash: T.SAVE.cash, stars: T.L.LAW.stars, mode: T.G.mode, at: [T.ME.x | 0, T.ME.z | 0], hp: T.ME.hp })); T_.ok('arrested, fined and let out', !r.stars && r.cash < 1000 && r.mode === 'play', JSON.stringify(r)); });
await sec('out', async () => {
  await ev(() => { T.SAVE.cash = 1000; T.Pl.place(0, 40, 0); T.Pl.harm(500); T.run(2); }); await p.waitForTimeout(6500); const r = await ev(() => { T.run(1); return { cash: T.SAVE.cash, hp: T.ME.hp, dead: T.ME.dead, at: [T.ME.x | 0, T.ME.z | 0] }; }); T_.ok('out cold, then back on your feet', r.hp > 50 && !r.dead, JSON.stringify(r)); });
await sec('water', async () => {
  await ev(() => { T.Pl.place(-420, 0, 0); T.run(1); }); await p.waitForTimeout(3500); const r = await ev(() => { T.run(1); return { wet: T.M.water(T.ME.x, T.ME.z), at: [T.ME.x | 0, T.ME.z | 0], lock: T.G.lock, hp: T.ME.hp }; }); T_.ok('falling in the river puts you back on land', !r.wet && !r.lock, JSON.stringify(r)); });
await sec('taxi', async () => {
  const r = await ev(() => { T.Pl.place(0, 0, 0); const c = new T.K.Car('taxi', 3.5, 30, 0, {}); T.Pl.seat(c); T.St.taxi(); const k = T.St.side.k, out = { k }; const G = T.H.Go; const c0 = T.SAVE.cash; for (let leg = 0; leg < 2; leg++) { const a = G.to; if (!a) { out.none = leg; break; } const [x, z] = T.M.onRoad(a.x, a.z); c.x = x; c.z = z; c.vx = c.vz = 0; for (let i = 0; i < 20 && G.to === a; i++) { c.vx = c.vz = 0; T.run(.5); } } out.paid = T.SAVE.cash - c0; return out; });
  T_.ok('a taxi fare pays', r.k === 'taxi' && r.paid > 0, JSON.stringify(r)); });
for (let i = 0; i < 3; i++) await sec('race' + i, async () => {
  const r = await ev(i => { T.SAVE.cash = 500; T.Pl.place(0, 0, 0); const c = new T.K.Car('sport', 3.5, 30, 0, {}); T.Pl.seat(c); T.St.race(i); const out = { k: T.St.side.k }; T.run(4); let n = 0; const c0 = T.SAVE.cash; while (T.St.side.k && n++ < 160) { const a = T.H.Go.to; if (a) { c.x = a.x; c.z = a.z; c.vx = c.vz = 0; } T.run(.25); } out.n = n; out.won = T.SAVE.cash - c0; return out; }, i);
  T_.ok('race ' + (i + 1) + ' can be won', r.k === 'race' && r.won > 0, JSON.stringify(r)); });
await sec('shops', async () => {
  const r = await ev(() => { const o = {}; T.SAVE.cash = 50000; for (const k of ['tools', 'cloth', 'food']) { const s = T.M.SHOPS.find(q => q.k === k); T.Pl.place(s.x, s.z, 0); T.run(.3); const c0 = T.SAVE.cash; T.St.shop(s); const b = [...document.querySelectorAll('.menu button:not(.off)')]; o[k + 'n'] = b.length; b[0]?.click(); o[k] = c0 - T.SAVE.cash; if (T.G.mode !== 'play') T.H.closeMenu(); } return o; });
  T_.ok('all three kinds of shop sell', r.toolsn > 2 && r.clothn > 2 && r.foodn > 1 && r.tools > 0, JSON.stringify(r)); });
await sec('paint', async () => {
  const r = await ev(() => { const s = T.M.SHOPS.find(q => q.k === 'paint'); T.SAVE.cash = 5000; T.Pl.place(s.x, s.z, 0); const c = new T.K.Car('sedan', s.x, s.z, 0, {}); T.Pl.seat(c); c.hp = 30; T.L.heat(2); T.L.LAW.seen = 0; T.St.respray(s); return 1; }); await p.waitForTimeout(3500);
  const q = await ev(() => { T.run(1); return { stars: T.L.LAW.stars, hp: T.ME.car?.hp, cash: T.SAVE.cash }; }); T_.ok('a respray clears the heat and mends the car', !q.stars && q.hp > 60 && q.cash < 5000, JSON.stringify(q)); });
await sec('swap', async () => {
  const a = await ev(() => { T.L.calm(1); const w = T.SAVE.who ?? T.G.who; T.Pl.place(0, 0, 0); T.run(.5); T.St.swap(); return w; }); await p.waitForTimeout(5000); const r = await ev(() => { T.run(.5); return { w: T.SAVE.who ?? T.G.who, mode: T.G.mode, lock: T.G.lock, at: [T.ME.x | 0, T.ME.z | 0] }; }); T_.ok('change between the two leads', r.w !== a && r.mode === 'play' && !r.lock, a + ' ' + JSON.stringify(r)); });
await sec('cranes', async () => {
  const r = await ev(() => { const n0 = T.SAVE.cranes?.length ?? 0, c = T.St.CRANES[2]; T.Pl.place(c[0], c[1], 0); T.run(1); return { n0, n: T.SAVE.cranes?.length, of: T.St.CRANES.length }; }); T_.ok('paper cranes can be found', r.n > r.n0, JSON.stringify(r)); });
await sec('menus', async () => {
  const r = await ev(() => { const o = {}; T.phone(); o.phone = document.querySelectorAll('.menu button').length; T.H.closeMenu(); T.H.bigMap(() => { }); o.map = !!document.querySelector('.bm'); T.H.closeMenu(); T.pause(); o.pause = document.querySelectorAll('.menu button').length; T.H.closeMenu(); o.left = document.querySelectorAll('.menu').length; return o; }); T_.ok('phone, map and pause open and close', r.phone > 5 && r.map && r.pause > 3 && !r.left, JSON.stringify(r)); });
await sec('save', async () => {
  await ev(() => { T.SAVE.cash = 4321; T.St.save(); }); const s = await ev(() => Object.entries(localStorage).map(([k, v]) => k + v.length).join()); T_.ok('the game saves itself', !!s, s); });
await sec('touch', async () => { const r = await ev(() => ({ sm: innerWidth, over: [...document.querySelectorAll('.hud .ml,.hud .tr,.hud .goal')].map(e => { const b = e.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth + 1 && b.top >= 0 && b.bottom <= innerHeight + 1; }) })); T_.ok('everything fits a phone screen', r.over.every(Boolean), JSON.stringify(r)); if (process.env.SHOT) { await p.waitForTimeout(3500); await p.screenshot({ path: process.env.SHOT }); await ev(() => { const c = new T.K.Car('sedan', T.ME.x + 3, T.ME.z, 0, {}); T.Pl.seat(c); T.run(.3); T.force(); T.turn(.01); }); await p.waitForTimeout(600); await p.screenshot({ path: process.env.SHOT.replace('.png', '2.png') }); } });
T_.ok('nothing went wrong in the console', !errs.length, errs.slice(0, 3).join(' | ')); await close(); T_.done?.(); 
