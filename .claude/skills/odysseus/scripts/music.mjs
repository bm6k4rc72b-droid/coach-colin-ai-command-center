#!/usr/bin/env node
// Songs, scores and beds made on the maker's own machine, free, and a licence-safe track picked from their own library. guides/sound.md, "Songs on your own machine".
//   node scripts/music.mjs make --prompt "warm lo-fi bed" [--lyrics lyrics.txt] [--seconds 60] [--takes 3] [--seed 1] [--template song] --out folder
//        each take from the engine, ranked (full length, no long silence, loud enough, no clipping), best.wav and song-card.md
//        The engine: a ComfyUI template (ACE-Step, YuE, HeartMuLa: local.mjs templates add song ...), or any music program set in
//        ODYSSEUS_MUSIC_CMD as a JSON list with {out} {prompt} {lyrics} {seconds} {seed} in it (acestep.cpp, a YuE script, MusicGen)
//   node scripts/music.mjs stems song.wav            vocals and the rest, with Demucs (or ODYSSEUS_DEMUCS as a JSON list)
//   node scripts/music.mjs find <library> [--bpm 120] [--seconds 30] [--money yes]   a track the licence sheet allows, nearest the tempo
//        <library>/licences.csv: file,licence,source,commercial (yes or no). A track with no row is never picked.
//        [--project <folder> | --policy copyright-free|licensed --credit-ok yes]: only tracks the project's rights policy allows (rightspolicy.mjs)
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { policyOf, policyFrom, allowedBy, describe, pickPolicy } from './rightspolicy.mjs';

const opts = list => { const o = { _: [] }; for (let i = 0; i < list.length; i++) { const k = list[i]; if (!k.startsWith('--')) { o._.push(k); continue } const v = list[++i]; if (v === undefined) throw Error(`${k} needs a value after it`); o[k.slice(2)] = v } return o };
const here = p => fileURLToPath(new URL(p, import.meta.url));
const AUDIO = /\.(wav|mp3|flac|ogg|m4a|opus|aac)$/i;
const dur = f => Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout) || 0;
// what is wrong with a take, measured: length against the ask, silence, loudness, clipping
export function measure(f, want) {
  const d = dur(f), r = spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-af', 'silencedetect=noise=-40dB:d=0.5,ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr || '';
  let silent = 0; for (const m of r.matchAll(/silence_duration: ([\d.]+)/g)) silent += Number(m[1]);
  const tail = r.split('Summary:').pop(), I = Number((/I:\s*(-?[\d.]+) LUFS/.exec(tail) || [])[1] ?? -70), peak = Number((/Peak:\s*(-?[\d.]+) dBFS/.exec(tail) || [])[1] ?? -70);
  const why = [], sil = d ? silent / d : 1;
  if (want && d < want * 0.85) why.push(`too short: ${d.toFixed(1)} s of ${want}`);
  if (sil > 0.2) why.push(`${sil > 0.45 ? 'half silent' : 'long silences'} (${Math.round(sil * 100)}% silence)`);
  if (I < -30) why.push(`very quiet (${I} LUFS)`);
  if (peak > -0.1) why.push(`clips (peak ${peak} dBFS)`);
  const score = 100 - (want ? 60 * Math.max(0, (want - d) / want) : 0) - 80 * sil - (I < -30 ? 20 : 0) - (peak > -0.1 ? 15 : 0);
  return { seconds: +d.toFixed(2), silence: +sil.toFixed(2), lufs: I, peak, why, score: +score.toFixed(1) };
}
const fill = (args, v) => args.map(a => String(a).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''));

