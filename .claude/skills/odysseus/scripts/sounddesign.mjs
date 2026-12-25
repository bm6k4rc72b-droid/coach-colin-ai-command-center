// Sound design, planned and measured. The mix (mix.mjs, soundcheck.mjs) makes the sound loud and clean; this makes it TELL the story:
// every action heard, every place heard, big moves layered across the spectrum, one sound palette, music that enters and leaves
// like a trailer, and the voice in its own pocket. See guides/sound.md, "Sound design".
//   node scripts/sounddesign.mjs spot order.json [--palette "gritty bass hits, glitch whooshes"] [--realism emotional:"nature sounds"]
//        [--music-in 0.0] [--music-out 41.5] [--out spots.md]
//       the spotting sheet, from the pins (pins.mjs order): each pin's Sound line, plus a sound for every action in Body and Objects
//       that has none, footsteps at the walk's rhythm, a whoosh that starts before every fast camera move, an ambience change at every
//       new place, a riser into every reveal and the silence after it. Impacts and big moves get three layers (low, mid, high).
//       Writes spots.md (to read) and spots.json (for check).
//   node scripts/sounddesign.mjs check spots.json film.mp4 [--voice voice.wav --music music.wav] [--tol 2]
//       measured against the film:
//         coverage   every planned hit, foley and whoosh is heard within --tol frames (a whoosh may swell 0.2-0.6 s early)   >= 90 %
//         layering   at each impact the low (<150 Hz), mid (150 Hz-2 kHz) and high (>4 kHz) bands rise together, 2 of 3     >= 60 %
//         sameness   one sample repeated unchanged (pitch, length, layers): no group of more than 3                          <= 3
//         silence    each planned silence drops at least 10 dB under what came before
//         pocket     with --voice and --music (the music AS IT SITS IN THE MIX, after its EQ and ducking, not the raw song): the music dips at least 3 dB in 1-4 kHz while the voice speaks (the voice's pocket)
//         ending     the music ends on a tail (reverb or a ring of 0.4 s or more), never a slammed brake
//         names      after bind: every cue resolved to a real file; a name the library does not know fails (never a silent default)
//         covered    with --music: music or a planned silence (kind silence, with why and back) under the whole film; a gap of
//                    2.5 s or more with neither fails
// Exit 2 on any FAIL. Needs ffmpeg.
//   node scripts/sounddesign.mjs script order.json|spots.json --text script.txt [--words words.json] [--out sound/script.md]
//       the sound script, written before any sound is fetched: a bed per scene, then per cue its time, cause, place (near, far,
//       behind a wall, on a phone), material, layer (place, contact, feeling or cut), priority (front, support, back) and the words
//       said over it. Times read "pending alignment" until the real voice is lined up (--words).
//   node scripts/sounddesign.mjs make spots.json --project <folder> [--only c03,c07]
//       free foley from words, first choice when earshot is installed (Leonxlnx/earshot, MIT, Python, offline; it renders fresh
//       takes from CC0 and public-domain recordings, no AI model): every cue with no file is rendered into
//       <project>/assets/sounds/earshot/ with a catalog.json and a CC0 row on rights.md. A take earshot has no sound for, or
//       that fails sfxcheck.mjs (clicks, cut tail, clipping; slow or double attack on a hit), is left for find. Then bind.
//   node scripts/sounddesign.mjs find spots.json --project <folder> [--money yes] [--n 4] [--only c03,c07]
//       every cue with no file yet (never bound, or "no match") is searched on Openverse (openly licensed sounds from Freesound,
//       Jamendo, ccMixter and more; no key). The first result that is licensed for this film (CC0 first, then the shortest that
//       fits a hit) is saved to <project>/assets/sounds/openverse/ with a catalog.json, and its row goes on rights.md with the
//       credit. Then bind --library <project>/assets/sounds/openverse binds them with their licences. Only the cue words leave the machine.
//   node scripts/sounddesign.mjs bind spots.json --library <folder> [--limit 3] [--style B6] [--temp]
//       finds each cue's file in a sound library: its catalog.json or audio-selection.json if it has one (the stickman kit's format),
//       else the file names and folders. Scores tags x2, roles x4, category x1, +2 for the style; never a random file ("no match"
//       instead). Measures where the hit starts inside each chosen file (its onset) and stores asset, sha256, licence, credit,
//       status (final, temp or needs-clearance) and onset in spots.json; the file is placed at t - onset so its hit lands on t.
//   node scripts/sounddesign.mjs verify spots.json film.mp4 [--tol 2] [--rise 8]
//       every bound hit is heard in the final mix within --tol frames of its time (the same rise test as cues.mjs).
//       Prints present or missing per cue; exit 2 on any missing.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2), cmd = argv[0];
const opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : undefined; };
const usage = 'node scripts/sounddesign.mjs spot order.json [--palette "..."] [--realism emotional:"..."] [--music-in s] [--music-out s] | check spots.json film.mp4 [--voice v.wav --music m.wav] [--tol 2] | script order.json|spots.json --text script.txt [--words words.json] [--out sound/script.md] | make spots.json --project <folder> [--only c03,c07] | find spots.json --project <folder> [--money yes] [--n 4] [--only c03,c07] | bind spots.json --library <dir> [--limit 3] [--style B6] [--temp] [--rebind] | verify spots.json film.mp4 [--tol 2]';
// shared: mono samples, 10 ms levels in dB, where a file's hit starts
const samples = (f, SR) => { const b = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vn', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }).stdout || Buffer.alloc(0); const n = Math.floor(b.length / 4); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + n * 4)); };
const levels = (S, SR) => { const h = Math.round(SR / 100), e = []; for (let i = 0; i + h <= S.length; i += h) { let s = 0; for (let k = 0; k < h; k++) s += S[i + k] * S[i + k]; e.push(10 * Math.log10(s / h + 1e-12)); } return e; };
const onsetOf = f => { const L = levels(samples(f, 22050), 22050); for (let i = 0; i < L.length; i++) if (L[i] > -60 && L[i] - (i ? L[i - 1] : -120) >= 8) return +(i * 0.01).toFixed(2); return 0; };
const HIT = ['impact', 'foley', 'whoosh', 'hard'];
const isBound = s => s.asset || s.match === 'no match' || s.name;

// what a word in a pin sounds like
const KIND = [
  [/\b(silence|silent|quiet|nothing|cuts? out|drops? out)\b/i, 'silence'],
  [/\b(riser|swell|rise|build|suck ?back|reverse)\b/i, 'riser'],
  [/\b(whoosh|swish|swoosh|whip|zip)\b/i, 'whoosh'],
  [/\b(footsteps?|steps?|walks?|walking|runs?|running|stomps?)\b/i, 'steps'],
  [/\b(ambien\w*|room tone|hum|wind|rain|traffic|birds|crowd|sea|waves)\b/i, 'ambience'],
  [/\b(hit|hits|thud|impact|slam|slams|crash|bang|punch|falls?|fell|drops?|smash|lands?|boom|explod\w*|kick|knock)\b/i, 'impact'],
  [/\b(cloth|rustle|creak|pour|clink|scrape|click|tap|sets? down|picks? up|opens?|closes?|grab\w*|rip|tear|snap|glass|cup)\b/i, 'foley'],
];
const kindOf = s => (KIND.find(([re]) => re.test(s)) || [null, 'hard'])[1];
const ACTION = /\b(falls?|fell|hits?|drops?|slams?|lands?|crash\w*|punch\w*|kicks?|throws?|breaks?|smash\w*|sets? down|picks? up|opens?|closes?|grabs?|pours?|walks?|runs?|steps?|jumps?|knocks?|explod\w*|tears?|rips?|snaps?)\b/i;
const FAST = /\b(whip|snap|crash zoom|quick zoom|fast (push|zoom|pan|move)|rush|swish)\b/i;
// each transition's own sound (guides/editing.md, Transitions): the cue name find and bind search for
export const TRANS_SOUND = [[/grid/i, 'phone typing clicks'], [/spiral/i, 'long swoosh'], [/cursor|mouse/i, 'mouse click'], [/film (erase|burn|wipe)|erase/i, 'camera shutter'], [/light leak|flare/i, 'shimmer riser'], [/whip/i, 'whoosh'], [/glitch/i, 'digital glitch stutter'], [/page|paper|fold/i, 'paper flip'], [/zoom (through|into|in)|push through/i, 'air rush']];
const LAYERS = { impact: 'low thump under 150 Hz + mid body + high crack or click (three quiet layers, never one loud one)', whoosh: 'low air + mid swish + high hiss, swelling into the move', riser: 'a swell or the reversed first beat of the music, cut dead on the reveal' };
const blank = v => !v || /^(filled|none|-|n\/a|\[.*\])$/i.test(String(v).trim());

if (cmd === 'spot') {
  const f = argv[1]; if (!f || !fs.existsSync(f)) { console.log(usage); process.exit(1); }
  const O = JSON.parse(fs.readFileSync(f, 'utf8')), fps = O.fps || 30, spots = [];
  let pan = 0; const add = (t, kind, what, why) => spots.push({ t: +Math.max(0, t).toFixed(3), frame: Math.round(Math.max(0, t) * fps), kind, what, why, layers: LAYERS[kind] || '', pan: ['impact', 'foley', 'whoosh', 'hard'].includes(kind) ? pan : 0, shot: curShot });
  const panOf = p => { const w = ((p.Cast || '').split(';')[0].split('@')[1] || '').toLowerCase(); return /left/.test(w) ? -0.6 : /right/.test(w) ? 0.6 : 0; }; let curShot = null;
  const realism = opt('realism'); let lastPlace = null;
  for (const s of O.shots) {
    curShot = s.id || s.n; pan = 0;
    const place = s.place || s.Place || (s.pins[0] || {}).Background;
    if (!blank(place) && place !== lastPlace) add(lastPlace ? s.a - 0.5 : s.a, 'ambience', `the sound of ${place}, quiet, under the whole shot${lastPlace ? ' (starts 0.5 s before the cut)' : ''}`, lastPlace ? 'a pre-lap: the new place is heard before it is seen' : 'every place has a sound');
    lastPlace = place;
    if (FAST.test(s.move || '')) add(s.a - 0.35, 'whoosh', `into "${s.move}"`, 'a fast camera move: the whoosh starts 0.2-0.6 s before it');
    const tr = s.transition || s.Transition, ts = tr && TRANS_SOUND.find(([re]) => re.test(tr));
    if (ts) { const k = /whoosh|swoosh|rush/.test(ts[1]) ? 'whoosh' : 'hard'; add(s.a - 0.06, k, ts[1], `the "${tr}" transition has its own sound, starting just before the change`); spots[spots.length - 1].search = ts[1]; }
    s.pins.forEach((p, i) => {
      pan = panOf(p);
      const next = s.pins[i + 1], sound = p.Sound;
      if (!blank(sound)) for (const part of String(sound).split(/[;,+]| and /).map(x => x.trim()).filter(Boolean)) {
        const k = kindOf(part);
        if (k === 'steps') { const gap = /run/i.test(part + (p.Body || '')) ? 0.33 : 0.5, end = next ? next.t : s.b; for (let t = p.t; t < end - 0.05; t += gap) add(t, 'foley', 'footstep: ' + part, `on the walk's rhythm, every ${gap} s`); }
        else add(k === 'riser' ? p.t - 0.8 : p.t, k, part, 'the pin says so');
      }
      const act = [p.Body, p.Objects].filter(x => !blank(x)).join('; '), m = act.match(ACTION);
      if (m && (blank(sound) || !ACTION.test(sound) && kindOf(sound) === 'ambience')) add(p.t, /walk|run|step/i.test(m[0]) ? 'foley' : /fall|fell|hit|slam|land|crash|punch|kick|smash|explod|knock|drop/i.test(m[0]) ? 'impact' : 'foley', `${m[0]} (${act.slice(0, 60)})`, 'an action with no sound: every action is heard');
      if (FAST.test(p.Camera || '') && !FAST.test((s.pins[i - 1] || {}).Camera || '')) add(p.t - 0.35, 'whoosh', 'camera: ' + p.Camera, 'a fast camera move');
      if (/\breveal/i.test(act + ' ' + (sound || ''))) { add(p.t - 0.8, 'riser', 'into the reveal', 'a rise, then nothing'); add(p.t + 0.05, 'silence', 'on the reveal', 'the cut to silence makes the reveal land'); }
    });
  }
  if (opt('music-in')) add(+opt('music-in') - 1, 'riser', 'the reversed first beat of the song (or its reversed tail), easing into the music', 'music never starts cold');
  if (opt('music-out')) { add(+opt('music-out'), 'impact', 'the last beat: cut before the next one, a reverb tail (a large hall) of 1.5 s or more', 'music never slams to a stop'); }
  spots.sort((x, y) => x.t - y.t);
  for (const x of spots) if (x.kind === 'silence' && !x.back) { x.dur = x.dur || 1; x.back = 'the next line or beat brings the sound back'; }
  const thinShots = O.shots.filter(s => s.kind !== 'talk' && spots.filter(x => x.shot === (s.id || s.n) || (x.t >= s.a && x.t < s.b)).length < 3).map(s => s.id || s.n);
  // a near-duplicate at the same moment is one sound
  const out = spots.filter((x, i) => !spots.slice(0, i).some(y => y.kind === x.kind && Math.abs(y.t - x.t) < 0.08));
  const json = (opt('out') || path.join(path.dirname(f), 'spots.md')).replace(/\.md$/, '.json');
  fs.writeFileSync(json, JSON.stringify({ fps, palette: opt('palette') || null, realism: realism || 'literal', spots: out }, null, 1));
  const md = [`# Spotting sheet (${out.length} sounds, ${O.seconds} s)`, '',
    `**Palette:** ${opt('palette') || 'NOT SET: choose one family for the whole video (gritty bass hits for sport, clean bells for corporate, glitch for tech) and take every sound from it. Mixed random packs sound like nobody chose.'}`,
    `**Realism:** ${realism ? realism.replace(/^emotional:?/, 'emotional: every sound from ') : 'literal (each thing sounds like itself). Emotional realism swaps them for one family that says how it feels: coffee grounds as cracking ice, a pour as a wave.'}`, '',
    '| Time | Frame | Kind | Sound | Pan | Layers | Why |', '|---|---|---|---|---|---|---|',
    ...out.map(x => `| ${x.t.toFixed(2)} | ${x.frame} | ${x.kind} | ${x.what.replace(/\|/g, '/')} | ${x.pan < 0 ? 'left' : x.pan > 0 ? 'right' : 'centre'} | ${x.layers} | ${x.why} |`), '',
    thinShots.length ? `**Thin shots** (fewer than 3 sounds; a good shot carries 3 to 5 layers: the place, the action, an accent, a sound for what is NOT seen such as a siren or radio off screen, and the body close up such as breathing): ${thinShots.join(', ')}` : 'Every shot carries at least 3 sounds.', '',
    'Things that make no real sound (a strawberry exploding, a spell) get an invented one: two real sounds layered and shaped (chewing + breaking bones, low-passed = wet and mushy). Low-pass for underwater or far away, high-pass for small and thin. No riser? Reverse an impact. Pan each sound to where its thing is, and move the pan with it.', '',
    'Land every hit on its frame or one frame early, never late. Under the voice keep the effects blended; with no voice they lead.',
    `Then: node scripts/sounddesign.mjs check ${path.basename(json)} film.mp4 --voice voice.wav --music music.wav`].join('\n');
  fs.writeFileSync(json.replace(/\.json$/, '.md'), md);
  const by = k => out.filter(x => x.kind === k).length;
  console.log(`Wrote ${json.replace(/\.json$/, '.md')} and spots.json: ${out.length} sounds (${by('impact')} impacts, ${by('foley')} foley, ${by('whoosh')} whooshes, ${by('ambience')} ambiences, ${by('riser')} risers, ${by('silence')} silences, ${by('hard')} other).`);
  const silentActions = out.filter(x => /no sound/.test(x.why)).length;
  if (silentActions) console.log(`${silentActions} action(s) had no Sound line in their pin: added here. Put them in the pins too.`);
  if (thinShots.length) console.log(`Thin shots (under 3 sounds): ${thinShots.join(', ')}.`);
  if (!opt('palette')) console.log('No --palette: say the one family of sounds this video uses.');
  process.exit(0);
}

if (cmd === 'check') {
  const [sj, film] = [argv[1], argv[2]]; if (!sj || !film || !fs.existsSync(sj) || !fs.existsSync(film)) { console.log(usage); process.exit(1); }
  const P = JSON.parse(fs.readFileSync(sj, 'utf8')), fps = P.fps || 30, tol = +(opt('tol') || 2) / fps, SR = 22050, HOP = 0.01;
  const pcm = (f, af) => { const b = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vn', '-af', 'aresample=async=1:first_pts=0' + (af ? ',' + af : ''), '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }).stdout; return new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4)); };
  const env = S => { const h = Math.round(SR * HOP), e = []; for (let i = 0; i + h <= S.length; i += h) { let s = 0; for (let k = 0; k < h; k++) s += S[i + k] * S[i + k]; e.push(10 * Math.log10(s / h + 1e-12)); } return e; };
  const A = pcm(film), E = env(A); if (!E.length) { console.log('No sound in ' + film); process.exit(2); }
  const bands = [env(pcm(film, 'lowpass=f=150')), env(pcm(film, 'highpass=f=150,lowpass=f=2000')), env(pcm(film, 'highpass=f=4000'))];
  const at = t => Math.max(0, Math.min(E.length - 1, Math.round(t / HOP)));
  const rise = (e, i) => e[i] - (i < 5 ? -120 : Math.min(...e.slice(i - 5, i).concat(e[i])));
  const onsets = []; for (let i = 0; i < E.length; i++) if (E[i] > -50 && rise(E, i) >= 6 && !(onsets.length && i - onsets.at(-1) < 6)) onsets.push(i);
  const res = []; const add = (name, ok, val, want) => res.push({ name, ok, val, want });
  // coverage
  const need = P.spots.filter(s => ['impact', 'foley', 'whoosh', 'hard'].includes(s.kind)), miss = [];
  for (const s of need) { const lo = s.t - tol - (s.kind === 'whoosh' ? 0.6 : 0), hi = s.t + tol + (s.kind === 'whoosh' ? 0.35 : 0); if (!onsets.some(i => i * HOP >= lo && i * HOP <= hi)) miss.push(s); }
  const cov = need.length ? 1 - miss.length / need.length : 1;
  add('planned sounds heard', cov >= 0.9, `${Math.round(cov * 100)} % (${need.length - miss.length}/${need.length})`, `>= 90 %${miss.length ? '; missing: ' + miss.slice(0, 5).map(s => `${s.t.toFixed(2)} s ${s.kind} "${s.what.slice(0, 30)}"`).join(', ') : ''}`);
  // layering at impacts
  const imp = P.spots.filter(s => s.kind === 'impact'); let lay = 0; const flat = [];
  const med = e => { const x = [...e].sort((a, b) => a - b); return x[Math.floor(x.length / 2)]; }, bm = bands.map(med);
  for (const s of imp) { const i0 = at(s.t - tol), i1 = at(s.t + 0.08 + tol); const n = bands.filter((b, k) => Math.max(...b.slice(i0, i1 + 1)) - Math.max(bm[k], Math.min(...b.slice(Math.max(0, i0 - 10), i0 + 1))) >= 6).length; if (n >= 2) lay++; else flat.push(s.t.toFixed(2)); }
  if (imp.length) add('impacts layered (2 of 3 bands)', lay / imp.length >= 0.6, `${lay}/${imp.length}`, `>= 60 %${flat.length ? '; thin at ' + flat.slice(0, 5).join(', ') + ' s: add a low thump or a high crack' : ''}`);
  // sameness: the same sample unchanged
  const W = Math.round(0.1 * SR), snip = onsets.map(i => A.subarray(i * Math.round(SR * HOP), i * Math.round(SR * HOP) + W)).filter(x => x.length === W);
  const corr = (x, y) => { let s = 0, a = 0, b = 0; for (let k = 0; k < W; k++) { s += x[k] * y[k]; a += x[k] * x[k]; b += y[k] * y[k]; } return s / Math.sqrt(a * b + 1e-12); };
  const grp = new Array(snip.length).fill(-1); let ng = 0, biggest = 1, bigAt = null;
  for (let i = 0; i < snip.length; i++) { if (grp[i] >= 0) continue; grp[i] = ng; let c = 1; for (let j = i + 1; j < snip.length; j++) if (grp[j] < 0 && corr(snip[i], snip[j]) > 0.97) { grp[j] = ng; c++; } if (c > biggest) { biggest = c; bigAt = (onsets[i] * HOP).toFixed(2); } ng++; }
  add('one sample repeated unchanged', biggest <= 3, biggest, `<= 3${biggest > 3 ? ` (first at ${bigAt} s): pitch it, trim it, or layer another under it each time` : ''}`);
  // panning: a sound for something on one side is heard on that side
  const st = (() => { const b = spawnSync('ffmpeg', ['-v', 'error', '-i', film, '-vn', '-af', 'aresample=async=1:first_pts=0', '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }).stdout; return new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4)); })();
  const sided = P.spots.filter(x => x.pan && x.kind !== 'ambience'); let panOk = 0; const panBad = [];
  for (const x of sided) { const i0 = Math.round((x.t - tol) * SR) * 2, i1 = Math.round((x.t + 0.15) * SR) * 2; let l = 0, r = 0; for (let k = Math.max(0, i0); k < Math.min(st.length - 1, i1); k += 2) { l += st[k] ** 2; r += st[k + 1] ** 2; } const db = 10 * Math.log10((r + 1e-12) / (l + 1e-12)); if (x.pan > 0 ? db >= 2 : db <= -2) panOk++; else panBad.push(`${x.t.toFixed(2)} s wants ${x.pan > 0 ? 'right' : 'left'} (${db.toFixed(1)} dB)`); }
  if (sided.length) add('sounds panned to their side', panOk / sided.length >= 0.7, `${panOk}/${sided.length}`, `>= 70 %${panBad.length ? '; ' + panBad.slice(0, 3).join(', ') : ''}: pan each sound to where its thing is on screen`);
  // silences
  const sil = P.spots.filter(s => s.kind === 'silence'), loud = s => { const b = E.slice(at(s.t - 0.5), at(s.t)), a = E.slice(at(s.t + 0.1), at(s.t + 0.4)); return Math.max(...b) - Math.max(...a); };
  if (sil.length) { const bad = sil.filter(s => loud(s) < 10); add('planned silences', !bad.length, `${sil.length - bad.length}/${sil.length}`, `each drops >= 10 dB${bad.length ? '; not at ' + bad.map(s => s.t.toFixed(2)).join(', ') + ' s' : ''}`); }
  // the voice's pocket in the music
  if (opt('voice') && opt('music')) {
    const V = env(pcm(opt('voice'))), M = env(pcm(opt('music'), 'highpass=f=1000,lowpass=f=4000')), Mall = env(pcm(opt('music')));
    const on = [], off = [], onAll = [], offAll = []; for (let i = 0; i < Math.min(V.length, M.length); i++) { if (M[i] < -70) continue; if (V[i] > -35) { on.push(M[i]); onAll.push(Mall[i]); } else if (V[i] < -55) { off.push(M[i]); offAll.push(Mall[i]); } }
    if (on.length > 50 && off.length > 50) { const dip = med(off) - med(on), duck = med(offAll) - med(onAll); add('the voice\'s pocket in the music (1-4 kHz)', dip >= 3, `${dip.toFixed(1)} dB (the whole music ducks ${duck.toFixed(1)} dB)`, '>= 3 dB: carve the mids where the voice lives, do not only turn the music down'); }
    else add('the voice\'s pocket in the music (1-4 kHz)', true, 'not enough voice or music to measure', '-');
  }
  // the music's ending: a tail, not a brake
  { const src = opt('music') ? env(pcm(opt('music'))) : E; let last = src.length - 1; while (last > 0 && src[last] < -60) last--; const pk = Math.max(...src.slice(Math.max(0, last - 300), last + 1)); let j = last; while (j > 0 && src[j] < pk - 6) j--; const tail = (last - j) * HOP;
    add('the music ends on a tail', tail >= 0.4, `${tail.toFixed(2)} s`, '>= 0.4 s of ring or reverb after the last beat (cut before the next beat, add a hall reverb); a hard stop feels like slammed brakes'); }
  // cue names that resolve: after bind, a cue with no file stops the build (never a silent default or one stamp for every cue)
  if (P.spots.some(isBound)) { const un = P.spots.filter(s => s.kind !== 'silence' && isBound(s) && !s.asset); add('cue names resolve to files', !un.length, `${P.spots.filter(s => s.asset).length} bound, ${un.length} not`, `every named cue has its file${un.length ? '; no file for: ' + un.slice(0, 6).map(s => `${s.id || s.t.toFixed(2) + ' s'} "${(s.name || s.what).slice(0, 30)}"`).join(', ') + ': rename the cue to a sound the library has, or add the file' : ''}`); }
  // music or a planned silence under the whole film
  if (opt('music')) {
    const M = env(pcm(opt('music'))), len = E.length * HOP, quiet = [];
    const planned = P.spots.filter(s => s.kind === 'silence' && s.why && s.back).map(s => [s.t, typeof s.back === 'number' ? s.back : s.t + (+s.dur || 1)]);
    let from = null; const last = Math.floor((len - 0.5) / HOP), close = end => { if (from !== null && end - from >= 2.5 - 1e-6) quiet.push([from, end]); from = null; };
    for (let i = 0; i <= last; i++) { const t = i * HOP, gap = (M[i] ?? -120) < -50 && !planned.some(([a, b]) => t >= a && t <= b); if (gap && from === null) from = t; else if (!gap) close(t); }
    close((last + 1) * HOP);
    add('music or a planned silence throughout', !quiet.length, quiet.length ? `${quiet.length} gap(s)` : 'covered', `no gap of 2.5 s or more with neither${quiet.length ? '; at ' + quiet.slice(0, 4).map(([a, b]) => `${a.toFixed(1)}-${b.toFixed(1)} s`).join(', ') + ': extend the music, or plan the silence in spots.json (kind "silence", t, dur, why, back)' : ''}`);
  }
  console.log(`${film}: ${onsets.length} sound hits heard, ${P.spots.length} planned (${P.palette ? 'palette: ' + P.palette : 'no palette set'}).`);
  for (const r of res) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(38)} ${String(r.val).padStart(10)}   (${r.want})`);
  process.exit(res.every(r => r.ok) ? 0 : 2);
}

if (cmd === 'script') {
  // the sound script: why each sound is there, written before any file is fetched (guides/sound.md, "Sound script")
  const f = argv[1], tf = opt('text'); if (!f || !fs.existsSync(f) || !tf || !fs.existsSync(tf)) { console.log(usage); process.exit(1); }
  const J = JSON.parse(fs.readFileSync(f, 'utf8')), lines = fs.readFileSync(tf, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !/^#/.test(l));
  const aligned = !!(opt('words') && fs.existsSync(opt('words'))), time = t => aligned ? (+t).toFixed(2) : `pending alignment (~${(+t).toFixed(1)} s)`;
  const PLACE = [[/\b(phone|radio|speaker|screen|tv)\b/i, 'on a phone or speaker'], [/\b(wall|next door|behind|outside the door|upstairs)\b/i, 'behind a wall'], [/\b(far|distant|across|horizon|off screen|offscreen)\b/i, 'far'], [/./, 'near']];
  const MAT = [[/\b(wood|wooden|door|table|floor|plank|crate)\b/i, 'wood'], [/\b(metal|steel|iron|key|coin|car|pipe|sword)\b/i, 'metal'], [/\b(glass|cup|bottle|window)\b/i, 'glass'], [/\b(paper|book|card|letter|page)\b/i, 'paper'], [/\b(cloth|coat|bag|rustle)\b/i, 'cloth'], [/\b(water|rain|pour|sea|splash|wave)\b/i, 'water'], [/\b(stone|rock|brick|concrete)\b/i, 'stone'], [/\b(foot|hand|body|punch|fall|fell|step|kick)\b/i, 'body'], [/\b(whoosh|wind|air|swish)\b/i, 'air']];
  const pick = (T, s) => (T.find(([re]) => re.test(s)) || [null, 'say which'])[1];
  const LAYER = { ambience: 'place', impact: 'contact', foley: 'contact', steps: 'contact', hard: 'contact', whoosh: 'feeling', riser: 'feeling', silence: 'cut' };
  const PRI = { impact: 'front', silence: 'front', riser: 'support', whoosh: 'support', foley: 'support', hard: 'support', ambience: 'back' };
  const scenes = [];
  if (J.shots) J.shots.forEach((s, k) => { const said = s.pins.map(p => p.Dialogue).filter(d => d && !/^none\b/i.test(d)).join(' ') || lines[k] || ''; const place = s.place || s.Place || (s.pins[0] || {}).Background || 'say where'; const cues = [];
    for (const p of s.pins) { const parts = [p.Sound, p.Body, p.Objects].filter(x => !blank(x)); for (const part of String(p.Sound || '').split(/[;,+]| and /).map(x => x.trim()).filter(x => x && !blank(x))) cues.push({ t: p.t, kind: kindOf(part), what: part, ctx: parts.join(' ') }); const act = [p.Body, p.Objects].filter(x => !blank(x)).join('; '), m = act.match(ACTION); if (m && blank(p.Sound)) cues.push({ t: p.t, kind: /fall|fell|hit|slam|land|crash|punch|kick|smash|knock|drop/i.test(m[0]) ? 'impact' : 'foley', what: m[0] + ' (no Sound line in the pin yet)', ctx: act }); }
    scenes.push({ id: s.id || s.n, a: s.a, place, said, cues }); });
  else { const by = new Map(); for (const x of J.spots || []) { const k = x.shot ?? 'all'; if (!by.has(k)) by.set(k, []); by.get(k).push(x); } [...by.entries()].forEach(([id, xs], k) => scenes.push({ id, a: xs[0].t, place: (xs.find(x => x.kind === 'ambience') || {}).what || 'say where', said: lines[k] || '', cues: xs.map(x => ({ t: x.t, kind: x.kind, what: x.name || x.what, ctx: x.what })) })); }
  const md = ['# Sound script', '', `From ${path.basename(f)} and ${path.basename(tf)}. ${aligned ? 'Times are lined up to the real voice.' : 'Times are planned, pending alignment: line the voice up (--words) and run this again.'}`, '',
    'Write this before fetching any sound. Each cue says its cause, where it is heard from, what it is made of and which job it does: place (where are we), contact (what touched what), feeling (how it should land) or cut (a planned silence: which layers stop, what stays, how long, what brings the sound back). Front cues duck the support ones, support ducks the back.', ''];
  for (const sc of scenes) {
    md.push(`## Scene ${sc.id}`, '', `**Bed:** ${sc.place}: one quiet bed under the whole scene; it changes only when the place, the time or a machine changes.`, '', '| Time | Cause | Place | Material | Layer | Priority | Text |', '|---|---|---|---|---|---|---|');
    for (const c of sc.cues.sort((x, y) => x.t - y.t)) md.push(`| ${time(c.t)} | ${c.what.replace(/\|/g, '/')} | ${pick(PLACE, c.ctx + ' ' + c.what)} | ${pick(MAT, c.ctx + ' ' + c.what)} | ${LAYER[c.kind] || 'contact'} | ${PRI[c.kind] || 'support'} | ${sc.said.replace(/\|/g, '/').slice(0, 80)} |`);
    if (!sc.cues.length) md.push(`| ${time(sc.a)} | (no cue yet: what is heard here?) | - | - | - | - | ${sc.said.slice(0, 80)} |`);
    md.push('');
  }
  md.push('Save the biggest hits for 2 or 3 earned moments. A sound that comes back keeps its voice (the same family, pitched or trimmed, never a new one).');
  const out = opt('out') || path.join(path.dirname(f), 'sound', 'script.md'); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, md.join('\n') + '\n');
  const n = scenes.reduce((a, s) => a + s.cues.length, 0), unsure = scenes.reduce((a, s) => a + s.cues.filter(c => pick(MAT, c.ctx + ' ' + c.what) === 'say which').length, 0);
  console.log(`Wrote ${out}: ${scenes.length} scene(s), ${n} cue(s)${aligned ? '' : ', times pending alignment'}.${unsure ? ` ${unsure} cue(s) need their material said.` : ''}`);
  process.exit(0);
}

