import './oops.js'; // plain-English errors
// A 3D host that speaks your voiceover: the lips follow mouth.json (from mouth.mjs), and the rest of the body is
// performed around the words: eased lips over the jaw, seeded blinks, eyes that hold the lens and glance away as a new
// thought starts, a nod and a small hand stroke on the stressed words, gestures on cue words with a wind-up and a
// settle, weight that moves from one leg to the other and stays there, breath taken in the pauses, hair on springs.
// Four hosts are built in, our own design, modelled in code: Marlo and Juno, vinyl-toy people, and Cobb and Dot, blocky people
// (square heads, box limbs, a flat drawn face, stiff-limbed acting; blocky means Cobb); or bring your own VRM
// (0.x or 1.0, with its springs and twist constraints) or GLB. Free: no AI, no credits, no network.
//   node scripts/host3d.mjs make --out <folder> [--mouth mouth.json] [--voice voice.wav] [--who marlo|juno|cobb|dot|blocky|<file.vrm|file.glb>]
//        [--performance performance.json] [--clip idle.vrma] [--set studio|stage|room|none] [--framing bust|half|full]
//        [--energy 1] [--emotion neutral] [--accent #3f8f8b] [--size 1920x1080] [--fps 24] [--seed 1] [--interactive yes|no]
//        writes <folder>/film.html (window.film = { seconds, ready, draw(t), params, set }) and prints the render command,
//        and the one that adds the voice. Your own model and clip are copied into the folder.
//        Without --mouth a short silent demo line is spoken, to see the host.
//        --performance: cues { "t": 1.2 or "word": "never", "pose", "emotion", "look": [x, y] } are obeyed over the host's own
//               choices: a pose is hit on its time and held to the end of the phrase (1 to 2 s), an emotion stays until the next
//               one, a look (x to the right of the picture, y up, -1 to 1) lasts 1.5 s ("hold": seconds changes that; "hand":
//               "left" or "right" picks the host's own hand). "face" frames (ARKit names, facecap.mjs) replace the lips, lids, brows and head.
//        poses: rest ready easy hips present offer wide small point you stop me think up down one two three thumbsup fist wave shrug
//        emotions: neutral happy excited sad angry surprised relaxed thinking serious
//        --clip: a VRMA motion for the body (it loops, the seam eased); gestures and lips are laid over it.
//        --set none is flat green (#00b140) to key out. --interactive yes: its own clock, the voice on a click, drag to turn.
//        film.params lists host (built-in ones), set, framing, energy, emotion and accent, all live; film.set({ name: value }) redraws.
//   node scripts/host3d.mjs talk --left <who> --right <who> --left-mouth a.json --right-mouth b.json --out <folder>
//        [--left-voice a.wav] [--right-voice b.wav] [--left-performance p.json] [--right-performance q.json] [--cuts yes|no]
//        [--set] [--framing] [--energy] [--emotion] [--accent] [--size] [--fps] [--seed] [--interactive]   two hosts in one scene.
//        Both mouth files run on the film's own clock: voice two starts with the silence before its first line. The one who listens
//        looks at the other, nods on the stressed words, lifts its brows at a question and takes on a little of the feeling.
//        --cuts yes (the default): wide to open, then the one who speaks alone on each change of speaker, wide again now and then and
//        at the end; each keeps its own side of the picture. --cuts no: one wide shot. film.params has cuts in place of host.
//   node scripts/host3d.mjs live [--who <who>] [--track vmc|openseeface] [--port <the tracker's UDP port: 39539 or 11573>]
//        [--background transparent|green|set] [--set] [--framing] [--energy] [--emotion] [--accent] [--size] [--seed] [--page-port 8913]
//        a host for a stream, until Ctrl+C: a page on 127.0.0.1 only. The page has the microphone button (the lips follow it, and
//        the beats, 0.3 s behind the voice); its /obs address is the clean picture for an OBS browser source, see-through unless
//        asked otherwise. --track: the face also follows a tracker already running on this computer, VMC (VSeeFace, VMagicMirror,
//        Waidayo and others) or OpenSeeFace; only face, eyes and head are used. It says so plainly when no data comes. Keep the page
//        with the microphone open. Checked with made-up packets, never with a real tracker, OBS or a person's voice.
//   node scripts/host3d.mjs inspect <file.vrm|file.glb|file.vrma>   what it can animate, what is missing, and the licence and
//        permissions its author wrote into it, with a warning where they forbid what a film needs
//   node scripts/host3d.mjs check [--mouth mouth.json] [--performance performance.json] [--who file] [--clip file.vrma]   one line per fault
//   node scripts/host3d.mjs blender <file.vrm> --out rig.py   a Blender script that fits a Rigify rig to this VRM's skeleton, already
//        imported in Blender, hands the meshes over to it and keeps the hair and skirt bones
//   node scripts/host3d.mjs test      self-check (no network but this computer, no ffmpeg; the last line names every part that was left out, as without a browser)
// The page reads three.js r170 and its addons from this skill's folder on disk: if the skill moves, make the page again.
// Opened by hand, film.html needs a browser allowed to read local files (render.mjs starts Chrome that way).
// Built from (all MIT, read and rewritten; notices in vendor/host3d/NOTICES.md): pixiv/three-vrm (spring bones, node constraints, VRMA, MToon
// terms), nanoskript/vrm-rigify (the Blender script), met4citizen/TalkingHead (moods, gestures, eye contact), tk256ailab/vrm-viewer,
// ARPAHLS/avatar, not-elm/bevy_vrm1 (MIT or Apache-2.0), hackerlolord/roblox-shorts-skill-suite (acting rules). Ideas only, no
// code: AzPepoze/godot-vrm, olatunde85/3d-gen (two who talk), lipku/LiveTalking and erodozer/open-vt (live). No one's character model is bundled.
import fs from 'node:fs';
import http from 'node:http';
import dgram from 'node:dgram';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { threePath, findThree, THREE_MISSING } from './three-path.mjs';
import { Refuse, fail, parseFlags, num, oneOf, sizeOf, validParams } from './livefilm.js';
import { SHAPES, makeMouth, plan, poseAt, converse, turnsOf, shotsOf, poseName, emotionName, POSES, EMOTIONS, readVrm, readBones, readMorphs, VOWELS, step } from './host3d-brain.js';
import { apply, paramsOf, CAST } from './host3d-stage.js';
import { serve, TRACKERS, readSee, makeVmc, makeTracker, SEE, SEE_FEATURES } from './host3d-server.js';
import { makeEar, mouthOf, makeActor } from './host3d-live.js';

const here = path.dirname(fileURLToPath(import.meta.url)), skill = path.join(here, '..'), ADDONS = path.join(skill, 'vendor', 'three-addons');
const posix = p => p.replace(/\\/g, '/'), listed = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
const PARTS = ['host3d-brain.js', 'host3d-rig.js', 'host3d-cast.js', 'host3d-blocky.js', 'host3d-stage.js'], LIVE = [...PARTS, 'host3d-live.js'];

// ---------- files ----------
function readJson(f, what) { if (!fs.existsSync(f) || !fs.statSync(f).isFile()) fail(`${what}: file not found: ${f}`); let t = fs.readFileSync(f, 'utf8').replace(/^﻿/, ''); try { return JSON.parse(t) } catch { fail(`${what}: ${path.basename(f)} is not valid JSON`) } }
// a binary glTF (glb, vrm, vrma): its JSON part
export function readGlb(f, what = 'the model') {
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) fail(`${what}: file not found: ${f}`);
  const b = fs.readFileSync(f), name = path.basename(f); if (b.length < 20 || b.toString('latin1', 0, 4) !== 'glTF') fail(`${what} must be a binary glTF file (.vrm, .glb or .vrma); ${name} is not one`);
  if (b.readUInt32LE(4) !== 2) fail(`${what}: ${name} is glTF version ${b.readUInt32LE(4)}; only version 2 can be read`);
  const n = b.readUInt32LE(12); if (20 + n > b.length || b.readUInt32LE(8) > b.length) fail(`${what}: ${name} is cut short; copy or export it again`);
  let j; try { j = JSON.parse(b.toString('utf8', 20, 20 + n)) } catch { fail(`${what}: the description inside ${name} cannot be read; export it again`) }
  const need = (j.extensionsRequired || []).filter(x => /draco|meshopt|basisu/i.test(x)); if (need.length) fail(`${what}: ${name} is compressed with ${listed(need)}, which this page has no decoder for; export it without compression`);
  return j;
}
const wavSeconds = f => { const b = fs.readFileSync(f); if (b.toString('latin1', 0, 4) !== 'RIFF') return null; let rate = 0; for (let i = 12; i + 8 <= b.length;) { const id = b.toString('latin1', i, i + 4), n = b.readUInt32LE(i + 4); if (id === 'fmt ') rate = b.readUInt32LE(i + 16); if (id === 'data') return rate ? Math.min(n, b.length - i - 8) / rate : null; i += 8 + n + (n & 1) } return null };

// every fault of a mouth.json, one plain line each
export function mouthFaults(m) {
  const F = []; if (!m || typeof m !== 'object' || Array.isArray(m)) return ['mouth.json is not one JSON object (node scripts/mouth.mjs writes it)'];
  if (m.version !== 1) F.push(`mouth.json has version ${m.version}; this reads version 1`); if (!(m.seconds > 0 && m.seconds <= 3600)) F.push('mouth.json needs "seconds" from 0 to 3600');
  if (!Array.isArray(m.cues) || !m.cues.length) { F.push('mouth.json has no "cues"'); return F }
  let last = 0; for (let i = 0; i < m.cues.length; i++) { const c = m.cues[i] || {}; if (typeof c.shape !== 'string' || c.shape.length !== 1 || !SHAPES.includes(c.shape)) { F.push(`cue ${i + 1} has shape "${c.shape}"; the shapes are A B C D E F G H X`); break } if (!(Number.isFinite(c.start) && c.end > c.start)) { F.push(`cue ${i + 1} must end after it starts`); break } if (Math.abs(c.start - last) > 0.02) { F.push(`cue ${i + 1} starts at ${c.start} but the one before ends at ${last}: cues must follow each other with no gap`); break } last = c.end }
  if (!F.length && Math.abs(last - m.seconds) > 0.05) F.push(`the cues end at ${last} s but the file says ${m.seconds} s`);
  if (m.loud && !(m.loud.fps > 0 && Array.isArray(m.loud.values) && m.loud.values.every(v => v >= 0 && v <= 1.0001))) F.push('"loud" needs an fps and values from 0 to 1');
  if (m.words !== undefined && !(Array.isArray(m.words) && m.words.every(w => w && typeof w.word === 'string' && Number.isFinite(w.start) && w.end >= w.start))) F.push('"words" must be a list of { word, start, end }');
  return F;
}
// faults stop the film; notes only say what will be left out
export function performanceFaults(p, m) {
  const faults = [], notes = []; if (!p || typeof p !== 'object' || Array.isArray(p)) return { faults: ['performance.json is not one JSON object'], notes };
  if (p.version !== 1) faults.push(`performance.json has version ${p.version}; this reads version 1`);
  if (p.cues !== undefined && !Array.isArray(p.cues)) faults.push('"cues" must be a list'); const clean = w => String(w).toLowerCase().replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '');
  (Array.isArray(p.cues) ? p.cues : []).forEach((c, i) => { const n = `cue ${i + 1}`; if (!c || typeof c !== 'object') return faults.push(`${n} is empty`);
    if (c.t === undefined && c.word === undefined) faults.push(`${n} needs "t" (seconds) or "word"`); else if (c.t !== undefined && !(Number.isFinite(c.t) && c.t >= 0)) faults.push(`${n} has t "${c.t}"; it must be seconds from 0`); else if (c.t !== undefined && m && c.t > m.seconds) notes.push(`${n} is at ${c.t} s, after the film ends; it is left out`);
    if (c.t === undefined && c.word !== undefined && m && !(m.words || []).some(w => clean(w.word) === clean(c.word))) notes.push(`${n} waits for the word "${c.word}", which mouth.json does not have; it is left out`);
    if (c.pose !== undefined && !poseName(c.pose)) notes.push(`${n}: this host has no pose "${c.pose}"; it is left out (poses: ${POSES.join(' ')})`); if (c.emotion !== undefined && !emotionName(c.emotion)) notes.push(`${n}: this host has no emotion "${c.emotion}"; it is left out (emotions: ${EMOTIONS.join(' ')})`);
    if (c.look !== undefined && !(Array.isArray(c.look) && c.look.length === 2 && c.look.every(v => Number.isFinite(v) && Math.abs(v) <= 1))) faults.push(`${n}: "look" must be [x, y], each from -1 to 1`) });
  if (p.face !== undefined) { const f = p.face || {}; if (!(Array.isArray(f.names) && Array.isArray(f.frames) && f.names.length)) faults.push('"face" needs names and frames'); else if (f.frames.some(r => !Array.isArray(r) || r.length !== f.names.length)) faults.push(`every "face" frame must have ${f.names.length} numbers, one for each name`); if (!(p.fps > 0)) faults.push('"fps" is needed with "face"') }
  return { faults, notes };
}

