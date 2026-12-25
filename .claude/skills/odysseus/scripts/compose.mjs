#!/usr/bin/env node
// A score written as notes, made into a standard MIDI file and a WAV on built-in instruments, free and offline. guides/sound.md, "A score in notes".
//   node scripts/compose.mjs make score.json [--out folder]      score.mid, score.wav (48 kHz) and stems/<part>.wav, its loudness, accents on the film's hits
//   node scripts/compose.mjs read file.mid                       tempo, length, notes, range and key (to re-score, check or hand to a DAW)
//   node scripts/compose.mjs hear hum.wav [--out melody.mid]     a sung, hummed or played single line heard back as notes
// score.json: { "tempo": 120, "beats": 4, "key": "C major" (optional), "hits": [3.0, 7.5] (seconds, optional),
//   "parts": [ { "name": "chords", "wave": "triangle", "chords": ["C", "G", "Am", "F"] },            one chord per bar (or "C G" for two)
//              { "name": "melody", "wave": "square", "notes": "C5 1, E5 1, G5 2, r 1, ..." },         note and length in beats, r is a rest
//              { "name": "drums", "drums": "k.s.k.s." } ] }                                          k kick, s snare, h hat, . nothing; one bar, repeated
// Waves: sine, triangle, square, saw, pulse (chiptune), pluck. A part may give "volume" (0-1) and "octave" (chords, default 4).
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const opts = list => { const o = { _: [] }; for (let i = 0; i < list.length; i++) { const k = list[i]; if (!k.startsWith('--')) { o._.push(k); continue } const v = list[++i]; if (v === undefined) throw Error(`${k} needs a value after it`); o[k.slice(2)] = v } return o };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FLAT = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };
export const midiOf = n => { const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(n).trim()); if (!m) throw Error(`${n} is not a note: write it like C5, F#4 or Bb3`); let p = m[1].toUpperCase() + m[2]; p = FLAT[p] || p; return 12 * (Number(m[3]) + 1) + NAMES.indexOf(p) };
export const nameOf = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const hz = m => 440 * 2 ** ((m - 69) / 12);
// a chord symbol to its notes: C, Cm, C7, Cmaj7, Cm7, Cdim, Caug, Csus2, Csus4
export function chordNotes(sym, octave = 4) {
  const m = /^([A-G][#b]?)(maj7|m7|m|7|dim|aug|sus2|sus4)?$/.exec(String(sym).trim()); if (!m) throw Error(`${sym} is not a chord: write it like C, Am, G7, Fmaj7, Bdim or Dsus4`);
  const root = midiOf(m[1] + octave), shape = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], dim: [0, 3, 6], aug: [0, 4, 8], sus2: [0, 2, 7], sus4: [0, 5, 7] }[m[2] || ''];
  return shape.map(x => root + x);
}
// every part as timed notes, in beats: { part, pitch, at, len, vel, drum }
export function events(score) {
  const beats = Number(score.beats || 4), out = [];
  for (const p of score.parts || []) {
    if (p.chords) p.chords.forEach((bar, b) => { const syms = String(bar).trim().split(/\s+/), each = beats / syms.length; syms.forEach((c, k) => { const ns = chordNotes(c, p.octave ?? 4); ns.forEach(n => out.push({ part: p.name, pitch: n, at: b * beats + k * each, len: each, vel: 80, chord: Math.sqrt(ns.length) })) }) });
    if (p.notes) { let at = 0; for (const tok of String(p.notes).split(',').map(t => t.trim()).filter(Boolean)) { const [n, l = '1'] = tok.split(/\s+/), len = Number(l); if (!(len > 0)) throw Error(`${tok}: give each note a length in beats, like C5 1`); if (!/^r$/i.test(n)) out.push({ part: p.name, pitch: midiOf(n), at, len, vel: 96 }); at += len } }
    if (p.drums) { const pat = String(p.drums), step = beats / pat.length, bars = Math.max(1, Math.ceil(length(score) / beats)), DR = { k: 36, s: 38, h: 42 };
      for (let b = 0; b < bars; b++) [...pat].forEach((c, i) => { if (DR[c]) out.push({ part: p.name, pitch: DR[c], at: b * beats + i * step, len: step, vel: 100, drum: true }) }) }
  }
  return out;
}
// the score's length in beats: whole bars, as long as its longest pitched part
export function length(score) {
  const beats = Number(score.beats || 4); let n = 0;
  for (const p of score.parts || []) { if (p.chords) n = Math.max(n, p.chords.length * beats); if (p.notes) n = Math.max(n, String(p.notes).split(',').filter(t => t.trim()).reduce((a, t) => a + Number(t.trim().split(/\s+/)[1] || 1), 0)) }
  return Math.max(beats, Math.ceil(n / beats) * beats);
}

