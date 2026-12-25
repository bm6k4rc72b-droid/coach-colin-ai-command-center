#!/usr/bin/env node
// Ready backgrounds, made in our own code: perfect-loop shader backgrounds for code films, and tile backgrounds grown from
// one small sample picture. Free: no AI, no credits, no installs.
//   node scripts/bgloop.mjs looks
//        lists the looks (one line each) and the named palettes.
//   node scripts/bgloop.mjs make <look> --out <folder> [--seconds 8] [--size 1080x1920] [--palette "#hex,#hex,#hex"|<name>] [--seed 1]
//        writes <folder>/film.html: one WebGL fragment shader on a page that keeps the film contract
//        (window.film = { seconds, ready, draw(t) }), so render.mjs records it like any film; prints the render command.
//        Every look loops perfectly: the shader sees time only as cos and sin of whole multiples of the phase
//        2*pi*t/seconds (circles in noise space), so the frame at t = seconds is frame 0 and the MP4 repeats with no seam.
//        --palette: 2 to 5 colours (the chosen style's colours) or a named palette; colours are sorted dark to light.
//        Each look has its own default palette; none is a purple to blue gradient (guides/no-slop.md), and a palette
//        that is one gets a warning. --seed moves the noise, so two backgrounds of the same look differ.
//   node scripts/bgloop.mjs tiles <sample.png> --out <file.png> [--size 512x512] [--n 3] [--seed 1] [--wrap yes] [--tries 10]
//        Wave Function Collapse, overlapping model: learns every n x n pattern of the sample (read as a repeating tile)
//        and grows a larger picture in which every n x n window is one of them, so it has the sample's local look and
//        only its colours. --wrap yes makes the result tile seamlessly (its edges meet as neighbours). A contradiction
//        first rolls back to the last snapshot and chooses again (bounded), then restarts with the next seed, up to
//        --tries times, then stops with one line. Same seed, same file. --n 3 suits most samples; a larger --n on a small
//        sample mostly copies the sample, a shape taller or wider than --n comes back stretched or cut.
//   node scripts/bgloop.mjs test        self-check (no network, no ffmpeg; the browser check runs if a browser starts, else skips)
// Built from (ideas, our own code): Leonxlnx/lumenshaders (MIT), its perfect-loop chrome, silk and aura modes;
// enonforetsam/fluid (MIT), dependency-free WebGL backgrounds; noisefactorllc/noisemaker (MIT), composable shader effects
// (warp, grain, palette ramps); mxgmn/WaveFunctionCollapse (licence unclear, so the idea only), the overlapping model.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { encodePng, decodePng } from './terrain.mjs';

class Refuse extends Error { constructor(m, exit = 1) { super(m); this.exit = exit } }
const fail = m => { throw new Refuse(m) };

// ---------- the loop: the only way time reaches a shader ----------
// cos and sin of 1, 2, 3 and 4 times the phase. (t / seconds) % 1 makes t = seconds land on exactly phase 0.
export function loopUniforms(t, seconds) {
  const f = ((t / seconds) % 1 + 1) % 1, ph = 2 * Math.PI * f, o = [];
  for (let k = 1; k <= 4; k++) o.push(Math.cos(k * ph), Math.sin(k * ph));
  return o;
}