if (cmd === 'kit') {
  // free effect libraries fetched on demand into the brain's cache, never bundled; each gets a catalog.json for bind
  const KITS = { 'sfx-kit': { url: 'https://github.com/wyzowl/sfx-kit/releases/download/v1.0.0/sfx-kit-1.0.0.zip', mb: 55, what: '320 sound effects in 28 kinds, each with its sync point and level (wyzowl/sfx-kit, CC0, made in code)', credit: 'SFX Kit by Wyzowl (optional)' },
    plinkfx: { url: 'https://github.com/maximilianfeix/plinkfx/releases/download/v0.3.0/plinkfx-wav-ogg.zip', mb: 70, what: '303 game and interface sounds: hits, doors, locks, explosions, toggles (maximilianfeix/plinkfx, sounds CC0)', credit: '' } };
  const [, sub, name] = argv, home = path.join(process.env.ODYSSEUS_BRAIN || path.join((await import('node:os')).homedir(), '.odysseus'), 'sounds');
  if (sub !== 'get' || !KITS[name]) { console.log(`node scripts/sounddesign.mjs kit get <name> [--from <unzipped folder>]\n${Object.entries(KITS).map(([k, v]) => `  ${k}: ${v.what}, about ${v.mb} MB${fs.existsSync(path.join(home, k, 'catalog.json')) ? ' (here: ' + path.join(home, k) + ')' : ''}`).join('\n')}\nsoundza/soundkit (250 CC0 recordings) has no download of its own: fetch single files from soundza.com only with the maker's yes.`); process.exit(sub ? 1 : 0); }
  const K = KITS[name], dir = opt('from') ? path.resolve(opt('from')) : path.join(home, name);
  if (!opt('from') && !fs.existsSync(path.join(dir, '.done'))) {
    fs.mkdirSync(dir, { recursive: true }); const zip = path.join(dir, name + '.zip');
    console.log(`Downloading ${name} (about ${K.mb} MB, CC0) into ${dir} ...`);
    const r = await fetch(K.url, { signal: AbortSignal.timeout(600000) }); if (!r.ok) throw Error(`the ${name} download answered ${r.status}`);
    fs.writeFileSync(zip, Buffer.from(await r.arrayBuffer()));
    let x = spawnSync('tar', ['-xf', zip, '-C', dir]); if (x.status !== 0) x = spawnSync('unzip', ['-q', '-o', zip, '-d', dir]);
    if (x.status !== 0) throw Error(`could not unpack ${zip}: unzip it into ${dir} and run this again with --from ${dir}`);
    fs.rmSync(zip); fs.writeFileSync(path.join(dir, '.done'), new Date().toISOString());
  }
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.(wav|ogg|mp3|flac)$/i.test(e.name) ? [path.join(d, e.name)] : []);
  const idx = (() => { for (const f of walk(dir).length ? [path.join(dir, 'sounds.json'), ...fs.readdirSync(dir).map(s => path.join(dir, s, 'sounds.json'))] : []) if (fs.existsSync(f)) return [f, JSON.parse(fs.readFileSync(f, 'utf8'))]; return null })();
  const lic = { id: 'CC0', ...(K.credit ? { attribution: K.credit } : {}) };
  let assets;
  if (idx && Array.isArray(idx[1].sounds)) { // sfx-kit: tags, uses and the kit's own sync point
    const base = path.dirname(idx[0]);
    assets = idx[1].sounds.filter(s => fs.existsSync(path.join(base, s.file))).map(s => ({ id: s.id, path: path.relative(dir, path.join(base, s.file)).replace(/\\/g, '/'), kind: /ambien|room|loop/i.test(s.category) ? 'bed' : 'sfx', tags: [...new Set([...(s.tags || []), ...(s.use_for || []).join(' ').toLowerCase().match(/[a-z]{3,}/g) || []])], roles: [s.sync?.meets, ...(s.use_for || [])].filter(Boolean).map(String), category: s.category, license: lic, sync_at: s.sync?.at, under_voice_db: s.under_voiceover_db }));
  } else { // a plain folder of named files: the name and folders are the tags
    const seen = new Set(); // plinkfx ships each sound as wav and ogg: keep one, wav first
    assets = walk(dir).sort((x, y) => (/\.wav$/i.test(y) - /\.wav$/i.test(x)) || (x < y ? -1 : 1)).filter(f => { const k = f.replace(/\.[^.\\/]+$/, ''); return !seen.has(k) && seen.add(k); }).map(f => { const rel = path.relative(dir, f).replace(/\\/g, '/'), words = rel.toLowerCase().replace(/\.[a-z0-9]+$/, '').split(/[^a-z]+/).filter(w => w.length > 2); return { id: rel.replace(/\.[a-z0-9]+$/, '').replace(/[^\w-]+/g, '-'), path: rel, kind: /loop|ambien/.test(rel) ? 'bed' : 'sfx', tags: words, roles: [], category: words[0] || 'sfx', license: lic }; });
  }
  if (!assets.length) throw Error(`no sound files found in ${dir}`);
  fs.writeFileSync(path.join(dir, 'catalog.json'), JSON.stringify({ name, licence: 'CC0', assets }, null, 1));
  console.log(`${assets.length} sounds catalogued in ${dir}. Bind: node scripts/sounddesign.mjs bind sound/spots.json --library "${dir}"`);
  process.exit(0);
}

