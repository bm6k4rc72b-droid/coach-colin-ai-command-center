import './oops.js'; // plain-English errors
// A written dialogue turned into a two-host film, for puppet.mjs episode: a voice for every line, all on one clock, with a
// mouth file for each host, the joined voice and the lines for the caption. No AI and no network. Our own code; the idea
// of an episode made from a dialogue by itself is credited in puppet.mjs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fail } from './livefilm.js';
import { decode, build, wav16 } from './mouth.mjs';
import { ffmpegPath } from './drawon.mjs';

const SR = 48000, AUDIO = /\.(wav|mp3|m4a|aac|flac|ogg|opus|aiff?)$/i, fold = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
// "WREN: [happy, point] Hello." gives { name, text, cues }. A line without a name goes on with the one before it.
export function readDialogue(text, M) {
  const out = []; text.replace(/^﻿/, '').split(/\r?\n/).forEach((raw, i) => {
    const l = raw.trim(); if (!l || /^(#|\/\/)/.test(l)) return; const m = /^([\p{L}\p{N}][\p{L}\p{N} ._'-]{0,30}?)\s*[:：]\s*(.*)$/u.exec(l); if (!m) { if (!out.length) fail(`the dialogue, line ${i + 1}: every line starts with who says it, like WREN: Hello`); out[out.length - 1].text += ' ' + l; return }
    let t = m[2]; const cue = {}, n = /^\[([^\]]*)\]\s*/.exec(t); if (n) { t = t.slice(n[0].length); for (const w of n[1].split(/[,\s]+/).filter(Boolean)) { if (M.emotionOf(w)) cue.emotion = M.emotionOf(w); else if (M.poseOf(w)) cue.pose = M.poseOf(w); else fail(`the dialogue, line ${i + 1}: [${w}] is not a feeling or a pose (node scripts/puppet.mjs cast lists them)`) } } if (!t.trim()) fail(`the dialogue, line ${i + 1}: ${m[1]} says nothing`); out.push({ name: m[1].trim(), text: t.trim(), cue, at: i + 1 });
  }); if (!out.length) fail('the dialogue is empty: write lines like WREN: Hello'); return out;
}
// who sits where: a name that is the host's own wins, the other one gets the other seat
export function seats(lines, names) {
  const who = [...new Map(lines.map(l => [fold(l.name), l.name])).entries()]; if (who.length > 2) fail(`the dialogue has ${who.length} speakers (${who.map(w => w[1]).join(', ')}); an episode has two seats`); const at = {}, keys = names.map(n => n.map(fold)); for (const [k] of who) { const i = keys.findIndex(n => n.includes(k)); if (i >= 0 && !Object.values(at).includes(i)) at[k] = i } for (const [k] of who) if (at[k] === undefined) at[k] = Object.values(at).includes(0) ? 1 : 0; return { at, who };
}
const ff = (args, what) => { const x = ffmpegPath(); if (!x) fail('an episode needs ffmpeg and it was not found: node scripts/doctor.mjs says how to get it'); const r = spawnSync(x, ['-v', 'error', ...args], { maxBuffer: 1 << 30 }); if (r.error) fail('an episode needs ffmpeg and it was not found: node scripts/doctor.mjs says how to get it'); if (r.status) fail(`${what} could not be read as sound`); return r.stdout };
// one line as samples: its own silence cut off at both ends, brought to one loudness
function clean(file, pitch, mute) {
  const b = ff(['-i', file, '-vn', '-ac', '1', '-ar', String(SR), ...(pitch ? ['-af', `asetrate=${Math.round(SR * pitch)},atempo=${(1 / pitch).toFixed(4)},aresample=${SR}`] : []), '-f', 'f32le', '-'], path.basename(file)), p = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length >> 2) * 4)), st = SR / 100, n = Math.floor(p.length / st), e = []; for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < st; j++) s += p[i * st + j] ** 2; e.push(Math.sqrt(s / st)) } const peak = Math.max(0, ...e); if (peak < 0.002) fail(mute || `${path.basename(file)} is silent`);
  const gate = peak * 0.03; let a = e.findIndex(v => v > gate), c = n - 1; while (c > a && e[c] <= gate) c--; a = Math.max(0, a - 4); c = Math.min(n, c + 9); const s = p.slice(a * st, c * st), loud = e.filter(v => v > peak * 0.2), rms = Math.sqrt(loud.reduce((x, v) => x + v * v, 0) / loud.length); let top = 0; for (const v of s) top = Math.max(top, Math.abs(v)); const g = Math.min(0.11 / rms, 0.89 / top), f = Math.min(st, s.length >> 1); for (let i = 0; i < s.length; i++) s[i] *= g * Math.min(1, i / f, (s.length - 1 - i) / f); return s;
}
export const CHOICES = found => `pick the voices first (the maker chooses, never the tool): --voices <folder> with one recording a line, named in order (01.wav, 02.wav ...), from your own microphone or any voice tool you use (Kokoro, Fish Audio, ElevenLabs ...), or --voices computer for the voice built into this computer${found ? ` (${found})` : ''}, free but robotic`;
function lineFiles(dir, lines) {
  const files = fs.readdirSync(dir).filter(f => AUDIO.test(f)), num = f => { const m = /\d+/.exec(f); return m ? +m[0] : NaN }; if (!files.length) fail(`--voices: no sound files in ${dir}; it needs one a line: 01.wav to ${String(lines.length).padStart(2, '0')}.wav`); if (files.some(f => Number.isNaN(num(f)))) fail(`--voices: ${files.find(f => Number.isNaN(num(f)))} has no number: name the files by line, 01.wav, 02.wav ...`); const by = new Map(); for (const f of files) { if (by.has(num(f))) fail(`--voices: ${by.get(num(f))} and ${f} are both line ${num(f)}`); by.set(num(f), f) }
  const miss = lines.map((l, i) => i + 1).filter(i => !by.has(i)); if (miss.length) fail(`--voices: no file for line${miss.length > 1 ? 's' : ''} ${miss.slice(0, 8).join(', ')}${miss.length > 8 ? ' ...' : ''} of ${lines.length} (${lines[miss[0] - 1].name}: "${lines[miss[0] - 1].text.slice(0, 40)}")`); return { files: lines.map((l, i) => path.join(dir, by.get(i + 1))), extra: files.length - lines.length };
}
// the voices, the clock and the mouths. gap: seconds between two speakers
export async function buildEpisode(lines, at, voices, gap) {
  const notes = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'episode-')); try {
    let files; if (voices === 'computer') { const { say } = await import('./ways.mjs'); files = lines.map((l, i) => { const t = path.join(tmp, i + '.txt'), w = path.join(tmp, i + '.wav'); fs.writeFileSync(t, l.text); try { say(t, w) } catch (e) { fail('the computer voice did not work: ' + String(e.message).trim().split(/\r?\n/)[0].replace(/\.$/, '')) } return w }); notes.push('both hosts use the same computer voice, the left one a little higher, the right one a little lower') } else { const r = lineFiles(voices, lines); files = r.files; if (r.extra > 0) notes.push(`${r.extra} sound file${r.extra > 1 ? 's are' : ' is'} past the last line and not used`) }
    const parts = []; let t = 0.4; const said = []; lines.forEach((l, i) => { const who = at[fold(l.name)], s = clean(files[i], voices === 'computer' ? who ? 0.92 : 1.1 : 0, voices === 'computer' ? `the computer has no voice for line ${l.at} (${l.name}: "${l.text.slice(0, 30)}${l.text.length > 30 ? '...' : ''}"): it said nothing. Record that line, or make it with a voice tool that speaks its language, and use --voices <folder>` : `line ${i + 1} (${l.name}): ${path.basename(files[i])} is silent`); if (i) t += who === said[i - 1].who ? gap * 0.6 : gap; t = Math.round(t * 1000) / 1000; const sec = s.length / SR; parts.push({ at: t, s }); said.push({ who, name: l.name, start: t, end: Math.round((t + sec) * 1000) / 1000, text: l.text, cue: l.cue }); t += sec });
    const seconds = Math.ceil((t + 0.9) * 100) / 100, mix = new Float32Array(Math.round(seconds * SR)); for (const p of parts) { const o = Math.round(p.at * SR); for (let i = 0; i < p.s.length && o + i < mix.length; i++) mix[o + i] += p.s[i] }
    const n60 = Math.ceil(seconds * 60), mouths = [0, 1].map(() => ({ version: 1, seconds, source: 'words', cues: [], loud: { fps: 60, values: new Array(n60).fill(0) }, words: [] })), ends = [0, 0], r3 = v => Math.round(v * 1000) / 1000;
    said.forEach((l, i) => { const w = path.join(tmp, 'line.wav'); fs.writeFileSync(w, wav16(parts[i].s, SR)); const { mouth } = build(decode(w), { text: l.text }), m = mouths[l.who]; if (l.start > ends[l.who]) m.cues.push({ start: r3(ends[l.who]), end: l.start, shape: 'X' }); let e = l.start; for (const c of mouth.cues) { const b = r3(Math.min(l.start + c.end, seconds)); if (b > e) m.cues.push({ start: e, end: b, shape: c.shape }); e = Math.max(e, b) } ends[l.who] = e; mouth.loud.values.forEach((v, k) => { const j = Math.round(l.start * 60) + k; if (j < n60) m.loud.values[j] = v }); for (const x of mouth.words) m.words.push({ word: x.word, start: r3(x.start + l.start), end: r3(x.end + l.start) }) });
    mouths.forEach((m, i) => { if (ends[i] < seconds) m.cues.push({ start: r3(ends[i]), end: seconds, shape: 'X' }); for (let k = m.cues.length - 1; k > 0; k--) if (m.cues[k].shape === m.cues[k - 1].shape) { m.cues[k - 1].end = m.cues[k].end; m.cues.splice(k, 1) } });
    return { seconds, mouths, voice: wav16(mix, SR), lines: said.map(({ cue, ...l }) => l), perfs: [0, 1].map(i => ({ version: 1, cues: said.filter(l => l.who === i && (l.cue.pose || l.cue.emotion)).map(l => ({ t: r3(l.start + 0.1), ...l.cue })) })), notes };
  } finally { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
}
// captions for a talk made from two mouth files: the words of each, broken at pauses and full stops
export function linesOf(mouths, names) {
  const cjk = /[　-ヿ㐀-鿿＀-ﾟ]/, out = []; mouths.forEach((m, who) => { let cur = null; for (const w of m.words || []) { const t = String(w.word).trim(); if (!t) continue; if (cur && (w.start - cur.end > 0.45 || /[.!?。！？…]["'」』)]?$/.test(cur.text) && cur.text.length > 12 || cur.text.length > 90)) cur = null; if (!cur) out.push(cur = { who, name: names[who], start: w.start, end: w.end, text: t }); else { cur.text += (cjk.test(cur.text.slice(-1)) || cjk.test(t[0]) ? '' : ' ') + t; cur.end = w.end } } }); return out.sort((a, b) => a.start - b.start);
}
