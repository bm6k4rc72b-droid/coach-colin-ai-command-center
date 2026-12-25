#!/usr/bin/env node
// The playable route: a game made as one browser page, every promise in its brief checked by pressing keys in a headless
// browser, and real play recorded so the trailer is cut from the game itself, not from mock-ups.
//   node scripts/play.mjs brief <project> --title "..." --genre "..." --goal "..." --controls "..." --lose "..."
//        writes game/brief.md: one line per promise, each to get its check:  - [ ] what | keys: ArrowRight x20, Space | expect: s.x > s0.x
//   node scripts/play.mjs test <project>      opens game/index.html fresh for each line, presses its keys, compares the state
//        before (s0) and after (s), saves a screenshot, marks the line BUILT, BROKEN or MISSING (no check yet), ticks the brief
//        and writes game/playtest.md; exit 2 while any line is not built. A page error is never BUILT. Then the page once more at phone size
//        (390x844): nothing off the side, buttons 48 px or more, nothing loaded from outside. Frame speed here says nothing about a phone's
//   node scripts/play.mjs record <project> --keys "ArrowRight x60, Space, ArrowRight x30" [--out game/play.mp4] [--size 1280x720]
//   node scripts/play.mjs level <project | level.json> [--json]     rule-checks a level's grey box on its numbers, before anything is
//        modelled: a piece that floats (touches nothing that reaches the ground), a door or stair too narrow or low for the player,
//        a door filled by a wall box or with nothing under its sill, stair risers too tall or goings too short, a stair that ends
//        in the air. "ok: ..." (exit 0) or one line per fault (exit 2). play.mjs test runs it by itself when game/level.json exists
//   node scripts/play.mjs level example > game/level.json           a small level that passes, to edit
// The game's contract (guides/game.md, "Make the game"): it sets window.play = { state() { return {...} } } with the numbers the
// checks read, and window.film = { ready: Promise.resolve() } so Odysseus's browser knows it has loaded. Keys: "Name xN" holds
// the key for N frames; a bare name taps it. Space, Enter, Escape, ArrowLeft..., or a letter.
// Built from: Donchitos/Claude-Code-Game-Studios (MIT): a game brief whose lines are checked off by playing the build.
//   BlockoutBench (non-commercial: the idea only, no code or data): a level blockout is checked by rule before it is built.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { open } from './browser.mjs';