// ---- MIDI files (format 1, 480 ticks a beat): written and read without a library
const vlq = n => { const b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b };
export function writeMidi(score, ev) {
  const T = 480, tempo = Number(score.tempo || 120), parts = [...new Set(ev.map(e => e.part))], tracks = [];
  const meta = [0, 0xff, 0x51, 3, ...[16, 8, 0].map(s => (Math.round(60e6 / tempo) >> s) & 255), 0, 0xff, 0x58, 4, Number(score.beats || 4), 2, 24, 8, 0, 0xff, 0x2f, 0]; tracks.push(meta);
  parts.forEach((name, i) => {
    const ch = ev.some(e => e.part === name && e.drum) ? 9 : i % 9, list = [];
    for (const e of ev.filter(e => e.part === name)) { list.push([Math.round(e.at * T), 0x90 | ch, e.pitch, e.vel]); list.push([Math.round((e.at + e.len) * T), 0x80 | ch, e.pitch, 0]) }
    list.sort((a, b) => a[0] - b[0] || (a[1] & 0xf0) - (b[1] & 0xf0)); // note-offs before note-ons at the same tick
    const nm = Buffer.from(name), d = [0, 0xff, 0x03, ...vlq(nm.length), ...nm]; let t = 0; for (const [at, st, p, v] of list) { d.push(...vlq(at - t), st, p, v); t = at } d.push(0, 0xff, 0x2f, 0); tracks.push(d);
  });
  const chunk = (id, data) => { const h = Buffer.alloc(8); h.write(id, 0); h.writeUInt32BE(data.length, 4); return Buffer.concat([h, Buffer.from(data)]) };
  const head = Buffer.alloc(6); head.writeUInt16BE(1, 0); head.writeUInt16BE(tracks.length, 2); head.writeUInt16BE(T, 4);
  return Buffer.concat([chunk('MThd', head), ...tracks.map(t => chunk('MTrk', t))]);
}
// notes come back with beats (at, len) and real seconds (s, e) from the tempo map, so a tempo change mid-song moves the later notes
export function readMidi(buf) {
  if (buf.toString('latin1', 0, 4) !== 'MThd') throw Error('Not a MIDI file (no MThd header)');
  const T = buf.readUInt16BE(12), ntr = buf.readUInt16BE(10); if (T & 0x8000) throw Error('This MIDI file counts time in SMPTE frames; export it with ticks per beat');
  let at = 8 + buf.readUInt32BE(4); const raw = [], tempos = [];
  for (let k = 0; k < ntr && at + 8 <= buf.length; k++) {
    const len = buf.readUInt32BE(at + 4), end = Math.min(buf.length, at + 8 + len); let p = at + 8, t = 0, run = 0; const on = new Map();
    const v = () => { let n = 0, c; do { c = buf[p++]; n = (n << 7) | (c & 0x7f) } while (c & 0x80 && p < end); return n };
    while (p < end) {
      t += v(); let st = buf[p]; if (st & 0x80) p++; else st = run;
      if (st === 0xff) { const type = buf[p++], l = v(); if (type === 0x51) tempos.push({ tick: t, us: (buf[p] << 16) | (buf[p + 1] << 8) | buf[p + 2] }); p += l; continue }
      if (st === 0xf0 || st === 0xf7) { p += v(); continue }
      run = st; const hi = st & 0xf0, ch = st & 15, a1 = buf[p++], b1 = hi === 0xc0 || hi === 0xd0 ? 0 : buf[p++], key = ch * 128 + a1;
      // a note that starts again before it ends is a second note: each note-off closes the oldest one still sounding
      if (hi === 0x90 && b1 > 0) { if (!on.has(key)) on.set(key, []); on.get(key).push({ t, vel: b1 }) }
      else if (hi === 0x80 || (hi === 0x90 && b1 === 0)) { const q = on.get(key); if (q && q.length) { const s0 = q.shift(); raw.push({ pitch: a1, t0: s0.t, t1: t, vel: s0.vel, drum: ch === 9 }) } }
    }
    at += 8 + len;
  }
  // the tempo map: seconds at each tempo change, 120 bpm until the first one
  tempos.sort((x, y) => x.tick - y.tick); const map = [{ tick: 0, us: tempos.length && tempos[0].tick === 0 ? tempos[0].us : 500000, sec: 0 }];
  for (const m of tempos) { if (m.tick === 0) continue; const l = map[map.length - 1]; map.push({ tick: m.tick, us: m.us, sec: l.sec + (m.tick - l.tick) / T * l.us / 1e6 }) }
  const sec = tick => { let m = map[0]; for (const x of map) if (x.tick <= tick) m = x; else break; return m.sec + (tick - m.tick) / T * m.us / 1e6 };
  const notes = raw.map(n => ({ pitch: n.pitch, at: n.t0 / T, len: (n.t1 - n.t0) / T, s: sec(n.t0), e: sec(n.t1), vel: n.vel, drum: n.drum })).sort((x, y) => x.s - y.s);
  return { tempo: Math.round(60e6 / map[0].us * 100) / 100, changes: map.length - 1, notes };
}
// the key, from how long each pitch class sounds against the Krumhansl-Kessler profiles
export function keyOf(notes) {
  const w = new Array(12).fill(0); for (const n of notes) if (!n.drum) w[n.pitch % 12] += n.len;
  const MA = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MI = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  const corr = (a, b) => { const ma = a.reduce((x, y) => x + y) / 12, mb = b.reduce((x, y) => x + y) / 12; let n = 0, da = 0, db = 0; for (let i = 0; i < 12; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2 } return n / Math.sqrt(da * db || 1) };
  let best = { r: -2 }; for (let k = 0; k < 12; k++) for (const [mode, P] of [['major', MA], ['minor', MI]]) { const r = corr(w, P.map((_, i) => P[(i - k + 12) % 12])); if (r > best.r) best = { r, name: `${NAMES[k]} ${mode}` } }
  return best.name;
}

