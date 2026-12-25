#!/usr/bin/env node
// A picture that plays by itself: one SVG file, no JavaScript, for a README, a website, a slide or an email signature; and the same
// file as a film. A drawing writes itself on, or several things in one sketch each travel along a path you drew.
//   node scripts/svgplay.mjs draw <strokes.json | picture.svg> --out play.svg [--seconds 4] [--hold 2] [--loop yes|no]
//        every line draws on in turn (long lines take longer), then the fills come in. strokes.json is from drawon.mjs plan
//   node scripts/svgplay.mjs move picture.svg moves.json --out play.svg [--loop yes|no]
//        moves.json: [{ "id": "ship", "along": "route", "seconds": 4 }]   ship and route are ids in the SVG; the thing's middle follows the line
//        also: "points": [[x, y], ...] (places in the picture) in place of along; "delay" 0; "turn" true (it faces the way it goes); "back" true (there and back);
//        "hide" true (the drawn path is not shown); "ease" true (starts and stops softly). Several rows move together or in turn (delay)
//        groups and transforms are fine: the line is worked out as seen in the picture, then put in the frame the thing sits in
//   node scripts/svgplay.mjs film play.svg --out <folder>     film.html for render.mjs: the same moves, frame by frame, as an mp4
//   node scripts/svgplay.mjs check play.svg [--max 500]       scripts, outside links, no size, over --max KB, nothing that moves: exit 2
//   node scripts/svgplay.mjs test
// Draw the sketch in Inkscape, Figma or Excalidraw, name the things (Inkscape: Object > Object Properties > ID) and the lines they follow.
// Someone who asked for less motion still sees it play: put the still picture beside it, or use --loop no.
// Ideas from svjeez and nakkas (MIT, one file that plays with no script) and GroupSketch (MIT, objects along drawn paths); written fresh.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const r1 = x => Math.round(x * 100) / 100, esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const dOf = pts => 'M' + pts.map(p => `${r1(p[0])} ${r1(p[1])}`).join('L');
// draw-on: one timeline of seconds + hold; each line has its slot. pathLength="1" makes every line the same length to the dash
export function drawOn(shapes, { w, h, seconds = 4, hold = 2, loop = true }) {
  const paper = shapes.filter(s => s.paper); shapes = shapes.filter(s => !s.paper); // a fill the size of the picture is the paper: there from the start, never drawn round
  const all = shapes.reduce((s, x) => s + Math.sqrt(x.len || 1), 0) || 1, T = seconds + hold, fills = shapes.some(s => s.fill && s.fill !== 'none'), ink = fills ? seconds * .8 : seconds; let t = 0; const rep = loop ? 'indefinite' : '1', k = x => +(x / T).toFixed(4);
  const L = shapes.map(s => { const a = t, b = t += Math.sqrt(s.len || 1) / all * ink, A = k(a), B = Math.max(A + .0001, k(b));
    const times = [0, ...(A > 0 ? [A] : []), B, 1], v = [1, ...(A > 0 ? [1] : []), 0, 0];
    const line = `<path d="${s.d}" fill="none" stroke="${s.stroke || '#1c1a17'}" stroke-width="${s.width || 4}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1.1" stroke-dashoffset="1"${s.at || ''}><animate attributeName="stroke-dashoffset" dur="${T}s" repeatCount="${rep}" fill="freeze" keyTimes="${times.join(';')}" values="${v.join(';')}"/></path>`;
    const fill = s.fill && s.fill !== 'none' ? `<path d="${s.d}" fill="${s.fill}" opacity="0"${s.at || ''}><animate attributeName="opacity" dur="${T}s" repeatCount="${rep}" fill="freeze" keyTimes="0;${k(ink)};${k(seconds)};1" values="0;0;1;1"/></path>` : '';
    return [fill, line] });
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" data-seconds="${T}">\n${paper.map(s => `<path d="${s.d}" fill="${s.fill}"/>`).join('')}\n${L.map(x => x[0]).filter(Boolean).join('\n')}\n${L.map(x => x[1]).join('\n')}\n</svg>\n`, seconds: T };
}
const attr = (tag, n) => (new RegExp(`\\s${n}\\s*=\\s*("([^"]*)"|'([^']*)')`).exec(tag) || []).slice(2).find(x => x !== undefined);
// the whole element with an id: from its opening tag to the matching close
export function element(svg, id) {
  const m = new RegExp(`<([\\w:-]+)(?=[^>]*\\sid\\s*=\\s*["']${esc(id)}["'])[^>]*>`).exec(svg); if (!m) return null; if (/\/>$/.test(m[0])) return { start: m.index, end: m.index + m[0].length, tag: m[1], open: m[0] };
  const re = new RegExp(`<${esc(m[1])}(?=[\\s>/])[^>]*>|</${esc(m[1])}\\s*>`, 'g'); re.lastIndex = m.index; let depth = 0; for (let x; (x = re.exec(svg));) { if (x[0][1] === '/') depth--; else if (!/\/>$/.test(x[0])) depth++; if (!depth) return { start: m.index, end: re.lastIndex, tag: m[1], open: m[0] } } return null;
}
export function pathOf(svg, id) { const e = element(svg, id); if (!e) return null; const n = k => +attr(e.open, k) || 0; if (e.tag === 'path') return attr(e.open, 'd'); if (e.tag === 'line') return dOf([[n('x1'), n('y1')], [n('x2'), n('y2')]]); if (/^poly(line|gon)$/.test(e.tag)) { const p = (attr(e.open, 'points') || '').match(/-?[\d.]+(?:e-?\d+)?/gi) || []; return dOf(Array.from({ length: p.length >> 1 }, (_, i) => [+p[i * 2], +p[i * 2 + 1]])) + (e.tag === 'polygon' ? 'Z' : '') } return '' }
// lines: the same lines in the frame of the thing that follows them, for those whose frames differ (measure)
export function moveAll(svg, moves, middles, { loop = true, lines = {} } = {}) {
  const bad = [], end = Math.max(0, ...moves.map(m => ((+m.delay || 0) + (+m.seconds || 3)))); let out = svg;
  if (!moves.length) bad.push('moves.json has no rows');
  const seen = new Set(); for (const m of moves) {
    if (seen.has(m.id)) { bad.push(`${m.id} has two rows; one thing has one path (join the paths)`); continue } seen.add(m.id);
    const e = element(out, m.id); if (!e) { bad.push(`nothing in the SVG has the id "${m.id}"`); continue }
    const d = m.points ? dOf(m.points) : m.along ? pathOf(svg, m.along) : null; if (d === null) { bad.push(`${m.id}: ${m.along ? `no line in the SVG has the id "${m.along}"` : 'give "along" (the id of a line) or "points"'}`); continue } if (!d) { bad.push(`${m.id}: "${m.along}" is not a line it can follow (path, line, polyline or polygon)`); continue }
    const mid = m.id in middles ? middles[m.id] : m.at; if (!mid || lines[m.id] === null) { bad.push(`${m.id}: it or its line has no place in the picture (inside defs, hidden, or scaled to nothing), so it cannot be moved; take it out of there`); continue }
    const s = +m.seconds || 3, a = +m.delay || 0, A = +(a / end).toFixed(4), B = Math.min(1, +((a + s) / end).toFixed(4)), MB = +((A + B) / 2).toFixed(4), soft = '.42 0 .58 1', lin = '0 0 1 1';
    let kt = m.back ? [A, MB, B] : [A, B], kp = m.back ? [0, 1, 0] : [0, 1], sp = kt.slice(1).map(() => m.ease === false ? lin : m.ease ? soft : lin); if (A > 0) { kt.unshift(0); kp.unshift(0); sp.unshift(lin) } if (B < 1) { kt.push(1); kp.push(kp.at(-1)); sp.push(lin) }
    out = out.slice(0, e.start) + `<g data-moves="${m.id}"><animateMotion dur="${end}s" repeatCount="${loop ? 'indefinite' : '1'}" fill="freeze" calcMode="spline"${m.turn ? ' rotate="auto"' : ''} path="${lines[m.id] || d}" keyTimes="${kt.join(';')}" keyPoints="${kp.join(';')}" keySplines="${sp.join(';')}"/><g transform="translate(${r1(-mid[0])} ${r1(-mid[1])})">` + out.slice(e.start, e.end) + '</g></g>' + out.slice(e.end);
    if (m.hide && m.along) { const p = element(out, m.along); if (p) out = out.slice(0, p.start) + p.open.replace(/^<[\w:-]+/, x => x + ' visibility="hidden"') + out.slice(p.start + p.open.length) }
  }
  return { svg: out.replace(/<svg\b/, `<svg data-seconds="${end}"`), seconds: end, bad };
}
export function check(svg, max = 500) {
  const bad = []; if (!/<svg\b/.test(svg)) return ['this is not an SVG'];
  if (/<script\b|\son\w+\s*=|javascript:/i.test(svg)) bad.push('it holds a script: README and email hosts strip or refuse it; take it out');
  const far = [...svg.matchAll(/(?:href|src)\s*=\s*["'](?!#|data:)([^"']+)["']|url\(\s*["']?(?!#|data:)([^"')]+)/gi)].map(m => m[1] || m[2]).concat([...svg.matchAll(/@import[^;]+/gi)].map(m => m[0])); if (far.length) bad.push(`it loads something from outside (${far[0].slice(0, 60)}): it shows empty as a picture; embed it as data: or draw it`);
  const open = /<svg\b[^>]*>/.exec(svg)[0]; if (!/\sviewBox\s*=/.test(open) && !(attr(open, 'width') && attr(open, 'height'))) bad.push('no viewBox: it cannot be scaled'); const kb = Buffer.byteLength(svg) / 1024; if (kb > max) bad.push(`${Math.round(kb)} KB, over ${max}: fewer strokes (drawon.mjs plan --detail 0.5)`);
  if (!/<animate(Motion|Transform)?\b|@keyframes/.test(svg)) bad.push('nothing in it moves'); return bad;
}
// a film page of the same file: its own clock is stopped and set to each frame's time
export const filmPage = svg => `<!DOCTYPE html><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#fff;overflow:hidden}svg{width:100vw;height:100vh;display:block}</style>${svg.replace(/<\?xml[^>]*\?>|<!DOCTYPE[^>]*>/g, '')}<script>const s = document.querySelector('svg'); s.pauseAnimations(); window.film = { seconds: ${+(attr(/<svg\b[^>]*>/.exec(svg)[0], 'data-seconds') || 5)}, ready: Promise.resolve(), draw: t => s.setCurrentTime(Math.min(t, ${+(attr(/<svg\b[^>]*>/.exec(svg)[0], 'data-seconds') || 5)} - .001)) }; film.draw(0)</script>\n`;
// shapes and middles are measured by a real browser, so groups, transforms and curves come out right
async function measure(svg, moves) {
  const { openPage, temp, fileUrl } = await import('./browser.mjs'), d = temp(), f = path.join(d, 'm.html'); fs.writeFileSync(f, '<!DOCTYPE html><meta charset="utf-8">' + svg.replace(/<\?xml[^>]*\?>|<!DOCTYPE[^>]*>/g, '')); const p = await openPage(fileUrl(f), 1200, 900);
  try { return await p.run(`(() => { const s = document.querySelector('svg'), vb = s.viewBox.baseVal, W = vb && vb.width || s.width.baseVal.value, H = vb && vb.height || s.height.baseVal.value;
    const mid = {}, lines = {}; for (const m of ${JSON.stringify(moves)}) { mid[m.id] = null; const e = document.getElementById(m.id), r = m.along && document.getElementById(m.along); if (!e || !e.getBBox) continue;
      try { const inv = e.parentNode.getScreenCTM().inverse(), pt = (x, y, M) => { const q = new DOMPoint(x, y).matrixTransform(M); return [q.x, q.y] }, home = inv.multiply(s.getScreenCTM()), b = e.getBBox(); mid[m.id] = m.at ? pt(m.at[0], m.at[1], home) : pt(b.x + b.width / 2, b.y + b.height / 2, inv.multiply(e.getScreenCTM()));
        if (!m.points && !(r && r.getTotalLength)) continue; lines[m.id] = null; const M = m.points ? home : inv.multiply(r.getScreenCTM()); if (Math.abs(M.a - 1) + Math.abs(M.b) + Math.abs(M.c) + Math.abs(M.d - 1) < 1e-4 && Math.abs(M.e) + Math.abs(M.f) < .01) { delete lines[m.id]; continue }
        let P = [m.points]; if (!m.points) { const L = r.getTotalLength(), n = Math.max(2, Math.min(1500, Math.ceil(L / 2))); P = [[]]; let last = null; for (let i = 0; i <= n; i++) { const q = r.getPointAtLength(L * i / n); if (last && Math.hypot(q.x - last.x, q.y - last.y) > L / n * 1.8 + .5) P.push([]); P.at(-1).push([q.x, q.y]); last = q } }
        lines[m.id] = P.map(z => 'M' + z.map(q => pt(q[0], q[1], M).map(v => +v.toFixed(3)).join(' ')).join('L')).join('') } catch { } }
    const root = s.getScreenCTM().inverse(), shapes = [...s.querySelectorAll('path,line,polyline,polygon,rect,circle,ellipse')].filter(e => !e.closest('defs,clipPath,mask,symbol,pattern')).map(e => { const L = e.getTotalLength(), n = Math.max(2, Math.min(400, Math.ceil(L / 3))), M = root.multiply(e.getScreenCTM()), c = getComputedStyle(e); let q; const pts = Array.from({ length: n + 1 }, (_, i) => { const p = e.getPointAtLength(L * i / n).matrixTransform(M); return [p.x, p.y] }); let d = '', last = null; pts.forEach(p => { const jump = last && Math.hypot(p[0] - last[0], p[1] - last[1]) > L / n * Math.hypot(M.a, M.b) * 1.8 + .5; d += (last && !jump ? 'L' : 'M') + p.map(v => +v.toFixed(1)).join(' '); last = p }); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), paper = c.fill !== 'none' && Math.max(...xs) - Math.min(...xs) > W * .95 && Math.max(...ys) - Math.min(...ys) > H * .95; return { paper, d, len: L, stroke: c.stroke === 'none' ? (c.fill === 'none' ? '#1c1a17' : c.fill) : c.stroke, width: +(((parseFloat(c.strokeWidth) || 2) * Math.hypot(M.a, M.b)).toFixed(2)), fill: c.fill } });
    return { W, H, mid, lines, shapes } })()`) } finally { await p.close(); fs.rmSync(d, { recursive: true, force: true }) }
}
const SKETCH = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><rect width="800" height="450" fill="#f4efe6"/><path id="route" d="M80 330C220 200 380 380 520 260S700 120 740 150" fill="none" stroke="#b8ab95" stroke-width="5" stroke-dasharray="4 14" stroke-linecap="round"/><polyline id="sky" points="700,60 400,90 90,50" fill="none" stroke="#ddd"/><g id="ship" transform="translate(300 40)"><path d="M0 20h70l-14 22h-42z" fill="#d9573f" stroke="#1c1a17" stroke-width="4"/><path d="M34 18V-26l26 38z" fill="#fff" stroke="#1c1a17" stroke-width="4"/></g><circle id="bird" cx="50" cy="420" r="12" fill="#3f7d8c"/></svg>`;
async function selfTest() {
  let bad = 0; const T = (ok, n, got) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '\n     ' + JSON.stringify(got).slice(0, 500))) };
  let r = drawOn([{ d: dOf([[0, 0], [100, 0]]), len: 100 }, { d: dOf([[0, 50], [400, 50]]), len: 400, fill: '#f00' }], { w: 400, h: 100 }); T(!check(r.svg).length && r.seconds === 6 && (r.svg.match(/<animate /g) || []).length === 3, 'a draw-on file plays with no script', r.svg);
  T(/<path d="M0 0" fill="#fff"\/>/.test(drawOn([{ d: 'M0 0', fill: '#fff', paper: true }, { d: dOf([[0, 0], [9, 0]]), len: 9 }], { w: 9, h: 9 }).svg), 'the paper is there from the start', 0);
  const kt = [...r.svg.matchAll(/stroke-dashoffset" [^>]*keyTimes="([^"]+)"/g)].map(m => m[1].split(';').map(Number)); T(kt[1][1] === kt[0][1] && kt.every(k => k.every((v, i) => !i || v > k[i - 1]) && k.at(-1) === 1), 'the second line starts when the first is done', kt);
  r = moveAll(SKETCH, [{ id: 'ship', along: 'route', seconds: 4, turn: true, hide: true }, { id: 'bird', along: 'sky', seconds: 2, delay: 3, back: true }], { ship: [335, 48], bird: [50, 420] });
  T(!r.bad.length && r.seconds === 5 && (r.svg.match(/<animateMotion/g) || []).length === 2 && /rotate="auto"/.test(r.svg) && /<path visibility="hidden" id="route"/.test(r.svg) && !check(r.svg).length, 'two things move along two drawn lines', r);
  T(element('<g id="a"><g><g/></g></g><g id="b"/>', 'a').end === 25, 'a nested group is taken whole', element('<g id="a"><g><g/></g></g><g id="b"/>', 'a'));
  r = moveAll(SKETCH, [{ id: 'boat', along: 'route' }, { id: 'ship', along: 'gone' }, { id: 'bird', along: 'ship' }], { bird: [0, 0] }); T(r.bad.length === 3 && /id "boat"/.test(r.bad[0]) && /id "gone"/.test(r.bad[1]) && /not a line/.test(r.bad[2]), 'planted faults: a missing thing, a missing line and a line that is not one are named', r.bad);
  T(check('<svg viewBox="0 0 1 1"><script>x</script><image href="https://a.b/c.png"/></svg>').length === 3 && check('<svg><animate/></svg>').some(x => /viewBox/.test(x)), 'planted faults: a script, an outside picture, nothing moving, no size', check('<svg viewBox="0 0 1 1"><script>x</script><image href="https://a.b/c.png"/></svg>'));
  const { findBrowser } = await import('./browser.mjs'); if (!findBrowser()) console.log('skip  the measured middle (no browser here)'); else { const m = await measure(SKETCH, ['ship', 'bird', 'nope'].map(id => ({ id }))); T(Math.abs(m.mid.ship[0] - 335) < 1 && Math.abs(m.mid.ship[1] - 48) < 1 && m.mid.bird[0] === 50 && m.mid.nope === null && m.shapes.length === 6 && m.shapes[0].paper && !m.shapes[1].paper, 'middles and shapes are measured through a transform', m.mid) }
  if (findBrowser()) { // the real command, then the picture at four moments: each thing's middle is on its line on the screen
    const { openPage, temp, fileUrl } = await import('./browser.mjs'), { spawnSync } = await import('node:child_process'), d = temp(), p = n => path.join(d, n), line = 'M20 60C120 0 200 160 300 100L380 40', box = '<rect id="o" x="10" y="10" width="20" height="12"/>', big = `<g transform="translate(100 50) scale(2)">${box}</g>`, points = [[50, 60], [350, 300]];
    const CASES = [['nothing has a transform', `<path id="r" d="${line}"/>${box}`, {}], ['the line has a transform', `<path id="r" transform="translate(300 100)" d="${line}"/>${box}`, {}], ['the thing sits in a scaled group', `<path id="r" d="${line}"/>${big}`, {}],
      ['both, turning, one placed by CSS', `<g transform="rotate(20) scale(1.2 .8)"><path id="r" d="${line}"/></g><g transform="translate(200 90) rotate(-30)"><g id="o" style="transform:translate(40px,9px)"><circle r="8"/></g></g>`, { turn: true }], ['points are places in the picture', big, { points }], ['a middle given by hand', big, { points, at: [140, 82] }]];
    try { fs.writeFileSync(p('a.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">${CASES.map(([, x], i) => x.replace(/id="([or])"/g, `id="$1${i}"`)).join('')}</svg>`); fs.writeFileSync(p('m.json'), JSON.stringify(CASES.map(([, , m], i) => ({ id: 'o' + i, seconds: 3, ...(m.points ? {} : { along: 'r' + i }), ...m }))));
      const c = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'move', p('a.svg'), p('m.json'), '--out', p('o.svg'), '--loop', 'no'], { encoding: 'utf8' }); T(c.status === 0, 'six things in different frames are moved', c.stdout + c.stderr); fs.writeFileSync(p('o.html'), '<!DOCTYPE html><meta charset="utf-8">' + fs.readFileSync(p('o.svg'), 'utf8')); const pg = await openPage(fileUrl(p('o.html')), 1200, 900);
      let far; try { far = await pg.run(`(() => { const s = document.querySelector('svg'), P = ${JSON.stringify(points)}, on = (x, y, M) => new DOMPoint(x, y).matrixTransform(M); s.pauseAnimations(); return ${JSON.stringify(CASES.map(c => !!c[2].points))}.map((pts, i) => Math.max(...[0, 1, 2, 2.999].map(t => { s.setCurrentTime(t); const o = document.getElementById('o' + i), r = document.getElementById('r' + i), b = o.getBBox(), q = on(b.x + b.width / 2, b.y + b.height / 2, o.getScreenCTM()), off = w => Math.hypot(q.x - w.x, q.y - w.y);
        if (pts) return off(on(P[0][0] + 300 * t / 3, P[0][1] + 240 * t / 3, s.getScreenCTM())); const L = r.getTotalLength(); let best = 1e9; for (let l = t < 1 ? 0 : t > 2.5 ? L - 1 : L * .1; l <= (t < 1 ? 0 : t > 2.5 ? L : L * .9); l += .5) { const w = r.getPointAtLength(l); best = Math.min(best, off(on(w.x, w.y, r.getScreenCTM()))) } return best }))) })()`) } finally { await pg.close() }
      CASES.forEach(([n], i) => T(far[i] < 1.5, 'it stays on its line on the screen: ' + n, far[i])) } finally { fs.rmSync(d, { recursive: true, force: true }) }
  }
  T(moveAll(SKETCH, [{ id: 'ship', points: [[0, 0], [9, 9]], at: [335, 48] }], { ship: null }).bad.length === 1, 'planted fault: a thing hidden inside defs is refused in words', 0);
  if (bad) { console.log(`svgplay self-test: ${bad} failed`); process.exitCode = 1 } else console.log('svgplay self-test: ok');
}
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf('--' + k); return i < 0 ? null : a.splice(i, 2)[1] }, out = opt('out'), loop = opt('loop') !== 'no', seconds = +(opt('seconds') || 4), hold = +(opt('hold') ?? 2), max = +(opt('max') || 500), cmd = a[0], read = f => { if (!f || !fs.existsSync(f)) { console.error('No file ' + (f || '(missing)')); process.exit(1) } return fs.readFileSync(f, 'utf8') };
  const done = (svg, bad, s) => { if (!out) { console.error('Say where: --out play.svg'); process.exit(1) } for (const b of [...bad, ...check(svg, max)]) { console.log('REFUSED ' + b); process.exitCode = 2 } fs.writeFileSync(out, svg); console.log(`Wrote ${out}: ${s} s, ${Math.round(Buffer.byteLength(svg) / 1024)} KB, plays by itself with no script. As an mp4: node scripts/svgplay.mjs film ${out} --out <folder>`) };
  if (cmd === 'test') await selfTest();
  else if (cmd === 'draw') { const t = read(a[1]); let S, w, h; if (/\.json$/i.test(a[1])) { const j = JSON.parse(t), col = Object.fromEntries((j.groups || []).map(g => [g.id, g.colour])); w = j.w; h = j.h; S = j.strokes.map(s => ({ d: dOf(s.points), len: s.len, width: s.width || j.width, stroke: j.mode === 'chalk' ? col[s.group] || '#1c1a17' : '#1c1a17' })) } else { if (/<script\b/i.test(t)) { console.error('The SVG holds a script; take it out first.'); process.exit(1) } const m = await measure(t, []); w = m.W; h = m.H; S = m.shapes }
    if (!S.length) { console.error('No lines to draw in ' + a[1]); process.exit(1) } const r = drawOn(S, { w, h, seconds, hold, loop }); done(r.svg, [], r.seconds) }
  else if (cmd === 'move') { const t = read(a[1]), M = JSON.parse(read(a[2])); if (/<script\b/i.test(t)) { console.error('The SVG holds a script; take it out first.'); process.exit(1) } const { findBrowser } = await import('./browser.mjs'), blind = M.every(m => m.at) && !findBrowser(); if (blind && /\btransform\s*[=:]/.test(t)) { console.error('The picture has transforms, and without a browser here the line cannot be put in the right place. Install Chrome or Edge, or flatten the transforms.'); process.exit(1) } const q = blind ? { mid: {}, lines: {} } : await measure(t, M), r = moveAll(t, M, q.mid, { loop, lines: q.lines }); done(r.svg, r.bad, r.seconds) }
  else if (cmd === 'film') { const t = read(a[1]), d = path.resolve(out || path.dirname(a[1])); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'film.html'), filmPage(t)); console.log(`Wrote ${path.join(d, 'film.html')}. Render: node scripts/render.mjs ${path.join(d, 'film.html')} play.mp4 --fps 30`) }
  else if (cmd === 'check') { const b = check(read(a[1]), max); for (const x of b) console.log('REFUSED ' + x); console.log(b.length ? `${b.length} to fix.` : 'Plays by itself, no script, nothing from outside.'); process.exitCode = b.length ? 2 : 0 }
  else { console.log('node scripts/svgplay.mjs draw <strokes.json|picture.svg> --out play.svg | move picture.svg moves.json --out play.svg | film play.svg --out <folder> | check play.svg | test'); process.exit(1) }
}