const KEY = { Space: [' ', 'Space'], Enter: ['Enter', 'Enter'], Escape: ['Escape', 'Escape'], Shift: ['Shift', 'ShiftLeft'] };
const keyOf = n => KEY[n] || (/^[a-z]$/i.test(n) ? [n.toLowerCase(), 'Key' + n.toUpperCase()] : [n, n]);
const seq = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean).map(x => { const m = /^(\S+)(?:\s*x\s*(\d+))?$/i.exec(x); if (!m) throw Error(`cannot read the keys "${x}": write Name or Name xN`); return { name: m[1], frames: m[2] ? +m[2] : 2 } });
const ev = (type, name) => { const [key, code] = keyOf(name); return `(()=>{const e=new KeyboardEvent(${JSON.stringify(type)},{key:${JSON.stringify(key)},code:${JSON.stringify(code)},bubbles:true});(document.activeElement||document.body).dispatchEvent(e);return 1})()` };
async function press(b, steps, each) { for (const k of steps) { await b.run(ev('keydown', k.name)); for (let i = 0; i < k.frames; i++) { await b.run('paint()'); if (each) await each() } await b.run(ev('keyup', k.name)); await b.run('paint()') } }
const state = b => b.run('JSON.stringify(window.play&&typeof window.play.state==="function"?window.play.state():null)').then(JSON.parse);
const lines = t => t.split('\n').map((l, i) => { const m = /^- \[[ x!]\]\s+(.*)$/.exec(l), was = /^- \[x\]/.test(l); if (!m) return null; const [what, ...parts] = m[1].split(' | '), f = Object.fromEntries(parts.map(p => { const i = p.indexOf(':'); return [p.slice(0, i).trim(), p.slice(i + 1).trim()] })); return { i, was, what: what.trim(), keys: f.keys || '', expect: f.expect || '' } }).filter(Boolean);
// what the last playtest had built and this one has not: the game got worse there between two versions
// (reportBefore: the last game/playtest.md, for the lines the playtest adds by itself, which the brief does not hold)
export function worse(briefBefore, out, reportBefore) { const was = new Set([...lines(String(briefBefore || '')).filter(l => l.was).map(l => l.what), ...String(reportBefore || '').split('\n').map(l => /^BUILT\s+(.+)$/.exec(l)).filter(Boolean).map(m => m[1].trim())]); return out.filter(r => was.has(r.what) && r.mark !== 'BUILT').map(r => r.what) }
// a game with a branching story (game/story.md, scripts/branch.mjs): its map is checked by itself at every playtest
export async function storyLine(G) {
  const f = path.join(G, 'story.md'); if (!fs.existsSync(f)) return null;
  const { parse, check } = await import('./branch.mjs'), bad = check(parse(fs.readFileSync(f, 'utf8')));
  return { what: 'The story map has no fault (branch.mjs check on game/story.md)', mark: bad.length ? 'BROKEN' : 'BUILT', why: bad.slice(0, 4).join('; ') + (bad.length > 4 ? '; and ' + (bad.length - 4) + ' more' : '') };
}
// A level's grey box. Metres, z up, the ground at z = 0; a box's "at" is its centre. player: what must fit (step = the tallest
// step the game's character climbs: set it to the engine's own number). A door's "at" is the middle of its sill, "along" the axis
// its wall runs along (x or y). A stair runs from its foot to its head in "steps" equal steps. "hangs": "why" excuses a piece.
export const LEVEL_EXAMPLE = {
  about: 'One room, a door in the north wall, and a stair up to a landing. Edit, then: node scripts/play.mjs level <project>',
  player: { radius: 0.3, height: 1.8, step: 0.3 },
  boxes: [
    { name: 'floor', at: [0, 0, -0.1], size: [12, 10, 0.2] },
    { name: 'north wall left', at: [-3.225, 4, 1.5], size: [5.55, 0.2, 3] },
    { name: 'north wall right', at: [3.225, 4, 1.5], size: [5.55, 0.2, 3] },
    { name: 'lintel', at: [0, 4, 2.55], size: [0.9, 0.2, 0.9] },
    { name: 'landing', at: [4, 2, 2.9], size: [4, 4, 0.2] }
  ],
  doors: [{ name: 'hall door', at: [0, 4, 0], w: 0.9, h: 2.1, along: 'x' }],
  stairs: [{ name: 'upper stair', from: [4, -4.5, 0], to: [4, 0, 3], steps: 15, w: 1.2 }]
};
export function levelCheck(spec) {
  const T = 0.02, bad = [], v3 = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), n = x => String(+(+x).toFixed(2));
  const P = { radius: 0.3, height: 1.8, step: 0.3, ...((spec && spec.player) || {}) }, boxes = (spec && spec.boxes) || [], doors = (spec && spec.doors) || [], stairs = (spec && spec.stairs) || [];
  if (!boxes.length) return ['the level has no boxes: a grey box is plain boxes at true size, each with a name, at (its centre) and size'];
  const nm = (b, i, k) => b.name || k + ' ' + (i + 1);
  boxes.forEach((b, i) => { if (!v3(b.at) || !v3(b.size) || b.size.some(x => x <= 0)) bad.push(`${nm(b, i, 'box')}: at and size are three numbers each (metres, size above 0)`) });
  doors.forEach((d, i) => { if (!v3(d.at) || !(d.w > 0) || !(d.h > 0) || !['x', 'y', undefined].includes(d.along)) bad.push(`${nm(d, i, 'door')}: a door needs at (three numbers, the middle of its sill), w, h and along (x or y)`) });
  stairs.forEach((t, i) => { if (!v3(t.from) || !v3(t.to) || !(Number.isInteger(t.steps) && t.steps > 0) || !(t.w > 0)) bad.push(`${nm(t, i, 'stair')}: a stair needs from and to (three numbers each), steps (a whole number) and w`) });
  if (![P.radius, P.height, P.step].every(x => Number.isFinite(x) && x > 0)) bad.push('player: radius, height and step are numbers above 0');
  if (bad.length) return bad;
  const need = 2 * P.radius + 0.2, gaps = (a, b) => [0, 1, 2].map(i => Math.abs(a.at[i] - b.at[i]) - (a.size[i] + b.size[i]) / 2);
  // two pieces hold each other when they overlap or share part of a face; meeting along an edge or at a corner holds nothing
  const touch = (a, b) => { const g = gaps(a, b).sort((x, y) => y - x); return g[0] <= T && g[1] < -0.001 };
  const held = boxes.map(b => b.at[2] - b.size[2] / 2 <= T || !!b.hangs);
  for (let moved = true; moved;) { moved = false; boxes.forEach((b, i) => { if (!held[i] && boxes.some((c, j) => held[j] && touch(b, c))) held[i] = moved = true }) }
  boxes.forEach((b, i) => { if (!held[i]) bad.push(`${nm(b, i, 'box')} floats: its underside is ${n(b.at[2] - b.size[2] / 2)} m up and it touches nothing that reaches the ground. Rest it on a piece, or give it "hangs" with the reason`) });
  // the nearest thing to stand on at a point: the ground, or the top of a box under (or within 0.3 m of) it
  const floorAt = p => [0, ...boxes.filter(b => Math.abs(p[0] - b.at[0]) <= b.size[0] / 2 + 0.3 && Math.abs(p[1] - b.at[1]) <= b.size[1] / 2 + 0.3).map(b => b.at[2] + b.size[2] / 2)].sort((x, y) => Math.abs(x - p[2]) - Math.abs(y - p[2]))[0];
  doors.forEach((d, i) => {
    const name = nm(d, i, 'door'), hole = { at: [d.at[0], d.at[1], d.at[2] + d.h / 2], size: d.along === 'y' ? [0.1, d.w, d.h] : [d.w, 0.1, d.h] };
    if (d.w < need - 1e-9) bad.push(`${name} is ${n(d.w)} m wide: the player is ${n(2 * P.radius)} m across and needs ${n(need)} m`);
    if (d.h < P.height + 0.1 - 1e-9) bad.push(`${name} is ${n(d.h)} m high: the player is ${n(P.height)} m tall and needs ${n(P.height + 0.1)} m`);
    const plug = boxes.map((b, j) => [b, j]).filter(([b]) => gaps(hole, b).every(g => g < -T)).map(([b, j]) => nm(b, j, 'box'));
    if (plug.length) bad.push(`${name} is filled by ${plug.join(', ')}: a wall with an opening is several boxes round it (guides/3d-recipes.md, 12)`);
    const fl = floorAt(d.at); if (Math.abs(fl - d.at[2]) > P.step + 1e-9) bad.push(`${name}: its sill is ${n(Math.abs(d.at[2] - fl))} m ${d.at[2] > fl ? 'above' : 'below'} the nearest thing to stand on (${n(fl)} m): over the player's ${n(P.step)} m step`);
  });
  stairs.forEach((t, i) => {
    const name = nm(t, i, 'stair'), rise = Math.abs(t.to[2] - t.from[2]), run = Math.hypot(t.to[0] - t.from[0], t.to[1] - t.from[1]), riser = rise / t.steps, going = run / t.steps;
    if (riser > P.step + 1e-9) bad.push(`${name} has risers of ${n(riser)} m, over the player's ${n(P.step)} m step: ${n(rise)} m needs at least ${Math.ceil(rise / P.step - 1e-9)} steps`);
    if (going < 0.22) bad.push(`${name} has goings of ${n(going)} m: too steep to walk (0.25 to 0.30 m, guides/3d-recipes.md, 13): ${t.steps} steps need ${n(t.steps * 0.25)} m of run`);
    if (t.w < need - 1e-9) bad.push(`${name} is ${n(t.w)} m wide: the player is ${n(2 * P.radius)} m across and needs ${n(need)} m`);
    for (const [end, p] of [['foot', t.from], ['top', t.to]]) { const fl = floorAt(p); if (Math.abs(fl - p[2]) > P.step + 1e-9) bad.push(`${name} ends in the air: its ${end} is at ${n(p[2])} m and the nearest thing to stand on there is at ${n(fl)} m`) }
  });
  return bad;
}
// a game with a level file (game/level.json) has its grey box checked by itself at every playtest
export async function levelLine(G) {
  const f = path.join(G, 'level.json'); if (!fs.existsSync(f)) return null;
  let bad; try { bad = levelCheck(JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''))) } catch (e) { bad = ['game/level.json cannot be read as JSON: ' + String(e.message).split('\n')[0]] }
  return { what: 'The level grey box has no fault (play.mjs level on game/level.json)', mark: bad.length ? 'BROKEN' : 'BUILT', why: bad.slice(0, 4).join('; ') + (bad.length > 4 ? '; and ' + (bad.length - 4) + ' more' : '') };
}
const size = o => String(o.size || '1280x720').split('x').map(Number);

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const a = process.argv.slice(2), o = {}, pos = [];
    for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else pos.push(a[i]);
    if (pos[0] === 'test' && !pos[1]) { // no project: the self-test of the parts that need no browser (node tools/ready.mjs --changed runs it)
      let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error('FAIL ' + m) } };
      ok(JSON.stringify(seq('ArrowRight x20, Space')) === '[{"name":"ArrowRight","frames":20},{"name":"Space","frames":2}]', 'keys are read: Name xN holds, a bare name taps');
      const L = lines('# b\n- [x] Right arrow moves | keys: ArrowRight x20 | expect: s.x > s0.x\n- [ ] Reaching the door wins\n');
      ok(L.length === 2 && L[0].keys === 'ArrowRight x20' && L[0].expect === 's.x > s0.x' && L[1].keys === '', 'brief lines are read with their keys and expect');
      const before = '- [x] Jump works | keys: Space | expect: s.y < s0.y\n- [ ] Door wins | keys: d | expect: s.won\n- [!] Shop opens\n';
      ok(JSON.stringify(worse(before, [{ what: 'Jump works', mark: 'BROKEN' }, { what: 'Door wins', mark: 'BROKEN' }, { what: 'Shop opens', mark: 'MISSING' }])) === '["Jump works"]', 'a line built at the last playtest and not now is named as worse; one that never worked is not');
      ok(worse(before, [{ what: 'Jump works', mark: 'BUILT' }, { what: 'Door wins', mark: 'BUILT' }]).length === 0, 'a playtest where nothing got worse names nothing');
      ok(JSON.stringify(worse(before, [{ what: 'Jump works', mark: 'MISSING' }])) === '["Jump works"]', 'a line built at the last playtest whose check is now gone (MISSING) is named as worse too');
      const lastRep = '# Playtest 2026-12-21 22:01\n\n7/8 built.\n\n```\nBUILT   Jump works\nBROKEN  It fits a phone (390x844), with buttons a thumb can hit\n          390 px\nBUILT   The level grey box has no fault (play.mjs level on game/level.json)\n```\n';
      ok(JSON.stringify(worse(before, [{ what: 'Jump works', mark: 'BUILT' }, { what: 'It fits a phone (390x844), with buttons a thumb can hit', mark: 'BROKEN' }, { what: 'The level grey box has no fault (play.mjs level on game/level.json)', mark: 'BROKEN' }], lastRep)) === '["The level grey box has no fault (play.mjs level on game/level.json)"]', 'a line the playtest adds by itself (the level, the story map, the phone) that the last report had BUILT and is not now is named as worse; one that was already broken is not: ' + JSON.stringify(worse(before, [{ what: 'The level grey box has no fault (play.mjs level on game/level.json)', mark: 'BROKEN' }], lastRep)));
      ok(worse(before, [{ what: 'The level grey box has no fault (play.mjs level on game/level.json)', mark: 'BUILT' }], lastRep).length === 0 && worse(before, [{ what: 'Jump works', mark: 'BROKEN' }], undefined).length === 1, 'with the last report: a line still built names nothing, and no report at all changes nothing');
      const d = fs.mkdtempSync(path.join(os.tmpdir(), 'play test ')), sound = '# T\n:: start\nRain.\n* In -> hall\n:: hall\nDry.\nEND: Home\n';
      ok(await storyLine(d) === null, 'a game with no story file gets no story line');
      fs.writeFileSync(path.join(d, 'story.md'), sound); let r = await storyLine(d);
      ok(r && r.mark === 'BUILT' && /branch\.mjs/.test(r.what), 'a sound story map is checked by itself and named: ' + JSON.stringify(r));
      fs.writeFileSync(path.join(d, 'story.md'), sound.replace('-> hall', '-> cellar')); r = await storyLine(d);
      ok(r && r.mark === 'BROKEN' && /cellar/.test(r.why), 'a story map with a fault is broken, with the fault: ' + JSON.stringify(r));
      { // the level grey box: one planted fault each, and the example that must pass untouched
        const LV = o => levelCheck({ ...JSON.parse(JSON.stringify(LEVEL_EXAMPLE)), ...o }), ex = JSON.parse(JSON.stringify(LEVEL_EXAMPLE)), one = (fl, re) => fl.length === 1 && re.test(fl[0]);
        ok(levelCheck(LEVEL_EXAMPLE).length === 0, 'level: the example level has no fault (got ' + levelCheck(LEVEL_EXAMPLE)[0] + ')');
        ok(one(LV({ boxes: [...ex.boxes, { name: 'crate', at: [-3, 0, 1.5], size: [1, 1, 1] }] }), /crate floats.*1 m up/), 'level: a crate 1 m up that touches nothing floats: ' + LV({ boxes: [...ex.boxes, { name: 'crate', at: [-3, 0, 1.5], size: [1, 1, 1] }] }));
        ok(LV({ boxes: [...ex.boxes, { name: 'lamp', at: [-3, 0, 2.5], size: [0.3, 0.3, 0.3], hangs: 'on a chain' }] }).length === 0, 'level: a piece that says why it hangs is not a fault');
        ok(LV({ boxes: [...ex.boxes, { name: 'crate', at: [-3, 0, 0.5], size: [1, 1, 1] }, { name: 'pot', at: [-3, 0, 1.2], size: [0.4, 0.4, 0.4] }] }).length === 0, 'level: a pot on a crate on the floor is held');
        ok(one(LV({ boxes: [...ex.boxes, { name: 'pot', at: [-3, 0, 1.25], size: [0.4, 0.4, 0.4] }, { name: 'lid', at: [-3, 0, 1.5], size: [0.4, 0.4, 0.1] }] }).filter(x => /lid/.test(x)), /lid floats/) && LV({ boxes: [...ex.boxes, { name: 'pot', at: [-3, 0, 1.25], size: [0.4, 0.4, 0.4] }, { name: 'lid', at: [-3, 0, 1.5], size: [0.4, 0.4, 0.1] }] }).length === 2, 'level: two pieces that only touch each other both float');
        ok(one(LV({ boxes: [...ex.boxes, { name: 'shelf', at: [3, 4.6, 3.1], size: [1, 1, 0.2] }] }), /shelf floats/), 'level: a piece that meets another only along an edge is not held');
        ok(one(LV({ doors: [{ ...ex.doors[0], w: 0.6 }] }), /hall door is 0\.6 m wide.*needs 0\.8 m/), 'level: a 0.6 m door is too narrow for a 0.6 m player: ' + LV({ doors: [{ ...ex.doors[0], w: 0.6 }] }));
        ok(one(LV({ doors: [{ ...ex.doors[0], h: 1.7 }] }), /hall door is 1\.7 m high/), 'level: a 1.7 m door is too low for a 1.8 m player');
        ok(one(LV({ boxes: [...ex.boxes, { name: 'plug', at: [0, 4, 1.5], size: [1, 0.2, 3] }] }), /hall door is filled by plug/), 'level: a wall box left across the opening fills the door: ' + LV({ boxes: [...ex.boxes, { name: 'plug', at: [0, 4, 1.5], size: [1, 0.2, 3] }] }));
        ok(one(LV({ doors: [{ ...ex.doors[0], at: [0, 4, 0.8] }] }).filter(x => /sill/.test(x)), /sill is 0\.8 m above/), 'level: a door whose sill is 0.8 m up with nothing under it cannot be walked through');
        ok(one(LV({ stairs: [{ ...ex.stairs[0], steps: 5 }] }).filter(x => /riser/.test(x)), /risers of 0\.6 m.*at least 10 steps/), 'level: 3 m in 5 steps is risers of 0.6 m: ' + LV({ stairs: [{ ...ex.stairs[0], steps: 5 }] }));
        ok(one(LV({ stairs: [{ ...ex.stairs[0], from: [4, -1.5, 0] }] }), /goings of 0\.1 m/), 'level: 15 steps in 1.5 m of run is too steep');
        ok(one(LV({ stairs: [{ ...ex.stairs[0], to: [4, 0, 4] }] }).filter(x => /ends in the air/.test(x)), /upper stair ends in the air.*4 m/), 'level: a stair whose top is 1 m above the landing ends in the air: ' + LV({ stairs: [{ ...ex.stairs[0], to: [4, 0, 4] }] }));
        ok(one(LV({ stairs: [{ ...ex.stairs[0], w: 0.5 }] }), /upper stair is 0\.5 m wide/), 'level: a 0.5 m stair is too narrow');
        ok(one(LV({ player: { radius: 0.5, height: 1.8, step: 0.3 } }), /hall door is 0\.9 m wide.*needs 1\.2 m/), 'level: a wider player needs a wider door');
        ok(one(levelCheck({ boxes: [] }), /no boxes/) && one(LV({ boxes: [{ name: 'x', at: [0, 0], size: [1, 1, 1] }] }), /x: at and size/), 'level: an empty level and a box with two numbers are refused with a plain line');
        ok(await levelLine(d) === null, 'a game with no level file gets no level line');
        fs.writeFileSync(path.join(d, 'level.json'), JSON.stringify(LEVEL_EXAMPLE)); let v = await levelLine(d);
        ok(v && v.mark === 'BUILT' && /play\.mjs level/.test(v.what), 'a sound level is checked by itself and named: ' + JSON.stringify(v));
        fs.writeFileSync(path.join(d, 'level.json'), JSON.stringify({ ...ex, doors: [{ ...ex.doors[0], w: 0.6 }] })); v = await levelLine(d);
        ok(v && v.mark === 'BROKEN' && /0\.6 m wide/.test(v.why), 'a level with a fault is broken, with the fault: ' + JSON.stringify(v));
        fs.writeFileSync(path.join(d, 'level.json'), '{ "boxes": ['); v = await levelLine(d);
        ok(v && v.mark === 'BROKEN' && /cannot be read/.test(v.why), 'a level file that is not JSON is broken, never skipped: ' + JSON.stringify(v));
      }
      fs.rmSync(d, { recursive: true, force: true });
      console.log(bad ? 'play self-test: ' + bad + ' failed' : 'play self-test: ok (to play a game: node scripts/play.mjs test <project>)'); process.exit(bad ? 1 : 0);
    }
    if (pos[0] === 'level') {
      if (pos[1] === 'example') { console.log(JSON.stringify(LEVEL_EXAMPLE, null, 2)); process.exit(0) }
      const p = pos[1], lf = p && fs.existsSync(p) && fs.statSync(p).isDirectory() ? path.join(p, 'game', 'level.json') : p;
      if (!lf || !fs.existsSync(lf)) throw Error(lf ? `no ${lf}: start one with node scripts/play.mjs level example > ${lf}` : 'node scripts/play.mjs level <project | level.json> [--json] | level example');
      let spec; try { spec = JSON.parse(fs.readFileSync(lf, 'utf8').replace(/^\uFEFF/, '')) } catch (e) { throw Error(`${lf} cannot be read as JSON: ${String(e.message).split('\n')[0]}`) }
      const bad = levelCheck(spec), c = (k, one) => { const m = (spec[k] || []).length; return m + ' ' + (m === 1 ? one : k) };
      console.log(o.json ? JSON.stringify(bad, null, 2) : bad.length ? bad.join('\n') + `\n\n${bad.length} fault${bad.length === 1 ? '' : 's'} in ${lf}. Fix the grey box before anything is modelled on it.` : `ok: ${c('boxes', 'box')}, ${c('doors', 'door')}, ${c('stairs', 'stair')}, no fault (a ${2 * (spec.player?.radius ?? 0.3)} m wide, ${spec.player?.height ?? 1.8} m tall player; the way through, the landmark and the sizes are still judged by eye: guides/game.md)`);
      process.exit(bad.length ? 2 : 0);
    }
    const [cmd, proj] = pos; if (!['brief', 'test', 'record'].includes(cmd) || !proj || !fs.existsSync(proj)) throw Error('node scripts/play.mjs brief <project> --title --genre --goal --controls --lose | test <project> | record <project> --keys "..."');
    const G = path.join(proj, 'game'), B = path.join(G, 'brief.md'), page = path.join(G, 'index.html'); fs.mkdirSync(G, { recursive: true });
    if (cmd === 'brief') {
      const need = ['title', 'genre', 'goal', 'controls', 'lose'].filter(k => !o[k] || o[k] === true); if (need.length) throw Error(`the brief needs --${need.join(', --')}: ask the maker, all at once`);
      if (fs.existsSync(B) && !o.force) throw Error(`${B} exists (--force rewrites it)`);
      fs.writeFileSync(B, `# Game brief: ${o.title}\n\nGenre: ${o.genre}\nGoal: ${o.goal}\nControls: ${o.controls}\nLosing: ${o.lose}\n\n<!-- One line per promise. Give each its check before testing: keys pressed, then expect: a test on s (state after) and s0 (before),\n     both from window.play.state(). A line with no check is MISSING; it counts as not built. -->\n- [ ] The controls work as promised (${o.controls}) | keys:  | expect: \n- [ ] The goal can be reached: ${o.goal} | keys:  | expect: \n- [ ] Losing happens: ${o.lose} | keys:  | expect: \n- [ ] The look is the film's (palette and prompts from the chosen style) | keys:  | expect: \n`);
      console.log(`Wrote ${B}. Build game/index.html as one page in the film's look (guides/game.md, "Make the game"), give each line its keys and expect, then: node scripts/play.mjs test ${proj}`); process.exit(0);
    }
    if (!fs.existsSync(page)) throw Error(`no ${page}: the game is one page, game/index.html`);
    const url = pathToFileURL(path.resolve(page)).href, [W, H] = size(o);
    if (cmd === 'test') {
      if (!fs.existsSync(B)) throw Error(`no ${B}: node scripts/play.mjs brief ${proj} ... first`);
      const text = fs.readFileSync(B, 'utf8'), L = lines(text), out = [], shots = path.join(G, 'playtest'); fs.rmSync(shots, { recursive: true, force: true }); fs.mkdirSync(shots, { recursive: true });
      for (const [n, l] of L.entries()) {
        let mark = 'MISSING', why = 'no check yet: give it keys and expect';
        if (l.keys && l.expect) {
          const b = await open(url, W, H);
          try { const s0 = await state(b); if (s0 === null) { why = 'the game has no window.play.state()'; } else { await press(b, seq(l.keys)); const s = await state(b); fs.writeFileSync(path.join(shots, String(n + 1).padStart(2, '0') + '.jpg'), await b.shot());
              let ok; try { ok = !!new Function('s', 's0', `return (${l.expect})`)(s, s0) } catch (e) { ok = null; why = 'the expect line fails: ' + e.message }
              if (ok === true) { mark = 'BUILT'; why = '' } else if (ok === false) { mark = 'BROKEN'; why = `after ${l.keys}: ${JSON.stringify(s).slice(0, 120)} (before ${JSON.stringify(s0).slice(0, 120)})` } }
            if (b.errors.length) { if (mark === 'BUILT') mark = 'BROKEN'; why += (why ? '; ' : '') + 'page error: ' + b.errors[0]; } // a page that throws is not built, whatever the check says
          } finally { await b.close() }
        }
        out.push({ ...l, mark, why });
      }
      { // the same page at phone size: nothing off the side, every button big enough for a thumb, nothing loaded from outside, no error
        const b = await open(url, 390, 844); try { const p = JSON.parse(await b.run(`JSON.stringify({w:document.documentElement.scrollWidth,small:[...document.querySelectorAll('button,a[href],input,select,[role=button]')].map(e=>({r:e.getBoundingClientRect(),n:(e.innerText||e.id||e.tagName).trim().slice(0,24)})).filter(x=>x.r.width&&x.r.height&&(x.r.width<48||x.r.height<48)).map(x=>x.n+' '+Math.round(x.r.width)+'x'+Math.round(x.r.height)),out:performance.getEntriesByType('resource').map(x=>x.name).filter(x=>/^https?:/.test(x)&&!/^https?:\\/\\/(localhost|127\\.)/.test(x))})`));
          const wrong = [p.w > 391 && `${p.w} px wide on a 390 px phone`, p.small.length && `too small for a thumb (48 px): ${p.small.slice(0, 4).join(', ')}`, p.out.length && `loads from outside: ${p.out[0].slice(0, 80)}`, b.errors.length && 'page error: ' + b.errors[0]].filter(Boolean);
          fs.writeFileSync(path.join(shots, 'phone.jpg'), await b.shot()); out.push({ what: 'It fits a phone (390x844), with buttons a thumb can hit', mark: wrong.length ? 'BROKEN' : 'BUILT', why: wrong.join('; ') });
        } finally { await b.close() }
      }
      { const s = await storyLine(G); if (s) out.push(s) }
      { const s = await levelLine(G); if (s) out.push(s) }
      const repF = path.join(G, 'playtest.md'), lost = worse(text, out, fs.existsSync(repF) ? fs.readFileSync(repF, 'utf8') : ''); for (const r of out) if (lost.includes(r.what)) r.why += (r.why ? '; ' : '') + 'WORSE: this was built at the last playtest';
      const T = text.split('\n'); for (const r of out) if (r.i !== undefined) T[r.i] = T[r.i].replace(/^- \[[ x!]\]/, r.mark === 'BUILT' ? '- [x]' : r.mark === 'BROKEN' ? '- [!]' : '- [ ]');
      fs.writeFileSync(B, T.join('\n'));
      const rep = out.map(r => `${r.mark.padEnd(8)}${r.what}${r.why ? '\n          ' + r.why : ''}`), built = out.filter(r => r.mark === 'BUILT').length;
      fs.writeFileSync(path.join(G, 'playtest.md'), `# Playtest ${new Date().toISOString().slice(0, 16).replace('T', ' ')}\n\n${built}/${out.length} built. Screenshots in game/playtest/.\n\n\`\`\`\n${rep.join('\n')}\n\`\`\`\n`);
      const gone = lost.length ? `${lost.length} got worse since the last playtest: ${lost.join('; ')}. ` : '';
      fs.appendFileSync(path.join(G, 'playtest-log.md'), `${new Date().toISOString().slice(0, 16).replace('T', ' ')} | ${built}/${out.length} built | ${lost.length ? 'worse: ' + lost.join('; ') : 'nothing got worse'}\n`); // one line a playtest, kept between versions
      console.log(`${rep.join('\n')}\n\n${built}/${out.length} built. ${gone}Report: ${path.join(G, 'playtest.md')}`); process.exit(built === out.length && out.length ? 0 : 2);
    }
    // record: real play for the trailer, one screenshot a frame at 30 fps
    const steps = seq(o.keys); if (!steps.length) throw Error('record needs --keys "ArrowRight x60, Space, ..."');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-play-')), outF = o.out && o.out !== true ? o.out : path.join(G, 'play.mp4'); let f = 0;
    const b = await open(url, W, H);
    try { const grab = async () => fs.writeFileSync(path.join(tmp, String(f++).padStart(5, '0') + '.jpg'), await b.shot()); await grab(); await press(b, steps, grab); await grab() } finally { await b.close() }
    const q = spawnSync(process.env.ODYSSEUS_FFMPEG || 'ffmpeg', ['-v', 'error', '-y', '-framerate', '30', '-i', path.join(tmp, '%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', outF], { encoding: 'utf8' });
    fs.rmSync(tmp, { recursive: true, force: true });
    if (q.error) throw Error('ffmpeg was not found, so no video was made: install ffmpeg (guides/tools/ffmpeg.md) and run it again');
    if (q.status) throw Error('ffmpeg could not make the video: ' + (q.stderr || '').trim().split('\n').pop());
    console.log(`Recorded ${f} frames of real play (${(f / 30).toFixed(1)} s) to ${outF}. The trailer is cut from this, not from mock-ups.`);
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
