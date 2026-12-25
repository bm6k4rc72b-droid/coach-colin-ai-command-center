// Voice every HEAR line with Kokoro (free, on this computer), one take per line, and write vo.wav plus lines.json (when each line starts and ends).
//   node sound/voice.mjs <project>
import fs from 'fs'; import path from 'path'; import os from 'os'; import { createRequire } from 'module'; import { pathToFileURL } from 'url';
const d = process.argv[2], KDIR = path.join(os.homedir(), '.odysseus', 'kokoro');
const { KokoroTTS } = await import(pathToFileURL(createRequire(path.join(KDIR, 'package.json')).resolve('kokoro-js')).href);
const say = Object.fromEntries(fs.readFileSync(path.join(d, 'say.md'), 'utf8').split(/\r?\n/).filter(l => !/^\s*#/.test(l)).map(l => l.match(/^\s*(.+?)\s*=\s*(.+?)\s*$/)).filter(Boolean).map(m => [m[1], m[2]]));
const blocks = []; let beat = null;
for (const l of fs.readFileSync(path.join(d, 'script.txt'), 'utf8').split(/\r?\n/)) { const m = l.match(/^\[\d+:\d\d\] \[([^\]]+)\]/); if (m) beat = m[1]; const h = l.match(/^HEAR:\s*(.+)/); if (h) blocks.push({ beat, text: h[1].trim() }) }
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
const GAP = { default: .28, 'Snapback': .18, 'Rehook 1': .45, 'Payoff': .5 };
let rate = 24000, t = .15; const parts = [new Float32Array(Math.round(rate * .15))], lines = [];
for (const b of blocks) {
  let spoken = b.text; for (const [n, s] of Object.entries(say)) spoken = spoken.replace(new RegExp(`\\b${n}\\b`, 'g'), s);
  const out = await tts.generate(spoken, { voice: 'af_heart', speed: 1.0 }); rate = out.sampling_rate;
  const a = out.audio; let s0 = 0, s1 = a.length; while (s0 < s1 && Math.abs(a[s0]) < .01) s0++; while (s1 > s0 && Math.abs(a[s1 - 1]) < .01) s1--; // trim the take's own silence
  const clip = a.slice(Math.max(0, s0 - 240), Math.min(a.length, s1 + 480)), dur = clip.length / rate;
  lines.push({ beat: b.beat, text: b.text, start: +t.toFixed(3), end: +(t + dur).toFixed(3) });
  const gap = GAP[b.beat] ?? GAP.default; parts.push(clip, new Float32Array(Math.round(rate * gap))); t += dur + gap;
}
parts.push(new Float32Array(Math.round(rate * .9)));
const n = parts.reduce((s, p) => s + p.length, 0), buf = Buffer.alloc(44 + n * 2); let o = 44;
buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
for (const p of parts) for (const v of p) { buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), o); o += 2 }
fs.writeFileSync(path.join(d, 'sound', 'vo.wav'), buf);
fs.writeFileSync(path.join(d, 'sound', 'lines.json'), JSON.stringify({ seconds: +(n / rate).toFixed(3), lines }, null, 1));
console.log(`vo.wav ${(n / rate).toFixed(1)} s, ${lines.length} lines`); for (const l of lines) console.log(`${l.start.toFixed(2).padStart(6)}-${l.end.toFixed(2).padStart(6)}  ${l.beat.padEnd(11)} ${l.text}`);
