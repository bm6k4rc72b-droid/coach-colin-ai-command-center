#!/usr/bin/env node
// Physics, measured where physics applies: optical flow (OpenCV, free and local) over every clip gives two signals an eye catches
// late on a dailies sheet. Melting: a surface that stretches or squeezes unevenly between two frames (the flow field's divergence
// spikes inside the picture, not at a cut). Pop-ins: pixels that change a lot while nothing moved there (a tool or a mark that
// appears from nowhere). Both are judged against the clip's own normal, so a steady zoom or a walking shot passes.
//   node scripts/physics.mjs clip.mp4|folder [--project <folder>] [--world camera|drawn] [--py <python>] [--fps 8] [--width 320]
//                           [--melt 3] [--pop 3] [--out file.json]
//       exit 2 on a pop-in over 4% of the frame; smaller unexplained changes and the worst stretching are pointed at with their times;
//       exit 1 when OpenCV is not installed (prints the install command, installs nothing).
//   node scripts/physics.mjs plan fall --height 3 [--thing ball|person|leaf|feather|paper|rain|snow|stone] [--world-g moon] [--fps 24]
//   node scripts/physics.mjs plan throw --speed 8 --angle 45 [--height 1.5]   |  jump --height 0.5  |  swing --length 2  |  slide --speed 4 --friction 0.4
//       before the shot is made: how long the move really takes, where the thing is on each frame, the moment it lands (for the sound),
//       and one line for the prompt or the animator. A fall that takes twice this long reads as floating. Idea from CUTEPKQ/NEWTON (MIT)
//   node scripts/physics.mjs test
// What is physics depends on what is being made: a wavy wall is a fault in a photoreal clip and the style in a painted or morphing
// one, a thing appearing on a cut is a cutout animation working. So the check judges only a world meant to behave like a camera's:
// --world camera, or --project whose project.json pipeline is ai, talk, film or footage, or whose Look line says photoreal, live
// action, footage or a video model, and does not name a drawn style. Anything else prints "not judged" and exits 0.
// Floating and a tool that never touches the surface are not measured here: no free model does that honestly yet. The dailies
// sheet stands for those. --melt and --pop are how many times the clip's own median a frame may spike (default 3).
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
if (pos[0] === 'test') { selfTest(); process.exit(0); }
if (pos[0] === 'plan') { const r = plan(pos[1], o); if (r.error) { console.error(r.error); process.exit(1); } console.log(r.text.join('\n')); if (o.out && o.out !== true) { fs.writeFileSync(String(o.out), JSON.stringify({ kind: r.kind, seconds: r.seconds, fps: r.fps, frames: r.frames }, null, 1)); console.log('Wrote ' + o.out); } process.exit(0); }
const [target] = pos; if (!target || !fs.existsSync(target)) { console.log('node scripts/physics.mjs clip.mp4|folder [--project folder] [--world camera|drawn] [--py python] [--fps 8] [--melt 3] [--pop 3]'); process.exit(1); }

// does physics apply to this world?
const DRAWN = /\b(drawn|drawing|cutouts?|stick[- ]figure|claymation|clay|pixel|painted|painting|animation|animated|cartoon|cel|flat|collage|sketch|ink|woodblock|print|diagram|motion graphics|kinetic|3d toon|low[- ]poly|stop[- ]motion|puppet)\b/i;
const CAMERA = /\b(photoreal(istic)?|realistic|live[- ]action|footage|filmed|video model|camera|phone|handheld|documentary|cinematic|film look)\b/i;
let world = o.world && o.world !== true ? String(o.world) : null, why = world ? `--world ${world}` : '';
if (!world && o.project && o.project !== true) {
  const d = String(o.project), read = f => { try { return fs.readFileSync(path.join(d, f), 'utf8'); } catch { return ''; } };
  let pipeline = ''; try { pipeline = JSON.parse(read('project.json')).pipeline || ''; } catch { }
  const look = (read('brief.md').match(/^\**Look:?\**:?\s*(.+)$/mi) || [])[1] || '';
  if (['ai', 'talk', 'film', 'footage'].includes(pipeline)) { world = 'camera'; why = `pipeline ${pipeline}`; }
  else if (CAMERA.test(look) && !DRAWN.test(look)) { world = 'camera'; why = 'the Look line: ' + look.slice(0, 60); }
  else if (DRAWN.test(look) || pipeline) { world = 'drawn'; why = pipeline ? `pipeline ${pipeline}` : 'the Look line: ' + look.slice(0, 60); }
}
if (!world) { world = 'camera'; why = 'no project or Look line given, so judged as a camera\'s world'; }
if (world !== 'camera') { console.log(`Physics: not judged, this style's motion is its own (${why}). The dailies sheet stands.`); process.exit(0); }

