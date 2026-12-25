#!/usr/bin/env node
// The voice stays on top, measured: with the voice and the music as separate files (the stems mix.mjs was given), this measures
// how loud the music is under the voice while the voice speaks. A voice less than --lead LU above the music is a voice the phone
// speaker loses. 16 is the rule everywhere (dub.mjs, soundcheck.mjs): music sits at least 16 LU under the voice.
//   node scripts/voiceclear.mjs --voice voice.wav --music music.wav [--lead 16] [--window 3] [--out voiceclear.json]
//       exit 2 when any --window-second stretch with speech has the music within --lead LU of the voice; exit 1 with no stems.
// Speech is where the voice stem is above -40 LUFS in that window. Uses ffmpeg ebur128 (free, built in).
import './oops.js';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2), o = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i];
if (!o.voice || !o.music || !fs.existsSync(String(o.voice)) || !fs.existsSync(String(o.music))) { console.error('Give the two stems: node scripts/voiceclear.mjs --voice voice.wav --music music.wav (the files mix.mjs was given; with no separate music there is nothing to bury the voice).'); process.exit(1); }
// momentary loudness (400 ms) per stem, from ebur128's log
const loud = f => { const r = spawnSync('ffmpeg', ['-nostats', '-i', f, '-filter_complex', 'ebur128=peak=none', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 }); const out = []; for (const m of (r.stderr || '').matchAll(/t:\s*([\d.]+)\s+(?:TARGET:[^M]*)?M:\s*(-?[\d.]+|-inf)/g)) out.push([+m[1], m[2] === '-inf' ? -70 : +m[2]]); if (!out.length) { console.error('ffmpeg ebur128 gave nothing for ' + f); process.exit(1); } return out; };
const V = loud(String(o.voice)), M = loud(String(o.music)), win = +(o.window || 3), lead = +(o.lead || 16);
const end = Math.max(V[V.length - 1][0], M[M.length - 1][0]), at = (S, t0, t1) => { const xs = S.filter(x => x[0] >= t0 && x[0] < t1).map(x => x[1]); return xs.length ? 10 * Math.log10(xs.reduce((a, b) => a + Math.pow(10, b / 10), 0) / xs.length) : -70; };
const rows = [], bad = [];
for (let t = 0; t < end; t += win) { const v = at(V, t, t + win), m = at(M, t, t + win); const speech = v > -40; rows.push({ t, voice: +v.toFixed(1), music: +m.toFixed(1), speech, lead: +(v - m).toFixed(1) }); if (speech && v - m < lead) bad.push(rows[rows.length - 1]); }
const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
for (const b of bad) console.log(`REFUSED ${fmt(b.t)}: the voice is only ${b.lead} LU above the music (voice ${b.voice}, music ${b.music}); it needs ${lead}. Duck the music there (mix.mjs --duck) or lower it.`);
const out = o.out && o.out !== true ? String(o.out) : String(o.voice) + '.voiceclear.json';
fs.writeFileSync(out, JSON.stringify({ voice: o.voice, music: o.music, lead, window: win, rows, ran: new Date().toISOString() }, null, 1));
const sp = rows.filter(r => r.speech);
console.log(`Voice over music: ${sp.length} windows with speech, lowest lead ${sp.length ? Math.min(...sp.map(r => r.lead)).toFixed(1) : 'none'} LU (needs ${lead}), ${bad.length ? bad.length + ' refused' : 'the voice stays on top'}. Written: ${out}`);
process.exit(bad.length ? 2 : 0);
