// Mesh2Motion clips (CC0), retargeted onto the 16-bone player. A small state
// machine picks a clip from what the man is doing and crossfades the upper
// body onto the planted-foot pose the rest of the game already solves.
import { Qt, V3, clamp, lerp, file, unzip } from './core.js';
const UP = V3(0, 1, 0);

export const BONES = ['hips', 'spine', 'chest', 'head', 'uaL', 'faL', 'hdL', 'thL', 'shL', 'ftL', 'uaR', 'faR', 'hdR', 'thR', 'shR', 'ftR'];
const UPPER = [1, 2, 3, 4, 5, 6, 10, 11, 12];
const KEEP = new Set(['throw', 'reach', 'leap', 'dive', 'hurdle', 'kick', 'punt', 'hold', 'spike', 'sky', 'three', 'two', 'center', 'under', 'gun', 'getoff', 'exchange', 'guncatch', 'drop', 'pocket', 'pa', 'scramble', 'mesh', 'fold', 'carry', 'set', 'kickslide', 'drive', 'engage', 'bull', 'form', 'wrap', 'ankle', 'gang', 'bighit', 'hit', 'wrapped', 'ankled', 'stiff', 'juke', 'spin', 'backpedal', 'hipturn', 'corner', 'tuckin', 'cheer', 'rise', 'situp']);
let H = null, D = null, ready = 0;
const STR = 16 * 4 + 1;

export async function loadM2M() {
  const buf = await unzip(await file('m2m.bin')), n = new DataView(buf).getUint32(0, true);
  H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const off = 4 + n, bytes = new Uint8Array(buf, off, buf.byteLength - off);
  D = new Int16Array(bytes.byteOffset % 2 ? bytes.slice().buffer : buf, bytes.byteOffset % 2 ? 0 : off, (buf.byteLength - off) >> 1);
  ready = 1;
}
export const m2mReady = () => ready;

const qA = Qt(), qB = Qt(), qY = Qt(), qT = Qt();
function readQ(frame, bone, out) {
  const o = frame * STR + bone * 4, K = 1 / 32767;
  return out.set(D[o] * K, D[o + 1] * K, D[o + 2] * K, D[o + 3] * K).normalize();
}
function sample(name, t, bone, out) {
  const c = H.clips[name]; if (!c) return out.identity();
  const u = c.loop ? ((t % c.dur) + c.dur) % c.dur : clamp(t, 0, c.dur);
  const x = c.dur > 1e-4 ? u / c.dur * (c.l - 1) : 0, i = Math.min(c.l - 2, Math.floor(x)), f = x - i;
  readQ(c.s + i, bone, qA); readQ(c.s + i + 1, bone, qB);
  return out.copy(qA).slerp(qB, f);
}

export function pick(b, v, fw, sd) {
  const a = b.act;
  if (a === 'cheer' || a === 'td' || a === 'flex' || a === 'point') return ['cheer', 1];
  if (a === 'rise' || a === 'situp') return ['getup', 1];
  if (a === 'stiff') return ['push', 1];
  if (a === 'set' || a === 'drive' || a === 'bull' || a === 'jam' || a === 'wrap' || a === 'hit' || a === 'form' || a === 'gang' || a === 'bighit' || a === 'engage' || a === 'kickslide') return ['push', 1];
  if (a === 'three' || a === 'center' || a === 'getoff') return ['crouch', 1];
  if (a === 'two' || a === 'lber' || a === 'corner' || a === 'under' || a === 'backpedal') return ['fight', 1];
  if (a === 'gun' || a === 'pocket' || a === 'exchange' || a === 'guncatch') return ['idle', 1];
  if (a === 'drop' || a === 'pa') return ['back', 1];
  if (a === 'juke' || a === 'spin' || a === 'hipturn') return [b.side < 0 ? 'dodgeR' : 'dodgeL', 1];
  if (a === 'scramble' || a === 'carry') return [v > 7.1 ? 'sprint' : 'jog', 1];
  if (fw < -1.1) return ['back', 1];
  if (Math.abs(sd) > Math.abs(fw) + .45 && v > .7) return [sd > 0 ? 'strafeL' : 'strafeR', 1];
  if (v > 7.1) return ['sprint', 1];
  if (v > 3.3) return ['jog', 1];
  if (v > .55) return ['walk', 1];
  return [b.row % 2 ? 'idle2' : 'idle', 1];
}

export function apply(b, dt) {
  if (!ready || b.rag || KEEP.has(b.act)) { b.m2w = Math.max(0, (b.m2w || 0) - dt * 4); return; }
  const v = Math.hypot(b.vx, b.vz), c = Math.cos(b.ry), s = Math.sin(b.ry);
  const fw = b.vx * s + b.vz * c, sd = b.vx * c - b.vz * s;
  const [name] = pick(b, v, fw, sd);
  if (b.m2n !== name) { b.m2p = b.m2n; b.m2n = name; b.m2f = 0; b.m2t = 0; }
  b.m2t = (b.m2t || 0) + dt;
  b.m2f = Math.min(1, (b.m2f || 0) + dt / .20);
  const want = /three|center|two|set|drive|idle|cheer|getup|push|fight/.test(name) || v < 8.5 ? .62 : .48;
  b.m2w = lerp(b.m2w || 0, want, 1 - Math.exp(-8 * dt));
  if (b.m2w < .02) return;
  qY.setFromAxisAngle(UP, b.ry);
  const w = b.m2w, fade = b.m2f;
  for (const i of UPPER) {
    sample(name, b.m2t, i, qT);
    if (b.m2p && fade < 1) { sample(b.m2p, b.m2t, i, qA); qT.slerp(qA, 1 - fade); }
    qT.premultiply(qY);
    b.Q[i].slerp(qT, w);
  }
  // keep the chain together after the upper-body rotations change
  const link = (i, from) => { b.P[i].copy(b.R.p[i]).sub(b.R.p[from]).multiplyScalar(b.s).applyQuaternion(b.Q[from]).add(b.P[from]); };
  link(1, 0); link(2, 1); link(3, 2);
  for (const u of [4, 10]) { link(u, 2); link(u + 1, u); link(u + 2, u + 1); }
}
