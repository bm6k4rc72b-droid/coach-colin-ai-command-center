#!/usr/bin/env node
// A whole scene in grey boxes before anything is drawn or rendered: one set, the same people in it, every shot's camera. The set cannot
// change between shots because there is only one, and the cuts are checked against each other. No Blender, no AI, seconds on any computer.
//   node scripts/previs.mjs example > scene.json                 a filled-in scene (two people, a table, four shots)
//   node scripts/previs.mjs draw scene.json --out previs/        shot01.png .. (first frame) and shot01-end.png when the camera or people move,
//        sheet.html with every shot, its size, lens and seconds, and shot01.blockout.json (blockout.mjs renders that move in Blender)
//   node scripts/previs.mjs check scene.json                     each camera against the set (blockout.mjs check), then cut against cut:
//        the camera jumping the line between two people, a cut too alike to read as a cut, a person who is somewhere else with no move
//   node scripts/previs.mjs test
// The board takes the pictures: node scripts/board.mjs script.txt board --pics previs. The scene is a blockout.mjs JSON (room, boxes, standins,
// size) with a list of shots; a shot has what blockout.mjs calls camera and target, and may move people:
//   { "name": "her answer", "seconds": 3, "on": "Mara", "camera": { "path": "static", "distance": 1.4, "angle": 35, "lens": 50 },
//     "move": { "Tom": [1.2, 0.4] }, "cross": "why the line is crossed on purpose" }
// "on" aims at that person's chest ("face" aims at the head). "move" is seen in the shot and stays true after it. "at": { "Tom": [..] } puts
// somebody somewhere new between shots, and must say why: "because": "an hour later".
// Ideas from EngineeringAI-LAB/StoryBlender (idea only: one 3D set for all shots); the line and the 30 degree rule are old film grammar. Written fresh.
import './oops.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { plan, check as checkShot, project, hfov } from './blockout.mjs';

const EXAMPLE = { about: 'Two people and a letter on the table', size: [1280, 720], room: { w: 7, d: 8.6, h: 3, walls: ['back', 'left'], window: { wall: 'back', x: 1.4, w: 1.2, h: 1.3, sill: 0.9 } },
  boxes: [{ name: 'table', at: [0, 0.4, 0.38], size: [1.6, 0.8, 0.76], colour: '#7a5a3a' }, { name: 'letter', at: [0.1, 0.35, 0.78], size: [0.3, 0.2, 0.02], colour: '#f2ead8' }],
  standins: [{ name: 'Mara', at: [-1.2, 0.5], height: 1.68, colour: '#c46a4a', faces: 'Tom' }, { name: 'Tom', at: [1.2, 0.5], height: 1.8, colour: '#4a7ac4', faces: 'Mara' }],
  shots: [{ name: 'the room, the letter between them', seconds: 4, target: [0, 0.4, 1], camera: { path: 'push-in', from: 4.4, to: 3.6, angle: 0, lens: 28 } }, { name: 'Tom says it', seconds: 3, on: 'Tom', aim: 'face', camera: { path: 'static', distance: 1.7, angle: -40, height: 1.6, lens: 50 } }, { name: 'Mara hears it', seconds: 3, on: 'Mara', aim: 'face', camera: { path: 'static', distance: 1.7, angle: 40, height: 1.5, lens: 50 } }, { name: 'she takes the letter to the window', seconds: 4, on: 'Mara', move: { Mara: [1.3, 2.4] }, camera: { path: 'static', distance: 3.6, angle: -20, lens: 35 }, target: [0.3, 1.4, 1] }] };