// ---- built-in instruments: a small synth, one voice per note, with a short attack and release so nothing clicks
const R = 48000;
function voice(wave, f, t, dur) {
  const ph = (f * t) % 1, env = Math.min(1, t / 0.005) * Math.min(1, Math.max(0, (dur - t) / 0.03));
  const x = wave === 'square' ? (ph < 0.5 ? 1 : -1) * 0.6 : wave === 'pulse' ? (ph < 0.25 ? 1 : -1) * 0.6 : wave === 'saw' ? (2 * ph - 1) * 0.6 : wave === 'triangle' ? 1 - 4 * Math.abs(ph - 0.5) : wave === 'pluck' ? Math.sin(2 * Math.PI * ph) * Math.exp(-t * 6) : Math.sin(2 * Math.PI * ph);
  return x * env;
}
let seed = 7; const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
function drum(p, t) { if (p === 36) return Math.sin(2 * Math.PI * (50 + 90 * Math.exp(-t * 30)) * t) * Math.exp(-t * 9); if (p === 38) return (noise() * 0.7 + Math.sin(2 * Math.PI * 190 * t) * 0.3) * Math.exp(-t * 18); return noise() * Math.exp(-t * 60) * 0.5 }
function render(score, ev, total, only) {
  const spb = 60 / Number(score.tempo || 120), N = Math.round(total * R), L = new Float32Array(N), byPart = Object.fromEntries((score.parts || []).map(p => [p.name, p]));
  for (const e of ev) { if (only && e.part !== only) continue; const p = byPart[e.part] || {}, vol = (p.volume ?? 0.3) * e.vel / 127 / (e.chord || 1), t0 = e.at * spb, dur = e.drum ? 0.4 : e.len * spb, i0 = Math.round(t0 * R), n = Math.round(dur * R), f = hz(e.pitch);
    for (let i = 0; i < n && i0 + i < N; i++) L[i0 + i] += vol * (e.drum ? drum(e.pitch, i / R) : voice(p.wave || 'sine', f, i / R, dur)) }
  // accents on the film's hits: a low boom and a crash under the music, the moment the picture hits
  if (!only) for (const h of score.hits || []) { const i0 = Math.round(h * R); for (let i = 0; i < R * 0.6 && i0 + i < N; i++) { const t = i / R; L[i0 + i] += 0.45 * Math.sin(2 * Math.PI * (45 + 60 * Math.exp(-t * 20)) * t) * Math.exp(-t * 5) + 0.25 * noise() * Math.exp(-t * 4) } }
  return L;
}
function writeWav(file, L) {
  // a soft ceiling sample by sample, not a gain over the whole file: a hit added at 3 s leaves every other second unchanged
  const soft = v => { const a = Math.abs(v); return a < 0.8 ? v : Math.sign(v) * (0.8 + 0.19 * Math.tanh((a - 0.8) / 0.19)) }, b = Buffer.alloc(44 + L.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + L.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(R, 24); b.writeUInt32LE(R * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(L.length * 2, 40);
  for (let i = 0; i < L.length; i++) b.writeInt16LE(Math.round(soft(L[i]) * 32767), 44 + i * 2);
  fs.writeFileSync(file, b);
}
const lufs = f => { const r = spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }); const m = /I:\s*(-?[\d.]+) LUFS/.exec((r.stderr || '').split('Summary:').pop()); return m ? Number(m[1]) : null };

