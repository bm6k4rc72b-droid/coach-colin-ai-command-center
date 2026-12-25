// Join the voice takes in sound/fish (01.mp3 ... one per HEAR line) into vo.wav and lines.json, with the same gaps per beat as voice.mjs.
//   node sound/join.mjs <project>
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const d = process.argv[2], R = 44100, old = JSON.parse(fs.readFileSync(path.join(d, 'sound', 'Old', 'lines-kokoro.json'), 'utf8')).lines;
const GAP = { default: .28, 'Snapback': .18, 'Rehook 1': .45, 'Payoff': .5 };
let t = .15; const parts = [new Float32Array(Math.round(R * .15))], lines = [];
old.forEach((b, i) => {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(d, 'sound', 'fish', String(i + 1).padStart(2, '0') + '.mp3'), '-f', 'f32le', '-ac', '1', '-ar', String(R), '-'], { maxBuffer: 1 << 28 });
  const a = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4); let s0 = 0, s1 = a.length;
  while (s0 < s1 && Math.abs(a[s0]) < .01) s0++; while (s1 > s0 && Math.abs(a[s1 - 1]) < .01) s1--; // trim the take's own silence
  const clip = a.slice(Math.max(0, s0 - 440), Math.min(a.length, s1 + 880)), dur = clip.length / R;
  lines.push({ beat: b.beat, text: b.text, start: +t.toFixed(3), end: +(t + dur).toFixed(3) });
  const gap = GAP[b.beat] ?? GAP.default; parts.push(clip, new Float32Array(Math.round(R * gap))); t += dur + gap;
});
parts.push(new Float32Array(Math.round(R * .9)));
const n = parts.reduce((s, p) => s + p.length, 0), buf = Buffer.alloc(44 + n * 2); let o = 44;
buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(R, 24); buf.writeUInt32LE(R * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
for (const p of parts) for (const v of p) { buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), o); o += 2 }
fs.writeFileSync(path.join(d, 'sound', 'vo.wav'), buf);
fs.writeFileSync(path.join(d, 'sound', 'lines.json'), JSON.stringify({ seconds: +(n / R).toFixed(3), voice: 'Fish Audio, Engaging Storyteller', lines }, null, 1));
console.log(`vo.wav ${(n / R).toFixed(1)} s`); for (const l of lines) console.log(`${l.start.toFixed(2).padStart(6)}-${l.end.toFixed(2).padStart(6)}  ${l.beat}`);