// ---------- palettes ----------
export const PALETTES = {
  sand: ['#f1e9dc', '#d8b08c', '#a86b4a', '#3b2f2a'],
  ember: ['#17120f', '#4a1f14', '#b5492a', '#e9b27c', '#f6ead8'],
  sea: ['#0e2329', '#1d4d55', '#5f9a91', '#d9d2bf'],
  slate: ['#121417', '#33383f', '#7d858f', '#d8d5cf'],
  moss: ['#1d2318', '#46553a', '#a3a77a', '#ece6cf'],
  chalk: ['#2b2a28', '#8f8a80', '#cfc9bd', '#efece6'],
};
const hex = s => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s.trim()); if (!m) return null; let h = m[1]; if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255) };
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const hsv = ([r, g, b]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, mx ? d / mx : 0, mx] };
export function parsePalette(p, look) {
  const list = !p ? PALETTES[LOOKS[look].palette] : PALETTES[p] || String(p).split(',');
  if (list.length < 2 || list.length > 5) fail(`palette: give 2 to 5 colours like "#1d2318,#a3a77a,#ece6cf", or a name (${Object.keys(PALETTES).join(', ')})`);
  const cols = list.map(s => hex(s) || fail(`palette: "${s.trim()}" is not a colour; use #rrggbb`));
  const strong = cols.map(hsv).filter(([, s, v]) => s > 0.35 && v > 0.25);
  const slop = strong.some(([h]) => h >= 255 && h <= 300) && strong.some(([h]) => h >= 195 && h < 255);
  return { cols: cols.sort((a, b) => lum(a) - lum(b)), hexes: list.map(s => s.trim().toLowerCase()), slop };
}