function make(o) {
  const f = o._[1]; if (!f || !fs.existsSync(f)) throw Error('node scripts/compose.mjs make score.json [--out folder]');
  const score = JSON.parse(fs.readFileSync(f, 'utf8')); if (!Array.isArray(score.parts) || !score.parts.length) throw Error(`${f} has no parts: give "parts": [{ "name": "melody", "notes": "C5 1, E5 1" }]`);
  for (const p of score.parts) if (!p.name) throw Error('Every part needs a "name"');
  const out = o.out || path.join(path.dirname(f), path.basename(f, '.json')), ev = events(score), beats = length(score), total = beats * 60 / Number(score.tempo || 120); fs.mkdirSync(path.join(out, 'stems'), { recursive: true });
  for (const h of score.hits || []) if (!(h >= 0 && h < total)) throw Error(`The hit at ${h} s is outside the ${total.toFixed(1)} s score: add bars or move the hit`);
  fs.writeFileSync(path.join(out, 'score.mid'), writeMidi(score, ev));
  writeWav(path.join(out, 'score.wav'), render(score, ev, total));
  for (const p of score.parts) writeWav(path.join(out, 'stems', p.name + '.wav'), render(score, ev, total, p.name));
  const spb = 60 / Number(score.tempo || 120), l = lufs(path.join(out, 'score.wav'));
  console.log([`${beats / Number(score.beats || 4)} bars at ${score.tempo || 120} bpm: ${total.toFixed(1)} s, key ${score.key || keyOf(ev)}`,
    ...(score.hits || []).map(h => `accent at ${h.toFixed(1)} s (bar ${Math.floor(h / spb / Number(score.beats || 4)) + 1}, beat ${(Math.floor(h / spb) % Number(score.beats || 4)) + 1})`),
    `${score.parts.length} stems in ${path.resolve(out, 'stems')}`, `score.mid and score.wav in ${path.resolve(out)}${l !== null ? `, ${l} LUFS (mix.mjs sets the bed under the voice)` : ''}`].join('\n'));
}
function read(o) {
  const f = o._[1]; if (!f || !fs.existsSync(f)) throw Error('node scripts/compose.mjs read file.mid');
  const { tempo, changes, notes } = readMidi(fs.readFileSync(f)), pitched = notes.filter(n => !n.drum), end = notes.reduce((m, n) => Math.max(m, n.e), 0), lo = pitched.reduce((m, n) => Math.min(m, n.pitch), 127), hi = pitched.reduce((m, n) => Math.max(m, n.pitch), 0);
  console.log([`tempo ${tempo} bpm${changes ? ` (${changes} tempo change${changes > 1 ? 's' : ''})` : ''}, ${end.toFixed(1)} s`, `notes: ${pitched.length}${notes.length > pitched.length ? ` (drums: ${notes.length - pitched.length})` : ''}`,
    pitched.length ? `range ${nameOf(lo)} to ${nameOf(hi)}` : 'no pitched notes', pitched.length ? `key: ${keyOf(pitched)}` : ''].filter(Boolean).join('\n'));
}
// a single line heard as notes: the pitch of each 40 ms window by autocorrelation, runs of one note joined, short blips dropped
function hear(o) {
  const f = o._[1]; if (!f || !fs.existsSync(f)) throw Error('node scripts/compose.mjs hear hum.wav [--out melody.mid] [--tempo 120]');
  const SR = 16000, r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }); if (r.error || r.status) throw Error('ffmpeg could not read ' + f);
  const x = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.length >> 2), W = 640, H = 320, frames = [];
  for (let s = 0; s + W <= x.length; s += H) {
    let e = 0; for (let i = 0; i < W; i++) e += x[s + i] ** 2; if (Math.sqrt(e / W) < 0.01) { frames.push(null); continue }
    const L0 = Math.floor(SR / 1100), L1 = Math.floor(SR / 70), cs = new Float64Array(L1 + 2);
    for (let L = L0; L <= L1 + 1; L++) { let c = 0, n1 = 0, n2 = 0; for (let i = 0; i + L < W; i++) { c += x[s + i] * x[s + i + L]; n1 += x[s + i] ** 2; n2 += x[s + i + L] ** 2 } cs[L] = c / (Math.sqrt(n1 * n2) || 1) }
    let best = 0; for (let L = L0; L <= L1; L++) best = Math.max(best, cs[L]);
    let lag = 0; for (let L = L0 + 1; L <= L1; L++) if (cs[L] >= best * 0.92 && cs[L] >= cs[L - 1] && cs[L] >= cs[L + 1]) { lag = L; break }
    const d = lag ? (cs[lag - 1] - cs[lag + 1]) / (2 * (cs[lag - 1] - 2 * cs[lag] + cs[lag + 1]) || 1) : 0; // between samples, by a parabola through the peak
    frames.push(best > 0.8 && lag ? Math.round(69 + 12 * Math.log2(SR / (lag + Math.max(-0.5, Math.min(0.5, d))) / 440)) : null);
  }
  const hop = H / SR, notes = []; let cur = null;
  frames.forEach((p, i) => { if (cur && p === cur.pitch) cur.len += hop; else { if (cur) notes.push(cur); cur = p === null ? null : { pitch: p, at: i * hop, len: hop } } }); if (cur) notes.push(cur);
  const kept = notes.filter(n => n.len >= 0.08); if (!kept.length) throw Error(`No clear single line heard in ${f}: hum or play one note at a time, close to the microphone`);
  const tempo = Number(o.tempo || 120), b = 60 / tempo, ev = kept.map(n => ({ part: 'heard', pitch: n.pitch, at: n.at / b, len: n.len / b, vel: 96 }));
  const out = o.out || (/\.mid$/i.test(f) ? f + '.heard.mid' : f.replace(/\.[^.\\/]+$/, '') + '.mid');
  if (path.resolve(out) === path.resolve(f)) throw Error(`The MIDI would be written over ${f}: give --out melody.mid`); fs.writeFileSync(out, writeMidi({ tempo }, ev));
  console.log(`${kept.length} notes: ${kept.map(n => nameOf(n.pitch)).join(' ')}\nkey: ${keyOf(kept)}\n${path.resolve(out)} (open it in a DAW or turn it into "notes" for compose.mjs)`);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const o = opts(process.argv.slice(2)), c = o._[0];
    if (c === 'make') make(o); else if (c === 'read') read(o); else if (c === 'hear') hear(o);
    else throw Error('Use make, read or hear (node scripts/compose.mjs make score.json)');
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