const r3 = v => v.map(x => Math.round(x * 1000) / 1000), sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// the scene as a list of shots, each with where everybody is, carried from the shot before
export function shotsOf(scene) {
  const names = (scene.standins || []).map(s => s.name); if (!Array.isArray(scene.shots) || !scene.shots.length) throw Error('The scene has no "shots" (node scripts/previs.mjs example shows one)'); if (names.some(n => !n) || new Set(names).size !== names.length) throw Error('Every stand-in needs its own name');
  const know = (n, i, k) => { if (!names.includes(n)) throw Error(`shot ${i + 1}: "${k}" names ${n}, who is not in the scene (${names.join(', ')})`) }; let now = Object.fromEntries((scene.standins || []).map(s => [s.name, s.at]));
  return scene.shots.map((s, i) => {
    if (s.on) know(s.on, i, 'on'); for (const k of ['at', 'move']) for (const n of Object.keys(s[k] || {})) know(n, i, k);
    const was = now, from = { ...now, ...(s.at || {}) }, to = { ...from, ...(s.move || {}) }; now = to;
    const people = scene.standins.map(p => ({ ...p, height: p.height || 1.6, colour: p.colour || '#b3b3b8', from: from[p.name], to: to[p.name] })), on = people.find(p => p.name === s.on);
    const spec = { size: scene.size, fps: scene.fps, seconds: s.seconds || 3, room: scene.room, boxes: scene.boxes, standins: people.map(({ name, from, height, colour }) => ({ name, at: from, height, colour })), target: s.target || (on ? [on.from[0], on.from[1], +(on.height * (s.aim === 'face' ? 0.9 : 0.72)).toFixed(3)] : scene.target), camera: s.camera };
    let P; try { P = plan(spec) } catch (e) { throw Error(`shot ${i + 1}${s.name ? ` (${s.name})` : ''}: ${e.message}`) } return { i, n: `shot${String(i + 1).padStart(2, '0')}`, name: s.name || '', s, people, spec, plan: P, was };
  });
}
export function checkCuts(S) {
  const out = [], angle = c => Math.atan2(c.pos[1] - c.look[1], c.pos[0] - c.look[0]) * 180 / Math.PI, say = (x, what, fix) => out.push({ shot: x.n + (x.name ? ` "${x.name}"` : ''), what, fix });
  for (let k = 1; k < S.length; k++) {
    const a = S[k - 1], b = S[k], A = a.plan.cams.at(-1), B = b.plan.cams[0];
    for (const n of Object.keys(b.s.at || {})) { const w = b.was[n], v = b.s.at[n]; if (Math.hypot(w[0] - v[0], w[1] - v[1]) > 0.4 && !b.s.because) say(b, `${n} is somewhere else than where ${a.n} left them (${Math.hypot(w[0] - v[0], w[1] - v[1]).toFixed(1)} m away)`, 'let the walk be seen ("move" in a shot), or say what the viewer is told: "because": "an hour later"') }
    // the line runs through the two people both shots are about: the camera stays on one side of it
    const seen = (x, c) => x.people.filter(p => { const v = project(c, [...p.from, p.height * 0.85], x.plan.lens, ...x.plan.size); return v && Math.abs(v[0]) < 1.05 && Math.abs(v[1]) < 1.2 }).map(p => p.name), both = [...new Set([a.s.on, b.s.on, ...seen(a, A), ...seen(b, B)].filter(Boolean))].slice(0, 2);
    if (both.length === 2) { const side = (x, c, t) => { const [p, q] = both.map(n => x.people.find(z => z.name === n)[t]); return (q[0] - p[0]) * (c.pos[1] - p[1]) - (q[1] - p[1]) * (c.pos[0] - p[0]) }, s1 = side(a, A, 'to'), s2 = side(b, B, 'from'); if (s1 * s2 < 0 && Math.min(Math.abs(s1), Math.abs(s2)) > 0.15 && !b.s.cross) say(b, `the camera jumps over the line between ${both.join(' and ')}: they swap sides of the screen and seem to look the same way`, `keep the camera on the side ${a.n} used (another "angle"), or move across it in a shot, or say why: "cross": "..."`) }
    let d = Math.abs(angle(A) - angle(B)); d = d > 180 ? 360 - d : d; const z = (x, c) => Math.hypot(...sub(c.pos, c.look)) / x.plan.lens, r = z(a, A) / z(b, B), near = Math.hypot(...sub(A.look, B.look)) < 0.5; if (near && d < 25 && r > 0.72 && r < 1.4 && !b.s.because) say(b, `too alike ${a.n} (${d.toFixed(0)} degrees round, nearly the same size): the cut will look like a skipped frame`, 'move round 30 degrees or more, or change the size clearly (wide to close)');
  } return out;
}
export function checkAll(scene) { const S = shotsOf(scene); return [...S.flatMap(x => checkShot(x.spec).faults.map(f => ({ shot: x.n + (x.name ? ` "${x.name}"` : ''), what: f.what, fix: f.fix }))), ...checkSeen(S), ...checkCuts(S)] }
// the person a shot is on can be seen when it starts and when it ends: how much of them is left with everything else in the way
export function checkSeen(S) {
  const out = [], count = (x, t) => { const p = paint(x, t, 192, 108), n = p.names.map((v, i) => v.startsWith(x.s.on + '_') ? i : -1); return p.ids.reduce((a, i) => a + (i && n.includes(i)), 0) };
  for (const x of S) if (x.s.on) for (const t of [0, 1]) { const alone = count({ ...x, people: x.people.filter(p => p.name === x.s.on), plan: { ...x.plan, boxes: [] } }, t), now = count(x, t); if (alone < 20) out.push({ shot: x.n + (x.name ? ` "${x.name}"` : ''), what: `${x.s.on}, who it is on, is out of the picture at the ${t ? 'end' : 'start'}`, fix: 'aim the camera where they are, or pull it back' }); else if (now / alone < 0.4) out.push({ shot: x.n + (x.name ? ` "${x.name}"` : ''), what: `${x.s.on}, who it is on, is hidden at the ${t ? 'end' : 'start'} (${Math.round(now / alone * 100)} % seen)`, fix: 'another "angle" or a higher camera' }) }
  return out;
}