// ---------- the shaders ----------
const COMMON = `precision highp float;
uniform vec2 u_res; uniform vec4 u_loopA; uniform vec4 u_loopB; uniform float u_seed; uniform vec3 u_pal[5]; uniform float u_np;
vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx)*2.-1.; }
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float gn(vec3 p){ vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
  float a=dot(h3(i),f), b=dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)), c=dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)), d=dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0));
  float e=dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)), g=dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)), h=dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)), k=dot(h3(i+1.),f-1.);
  return mix(mix(mix(a,b,u.x),mix(c,d,u.x),u.y),mix(mix(e,g,u.x),mix(h,k,u.x),u.y),u.z); }
// a point on a closed circle in noise space: cs = (cos k*phase, sin k*phase), r = the circle's radius
vec3 lp(vec2 p, vec2 cs, float r){ return vec3(p + r*cs, u_seed + r*(cs.x - cs.y)*.7); }
// (cos(k*phase + a), sin(k*phase + a)) from (cos k*phase, sin k*phase): still whole cycles
vec2 rot(vec2 cs, float a){ float c=cos(a), s=sin(a); return vec2(cs.x*c - cs.y*s, cs.y*c + cs.x*s); }
float fbm(vec2 p, vec2 cs, float r){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*gn(lp(p, rot(cs, float(i)*1.7), r)); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return v; }
// two octaves only: smooth, broad shapes (folds, metal swells)
float sn(vec2 p, vec2 cs, float r){ return .65*gn(lp(p, cs, r)) + .35*gn(lp(mat2(1.6,1.2,-1.2,1.6)*p+3.1, rot(cs, 1.7), r)); }
// the palette, dark (0) to light (1)
vec3 ramp(float x){ x=clamp(x,0.,1.)*(u_np-1.); vec3 c=u_pal[0]; for(int i=1;i<5;i++){ if(float(i)<u_np) c=mix(c,u_pal[i],smoothstep(0.,1.,clamp(x-float(i-1),0.,1.))); } return c; }
// film grain that changes every frame and still loops
float grain(){ return h1(gl_FragCoord.xy + floor(fract(u_loopA.xy*91.37 + u_loopB.zw*17.1)*517.)) - .5; }
vec2 UV(){ return (gl_FragCoord.xy - .5*u_res)/min(u_res.x,u_res.y); }
`;
export const LOOKS = {
  aura: { palette: 'sand', line: 'soft drifting colour fields on the lightest colour, warped by slow noise, fine grain', frag: `
void main(){ vec2 uv=UV();
  uv += .22*vec2(fbm(uv*1.1, u_loopA.xy, .35), fbm(uv*1.1+7.3, rot(u_loopA.zw,1.), .35));
  vec3 col = ramp(1.);
  for(int i=0;i<4;i++){ float fi=float(i); if(fi < u_np-1.){
    vec2 c = vec2(cos(fi*2.4+.6), sin(fi*2.4+.6))*.3 + .2*rot(u_loopA.xy, fi*1.9)*vec2(1.,.8) + .07*rot(u_loopA.zw, fi*.7+1.);
    float d = length((uv-c)*vec2(1.,1.15)), m = exp(-d*d/(.10+.035*fi));
    col = mix(col, ramp(fi/(u_np-1.)), m*.88); } }
  gl_FragColor = vec4(col + grain()*.035, 1.); }` },
  silk: { palette: 'ember', line: 'flowing folds of cloth lit from the top left, a soft sheen on each ridge', frag: `
float H(vec2 p){ vec2 q = p + .7*vec2(sn(p*.45, u_loopA.xy, .3), sn(p*.45+3.1, rot(u_loopA.xy,2.), .3));
  return sin(q.y*3.1 + q.x*.9 + 1.2*sn(q*.35+9., u_loopA.zw, .22)) + .35*sin(q.y*5.3 - q.x*1.4 + 2.); }
void main(){ float s=1.3, e=1.5*s/min(u_res.x,u_res.y); vec2 uv=UV()*s;
  float h=H(uv), hx=H(uv+vec2(e,0.)), hy=H(uv+vec2(0.,e));
  vec3 n=normalize(vec3((h-hx)/e*.22,(h-hy)/e*.22,1.)), L=normalize(vec3(-.55,.65,.5));
  float dif=clamp(dot(n,L),0.,1.), spec=pow(clamp(dot(n,normalize(L+vec3(0,0,1))),0.,1.),40.);
  vec3 col = ramp(.05+.8*dif*dif) + spec*.25*ramp(1.);
  gl_FragColor = vec4(col + grain()*.025, 1.); }` },
  chrome: { palette: 'slate', line: 'liquid metal: a rippling surface reflecting a plain horizon in the palette', frag: `
float Hc(vec2 p){ vec2 q=p+.5*vec2(sn(p*.6,u_loopA.xy,.3), sn(p*.6+5.,rot(u_loopA.zw,1.3),.3)); return sn(q*.9+2., rot(u_loopA.xy,.4), .25); }
void main(){ float s=1., e=2.*s/min(u_res.x,u_res.y); vec2 uv=UV()*s;
  float h=Hc(uv), hx=Hc(uv+vec2(e,0.)), hy=Hc(uv+vec2(0.,e));
  vec3 n=normalize(vec3((h-hx)/e*1.6,(h-hy)/e*1.6,1.)), r=reflect(vec3(0,0,-1),n);
  float hor=smoothstep(-.05,.05, r.y + .12*sin(r.x*2.5));
  float v=mix(.32-.25*clamp(-r.y,0.,1.), .62+.38*r.y, hor);
  v += .45*pow(clamp(dot(r,normalize(vec3(.35,.7,.6))),0.,1.),60.);
  v *= .75+.25*n.z;
  gl_FragColor = vec4(ramp(v) + grain()*.02, 1.); }` },
  grain: { palette: 'sea', line: 'a grain gradient: the palette as one slow, turning gradient under heavy film grain', frag: `
void main(){ vec2 uv=UV(); float a=.6+.25*u_loopA.y+.1*u_loopB.x; vec2 dir=vec2(cos(a),sin(a));
  float x = dot(uv,dir)*.85 + .5 + .2*fbm(uv*.9, u_loopA.xy, .3) + .05*u_loopA.x;
  gl_FragColor = vec4(ramp(x) + grain()*.11, 1.); }` },
  flow: { palette: 'moss', line: 'flow noise: noise warped by noise twice (marbled currents), mapped onto the palette', frag: `
void main(){ vec2 p=UV()*1.6;
  vec2 q=vec2(fbm(p,u_loopA.xy,.25), fbm(p+vec2(5.2,1.3),rot(u_loopA.xy,1.),.25));
  vec2 r=vec2(fbm(p+3.*q+vec2(1.7,9.2),u_loopA.zw,.2), fbm(p+3.*q+vec2(8.3,2.8),rot(u_loopA.zw,2.),.2));
  float v=fbm(p+3.*r, rot(u_loopB.xy,.5), .15);
  gl_FragColor = vec4(ramp(.5+v*1.8) + grain()*.03, 1.); }` },
};

