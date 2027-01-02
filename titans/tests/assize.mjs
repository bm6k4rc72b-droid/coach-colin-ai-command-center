// Plays Last Assize: Mortal Kombat vs Dragon Ball. node tests/assize.mjs [moves|match|screens|specials|motion]
import { open, tally } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const T = tally(), want = process.argv[2];
const ART = '/opt/cursor/artifacts';
try { mkdirSync(ART, { recursive: true }); } catch { }
const boot = async p => { await p.evaluate(HELP); await p.evaluate(() => LA.preload('scorpion', 'subzero', 'goku', 'liukang', 'vegeta', 'frieza', 'piccolo')); };
var HELP = () => { window.go = (a, b, gap = 1.4, m = 'versus') => { LA.begin(m, a, b); LA.R.st = 'fight'; const [p, q] = LA.P(); p.a.act = q.a.act = null; p.x = -gap / 2; q.x = gap / 2; p.meter = q.meter = 0; run(4); }; window.run = n => { for (let i = 0; i < n; i++) LA.step(1 / 60); }; window.tap = (...k) => { for (const c of k) { LA.key[c] = 1; LA.hit[c] = 1; } run(3); for (const c of k) LA.key[c] = 0; }; };
const shot = async (p, name) => { const buf = await p.screenshot({ type: 'png' }); writeFileSync(ART + '/' + name, buf); };

if (!want || want === 'moves') {
  const { b, p, errs } = await open('assize/last-assize.html'); await boot(p);
  for (const f of ['scorpion', 'subzero', 'liukang', 'goku']) {
    const r = await p.evaluate(f => { const o = {}, foe = f === 'goku' ? 'liukang' : 'goku'; const M = { jab: [['KeyJ'], 1.0], heavy: [['KeyK'], 1.2], kick: [['KeyL'], 1.2], launch: [['KeyS', 'KeyK'], 1.0] }; for (const k in M) { go(f, foe, M[k][1]); tap(...M[k][0]); run(110); o[k] = +(100 - LA.P()[1].hp).toFixed(1); } return o; }, f);
    for (const k in r) T.ok(f + ' ' + k, r[k] > 0, r[k]);
  }
  T.ok('string of three', await p.evaluate(() => { go('scorpion', 'goku', 1); let c = 0; for (let i = 0; i < 9; i++) { tap('KeyJ'); run(5); c = Math.max(c, LA.P()[0].combo); } return c; }) >= 3);
  T.ok('block stops most damage', await p.evaluate(() => { go('scorpion', 'goku', 1.2); LA.key.Numpad0 = 1; run(20); tap('KeyK'); run(50); LA.key.Numpad0 = 0; return 100 - LA.P()[1].hp; }) < 2);
  T.ok('no errors', !errs.length, errs.slice(0, 3).join('\n')); await b.close();
}

if (!want || want === 'specials') {
  const { b, p, errs } = await open('assize/last-assize.html', '', [960, 540]); await boot(p);
  const roster = await p.evaluate(() => [...LA.IRON, ...LA.SKY]);
  for (const f of roster) {
    const r = await p.evaluate(async f => {
      await LA.preload(f, 'goku');
      const foe = f === 'goku' ? 'liukang' : 'goku';
      const o = {};
      for (const [k, keys, gap] of [['s0', ['KeyI'], 2.2], ['s1', ['KeyD', 'KeyI'], 1.8], ['s2', ['KeyS', 'KeyI'], 1.8]]) {
        go(f, foe, gap); tap(...keys); run(150); o[k] = +(100 - LA.P()[1].hp).toFixed(1);
        o[k + 'fired'] = LA.P()[0].mk || LA.shots.length || o[k] > 0 ? 1 : 0;
      }
      go(f, foe, 1.8); LA.P()[0].meter = 100; tap('KeyO'); run(240); o.sup = LA.cine ? 0 : +(100 - LA.P()[1].hp).toFixed(1);
      return o;
    }, f);
    for (const k of ['s0', 's1', 's2']) T.ok(f + ' ' + k, r[k] > 0 || r[k + 'fired'], JSON.stringify(r));
    T.ok(f + ' super', r.sup > 8, r.sup);
  }
  T.ok('beam clash starts', await p.evaluate(() => { go('goku', 'vegeta', 4.2); LA.P()[0].meter = LA.P()[1].meter = 0; tap('KeyI'); run(8); LA.key.Numpad4 = LA.hit.Numpad4 = 1; run(3); LA.key.Numpad4 = 0; run(40); return !!(LA.R.clash || LA.shots.some(s => s.beam) || 100 - LA.P()[1].hp > 0); }));
  T.ok('gold form', await p.evaluate(() => { go('goku', 'frieza', 2); LA.P()[0].meter = 200; LA.key.KeyS = 1; tap('KeyO'); LA.key.KeyS = 0; run(20); return LA.P()[0].form > 0; }));
  T.ok('no errors', !errs.length, errs.slice(0, 3).join('\n')); await b.close();
}

if (!want || want === 'match') {
  const { b, p, errs } = await open('assize/last-assize.html'); await boot(p);
  const r = await p.evaluate(() => { LA.begin('versus', 'scorpion', 'goku'); LA.R.auto = .7; let t = 0, bad = ''; while (LA.R && LA.R.mode !== 'over' && t < 60 * 240) { run(1); t++; for (const f of LA.P()) if (!isFinite(f.x + f.y + f.hp) || Math.abs(f.x) > 8.2) bad = f.id + f.x; } return { over: LA.R && LA.R.mode === 'over', secs: Math.round(t / 60), wins: LA.P().map(f => f.wins), bad }; });
  T.ok('a full match finishes', r.over && !r.bad, JSON.stringify(r));
  T.ok('no errors', !errs.length, errs.slice(0, 3).join('\n')); await b.close();
}