// ---- the picture: every box and person as flat faces, the nearest one wins each dot
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
function solids(x, t) {
  const at = p => p.from.map((v, i) => v + (p.to[i] - v) * t), out = [], box = (name, at, size, colour, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn), V = []; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const d of [-1, 1]) { const u = a * size[0] / 2, v = b * size[1] / 2; V.push([at[0] + u * c - v * s, at[1] + u * s + v * c, at[2] + d * size[2] / 2]) } out.push({ name, colour, faces: [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]].map(f => f.map(i => V[i])) }) };
  for (const b of x.plan.boxes) box(b.name, b.at, b.size, b.colour);
  for (const p of x.people) { const [X, Y] = at(p), h = p.height, ring = (r, z, n = 14) => Array.from({ length: n }, (_, k) => [X + r * Math.cos(k / n * 2 * Math.PI), Y + r * Math.sin(k / n * 2 * Math.PI), z]), tube = (r) => { const F = []; for (let k = 1; k < r.length; k++) r[k - 1].forEach((v, i) => { const j = (i + 1) % r[k].length; F.push([v, r[k - 1][j], r[k][j], r[k][i]]) }); F.push(r.at(-1)); return F };
    out.push({ name: p.name + '_body', colour: p.colour, faces: tube([ring(h * 0.1, 0), ring(h * 0.12, h * 0.45), ring(h * 0.14, h * 0.76), ring(h * 0.05, h * 0.84)]) }, { name: p.name + '_head', colour: '#e0c4a8', faces: tube([-1, -0.7, -0.3, 0.1, 0.5, 0.8, 1].map(k => ring(h * 0.066 * Math.sqrt(Math.max(0.02, 1 - k * k)), h * 0.915 + k * h * 0.082))) });
    // a nose says which way they look
    const other = x.people.find(q => q.name === p.faces), dir = other ? Math.atan2(at(other)[1] - Y, at(other)[0] - X) : Number.isFinite(p.faces) ? (p.faces - 90) * Math.PI / 180 : null; if (dir !== null) box(p.name + '_nose', [X + Math.cos(dir) * h * 0.075, Y + Math.sin(dir) * h * 0.075, h * 0.91], [h * 0.05, h * 0.025, h * 0.03], '#c49a7a', dir) } return out;
}
export function paint(x, t, W, H) {
  const c = x.plan.cams[Math.round(t * (x.plan.frames - 1))], f = unit(sub(c.look, c.pos)), r = unit(cross(f, [0, 0, 1])), u = cross(r, f), tx = Math.tan(hfov(x.plan.lens, W, H) / 2), k = W / 2 / tx, Z = new Float32Array(W * H), ids = new Uint8Array(W * H), px = new Uint8Array(W * H * 3).fill(206), names = [''], sun = unit([0.35, -0.75, 0.9]);
  for (const s of solids(x, t)) { const id = names.push(s.name) - 1, col = rgb(s.colour);
    for (const face of s.faces) {
      let n = unit(cross(sub(face[1], face[0]), sub(face[2], face[0]))); const mid = face.reduce((a, v) => a.map((q, i) => q + v[i] / face.length), [0, 0, 0]); if (dot(n, sub(c.pos, mid)) < 0) n = n.map(v => -v); const light = s.name === 'window_light' ? 1.15 : 0.62 + 0.42 * Math.max(0, dot(n, sun)), shade = col.map(v => Math.min(255, v * light));
      let P = face.map(v => { const d = sub(v, c.pos); return [dot(d, r), dot(d, u), dot(d, f)] }); const near = 0.05, Q = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (a[2] >= near) Q.push(a); if ((a[2] < near) !== (b[2] < near)) { const m = (near - a[2]) / (b[2] - a[2]); Q.push(a.map((v, j) => v + (b[j] - v) * m)) } }); if (Q.length < 3) continue;
      const V = Q.map(v => [W / 2 + v[0] / v[2] * k, H / 2 - v[1] / v[2] * k, 1 / v[2]]);
      for (let i = 1; i + 1 < V.length; i++) { const [a, b, d] = [V[0], V[i], V[i + 1]], area = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); if (Math.abs(area) < 1e-9) continue;
        const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], d[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], d[0]))), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], d[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], d[1])));
        for (let y = y0; y <= y1; y++) for (let X = x0; X <= x1; X++) { const p = X + 0.5, q = y + 0.5, w1 = ((p - a[0]) * (d[1] - a[1]) - (q - a[1]) * (d[0] - a[0])) / area, w2 = ((b[0] - a[0]) * (q - a[1]) - (b[1] - a[1]) * (p - a[0])) / area; if (w1 < -1e-6 || w2 < -1e-6 || w1 + w2 > 1 + 1e-6) continue; const z = a[2] + (b[2] - a[2]) * w1 + (d[2] - a[2]) * w2, j = y * W + X; if (z <= Z[j]) continue; Z[j] = z; ids[j] = id; px[j * 3] = shade[0]; px[j * 3 + 1] = shade[1]; px[j * 3 + 2] = shade[2] } } } }
  // an ink line where one thing ends, so grey on grey still reads
  const ink = new Uint8Array(px); for (let y = 1; y < H; y++) for (let X = 1; X < W; X++) { const j = y * W + X; if (ids[j] !== ids[j - 1] || ids[j] !== ids[j - W]) ink.fill(40, j * 3, j * 3 + 3) } return { px: ink, ids, names, w: W, h: H };
}
export function sizeOf(x) { const c = x.plan.cams[0], T = x.people.find(p => p.name === x.s.on) || x.people.slice().sort((a, b) => Math.hypot(a.from[0] - c.look[0], a.from[1] - c.look[1]) - Math.hypot(b.from[0] - c.look[0], b.from[1] - c.look[1]))[0]; if (!T) return 'set'; const [w, h] = x.plan.size, d = Math.hypot(...sub(c.pos, [...T.from, T.height * 0.7])), s = T.height / (2 * d * Math.tan(hfov(x.plan.lens, w, h) / 2) * h / w); return s < 0.45 ? 'very wide' : s < 1.05 ? 'wide' : s < 1.9 ? 'medium' : s < 3.6 ? 'medium close' : 'close' }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function draw(scene, out, wide = 1280) {
  const S = shotsOf(scene), [w, h] = S[0].plan.size, W = w >= h ? wide : Math.round(wide * w / h / 2) * 2, H = Math.round(W * h / w / 2) * 2; fs.mkdirSync(out, { recursive: true }); let pics = 0; const F = f => path.join(out, f), put = (x, t, f) => { const p = paint(x, t, W, H), r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-i', '-', '-frames:v', '1', F(f)], { input: p.px }); if (r.error || r.status) throw Error('ffmpeg is needed to write the pictures (guides/tools/ffmpeg.md)'); pics++ }, L = [];
  for (const x of S) { const c = x.plan.cams, moves = Math.hypot(...sub(c[0].pos, c.at(-1).pos)) + Math.hypot(...sub(c[0].look, c.at(-1).look)) > 0.05 || x.people.some(p => p.from.join() !== p.to.join()); put(x, 0, x.n + '.png'); if (moves) put(x, 1, x.n + '-end.png'); fs.writeFileSync(F(x.n + '.blockout.json'), JSON.stringify(x.spec, null, 1));
    L.push(`<figure><div>${`<img src="${x.n}.png" alt="">`}${moves ? `<img src="${x.n}-end.png" alt="">` : ''}</div><figcaption><b>${x.i + 1}. ${esc(x.name)}</b><br>${sizeOf(x)}, ${x.plan.lens} mm, ${x.plan.camera.path}, ${x.plan.seconds} s${x.s.move ? `; ${Object.keys(x.s.move).map(esc).join(' and ')} move${Object.keys(x.s.move).length > 1 ? '' : 's'}` : ''}${x.s.because ? `; ${esc(x.s.because)}` : ''}</figcaption></figure>`) }
  const seconds = S.reduce((n, x) => n + x.plan.seconds, 0); fs.writeFileSync(F('sheet.html'), `<!doctype html><meta charset="utf-8"><title>Previs</title><style>body{font:16px/1.4 system-ui,sans-serif;margin:24px;background:#f4f2ee;color:#222}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:24px}figure{margin:0}figure div{display:flex;gap:4px}img{flex:1;min-width:0;width:100%}figcaption{margin-top:6px}i b{color:#fff;padding:1px 6px;margin-right:6px}</style><h1>${esc(scene.about || 'Previs')}</h1><p>${S.length} shots, ${seconds} s. ${S[0].people.map(p => `<i><b style="background:${esc(p.colour)}">${esc(p.name)}</b></i>`).join('')}</p><main>${L.join('')}</main>\n`); return { shots: S.length, pics, seconds };
}

function selfTest() {
  let bad = 0; const T = (c, m) => { if (!c) { bad++; console.error('FAIL previs: ' + m) } }, E = f => { const s = JSON.parse(JSON.stringify(EXAMPLE)); f(s); return s }, cuts = s => checkCuts(shotsOf(s)).map(x => x.what).join(' | ');
  const S = shotsOf(EXAMPLE); T(S.length === 4 && S[3].people.find(p => p.name === 'Mara').to.join() === '1.3,2.4', 'a move is read'); T(checkAll(EXAMPLE).length === 0, 'the example is clean: ' + checkAll(EXAMPLE).map(x => x.what).join(' | '));
  T(/line between/.test(cuts(E(s => { s.shots[2].camera.angle = 200 }))), 'planted fault: the camera jumps to the other side of the two of them'); T(!/line between/.test(cuts(E(s => { s.shots[2].camera.angle = 200; s.shots[2].cross = 'he has lost her'; s.shots.pop() }))), 'crossing on purpose, with a reason, is let through');
  T(/too alike/.test(cuts(E(s => { s.shots[2] = { ...s.shots[1], name: 'again', camera: { ...s.shots[1].camera, angle: -30 } } }))), 'planted fault: a cut from a thing to nearly the same picture of it');
  T(/somewhere else/.test(cuts(E(s => { s.shots[2].at = { Tom: [2.5, -1] } }))), 'planted fault: somebody is in a new place with no reason'); T(!/somewhere else/.test(cuts(E(s => { s.shots[2].at = { Tom: [2.5, -1] }; s.shots[2].because = 'later' }))), 'with a reason it is a time jump');
  const after = shotsOf(E(s => { s.shots.push({ name: 'after', on: 'Mara', camera: { path: 'static', distance: 2 } }) })); T(after[4].people.find(p => p.name === 'Mara').from.join() === '1.3,2.4', 'where somebody ended is where the next shot finds them');
  T(/hidden/.test(checkAll(E(s => { s.shots[3].camera.angle = 10 })).map(x => x.what).join()), 'planted fault: she ends up hidden behind him');
  let e = ''; try { shotsOf(E(s => { s.shots[1].on = 'Tim' })) } catch (x) { e = x.message } T(/Tim/.test(e) && /Tom/.test(e), 'a name that is not in the scene is refused with the names that are: ' + e);
  // the picture: the person looked at is in the middle, the nearer thing hides the further one, the wall is behind
  const P = paint(S[1], 0, 320, 180), id = (x, y) => P.names[P.ids[y * 320 + x]]; T(/^Tom/.test(id(160, 90)), 'the one the shot is on is in the middle: ' + id(160, 90)); T(P.names.some((n, i) => /^wall/.test(n) && P.ids.includes(i)), 'the set is behind him');
  const W = paint(S[0], 0, 320, 180), n = k => W.ids.reduce((s, i) => s + (W.names[i] || '').startsWith(k), 0); T(n('Mara') > 200 && n('Tom') > 200 && n('table') > 200 && n('letter') > 5, 'the wide shot holds everyone and the letter'); T(sizeOf(S[0]).startsWith('wide') && /close|medium/.test(sizeOf(S[1])), 'shot sizes are named: ' + sizeOf(S[0]) + ', ' + sizeOf(S[1]));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'odysseus-previs-')); try { if (spawnSync('ffmpeg', ['-version']).status === 0) { const r = draw(EXAMPLE, tmp, 480); T(r.pics === 6 && fs.existsSync(path.join(tmp, 'shot04-end.png')) && !fs.existsSync(path.join(tmp, 'shot02-end.png')), 'a second picture only where something moves: ' + r.pics); const j = JSON.parse(fs.readFileSync(path.join(tmp, 'shot02.blockout.json'), 'utf8')); T(plan(j).cams[0].pos.join() === S[1].plan.cams[0].pos.join(), 'the Blender blockout of a shot is the same camera'); T(/Tom says it/.test(fs.readFileSync(path.join(tmp, 'sheet.html'), 'utf8')), 'the sheet names the shots') } } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  console.log(bad ? `previs self-test: ${bad} FAILED` : 'previs self-test: ok'); process.exit(bad ? 1 : 0);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const argv = process.argv.slice(2), o = {}, pos = []; for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]);
  const [cmd, f] = pos, say = list => { for (const x of list) console.log(`REFUSED ${x.shot}: ${x.what}. Fix: ${x.fix}`); process.exitCode = list.length ? 2 : 0 };
  if (cmd === 'test') selfTest(); else if (cmd === 'example') console.log(JSON.stringify(EXAMPLE, null, 1));
  else if (['draw', 'check'].includes(cmd) && f && fs.existsSync(f)) {
    const s = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')), bad = checkAll(s);
    if (cmd === 'draw') { const out = o.out || path.join(path.dirname(path.resolve(f)), 'previs'), r = draw(s, out, 1280); console.log(`Wrote ${r.pics} pictures of ${r.shots} shots (${r.seconds} s) and ${path.join(out, 'sheet.html')}. On the board: node scripts/board.mjs script.txt board --pics ${out}`) }
    else if (!bad.length) console.log(`ok: ${s.shots.length} shots, every camera clear of the set, every cut reads`); say(bad);
  } else { console.log('node scripts/previs.mjs example | draw scene.json --out previs/ | check scene.json | test'); process.exit(1) }
}