// ---------- what a file can do ----------
const ARMS = ['UpperArm', 'LowerArm', 'Hand'], LEGS = ['UpperLeg', 'LowerLeg', 'Foot'], bothSides = (b, l) => l.every(x => b['left' + x] !== undefined && b['right' + x] !== undefined);
export function describe(j) {
  const x = j.extensions || {}; if (x.VRMC_vrm_animation) { const h = x.VRMC_vrm_animation.humanoid && x.VRMC_vrm_animation.humanoid.humanBones || {}, acc = j.accessors || [], secs = Math.max(0, ...(j.animations || []).flatMap(a => (a.samplers || []).map(s => acc[s.input] && acc[s.input].max ? acc[s.input].max[0] : 0))); return { kind: 'vrma', bones: h, count: Object.keys(h).length, seconds: secs, motions: (j.animations || []).length, faults: !Object.keys(h).length || !(j.animations || []).length ? ['it has no humanoid motion in it'] : [], warn: [] } }
  const vrm = readVrm(j), m = readMorphs(j), plain = vrm ? null : readBones(j), bones = vrm ? vrm.bones : plain.bones, has = [], missing = [], warn = [];
  const ex = vrm ? vrm.expressions : {}, on = n => ex[n] && ex[n].binds.length, vow = VOWELS.filter(on), A = Object.keys(m.arkit), O = Object.keys(m.oculus), jaw = vrm ? vrm.bones.jaw : plain.jaw;
  const mouth = vow.length ? 'vrm' : O.length >= 6 ? 'oculus' : m.arkit.jawOpen ? 'arkit' : jaw !== undefined && jaw !== null ? 'jaw' : 'none';
  has.push({ vrm: `lips: ${vow.length} of the 5 VRM mouth shapes (${vow.join(' ')})`, oculus: `lips: ${O.length} of the 15 Oculus mouth shapes`, arkit: `lips: ARKit face shapes (${A.filter(n => /^(jaw|mouth)/.test(n)).length} for the mouth)`, jaw: 'lips: a jaw bone only, so the mouth opens and shuts but makes no shapes' }[mouth] || ''); if (mouth === 'none') { has.pop(); missing.push('a mouth: no mouth shapes and no jaw bone, so the lips cannot move') }
  if (mouth === 'vrm' && vow.length < 5) missing.push(`mouth shapes ${VOWELS.filter(v => !on(v)).join(' ')}`);
  const blink = vrm ? (on('blink') || on('blinkLeft')) : m.arkit.eyeBlinkLeft; blink ? has.push('blinks') : missing.push('blinks');
  if (vrm) { const E = ['happy', 'angry', 'sad', 'relaxed', 'surprised'], e = E.filter(on); if (e.length) has.push(`feelings: ${e.join(' ')}`); if (e.length < 5) missing.push(`feelings ${E.filter(n => !on(n)).join(' ')}`); if (Object.values(ex).some(d => d.colours)) warn.push('some expressions also change a material colour or texture; those changes are not played') }
  else if (m.arkit.mouthSmileLeft || m.arkit.browInnerUp) has.push('feelings: from its ARKit brow and smile shapes'); else missing.push('feelings (no ARKit brow or smile shapes)');
  const gaze = vrm ? (vrm.look.type === 'expression' ? on('lookLeft') || on('lookUp') : bones.leftEye !== undefined) : bones.leftEye !== undefined || m.arkit.eyeLookInLeft; gaze ? has.push('eyes that look around') : missing.push('moving eyes');
  bones.head !== undefined ? has.push('head') : missing.push('a head bone (nothing to nod with)'); bothSides(bones, ARMS) ? has.push('arms, so it can gesture') : missing.push('arms (no gestures)'); bothSides(bones, LEGS) ? has.push('legs, so it can shift its weight') : missing.push('legs (it stands still)');
  const fingers = ['Index', 'Middle', 'Ring', 'Little'].filter(f => bones['left' + f + 'Proximal'] !== undefined).length; fingers ? has.push(`fingers: ${fingers} and ${bones.leftThumbProximal !== undefined || bones.leftThumbMetacarpal !== undefined ? 'a thumb' : 'no thumb'} a hand`) : missing.push('finger bones');
  if (vrm) { const n = vrm.springs.length; n ? has.push(`${n} spring chain${n === 1 ? '' : 's'} (hair, skirt)`) : missing.push('springs for hair or cloth') }
  const faults = !(j.meshes || []).length ? ['it has no mesh in it'] : [];
  return { kind: vrm ? 'vrm' : 'glb', vrm, bones, mouth, has, missing, warn, faults, morphs: m.names.length };
}
// the licence as its author wrote it, and what in it stands in the way of a film
export function permissions(vrm) {
  const m = vrm.meta || {}, L = [], W = [], yes = v => /^allow/i.test(v || ''), say = (k, v) => { if (v !== undefined && v !== null && v !== '') L.push(`${k}: ${v}`) };
  if (vrm.version === '1.0') {
    say('name', m.name); say('by', (m.authors || []).join(', ')); say('licence', m.licenseUrl); say('who may perform with it', { onlyAuthor: 'only its author', onlySeparatelyLicensedPerson: 'only people given a separate licence', everyone: 'everyone' }[m.avatarPermission || 'onlyAuthor']); say('commercial use', { personalNonProfit: 'personal, not for profit', personalProfit: 'personal, profit allowed', corporation: 'allowed, companies too' }[m.commercialUsage || 'personalNonProfit']); say('credit', m.creditNotation === 'unnecessary' ? 'not needed' : 'required'); say('changing it', { prohibited: 'not allowed', allowModification: 'allowed', allowModificationRedistribution: 'allowed, and sharing the result' }[m.modification || 'prohibited']); say('passing the file on', m.allowRedistribution ? 'allowed' : 'not allowed'); say('third-party licences', m.thirdPartyLicenses);
    if ((m.avatarPermission || 'onlyAuthor') === 'onlyAuthor') W.push('only its author may perform with it: use it only if you are the author'); if (m.avatarPermission === 'onlySeparatelyLicensedPerson') W.push('only people with a separate licence may perform with it: have that permission first'); if ((m.commercialUsage || 'personalNonProfit') === 'personalNonProfit') W.push('no commercial use: not for an ad, client work or a channel that earns'); else if (m.commercialUsage === 'personalProfit') W.push('commercial use is for individuals only: a company needs permission'); if (m.creditNotation !== 'unnecessary') W.push(`credit is required: put "${[m.name, (m.authors || []).join(', ')].filter(Boolean).join('" by "')}" in the film or its description`);
  } else {
    say('name', m.title); say('by', m.author); say('contact', m.contactInformation); say('licence', m.licenseName === 'Other' ? m.otherLicenseUrl || 'other, no link given' : m.licenseName); say('more terms', m.otherPermissionUrl); say('who may perform with it', { OnlyAuthor: 'only its author', ExplicitlyLicensedPerson: 'only people given a separate licence', Everyone: 'everyone' }[m.allowedUserName] || m.allowedUserName); say('commercial use', m.commercialUssageName && (yes(m.commercialUssageName) ? 'allowed' : 'not allowed')); say('violent scenes', m.violentUssageName && (yes(m.violentUssageName) ? 'allowed' : 'not allowed')); say('sexual scenes', m.sexualUssageName && (yes(m.sexualUssageName) ? 'allowed' : 'not allowed'));
    if (!m.allowedUserName || m.allowedUserName === 'OnlyAuthor') W.push('only its author may perform with it: use it only if you are the author'); if (m.allowedUserName === 'ExplicitlyLicensedPerson') W.push('only people with a separate licence may perform with it: have that permission first'); if (!yes(m.commercialUssageName)) W.push('no commercial use: not for an ad, client work or a channel that earns'); if (/^CC_BY/.test(m.licenseName || '')) W.push(`credit is required: put "${[m.title, m.author].filter(Boolean).join('" by "')}" in the film or its description`); if (/NC/.test(m.licenseName || '') && yes(m.commercialUssageName)) W.push('its licence is non-commercial although the commercial box is ticked: ask the author'); if (/ND/.test(m.licenseName || '')) W.push('its licence allows no changed versions: ask the author whether a film counts'); if (m.otherPermissionUrl) W.push('it has more terms at the link above: read them before you publish');
  }
  if (!m.licenseUrl && vrm.version === '1.0') W.push('it names no licence: ask the author'); return { lines: L, warn: W };
}
export function inspect(f) {
  const j = readGlb(f, 'inspect'), d = describe(j), o = [];
  if (d.kind === 'vrma') { if (d.faults.length) fail(`${path.basename(f)}: ${d.faults[0]}`); return `${path.basename(f)}: a VRMA motion, ${d.seconds.toFixed(2)} s, moving ${d.count} bones\nuse it with --clip "${posix(f)}"` }
  o.push(`${path.basename(f)}: ${d.kind === 'vrm' ? `a VRM ${d.vrm.version}` : 'a GLB'}${d.faults.length ? ', but ' + d.faults[0] : ''}`, 'can animate: ' + (d.has.length ? d.has.join('; ') : 'nothing'), 'missing: ' + (d.missing.length ? d.missing.join('; ') : 'nothing')); for (const w of d.warn) o.push('note: ' + w);
  if (d.vrm) { const p = permissions(d.vrm); o.push('what its author wrote in the file:', ...p.lines.map(l => '  ' + l)); for (const w of p.warn) o.push('warning: ' + w) } else { const c = (j.asset && j.asset.copyright) || '', e = j.asset && j.asset.extras || {}; o.push(`licence: ${[c, e.license, e.author].filter(Boolean).join(', ') || 'none written in the file; find out where it came from before you publish'}`) }
  return o.join('\n');
}

// ---------- a line to speak when there is no mouth.json: a silent demo, also the fixture of the self-check ----------
export function demoMouth(text = "Hello! I'm your new host. Give me a voice, and I'll say every single word. The big ones, too.", from = 0.4) {
  const map = { a: 'D', e: 'C', i: 'B', o: 'E', u: 'F', w: 'F', m: 'A', b: 'A', p: 'A', f: 'G', v: 'G', l: 'H', r: 'E', y: 'B' }, words = [], cues = [], add = (a, b, shape) => { const p = cues[cues.length - 1]; if (p && p.shape === shape) p.end = b; else cues.push({ start: a, end: b, shape }) }; let t = from; add(0, t, 'X');
  const r = v => Math.round(v * 1000) / 1000; for (const w of text.split(' ')) { const l = w.toLowerCase().replace(/[^a-z]/g, '').split(''), s = t; for (const c of l) { const d = /[aeiou]/.test(c) ? 0.1 : 0.062; add(r(t), r(t + d), map[c] || 'B'); t = r(t + d) } words.push({ word: w, start: r(s), end: t }); const gap = /[.!?]$/.test(w) ? 0.42 : /,$/.test(w) ? 0.2 : 0.035; add(t, r(t + gap), gap > 0.1 ? 'X' : 'B'); t = r(t + gap) }
  const seconds = r(t + 0.5); add(t, seconds, 'X'); const open = { D: 1, C: 0.75, E: 0.7, B: 0.4, F: 0.5, H: 0.45, G: 0.25, A: 0.1, X: 0 }, values = []; for (let i = 0; i <= seconds * 60; i++) { const c = cues.find(q => i / 60 < q.end) || cues[cues.length - 1]; values.push(open[c.shape]) } return { version: 1, seconds, source: 'words', cues, loud: { fps: 60, values }, words };
}

