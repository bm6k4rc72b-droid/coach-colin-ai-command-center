#!/usr/bin/env node
// A photo of a surface (wood, rust, plaster, fabric, ground) into a material you can put on anything: the photo's own light taken out,
// made to repeat with no seam, with the bumps and the roughness worked out from it. Free, on this computer, no AI and no Blender needed.
//   node scripts/texture.mjs make wall.jpg --out mat/ [--metres 1.2] [--size 1024] [--crop x,y,side] [--rough 0.75] [--bump 1] [--light dark-is-low|dark-is-high]
//        writes color.png, normal.png, rough.png, height.png; tiled.jpg (3 x 3, look at this one) and lit.jpg (light from the left, then
//        from the right: the bumps must stand out, not sink in); material.py (Blender: colour, contrast, bump, roughness and size stay
//        knobs) and material.js (three.js). --metres is how much real wall the photo's short side shows, so a brick comes out brick-sized.
//   node scripts/texture.mjs check mat/      the seam against the picture's own detail, leftover light, too flat; exit 2 on a fault
//   node scripts/texture.mjs test
// Shoot it flat on, in shade or on a dull day, filling the frame. What it cannot do: metal and glass (a photo holds their reflections, not
// their surface), bricks or planks shot at an angle, a real seam pattern that does not repeat inside the photo (--crop a whole number of bricks).
// Idea from VAST-AI-Research/ShaderAgent (idea only; that one asks a model to write the shader), the seam cut from the published image-quilting
// method (Efros and Freeman, 2001). Written fresh.
import './oops.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const lum = (px, i) => 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2], clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const midOf = a => { const s = Float64Array.from(a).sort(); return s.length ? s[s.length >> 1] : 0 };
export function readPic(f) {
  const p = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], { encoding: 'utf8' }), [w, h] = String(p.stdout).trim().split(',').map(Number);
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 30 }); if (p.error || r.error) throw Error('ffmpeg is needed to read the photo (guides/tools/ffmpeg.md)'); if (r.status) throw Error(`could not read ${path.basename(f)}: ${String(r.stderr).trim().split('\n').pop()}`);
  // a phone photo that is stored sideways comes out turned: trust the pixel count
  const n = r.stdout.length / 3, W = w * h === n ? w : 0; if (!W) throw Error(`${path.basename(f)} is a size ffmpeg and ffprobe do not agree on: save it again as a plain JPG or PNG`);
  return { w, h, px: Float32Array.from(r.stdout, v => v / 255) };
}
export function write(f, { w, h, px, ch = 3 }) {
  const b = Buffer.alloc(w * h * ch); for (let i = 0; i < b.length; i++) b[i] = Math.round(clamp(px[i]) * 255);
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', ch === 1 ? 'gray' : 'rgb24', '-s', `${w}x${h}`, '-i', '-', '-frames:v', '1', ...(/jpg$/.test(f) ? ['-q:v', '2'] : []), f], { input: b }); if (r.status) throw Error('ffmpeg could not write ' + path.basename(f) + ': ' + String(r.stderr).trim().split('\n').pop());
}
// three box blurs, one after the other: as good as a gaussian and the same cost at any size. wrap: the picture repeats
export function blur(a, w, h, r, wrap = true) {
  r = Math.max(1, Math.round(r)); let A = Float32Array.from(a), B = new Float32Array(w * h); const at = (i, n) => wrap ? ((i % n) + n) % n : i < 0 ? 0 : i >= n ? n - 1 : i, k = 1 / (2 * r + 1);
  for (let t = 0; t < 3; t++) {
    for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x <= r; x++) s += A[y * w + at(x, w)]; for (let x = 0; x < w; x++) { B[y * w + x] = s * k; s += A[y * w + at(x + r + 1, w)] - A[y * w + at(x - r, w)] } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += B[at(y, h) * w + x]; for (let y = 0; y < h; y++) { A[y * w + x] = s * k; s += B[at(y + r + 1, h) * w + x] - B[at(y - r, h) * w + x] } }
  } return A;
}
const grey = P => { const g = new Float32Array(P.w * P.h); for (let i = 0; i < g.length; i++) g[i] = lum(P.px, i * 3); return g };
// how much brighter one part of the picture is than another, on the large scale (0 even, 0.5 one side twice the other)
export function unevenness(P) { const g = grey(P), n = 4, m = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let y = (j * P.h / n) | 0; y < ((j + 1) * P.h / n | 0); y++) for (let x = (i * P.w / n) | 0; x < ((i + 1) * P.w / n | 0); x++) { s += g[y * P.w + x]; c++ } m.push(s / c) } const a = m.reduce((s, v) => s + v, 0) / m.length; return a ? Math.sqrt(m.reduce((s, v) => s + (v - a) ** 2, 0) / m.length) / a * 2 : 0 }
// the light on the photo is its large slow part, in each colour on its own (shade is bluer than sun): divide it out, keep the average
export function flatten(P) { const px = new Float32Array(P.px.length), a = new Float32Array(P.w * P.h); for (let c = 0; c < 3; c++) { let m = 0; for (let i = 0; i < a.length; i++) m += a[i] = P.px[i * 3 + c]; m /= a.length; const big = blur(a, P.w, P.h, Math.min(P.w, P.h) / 9, false); for (let i = 0; i < a.length; i++) px[i * 3 + c] = clamp(a[i] * Math.min(3, m / Math.max(0.02, big[i]))) } return { ...P, px } }
// the far edge laid over the near one and cut along the line where the two differ least, both ways
export function seamless(P) {
  const turn = ({ w, h, px }) => { const q = new Float32Array(px.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) q[(x * h + y) * 3 + c] = px[(y * w + x) * 3 + c]; return { w: h, h: w, px: q } };
  const side = ({ w, h, px }) => { const o = Math.round(w / 6), W = w - o, E = new Float32Array(o * h), at = (x, y, c) => px[(y * w + x) * 3 + c];
    for (let y = 0; y < h; y++) for (let x = 0; x < o; x++) { let d = 0; for (let c = 0; c < 3; c++) d += (at(x, y, c) - at(x + W, y, c)) ** 2; E[y * o + x] = d }
    // the cheapest line from top to bottom, ending where it began so the other way repeats too
    const cut = new Int32Array(h), run = from => { const C = new Float32Array(o * h).fill(1e9), B = new Int8Array(o * h); for (let x = 0; x < o; x++) C[x] = E[x] + (from === undefined ? 0 : Math.abs(x - from) * 0.02); for (let y = 1; y < h; y++) for (let x = 2; x < o - 2; x++) { let b = 0; for (const d of [-1, 1]) if (C[(y - 1) * o + x + d] < C[(y - 1) * o + x + b]) b = d; C[y * o + x] = E[y * o + x] + C[(y - 1) * o + x + b]; B[y * o + x] = b } let e = o >> 1; for (let x = 2; x < o - 2; x++) if (C[(h - 1) * o + x] + (from === undefined ? 0 : Math.abs(x - from) * 0.02) < C[(h - 1) * o + e] + (from === undefined ? 0 : Math.abs(e - from) * 0.02)) e = x; for (let y = h - 1; y >= 0; y--) { cut[y] = e; e += B[y * o + e] } };
    run(); run(cut[h >> 1]);
    const q = new Float32Array(W * h * 3), f = Math.max(2, Math.round(w / 170)); for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) { const k = x >= o ? 1 : clamp((x - cut[y]) / f * 0.5 + 0.5); for (let c = 0; c < 3; c++) q[(y * W + x) * 3 + c] = k >= 1 ? at(x, y, c) : at(x + W, y, c) * (1 - k) + at(x, y, c) * k } return { w: W, h, px: q } };
  return turn(side(turn(side(P))));
}
// the step across the edge where it repeats, against the steps inside the picture (1 = no seam)
export function seamOf(P) { const g = grey(P), { w, h } = P, sm = blur(g, w, h, 1), step = (a, b) => Math.abs(sm[a] - sm[b]), inX = [], inY = [], eX = [], eY = [];
  // (blurring with wrap would hide the edge, so the raw step is used there and compared with raw steps)
  for (let y = 0; y < h; y++) { eX.push(Math.abs(g[y * w] - g[y * w + w - 1])); for (let x = 8; x < w - 8; x += 7) inX.push(Math.abs(g[y * w + x] - g[y * w + x + 1])) } for (let x = 0; x < w; x++) { eY.push(Math.abs(g[x] - g[(h - 1) * w + x])); for (let y = 8; y < h - 8; y += 7) inY.push(Math.abs(g[y * w + x] - g[(y + 1) * w + x])) }
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length, x = mean(eX) / Math.max(1e-3, mean(inX)), y = mean(eY) / Math.max(1e-3, mean(inY)); return { ratio: Math.max(x, y), x, y } }
export function normals(H, w, h, strength) { const n = new Float32Array(w * h * 3), at = (x, y) => H[((y + h) % h) * w + (x + w) % w]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 3; n[i] = -dx / l * 0.5 + 0.5; n[i + 1] = dy / l * 0.5 + 0.5; n[i + 2] = 1 / l * 0.5 + 0.5 } return n }
const num = (o, k, d, lo, hi) => { const v = o[k] === undefined ? d : +o[k]; if (!Number.isFinite(v) || v < lo || v > hi) throw Error(`--${k} is a number from ${lo} to ${hi}`); return v };

