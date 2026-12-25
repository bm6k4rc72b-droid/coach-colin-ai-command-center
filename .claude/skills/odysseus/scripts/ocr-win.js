// The word reader that is already in Windows 10 and 11 (Windows.Media.Ocr), so the words on screen are read back with nothing to install:
// no Python, no download, nothing leaves the computer. ocr.mjs and bandcheck.mjs use it when RapidOCR is not there.
// It gives no confidence, so every frame is read twice (as it is, and enlarged): a line both readings agree on is trusted (0.9), any
// other is a smudge (0.5), which the checks leave alone. It reads the languages Windows has installed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const near = (a, b) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return w > 0 && h > 0 && w * h > 0.4 * Math.min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1])); };
const flat = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
// both readings of a frame -> the first one with a confidence: 0.9 where the second says the same in the same place, else 0.5
export const agree = (one, two) => one.map(w => ({ ...w, conf: two.some(v => near(w.box, v.box) && flat(v.text) === flat(w.text)) ? 0.9 : 0.5 }));

// a word the reader got wrong here but right in another frame ("FINEST MTORS" where "FINEST MOTORS" stands) is not a typo on screen. Captions
// share one place, so the place alone proves nothing: the rest of the line must agree too, and the line must still be there in every frame between
const lev = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, k) => k); for (let x = 1; x <= a.length; x++) { let p = d[0]; d[0] = x; for (let z = 1; z <= b.length; z++) { const t = d[z]; d[z] = Math.min(d[z] + 1, d[z - 1] + 1, p + (a[x - 1] === b[z - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
const parts = s => String(s).toLowerCase().split(/\s+/).map(x => x.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean), latin = s => s.match(/[a-z][a-z'-]+/g) || [];
const still = (a, b) => near(a.box, b.box) && lev(flat(a.text), flat(b.text)) <= flat(a.text).length * 0.3;
export function misread(word, line, frames, known) {
  const A = parts(line.text), here = frames.findIndex(f => f.words.includes(line)); if (A.length < 2) return false; // one word alone: nothing else on the line to agree
  // every word that differs is a slip of this reading: a known word there, one or two letters off, and unknown here
  const slip = (a, b) => { const k = latin(b); return k.length === 1 && k[0].length >= 4 && known(k[0]) && !latin(a).every(known) && lev(a, b) <= (a.length > 5 ? 2 : 1); };
  const right = v => { const B = parts(v.text); return near(line.box, v.box) && B.length === A.length && A.every((a, n) => a === B[n] || slip(a, B[n])) && A.some((a, n) => a !== B[n] && latin(a).includes(word)); };
  for (const way of [-1, 1]) for (let n = here + way; frames[n] && frames[n].words.some(v => still(line, v)); n += way) if (frames[n].words.some(right)) return true;
  return false;
}

const SCRIPT = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
[void][Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
[void][Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics,ContentType=WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Get-Done($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(); $t.Result }
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if ($null -eq $engine) { throw 'no language to read with' }
if (-not $env:ODY_OCR_DIR) { 'ready'; exit 0 }
foreach ($p in (Get-ChildItem -LiteralPath $env:ODY_OCR_DIR -Filter *.png | Sort-Object Name)) {
  $f = Get-Done ([Windows.Storage.StorageFile]::GetFileFromPathAsync($p.FullName)) ([Windows.Storage.StorageFile])
  $s = Get-Done ($f.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
  $d = Get-Done ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($s)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $b = Get-Done ($d.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $r = Get-Done ($engine.RecognizeAsync($b)) ([Windows.Media.Ocr.OcrResult])
  $lines = @(foreach ($l in $r.Lines) { $q = @($l.Words | ForEach-Object { $_.BoundingRect }); @{ text = $l.Text; x0 = ($q | ForEach-Object { $_.X } | Measure-Object -Minimum).Minimum; y0 = ($q | ForEach-Object { $_.Y } | Measure-Object -Minimum).Minimum; x1 = ($q | ForEach-Object { $_.X + $_.Width } | Measure-Object -Maximum).Maximum; y1 = ($q | ForEach-Object { $_.Y + $_.Height } | Measure-Object -Maximum).Maximum } })
  $b.Dispose(); $s.Dispose()
  ConvertTo-Json -Compress -Depth 4 @{ frame = $p.Name; w = $d.PixelWidth; h = $d.PixelHeight; lines = $lines }
}
`;
const ps = env => spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', SCRIPT.replace(/"/g, '\\"')], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 1800000, windowsHide: true, env: { ...process.env, ...env } });
let ready; // asked once a run; ODYSSEUS_OCR=python leaves the Windows reader out
export const winReader = () => ready ??= process.platform === 'win32' && process.env.ODYSSEUS_OCR !== 'python' && /ready/.test(ps({ ODY_OCR_DIR: '' }).stdout || '');

// every picture in a folder, in the shape ocr.mjs keeps: [{ frame, words: [{ text, conf, box in shares }], small: [text] }]
export function readFolder(dir, small = 0) {
  const pics = fs.readdirSync(dir).filter(f => /\.(jpg|jpeg|png)$/i.test(f)).sort(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-winocr-'));
  try {
    // a = as it is, b = enlarged for the second reading, s = the phone-feed size, put back up so the reader's smallest-letter limit is not what is tested
    const run = pics.length > 1 && pics.every((f, i) => f === `${pics[0][0]}${String(i + 1).padStart(4, '0')}.jpg`), cap = 'scale=min(iw\\,4000):-2'; // numbered frames of one film: one ffmpeg for all of them
    (run ? [pics[0][0] + '%04d.jpg'] : pics).forEach((f, i) => { const n = run ? '%05d' : String(i).padStart(5, '0'), src = path.join(dir, f), one = run ? ['-start_number', '0'] : ['-frames:v', '1'];
      const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-filter_complex', `[0:v]${cap},split=${small ? 3 : 2}[a][b0]${small ? '[s0]' : ''};[b0]scale=iw*1.5:-2:flags=lanczos,eq=contrast=1.15[b]${small ? `;[s0]scale=iw*${small}:-2:flags=area,scale=iw*2:-2:flags=bicubic[s]` : ''}`,
        '-map', '[a]', ...one, path.join(tmp, `${n}a.png`), '-map', '[b]', ...one, path.join(tmp, `${n}b.png`), ...(small ? ['-map', '[s]', ...one, path.join(tmp, `${n}s.png`)] : [])], { encoding: 'utf8' });
      if (r.status) throw Error(`ffmpeg could not read ${f}: ${String(r.stderr).trim().split('\n').pop()}`); });
    const r = ps({ ODY_OCR_DIR: tmp }), got = {}; for (const l of String(r.stdout).split(/\r?\n/)) if (l.startsWith('{')) { const j = JSON.parse(l); got[j.frame] = [].concat(j.lines || []).filter(Boolean).map(x => ({ text: x.text, box: [x.x0 / j.w, x.y0 / j.h, x.x1 / j.w, x.y1 / j.h] })); }
    if (Object.keys(got).length !== pics.length * (small ? 3 : 2)) throw Error('the Windows reader stopped: ' + String(r.stderr || '').trim().split('\n')[0].slice(0, 200));
    return pics.map((f, i) => { const n = String(i).padStart(5, '0'), o = { frame: f, words: agree(got[n + 'a.png'], got[n + 'b.png']) }; if (small && o.words.length) o.small = got[n + 's.png'].map(w => w.text); return o; });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