// ---------- make ----------
const FLAGS = ['out', 'mouth', 'voice', 'who', 'performance', 'clip', 'set', 'framing', 'energy', 'emotion', 'accent', 'size', 'fps', 'seed', 'interactive'];
const faultsOr = l => { if (l.length) throw new Refuse(l.join('\n')) };
export function pageHtml(o) {
  const src = (o.server ? LIVE : PARTS).map(f => fs.readFileSync(path.join(here, f), 'utf8').replace(/^import .*$/gm, '').replace(/^export (async function|function|const)/gm, '$1')).join('\n'), url = o.server ? f => f.startsWith(ADDONS) ? '/addons/' + posix(path.relative(ADDONS, f)) : '/three/' + path.basename(f) : f => pathToFileURL(f).href, safe = v => JSON.stringify(v).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta charset="utf-8"><title>host</title>
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}canvas{display:block;${o.live ? 'width:100vw;height:100vh;object-fit:contain;touch-action:none' : `width:${o.w}px;height:${o.h}px`}}${o.css || ''}</style>
<script type="importmap">${safe({ imports: { three: url(threePath()) } })}</script></head><body><canvas id="c"></canvas>${o.body || ''}
<script type="module">
${o.server ? '// served by scripts/host3d.mjs live' : '// made by scripts/host3d.mjs: the host speaks mouth.json; draw(t) depends on t alone'}
import * as THREE from 'three';
import { GLTFLoader } from ${safe(url(path.join(ADDONS, 'loaders', 'GLTFLoader.js')))};
import { RoomEnvironment } from ${safe(url(path.join(ADDONS, 'environments', 'RoomEnvironment.js')))};
import { RoundedBoxGeometry } from ${safe(url(path.join(ADDONS, 'geometries', 'RoundedBoxGeometry.js')))};
${src}
const CFG = ${safe({ w: o.w, h: o.h, fps: o.fps, seconds: o.seconds, seed: o.seed, mouth: o.mouth, performance: o.performance, opt: o.opt, clip: o.clip, ...(o.talk ? { talk: o.talk } : {}), ...(o.clear ? { clear: true } : {}) })};
${o.server ? 'const actor = makeActor(CFG.seed, CFG.opt.emotion); CFG.livePlan = opt => { actor.feel(performance.now() / 1000, opt.emotion); return actor.P };\n' : ''}const film = boot(THREE, Object.assign(CFG, { GLTFLoader, Room: RoomEnvironment, RoundedBox: RoundedBoxGeometry }));
${o.server ? `goLive(film, actor, ${safe({ obs: o.obs })});` : o.live ? `play(film, ${safe(o.voice)});` : ''}
</script></body></html>`;
}
// who speaks: a built-in host by name, or the maker's own file, looked into first
const builtIn = who => who === 'blocky' ? 'cobb' : CAST.includes(who) ? who : null;
function whoIs(who, flag, name) {
  const host = builtIn(who); if (host) return { host, name: host, file: null, d: null }; if (!/\.(vrm|glb)$/i.test(who)) fail(`${flag} must be ${listed([...CAST, 'blocky'])}, or your own .vrm or .glb file, not "${who}"`.replace(' and blocky', ' or blocky'));
  const d = describe(readGlb(who, flag)); if (d.kind === 'vrma') fail(`${flag}: ${path.basename(who)} is a motion, not a character; give it with --clip`); if (d.faults.length) fail(`${flag}: ${path.basename(who)}: ${d.faults[0]}`); return { host: null, name: path.basename(who), from: who, file: name + path.extname(who).toLowerCase(), d };
}
const aboutFile = (d, who) => { const L = [who + ' can animate: ' + (d.has.join('; ') || 'nothing')]; if (d.missing.length) L.push('missing in this file: ' + d.missing.join('; ')); if (d.vrm) for (const x of permissions(d.vrm).warn) L.push('warning: ' + x); return L };
const look = a => { if (a.accent !== undefined && !/^#[0-9a-f]{6}$/i.test(a.accent)) fail(`--accent must be a colour like #3f8f8b, not "${a.accent}"`); return { set: oneOf(a.set, '--set', ['studio', 'stage', 'room', 'none'], 'studio'), framing: oneOf(a.framing, '--framing', ['bust', 'half', 'full'], 'half'), emotion: oneOf(a.emotion, '--emotion', EMOTIONS, 'neutral'), energy: num(a.energy, '--energy', 0, 1.5, 1) } };
const needThree = () => { if (!findThree()) fail(THREE_MISSING); for (const f of ['loaders/GLTFLoader.js', 'environments/RoomEnvironment.js', 'geometries/RoundedBoxGeometry.js']) if (!fs.existsSync(path.join(ADDONS, f))) fail(`three.js is missing at ${path.join(ADDONS, f)}; the vendor folders must be complete`) };
const copyTo = out => (from, to) => { const t = path.join(out, to); if (path.resolve(from) !== path.resolve(t)) fs.copyFileSync(from, t) };
const tool = f => `"${posix(path.relative(process.cwd(), path.join(here, f)))}"`;
function mouthOfFile(f, flag) { const m = readJson(f, flag); faultsOr(mouthFaults(m).map(x => flag === '--mouth' ? x : `${flag}: ${x}`)); return m }
function voiceNote(f, flag, seconds) { if (!fs.existsSync(f) || !fs.statSync(f).isFile()) fail(`${flag}: file not found: ${f}`); const s = /\.wav$/i.test(f) ? wavSeconds(f) : null; return s && Math.abs(s - seconds) > 0.3 ? [`note: the voice is ${s.toFixed(2)} s but its mouth file is ${seconds} s: check that they belong together`] : [] }
export function make(list) {
  const a = parseFlags(list, FLAGS); if (a._.length) fail(`make takes no names, only flags (not "${a._.join(' ')}")`); if (!a.out) fail('make needs --out <folder>');
  const [w, h] = sizeOf(a.size), notes = [], fps = num(a.fps, '--fps', 1, 120, 24, true), seed = num(a.seed, '--seed', 0, 4294967295, 1, true), live = oneOf(a.interactive, '--interactive', ['yes', 'no'], 'no') === 'yes';
  let mouth; if (a.mouth !== undefined) { mouth = mouthOfFile(a.mouth, '--mouth') } else if (a.voice !== undefined) fail('--voice needs its mouth shapes too: run node scripts/mouth.mjs on the voice first, then give --mouth mouth.json'); else { mouth = demoMouth(); notes.push('note: no --mouth, so the host mimes a short demo line without sound') }
  if (a.voice !== undefined) notes.push(...voiceNote(a.voice, '--voice', mouth.seconds));
  let performance = null; if (a.performance !== undefined) { performance = readJson(a.performance, '--performance'); const r = performanceFaults(performance, mouth); faultsOr(r.faults); notes.push(...r.notes.map(n => 'note: ' + n)) }
  const W = whoIs(a.who === undefined ? 'marlo' : a.who, '--who', 'host'), d = W.d, file = W.file; let clip = null;
  if (a.clip !== undefined) { const c = describe(readGlb(a.clip, '--clip')); if (c.kind !== 'vrma') fail(`--clip must be a VRMA motion; ${path.basename(a.clip)} has no humanoid motion of that kind`); if (c.faults.length) fail(`--clip: ${path.basename(a.clip)}: ${c.faults[0]}`); if (d && d.bones.hips === undefined) notes.push('note: this model has no humanoid skeleton, so the clip cannot move it'); clip = 'clip.vrma' }
  const K = look(a); needThree();
  const opt = apply({ host: W.host, file, ...K }, a.accent ? { accent: a.accent } : {}), out = a.out, html = path.join(out, 'film.html');
  fs.mkdirSync(out, { recursive: true }); const copy = copyTo(out); if (file) copy(W.from, file); if (clip) copy(a.clip, clip); let voice = null; if (live && a.voice !== undefined) { voice = 'voice' + path.extname(a.voice).toLowerCase(); copy(a.voice, voice) }
  fs.writeFileSync(html, pageHtml({ w, h, fps, seconds: mouth.seconds, seed, mouth, performance, opt, clip, live, voice }));
  const L = [...notes, `wrote ${html} (${w}x${h}, ${mouth.seconds} s at ${fps} fps, host ${W.name}, set ${K.set}, framing ${K.framing}, seed ${seed}${clip ? ', clip ' + path.basename(a.clip) : ''}${live ? ', interactive: its own clock, click to play' : ''})`];
  if (d) L.push(...aboutFile(d, 'it'));
  const mp4 = posix(path.join(out, 'host.mp4')); L.push(`render: node ${tool('render.mjs')} "${posix(html)}" "${mp4}" --fps ${fps} --shape ${w}x${h}`); if (a.voice !== undefined) L.push(`then the voice: ffmpeg -i "${mp4}" -i "${posix(a.voice)}" -c:v copy -c:a aac -b:a 192k "${posix(path.join(out, 'host-voice.mp4'))}"`); L.push('FILM_GPU=1 renders much faster on a graphics card'); return L.join('\n');
}
// ---------- talk: two hosts in one scene ----------
const TALK = ['out', 'left', 'right', 'left-mouth', 'right-mouth', 'left-voice', 'right-voice', 'left-performance', 'right-performance', 'cuts', 'set', 'framing', 'energy', 'emotion', 'accent', 'size', 'fps', 'seed', 'interactive'];
export function talk(list) {
  const a = parseFlags(list, TALK); if (a._.length) fail(`talk takes no names, only flags (not "${a._.join(' ')}")`); if (!a.out) fail('talk needs --out <folder>');
  const [w, h] = sizeOf(a.size), notes = [], fps = num(a.fps, '--fps', 1, 120, 24, true), seed = num(a.seed, '--seed', 0, 4294967295, 1, true), live = oneOf(a.interactive, '--interactive', ['yes', 'no'], 'no') === 'yes', cuts = oneOf(a.cuts, '--cuts', ['yes', 'no'], 'yes'), SIDE = ['left', 'right'];
  const W = SIDE.map((q, i) => whoIs(a[q] === undefined ? ['marlo', 'juno'][i] : a[q], '--' + q, q)); if (W[0].host && W[0].host === W[1].host) notes.push(`note: both are ${W[0].host}: give --left and --right two hosts, or viewers cannot tell them apart`);
  const given = SIDE.filter(q => a[q + '-mouth'] !== undefined); if (given.length === 1) fail(`talk needs the mouth shapes of both voices: --${given[0] === 'left' ? 'right' : 'left'}-mouth is missing`); for (const q of SIDE) if (!given.length && a[q + '-voice'] !== undefined) fail(`--${q}-voice needs its mouth shapes too: run node scripts/mouth.mjs on the voice first, then give --${q}-mouth`);
  let M; if (given.length) M = SIDE.map(q => mouthOfFile(a[q + '-mouth'], `--${q}-mouth`)); else { const one = demoMouth('Good morning! Did you hear the news today?'), two = demoMouth('No. What happened? Tell me everything!', one.seconds - 0.1); M = [one, two]; notes.push('note: no --left-mouth and --right-mouth, so the two mime a short demo line without sound') }
  SIDE.forEach((q, i) => { if (a[q + '-voice'] !== undefined) notes.push(...voiceNote(a[q + '-voice'], `--${q}-voice`, M[i].seconds)) });
  const seconds = Math.max(M[0].seconds, M[1].seconds); M = M.map(m => m.seconds < seconds - 1e-6 ? { ...m, seconds, cues: [...m.cues, { start: m.cues[m.cues.length - 1].end, end: seconds, shape: 'X' }] } : m);
  const on = (m, t) => { const c = m.cues.find(x => t < x.end); return c && c.shape !== 'X' }; let one = 0, two = 0; for (let t = 0.02; t < seconds; t += 0.04) { const p = on(M[0], t), q = on(M[1], t); if (p || q) one++; if (p && q) two++ } if (two > one * 0.25) notes.push(`note: both talk at once for ${Math.round(two / one * 100)}% of the speech. Both files run on the film's clock: the second voice needs the silence before its first line`);
  const P = SIDE.map((q, i) => { const f = a[q + '-performance']; if (f === undefined) return null; const p = readJson(f, `--${q}-performance`), r = performanceFaults(p, M[i]); faultsOr(r.faults.map(x => `--${q}-performance: ${x}`)); notes.push(...r.notes.map(n => `note: ${q}: ${n}`)); return p });
  const K = look(a); needThree(); const opt = apply({ talk: true, ...K, cuts }, a.accent ? { accent: a.accent } : {}), out = a.out, html = path.join(out, 'film.html'); fs.mkdirSync(out, { recursive: true }); const copy = copyTo(out); for (const x of W) if (x.file) copy(x.from, x.file);
  const V = SIDE.filter(q => a[q + '-voice'] !== undefined), voice = live ? V.map(q => { const n = 'voice-' + q + path.extname(a[q + '-voice']).toLowerCase(); copy(a[q + '-voice'], n); return n }) : null;
  fs.writeFileSync(html, pageHtml({ w, h, fps, seconds, seed, mouth: null, performance: null, opt, clip: null, live, voice, talk: W.map((x, i) => ({ who: x.host, file: x.file, mouth: M[i], performance: P[i] })) }));
  const L = [...notes, `wrote ${html} (${w}x${h}, ${seconds} s at ${fps} fps, ${W[0].name} on the left, ${W[1].name} on the right, ${cuts === 'yes' ? 'cuts to the one who speaks' : 'one wide shot'}, set ${K.set}, framing ${K.framing}, seed ${seed}${live ? ', interactive: its own clock, click to play' : ''})`]; W.forEach((x, i) => { if (x.d) L.push(...aboutFile(x.d, 'the ' + SIDE[i] + ' one')) });
  const mp4 = posix(path.join(out, 'host.mp4')), done = posix(path.join(out, 'host-voice.mp4')); L.push(`render: node ${tool('render.mjs')} "${posix(html)}" "${mp4}" --fps ${fps} --shape ${w}x${h}`);
  if (V.length === 2) L.push(`then the voices: ffmpeg -i "${mp4}" -i "${posix(a['left-voice'])}" -i "${posix(a['right-voice'])}" -filter_complex "[1:a][2:a]amix=inputs=2:normalize=0[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k "${done}"`); else if (V.length) L.push(`then the voice: ffmpeg -i "${mp4}" -i "${posix(a[V[0] + '-voice'])}" -c:v copy -c:a aac -b:a 192k "${done}"`); L.push('FILM_GPU=1 renders much faster on a graphics card'); return L.join('\n');
}

// ---------- live: a host for a stream ----------
export async function startLive(list, say = console.log) {
  const a = parseFlags(list, ['who', 'track', 'port', 'page-port', 'background', 'set', 'framing', 'energy', 'emotion', 'accent', 'size', 'seed']); if (a._.length) fail(`live takes no names, only flags (not "${a._.join(' ')}")`);
  const track = a.track === undefined ? null : oneOf(a.track, '--track', Object.keys(TRACKERS)), [w, h] = sizeOf(a.size), seed = num(a.seed, '--seed', 0, 4294967295, 1, true), back = oneOf(a.background, '--background', ['transparent', 'green', 'set'], a.set === undefined || a.set === 'none' ? 'transparent' : 'set'); if (a.port !== undefined && !track) fail('--port is the port of a face tracker: give --track vmc or openseeface with it (the page has --page-port)');
  const pagePort = num(a['page-port'], '--page-port', 0, 65535, 8913, true), port = num(a.port, '--port', 0, 65535, track ? TRACKERS[track].port : 0, true); const W = whoIs(a.who === undefined ? 'marlo' : a.who, '--who', 'host'), K = look(a); needThree(); if (back !== 'set') K.set = 'none';
  const opt = apply({ host: W.host, file: W.file ? '/' + W.file : null, ...K }, a.accent ? { accent: a.accent } : {}), clear = back === 'transparent', css = 'body{background:' + (clear ? 'repeating-conic-gradient(#4a4a4e 0 25%,#56565b 0 50%) 0 0/32px 32px' : '#1c1c1f') + '}#bar{position:fixed;left:16px;bottom:16px;max-width:min(440px,calc(100vw - 72px));background:#17171aee;color:#f3efe6;font:15px/1.45 system-ui,sans-serif;padding:14px 18px;border-radius:12px}#bar p{margin:0 0 10px}#bar code{user-select:all;color:#ffd58a}#bar button,#bar select{font:inherit;padding:7px 12px;border-radius:8px;border:1px solid #77777f;background:#2c2c31;color:inherit;margin:0 8px 8px 0;cursor:pointer}#mic{background:#e6a23c!important;color:#1c1206!important;border-color:#e6a23c!important}#track.live{color:#9fe0a6}#track.silent,#track.wrong{color:#ffb39a}';
  const page = obs => pageHtml({ w, h, fps: 60, seconds: 1e9, seed, mouth: null, performance: null, opt, clip: null, live: true, server: true, obs, clear, css: obs ? (clear ? 'html,body{background:transparent}' : '') : css, body: obs ? '' : `<div id="bar"><p><button id="mic">Start the microphone</button><select id="mood" aria-label="Mood">${EMOTIONS.map(e => `<option${e === K.emotion ? ' selected' : ''}>${e}</option>`).join('')}</select><button id="centre"${track ? '' : ' hidden'}>This is my head straight</button></p><p id="micsay">Microphone off: the host waits</p><p id="track"></p><p style="margin:0">Keep this page open. For OBS, add a browser source of ${w} by ${h}: <code id="obs"></code></p></div><script>document.getElementById('obs').textContent=location.origin+'/obs'</script>` });
  const S = await serve({ page, files: { '/three/': path.dirname(threePath()), '/addons/': ADDONS }, model: W.file ? { url: '/' + W.file, file: path.resolve(W.from) } : null, pagePort, tracker: track ? { kind: track, port } : null, emotions: EMOTIONS, say }).catch(e => fail(e.message.startsWith('page port') ? e.message + ': give another with --page-port' : e.message.startsWith('UDP') ? e.message + ': close that program, or give another port with --port, the same in the tracker' : e.message));
  return Object.assign(S, { url: `http://127.0.0.1:${S.port}/`, lines: [...(W.d ? aboutFile(W.d, 'it') : []), `live: ${W.name}, ${w}x${h}, background ${back}`, `open http://127.0.0.1:${S.port}/ in a browser, press Start the microphone, and keep it open`, `in OBS: a browser source of ${w} by ${h} at http://127.0.0.1:${S.port}/obs`, 'only this computer can reach it; Ctrl+C stops it'] });
}
async function live(list) { const S = await startLive(list, l => console.log('tracker: ' + l)); console.log(S.lines.join('\n')); return new Promise(ok => { const end = () => S.close().then(() => ok('stopped')); process.once('SIGINT', end); process.once('SIGTERM', end) }) }
export function check(list) {
  const a = parseFlags(list, ['mouth', 'performance', 'who', 'clip']); if (a._.length) fail(`check takes no names, only flags (not "${a._.join(' ')}")`); if (!a.mouth && !a.performance && !a.who && !a.clip) fail('check needs something to look at: --mouth, --performance, --who or --clip');
  const F = [], N = [], ok = []; let m = null; if (a.mouth) { m = readJson(a.mouth, '--mouth'); const f = mouthFaults(m); F.push(...f); if (!f.length) ok.push(`mouth ${m.seconds} s, ${m.cues.length} shapes, ${(m.words || []).length} words`); else m = null }
  if (a.performance) { const r = performanceFaults(readJson(a.performance, '--performance'), m); F.push(...r.faults); N.push(...r.notes); if (!r.faults.length) ok.push('performance') }
  if (a.who && !builtIn(a.who)) { const d = describe(readGlb(a.who, '--who')); if (d.kind === 'vrma') F.push('--who is a motion, not a character'); else { F.push(...d.faults); if (d.mouth === 'none') F.push('the model has no mouth shapes and no jaw bone: it cannot speak'); N.push(...(d.missing.length ? ['missing: ' + d.missing.join('; ')] : []), ...(d.vrm ? permissions(d.vrm).warn : [])); if (!d.faults.length) ok.push(path.basename(a.who)) } } else if (a.who) ok.push(a.who);
  if (a.clip) { const c = describe(readGlb(a.clip, '--clip')); if (c.kind !== 'vrma') F.push('--clip is not a VRMA motion'); else { F.push(...c.faults); if (!c.faults.length) ok.push(`clip ${c.seconds.toFixed(2)} s`) } }
  if (F.length) throw new Refuse(F.join('\n')); return [...N.map(n => 'note: ' + n), 'ok: ' + ok.join('; ')].join('\n');
}