if (cmd === 'make') {
  // free foley rendered from words by earshot (Leonxlnx/earshot, MIT; renders from CC0 and public-domain recordings, no model)
  const sj = argv[1], proj = opt('project'); if (!sj || !fs.existsSync(sj) || !proj) { console.log(usage); process.exit(1); }
  const P = JSON.parse(fs.readFileSync(sj, 'utf8')), only = (opt('only') || '').split(',').filter(Boolean);
  const dir = path.resolve(proj, 'assets', 'sounds', 'earshot'); fs.mkdirSync(dir, { recursive: true });
  const want = [], seeds = {};
  for (const [i, s] of P.spots.entries()) {
    s.id = s.id || 'c' + String(i + 1).padStart(2, '0');
    if (s.kind === 'silence' || s.kind === 'music' || (s.asset && !s.match) || (only.length && !only.includes(s.id))) continue;
    const words = String(s.search || s.name || s.what || '').replace(/\s+/g, ' ').trim(); if (!words) continue;
    seeds[words] = (seeds[words] || 0) + 1; // the same words twice get two takes, never one stamp for both
    want.push({ name: s.id, want: words.slice(0, 200), seed: seeds[words], ...(s.dur ? { dur: +s.dur } : {}), _s: s });
  }
  if (!want.length) { console.log('Every cue already has a file.'); process.exit(0); }
  const spec = path.join(dir, 'spec.json'); fs.writeFileSync(spec, JSON.stringify({ format: 'wav', out: dir, sounds: want.map(({ _s, ...w }) => w) }, null, 1));
  const ex = process.env.ODYSSEUS_EARSHOT || 'earshot', js = /\.m?js$/i.test(ex);
  const resf = path.join(dir, 'result.json'); fs.rmSync(resf, { force: true });
  const r = spawnSync(js ? process.execPath : ex, [...(js ? [ex] : []), 'make', '--spec', spec, '--json', '--out', resf], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.error || r.status !== 0) { console.log(`earshot did not run${r.error ? ' (' + r.error.code + ')' : ': ' + String(r.stderr || '').trim().split('\n').pop()}.\nInstall it once (Python 3.12, free, offline after): uv tool install --python 3.12 "earshot @ git+https://github.com/Leonxlnx/earshot"\nOr find sounds on Openverse instead: node scripts/sounddesign.mjs find ${sj} --project ${proj}`); process.exit(1); }
  let res = {}; try { res = JSON.parse(fs.existsSync(resf) ? fs.readFileSync(resf, 'utf8') : r.stdout) } catch { try { res = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) } catch {} }
  const rows = res.sounds || [], missing = res.not_in_sound || {}, { check, samples } = await import('./sfxcheck.mjs'), { addRights } = await import('./stock.mjs');
  const cf = path.join(dir, 'catalog.json'), cat = fs.existsSync(cf) ? JSON.parse(fs.readFileSync(cf, 'utf8')) : { assets: [] };
  let got = 0, out = 0;
  for (const w of want) {
    const row = rows.find(x => x.name === w.name), f = row && path.join(dir, row.file), s = w._s;
    const why = !row ? 'not made' : !row.ok ? 'earshot\'s own check failed' : (missing[w.name] || []).length ? `no such sound in earshot (missing: ${missing[w.name].join(', ')})` : !fs.existsSync(f) ? 'no file' : (() => { const F = check(samples(f), { hit: ['impact', 'hard'].includes(s.kind) /* a whoosh or foley swells by nature */, loop: !!row.loop }); return F.length ? F[0] : '' })();
    if (why) { out++; console.log(`none      ${w.name}  "${w.want}": ${why}`); continue; }
    cat.assets = cat.assets.filter(a => a.id !== w.name).concat({ id: w.name, path: row.file, kind: row.loop ? 'bed' : 'sfx', tags: [...new Set([...(w.want.toLowerCase().match(/[a-z]{3,}/g) || []), ...String(row.sound).toLowerCase().split(/[^a-z]+/).filter(x => x.length > 2)])], roles: [], category: s.kind || 'sfx', license: { id: 'CC0', credit: '' }, source: 'earshot render of ' + row.sound });
    addRights(proj, `${w.name}-earshot`, { kind: 'sound', page: 'earshot render (github.com/Leonxlnx/earshot), from CC0 and public-domain recordings', licence: 'CC0', title: row.sound, author: 'earshot', source: 'earshot' });
    got++; console.log(`made      ${w.name}  "${w.want}" -> ${row.file} (${row.sound}, ${row.dur_s} s)`);
  }
  fs.writeFileSync(cf, JSON.stringify(cat, null, 1));
  console.log(`${got} sound(s) made, ${out} left for Openverse or a library. Next: node scripts/sounddesign.mjs bind ${sj} --library ${dir}`);
  process.exit(0);
}