const py = (o.py && o.py !== true && String(o.py)) || process.env.ODYSSEUS_PY || 'python3';
const probe = spawnSync(py, ['-c', 'import cv2, numpy; print("ok")'], { encoding: 'utf8' });
if (probe.error || probe.status || !/ok/.test(probe.stdout)) { console.error(`OpenCV is not installed for ${py}. Free and local: ${py} -m pip install opencv-python-headless numpy\nAsk the maker before installing anything; --py names another Python, or set ODYSSEUS_PY.`); process.exit(1); }

const HELPER = `
import sys, json, cv2, numpy as np
path, fps, width = sys.argv[1], float(sys.argv[2]), int(sys.argv[3])
cap = cv2.VideoCapture(path); src = cap.get(cv2.CAP_PROP_FPS) or 25; n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
step = max(1, int(round(src / fps))); prev = None; lastmoving = None; rows = []; i = 0
while True:
    ok = cap.grab()
    if not ok: break
    if i % step == 0:
        ok, f = cap.retrieve()
        if not ok: break
        h0, w0 = f.shape[:2]; g = cv2.cvtColor(cv2.resize(f, (width, int(h0 * width / w0))), cv2.COLOR_BGR2GRAY)
        if prev is not None:
            diff = cv2.absdiff(g, prev).astype(np.float32); md = float(diff.mean())
            cut = md > 45  # a hard cut, not physics
            dissolve = (not cut) and md > 6 and float((diff > 10).mean()) > 0.6  # the whole picture fading: an edit, not physics
            flow = cv2.calcOpticalFlowFarneback(prev, g, None, 0.5, 3, 15, 3, 5, 1.2, 0)
            mag = np.hypot(flow[..., 0], flow[..., 1]); motion = float(mag.mean())
            fast = motion > 6  # a whip or a shove: the flow cannot be trusted at this speed on a small frame
            fx, fy = cv2.GaussianBlur(flow[..., 0], (0, 0), 3), cv2.GaussianBlur(flow[..., 1], (0, 0), 3)
            exx, exy1 = np.gradient(fx, axis=1), np.gradient(fx, axis=0); eyx, eyy = np.gradient(fy, axis=1), np.gradient(fy, axis=0)
            shear = exy1 + eyx  # symmetric strain only: a rotation (antisymmetric) is rigid and passes
            strain = np.sqrt((exx - np.median(exx)) ** 2 + (eyy - np.median(eyy)) ** 2 + 0.5 * (shear - np.median(shear)) ** 2)  # a steady zoom is uniform: taken out
            strain = cv2.medianBlur(np.clip(strain * 64, 0, 255).astype(np.uint8), 7).astype(np.float32) / 64  # thin lines at object edges go, area-wide warping stays
            # the quiet part of the frame: away from the hand, the tool, the person. An arm bends and mud spreads under a knife; a wall
            # or a dresser far from them has no business warping or changing, so both signals are judged there only.
            medmag = float(np.median(mag)); moving = (mag > max(3.0, 2.5 * medmag)).astype(np.uint8)
            moving = cv2.dilate(moving, np.ones((31, 31), np.uint8)); m = 8  # the frame edge is where new picture enters, not a melt
            both = np.maximum(moving, lastmoving) if lastmoving is not None else moving  # where the tool was a frame ago still counts: the patch it just left changes
            quiet = (both[m:-m, m:-m] == 0); qfrac = float(quiet.mean())
            melt = float(np.percentile(strain[m:-m, m:-m][quiet], 99)) if qfrac > 0.15 else 0.0
            # a pop-in is a change the flow cannot explain: warp the last frame by the flow and look at what is left over. Real motion
            # (a hand, a pan) leaves little; a thing that appeared from nowhere leaves itself. Judged away from where the tool was a frame ago.
            hh, ww = g.shape; ys, xs = np.mgrid[0:hh, 0:ww].astype(np.float32)
            warped = cv2.remap(prev, xs + flow[..., 0], ys + flow[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            left = cv2.absdiff(g, warped).astype(np.float32)
            wasquiet = (lastmoving[m:-m, m:-m] == 0) if lastmoving is not None else np.ones_like(quiet)
            mask = ((left[m:-m, m:-m] > 40) & wasquiet).astype(np.uint8)
            mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))  # thin occlusion edges go, a patch stays
            n_, _, stats, _ = cv2.connectedComponentsWithStats(mask, 8)
            pop = float(stats[1:, cv2.CC_STAT_AREA].max() / mask.size) if n_ > 1 else 0.0  # the biggest such blob: a thing, not flicker
            lastmoving = moving
            rows.append({'t': round(i / src, 2), 'melt': round(melt, 4), 'pop': round(pop, 4), 'cut': cut, 'dissolve': dissolve, 'fast': fast, 'motion': round(motion, 3), 'quiet': round(qfrac, 2)})
        prev = g
    i += 1
print(json.dumps({'fps': src, 'frames': n, 'rows': rows}))
`;
const clips = fs.statSync(target).isDirectory() ? fs.readdirSync(target).filter(f => /\.(mp4|mov|mkv|webm)$/i.test(f)).sort().map(f => path.join(target, f)) : [target];
const meltK = +(o.melt || 3), popK = +(o.pop || 3), fmt = t => `${Math.floor(t / 60)}:${String(t % 60 < 10 ? '0' : '')}${(t % 60).toFixed(1)}`;
const res = [], bad = [];
for (const c of clips) {
  const r = spawnSync(py, ['-c', HELPER, c, String(o.fps || 8), String(o.width || 320)], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status || !r.stdout.trim()) { console.error(`${path.basename(c)}: ${(r.stderr || '').trim().split('\n').pop()}`); process.exit(1); }
  const J = JSON.parse(r.stdout), rows = J.rows.filter(x => !x.cut && !x.dissolve && !x.fast);
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  const mMed = Math.max(med(rows.map(x => x.melt)), 0.03), pMed = Math.max(med(rows.map(x => x.pop)), 0.001); // floors: a still clip has no normal to compare with
  // melt is pointed at, never refused: hair and a face moving slowly stretch the flow as much as a wall reshaping does (checked on three
  // real reels). A pop-in is refused only when the unexplained patch is big (over 4% of the frame: a thing, not a flow slip; real reels
  // with no pop-in stayed under 3.5%); smaller ones are pointed at, as the first places to look on the dailies sheet.
  const melts = rows.filter(x => x.melt > meltK * mMed && x.melt > 0.12).sort((a, b) => b.melt - a.melt).slice(0, 3);
  const pops = rows.filter(x => x.pop > 0.04), small = rows.filter(x => x.pop <= 0.04 && x.pop > popK * pMed && x.pop > 0.01).sort((a, b) => b.pop - a.pop).slice(0, 3);
  const skipped = { dissolves: J.rows.filter(x => x.dissolve).map(x => x.t), fast: J.rows.filter(x => x.fast).map(x => x.t) };
  const one = { clip: path.basename(c), frames: J.rows.length, cuts: J.rows.filter(x => x.cut).length, ...skipped, meltMedian: +mMed.toFixed(4), popMedian: +pMed.toFixed(4), melts: melts.map(x => ({ t: x.t, melt: x.melt })), pops: pops.map(x => ({ t: x.t, pop: x.pop })), look: small.map(x => ({ t: x.t, pop: x.pop })) };
  res.push(one);
  if (skipped.dissolves.length) console.log(`note ${one.clip}: a dissolve at ${fmt(skipped.dissolves[0])}${skipped.dissolves.length > 1 ? ' and ' + (skipped.dissolves.length - 1) + ' more' : ''}: not physics, but the edit is hard cuts only`);
  if (skipped.fast.length) console.log(`note ${one.clip}: ${skipped.fast.length} frames too fast to judge (${fmt(skipped.fast[0])}${skipped.fast.length > 1 ? '…' : ''}): the dailies sheet stands there`);
  if (melts.length) console.log(`look ${one.clip}: the quiet part of the frame stretches most at ${melts.map(x => fmt(x.t)).join(', ')} (${(melts[0].melt / mMed).toFixed(1)}x this clip's normal): check those frames first for melting or warping`);
  if (small.length) console.log(`look ${one.clip}: something changed that the motion does not explain at ${small.map(x => fmt(x.t)).join(', ')} (up to ${(small[0].pop * 100).toFixed(1)}% of the frame): check those for a pop-in, a vanish or a surface changing on its own`);
  for (const x of pops) bad.push(`${one.clip} ${fmt(x.t)}: ${(x.pop * 100).toFixed(1)}% of the picture appeared or vanished with no motion to explain it, away from any tool or hand: a pop-in`);
}
for (const b of bad) console.log('REFUSED ' + b);
const out = o.out && o.out !== true ? String(o.out) : (clips.length > 1 || fs.statSync(target).isDirectory() ? path.join(target, 'physics.json') : target + '.physics.json');
fs.writeFileSync(out, JSON.stringify({ world, why, meltK, popK, clips: res, ran: new Date().toISOString() }, null, 1));
console.log(`Physics: ${clips.length} clips judged as a camera's world (${why}), ${bad.length ? bad.length + ' refused' : 'no melt and no pop-in found'}; floating and fake contact stay on the dailies sheet. Written: ${out}`);
process.exit(bad.length ? 2 : 0);