// ---------- Blender: Rigify on a VRM skeleton ----------
// After nanoskript/vrm-rigify (MIT, Copyright (c) 2022 Nanoskript). That add-on asks the VRM add-on which bone is which; this
// script has the answer written in from the file itself, so it works on a plain glTF import too, and it leaves Rigify's face
// bones out (the face is shape keys).
const RIGIFY = { hips: 'spine', spine: 'spine.001', chest: 'spine.002', upperChest: 'spine.003', neck: 'spine.004', head: 'spine.006' };
for (const [s, k] of [['left', 'L'], ['right', 'R']]) { Object.assign(RIGIFY, { [s + 'Shoulder']: 'shoulder.' + k, [s + 'UpperArm']: 'upper_arm.' + k, [s + 'LowerArm']: 'forearm.' + k, [s + 'Hand']: 'hand.' + k, [s + 'UpperLeg']: 'thigh.' + k, [s + 'LowerLeg']: 'shin.' + k, [s + 'Foot']: 'foot.' + k, [s + 'Toes']: 'toe.' + k }); for (const [f, r] of [['Index', 'f_index'], ['Middle', 'f_middle'], ['Ring', 'f_ring'], ['Little', 'f_pinky']]) ['Proximal', 'Intermediate', 'Distal'].forEach((p, i) => { RIGIFY[s + f + p] = `${r}.0${i + 1}.${k}` }); ['Metacarpal', 'Proximal', 'Distal'].forEach((p, i) => { RIGIFY[s + 'Thumb' + p] = `thumb.0${i + 1}.${k}` }) }
export function blenderScript(j, name) {
  const v = readVrm(j); if (!v) fail(`blender needs a VRM file; ${name} has no VRM humanoid in it`); const need = ['hips', 'spine', 'head', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightUpperArm', 'rightLowerArm', 'rightHand', 'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot'].filter(b => v.bones[b] === undefined); if (need.length) fail(`${name} has no bone for ${listed(need)}; Rigify needs the whole humanoid`);
  const map = Object.entries(RIGIFY).filter(([b]) => v.bones[b] !== undefined && j.nodes[v.bones[b]] && j.nodes[v.bones[b]].name).map(([b, r]) => [r, j.nodes[v.bones[b]].name]);
  return `# Fits a Rigify rig to the VRM "${String((v.meta.name || v.meta.title || name)).replace(/["\\\n\r]/g, '')}", already imported in Blender (as a VRM, or renamed to .glb as glTF).
# Run it in Blender's Scripting tab, or: blender yourfile.blend --python rig.py
# Written by Odysseus, scripts/host3d.mjs blender. After nanoskript/vrm-rigify:
# MIT License, Copyright (c) 2022 Nanoskript. Permission is hereby granted, free of charge, to any person obtaining a copy of
# this software and associated documentation files (the "Software"), to deal in the Software without restriction, including
# without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the
# Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above
# copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE
# SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
# MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
# LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR
# IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
import bpy

# Rigify's bone, the bone of this VRM (from its own humanoid list)
PAIRS = ${JSON.stringify(map, null, 1).replace(/\[\n\s+"/g, '["').replace(/",\n\s+"/g, '", "').replace(/"\n\s*\]/g, '"]').replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))}


def stop(text):
    raise SystemExit("rig.py: " + text)


def mode(m):
    if bpy.context.object and bpy.context.object.mode != m:
        bpy.ops.object.mode_set(mode=m)


def pick(obj):
    mode("OBJECT")
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    obj.hide_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def same(a, b):  # Blender adds .001 when a name is taken
    return a == b or (a.startswith(b + ".") and a[len(b) + 1:].isdigit())


def main():
    try:
        bpy.ops.preferences.addon_enable(module="rigify")
    except Exception:
        pass
    if not hasattr(bpy.ops.object, "armature_human_metarig_add"):
        stop("Rigify is off: turn it on in Preferences, Add-ons")
    want = [v for _, v in PAIRS]
    source, best = None, 0
    for o in bpy.context.scene.objects:
        if o.type == "ARMATURE" and "rig_id" not in o.data:
            n = sum(1 for v in want if any(same(b.name, v) for b in o.data.bones))
            if n > best:
                source, best = o, n
    if source is None or best < len(want) * 0.8:
        stop("no armature in this scene has this VRM's bones: import the VRM first")
    pairs = {}
    for r, v in PAIRS:
        for b in source.data.bones:
            if same(b.name, v):
                pairs[r] = b.name
                break

    # 1. Rigify's human, laid over the skeleton
    mode("OBJECT")
    bpy.ops.object.armature_human_metarig_add()
    meta = bpy.context.view_layer.objects.active
    meta.name = source.name + ".metarig"
    meta.matrix_world = source.matrix_world.copy()
    pick(meta)
    mode("EDIT")
    eb = meta.data.edit_bones
    face = eb.get("face")
    gone = []
    if face:
        gone = [face] + list(face.children_recursive)
    gone += [b for b in eb if b.name.startswith(("palm", "breast", "pelvis"))]
    gone += [b for b in eb if b.name in ("spine.003", "spine.005") and b.name not in pairs]
    gone += [b for b in eb if b.name.startswith(("f_", "thumb", "toe", "heel", "shoulder")) and b.name not in pairs and not b.name.startswith(("heel", "toe"))]
    for k in ("L", "R"):  # a finger with one bone is too short for Rigify: it comes along as a plain bone
        for f in ("f_index", "f_middle", "f_ring", "f_pinky", "thumb"):
            chain = ["%s.0%d.%s" % (f, i, k) for i in (1, 2, 3)]
            if sum(1 for n in chain if n in pairs) < 2:
                gone += [eb[n] for n in chain if n in eb]
                for n in chain:
                    pairs.pop(n, None)
    keep_parent = {b.name: (b.parent.name if b.parent else None) for b in eb}
    names = []
    for b in gone:
        if b.name not in names:
            names.append(b.name)
    for n in names:
        if n in eb:
            eb.remove(eb[n])
    for b in eb:  # a child of a bone that went away hangs on the next one up
        if b.parent is None and keep_parent.get(b.name):
            p = keep_parent[b.name]
            while p and p not in eb:
                p = keep_parent.get(p)
            if p:
                b.parent = eb[p]
    for b in eb:
        b.use_connect = False
    rest = source.data.bones
    for r, v in pairs.items():
        if r in eb:
            eb[r].head = rest[v].head_local
            eb[r].tail = rest[v].tail_local
    chains = [["spine", "spine.001", "spine.002", "spine.003"], ["spine.004", "spine.006"]]
    for k in ("L", "R"):
        chains += [["upper_arm." + k, "forearm." + k, "hand." + k], ["thigh." + k, "shin." + k, "foot." + k, "toe." + k]]
        chains += [["%s.0%d.%s" % (f, i, k) for i in (1, 2, 3)] for f in ("f_index", "f_middle", "f_ring", "f_pinky", "thumb")]
    for c in chains:  # each bone must end where the next one starts
        c = [n for n in c if n in eb]
        for a, b in zip(c, c[1:]):
            if (eb[b].head - eb[a].head).length > 1e-4:
                eb[a].tail = eb[b].head
            eb[b].use_connect = True
    trunk = [n for n in ("spine", "spine.001", "spine.002", "spine.003") if n in eb]
    if "spine.004" in eb:  # the neck starts where the trunk ends
        eb[trunk[-1]].tail = eb["spine.004"].head
    size = max((eb["spine.006"].head - eb["spine"].head).length, 1e-3)
    if "spine.004" in eb and "spine.006" in eb and abs(eb["spine.006"].length) < size * 0.1:
        eb["spine.006"].tail = eb["spine.006"].head + (eb["spine.006"].head - eb["spine.004"].head).normalized() * size * 0.4
    for k in ("L", "R"):
        foot, toe, heel = eb.get("foot." + k), eb.get("toe." + k), eb.get("heel.02." + k)
        ground = min(b.head_local.z for b in rest)
        if toe and "toe." + k not in pairs:
            toe.head = foot.tail
            toe.tail = toe.head + (toe.head - foot.head) * 0.4
        if toe and toe.length < size * 0.03:
            toe.tail = toe.head + (toe.head - foot.head).normalized() * size * 0.1
        if heel:
            w = size * 0.06
            heel.head = (foot.head.x - w, foot.head.y + w, ground)
            heel.tail = (foot.head.x + w, foot.head.y + w, ground)
    for k in ("L", "R"):  # a dead straight arm or leg gives Rigify no idea which way it bends
        for a, b, c, way in (("upper_arm.", "forearm.", "hand.", 1), ("thigh.", "shin.", "foot.", -1)):
            p, q, r = eb[a + k].head, eb[b + k].head, eb[c + k].head
            if (q - p).normalized().cross((r - q).normalized()).length < 0.02:
                q = q.copy()
                q.y += way * size * 0.02
                eb[b + k].head = q
                eb[a + k].tail = q
    short = [b.name for b in eb if b.length < 1e-4]
    for n in short:
        eb[n].tail = eb[n].head + (eb[n].parent.vector.normalized() if eb[n].parent else eb[n].vector) * size * 0.05
    mode("POSE")
    for b in meta.pose.bones:
        p = b.rigify_parameters
        if b.name.startswith(("upper_arm.", "thigh.")) and hasattr(p, "rotation_axis"):
            p.rotation_axis = "x"
        if b.name[:-2] in ("f_index.01", "f_middle.01", "f_ring.01", "f_pinky.01", "thumb.01") and hasattr(p, "primary_rotation_axis"):
            p.primary_rotation_axis = "Z" if b.name.endswith("L") else "-Z"

    # 2. the rig
    pick(meta)
    mode("POSE")
    bpy.ops.pose.rigify_generate()
    rig = next((o for o in bpy.context.scene.objects if o.type == "ARMATURE" and "rig_id" in o.data and o is not meta), None)
    rig = getattr(meta.data, "rigify_target_rig", None) or rig or bpy.context.view_layer.objects.active
    rig.name = source.name + ".rig"
    pick(rig)
    mode("EDIT")
    eb = rig.data.edit_bones
    done = 0
    for r, v in pairs.items():  # its deforming bones take the VRM's names, so the meshes' weights fit as they are
        b = eb.get("DEF-" + r)
        if b:
            b.name = v
            b.use_deform = True
            done += 1
    for b in rest:  # hair, skirt, eyes: bones Rigify does not know come along on the bone they hang from
        if b.name in eb or not b.parent or b.parent.name not in eb:
            continue
        n = eb.new(b.name)
        n.head, n.tail = b.head_local, b.tail_local
        if n.length < 1e-4:
            n.tail = n.head + eb[b.parent.name].vector.normalized() * size * 0.02
        n.parent = eb[b.parent.name]
        if hasattr(n, "collections"):
            for c in eb[b.parent.name].collections:
                c.assign(n)
    mode("POSE")
    for b in rig.pose.bones:
        if "IK_Stretch" in b:
            b["IK_Stretch"] = 0.0
        if b.name.startswith(("f_", "thumb.")):
            b.lock_location = (True, True, True)
    mode("OBJECT")

    # 3. the meshes follow the new rig
    meshes = 0
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        for m in o.modifiers:
            if m.type == "ARMATURE" and m.object == source:
                m.object = rig
                meshes += 1
        if o.parent == source:
            w = o.matrix_world.copy()
            o.parent = rig
            o.matrix_world = w
    meta.hide_set(True)
    source.hide_set(True)
    print("rig.py: ok, %d of %d bones on Rigify controls, %d meshes follow %s" % (done, len(PAIRS), meshes, rig.name))


main()
`;
}
export function blender(list) { const a = parseFlags(list, ['out']); if (a._.length !== 1) fail('blender needs one file: node scripts/host3d.mjs blender <file.vrm> --out rig.py'); if (!a.out) fail('blender needs --out rig.py'); const s = blenderScript(readGlb(a._[0], 'blender'), path.basename(a._[0])); fs.mkdirSync(path.dirname(path.resolve(a.out)), { recursive: true }); fs.writeFileSync(a.out, s); return `wrote ${a.out}\nin Blender: import the VRM (the VRM add-on, or a copy renamed to .glb), then run this script in the Scripting tab` }

// ---------- fixtures: a small VRM of either version, a GLB with ARKit or jaw, a VRMA, all made in code ----------
export function fixture(kind) { // 'vrm0' | 'vrm1' | 'arkit' | 'oculus' | 'jaw' | 'still' | 'vrma'
  const v0 = kind === 'vrm0', f = v0 ? -1 : 1, bin = []; let off = 0; const views = [], acc = [], add = (arr, type, comp, o = {}) => { const C = { 5126: Float32Array, 5123: Uint16Array, 5121: Uint8Array }[comp], b = Buffer.from(C.from(arr).buffer), n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type]; views.push({ buffer: 0, byteOffset: off, byteLength: b.length }); const pad = Buffer.alloc((4 - b.length % 4) % 4); bin.push(b, pad); off += b.length + pad.length; const a = { bufferView: views.length - 1, componentType: comp, count: arr.length / n, type }; if (o.range) { a.min = []; a.max = []; for (let k = 0; k < n; k++) { let lo = Infinity, hi = -Infinity; for (let i = k; i < arr.length; i += n) { lo = Math.min(lo, Math.fround(arr[i])); hi = Math.max(hi, Math.fround(arr[i])) } a.min.push(lo); a.max.push(hi) } } acc.push(a); return acc.length - 1 };
  const S = { hips: [0, 0.9, 0, null], spine: [0, 1.02, 0, 'hips'], chest: [0, 1.15, 0, 'spine'], neck: [0, 1.38, 0, 'chest'], head: [0, 1.45, 0, 'neck'], leftEye: [0.033, 1.53, 0.07, 'head'], rightEye: [-0.033, 1.53, 0.07, 'head'], jaw: [0, 1.48, 0.02, 'head'] }; for (const [s, k] of [['left', 1], ['right', -1]]) Object.assign(S, { [s + 'UpperArm']: [k * 0.16, 1.33, 0, 'chest'], [s + 'LowerArm']: [k * 0.4, 1.33, 0, s + 'UpperArm'], [s + 'Hand']: [k * 0.62, 1.33, 0, s + 'LowerArm'], [s + 'IndexProximal']: [k * 0.7, 1.33, 0.02, s + 'Hand'], [s + 'UpperLeg']: [k * 0.09, 0.86, 0, 'hips'], [s + 'LowerLeg']: [k * 0.09, 0.47, 0, s + 'UpperLeg'], [s + 'Foot']: [k * 0.09, 0.08, 0, s + 'LowerLeg'] }); if (kind !== 'jaw') delete S.jaw; if (kind === 'still') for (const n in S) delete S[n];
  const names = Object.keys(S), nodes = [], id = {}, at = n => [S[n][0] * f, S[n][1], S[n][2] * f]; for (const n of names) { const p = S[n][3], a = at(n), b = p ? at(p) : [0, 0, 0]; id[n] = nodes.length; nodes.push({ name: /^vrm/.test(kind) ? 'J_' + n : n[0].toUpperCase() + n.slice(1), translation: a.map((v, i) => Math.round((v - b[i]) * 1e5) / 1e5), children: [] }); if (p) nodes[id[p]].children.push(id[n]) }
  const hair = []; if (/^vrm/.test(kind)) for (const k of [1, -1]) { let p = 'head', b = at('head'), c = []; for (let i = 0; i < 4; i++) { const a = [k * 0.1 * f, 1.6 - i * 0.07, -0.06 * f]; nodes.push({ name: `J_hair_${k}_${i}`, translation: a.map((v, q) => v - b[q]), children: [] }); nodes[i ? nodes.length - 2 : id[p]].children.push(nodes.length - 1); c.push([nodes.length - 1, a]); b = a } hair.push(c) }
  if (kind === 'vrma') { const times = [0, 0.5, 1, 1.5, 2], q = a => [0, 0, Math.sin(a / 2), Math.cos(a / 2)], ti = add(times, 'SCALAR', 5126, { range: true }), hb = {}; for (const n of names) if (!/Eye|Index/.test(n)) hb[n] = { node: id[n] }; const r = (n, l) => ({ s: { input: ti, output: add(l.flatMap(q), 'VEC4', 5126) }, n: id[n], p: 'rotation' }), L = [r('leftUpperArm', [-1.2, -1.1, -1, -1.1, -1.2]), r('rightUpperArm', [1.2, 1.1, 1, 1.1, 1.2]), r('spine', [0, 0.06, 0, -0.06, 0]), { s: { input: ti, output: add([0, 0.9, 0, 0.03, 0.89, 0, 0, 0.9, 0, -0.03, 0.89, 0, 0, 0.9, 0], 'VEC3', 5126) }, n: id.hips, p: 'translation' }]; return glb({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: nodes.map(strip), animations: [{ samplers: L.map(k => k.s), channels: L.map((k, i) => ({ sampler: i, target: { node: k.n, path: k.p } })) }], extensionsUsed: ['VRMC_vrm_animation'], extensions: { VRMC_vrm_animation: { specVersion: '1.0', humanoid: { humanBones: hb } } } }) }
  // rounded boxes, one per bone, welded to it
  const P = [], N = [], U = [], J = [], W = [], IX = { skin: [], cloth: [], dark: [] }; const joints = [...names.map(n => id[n]), ...hair.flat().map(c => c[0])], ball = (c, r, j, to, seg = 10) => { const s = P.length / 3; for (let a = 0; a <= seg; a++) for (let b = 0; b <= seg * 2; b++) { const t = a / seg * Math.PI, u = b / seg * Math.PI, n = [Math.sin(t) * Math.cos(u), Math.cos(t), Math.sin(t) * Math.sin(u)]; P.push(c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2]); const l = Math.hypot(n[0] / r[0], n[1] / r[1], n[2] / r[2]); N.push(n[0] / r[0] / l, n[1] / r[1] / l, n[2] / r[2] / l); U.push(b / seg / 2, a / seg); J.push(Math.max(0, joints.indexOf(j)), 0, 0, 0); W.push(1, 0, 0, 0) } const q = seg * 2 + 1; for (let a = 0; a < seg; a++) for (let b = 0; b < q - 1; b++) { const i = s + a * q + b; IX[to].push(i, i + 1, i + q, i + 1, i + q + 1, i + q) } return [s, P.length / 3] };
  const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2), limb = (a, b, r, to) => { if (id[a] === undefined) return; const p = at(a), q = at(b), l = p.map((v, i) => Math.max(r, Math.abs(q[i] - v) / 2 + r * 0.6)); ball(mid(p, q), l, id[a], to) }; const root = id.hips ?? 0;
  ball([0, 1.0, 0], [0.15, 0.17, 0.1], root, 'cloth'); ball([0, 1.22, 0], [0.17, 0.18, 0.11], id.chest ?? 0, 'cloth'); ball([0, 1.4, 0], [0.04, 0.08, 0.04], id.neck ?? 0, 'skin'); for (const s of ['left', 'right']) { limb(s + 'UpperArm', s + 'LowerArm', 0.045, 'cloth'); limb(s + 'LowerArm', s + 'Hand', 0.038, 'skin'); if (id[s + 'Hand'] !== undefined) ball(mid(at(s + 'Hand'), at(s + 'IndexProximal')), [0.06, 0.02, 0.04], id[s + 'Hand'], 'skin'); limb(s + 'UpperLeg', s + 'LowerLeg', 0.07, 'cloth'); limb(s + 'LowerLeg', s + 'Foot', 0.055, 'cloth'); if (id[s + 'Foot'] !== undefined) { const p = at(s + 'Foot'); ball([p[0], 0.04, p[2] + 0.05 * f], [0.05, 0.04, 0.11], id[s + 'Foot'], 'dark') } }
  const skull = id.head ?? 0, h0 = P.length / 3; ball([0, 1.54, 0], [0.105, 0.125, 0.11], skull, 'skin', 16); ball([0, 1.6, -0.022 * f], [0.115, 0.1, 0.112], skull, 'dark', 12); for (const c of hair) for (let i = 0; i < 3; i++) ball(mid(c[i][1], c[i + 1][1]), [0.022, 0.045, 0.022], c[i][0], 'dark', 6); const eyes = [1, -1].map(k => ball([k * 0.038 * f, 1.555, 0.099 * f], [0.015, 0.019, 0.008], id[k > 0 ? 'leftEye' : 'rightEye'] ?? skull, 'dark', 6)), m0 = ball([0, 1.487, 0.094 * f], [0.027, 0.004, 0.01], id.jaw ?? skull, 'dark', 8);
  const total = P.length / 3, morph = fn => { const d = new Float32Array(total * 3); fn((a, b, g) => { for (let i = a; i < b; i++) { const r = g(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); d.set(r, i * 3) } }); return add(d, 'VEC3', 5126, { range: true }) }; const lips = (sx, sy) => morph(m => m(m0[0], m0[1], (x, y) => [x * (sx - 1), (y - 1.487) * (sy - 1), 0])), shut = morph(m => eyes.forEach(e => m(e[0], e[1], (x, y) => [0, (1.555 - y) * 0.9, 0]))), smile = morph(m => m(m0[0], m0[1], x => [x * 0.3, Math.abs(x) * 0.5, 0]));
  const sets = { vrm: [['aa', lips(0.9, 6)], ['ih', lips(1.25, 2.4)], ['ou', lips(0.5, 3.2)], ['ee', lips(1.35, 3.4)], ['oh', lips(0.75, 5)], ['blink', shut], ['happy', smile], ['angry', lips(0.8, 1)], ['sad', lips(0.7, 1)], ['surprised', lips(0.7, 3)]], arkit: [['jawOpen', lips(0.9, 6)], ['mouthPucker', lips(0.5, 2)], ['mouthFunnel', lips(0.7, 3)], ['mouthSmileLeft', smile], ['mouthSmileRight', smile], ['eyeBlink_L', shut], ['eyeBlink_R', shut], ['browInnerUp', shut]], oculus: ['sil', 'PP', 'FF', 'nn', 'SS', 'aa', 'E', 'I', 'O', 'U'].map((n, i) => ['viseme_' + n, lips(0.6 + i * 0.07, 1 + i * 0.5)]), jaw: [], still: [] }[/^vrm/.test(kind) ? 'vrm' : kind];
  const A = { POSITION: add(P, 'VEC3', 5126, { range: true }), NORMAL: add(N, 'VEC3', 5126), TEXCOORD_0: add(U, 'VEC2', 5126) }; if (joints.length) { A.JOINTS_0 = add(J, 'VEC4', 5121); A.WEIGHTS_0 = add(W, 'VEC4', 5126) } const col = [[0.93, 0.72, 0.58, 1], [0.2, 0.42, 0.62, 1], [0.13, 0.09, 0.1, 1]], prims = Object.values(IX).map((x, i) => ({ attributes: A, indices: add(x, 'SCALAR', 5123), material: i, ...(sets.length ? { targets: sets.map(s => ({ POSITION: s[1] })) } : {}) }));
  const world = [...names.map(at), ...hair.flat().map(c => c[1])], ibm = joints.length ? add(world.flatMap(([x, y, z]) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1]), 'MAT4', 5126) : null; const body = nodes.length; nodes.push({ name: 'Body', mesh: 0, ...(joints.length ? { skin: 0 } : {}) });
  const j = { asset: { version: '2.0', generator: 'host3d self-check' }, scene: 0, scenes: [{ nodes: joints.length ? [0, body] : [body] }], nodes: nodes.map(strip), meshes: [{ name: 'Body', primitives: prims, ...(sets.length ? { extras: { targetNames: sets.map(s => s[0]) } } : {}) }], materials: col.map((c, i) => ({ name: ['skin', 'cloth', 'dark'][i], pbrMetallicRoughness: { baseColorFactor: c, metallicFactor: 0, roughnessFactor: 0.9 } })) }; if (joints.length) j.skins = [{ joints, inverseBindMatrices: ibm }];
  const ixOf = n => sets.findIndex(s => s[0] === n), chest = id.chest;
  if (kind === 'vrm1') { const pre = {}; for (const n of sets.map(s => s[0])) pre[n] = { morphTargetBinds: [{ node: body, index: ixOf(n), weight: 1 }], ...(n === 'happy' ? { overrideMouth: 'blend' } : {}) }; j.extensionsUsed = ['VRMC_vrm', 'VRMC_springBone', 'VRMC_materials_mtoon']; j.materials.forEach((m, i) => { m.extensions = { VRMC_materials_mtoon: { specVersion: '1.0', shadeColorFactor: col[i].slice(0, 3).map(v => v * 0.7), shadingToonyFactor: 0.92, outlineWidthMode: 'worldCoordinates', outlineWidthFactor: 0.0016, outlineColorFactor: [0.12, 0.05, 0.05] } } });
    j.extensions = { VRMC_vrm: { specVersion: '1.0', meta: { name: 'Test host', authors: ['Odysseus'], licenseUrl: 'local', avatarPermission: 'everyone', commercialUsage: 'corporation', creditNotation: 'unnecessary', allowRedistribution: true, modification: 'allowModificationRedistribution' }, humanoid: { humanBones: Object.fromEntries(names.map(n => [n, { node: id[n] }])) }, expressions: { preset: pre }, lookAt: { type: 'bone', rangeMapHorizontalInner: { inputMaxValue: 90, outputScale: 10 }, rangeMapHorizontalOuter: { inputMaxValue: 90, outputScale: 10 } } }, VRMC_springBone: { specVersion: '1.0', colliders: [{ node: id.head, shape: { sphere: { offset: [0, 0.09, 0], radius: 0.1 } } }, { node: chest, shape: { capsule: { offset: [-0.1, 0.15, 0], tail: [0.1, 0.15, 0], radius: 0.06 } } }], colliderGroups: [{ colliders: [0, 1] }], springs: hair.map(c => ({ colliderGroups: [0], joints: c.map(q => ({ node: q[0], hitRadius: 0.01, stiffness: 0.8, gravityPower: 0.2, gravityDir: [0, -1, 0], dragForce: 0.4 })) })) } } }
  if (v0) { const pn = { aa: 'a', ih: 'i', ou: 'u', ee: 'e', oh: 'o', blink: 'blink', happy: 'joy', angry: 'angry', sad: 'sorrow', surprised: 'unknown' }; j.extensionsUsed = ['VRM']; j.extensions = { VRM: { specVersion: '0.0', exporterVersion: 'host3d', meta: { title: 'Test host', author: 'Odysseus', allowedUserName: 'OnlyAuthor', violentUssageName: 'Disallow', sexualUssageName: 'Disallow', commercialUssageName: 'Disallow', licenseName: 'CC_BY_NC' }, humanoid: { humanBones: names.map(n => ({ bone: n, node: id[n], useDefaultValues: true })) }, blendShapeMaster: { blendShapeGroups: sets.map((s, i) => ({ name: s[0] === 'surprised' ? 'Surprised' : s[0], presetName: pn[s[0]], binds: [{ mesh: 0, index: i, weight: 100 }] })) }, firstPerson: { lookAtTypeName: 'Bone', lookAtHorizontalInner: { xRange: 90, yRange: 10 } }, secondaryAnimation: { colliderGroups: [{ node: id.head, colliders: [{ offset: { x: 0, y: 0.09, z: 0 }, radius: 0.1 }] }], boneGroups: [{ stiffiness: 0.8, gravityPower: 0.2, gravityDir: { x: 0, y: -1, z: 0 }, dragForce: 0.4, hitRadius: 0.01, bones: hair.map(c => c[0][0]), colliderGroups: [0] }] }, materialProperties: j.materials.map((m, i) => ({ name: m.name, shader: 'VRM/MToon', floatProperties: { _ShadeToony: 0.9, _ShadeShift: 0, _OutlineWidthMode: 1, _OutlineWidth: 0.16 }, vectorProperties: { _Color: col[i], _ShadeColor: col[i].map((v, k) => k < 3 ? v * 0.8 : 1), _OutlineColor: [0.2, 0.1, 0.1, 1] }, textureProperties: {} })) } } }
  return glb(j);
  function strip(n) { const o = { ...n }; if (o.children && !o.children.length) delete o.children; return o }
  function glb(q) { const b = Buffer.concat(bin); q.buffers = [{ byteLength: b.length }]; q.bufferViews = views; q.accessors = acc; let t = Buffer.from(JSON.stringify(q)); t = Buffer.concat([t, Buffer.alloc((4 - t.length % 4) % 4, 32)]); const H = Buffer.alloc(20); H.write('glTF', 0, 'latin1'); H.writeUInt32LE(2, 4); H.writeUInt32LE(28 + t.length + b.length, 8); H.writeUInt32LE(t.length, 12); H.write('JSON', 16, 'latin1'); const K = Buffer.alloc(8); K.writeUInt32LE(b.length, 0); K.write('BIN\0', 4, 'latin1'); return Buffer.concat([H, t, K, b]) }
}