if (cmd === 'find') {
  const sj = argv[1], proj = opt('project'); if (!sj || !fs.existsSync(sj) || !proj) { console.log(usage); process.exit(1); }
  const { search, savePreview, addRights } = await import('./stock.mjs');
  const P = JSON.parse(fs.readFileSync(sj, 'utf8')), only = (opt('only') || '').split(',').filter(Boolean), money = opt('money') || (() => { try { return JSON.parse(fs.readFileSync(path.join(proj, 'project.json'), 'utf8')).money ? 'yes' : '' } catch { return '' } })();
  const dir = path.join(proj, 'assets', 'sounds', 'openverse'); fs.mkdirSync(dir, { recursive: true });
  const cf = path.join(dir, 'catalog.json'), cat = fs.existsSync(cf) ? JSON.parse(fs.readFileSync(cf, 'utf8')) : { assets: [] };
  let got = 0, none = 0;
  for (const [i, s] of P.spots.entries()) {
    s.id = s.id || 'c' + String(i + 1).padStart(2, '0');
    if (s.kind === 'silence' || s.kind === 'music' || (s.asset && !s.match) || (only.length && !only.includes(s.id))) continue;
    const words = String(s.search || s.name || s.what || '').replace(/[^A-Za-z ]+/g, ' ').trim().split(/\s+/).slice(0, 5).join(' ');
    if (!words) continue;
    let r; try { r = await search(words, { kind: 'audio', n: opt('n') || 6, money, project: proj }) } catch (e) { none++; console.log(`none      ${s.id}  "${words}": the search failed (${e.message})`); continue; }
    // ND sounds are left out: bind trims each one to its hit, which is an edit
    const ok = r.list.filter(x => !x.stop && !/\bND\b/.test(x.licence)), hit = /impact|hard|hit|whoosh/.test(s.kind || '');
    ok.sort((a, b) => (b.licence === 'CC0') - (a.licence === 'CC0') || (hit ? (a.seconds || 99) - (b.seconds || 99) : 0));
    const x = ok[0];
    if (!x) { none++; console.log(`none      ${s.id}  "${words}": nothing this film's licence and rights policy allow${r.needs.length ? ' (' + r.needs.join('; ') + ')' : ''}`); continue; }
    const base = s.id + '-' + (x.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'sound');
    let file; try { file = await savePreview(x, dir, base, proj) } catch (e) { file = null; console.log(`none      ${s.id}  "${words}": the download failed (${e.message})`) } if (!file) { none++; continue; }
    addRights(proj, base, x);
    const words2 = words.toLowerCase().split(' ');
    cat.assets = cat.assets.filter(a => a.id !== base).concat({ id: base, path: path.basename(file), kind: 'sfx', tags: [...new Set([...words2, ...x.title.toLowerCase().match(/[a-z]{3,}/g) || []])], roles: [], category: s.kind || '', license: { id: x.licence, attribution_required: !/^(CC0|Public domain)$/.test(x.licence), attribution: `${x.title}, ${x.author}, ${x.licence}, ${x.via || x.source} (${x.page})` } });
    got++; console.log(`found     ${s.id}  "${words}" -> ${x.title} (${x.licence}, ${x.author}${x.seconds ? ', ' + x.seconds + ' s' : ''})`);
  }
  fs.writeFileSync(cf, JSON.stringify(cat, null, 1));
  console.log(`${got} sound(s) found on Openverse, ${none} cue(s) with nothing usable. Saved in ${dir} with their licences on rights.md.\nNext: node scripts/sounddesign.mjs bind ${sj} --library ${dir}`);
  process.exit(0);
}