// ---- the move worked out before it is made: metres and seconds, small steps, air where air matters
function plan(kind, q) {
  const G = { earth: 9.81, moon: 1.62, mars: 3.71 }, VT = { ball: 0, stone: 0, person: 55, rain: 7, snow: 1.2, paper: 2, leaf: 1.5, feather: .8 }, n = (k, d) => q[k] === undefined || q[k] === true ? d : +q[k], g = G[q['world-g'] || 'earth'] ?? +q['world-g'], fps = n('fps', 24), thing = String(q.thing || 'ball'), dt = 1 / 2400, frames = [], r2 = x => Math.round(x * 100) / 100, text = [];
  if (!(g > 0) || !(fps > 0)) return { error: '--world-g is earth, moon, mars or a number; --fps is a number.' }; if (!(thing in VT)) return { error: '--thing is one of ' + Object.keys(VT).join(', ') + '.' };
  const vt = q['world-g'] === 'moon' ? 0 : VT[thing], end = (seconds, say, line) => { text.push(...say, 'Say it: ' + line, 'By frame at ' + fps + ' fps: ' + frames.filter((_, i, a) => i % Math.max(1, Math.round(a.length / 8)) === 0 || i === a.length - 1).map(f => f.f + ': ' + f.say).join(', ')); return { kind, seconds: r2(seconds), fps, frames: frames.map(({ say, ...f }) => f), text } };
  const go = (step, done) => { let t = 0, next = 0; for (let i = 0; i < 2400 * 120; i++) { if (t >= next / fps - 1e-9) { frames.push({ f: next, ...step.at(t) }); next++; } if (done(t)) return t; step.move(); t += dt; } return NaN; };
  if (kind === 'fall' || kind === 'throw' || kind === 'jump') {
    const up = kind === 'jump' ? Math.sqrt(2 * g * n('height', .5)) : 0, a = n('angle', 45) * Math.PI / 180, v0 = n('speed', 8), h0 = kind === 'jump' ? 0 : n('height', kind === 'fall' ? 2 : 1.5); let x = 0, y = h0, vx = kind === 'throw' ? v0 * Math.cos(a) : 0, vy = kind === 'throw' ? v0 * Math.sin(a) : up, top = y, tTop = 0, now = 0;
    if (!(h0 > 0 || up > 0)) return { error: 'Give --height in metres, more than 0.' };
    const T = go({ at: () => ({ x: r2(x), y: r2(Math.max(0, y)), say: (kind === 'throw' ? r2(x) + ' m along, ' : '') + r2(Math.max(0, y)) + ' m up' }), move: () => { const s = Math.hypot(vx, vy), k = vt ? g * s / (vt * vt) : 0; vx -= vx * k * dt; vy -= (g + vy * k) * dt; x += vx * dt; y += vy * dt; now += dt; if (y > top) { top = y; tTop = now; } } }, t => t > 0 && y <= 0), hit = Math.hypot(vx, vy);
    if (kind === 'fall') { const half = frames.find(f => f.y <= h0 / 2); return end(T, ['A ' + thing + ' falling ' + h0 + ' m lands after ' + r2(T) + ' s (frame ' + Math.round(T * fps) + ') at ' + r2(hit) + ' m a second. The sound goes there.', vt && vt < 10 ? 'Air holds it: it drifts down at a steady ' + vt + ' m a second, so it sways; it never speeds up like a stone.' : 'The top half takes ' + r2(half ? half.f / fps : T * .71) + ' s and the bottom half only ' + r2(T - (half ? half.f / fps : T * .71)) + ' s: it must speed up on screen.', 'Over ' + r2(T * 1.6) + ' s reads as floating; for slow motion, slow everything in the shot.'], 'the ' + thing + ' drops ' + h0 + ' m, slow at first and fastest at the ground, landing after ' + r2(T) + ' seconds'); }
    if (kind === 'jump') return end(T, ['A ' + n('height', .5) + ' m jump: ' + r2(T) + ' s in the air (frame ' + Math.round(T * fps) + '), top at ' + r2(tTop) + ' s. He hangs near the top: half the time is in the top quarter of the height.', 'Before it: knees bend for about 0.25 s. After it: knees give for about 0.2 s. A jump with neither looks pulled by a string.'], 'she bends her knees, jumps ' + n('height', .5) + ' m, is off the ground for ' + r2(T) + ' seconds and lands with her knees giving');
    return end(T, ['Thrown at ' + v0 + ' m a second, ' + n('angle', 45) + ' degrees: lands ' + r2(x) + ' m away after ' + r2(T) + ' s (frame ' + Math.round(T * fps) + '); highest point ' + r2(top) + ' m at ' + r2(tTop) + ' s.'], 'the ' + thing + ' flies in one arc, highest after ' + r2(tTop) + ' seconds, and lands ' + r2(x) + ' m away after ' + r2(T) + ' seconds');
  }
  if (kind === 'swing') { const L = n('length', 2), T = 2 * Math.PI * Math.sqrt(L / g) * (1 + (n('angle', 30) * Math.PI / 180) ** 2 / 16); if (!(L > 0)) return { error: 'Give --length in metres, more than 0.' }; for (let f = 0; f <= T * fps; f++) { const a = n('angle', 30) * Math.cos(2 * Math.PI * f / fps / T); frames.push({ f, a: r2(a), say: Math.round(a) + ' degrees' }); } return end(T, ['On a ' + L + ' m rope, there and back takes ' + r2(T) + ' s, whoever sits on it: fastest at the bottom, still for an instant at each end.'], 'it swings there and back in ' + r2(T) + ' seconds, fastest at the bottom, stopping for an instant at each end'); }
  if (kind === 'slide') { const v = n('speed', 4), m = n('friction', .4); if (!(v > 0 && m > 0)) return { error: 'Give --speed in metres a second and --friction (ice 0.05, wood 0.4, rubber 0.8).' }; const T = v / (m * g), at = t => v * t - m * g * t * t / 2; for (let f = 0; f <= T * fps; f++) frames.push({ f, x: r2(at(f / fps)), say: r2(at(f / fps)) + ' m' }); return end(T, ['Pushed at ' + v + ' m a second it slides ' + r2(at(T)) + ' m and stops after ' + r2(T) + ' s: it slows evenly from the first frame, three quarters of the way in the first half of the time.'], 'it slides ' + r2(at(T)) + ' m, slowing evenly, and stops after ' + r2(T) + ' seconds'); }
  return { error: 'plan what? fall, throw, jump, swing or slide. See the top of scripts/physics.mjs.' };
}
function selfTest() {
  let bad = 0; const T = (ok, n, got) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '\n     ' + JSON.stringify(got).slice(0, 300))); }, near = (a, b, e = .02) => Math.abs(a - b) <= e;
  T(near(plan('fall', { height: 5 }).seconds, 1.01), 'a 5 m fall takes 1.01 s', plan('fall', { height: 5 }).seconds); T(near(plan('fall', { height: 5, 'world-g': 'moon' }).seconds, 2.48), 'on the moon 2.48 s', plan('fall', { height: 5, 'world-g': 'moon' }).seconds);
  T(near(plan('fall', { height: 2, thing: 'feather' }).seconds, 2.55, .1), 'a feather drifts for about 2.5 s', plan('fall', { height: 2, thing: 'feather' }).seconds); T(near(plan('jump', { height: .5 }).seconds, .64), 'a half-metre jump is 0.64 s in the air', plan('jump', { height: .5 }).seconds);
  const t = plan('throw', { speed: 10, angle: 45, height: .001 }); T(near(t.frames.at(-1).x, 10.19, .5) && near(t.seconds, 1.44), 'a throw at 10 m a second lands 10.2 m away', t.frames.at(-1)); T(near(plan('swing', { length: 1, angle: 5 }).seconds, 2.01), 'a 1 m rope swings in 2 s', 0); T(near(plan('slide', { speed: 4, friction: .4 }).frames.at(-1).x, 2.04), 'a push at 4 m a second slides 2 m on wood', 0);
  const f = plan('fall', { height: 5, fps: 24 }).frames; T(f.length === 25 && f.every((x, i) => !i || x.y <= f[i - 1].y) && f[1].y - f[2].y < f[20].y - f[21].y, 'frame by frame it speeds up', f.length); T(/fall, throw/.test(plan('melt', {}).error) && /--height/.test(plan('fall', { height: 0 }).error), 'planted faults: an unknown move and no height are refused in words', 0);
  if (bad) { console.log('physics self-test: ' + bad + ' failed'); process.exit(1); } console.log('physics self-test: ok');
}