// ---------- made-up tracker packets, for the self-check ----------
function oscMessage([a, ...v]) { const str = s => { const b = Buffer.from(s + '\0'); return Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4)]) }; return Buffer.concat([str(a), str(',' + v.map(x => typeof x === 'string' ? 's' : 'f').join('')), ...v.map(x => { if (typeof x === 'string') return str(x); const b = Buffer.alloc(4); b.writeFloatBE(x); return b })]) }
export function oscBundle(list) { return Buffer.concat([Buffer.from('#bundle\0\0\0\0\0\0\0\0\x01', 'latin1'), ...list.map(oscMessage).flatMap(b => { const n = Buffer.alloc(4); n.writeInt32BE(b.length); return [n, b] })]) }
export function seePacket({ open = 0, eyes = [1, 1], euler = [180, 0, 90], smile = 0, id = 0 } = {}) { const b = Buffer.alloc(SEE), f = (v, at) => b.writeFloatLE(v, at); b.writeDoubleLE(1.5, 0); b.writeInt32LE(id, 8); f(640, 12); f(480, 16); f(eyes[0], 20); f(eyes[1], 24); b[28] = 1; euler.forEach((v, i) => f(v, 49 + i * 4)); f(-smile, SEE_FEATURES + 32); f(-smile, SEE_FEATURES + 40); f(open, SEE_FEATURES + 48); return b }