export function make(file, out, o = {}) {
  const metres = num(o, 'metres', 1, 0.01, 100), size = num(o, 'size', 1024, 128, 4096), rough = num(o, 'rough', 0.75, 0, 1), bump = num(o, 'bump', 1, 0, 8), light = o.light || 'dark-is-low'; if (!/^dark-is-(low|high)$/.test(light)) throw Error('--light is dark-is-low (cracks, most surfaces) or dark-is-high (dark grain that stands up)');
  let P = readPic(file); const short = Math.min(P.w, P.h); let [cx, cy, cs] = o.crop ? String(o.crop).split(',').map(Number) : [(P.w - short) >> 1, (P.h - short) >> 1, short]; if (![cx, cy, cs].every(Number.isInteger) || cx < 0 || cy < 0 || cs < 64 || cx + cs > P.w || cy + cs > P.h) throw Error(`--crop is x,y,side in pixels inside the ${P.w} x ${P.h} photo, 64 or more a side`);
  const N = Math.min(cs, Math.round(size * 1.2)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-tex-')), sq = path.join(tmp, 's.png'); try { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vf', `crop=${cs}:${cs}:${cx}:${cy},scale=${N}:${N}:flags=area`, '-frames:v', '1', sq], { encoding: 'utf8' }); if (r.status) throw Error('ffmpeg: ' + String(r.stderr).trim().split('\n').pop()); P = readPic(sq) } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  const g0 = grey(P), m0 = g0.reduce((s, v) => s + v, 0) / g0.length; if (Math.sqrt(g0.reduce((s, v) => s + (v - m0) ** 2, 0) / g0.length) < 0.006) throw Error('the photo is one flat colour: there is no surface in it to read');
  const was = unevenness(P), S = seamless(flatten(P)), { w, h } = S, g = grey(S);
  // bumps: the small and middle detail of the brightness, the spread set so that --bump 1 looks the same on a pale wall and on dark bark
  const fine = blur(g, w, h, 1), wide = blur(g, w, h, w / 24), d = new Float32Array(w * h); for (let i = 0; i < d.length; i++) d[i] = (fine[i] - wide[i]) * (light === 'dark-is-high' ? -1 : 1); const s = 1 / (4 * Math.max(0.004, midOf(d.map(Math.abs)))), H = d.map(v => clamp(0.5 + v * s * 0.5)), R = H.map(v => clamp(rough + (0.5 - v) * 0.25));
  const n = normals(H, w, h, bump * w / 512 * 3); fs.mkdirSync(out, { recursive: true }); const F = f => path.join(out, f), M = metres * w / N;
  write(F('color.png'), S); write(F('normal.png'), { w, h, px: n }); write(F('rough.png'), { w, h, px: R, ch: 1 }); write(F('height.png'), { w, h, px: H, ch: 1 });
  const t = Math.min(1, 480 / w), tw = Math.round(w * t) * 3; spawnSync('ffmpeg', ['-v', 'error', '-y', '-loop', '1', '-i', F('color.png'), '-frames:v', '1', '-vf', `scale=${tw / 3}:-1:flags=area,tile=3x3`, '-q:v', '2', F('tiled.jpg')]);
  const lit = new Float32Array(w * 2 * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w * 2; x++) { const i = (y * w + x % w) * 3, k = x < w ? -1 : 1, nx = n[i] * 2 - 1, ny = n[i + 1] * 2 - 1, nz = n[i + 2] * 2 - 1, sh = 0.18 + 1.1 * Math.max(0, nx * 0.72 * k + ny * 0.25 + nz * 0.62); for (let c = 0; c < 3; c++) lit[(y * w * 2 + x) * 3 + c] = S.px[i + c] * sh } write(F('lit.jpg'), { w: w * 2, h, px: lit });
  const name = path.basename(path.resolve(out)).replace(/[^\w-]+/g, '_'), dir = path.resolve(out).replace(/\\/g, '/');
  fs.writeFileSync(F('material.py'), `# "${name}", written by Odysseus scripts/texture.mjs. In Blender: Scripting, Open, Run; then pick the material on any object.
import bpy, os
D = ${JSON.stringify(dir)}
m = bpy.data.materials.get(${JSON.stringify(name)}) or bpy.data.materials.new(${JSON.stringify(name)})
m.use_nodes = True
t = m.node_tree; t.nodes.clear(); N = t.nodes.new; L = t.links.new
def put(kind, x, y, label=None):
    n = N(kind); n.location = (x, y)
    if label: n.label = label
    return n
def pic(f, x, y, numbers):
    n = put('ShaderNodeTexImage', x, y, f); n.image = bpy.data.images.load(os.path.join(D, f), check_existing=True)
    if numbers: n.image.colorspace_settings.name = 'Non-Color'
    n.projection = 'BOX'; n.projection_blend = 0.2   # goes round corners with no unwrapping
    return n
out = put('ShaderNodeOutputMaterial', 900, 0); b = put('ShaderNodeBsdfPrincipled', 600, 0)
co = put('ShaderNodeTexCoord', -900, 0); mp = put('ShaderNodeMapping', -700, 0, 'SIZE: 1 / metres before it repeats')
mp.inputs['Scale'].default_value = (${(1 / M).toFixed(4)},) * 3
col = pic('color.png', -400, 300, False); ro = pic('rough.png', -400, 0, True); no = pic('normal.png', -400, -300, True)
hs = put('ShaderNodeHueSaturation', 0, 300, 'COLOUR'); bc = put('ShaderNodeBrightContrast', 200, 300, 'CONTRAST')
rr = put('ShaderNodeMapRange', 0, 0, 'ROUGHNESS: To Min, To Max'); nm = put('ShaderNodeNormalMap', 0, -300, 'BUMP'); nm.inputs['Strength'].default_value = 1.0
L(co.outputs['Object'], mp.inputs['Vector'])
for n in (col, ro, no): L(mp.outputs['Vector'], n.inputs['Vector'])
L(col.outputs['Color'], hs.inputs['Color']); L(hs.outputs['Color'], bc.inputs['Color']); L(bc.outputs['Color'], b.inputs['Base Color'])
L(ro.outputs['Color'], rr.inputs['Value']); L(rr.outputs['Result'], b.inputs['Roughness'])
L(no.outputs['Color'], nm.inputs['Color']); L(nm.outputs['Normal'], b.inputs['Normal']); L(b.outputs['BSDF'], out.inputs['Surface'])
o = bpy.context.object
if o and o.type == 'MESH' and o.select_get():
    o.data.materials.clear(); o.data.materials.append(m)
print('material ready: ${name}, repeats every ${M.toFixed(3)} m (apply the object\\'s scale first, Ctrl+A)')
`);
  fs.writeFileSync(F('material.js'), `// "${name}" for three.js, written by Odysseus scripts/texture.mjs. metres: the real width and height of the face it goes on\nexport function ${name.replace(/^(\d)/, '_$1').replace(/-/g, '_')}(THREE, at = './', metres = [1, 1]) {\n  const L = new THREE.TextureLoader(), T = (f, colour) => { const t = L.load(at + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(metres[0] / ${M.toFixed(4)}, metres[1] / ${M.toFixed(4)}); t.anisotropy = 8; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t };\n  return new THREE.MeshStandardMaterial({ map: T('color.png', true), normalMap: T('normal.png'), roughnessMap: T('rough.png'), roughness: 1, metalness: 0 });\n}\n`);
  return { w, h, metres: M, was, now: unevenness(S), seam: seamOf(S) };
}
export function check(dir) {
  const bad = [], P = readPic(path.join(dir, 'color.png')), s = seamOf(P), u = unevenness(P), g = grey(P), m = g.reduce((a, v) => a + v, 0) / g.length, sd = Math.sqrt(g.reduce((a, v) => a + (v - m) ** 2, 0) / g.length);
  if (s.ratio > 1.5) bad.push(`a seam shows where it repeats (the step there is ${s.ratio.toFixed(1)} times the picture's own): crop a part with no single big shape at the edge, or a whole number of bricks or planks`);
  if (u > 0.15) bad.push(`light from the photo is still in it (${(u * 100).toFixed(0)} % uneven): every copy will look lit from its own side; shoot in shade, or crop the even part`);
  if (sd < 0.01) bad.push('it is almost one flat colour: nothing for the light to catch'); if (P.w < 512) bad.push(`only ${P.w} px wide: soft on anything near the camera`.replace(/^/, P.w < 200 ? '' : 'NOTE ')); return bad.filter(x => !x.startsWith('NOTE'));
}

