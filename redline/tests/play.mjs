// Does it boot, drive, race and stay quiet in the console? The clock here is the game's own, because
// software rendering runs slower than real time.
import { open, tally } from './lib.mjs';
const t = tally();
const o = await open('q=high&fix', [800, 450]);
await o.ready();
const T = async (fn, arg) => o.p.evaluate(fn, arg);
const until = (expr, ms = 60000) => o.p.waitForFunction(expr, null, { timeout: ms });

const world = await T(() => window.T.world);
t.ok('the city is built from one number', world.roads > 20 && world.blocks > 100 && world.lamps > 1000, JSON.stringify(world));
t.ok('the roads and buildings are batched into patches', world.roadPatches > 4 && world.blockPatches > 4 && world.roadPatches < world.roads,
  world.roadPatches + ' road patches, ' + world.blockPatches + ' block patches');

// stand on it and see the car go
await T(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })));
await until('window.T.car().v > 8 || window.T.G.t > 25');
const st = await T(() => { const c = window.T.car(); return { v: c.v, rpm: c.rpm, gear: c.gear, hp: c.last && c.last.hp, boost: c.last && c.last.boost, ve: c.last && c.last.ve }; });
t.ok('the car pulls away', st.v > 8, 'v=' + st.v.toFixed(1) + ' m/s in gear ' + (st.gear + 1) + ' at ' + st.rpm.toFixed(0) + ' rpm');
t.ok('the engine model is driving it', st.hp > 40 && st.ve > .4, st.hp.toFixed(0) + ' hp, VE ' + (st.ve * 100).toFixed(0) + '%');
await T(() => dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })));

// a race: lights, then rivals that actually drive
await T(() => window.T.startRace(window.T.EVENTS.find(e => e.id === 'mile')));
const r0 = await T(() => ({ state: window.T.race.state, rivals: window.T.race.rivals.length }));
t.ok('a race lines up with rivals on the grid', r0.state === 'grid' && r0.rivals >= 1, JSON.stringify(r0));
await until('window.T.race.state === "run"');
await until('window.T.race.rivals[0].car.v > 6 || window.T.race.state === "done"');
const r1 = await T(() => ({ state: window.T.race.state, v: window.T.race.rivals[0].car.v, i: window.T.race.rivals[0].i }));
t.ok('the rivals race on the same simulation you do', r1.v > 6 || r1.state === 'done', 'rival at ' + r1.v.toFixed(1) + ' m/s, point ' + r1.i);

// the garage: parts, a spec sheet and a dyno graph
await T(() => { window.T.race.gone(); window.T.race = null; window.T.pit(); });
await o.p.waitForTimeout(500);
const g = await T(() => ({
  open: document.querySelector('.garage').style.display !== 'none',
  cats: document.querySelectorAll('.g-cats button').length,
  parts: document.querySelectorAll('.g-part').length,
  rows: document.querySelectorAll('.n-row').length,
  graph: document.querySelector('.g-graph').toDataURL().length,
}));
t.ok('the garage has every category', g.cats >= 30, g.cats + ' categories');
t.ok('it shows parts, a spec sheet and a dyno graph', g.open && g.parts >= 4 && g.rows >= 10 && g.graph > 4000, JSON.stringify({ ...g, graph: undefined }));

// fitting a turbo really does change the numbers
const before = await T(() => document.querySelector('.n-row b').textContent);
await T(() => {
  const cats = [...document.querySelectorAll('.g-cats button')];
  cats.find(b => b.dataset.c === 'induct').click();
  const parts = [...document.querySelectorAll('.g-part')];
  parts[1].click();   // the cheapest turbo, so the money is not the thing being tested
});
await o.p.waitForTimeout(400);
const after = await T(() => document.querySelector('.n-row b').textContent);
t.ok('fitting a turbo changes the power', parseFloat(after) > parseFloat(before), before + ' -> ' + after);

const q = await T(() => window.T.quality());
t.ok('it is drawing frames', q.ema > 0 && q.ema < 400, 'frame ' + q.ema.toFixed(1) + ' ms');
t.ok('no console errors', o.errs.length === 0, o.errs.slice(0, 2).join(' | '));
await o.close();
t.end();