// ---------- self-check ----------
async function selfTest() {
  let pass = 0, bad = 0; const left = [], skip = t => { left.push(t); console.log('SKIP ' + t) }, ok = (name, c) => { let v = false, why = ''; try { v = typeof c === 'function' ? !!c() : !!c } catch (e) { why = ' (' + String(e && e.message || e).split('\n')[0] + ')' } if (v) pass++; else bad++; console.log((v ? 'ok   ' : 'FAIL ') + name + why) };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'host 3d ')), me = fileURLToPath(import.meta.url), cli = (...a) => { const q = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8', timeout: 600000 }); return { code: q.status, out: (q.stdout + q.stderr).trim() } }, one = (re, ...a) => { const q = cli(...a); return q.code !== 0 && re.test(q.out) && !q.out.includes('\n') && !/\.$/.test(q.out) }, F = n => path.join(dir, n), J = (n, v) => { fs.writeFileSync(F(n), JSON.stringify(v)); return F(n) };
  try {
    const m = demoMouth(); ok('the demo line is a valid mouth.json (no gaps, every shape known)', mouthFaults(m).length === 0 && new Set(m.cues.map(c => c.shape)).size >= 7);
    const lips = makeMouth(m, 24), near = (s, f) => m.cues.filter(c => c.shape === s).map(c => f(lips.at((c.start + c.end) / 2 - 0.02)));
    ok('lips: M, B and P close the mouth, every time', near('A', q => q.jaw).every(v => v < 0.03) && near('A', q => q.press).every(v => v > 0.9)); ok('lips: an open vowel opens it wide, F and V bite', Math.max(...near('D', q => q.jaw)) > 0.5 && near('G', q => q.bite).every(v => v > 0.95));
    ok('lips: no jump between frames (eased, at most a quarter open in 1/120 s)', () => { let w = 0; for (let t = 0; t < m.seconds; t += 1 / 120) w = Math.max(w, Math.abs(lips.at(t + 1 / 120).jaw - lips.at(t).jaw)); return w < 0.25 });
    ok('lips: louder opens wider', () => { const q = { ...m, loud: { fps: 60, values: m.loud.values.map(v => v * 0.1) } }, c = m.cues.find(x => x.shape === 'D'), t = (c.start + c.end) / 2; return makeMouth(q).at(t).jaw < lips.at(t).jaw * 0.85 });
    const P = plan(m, null, { seed: 3 }), P2 = plan(m, null, { seed: 3 }), P3 = plan(m, null, { seed: 4 }), S = p => JSON.stringify({ a: p.moves, b: p.blinks, c: p.looks, d: p.weight }); ok('the same seed plans the same performance, another seed another', S(P) === S(P2) && S(P) !== S(P3));
    ok('"Hello" waves, and the pose is hit on the word', () => { const w = P.moves.find(k => k.pose === 'wave'); return w && Math.abs(w.hit - m.words[0].start) < 1e-9 });
    const D = plan(m, { version: 1, cues: [{ word: 'voice', pose: 'think', emotion: 'surprised', look: [0.8, 0.4], hand: 'left' }, { word: 'nowhere', pose: 'point' }] }, { seed: 3 }), vt = m.words.find(w => /voice/.test(w.word)).start; ok('a cue by word fires on that word, with the hand asked for; a word that is not there is left out', D.moves.some(k => k.pose === 'think' && k.hit === vt && k.side === 1) && !D.moves.some(k => k.pose === 'point') && D.looks.some(l => l.big && l.x > 0.4));
    ok('a directed pose clears the host\'s own gestures around it', () => D.moves.filter(k => k.hit !== undefined && Math.abs(k.hit - vt) < 1.4).length === 1);
    const flatten = p => [...p.arms.L.p, ...p.arms.R.p, ...p.arms.L.f, ...p.arms.R.f, ...Object.values(p.hips), ...Object.values(p.spine), ...Object.values(p.head)]; ok('the body is continuous: no joint jumps between two steps of 1/120 s', () => { let w = 0; for (let t = 0; t < m.seconds; t += 1 / 120) { const a = flatten(poseAt(P, t)), b = flatten(poseAt(P, t + 1 / 120)); a.forEach((v, i) => { w = Math.max(w, Math.abs(v - b[i])) }) } return w < 0.16 });
    ok('never a T-pose: at rest the hands hang, below the shoulders and close to the body', () => { const p = poseAt(P, 0); return [p.arms.L, p.arms.R].every(a => a.p[1] < -0.85 && a.p[0] < 0.3) });
    ok('a gesture winds up, passes its mark a little and settles', () => { const s = t => step(t); let hi = 0; for (let t = 0; t < 2; t += 0.01) hi = Math.max(hi, s(t)); return s(0) === 0 && hi > 1.01 && hi < 1.12 && Math.abs(s(2) - 1) < 1e-3 });
    ok('no constant sway: between weight shifts the hips are still', () => { const a = P.weight[P.weight.length - 1], z = P.weight[1] ? P.weight[1].t : 3, t = Math.max(0.2, z - 0.4); void a; return Math.abs(poseAt(P, t).hips.x - poseAt(P, t - 0.5).hips.x) < 0.006 });
    ok('the eyes are on the lens most of the time, and the head turns under them', () => { let n = 0, k = 0; for (let t = 0; t < m.seconds; t += 0.05) { n++; const g = poseAt(P, t).gaze; if (Math.hypot(g.x, g.y) < 0.09) k++ } return k / n > 0.65 });
    const long = plan({ version: 1, seconds: 40, cues: [{ start: 0, end: 40, shape: 'X' }] }, null, { seed: 2 }); ok('blinks: 40 silent seconds have 8 to 25 of them, none closer than a double blink', long.blinks.length >= 8 && long.blinks.length <= 25 && long.blinks.every((b, i, a) => !i || b - a[i - 1] > 0.2));
    const cap = plan(m, { version: 1, fps: 30, face: { names: ['jawOpen', 'eyeBlinkLeft', 'eyeBlinkRight', 'headYaw'], frames: [[0.6, 1, 0, 0.3], [0.6, 1, 0, 0.3]] } }, {}), cp = poseAt(cap, 0.02); ok('a captured face takes over the jaw, each lid and the head', cp.mouth.jaw > 0.8 && cp.face.blinkL === 1 && cp.face.blinkR === 0 && Math.abs(cp.head.ry + cp.spine.ry - 0.3) < 0.02);
    // the solver, with the same three.js the page uses
    if (findThree()) { const THREE = await import(pathToFileURL(findThree()).href), { makeSolver } = await import('./host3d-rig.js'), R = {}, v = (n, x, y, z = 0) => { R[n] = new THREE.Vector3(x, y, z) }; v('hips', 0, 0.9); v('spine', 0, 1); v('chest', 0, 1.15); v('neck', 0, 1.4); v('head', 0, 1.47); for (const [s, k] of [['left', 1], ['right', -1]]) { v(s + 'UpperArm', k * 0.16, 1.34); v(s + 'LowerArm', k * 0.42, 1.34); v(s + 'Hand', k * 0.66, 1.34); v(s + 'IndexProximal', k * 0.75, 1.34, 0.02); v(s + 'UpperLeg', k * 0.09, 0.86); v(s + 'LowerLeg', k * 0.09, 0.47); v(s + 'Foot', k * 0.09, 0.08) }
      const sv = makeSolver(THREE, R), dist = (a, b) => a.distanceTo(b), good = []; for (let t = 0; t < m.seconds; t += 0.1) { const r = sv.solve(poseAt(P, t), { chin: new THREE.Vector3(0, 1.45, 0.1) }); good.push(Math.abs(dist(r.P.leftUpperArm, r.P.leftLowerArm) - 0.26) < 1e-4 && Math.abs(dist(r.P.rightLowerArm, r.P.rightHand) - 0.24) < 1e-4 && dist(r.P.leftFoot, R.leftFoot) < 0.004 && dist(r.P.rightFoot, R.rightFoot) < 0.004 && Object.values(r.n).every(q => Math.abs(q.length() - 1) < 1e-6)) } ok('solver: arms and legs keep their length and both feet stay where they stand, at every moment', good.every(Boolean));
      const W = sv.solve(poseAt(D, vt + 0.5), { chin: new THREE.Vector3(0, 1.45, 0.1) }); ok('solver: "think" brings the hand to the chin', dist(W.P.leftHand, W.P.head) < 0.3);
      { const { makeConstraints } = await import('./host3d-rig.js'), mk = () => new THREE.Object3D(), root = mk(), src = mk(), dst = mk(), aim = mk(), tw = mk(), c = (k, o) => ({ extensions: { VRMC_node_constraint: { constraint: { [k]: { source: 0, ...o } } } } }); root.add(src, dst, aim, tw); src.position.set(1, 0, 0); const tie = makeConstraints(THREE, { nodes: [{}, c('roll', { rollAxis: 'X', weight: 0.5 }), c('aim', { aimAxis: 'PositiveX' }), c('rotation', {})] }, [src, dst, aim, tw]); src.quaternion.setFromEuler(new THREE.Euler(0.8, 0, 0)); src.position.set(0, 2, 0); tie.apply(); const e = new THREE.Euler().setFromQuaternion(dst.quaternion), a = new THREE.Vector3(1, 0, 0).applyQuaternion(aim.quaternion); ok('VRM 1.0 constraints: a twist bone takes half the roll, an aim bone follows its target, a turn is copied', tie.count === 3 && Math.abs(e.x - 0.4) < 1e-6 && Math.abs(e.y) < 1e-6 && a.y > 0.999 && tw.quaternion.angleTo(src.quaternion) < 1e-6) }
      const pr = poseAt(plan(m, { version: 1, cues: [{ t: 1, pose: 'stop', hand: 'right' }] }, { gestures: false }), 1.8), q = sv.solve(pr, {}), palm = new THREE.Vector3(0, -1, 0).applyQuaternion(q.W.rightHand), fing = new THREE.Vector3(-1, 0, 0).applyQuaternion(q.W.rightHand); ok('solver: "stop" shows the lens a palm with the fingers up', palm.z > 0.85 && fing.y > 0.85) } else skip('the solver (three.js is not in this copy)');
    // two who talk: the plan of it
    { const A = demoMouth('Good morning! Did you hear the news today? It is really, really big.'), B = demoMouth('No. What happened? Tell me everything you know about it!', A.seconds), both = [A, B].map(q => ({ ...q, seconds: B.seconds })), PA = plan(both[0], null, { seed: 3 }), PB = plan(both[1], null, { seed: 104 }), T = turnsOf(PA, PB); converse(PB, PA, { me: 1, turns: T, dir: -1, home: 0.3 }); const C = shotsOf(T, B.seconds), sw = T.slice(1).filter((q, i) => q.who !== T[i].who && q.b - q.a > 0.8);
      const mid = (T[0].a + T[0].b) / 2 + 0.4, g = poseAt(PB, mid); ok('talk: the one who listens looks at the partner, nods and lifts its brows at the question', T[0].who === 0 && g.gaze.x < -0.5 && PB.nods.some(q => q.t > T[0].a && q.t < T[0].b + 0.1) && PB.lifts.some(l => Math.abs(l.t - both[0].words.find(w => /\?/.test(w.word)).start) < 0.1)); ok('talk: the picture starts wide and cuts to the new speaker within 0.2 s of the change, no shot under 1.3 s', C[0].shot === 'wide' && sw.length && sw.every(q => C.some(c => Math.abs(c.t - q.a) < 0.2 && c.shot !== (q.who ? 'left' : 'right'))) && C.every((c, i) => !i || c.t - C[i - 1].t >= 1.29)); ok('talk: one who listens does not jump: no joint moves more than a spring allows', () => { let w = 0; for (let t = 0; t < B.seconds; t += 1 / 120) { const a = flatten(poseAt(PB, t)), b = flatten(poseAt(PB, t + 1 / 120)); a.forEach((v, i) => { w = Math.max(w, Math.abs(v - b[i])) }) } return w < 0.16 }) }
    // live: the ear, the acting without an end, the packets
    { const rate = 48000, tone = (list, hiss = 0) => { const ear = makeEar(); let o, k = 0, z = 7, y = 0; for (let f = 0; f < 60; f++) { const on = f > 15; o = ear(Float32Array.from({ length: 1024 }, (_, i) => { const t = (f * 960 + i) / rate; z = (z * 16807) % 2147483647; const r = z / 1073741823.5 - 1, d = r - y; y = r; return 0.0008 * r + (on ? list.reduce((a, [q, v]) => a + v * Math.sin(2 * Math.PI * q * t), 0) + hiss * d : 0) }), rate, 0.02); k++ } return { m: mouthOf(o.w, o.level), level: o.level } }, voice = (f1, f2) => Array.from({ length: 24 }, (_, i) => 130 * (i + 1)).map(q => [q, 0.1 * Math.exp(-(((q - f1) / 170) ** 2)) + 0.05 * Math.exp(-(((q - f2) / 220) ** 2)) + 0.002]);
      const ah = tone(voice(760, 1250)), oo = tone(voice(310, 800)), ee = tone(voice(290, 2300)), ss = tone([], 0.08), nil = tone([]); ok('live: from sound alone, ah opens wide, oo is round and small, ee and s show the teeth, silence shuts the mouth', ah.m.jaw > 0.5 && oo.m.round > 0.5 && oo.m.jaw < ah.m.jaw * 0.6 && ee.m.wide > 0.3 && ee.m.jaw < ah.m.jaw * 0.7 && ss.m.teeth > 0.7 && ss.m.jaw < 0.3 && nil.m.jaw < 0.02 && nil.m.talk < 0.1);
      const A = makeActor(5), fl = []; let w = 0, prev = null, most = 0, ups = 0; for (let i = 0; i < 60 * 600; i++) { const t = i / 60, lv = t % 9 < 6 ? 0.5 + 0.5 * Math.sin(t * 9) ** 3 : 0; A.say(lv > 0.1 ? { D: lv, X: 1 - lv } : { X: 1 }, Math.max(0, lv)); A.tick(1 / 60); A.hear(t, A.P.mouth.loud(), 1 / 60); A.extend(t); if (i > 60 * 540) { const q = flatten(poseAt(A.P, t)); if (prev) q.forEach((v, k) => { w = Math.max(w, Math.abs(v - prev[k])) }); prev = q; if (q[1] > -0.8 || q[4] > -0.8) ups++ } most = Math.max(most, ...['beats', 'moves', 'looks', 'darts', 'blinks', 'weight', 'heads', 'air'].map(k => A.P[k].length)) } void fl; ok('live: ten minutes of acting never jump, never pile up, and the hands come up for speech and go down again', w < 0.3 && most < 90 && ups > 200 && ups < 3500);
      const q4 = (ax, a) => { const c = Math.cos(a / 2), n = Math.sin(a / 2); return [ax === 'x' ? n : 0, ax === 'y' ? n : 0, ax === 'z' ? n : 0, c] }, vm = makeVmc(), pk = oscBundle([['/VMC/Ext/OK', 1], ['/VMC/Ext/Bone/Pos', 'Head', 0, 0, 0, ...q4('y', -0.4)], ['/VMC/Ext/Blend/Val', 'A', 0.8], ['/VMC/Ext/Blend/Val', 'Blink_L', 1], ['/VMC/Ext/Blend/Val', 'Joy', 0.5], ['/VMC/Ext/Blend/Apply']]), f = vm(pk).face;
      ok('tracker: a VMC bundle gives mouth, lid, smile and the head (Unity is left-handed, we are not)', f && Math.abs(f.headYaw - 0.4) < 1e-3 && Math.abs(f.jawOpen - 0.52) < 0.01 && f.eyeBlinkLeft === 1 && !f.eyeBlinkRight && f.mouthSmileLeft > 0.3); const px = makeVmc()(oscBundle([['/VMC/Ext/Blend/Val', 'jawOpen', 0.6], ['/VMC/Ext/Blend/Val', 'EyeBlinkRight', 0.9], ['/VMC/Ext/Blend/Apply']])).face; ok('tracker: the 52 ARKit names pass as they are', px.jawOpen > 0.59 && px.eyeBlinkRight > 0.89);
      const see = seePacket({ open: 0.7, eyes: [1, 0.1], euler: [180, 20, 95] }), sf = readSee(see).face; ok('tracker: an OpenSeeFace packet of 1785 bytes gives mouth, lids and head', see.length === SEE && sf.jawOpen > 0.69 && sf.eyeBlinkRight < 0.05 && sf.eyeBlinkLeft > 0.9 && Math.abs(sf.headYaw - 0.349) < 0.01 && Math.abs(sf.headPitch) < 0.01 && Math.abs(sf.headRoll - 0.087) < 0.01);
      let n = 0, out = 0, r = 12345; const rand = k => { r = (r * 16807) % 2147483647; return r % k }; let threw = ''; for (const kind of ['vmc', 'openseeface']) { const tr = makeTracker(kind, 1), src = kind === 'vmc' ? pk : see; for (let i = 0; i < 6000; i++) { let b = Buffer.from(src); const how = i % 4; if (how === 0) b = b.subarray(0, rand(b.length)); else if (how === 1) for (let k = 0; k < 6; k++) b[rand(b.length)] = rand(256); else if (how === 2) b = Buffer.from(Array.from({ length: rand(300) }, () => rand(256))); else b = Buffer.concat([b, b.subarray(0, rand(60))]); try { const v = tr.feed(b); n++; if (v && !Object.values(v).every(x => Number.isFinite(x) && Math.abs(x) <= 1)) out++ } catch (e) { threw = e.message } } } ok('tracker: 12,000 broken, cut and random packets never throw and never give a value outside its range', !threw && n === 12000 && !out);
      let now = 0; const tr = makeTracker('vmc', 39539, () => now), st = () => tr.status(); const s0 = st(); now = 4; const s1 = st(); tr.feed(Buffer.from('hello there')); const s2 = st(); tr.feed(pk); const s3 = st(); now = 8; const s4 = st(); ok('tracker: plain words for waiting, no data, the wrong kind of data, a live face and a silent tracker', s0.state === 'waiting' && s1.state === 'silent' && /No data from a tracker yet.*39539/.test(s1.text) && s2.state === 'wrong' && /not VMC/.test(s2.text) && s3.state === 'live' && s4.state === 'silent' && /went silent/.test(s4.text)) }
    { const S = await startLive(['--page-port', '0', '--port', '0', '--track', 'vmc', '--size', '320x180', '--who', 'cobb'], () => { }), get = (p, o = {}) => new Promise(ok => { const q = http.request({ host: '127.0.0.1', port: S.port, path: p, ...o }, r => { let t = ''; r.on('data', d => { t += d }); r.on('end', () => ok({ code: r.statusCode, t })) }); q.on('error', e => ok({ code: 0, t: e.message })); q.end(o.body) }); try { const pg = await get('/'), ob = await get('/obs'), bad = await Promise.all([get('/', { headers: { host: 'evil.example' } }), get('/addons/../host3d.mjs'), get('/addons/..%2f..%2fhost3d.mjs'), get('/three/package.json'), get('/mouth', { method: 'POST', body: '{"w":[2],"level":9}' }), get('/centre', { method: 'POST', headers: { origin: 'http://evil.example' } }), get('/mouth', { method: 'POST', body: '{oops' })]);
      ok('live: the page has the microphone button, the OBS page is bare; other hosts, other folders and bad posts are refused', pg.code === 200 && /id="mic"/.test(pg.t) && ob.code === 200 && !/id="mic"/.test(ob.t) && !/https?:\/\/(?!127)/.test(pg.t) && bad.every(b => b.code >= 400) && S.port > 0); const twice = cli('live', '--page-port', String(S.port)), busy = cli('live', '--page-port', '0', '--track', 'vmc', '--port', String(S.udpPort)); ok('live: a port in use is told in one line, for the page and for the tracker', twice.code === 1 && /page port \d+ is already in use.*--page-port/.test(twice.out) && !twice.out.includes('\n') && busy.code === 1 && /UDP port \d+ is already in use.*--port/.test(busy.out) && !busy.out.includes('\n')) } finally { await S.close() } }
    ok('refused in one line: talk with one mouth file, an unknown tracker, a tracker port without a tracker', one(/--right-mouth is missing/, 'talk', '--out', dir, '--left-mouth', J('l.json', m)) && one(/--track must be/, 'live', '--track', 'kinect') && one(/give --track/, 'live', '--port', '5000'));
    // files
    for (const k of ['vrm0', 'vrm1', 'arkit', 'oculus', 'jaw', 'still', 'vrma']) fs.writeFileSync(F(k + (k === 'vrma' ? '.vrma' : /^vrm/.test(k) ? '.vrm' : '.glb')), fixture(k)); J('mouth.json', m);
    const i0 = cli('inspect', F('vrm0.vrm')).out, i1 = cli('inspect', F('vrm1.vrm')).out; ok('inspect: a VRM 0.x, its shapes, springs and licence, with warnings where the author forbids a film', /a VRM 0\.x/.test(i0) && /5 of the 5 VRM mouth shapes/.test(i0) && /2 spring chains/.test(i0) && /warning: only its author/.test(i0) && /warning: no commercial use/.test(i0) && /warning: credit is required/.test(i0)); ok('inspect: a VRM 1.0 open to everyone has no warnings', /a VRM 1\.0/.test(i1) && /everyone/.test(i1) && /feelings: happy angry sad surprised/.test(i1) && /feelings relaxed/.test(i1) && !/warning/.test(i1));
    ok('inspect: a GLB says which kind of mouth it found, or that it has none', /ARKit/.test(cli('inspect', F('arkit.glb')).out) && /Oculus/.test(cli('inspect', F('oculus.glb')).out) && /jaw bone only/.test(cli('inspect', F('jaw.glb')).out) && /missing: a mouth: no mouth shapes/.test(cli('inspect', F('still.glb')).out)); ok('inspect: a VRMA motion', /a VRMA motion, 2\.00 s, moving \d+ bones/.test(cli('inspect', F('vrma.vrma')).out));
    ok('bone names of Mixamo, Blender and Unreal are understood', () => { const t = l => readBones({ nodes: l.map(name => ({ name })) }).bones; const a = t(['mixamorig:Hips', 'mixamorig:Spine', 'mixamorig:Spine1', 'mixamorig:Head', 'mixamorig:LeftArm', 'mixamorig:LeftForeArm', 'mixamorig:LeftHand', 'mixamorig:LeftUpLeg', 'mixamorig:LeftLeg', 'mixamorig:LeftFoot', 'mixamorig:LeftHandIndex1']), b = t(['upper_arm.L', 'forearm.L', 'hand.L', 'thigh.R', 'shin.R', 'foot.R']), c = t(['pelvis', 'upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l', 'foot_l', 'index_01_l']); return a.leftUpperArm === 4 && a.leftLowerArm === 5 && a.leftUpperLeg === 7 && a.leftLowerLeg === 8 && a.leftIndexProximal === 10 && a.chest === 2 && b.leftUpperArm === 0 && b.rightLowerLeg === 4 && c.hips === 0 && c.leftLowerArm === 2 && c.leftLowerLeg === 5 && c.leftIndexProximal === 7 });
    ok('check: good files pass with one ok line', /^ok: mouth/m.test(cli('check', '--mouth', F('mouth.json'), '--who', F('vrm1.vrm'), '--clip', F('vrma.vrma')).out)); const gap = J('gap.json', { ...m, cues: [m.cues[0], ...m.cues.slice(2)] }); ok('check: a gap in the cues, a mouthless model, a bad look and a missing word are told plainly', one(/no gap/, 'check', '--mouth', gap) && one(/cannot speak/, 'check', '--who', F('still.glb')) && one(/look/, 'check', '--performance', J('p1.json', { version: 1, cues: [{ t: 1, look: [4, 0] }] })) && /note: cue 1 waits for the word/.test(cli('check', '--mouth', F('mouth.json'), '--performance', J('p2.json', { version: 1, cues: [{ word: 'zebra', pose: 'up' }] })).out));
    const r = cli('make', '--out', F('a b'), '--mouth', F('mouth.json'), '--who', 'juno', '--size', '320x180', '--set', 'room', '--seed', '5'), h = r.code === 0 ? fs.readFileSync(path.join(F('a b'), 'film.html'), 'utf8') : ''; ok('make: film.html with the film contract, three.js from disk, no network, clock or random', r.code === 0 && /window\.film = film/.test(h) && /three\.module\.js/.test(h) && !/https?:\/\//.test(h) && !/Math\.random|Date\.now/.test(h) && /render\.mjs/.test(r.out));
    cli('make', '--out', F('again'), '--mouth', F('mouth.json'), '--who', 'juno', '--size', '320x180', '--set', 'room', '--seed', '5'); ok('the same settings make the same page', h && h === fs.readFileSync(path.join(F('again'), 'film.html'), 'utf8'));
    const o = apply({ host: 'marlo', file: null, set: 'studio', framing: 'half', energy: 1, emotion: 'neutral' }, {}), ps = paramsOf(o), to = { host: 'cobb', set: 'stage', framing: 'full', energy: 0.4, emotion: 'sad', accent: '#112233' }; ok('params: 3 to 6 valid live settings, each changes the film; unknown ones are refused', validParams(ps) && ps.every(p => JSON.stringify(apply(o, { [p.name]: to[p.name] })) !== JSON.stringify(o)) && validParams(paramsOf(apply({ ...o, file: 'host.vrm', host: null }, {}))) && (() => { try { apply(o, { hat: 1 }); return false } catch { return true } })());
    ok('refused in one line: no --out, an unknown flag, set, framing, accent and host', one(/needs --out/, 'make') && one(/unknown flag --hat/, 'make', '--out', dir, '--hat', 'red') && one(/--set must be/, 'make', '--out', dir, '--set', 'moon') && one(/--framing must be/, 'make', '--out', dir, '--framing', 'wide') && one(/--accent must be/, 'make', '--out', dir, '--accent', 'red') && one(/--who must be/, 'make', '--out', dir, '--who', 'steve')); ok('refused in one line: a voice without its mouth, a model that is not one, a missing file, an unknown command', one(/--mouth mouth\.json/, 'make', '--out', dir, '--voice', me) && (fs.writeFileSync(F('fake.vrm'), 'hello there, not a model'), one(/binary glTF/, 'make', '--out', dir, '--who', F('fake.vrm'))) && one(/file not found/, 'inspect', F('none.vrm')) && one(/unknown command dance/, 'dance'));
    const py = cli('blender', F('vrm1.vrm'), '--out', F('rig.py')), ps1 = py.code === 0 ? fs.readFileSync(F('rig.py'), 'utf8') : ''; ok('blender: rig.py names this VRM\'s own bones and keeps the MIT notice; a GLB is refused', /\["upper_arm\.L", "J_leftUpperArm"\]/.test(ps1) && /Copyright \(c\) 2022 Nanoskript/.test(ps1) && /rigify_generate/.test(ps1) && one(/needs a VRM/, 'blender', F('jaw.glb'), '--out', F('x.py')));
    { const tries = process.platform === 'win32' ? ['python', 'py', 'python3'] : ['python3', 'python'], q = tries.reduce((r, exe) => r && r.status !== null && !/not found|Microsoft Store/i.test(r.stderr || '') ? r : spawnSync(exe, ['-I', '-c', 'import ast,sys; ast.parse(open(sys.argv[1], encoding="utf-8").read()); print("fine")', F('rig.py')], { encoding: 'utf8' }), null); if (q.status === null || /not found|Microsoft Store/i.test(q.stderr || '')) skip('the syntax of the Blender script (no python)'); else ok('blender: rig.py is valid Python', /fine/.test(q.stdout)) }
    const { findBrowser, open, fileUrl } = await import('./browser.mjs'); const seen = findBrowser() && findThree(); if (!seen) skip(`everything in a browser: the pictures, every gesture inside the frame, the live page (no ${findBrowser() ? 'three.js' : 'browser'})`); else {
      const film = async (name, args, fn) => { const q = cli('make', '--out', F('f ' + name), '--mouth', F('mouth.json'), '--size', '256x256', ...args); if (q.code) return ok(`browser: ${name} (${q.out.split('\n')[0]})`, false); let b; try { b = await open(fileUrl(path.join(F('f ' + name), 'film.html')), 256, 256); await fn(b, async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() }) } catch (e) { ok(`browser: ${name} (${String(e.message).split('\n')[0].slice(0, 200)})`, false) } finally { if (b) await b.close() } };
      await film('a built-in host', ['--who', 'juno', '--framing', 'bust'], async (b, shot) => { const a1 = await shot(1.5), a2 = await shot(3.2), a3 = await shot(1.5), a4 = await shot(3.2); ok('browser: the same picture for the same t after a jump back and forth, and it moves', a1.equals(a3) && a2.equals(a4) && !a1.equals(a2) && !b.errors.length); await b.run('film.set({ host: "marlo", set: "stage", framing: "half", energy: 0.5 }).then(paint)'); const s = await b.shot(); ok('browser: film.set changes host, set and framing', !s.equals(a4) && !b.errors.length) });
      for (const [k, mode] of [['vrm0.vrm', 'vrm'], ['vrm1.vrm', 'vrm'], ['arkit.glb', 'arkit'], ['oculus.glb', 'oculus'], ['jaw.glb', 'jaw']]) await film(k, ['--who', F(k), '--framing', 'half', '--set', 'none', ...(k === 'vrm1.vrm' ? ['--clip', F('vrma.vrma')] : [])], async (b, shot) => { const a1 = await shot(1.5), a2 = await shot(2.4), a3 = await shot(1.5), f = await b.run('film.found'); ok(`browser: ${k} speaks through its ${mode} mouth${k === 'vrm1.vrm' ? ', over a VRMA clip' : ''}, the same after a jump back`, f.mode === mode && f.arms && (mode !== 'vrm' || f.springs >= 6) && a1.equals(a3) && !a1.equals(a2) && !b.errors.length) });
    }
    if (seen) { // every pose, each hand leading, at three shapes and three framings
      const all = POSES.filter(p => p !== 'rest'), cues = all.flatMap((pose, i) => [{ t: 1 + i * 3, pose, hand: 'right' }, { t: 2.5 + i * 3, pose, hand: 'left' }]), long = 2.5 + all.length * 3; J('still.json', { version: 1, seconds: long, source: 'sound', cues: [{ start: 0, end: long, shape: 'X' }] }); J('poses.json', { version: 1, cues });
      const bad = []; let n = 0; for (const who of ['marlo', F('vrm1.vrm'), F('vrm0.vrm')]) { const out = F('g ' + path.basename(who)), q = cli('make', '--out', out, '--mouth', F('still.json'), '--performance', F('poses.json'), '--who', who, '--size', '128x128', '--set', 'none'); if (q.code) { bad.push(q.out.split('\n')[0]); continue } let b; try { b = await open(fileUrl(path.join(out, 'film.html')), 128, 128);
        for (const host of who === 'marlo' ? CAST : ['']) { if (host && host !== 'marlo') await b.run(`film.set({ host: '${host}' }).then(() => 1)`); for (const framing of ['bust', 'half', 'full']) for (const [name, a] of [['9:16', 9 / 16], ['1:1', 1], ['16:9', 16 / 9]]) { const r = await b.run(`film.ready.then(() => { const o = []; let n = 0; for (let t = 0; t < film.seconds; t += 0.08) for (const [part, x, y] of film.hands(t, '${framing}', ${a})) { n++; if (y > -1 && (Math.abs(x) > (/Elbow/.test(part) ? 1 : 0.92) || (!/Elbow/.test(part) && y > 1))) o.push([t.toFixed(2), part, x.toFixed(2), y.toFixed(2)]) } return { n, o } })`); n += r.n; if (r.o.length) { const w = r.o.sort((p, q) => Math.abs(q[2]) - Math.abs(p[2]))[0], c = cues.filter(c => c.t <= +w[0]).pop(); bad.push(`${host || path.basename(who)} ${framing} ${name}: ${c ? c.pose : 'start'} ${w.join(' ')} (${r.o.length})`) } } } } catch (e) { bad.push(String(e.message).split('\n')[0].slice(0, 160)) } finally { if (b) await b.close() } }
      ok(`every gesture, either hand, stays inside the frame with a 4% margin: 9:16, 1:1 and 16:9, bust, half and full, the four hosts and a VRM of each version${bad.length ? ': ' + bad.join('; ') : ''}`, !bad.length && n > 160000);
      // both seats of a talk, wide and alone, over every gesture of both at once
      const bt = []; let nt = 0; J('poses2.json', { version: 1, cues: cues.map(c => ({ ...c, hand: c.hand === 'left' ? 'right' : 'left' })) }); for (const [l, r] of [['marlo', 'juno'], ['cobb', 'dot'], [F('vrm1.vrm'), 'marlo']]) { const out = F('t ' + path.basename(l)), q = cli('talk', '--out', out, '--left', l, '--right', r, '--left-mouth', F('still.json'), '--right-mouth', F('still.json'), '--left-performance', F('poses.json'), '--right-performance', F('poses2.json'), '--size', '128x128', '--set', 'none'); if (q.code) { bt.push(q.out.split('\n')[0]); continue } let b; try { b = await open(fileUrl(path.join(out, 'film.html')), 128, 128);
        for (const framing of ['bust', 'half', 'full']) for (const [name, a] of [['9:16', 9 / 16], ['1:1', 1], ['16:9', 16 / 9]]) { const r = await b.run(`film.ready.then(() => { const o = []; let n = 0; for (let t = 0; t < film.seconds; t += 0.12) for (const [part, x, y, i, shot] of film.hands(t, '${framing}', ${a})) { if (part === 'Head') { if (Math.abs(x) > 0.86 || (shot === 'wide' && (i ? x < 0.08 : x > -0.08)) || (shot !== 'wide' && (i ? x < -0.02 : x > 0.02))) o.push([t.toFixed(2), i, shot, part, x.toFixed(2), y.toFixed(2)]); continue } n++; if (y > -1 && (Math.abs(x) > (/Elbow/.test(part) ? 1 : 0.92) || (shot === 'wide' && (i ? x < -0.2 : x > 0.2)) || (!/Elbow/.test(part) && y > 1))) o.push([t.toFixed(2), i, shot, part, x.toFixed(2), y.toFixed(2)]) } return { n, o } })`); nt += r.n; if (r.o.length) { const w = r.o.sort((p, q) => Math.abs(q[4]) - Math.abs(p[4]))[0], c = cues.filter(c => c.t <= +w[0]).pop(); bt.push(`${path.basename(l)} ${framing} ${name}: ${c ? c.pose : 'start'} ${w.join(' ')} (${r.o.length})`) } } } catch (e) { bt.push(String(e.message).split('\n')[0].slice(0, 160)) } finally { if (b) await b.close() } }
      ok(`talk: every gesture of both seats, wide and alone, stays inside the frame with a 4% margin and off the partner; left stays left and right stays right: 9:16, 1:1, 16:9, bust, half, full${bt.length ? ': ' + bt.join('; ') : ''}`, !bt.length && nt > 150000) }
    if (seen) {
      { const q = cli('talk', '--out', F('two'), '--size', '256x144', '--left', 'cobb', '--right', 'juno'); let b; try { b = await open(fileUrl(path.join(F('two'), 'film.html')), 256, 144); const at = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() }, S = await b.run('film.shots'), cut = S.find(c => c.shot !== 'wide'), a1 = await at(cut.t + 0.5), s1 = await b.run('film.shot'), a2 = await at(0.3), a3 = await at(cut.t + 0.5), e = b.errors.length; await b.run('film.set({ cuts: "no" }).then(paint)'); const s2 = await b.run('film.shot'); ok('browser: two hosts, a cut to the speaker, the same picture after a jump back, and cuts "no" keeps it wide', q.code === 0 && s1 === cut.shot && s2 === 'wide' && a1.equals(a3) && !a1.equals(a2) && !e && !b.errors.length) } catch (e) { ok(`browser: talk (${String(e.message).split('\n')[0].slice(0, 200)})`, false) } finally { if (b) await b.close() } }
      { const S = await startLive(['--page-port', '0', '--port', '0', '--track', 'openseeface', '--size', '256x256', '--who', 'dot'], () => { }), udp = dgram.createSocket('udp4'); let b, timer; try { b = await open(S.url + 'obs', 256, 256); const pause = ms => new Promise(r => setTimeout(r, ms)), until = async (js, ms) => { for (let i = 0; i < ms / 100; i++) { if (await b.run(js)) return true; await pause(100) } return false }, lives = await until('film.state.frames > 5', 20000), clear = await b.run(`(() => { const g = document.getElementById('c').getContext('webgl2'), p = new Uint8Array(4), q = new Uint8Array(4); g.readPixels(3, 250, 1, 1, g.RGBA, g.UNSIGNED_BYTE, p); g.readPixels(128, 128, 1, 1, g.RGBA, g.UNSIGNED_BYTE, q); return [p[3], q[3]] })()`);
          let k = 0; timer = setInterval(() => { udp.send(k++ % 5 ? seePacket({ open: 0.9, euler: [180, 25, 90] }) : Buffer.from('rubbish'), S.udpPort, '127.0.0.1') }, 30); const face = await until('film.state.face === 1', 20000), st = await until('film.status && film.status.state === "live"', 5000); clearInterval(timer); const gone = await until('film.state.face === 0', 20000); await new Promise(r => { const q = http.request({ host: '127.0.0.1', port: S.port, path: '/mouth', method: 'POST' }, r); q.end(JSON.stringify({ w: [0, 0, 0, 1, 0, 0, 0, 0, 0], level: 0.9 })) }); const lips = await until('film.state.lips || film.plan.mouth.at().jaw > 0.1', 5000);
          ok('browser: the live page runs, see-through round the host; a tracker on UDP moves the face through broken packets, the host goes on by itself when it stops, and the microphone page reaches the OBS page', lives && clear[0] === 0 && clear[1] === 255 && face && st && gone && lips && S.counts.bad > 0 && !b.errors.length) } catch (e) { ok(`browser: live (${String(e.message).split('\n')[0].slice(0, 200)})`, false) } finally { clearInterval(timer); udp.close(); if (b) await b.close(); await S.close() } }
      { // a skill kept in a folder with an apostrophe and a space
        const home = path.join(F("O'Brien's skill"), 'scripts'), three = threePath(), rel = path.relative(skill, three); let b; try { if (rel.startsWith('..') || path.isAbsolute(rel)) skip("a skill folder with an apostrophe (three.js is outside the skill)"); else { fs.mkdirSync(home, { recursive: true }); for (const f of fs.readdirSync(here)) if (/\.m?js$/.test(f)) fs.copyFileSync(path.join(here, f), path.join(home, f)); fs.cpSync(ADDONS, path.join(home, '..', 'vendor', 'three-addons'), { recursive: true }); const to = path.join(home, '..', path.dirname(rel)); fs.mkdirSync(to, { recursive: true }); for (const f of fs.readdirSync(path.dirname(three))) if (/\.js$/.test(f)) fs.copyFileSync(path.join(path.dirname(three), f), path.join(to, f)); for (const f of ['package.json']) if (fs.existsSync(path.join(skill, f))) fs.copyFileSync(path.join(skill, f), path.join(home, '..', f));
          const q = spawnSync(process.execPath, [path.join(home, 'host3d.mjs'), 'make', '--out', F("O'Brien's film"), '--size', '128x128'], { encoding: 'utf8' }), line = (q.stdout.match(/render: node "([^"]+)"/) || [])[1]; b = await open(fileUrl(path.join(F("O'Brien's film"), 'film.html')), 128, 128); await b.run('Promise.resolve(film.draw(1)).then(paint)'); ok("a skill folder called O'Brien's skill: the page opens from it, and the render command has its path in quotes", q.status === 0 && line && ((p, r) => { try { return fs.realpathSync(p) === fs.realpathSync(r) } catch { return path.resolve(p) === r } })(line, path.join(home, 'render.mjs')) && !b.errors.length ? true : (console.error('  apostrophe test saw: status ' + q.status + ', render path ' + line + ', expected ' + path.join(home, 'render.mjs') + ', page errors ' + (b.errors || []).slice(0, 2).join(' | ') + (q.stderr ? ', stderr ' + q.stderr.trim().slice(0, 200) : '')), false)) } } catch (e) { ok(`a skill folder with an apostrophe (${String(e.message).split('\n')[0].slice(0, 200)})`, false) } finally { if (b) await b.close() } } }
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  if (bad) throw new Refuse(`self-test: ${bad} failed, ${pass} passed`); return left.length ? `host3d self-test: ${pass} passed, but SKIPPED: ${left.join('; ')}` : `host3d self-test: all ${pass} passed`;
}
async function main(argv) {
  const [cmd, ...rest] = argv; if (cmd === 'make') return make(rest); if (cmd === 'talk') return talk(rest); if (cmd === 'live') return live(rest); if (cmd === 'check') return check(rest); if (cmd === 'blender') return blender(rest);
  if (cmd === 'inspect') { const a = parseFlags(rest, []); if (a._.length !== 1) fail('inspect needs one file: node scripts/host3d.mjs inspect <file.vrm|file.glb>'); return inspect(a._[0]) }
  if (cmd === 'test') { if (rest.length) fail('test takes nothing more'); return selfTest() } fail(`${cmd ? 'unknown command ' + cmd : 'no command'}: use make --out <folder> [--mouth mouth.json] [--who marlo|juno|cobb|dot|file], talk --left <who> --right <who> --out <folder>, live, inspect <file>, check, blender <file.vrm> --out rig.py, or test`);
}
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { console.log(await main(process.argv.slice(2))) } catch (e) { console.error(e instanceof Refuse ? 'host3d: ' + e.message : 'host3d: ' + (e && e.message || e)); if (process.env.STYLE_DEBUG) console.error(e); process.exit(1) }
}