async function make(o) {
  if (!o.prompt || !o.out) throw Error('node scripts/music.mjs make --prompt "what it should sound like" [--lyrics lyrics.txt] [--seconds 60] [--takes 3] --out folder');
  const want = Number(o.seconds || 60), takes = Number(o.takes || 3), seed0 = o.seed !== undefined ? Number(o.seed) : Math.floor(Math.random() * 1e9), lyrics = o.lyrics ? fs.readFileSync(o.lyrics, 'utf8') : '';
  fs.mkdirSync(o.out, { recursive: true });
  const cmd = process.env.ODYSSEUS_MUSIC_CMD ? JSON.parse(process.env.ODYSSEUS_MUSIC_CMD) : null, made = [];
  let engine;
  for (let k = 0; k < takes; k++) {
    const seed = seed0 + k, f = path.join(o.out, `take${k + 1}.wav`); fs.rmSync(f, { force: true });
    if (cmd) {
      engine = `${path.basename(cmd[0])} (ODYSSEUS_MUSIC_CMD)`;
      const r = spawnSync(cmd[0], fill(cmd.slice(1), { out: f, prompt: o.prompt, lyrics, seconds: want, seed }), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      if (r.error) throw Error(`The music program ${cmd[0]} could not start: ${r.error.message}`); if (r.status) throw Error(`The music program stopped: ${(r.stderr || r.stdout || '').trim().split('\n').pop()}`);
    } else {
      const { runTemplate } = await import('./local.mjs'); const name = o.template || 'song'; engine = `ComfyUI template ${name}`;
      const rec = await runTemplate(name, { ...o, prompt: o.prompt, lyrics, seconds: want, seed, out: path.join(o.out, `take${k + 1}`) }), got = rec.files.find(x => AUDIO.test(x));
      if (!got) throw Error(`The ${name} template saved no audio: end it with a Save Audio node`);
      if (spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(rec.out, got), f]).status) throw Error(`ffmpeg could not read the take ${got}`);
    }
    if (!fs.existsSync(f)) throw Error(`Take ${k + 1} made no file at ${f}: the engine must write to {out}`);
    made.push({ take: k + 1, seed, file: f, ...measure(f, want) });
  }
  const ranked = [...made].sort((a, b) => b.score - a.score), best = ranked[0];
  fs.copyFileSync(best.file, path.join(o.out, 'best.wav'));
  const card = ['# Song card', '', `Prompt: ${o.prompt}`, lyrics ? `Lyrics: ${o.lyrics} (${lyrics.trim().split(/\n/).length} lines)` : 'Lyrics: none (instrumental)', `Engine: ${engine}`, `Asked for: ${want} s, ${takes} takes, seeds ${seed0} to ${seed0 + takes - 1}`,
    `Licence: check the model's row in guides/local-ai.md (Licences) before money is made; keep this card with the rights sheet`, '', '| Take | Seed | Length | Silence | Loudness | Score | Why not |', '|---|---|---|---|---|---|---|',
    ...ranked.map(t => `| ${t.take}${t === best ? ' (best)' : ''} | ${t.seed} | ${t.seconds} s | ${Math.round(t.silence * 100)}% | ${t.lufs} LUFS | ${t.score} | ${t.why.join('; ') || '-'} |`), '', 'Listen to the best take before it goes under the film: a number cannot hear a wrong word or a dull hook.'];
  fs.writeFileSync(path.join(o.out, 'song-card.md'), card.join('\n') + '\n');
  console.log(`${takes} takes from ${engine}\n${ranked.map(t => `  take ${t.take} (seed ${t.seed}): ${t.score}${t.why.length ? ' - ' + t.why.join('; ') : ''}`).join('\n')}\nbest: take ${best.take} (seed ${best.seed}): ${path.resolve(o.out, 'best.wav')}\nsong card: ${path.resolve(o.out, 'song-card.md')}${best.why.length ? '\nEven the best take has a fault: make more takes or change the prompt' : ''}`);
}
function stems(o) {
  const f = o._[1]; if (!f || !fs.existsSync(f)) throw Error('node scripts/music.mjs stems song.wav');
  const cmd = process.env.ODYSSEUS_DEMUCS ? JSON.parse(process.env.ODYSSEUS_DEMUCS) : ['demucs'], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-stems-'));
  const r = spawnSync(cmd[0], [...cmd.slice(1), '--two-stems', 'vocals', '-o', tmp, f], { encoding: 'utf8' });
  if (r.error) throw Error('Splitting stems needs Demucs (free, Python): pip install demucs, or set ODYSSEUS_DEMUCS. Ask the maker before installing anything');
  if (r.status) throw Error('Demucs stopped: ' + (r.stderr || '').trim().split('\n').pop());
  const found = []; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (AUDIO.test(e.name)) found.push(p) } }; walk(tmp);
  if (!found.length) throw Error('Demucs wrote no stems');
  const out = o.out || f.replace(/\.\w+$/, '') + '.stems'; fs.mkdirSync(out, { recursive: true });
  for (const p of found) fs.copyFileSync(p, path.join(out, path.basename(p)));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`stems: ${found.map(p => path.basename(p).replace(/\.\w+$/, '')).sort((a, b) => a === 'vocals' ? -1 : b === 'vocals' ? 1 : a.localeCompare(b)).join(', ')}\n${path.resolve(out)} (the vocals for lyric timing: lyrics.mjs; the rest as a bed under a voice: mix.mjs)`);
}
// a small CSV reader: quoted cells with commas and doubled quotes
const csv = t => t.split(/\r?\n/).filter(l => l.trim()).map(l => { const c = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++ } else if (ch === '"') q = false; else cur += ch } else if (ch === '"') q = true; else if (ch === ',') { c.push(cur.trim()); cur = '' } else cur += ch } c.push(cur.trim()); return c });
function find(o) {
  const lib = o._[1]; if (!lib || !fs.existsSync(lib)) throw Error('node scripts/music.mjs find <library folder> [--bpm 120] [--seconds 30] [--money yes]');
  const sheet = path.join(lib, 'licences.csv'); if (!fs.existsSync(sheet)) throw Error(`${sheet} is missing: list every track as file,licence,source,commercial (yes or no). A track with no row is never used`);
  const [head, ...rows] = csv(fs.readFileSync(sheet, 'utf8')), col = k => head.map(h => h.toLowerCase()).indexOf(k);
  if (col('file') < 0 || col('licence') < 0) throw Error(`${sheet} needs the columns file,licence,source,commercial`);
  const lic = new Map(rows.map(r => [r[col('file')].toLowerCase(), { licence: r[col('licence')] || '', source: r[col('source')] || '', commercial: /^y/i.test(r[col('commercial')] || '') }]));
  const files = fs.readdirSync(lib).filter(f => AUDIO.test(f)), unlisted = files.filter(f => !lic.has(f.toLowerCase())), want = Number(o.seconds || 0), bpm = o.bpm ? Number(o.bpm) : null, left = [];
  const cands = [], policy = pickPolicy(o.policy, o['credit-ok'], o.project ? policyOf(o.project) : null);
  if (o.project && !policy) throw Error(`${o.project} has no rights policy yet: ask the maker (copyright-free or licensed) and record it with project.mjs policy ${o.project} --rights copyright-free|licensed`);
  if (policy) console.log(`Rights policy: ${describe(policy)}`);
  for (const f of files.filter(f => lic.has(f.toLowerCase()))) {
    const L = lic.get(f.toLowerCase()), p = path.join(lib, f);
    if (policy) { const why = allowedBy(policy, L.licence); if (why) { left.push(`${f}: ${why}`); continue } }
    const d = dur(p);
    if (o.money === 'yes' && (!L.commercial || /non-?commercial|personal|\bnc\b/i.test(L.licence))) { left.push(`${f}: ${L.licence} does not allow use that earns money`); continue }
    if (want && d < want) { left.push(`${f}: ${d.toFixed(1)} s, shorter than ${want} s`); continue }
    let t = null; if (bpm) { const j = path.join(os.tmpdir(), `ody-beats-${process.pid}.json`); spawnSync(process.execPath, [here('./beats.mjs'), p, '--json', j], { encoding: 'utf8', timeout: 120000 }); try { t = JSON.parse(fs.readFileSync(j, 'utf8')).bpm } catch {} fs.rmSync(j, { force: true }) }
    const off = t && bpm ? Math.min(...[t, t * 2, t / 2].map(x => Math.abs(x - bpm))) : 0;
    cands.push({ f, d, t, off, ...L });
  }
  if (unlisted.length) left.push(`${unlisted.length} track${unlisted.length === 1 ? ' has' : 's have'} no licence row: left out (${unlisted.join(', ')})`);
  if (!cands.length) throw Error(`There is no track in ${lib} that the licence sheet allows here${left.length ? ': ' + left.join('; ') : ''}`);
  cands.sort((a, b) => a.off - b.off || b.d - a.d); const p = cands[0];
  console.log([`pick: ${p.f} (${p.t ? p.t + ' bpm, ' : ''}${p.d.toFixed(1)} s)`, `licence: ${p.licence}, from ${p.source}${/by/i.test(p.licence) ? ' (credit it in the description)' : ''}`, 'Add it to the rights sheet (guides/rights.md, Assets) before it goes in the film', ...left].join('\n'));
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const o = opts(process.argv.slice(2)), c = o._[0];
    if (c === 'make') await make(o); else if (c === 'stems') stems(o); else if (c === 'find') find(o);
    else throw Error('Use make, stems or find (node scripts/music.mjs make --prompt "..." --out folder)');
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