if (!want || want === 'screens') {
  const { b, p, errs } = await open('assize/last-assize.html', '', [1280, 720]); await boot(p);
  await p.evaluate(() => { LA.select('versus'); });
  await p.waitForFunction(() => LA.show && LA.show.id, null, { timeout: 20000 });
  await p.evaluate(() => { run(8); LA.reflect(); LA.renderAll(); });
  await shot(p, 'select.png');
  T.ok('select screen', await p.evaluate(() => document.querySelector('#select').classList.contains('on') && document.querySelectorAll('#cards button').length >= 6));
  await p.evaluate(() => { LA.take('scorpion'); LA.take('goku'); });
  await p.waitForTimeout(200);
  await shot(p, 'vs.png');
  T.ok('vs screen', await p.evaluate(() => document.querySelector('#vs') && document.querySelector('#vs').classList.contains('on')));
  await p.evaluate(() => { const g = document.querySelector('#vsgo'); if (g) g.click(); run(8); });
  for (const ar of ['pit', 'throne', 'reach', 'ring']) {
    await p.evaluate(async ar => { const a = ar === 'pit' ? 'scorpion' : 'goku', b = ar === 'reach' ? 'piccolo' : 'liukang'; await LA.preload(a, b); LA.store.arena = ar; go(a, b, 2.2); run(16); const c = document.querySelector('#cry'); if (c) c.classList.remove('on'); LA.reflect(); LA.renderAll(); }, ar);
    await shot(p, 'arena-' + ar + '.png');
  }
  await p.evaluate(() => { LA.store.arena = 'pit'; go('goku', 'vegeta', 5.2); LA.key.KeyI = LA.hit.KeyI = 1; LA.key.Numpad4 = LA.hit.Numpad4 = 1; run(3); LA.key.KeyI = LA.key.Numpad4 = 0; for (let i = 0; i < 70 && !LA.R.clash; i++) run(1); run(6); LA.reflect(); LA.renderAll(); });
  T.ok('beam clash locked', await p.evaluate(() => !!(LA.R && LA.R.clash)));
  await shot(p, 'beam-clash.png');
  await p.evaluate(() => { LA.store.arena = 'reach'; go('goku', 'frieza', 2); LA.P()[0].meter = 200; LA.key.KeyS = 1; tap('KeyO'); LA.key.KeyS = 0; run(24); LA.reflect(); LA.renderAll(); });
  await shot(p, 'gold-form.png');
  await p.evaluate(() => { LA.store.arena = 'pit'; go('scorpion', 'goku', 1.4); LA.P()[0].wins = 1; LA.P()[1].hp = 1; tap('KeyK'); for (let i = 0; i < 90 && LA.R.st !== 'verdict'; i++) run(1); run(8); LA.reflect(); LA.renderAll(); });
  await shot(p, 'finish.png');
  const fps = await p.evaluate(async () => { go('scorpion', 'goku'); let n = 0; const t0 = performance.now(); while (performance.now() - t0 < 1000) { LA.step(1 / 60); LA.renderAll(); n++; } return n; });
  console.log('fps-sample', fps);
  T.ok('fps sample ran', fps > 10, fps);
  T.ok('no errors', !errs.length, errs.slice(0, 3).join('\n')); await b.close();
}

if (!want || want === 'motion') {
  const { b, p, errs } = await open('assize/last-assize.html', '', [960, 540]); await boot(p);
  await p.evaluate(() => { go('liukang', 'goku', 1.1); tap('KeyK'); run(16); LA.R.st = 'fight'; LA.reflect(); LA.renderAll(); });
  await shot(p, 'heavy-hit.png');
  await p.evaluate(() => { go('goku', 'frieza', 1.8); LA.P()[0].meter = 100; tap('KeyO'); for (let i = 0; i < 140; i++) { run(1); const e = LA.P()[1]; if (e.rag || e.st === 'down' || e.st === 'air') { run(8); break; } } LA.reflect(); LA.renderAll(); });
  await shot(p, 'super-ragdoll.png');
  const r = await p.evaluate(() => { go('liukang', 'goku', 1.1); tap('KeyK'); let stop = 0, rag = 0; for (let i = 0; i < 40; i++) { run(1); if (LA.G.stop > 0) stop++; const e = LA.P()[1]; if (e.rag || e.phys || e.st === 'hit' || e.st === 'air') rag = 1; } return { stop, rag }; });
  T.ok('heavy hit freezes', r.stop >= 4, r.stop);
  T.ok('hit reaction starts', r.rag, JSON.stringify(r));
  T.ok('no errors', !errs.length, errs.slice(0, 3).join('\n')); await b.close();
}

if (!want || want === 'low') {
  const { b, p, errs } = await open('assize/last-assize.html', '&low', [800, 450]); await boot(p);
  T.ok('low mode boots', await p.evaluate(() => !!window.LA && typeof LA.P === 'function'));
  await p.evaluate(() => go('scorpion', 'subzero'));
  T.ok('low match starts', await p.evaluate(() => LA.R && LA.R.st === 'fight'));
  T.ok('no errors', !errs.length, errs.slice(0, 3).join('\n')); await b.close();
}

T.end();