function selfTest() {
  let bad = 0; const T = (c, m) => { if (!c) { bad++; console.error('FAIL texture: ' + m) } };
  // a made surface: blotches and grain, lit from the left like a real photo
  const N = 256, rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7), g = Float32Array.from({ length: N * N }, rnd), soft = blur(g, N, N, 5, false), fine = blur(g, N, N, 1, false);
  const photo = { w: N, h: N, px: Float32Array.from({ length: N * N * 3 }, (_, i) => { const p = i / 3 | 0, x = p % N, v = 0.5 + (soft[p] - 0.5) * 3 + (fine[p] - 0.5) * 0.9; return Math.max(0, Math.min(1, v * (1.25 - x / N * 0.8) * [1, 0.8, 0.6][i % 3])) }) };
  const L0 = unevenness(photo), F = flatten(photo), L1 = unevenness(F); T(L0 > 0.25 && L1 < 0.08, `the photo's own light is taken out (${L0.toFixed(2)} to ${L1.toFixed(2)})`);
  const S = seamless(F); T(seamOf(S).ratio < 1.35, 'it repeats with no seam: ' + JSON.stringify(seamOf(S))); T(seamOf(photo).ratio > 1.6, 'planted fault: the photo as it is has a seam, and it is seen: ' + JSON.stringify(seamOf(photo)));
  T(S.w < N && S.w > N * 0.7, 'little of the photo is lost');
  // a bump that is known: a round hill, lit side facing left
  const hill = new Float32Array(64 * 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) hill[y * 64 + x] = Math.max(0, 1 - Math.hypot(x - 32, y - 32) / 20); const n = normals(hill, 64, 64, 4), at = (x, y, c) => n[(y * 64 + x) * 3 + c];
  T(at(20, 32, 0) < 0.45 && at(44, 32, 0) > 0.55, 'the left side of a hill leans left'); T(at(32, 20, 1) > 0.55 && at(32, 44, 1) < 0.45, 'its far side leans up (the way Blender and three.js read it)'); T(Math.abs(at(2, 2, 0) - 0.5) < 0.01 && at(2, 2, 2) > 0.99, 'flat ground is flat');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'odysseus-texture-'));
  try {
    if (spawnSync('ffmpeg', ['-version']).status === 0) {
      write(path.join(tmp, 'p.png'), photo); const r = make(path.join(tmp, 'p.png'), path.join(tmp, 'mat'), { metres: 1, size: 256 });
      T(['color.png', 'normal.png', 'rough.png', 'height.png', 'tiled.jpg', 'lit.jpg', 'material.py', 'material.js'].every(f => fs.existsSync(path.join(tmp, 'mat', f))), 'every file is written'); T(!check(path.join(tmp, 'mat')).length, 'a good one passes: ' + check(path.join(tmp, 'mat')).join('; '));
      T(Math.abs(r.metres - r.w / N) < 0.02, 'the size follows what the seam took: ' + r.metres); T(/Non-Color/.test(fs.readFileSync(path.join(tmp, 'mat', 'material.py'), 'utf8')), 'the bump picture is read as numbers, not colour');
      write(path.join(tmp, 'mat', 'color.png'), photo); T(/seam/.test(check(path.join(tmp, 'mat')).join()) && /light/.test(check(path.join(tmp, 'mat')).join()), 'planted fault: the raw photo put in as the colour is refused for its seam and its light');
      write(path.join(tmp, 'flat.png'), { w: 256, h: 256, px: new Float32Array(256 * 256 * 3).fill(0.5) }); let e = ''; try { make(path.join(tmp, 'flat.png'), path.join(tmp, 'm2'), {}) } catch (x) { e = x.message } T(/one flat colour/.test(e), 'a photo with nothing in it is refused: ' + e);
    } else console.log('texture self-test: no ffmpeg, so only the sums were tried');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  console.log(bad ? `texture self-test: ${bad} FAILED` : 'texture self-test: ok'); process.exit(bad ? 1 : 0);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const argv = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]);
  const [cmd, f] = pos;
  if (cmd === 'test') selfTest();
  else if (cmd === 'make' && f && fs.existsSync(f)) {
    const out = o.out || f.replace(/\.\w+$/, '') + '-material', r = make(f, out, o), b = check(out);
    console.log(`Wrote ${out}: ${r.w} x ${r.h}, repeats every ${r.metres.toFixed(2)} m, seam ${r.seam.ratio.toFixed(2)} (1 is no seam), light in the photo ${(r.was * 100).toFixed(0)} % uneven, now ${(r.now * 100).toFixed(0)} %.`);
    for (const x of b) { console.log('REFUSED ' + x); process.exitCode = 2 } if (!b.length) console.log('Look at tiled.jpg (a blotch that shouts repeats nine times: --crop round it) and lit.jpg (bumps that sink in: --light dark-is-high).');
  } else if (cmd === 'check' && f && fs.existsSync(path.join(f, 'color.png'))) { const b = check(f); for (const x of b) console.log('REFUSED ' + x); console.log(b.length ? `${b.length} to fix` : 'Repeats with no seam, evenly lit, not flat.'); process.exit(b.length ? 2 : 0) }
  else { console.log('node scripts/texture.mjs make photo.jpg --out mat/ [--metres 1.2] [--size 1024] [--crop x,y,side] [--rough 0.75] [--bump 1] | check mat/ | test'); process.exit(1) }
}