if (cmd === 'bind') {
  const sj = argv[1], lib = opt('library'), limit = +(opt('limit') || 3), style = opt('style');
  if (!sj || !fs.existsSync(sj) || !lib || !fs.existsSync(lib)) { console.log(usage); process.exit(1); }
  const P = JSON.parse(fs.readFileSync(sj, 'utf8')), words = s => (String(s).toLowerCase().match(/[a-z]{3,}/g) || []).filter(w => !STOP.has(w));
  const STOP = new Set(['the', 'and', 'with', 'into', 'from', 'onto', 'over', 'under', 'that', 'this', 'its', 'his', 'her', 'their', 'pin', 'says', 'sound', 'quiet', 'whole', 'shot', 'starts', 'before', 'after', 'cut', 'every']);
  // the library: a catalog (stickman kit format) or plain files named for what they are
  let lib0 = null; for (const c of ['catalog.json', 'audio-selection.json']) if (fs.existsSync(path.join(lib, c))) { lib0 = JSON.parse(fs.readFileSync(path.join(lib, c), 'utf8')); break; }
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.(wav|mp3|ogg|flac|m4a|aiff?)$/i.test(e.name) ? [path.join(d, e.name)] : []);
  const items = lib0 && Array.isArray(lib0.assets) ? lib0.assets.map(a => ({ id: a.id, file: path.join(lib, a.path), kind: a.kind || '', tags: (a.tags || []).map(String).map(x => x.toLowerCase()), roles: (a.roles || []).map(String).map(x => x.toLowerCase()), cat: String(a.category || '').toLowerCase(), style: a.style_hints || [], sync: typeof a.sync_at === 'number' ? a.sync_at : null, licence: (a.license || {}).id || null, credit: (a.license || {}).attribution_required ? (a.license || {}).attribution : null, catalogued: true }))
    : walk(lib).map(file => { const rel = path.relative(lib, file).replace(/\.[^.]+$/, ''); return { id: rel.replace(/\\/g, '/'), file, kind: '', tags: words(rel.replace(/[_\-./\\]+/g, ' ')), roles: [], cat: path.basename(path.dirname(file)).toLowerCase(), style: [], licence: null, credit: null, catalogued: false }; });
  if (!items.length) { console.log(`No sound files in ${lib}.`); process.exit(1); }
  const score = (it, q) => { let s = 0; for (const w of q) { if (it.tags.includes(w)) s += 2; if (it.roles.some(r => r === w || r.split('-').includes(w))) s += 4; if (it.cat.split(/[-\s]/).includes(w)) s += 1; } if (s && style && it.style.includes(style)) s += 2; return s; };
  const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
  let n = 0, miss = 0; const rows = [];
  P.spots.forEach((s, i) => {
    s.id = s.id || 'c' + String(i + 1).padStart(2, '0');
    if (s.kind === 'silence') return;
    // the cue's own words must match; its kind (impact, foley) only breaks ties, so an unknown name never lands on a generic hit
    // a cue already bound to a file from another library keeps it (find + bind on the Openverse folder must not undo the maker's own picks)
    if (s.asset && !argv.includes('--rebind') && !path.resolve(path.dirname(path.resolve(sj)), s.asset).startsWith(path.resolve(lib))) { rows.push(`kept      ${s.id}  ${s.t.toFixed(2)} s  ${s.kind}  -> ${s.asset} (bound earlier; --rebind to choose again)`); return; }
    const q = [...new Set(words(s.search || s.name || s.what || ''))], kq = s.kind === 'hard' ? [] : [s.kind];
    // a take made for this very cue (make) wins over a take made for another
    const ranked = items.filter(it => (it.kind === 'music') === (s.kind === 'music')).map(it => { const v = score(it, q); return [v ? v + score(it, kq) + (it.id === s.id ? 100 : 0) : 0, it]; }).filter(([v]) => v > 0).sort((a, b) => b[0] - a[0] || (a[1].id < b[1].id ? -1 : 1)).slice(0, limit);
    s.candidates = ranked.map(([v, it]) => ({ id: it.id, score: v }));
    if (!ranked.length || !fs.existsSync(ranked[0][1].file)) { delete s.asset; s.match = 'no match'; miss++; rows.push(`no match  ${s.id}  ${s.t.toFixed(2)} s  ${s.kind}  "${(s.name || s.what).slice(0, 40)}"`); return; }
    const it = ranked[0][1], on = it.sync ?? onsetOf(it.file); // a kit's own sync point beats a measured one
    Object.assign(s, { asset: path.relative(path.dirname(path.resolve(sj)), it.file).replace(/\\/g, '/'), libraryId: it.id, sha256: sha(it.file), licence: it.licence, credit: it.credit, status: argv.includes('--temp') ? 'temp' : it.catalogued && it.licence ? 'final' : 'needs-clearance', onset: on, at: +Math.max(0, s.t - on).toFixed(3) }); delete s.match; n++;
    rows.push(`bound     ${s.id}  ${s.t.toFixed(2)} s  ${s.kind}  -> ${it.id} (score ${ranked[0][0]}, hit ${on.toFixed(2)} s into the file, placed at ${s.at.toFixed(2)} s, ${s.status})`);
  });
  fs.writeFileSync(sj, JSON.stringify(P, null, 1));
  rows.forEach(r => console.log(r));
  const clear = P.spots.filter(s => s.status === 'needs-clearance').length;
  console.log(`${n} cue(s) bound, ${miss} with no match, from ${items.length} file(s) in ${lib}${lib0 ? ' (catalog)' : ' (file names only: licences unknown)'}. Written back to ${sj}.`);
  if (miss) console.log('A cue with no match is never filled with a random file: rename it to what the library has, add a file, or make the sound.');
  if (clear) console.log(`${clear} file(s) need clearance: put each on rights.md with its licence and proof (rights.mjs --check).`);
  process.exit(0);
}

