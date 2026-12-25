// node treat.mjs --director nolan --idea "why bridges collapse" [--seconds 120] [--style <slug>] [--shape 16:9] [--json sheet.json]
// The whole film as that director and their crew would make it: vision, structure, a numbered shot list with every
// department's rule applied to each shot (camera, light, design, music, cut), the frame-by-frame action sheet and the checks.
// Methods only: never a director's or crew member's scenes, images, music or titles.
import './oops.js'; // plain-English errors
import fs from 'fs'; import { args } from './browser.mjs'; import { shots, sheet, sheetText, pace } from './plan.js'; import { withBrain } from './brain-store.js';
const a = args(process.argv.slice(2)), read = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
const DIR = read('./directors.json').directors, { S, P } = await withBrain(read('../styles.json'), read('../plans.json'));
const flat = x => String(x || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim();
const D = a.director && (DIR.find(d => d.id === flat(a.director).replace(/ /g, '-')) || DIR.find(d => flat(d.name).includes(flat(a.director))));
if (!D || !a.idea) { console.error('node treat.mjs --director <id> --idea "..." [--seconds 120] [--style <slug>]\nDirectors: ' + DIR.map(d => d.id).join(' ')); process.exit(1) }
const o = a.style ? S.find(s => s.slug === a.style) : S.find(s => s.name === 'Directed like ' + D.name);
if (!o) { console.error('No style ' + a.style + '. Find one: node scripts/find.mjs "words"'); process.exit(1) }
const seconds = +(a.seconds || 120), shape = a.shape || '16:9', C = D.crew, list = shots(o, P, seconds, D.beats), X = sheet(o, P, list, D); X.director = D.id; X.idea = a.idea; X.pace = pace(X);
const who = c => /^no regular/.test(c.who) ? 'crew' : c.who.split(/[;(]/)[0].trim();
const parts = m => m.split(/;\s*|\.\s+/).map(x => x.replace(/[.\s]+$/, '')).filter(Boolean);
// pick the clause of a crew method that fits the shot's role, so each shot gets the rule that belongs to it
const WANT = { wide: /wide|scale|large|aerial|landscape|tableau|symmetr|real/i, close: /close|face|insert|tight|handheld|lens|eyes/i, move: /move|track|push|pan|take|steadicam|dolly|zoom|float|whip/i, hard: /hard|contrast|black|shadow|silhouette|half|single|pool/i, light: /\b(light|sun|shadow|contrast|colou?r|haze|neon|daylight|night|black|grain|blue|amber|red|pastel|lit|lamp|glow|dark)/i, hit: /silen|stop|drop|smash|hard|sudden|cut|quiet|stab|sting|bang|loud/i, build: /pulse|rise|build|swell|tick|drone|bass|rhythm|score|tension|long|slow|hold/i };
// two clauses, but one when they say the same thing (most of the words shared)
const two = (x, y) => { const w = s => new Set(s.toLowerCase().match(/[a-z]{4,}/g) || []), A = w(x), B = w(y), k = [...A].filter(v => B.has(v)).length; return k / Math.max(1, Math.min(A.size, B.size)) > .5 ? x : x + '; ' + y };
const lightOnly = m => parts(m).filter(x => WANT.light.test(x)).join('; ') || m;
const PEAKS = new Set(['SNAPBACK', 'HEADFAKE', 'PAYOFF']); let sig = 0;
const SIZE = { CONTEXT: ['EWS', 'eye level', 'still', 'wide'], LEAN: ['MS', 'eye level', 'slow push in', 'move'], SNAPBACK: ['CU', 'low', 'hard cut in', 'close'], STAKES: ['WS', 'high', 'still', 'wide'], QUESTION: ['MCU', 'eye level', 'still', 'close'], HEADFAKE: ['INS', 'straight on', 'punch in on the hit', 'close'], REHOOK: ['MS', 'eye level', 'drift or pan to the next thing', 'move'], PAYOFF: ['EWS', 'low', 'pull out to the whole', 'wide'], TEASE: ['CU', 'eye level', 'still', 'close'], BEAT: ['MS', 'eye level', 'still', 'move'] };
const MUSIC = { CONTEXT: 'one sound before the picture', LEAN: 'the pulse starts low', SNAPBACK: 'hard stop on the turn word', STAKES: 'pulse under, quiet', QUESTION: 'music thins to half', HEADFAKE: 'swell into the hit, then cut it dead', REHOOK: 'a breath of silence, then the pulse again', PAYOFF: 'full, then silence on the final image', TEASE: 'one held note into the cut', BEAT: 'under the voice' };
const CUT = { CONTEXT: 'cut on the first word', LEAN: 'cut as the belief is said', SNAPBACK: 'hard cut on the turn', STAKES: 'hold a beat longer than comfortable', QUESTION: 'cut on the question mark', HEADFAKE: 'hard cut on the hit', REHOOK: 'cut on the new question, mid-move', PAYOFF: 'hold the payoff, the longest shot near the end', TEASE: 'cut to black on the last word', BEAT: 'cut on action' };
const pick = (m, kind, n, not) => { const all = parts(m), p = all.filter(x => !not || !not.test(x)).length ? all.filter(x => !not || !not.test(x)) : all, hit = p.filter(x => WANT[kind].test(x)); return (hit.length ? hit : p)[n % (hit.length || p.length)] };
const sh = X.shots, tc = f => { const s = f / X.fps; return Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0') };
const out = [
  '# ' + a.idea + ': directed like ' + D.name, seconds + ' s, ' + shape + ', ' + X.fps + ' fps' + (X.hold > 1 ? ', drawings held ' + X.hold + ' frames' : '') + ' | look: ' + o.name + ' | ' + sh.length + ' shots',
  '', '## Vision', D.vision, 'Write your own in one sentence before anything else: what "' + a.idea + '" really means, underneath the topic, the way this director would see it.',
  '', '## The crew and their methods (methods only, never their scenes, music or titles)',
  ...[['Camera and light', C.camera], ['Music', C.music], ['Cutting', C.cut], ['Design', C.design]].map(([k, c]) => '- ' + k + ', as ' + c.who + ': ' + c.methods + '.'),
  'Director\'s camera: ' + D.camera, 'Director\'s light: ' + D.light, 'Director\'s sound: ' + D.sound,
  '', '## Structure', D.story, 'For this length: ' + (seconds <= 60 ? D.short : D.explainer),
  'The director\'s five beats are the content of the retention arc: triple hook first, then a Stakes > Question > Headfake > Rehook loop every 10 to 15 s, each loop bigger, then the payoff and a tease.',
  ...D.beats.map((b, i) => '  ' + (i + 1) + '. ' + b), 'Signature moves to use: ' + D.moves.join('; ') + '.',
  '', '## Shot list (every department, every shot)',
];
for (const s of sh) {
  const [size, angle, move, kind] = SIZE[s.role] || SIZE.BEAT, n = s.n;
  out.push('', String(n).padStart(2, '0') + '  ' + tc(s.f0) + ' to ' + tc(s.f1) + '  ' + s.role + ' [' + s.intensity + ']  ' + s.what.replace(/^[A-Z]+: /, ''),
    '  CAMERA (' + who(C.camera) + '): ' + size + ', ' + angle + ', ' + move + '. As ' + D.name + ': ' + pick(D.camera, kind, n) + '. ' + pick(C.camera.methods, kind, n, /light|grade|daylight|tones?\b/i),
    ...(PEAKS.has(s.role) ? ['  SIGNATURE: ' + D.moves[sig++ % D.moves.length].replace(/[.]$/, '') + ', on the hit frame'] : []),
    '  LIGHT: ' + pick(lightOnly(C.camera.methods + '; ' + D.light), /(SNAPBACK|HEADFAKE|PAYOFF)/.test(s.role) ? 'hard' : 'light', n) + (/(SNAPBACK|HEADFAKE|PAYOFF)/.test(s.role) ? '; the focal light changes on the hit frame' : '; one focal spot, contact shadows'),
    '  DESIGN (' + who(C.design) + '): ' + pick(C.design.methods, kind === 'close' ? 'close' : 'wide', n),
    '  MUSIC (' + who(C.music) + '): ' + MUSIC[s.role] + '; ' + two(pick(D.sound, PEAKS.has(s.role) ? 'hit' : 'build', n), pick(C.music.methods, PEAKS.has(s.role) ? 'hit' : 'build', n)) + '. Foley on every hit and arrival.',
    '  CUT (' + who(C.cut) + '): ' + CUT[s.role] + '; ' + two(pick(D.edit, PEAKS.has(s.role) ? 'hit' : 'build', n), pick(C.cut.methods, PEAKS.has(s.role) ? 'hit' : 'build', n)) + '.');
}
out.push('', '## Action sheet (every object, the light, camera, text and sound, frame by frame)', sheetText(X),
  '', '## Checks', X.pace.length ? 'Pace and craft: FIX\n- ' + X.pace.join('\n- ') : 'Pace and craft: passes (hook in time, a rehook at least every 15 s, nothing dead for 4 s, varied shot lengths, every move with anticipation and follow-through, a focal light in every shot, Foley on every hit).',
  'Accept it only if:', ...D.check.map(c => '- ' + c), '- A stranger could tell who directed it from three frames and ten seconds of sound, without any of their images.', 'Avoid: ' + D.avoid,
  D.needs === 'footage' ? 'Needs real filmed people and places. With pictures only, keep the structure and sound and say it is a reconstruction.' : D.needs === 'archive' ? 'Needs archive you have the rights to; label anything reconstructed.' : '');
if (a.json) { fs.writeFileSync(a.json, JSON.stringify(X, null, 1)); out.push('', 'Saved the action sheet to ' + a.json + ' for film.html (K.cue) and for: node scripts/pace.mjs ' + a.json) }
console.log(out.filter(x => x !== '').join('\n').replace(/\n(## )/g, '\n\n$1'));
process.exitCode = X.pace.length ? 1 : 0;