export function page(look, { seconds = 8, w = 1080, h = 1920, palette, seed = 1 } = {}) {
  if (!LOOKS[look]) fail(`unknown look "${look}"; the looks are ${Object.keys(LOOKS).join(', ')}`);
  const pal = parsePalette(palette, look), flat = []; for (let i = 0; i < 5; i++) flat.push(...(pal.cols[i] || pal.cols.at(-1)).map(v => +v.toFixed(4)));
  const frag = COMMON + LOOKS[look].frag, sd = +((seed * 7.31) % 97).toFixed(3);
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>bgloop ${look}</title>
<style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block}</style></head><body>
<canvas id="c" width="${w}" height="${h}" style="width:${w}px;height:${h}px"></canvas>
<!-- bgloop ${look}, palette ${pal.hexes.join(',')}, seed ${seed}: a perfect loop, frame 0 = the frame at t = seconds -->
<script id="frag" type="x-shader/x-fragment">${frag}</script>
<script>
const loopUniforms = ${loopUniforms.toString()};
const c = document.getElementById('c'), gl = c.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
if (!gl) throw Error('WebGL is not available in this browser');
const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error('shader: ' + gl.getShaderInfoLog(s)); return s };
const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, document.getElementById('frag').textContent));
gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error('shader: ' + gl.getProgramInfoLog(pr)); gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const U = n => gl.getUniformLocation(pr, n);
gl.viewport(0, 0, ${w}, ${h}); gl.uniform2f(U('u_res'), ${w}, ${h}); gl.uniform1f(U('u_seed'), ${sd});
gl.uniform3fv(U('u_pal'), new Float32Array(${JSON.stringify(flat)})); gl.uniform1f(U('u_np'), ${pal.cols.length});
window.film = { seconds: ${seconds}, ready: Promise.resolve(), draw(t) { const l = loopUniforms(t, ${seconds}); gl.uniform4f(U('u_loopA'), l[0], l[1], l[2], l[3]); gl.uniform4f(U('u_loopB'), l[4], l[5], l[6], l[7]); gl.drawArrays(gl.TRIANGLES, 0, 3) } };
window.film.draw(0);
</script></body></html>`;
  return { html, pal };
}

// ---------- tiles: Wave Function Collapse, overlapping model ----------
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// sample: { width, height, channels, depth, data }; returns { channels, data } of W x H pixels (8 bit)
export function grow(sample, { W, H, N = 3, seed = 1, wrap = false, tries = 10 }) {
  const sw = sample.width, sh = sample.height, ch = sample.channels, sc = sample.depth === 16 ? 1 / 257 : 1;
  if (N < 2 || N > 5) fail('tiles: --n must be 2 to 5');
  if (sw < N || sh < N) fail(`tiles: the sample is ${sw}x${sh}, smaller than the --n ${N} window`);
  // colours to indices
  const keys = new Map(), colours = [], idx = new Int32Array(sw * sh);
  for (let i = 0; i < sw * sh; i++) { const px = []; for (let k = 0; k < ch; k++) px.push(Math.round(sample.data[i * ch + k] * sc)); const key = px.join(','); if (!keys.has(key)) { keys.set(key, colours.length); colours.push(px) } idx[i] = keys.get(key) }
  // every N x N window of the sample, read as a repeating tile, counted
  const pmap = new Map(), pats = [], wts = [];
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const p = new Int32Array(N * N); for (let dy = 0; dy < N; dy++) for (let dx = 0; dx < N; dx++) p[dy * N + dx] = idx[((y + dy) % sh) * sw + (x + dx) % sw];
    const k = p.join(','); if (pmap.has(k)) wts[pmap.get(k)]++; else { pmap.set(k, pats.length); pats.push(p); wts.push(1) }
  }
  const P = pats.length; if (P > 3000) fail(`tiles: the sample has ${P} different ${N}x${N} patterns, too many; use a smaller sample with fewer colours, or --n 2`);
  const DX = [-1, 0, 1, 0], DY = [0, 1, 0, -1], OPP = [2, 3, 0, 1];
  const agrees = (a, b, dx, dy) => { for (let y = Math.max(0, dy); y < Math.min(N, N + dy); y++) for (let x = Math.max(0, dx); x < Math.min(N, N + dx); x++) if (a[y * N + x] !== b[(y - dy) * N + x - dx]) return false; return true };
  const prop = DX.map((dx, d) => pats.map(a => { const l = []; for (let q = 0; q < P; q++) if (agrees(a, pats[q], dx, DY[d])) l.push(q); return Int32Array.from(l) }));
  const MX = wrap ? W : W - N + 1, MY = wrap ? H : H - N + 1, C = MX * MY;
  if (MX < 1 || MY < 1) fail(`tiles: --size must be at least ${N}x${N}`);
  const wlw = wts.map(w => w * Math.log(w)), sumW0 = wts.reduce((a, b) => a + b, 0), sumWlw0 = wlw.reduce((a, b) => a + b, 0), ent0 = Math.log(sumW0) - sumWlw0 / sumW0;
  const wave = new Uint8Array(C * P), comp = new Int16Array(C * P * 4), ones = new Int32Array(C), sW = new Float64Array(C), sWlw = new Float64Array(C), noise = new Float64Array(C);
  const stack = new Int32Array(C * P * 2), mark = new Uint8Array(C); // mark: the cell is already in the dirty list
  for (let attempt = 0; attempt < tries; attempt++) {
    const r = rng(seed + attempt);
    wave.fill(1); ones.fill(P); sW.fill(sumW0); sWlw.fill(sumWlw0); mark.fill(0);
    for (let i = 0; i < C; i++) { noise[i] = r() * 1e-6; for (let t = 0; t < P; t++) for (let d = 0; d < 4; d++) comp[(i * P + t) * 4 + d] = prop[OPP[d]][t].length }
    // a lazy min-heap of [entropy + noise, cell]
    let hk = [], hc = [];
    const push = (k, c) => { let i = hk.length; hk.push(k); hc.push(c); while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hc[i] = hc[p]; i = p } hk[i] = k; hc[i] = c };
    const pop = () => { const k = hk[0], c = hc[0], lk = hk.pop(), lc = hc.pop(); if (hk.length) { let i = 0; const n = hk.length; for (;;) { let m = i * 2 + 1; if (m >= n) break; if (m + 1 < n && hk[m + 1] < hk[m]) m++; if (hk[m] >= lk) break; hk[i] = hk[m]; hc[i] = hc[m]; i = m } hk[i] = lk; hc[i] = lc } popKey = k; return c };
    let popKey = 0;
    const ent = i => Math.log(sW[i]) - sWlw[i] / sW[i] + noise[i];
    for (let i = 0; i < C; i++) push(ent0 + noise[i], i);
    let sp = 0, bad = false; const dirty = [];
    const ban = (i, t) => { wave[i * P + t] = 0; const o = (i * P + t) * 4; comp[o] = comp[o + 1] = comp[o + 2] = comp[o + 3] = 0; stack[sp++] = i; stack[sp++] = t; ones[i]--; sW[i] -= wts[t]; sWlw[i] -= wlw[t]; if (ones[i] === 0) bad = true; else if (!mark[i]) { mark[i] = 1; dirty.push(i) } };
    const propagate = () => {
      while (sp && !bad) {
        const t1 = stack[--sp], i1 = stack[--sp], x1 = i1 % MX, y1 = (i1 / MX) | 0;
        for (let d = 0; d < 4; d++) {
          let x2 = x1 + DX[d], y2 = y1 + DY[d];
          if (wrap) { x2 = (x2 + MX) % MX; y2 = (y2 + MY) % MY } else if (x2 < 0 || y2 < 0 || x2 >= MX || y2 >= MY) continue;
          const i2 = y2 * MX + x2, l = prop[d][t1];
          for (let j = 0; j < l.length; j++) { const t2 = l[j], o = (i2 * P + t2) * 4 + d; if (comp[o] > 0 && --comp[o] === 0 && wave[i2 * P + t2]) { ban(i2, t2); if (bad) return } }
        }
      }
      for (const i of dirty) { mark[i] = 0; if (ones[i] > 1) push(ent(i), i) } dirty.length = 0;
    };
    // bounded rollback: a snapshot every `every` choices; a contradiction goes back to it and chooses again (the random
    // stream has moved on, so the choices differ), at most 8 times in a row and 60 times in all, then a full restart
    const every = Math.max(100, Math.round(C / 40)); let snap = null, obs = 0, backs = 0, inRow = 0;
    const save = () => { snap = { obs, wave: wave.slice(), comp: comp.slice(), ones: ones.slice(), sW: sW.slice(), sWlw: sWlw.slice(), hk: hk.slice(), hc: hc.slice() }; inRow = 0 };
    const restore = () => { wave.set(snap.wave); comp.set(snap.comp); ones.set(snap.ones); sW.set(snap.sW); sWlw.set(snap.sWlw); hk = snap.hk.slice(); hc = snap.hc.slice(); obs = snap.obs; sp = 0; for (const i of dirty) mark[i] = 0; dirty.length = 0; bad = false };
    for (;;) {
      if (obs % every === 0 && (!snap || snap.obs !== obs)) save();
      let cell = -1;
      while (hk.length) { const c = pop(), k = popKey; if (ones[c] > 1 && Math.abs(k - ent(c)) < 1e-12) { cell = c; break } }
      if (cell < 0) break;
      let x = r() * sW[cell], pick = -1;
      for (let t = 0; t < P; t++) if (wave[cell * P + t]) { pick = t; x -= wts[t]; if (x <= 0) break }
      for (let t = 0; t < P; t++) if (wave[cell * P + t] && t !== pick) ban(cell, t);
      propagate(); obs++;
      if (bad) { if (snap && backs < 60 && inRow < 8) { backs++; inRow++; restore() } else break }
    }
    if (bad) continue;
    const out = new Uint8Array(W * H * ch), chosen = new Int32Array(C);
    for (let i = 0; i < C; i++) for (let t = 0; t < P; t++) if (wave[i * P + t]) { chosen[i] = t; break }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const cx = Math.min(x, MX - 1), cy = Math.min(y, MY - 1), p = pats[chosen[cy * MX + cx]], col = colours[p[(y - cy) * N + (x - cx)]];
      for (let k = 0; k < ch; k++) out[(y * W + x) * ch + k] = col[k];
    }
    return { channels: ch, data: out, seed: seed + attempt, patterns: P };
  }
  fail(`tiles: no picture after ${tries} tries (seeds ${seed} to ${seed + tries - 1}); try --n 2, a smaller --size or a simpler sample`);
}

// ---------- commands ----------
const size = (s, d) => { const m = /^(\d+)x(\d+)$/.exec(s || d); if (!m) fail(`--size must look like ${d}`); return [+m[1], +m[2]] };
function parse(argv) {
  const flags = {}, pos = [];
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const v = argv[i + 1]; if (v === undefined || (v.startsWith('--'))) fail(`${a} needs a value`); flags[a.slice(2)] = v; i++ } else pos.push(a) }
  return { flags, pos };
}
const posix = p => p.replace(/\\/g, '/');

function make(look, f) {
  if (!look) fail('which look? node scripts/bgloop.mjs make <look> --out <folder>; see: node scripts/bgloop.mjs looks');
  if (!LOOKS[look]) fail(`unknown look "${look}"; the looks are ${Object.keys(LOOKS).join(', ')}`);
  if (!f.out) fail('--out <folder> is needed');
  const seconds = +(f.seconds || 8); if (!(seconds > 0)) fail('--seconds must be a number above 0');
  const [w, h] = size(f.size, '1080x1920'), seed = +(f.seed || 1);
  const { html, pal } = page(look, { seconds, w, h, palette: f.palette, seed });
  fs.mkdirSync(f.out, { recursive: true }); const file = path.join(f.out, 'film.html'); fs.writeFileSync(file, html);
  const scripts = posix(path.relative(process.cwd(), path.dirname(fileURLToPath(import.meta.url))) || '.');
  const lines = [`wrote ${file} (${look}, ${w}x${h}, ${seconds} s loop, palette ${pal.hexes.join(',')}, seed ${seed})`];
  if (pal.slop) lines.push('warning: this palette is a purple to blue gradient, on the no-slop floor (guides/no-slop.md); use the style\'s own colours');
  lines.push(`make the MP4: node ${scripts}/render.mjs "${posix(file)}" "${posix(path.join(f.out, 'bg.mp4'))}" --shape ${w}x${h} --fps 30`);
  lines.push('the last frame leads straight back into the first, so the MP4 can repeat with no seam (FILM_GPU=1 renders faster on a GPU)');
  return lines.join('\n');
}

function tiles(sample, f) {
  if (!sample || !fs.existsSync(sample)) fail(`tiles: no sample picture at ${sample || '(none given)'}; give a small PNG`);
  if (!f.out) fail('--out <file.png> is needed');
  let s; try { s = decodePng(fs.readFileSync(sample)) } catch (e) { fail(`tiles: ${path.basename(sample)} could not be read as a PNG (${e.message})`) }
  const [W, H] = size(f.size, '512x512'), t0 = Date.now();
  const g = grow(s, { W, H, N: +(f.n || 3), seed: +(f.seed || 1), wrap: /^(yes|true|1)$/i.test(f.wrap || ''), tries: +(f.tries || 10) });
  fs.mkdirSync(path.dirname(path.resolve(f.out)), { recursive: true }); fs.writeFileSync(f.out, encodePng(W, H, g.data, { channels: g.channels }));
  return `wrote ${f.out} (${W}x${H}, ${g.patterns} patterns of ${f.n || 3}x${f.n || 3}, seed ${g.seed}${f.wrap === 'yes' ? ', tiles seamlessly' : ''}, ${((Date.now() - t0) / 1000).toFixed(1)} s)`;
}

async function selfTest() {
  let pass = 0, failed = 0; const ok = (name, c) => { if (c) pass++; else failed++; console.log((c ? 'ok   ' : 'FAIL ') + name) };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bgloop-'));
  try {
    // (a) every look writes a film page with the contract and its shader
    for (const look of Object.keys(LOOKS)) {
      const o = path.join(dir, look); make(look, { out: o, seconds: '4', size: '96x96' });
      const h = fs.readFileSync(path.join(o, 'film.html'), 'utf8');
      ok(`${look}: film.html keeps window.film = { seconds, ready, draw(t) } and its shader`, /window\.film = \{ seconds: 4, ready/.test(h) && /draw\(t\)/.test(h) && h.includes(LOOKS[look].frag.trim().slice(0, 40)) && /u_loopA/.test(h));
      ok(`${look}: time reaches the shader only through the loop uniforms`, !/u_time|iTime/.test(LOOKS[look].frag));
    }
    // (b) the loop is closed: phase maths at 0 and at seconds agree, and it moves in between
    for (const s of [1, 4, 8, 12.5]) { const a = loopUniforms(0, s), b = loopUniforms(s, s), m = loopUniforms(s * 0.37, s); ok(`loop closes at ${s} s and moves between`, a.every((v, i) => v === b[i]) && a.some((v, i) => Math.abs(v - m[i]) > 0.1)) }
    ok('palette: purple to blue is flagged, the defaults are not', parsePalette('#7b2ff7,#4a3df5,#2d6cf0', 'aura').slop && Object.keys(LOOKS).every(l => !parsePalette(null, l).slop));
    // ...and in a real browser if one starts: frame 0 and frame end are the same picture, the middle is not
    const { findBrowser, open, fileUrl } = await import('./browser.mjs');
    if (!findBrowser()) console.log('skip  browser check (no browser found)');
    else for (const look of Object.keys(LOOKS)) {
      let b; try { b = await open(fileUrl(path.join(dir, look, 'film.html')), 96, 96) } catch (e) { if (/shader/.test(e.message)) { ok(`${look}: the shader compiles (${e.message.slice(0, 160)})`, false); continue } console.log(`skip  browser check for ${look} (${e.message.split('\n')[0].slice(0, 120)})`); continue }
      try {
        const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() };
        const a = await shot(0), m = await shot(1.5), e = await shot(4);
        ok(`${look}: rendered frame 0 equals the frame at t = seconds, and t = 1.5 differs`, a.equals(e) && !a.equals(m) && !b.errors.length);
      } finally { await b.close() }
    }
    // (c) tiles from a drawn sample: bricks and mortar with a moss spot
    const W = 8, H = 8, px = new Uint8Array(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const mortar = y % 4 === 3 || (x + (y < 4 ? 0 : 4)) % 8 === 7; px.set(mortar ? [236, 226, 207] : x === 2 && y === 1 ? [70, 85, 58] : [140, 82, 52], (y * W + x) * 3) }
    const smp = { width: W, height: H, channels: 3, depth: 8, data: px };
    const g1 = grow(smp, { W: 30, H: 20, N: 3, seed: 3 }), g2 = grow(smp, { W: 30, H: 20, N: 3, seed: 3 });
    ok('tiles: the size asked for', g1.data.length === 30 * 20 * 3);
    const cols = new Set(); for (let i = 0; i < px.length; i += 3) cols.add(px.slice(i, i + 3).join());
    let only = true; for (let i = 0; i < g1.data.length; i += 3) if (!cols.has(g1.data.slice(i, i + 3).join())) only = false; ok('tiles: only colours from the sample', only);
    ok('tiles: the same seed gives the same picture', Buffer.from(g1.data).equals(Buffer.from(g2.data)));
    const pairs = new Set(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) pairs.add(px.slice((y * W + x) * 3, (y * W + x) * 3 + 3).join() + '|' + px.slice((y * W + (x + 1) % W) * 3, (y * W + (x + 1) % W) * 3 + 3).join());
    const gw = grow(smp, { W: 24, H: 24, N: 3, seed: 1, wrap: true }), at = (x, y) => gw.data.slice((y * 24 + x) * 3, (y * 24 + x) * 3 + 3).join();
    let edge = true, inner = true; for (let y = 0; y < 24; y++) { if (!pairs.has(at(23, y) + '|' + at(0, y))) edge = false; for (let x = 0; x < 23; x++) if (!pairs.has(at(x, y) + '|' + at(x + 1, y))) inner = false }
    ok('tiles --wrap: the right edge meets the left edge as neighbours from the sample', edge);
    ok('tiles: every side-by-side pair inside is a pair from the sample', inner);
    const t0 = Date.now(); grow(smp, { W: 256, H: 256, N: 3, seed: 1 }); const sec = (Date.now() - t0) / 1000; ok(`tiles: 256x256 in ${sec.toFixed(1)} s (under 10)`, sec < 10);
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  if (failed) throw new Refuse(`bgloop self-test: ${failed} failed, ${pass} passed`);
  return `bgloop self-test: ${pass} passed`;
}

function looks() {
  const l = Object.entries(LOOKS).map(([k, v]) => `  ${k.padEnd(7)} ${v.line} (default palette ${v.palette})`);
  const p = Object.entries(PALETTES).map(([k, v]) => `  ${k.padEnd(7)} ${v.join(' ')}`);
  return ['looks (node scripts/bgloop.mjs make <look> --out <folder>):', ...l, 'named palettes (--palette <name>, or your own "#hex,#hex,#hex"):', ...p].join('\n');
}

async function main(argv) {
  const cmd = argv[0], { flags: f, pos } = parse(argv.slice(1));
  if (cmd === 'looks') return looks();
  if (cmd === 'make') return make(pos[0], f);
  if (cmd === 'tiles') return tiles(pos[0], f);
  if (cmd === 'test') return selfTest();
  fail('node scripts/bgloop.mjs looks | make <look> --out <folder> | tiles <sample.png> --out <file.png> | test');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { console.log(await main(process.argv.slice(2))) }
  catch (e) { if (e instanceof Refuse) { console.error(String(e.message).replace(/\.$/, '')); process.exit(e.exit) } throw e }
}