if (cmd === 'verify') {
  const [sj, film] = [argv[1], argv[2]]; if (!sj || !film || !fs.existsSync(sj) || !fs.existsSync(film)) { console.log(usage); process.exit(1); }
  const P = JSON.parse(fs.readFileSync(sj, 'utf8')), fps = P.fps || 30, tol = +(opt('tol') || 2) / fps, RISE = +(opt('rise') || 8);
  const bound = P.spots.filter(s => s.asset); if (!bound.length) { console.log(`No bound cues in ${sj}: run sounddesign.mjs bind first.`); process.exit(1); }
  // the rise test of cues.mjs: 10 ms windows, a jump of RISE dB over the loudest of the last 50 ms, above -40 dB
  const db = levels(samples(film, 8000), 8000); if (!db.length) { console.log('REFUSED the film has no sound track.'); process.exit(2); }
  const hits = []; for (let i = 5; i < db.length; i++) { let prev = -100; for (let k = 1; k <= 5; k++) prev = Math.max(prev, db[i - k]); if (db[i] - prev >= RISE && db[i] > -40 && (!hits.length || i - hits.at(-1) > 2)) hits.push(i * 0.01); }
  let missing = 0;
  for (const s of bound) {
    if (!HIT.includes(s.kind)) { console.log(`listen   ${s.id}  ${s.t.toFixed(2)} s  ${s.kind}  (a bed, riser or music: not a single hit, check by ear)`); continue; }
    const lo = s.t - tol - (s.kind === 'whoosh' ? 0.6 : 0) - 0.01, hi = s.t + tol + 0.01, ok = hits.some(h => h >= lo && h <= hi);
    if (!ok) missing++; console.log(`${ok ? 'present' : 'missing'}  ${s.id}  ${s.t.toFixed(2)} s  ${s.kind}  ${s.asset}`);
  }
  console.log(missing ? `${missing} bound cue(s) not heard within ${opt('tol') || 2} frames in ${path.basename(film)}: placed at t - onset? muted or ducked under the voice?` : `Every bound hit is heard in ${path.basename(film)} within ${opt('tol') || 2} frames.`);
  process.exit(missing ? 2 : 0);
}
console.log(usage); process.exit(1);
