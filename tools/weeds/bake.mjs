// Bakes a few WeedsJS plants into one small file the games can inline.
//   node tools/weeds/bake.mjs <WeedsJS checkout with three in node_modules>
import { writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
const src = resolve(process.argv[2] || '/home/user/maxliebscher/WeedsJS'), G = await import(src + '/src/geometry.js');
const PICK = { poppy: 'far', cornflower: 'mid', chamomile: 'mid', wildCarrot: 'far', mullein: 'far', yarrow: 'far', nettle: 'mid', woodFern: 'far', thistle: 'far', dryStems: 'mid', cattail: 'far', rush: 'far', reeds: 'far', dandelion: 'far', daisy: 'far' };
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), out = {}; let n = 0;
for (const [k, lod] of Object.entries(PICK)) {
  const d = G.getPlantData(k, { lod, seed: 3 }), { position: P, color: C, normal: N } = d.attributes, v = P.length / 3; let s = 0; for (const x of P) s = Math.max(s, Math.abs(x));
  const p = new Int16Array(v * 3), c = new Uint8Array(v * 3), q = new Int8Array(v * 3); for (let i = 0; i < v * 3; i++) { p[i] = Math.round(P[i] / s * 32767); c[i] = Math.round(Math.sqrt(Math.min(1, Math.max(0, C[i]))) * 255); q[i] = Math.round(N[i] * 127); }
  out[k] = { s: +s.toFixed(4), p: b64(p), c: b64(c), n: b64(q), i: b64(new Uint16Array(d.index)) }; n += d.index.length / 3; console.log(k, lod, v, 'points', d.index.length / 3, 'triangles', s.toFixed(2), 'm');
}
writeFileSync(new URL('./plants.js', import.meta.url), '// Plants from WeedsJS (MIT, github.com/maxliebscher/WeedsJS), baked by bake.mjs. s = size in metres, p = points, c = colour (square root), n = normals, i = triangles\nexport const PLANTS = ' + JSON.stringify(out) + ';\n'); console.log(n, 'triangles in all');
