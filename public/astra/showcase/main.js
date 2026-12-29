/**
 * ASTRA Chamber — wiring.
 *
 * One number drives the room: `progress`, the horizontal scroll position in
 * stations (0 … N−1). The camera orbits the room's axis with it, so a
 * sideways swipe, a trackpad, a wheel, an arrow key, a hard device tilt or a
 * spoken "take me to the debate room" all travel the same circle. Device
 * orientation and finger or pointer position add a smaller look offset on
 * top — the parallax that makes the holograms read as solid.
 *
 * @module astra/showcase/main
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STEP, buildRoom } from './room.js';
import { draw } from './screens.js';
import { AGONISTS, PLATES, READINGS, SITES, STATIONS, sppsYield } from './sections.js';
import { buildCards, el } from './cards.js';
import { buildWingCards } from './cards2.js';
import { buildCourtCards } from './cards3.js';
import { buildTheatreCard } from './cards4.js';
import './screens2.js';
import './screens3.js';
import './screens4.js';
import { buildVaultCard } from './vault.js';
import { buildScene } from './scenes.js';
import { judge } from './judge.js';
import { courtroom } from './courtroom3d.js';
import { BlackLab, CUSTODIAN } from './lab.js';
import './screens5.js';
import { FaceScanner } from './scan.js';
import { DermalLab } from './dermlab.js';
import './screens6.js';
import './screens7.js';
import { HollywoodRoom, buildHollywoodCard } from './hollywood.js';
import { Ears, Voice, answer, arrivalLine, getLang, line, setLang, speakable, understand } from './colin.js';
import { LANGS } from './i18n.js';
import { engines, translate } from './hub.js';
import { fetchBriefing } from './briefing.js';
import { ARLab } from './arlab.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(max-width: 820px)').matches || /Mobi|Android|iPhone|iPad/.test(navigator.userAgent);
const indexOf = (id) => STATIONS.findIndex((s) => s.id === id);

/* ------------------------------------------------------------ shared state */

const state = {
  speed: reduced ? 0.25 : 1,
  lookX: 0,
  lookY: 0,
  speak: 0,
  compound: READINGS[0].id,
  highlight: new THREE.Color(READINGS[0].band.accent),
  agonist: AGONISTS[2],
  agonistPinned: false,
  p: 0.995,
  length: 39,
  yield: sppsYield(0.995, 39).yield,
  site: SITES[0].id,
  receptorPhase: 0,
  mapSelected: null,
  debate: { speaker: 0 },
  myth: { level: 'idle', at: -10 },
  studyTier: null,
  studyPeptide: null,
  studyPicked: null,
  pk: { drug: 'semaglutide', interval: 168, miss: false },
  scanSystem: null,
  globeCompound: 'semaglutide',
  globeBanned: false,
  roast: null,
  roastLine: -1,
  court: null,
  futurePicked: null,
  hub: { from: 'en', to: 'es', at: -10, history: [], glossary: 'ja' },
  hubEngine: engines().translator,
  vault: { phase: 'locked', signature: null, print: false, granted: false, codename: null },
  lab: { open: false, panel: 0, focus: null, lookX: 0, lookY: 0, decay: null },
  derm: { open: false, scanning: false, entered: false, via: null, confidence: null },
  mol: { id: 'semaglutide', mode: 'sticks', scheme: 'element', pick: null, spin: true },
  holly: { open: false, print: false, pain: null, painText: '', entered: false, doing: [], plan: null },
};

const look = { x: 0, y: 0, source: 'pointer' };
const motion = { enabled: false, steer: false, live: false, beta0: null, gamma0: null, beta: 0, gamma: 0, held: 0, armed: true };
const clock = new THREE.Clock();

/* ------------------------------------------------------------- the plates */

// The photographs are big (2352 × 1008 decodes to ~9.5 MB each). They are
// loaded only for stations near the visitor, shrunk on a phone, and let go
// again when the visitor walks on — a phone browser has little memory to spare.
const plates = {};
const PLATE_MAX = phone ? 1024 : 2400;
/** Stations apart, the short way round the circle. */
const ringDistance = (a, b) => { const d = Math.abs(a - b); return Math.min(d, STATIONS.length - d); };

function plateFor(id) {
  if (!id) return null;
  let entry = plates[id];
  if (!entry) {
    entry = { img: null };
    plates[id] = entry;
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      if (plates[id] !== entry) return;
      if (image.naturalWidth > PLATE_MAX) {
        const c = document.createElement('canvas');
        c.width = PLATE_MAX;
        c.height = Math.round((image.naturalHeight * PLATE_MAX) / image.naturalWidth);
        c.getContext('2d').drawImage(image, 0, 0, c.width, c.height);
        image.src = '';
        entry.img = c;
      } else entry.img = image;
      if (ready) STATIONS.forEach((s, i) => { if (s.plate === id) drawScreen(i, clock.elapsedTime); });
    };
    image.src = PLATES[id];
  }
  return entry.img;
}

/** Keep photographs (screens and card headers) only around the current station. */
function managePlates() {
  const near = new Set(STATIONS.filter((s, i) => s.plate && ringDistance(i, current) <= 2).map((s) => s.plate));
  for (const id of Object.keys(plates)) if (!near.has(id)) delete plates[id];
  document.querySelectorAll('.sec').forEach((sec, i) => {
    for (const header of sec.querySelectorAll('.card [data-src]')) {
      const want = ringDistance(i, current) <= 1 ? `url("${header.dataset.src}")` : 'none';
      if (header.style.backgroundImage !== want) header.style.backgroundImage = want;
    }
  });
}

/* ----------------------------------------------------------------- Colin */

const voice = new Voice({ onLevel: (level) => { state.speak = level; } });
const ears = new Ears();
const desk = { open: false, narrate: true, touring: false, lastArrival: -1 };

function say(text, style) {
  showCaption(text);
  return voice.say(text, style);
}

function stopTalking() {
  desk.touring = false;
  voice.stop();
}

/* ------------------------------------------------------------- the cards */

let api = {};
const scenes = {};

function buildStations() {
  const hooks = { go, say, stop: stopTalking, now: () => clock.elapsedTime, index: indexOf, listen: (langId) => ears.listen(langId) };
  const built = buildCards(state, hooks);
  api = built.api;
  const wing = buildWingCards(state, { ...hooks, api });
  const court = buildCourtCards(state, { ...hooks, api });
  Object.assign(built.cards, wing, court);
  built.cards.classified = () => buildVaultCard(state, {
    say: (text) => say(text, CUSTODIAN), go, index: indexOf, now: () => clock.elapsedTime, reduced,
    openLab: () => blackLab.open(),
  });
  built.cards.theatre = () => buildTheatreCard(state, {
    ...hooks,
    api,
    stage: () => room?.stations[indexOf('theatre')]?.holo.stage || null,
    closer: () => setCloser(true),
  });
  built.cards.hollywood = () => buildHollywoodCard(state, { say, reduced, openRoom: () => openHollywood() });
  built.cards.dermal = () => [el('div', { class: 'derm-entry' }, [
    el('button', { class: 'btn-derm', type: 'button', text: '◉ Face scan to enter', onclick: () => openDermScan() }),
    el('p', { class: 'derm-note', text: 'Works with the front camera on iPhone, Android or a laptop. Analysed on this device; nothing is recorded or sent. No camera? There is a questionnaire door.' }),
  ])];
  const track = $('track');
  const dots = $('dots');
  STATIONS.forEach((station, i) => {
    // Five stations have a living picture in place of the plain header.
    const scene = station.plate ? buildScene(station.id, { state, api, hooks, src: PLATES[station.plate] }) : null;
    if (scene) scenes[i] = scene;
    const card = el('article', { class: 'card', 'aria-labelledby': `t-${station.id}` }, [
      station.id === 'arena' ? judgeCam() : scene ? scene.node : station.plate ? el('div', { class: 'card-plate', 'data-src': PLATES[station.plate], 'aria-hidden': 'true' }) : null,
      el('p', { class: 'kicker', text: `${String(i).padStart(2, '0')} · ${station.kicker}` }),
      el('h2', { id: `t-${station.id}`, text: station.title }),
      el('p', { text: station.body }),
      ...(built.cards[station.id] ? built.cards[station.id]() : []),
      station.facts.length ? el('ul', { class: 'facts' }, station.facts.map((f) => el('li', { text: f }))) : null,
      station.cite ? el('p', { class: 'cite', text: station.cite }) : null,
    ]);
    track.append(el('section', { class: 'sec', id: station.id, 'data-index': String(i), 'aria-label': station.title }, [card]));
    dots.append(el('button', { class: 'dot', type: 'button', 'aria-label': station.title, title: station.title, onclick: () => go(i) }));
  });
}

/** The courtroom card's header: the live 3D court, with the judge cam inset. */
function judgeCam() {
  return courtroom.element({ onTap: () => api.courtOrder?.() });
}

/* ------------------------------------------------------------- the stage */

let renderer;
let composer;
let film;
let camera;
let room;
const canvases = [];
let ready = false;

function initStage() {
  const canvas = $('stage');
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !phone, powerPreference: 'high-performance' });
  } catch (error) {
    document.body.classList.add('no-webgl');
    return false;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, phone ? 1.25 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const size = phone ? [640, 360] : [1024, 576];
  for (let i = 0; i < STATIONS.length; i += 1) {
    const c = document.createElement('canvas');
    [c.width, c.height] = size;
    canvases.push(c);
  }
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4;
  room = buildRoom(scene, {
    envMap, ids: STATIONS.map((s) => s.id), canvases,
    reflectorSize: lowEnd ? 0 : phone ? 512 : 1024,
  });

  camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 70);
  camera.rotation.order = 'YXZ';
  camera.position.set(0, 2.2, 0);
  scene.add(camera);

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.5, 0.32, 0.92));
  composer.addPass(new OutputPass());
  // A last, quiet film pass: a little grain, a warm vignette and a breath of
  // colour separation at the corners, so the room reads as photographed
  // rather than rendered.
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAmount: { value: reduced ? 0.4 : 1 }, uRes: { value: new THREE.Vector2(1, 1) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uTime, uAmount; uniform vec2 uRes;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 d = vUv - 0.5;
        float r2 = dot(d, d);
        // Colour separation grows towards the corners, as a wide lens does.
        vec2 off = d * r2 * 0.012 * uAmount;
        vec3 c = vec3(texture2D(tDiffuse, vUv - off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + off).b);
        float grain = (hash(gl_FragCoord.xy + fract(uTime) * 91.7) - 0.5) * 0.035 * uAmount;
        c += grain * (0.4 + 0.6 * (1.0 - dot(c, vec3(0.33))));
        c *= 1.0 - smoothstep(0.18, 0.78, r2) * 0.42 * uAmount;   // vignette
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  film = composer.passes[composer.passes.length - 1];

  resize();
  addEventListener('resize', resize);
  STATIONS.forEach((s, i) => drawScreen(i, 0));
  // Repaint once each photograph arrives, so no wall is left bare.
  ready = true;
  return true;
}

function resize() {
  if (!renderer) return;
  const w = innerWidth;
  const h = innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = (h > w ? 66 : 52) - closer.k * 9;
  // Keep the hologram clear of the reading card: push the scene right on a
  // wide screen (the card is on the left) and up on a phone (it is below).
  if (w > 820) camera.setViewOffset(w, h, -Math.min(230, w * 0.13), 0, w, h);
  else camera.setViewOffset(w, h, 0, h * 0.17, w, h);
  camera.updateProjectionMatrix();
}

function drawScreen(i, t) {
  const c = canvases[i];
  const station = STATIONS[i];
  const live = station.id === 'arena' ? judge.currentVideo() : null;
  draw(station.id, c.getContext('2d'), c.width, c.height, t, state, live || (station.plate && ringDistance(i, current) <= 2 ? plateFor(station.plate) : null));
  room.stations[i].screenTexture.needsUpdate = true;
}

/* ------------------------------------------------------------ navigation */

const track = () => $('track');
let progress = 0;
let current = 0;
let yaw = 0;
// Where a programmatic scroll is heading, so quick repeated presses add up.
let target = 0;
let steering = 0;
let settleTimer = 0;

function go(index) {
  const i = clamp(index, 0, STATIONS.length - 1);
  target = i;
  steering = performance.now() + 1200;
  track().scrollTo({ left: i * track().clientWidth, behavior: reduced ? 'auto' : 'smooth' });
  // Some engines drop a smooth scroll issued while the page is still
  // settling; if it has not arrived, jump.
  setTimeout(() => { if (target === i && Math.abs(track().scrollLeft - i * track().clientWidth) > 4) jumpTo(i); }, 1600);
}

/** Move to a station instantly, bypassing smooth scrolling and snapping. */
function jumpTo(i) {
  const t = track();
  t.style.scrollBehavior = 'auto';
  t.scrollLeft = i * t.clientWidth;
  t.style.scrollBehavior = '';
  onScroll();
}

function onScroll() {
  const t = track();
  progress = t.scrollLeft / Math.max(1, t.clientWidth);
  const nearest = clamp(Math.round(progress), 0, STATIONS.length - 1);
  if (performance.now() > steering) target = nearest;
  if (nearest !== current) {
    current = nearest;
    markActive();
  }
  // Announce a station once the scroll has settled on it.
  clearTimeout(settleTimer);
  settleTimer = setTimeout(arrived, 450);
}

function arrived() {
  if (Math.abs(progress - current) > 0.05) return;
  if (desk.lastArrival === current) return;
  desk.lastArrival = current;
  if (state.lab.open || state.derm.open || state.holly.open) return;
  if (desk.narrate && !desk.touring && voice.enabled && $('gate').classList.contains('gone')) say(arrivalLine(current), styleFor(current));
}

/** The custodian whispers at the classified door; everywhere else, the receptionist. */
const styleFor = (i) => (STATIONS[i]?.id === 'classified' ? CUSTODIAN : undefined);

function markActive() {
  managePlates();
  // Tell the station it has a visitor, so its hologram builds itself.
  if (room) room.stations[current].arriveAt = clock.elapsedTime;
  // The judge's clips load only at or beside the courtroom.
  judge.setActive(ringDistance(indexOf('arena'), current) <= 1);
  courtroom.setActive(current === indexOf('arena'));
  document.querySelectorAll('.sec').forEach((sec, i) => sec.classList.toggle('active', i === current));
  document.querySelectorAll('.dot').forEach((dot, i) => { dot.classList.toggle('on', i === current); dot.setAttribute('aria-current', i === current ? 'step' : 'false'); });
  $('prev').disabled = current === 0;
  $('next').disabled = current === STATIONS.length - 1;
  const id = STATIONS[current].id;
  if (location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`);
}

/** Vertical wheels and trackpads step one station per gesture. */
let wheelLock = 0;
let wheelAccum = 0;
function onWheel(event) {
  const scroller = event.target.closest('.card, .desk-log, .study-list, pre, textarea');
  if (scroller && scroller.scrollHeight > scroller.clientHeight) return;
  if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
  event.preventDefault();
  const now = performance.now();
  if (now < wheelLock) return;
  wheelAccum += event.deltaY;
  if (Math.abs(wheelAccum) > 40) {
    go(target + Math.sign(wheelAccum));
    wheelAccum = 0;
    wheelLock = now + 650;
  }
}

/* ---------------------------------------------------------------- motion */

function onPointer(x, y) {
  if (motion.enabled && motion.live) return;
  look.x = clamp((x / innerWidth - 0.5) * 2, -1, 1);
  look.y = clamp((y / innerHeight - 0.5) * 2, -1, 1);
  look.source = 'pointer';
}

function onOrientation(event) {
  if (event.beta == null || event.gamma == null) return;
  motion.live = true;
  const angle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  let x = event.gamma;
  let y = event.beta;
  if (angle === 90) { x = event.beta; y = -event.gamma; }
  else if (angle === -90 || angle === 270) { x = -event.beta; y = event.gamma; }
  if (motion.beta0 === null) { motion.gamma0 = x; motion.beta0 = y; }
  motion.gamma = x - motion.gamma0;
  motion.beta = y - motion.beta0;
  look.x = clamp(motion.gamma / 22, -1, 1);
  look.y = clamp(motion.beta / 22, -1, 1);
  look.source = 'tilt';
}

async function enableMotion() {
  const Orientation = window.DeviceOrientationEvent;
  if (!Orientation) return false;
  try {
    if (typeof Orientation.requestPermission === 'function') {
      const answerGiven = await Orientation.requestPermission();
      if (answerGiven !== 'granted') return false;
    }
  } catch (error) {
    return false;
  }
  motion.enabled = true;
  motion.beta0 = null;
  addEventListener('deviceorientation', onOrientation);
  return true;
}

function disableMotion() {
  motion.enabled = false;
  motion.live = false;
  removeEventListener('deviceorientation', onOrientation);
}

function setMotionButton() {
  $('btn-motion').setAttribute('aria-pressed', String(motion.enabled));
  $('btn-motion').textContent = motion.enabled ? 'Motion on' : 'Motion';
}

function steer(dt) {
  if (!motion.steer) return;
  const x = look.x;
  if (Math.abs(x) < 0.4) { motion.armed = true; motion.held = 0; return; }
  if (!motion.armed || Math.abs(x) < 0.85) { motion.held = 0; return; }
  motion.held += dt;
  if (motion.held > 0.7) {
    go(target + Math.sign(x));
    motion.armed = false;
    motion.held = 0;
  }
}

/* ------------------------------------------------------------------ desk */

let captionTimer = 0;
function showCaption(text) {
  const caption = $('caption');
  caption.textContent = text;
  caption.classList.add('on');
  clearTimeout(captionTimer);
  captionTimer = setTimeout(() => caption.classList.remove('on'), Math.min(14000, 2500 + text.length * 55));
}

function log(who, text, extra) {
  const entry = el('div', { class: `msg ${who}` }, [el('p', { text, dir: 'auto' }), extra || null]);
  $('desk-log').append(entry);
  $('desk-log').scrollTop = $('desk-log').scrollHeight;
}

/** A guided tour: Colin introduces each station, then walks on. */
async function tour() {
  desk.touring = true;
  log('colin', line('tourStart'));
  await say(line('tourStart'));
  for (let i = 0; i < STATIONS.length && desk.touring; i += 1) {
    go(i);
    desk.lastArrival = i;
    await new Promise((r) => setTimeout(r, reduced ? 200 : 1400));
    if (!desk.touring) break;
    const line = arrivalLine(i);
    const started = performance.now();
    await say(line, styleFor(i));
    // If speech was off or failed instantly, give people time to read instead.
    const reading = 1500 + line.length * 45;
    const spent = performance.now() - started;
    if (spent < reading * 0.5) await new Promise((r) => setTimeout(r, reading - spent));
  }
  if (desk.touring) await say(line('tourEnd'));
  desk.touring = false;
}

/** Handle anything said or typed to Colin. */
async function handle(text) {
  const said = String(text || '').trim();
  if (!said) return;
  log('you', said);
  const intent = understand(said);
  const reply = async (line, extra) => { log('colin', line, extra); await say(line); };
  switch (intent.kind) {
    case 'tour': return tour();
    case 'stop': stopTalking(); return log('colin', line('quiet'));
    case 'step': go(target + intent.by); return reply(intent.by > 0 ? line('onward') : line('back'));
    case 'briefing': return briefing();
    case 'ar': return openAR();
    case 'roast': api.roast?.(intent.caption); return log('colin', line('roastIntro'));
    case 'globe': api.globe?.(intent.subjects[0].id); return reply(arrivalLine(indexOf('globe')));
    case 'reply': return reply(intent.reply);
    case 'translate': api.translate?.(intent.text, intent.target); return reply(arrivalLine(indexOf('translate')));
    case 'trial': api.arena?.(intent.claim); return log('colin', line('courtOrder'));
    case 'go': {
      const i = indexOf(intent.station);
      go(i);
      desk.lastArrival = i;
      if (intent.station === 'map' && intent.subjects?.[0]) api.map?.(intent.subjects[0].id);
      return reply(arrivalLine(i));
    }
    case 'compare': {
      const [a, b] = intent.subjects;
      api.compare?.(a.id, b.id);
      const v = state.compareResult?.verdict;
      return reply(line('compare', v ? v.headline : ''));
    }
    case 'debate': api.debate?.(intent.subjects[0].id); return reply(line('debate', intent.subjects[0].name));
    case 'studio': api.studio?.(intent.subjects[0].id); return reply(line('studio', intent.subjects[0].name));
    case 'myth': {
      const result = api.myth?.(intent.claim);
      if (!result || !result.ok) return reply(line('mythNeedMore'));
      const lead = line('mythLead')[result.verdict.level] || '';
      return reply(`${lead} ${result.verdict.headline}`);
    }
    default: {
      const a = answer(said);
      const sources = a.sources.length ? el('p', { class: 'sources', text: `Sources: ${a.sources.slice(0, 3).map((s) => s.title || s.name || s.id).join(' · ')}` }) : null;
      // In another language, translate the library's English answer on the
      // device where the browser can — and say that it was translated.
      const lang = getLang();
      if (lang !== 'en' && a.english && engines().translator) {
        const t = await translate(a.english, 'en', lang, { quick: true });
        if (t.engine === 'on-device AI' && t.text) {
          const original = el('details', {}, [el('summary', { text: `English original · translated on this device in ${t.ms.toFixed(0)} ms` }), el('p', { text: a.english })]);
          log('colin', `${a.opener} ${t.text}\n\n${line('corpusTranslated')}`, el('div', {}, [original, sources]));
          return say(`${a.opener} ${speakable(t.text, 3)}`);
        }
      }
      log('colin', a.full, sources);
      return say(a.spoken);
    }
  }
}

/** Colin's weekly research briefing: live radar, or the library when offline. */
async function briefing() {
  log('colin', line('briefingIntro'));
  await say(line('briefingIntro'));
  const { live, items } = await fetchBriefing({ limit: 5 });
  if (!live) { log('colin', line('briefingOffline')); await say(line('briefingOffline')); }
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const text = line('briefingItem', i + 1, item.title, item.year);
    const link = item.url ? el('a', { href: item.url, target: '_blank', rel: 'noopener', text: 'Open ↗' }) : null;
    log('colin', `${text}${item.peptide ? ` (${item.peptide})` : ''}`, link);
    await say(text);
  }
  log('colin', line('briefingOutro'));
  await say(line('briefingOutro'));
}

const arLab = new ARLab({ state, onSay: () => say(line('arIntro')) });

// The Black Lab, behind the classified station's vault door.
const blackLab = new BlackLab({
  state, say, stop: stopTalking, reduced,
  onClose: () => { desk.lastArrival = current; setTimeout(() => say(line('labWipe'), CUSTODIAN), 300); },
});
// COLIN Dermal Technologies: the face scan at the door, then the room.
const dermLab = new DermalLab({
  say, stop: stopTalking, reduced,
  onClose: () => { state.derm.open = false; desk.lastArrival = current; },
  onRescan: () => openDermScan(),
});
const scanner = new FaceScanner({
  say, reduced,
  onDone: ({ report, snapshot, photo, via }) => {
    Object.assign(state.derm, { scanning: false, entered: true, via, confidence: report?.quality.confidence || null });
    dermLab.open({ report, snapshot, photo, via });
  },
  onCancel: () => { Object.assign(state.derm, { open: false, scanning: false }); },
});
// The Hollywood Secret: the closed set behind the fingerprint.
const hollywoodRoom = new HollywoodRoom({
  state, say, stop: stopTalking, reduced,
  onClose: () => { desk.lastArrival = current; },
});
function openHollywood() {
  openDesk(false);
  stopTalking();
  hollywoodRoom.open();
}

function openDermScan() {
  openDesk(false);
  stopTalking();
  Object.assign(state.derm, { open: true, scanning: true });
  scanner.open();
}

function openAR() {
  openDesk(false);
  return arLab.open();
}

function openDesk(open = !desk.open) {
  desk.open = open;
  $('desk').classList.toggle('open', open);
  $('btn-colin').setAttribute('aria-expanded', String(open));
  if (open && !$('desk-log').childElementCount) {
    log('colin', line('deskIntro'));
  }
  if (open) setTimeout(() => $('desk-input').focus({ preventScroll: true }), 50);
}

function setupDesk() {
  $('btn-colin').addEventListener('click', () => openDesk());
  $('desk-close').addEventListener('click', () => openDesk(false));
  $('desk-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const value = $('desk-input').value;
    $('desk-input').value = '';
    handle(value);
  });
  for (const chip of document.querySelectorAll('.desk-quick button')) chip.addEventListener('click', () => handle(chip.dataset.say));
  const mic = $('desk-mic');
  if (!ears.supported) mic.hidden = true;
  mic.addEventListener('click', async () => {
    stopTalking();
    mic.classList.add('live');
    mic.setAttribute('aria-pressed', 'true');
    const heard = await ears.listen();
    mic.classList.remove('live');
    mic.setAttribute('aria-pressed', 'false');
    if (heard) handle(heard);
    else log('colin', line('micFail'));
  });
  const voiceBtn = $('desk-voice');
  const syncVoice = () => {
    voiceBtn.setAttribute('aria-pressed', String(voice.enabled));
    voiceBtn.textContent = voice.enabled ? line('ui').voiceOn : line('ui').voiceOff;
  };
  voiceBtn.addEventListener('click', () => { voice.enabled = !voice.enabled; if (!voice.enabled) voice.stop(); syncVoice(); });
  if (!voice.enabled) voiceBtn.disabled = true;
  syncVoice();
  const narrate = $('desk-narrate');
  narrate.addEventListener('click', () => { desk.narrate = !desk.narrate; narrate.setAttribute('aria-pressed', String(desk.narrate)); });
  const select = $('desk-voices');
  const fillVoices = () => {
    select.replaceChildren(...voice.voices.slice(0, 12).map((v, i) => el('option', { value: String(i), text: `${v.name} (${v.lang})` })));
    select.value = String(Math.max(0, voice.voices.indexOf(voice.voice)));
    select.disabled = !voice.voices.length;
  };
  fillVoices();
  voice.listeners.push(fillVoices);
  // The picker chooses the understudy: the device voice for anything unrecorded.
  select.addEventListener('change', () => { voice.voice = voice.voices[Number(select.value)] || voice.voice; say(line('voiceTest'), { studio: false }); });
  // Language: Colin's lines, voice and listening all follow it.
  const langSelect = $('desk-lang');
  langSelect.replaceChildren(...LANGS.map((l) => el('option', { value: l.id, text: l.label })));
  const applyLang = () => {
    const ui = line('ui');
    $('desk-input').placeholder = ui.placeholder;
    $('desk-narrate').textContent = ui.narrate;
    $('desk-brief').textContent = ui.briefing;
    $('desk-fine-text').textContent = ui.fine;
    $('desk-role').textContent = ui.role;
    document.querySelectorAll('.desk-quick button').forEach((b, i) => { b.textContent = ui.chipLabels[i]; b.dataset.say = ui.chips[i]; });
    syncVoice();
  };
  langSelect.addEventListener('change', () => {
    setLang(langSelect.value);
    $('desk').setAttribute('lang', langSelect.value);
    voice.load();
    applyLang();
    const intro = line('deskIntro');
    log('colin', intro);
    say(intro);
  });
  applyLang();
  $('desk-brief').addEventListener('click', () => handle(line('ui').chips[4]));
  $('desk-ar').addEventListener('click', () => openAR());
}

/* ------------------------------------------------------ looking closer */

// How far the visitor has stepped towards the pedestal: 0 at the reading
// distance, 1 with the hologram filling the view and the card out of the way.
const closer = { want: 0, k: 0 };

function setCloser(on) {
  closer.want = on ? 1 : 0;
  document.body.classList.toggle('closer', Boolean(on));
  $('btn-closer').setAttribute('aria-pressed', String(Boolean(on)));
  $('btn-closer').textContent = on ? '⤡ Step back' : '⤢ Look closer';
}

/* --------------------------------------------------------- the chamber map */

function setupMap() {
  const sheet = $('map-grid');
  const search = $('map-search');
  const buttons = STATIONS.map((station, i) => el('button', {
    class: 'map-cell', type: 'button',
    onclick: () => { openMap(false); go(i); },
  }, [
    el('span', { class: 'map-no', text: String(i).padStart(2, '0') }),
    el('span', { class: 'map-kicker', text: station.kicker }),
    el('span', { class: 'map-title', text: station.title }),
  ]));
  sheet.append(...buttons);
  const filter = () => {
    const q = search.value.trim().toLowerCase();
    let first = -1;
    STATIONS.forEach((station, i) => {
      const hay = `${station.kicker} ${station.title} ${station.body}`.toLowerCase();
      const hit = !q || hay.includes(q);
      buttons[i].hidden = !hit;
      if (hit && first < 0) first = i;
    });
    sheet.dataset.first = String(first);
  };
  search.addEventListener('input', filter);
  search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const first = Number(sheet.dataset.first ?? -1);
    if (first >= 0) { openMap(false); go(first); }
  });
  $('map-close').addEventListener('click', () => openMap(false));
  $('btn-map').addEventListener('click', () => openMap());
  $('btn-closer').addEventListener('click', () => setCloser(!closer.want));
  $('chamber-map').addEventListener('click', (e) => { if (e.target === $('chamber-map')) openMap(false); });
  mapFilter = filter;
}

let mapFilter = () => {};
let mapOpen = false;

function openMap(open = !mapOpen) {
  mapOpen = open;
  $('chamber-map').classList.toggle('open', open);
  $('btn-map').setAttribute('aria-pressed', String(open));
  if (open) {
    stopTalking();
    $('map-search').value = '';
    mapFilter();
    setTimeout(() => $('map-search').focus({ preventScroll: true }), 60);
    document.querySelectorAll('.map-cell').forEach((cell, i) => cell.classList.toggle('on', i === current));
  } else {
    // Hand the keyboard back to the room, so F and the arrows work again.
    $('map-search').blur();
    track().focus({ preventScroll: true });
  }
}

/* ------------------------------------------------------------------ loop */

let frame = 0;
let agonistTimer = 0;

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;
  frame += 1;
  steer(dt);
  voice.tick(dt);
  judge.update(state.speak);
  courtroom.update(dt, t, state);
  $('btn-colin').style.setProperty('--speak', state.speak.toFixed(2));

  const ease = 1 - Math.exp(-dt * 4.5);
  state.lookX += (look.x - state.lookX) * ease;
  state.lookY += (look.y - state.lookY) * ease;
  const idleDrift = reduced || look.source === 'tilt' ? 0 : Math.sin(t * 0.21) * 0.05;

  agonistTimer += dt;
  if (!state.agonistPinned && agonistTimer > 3.2) {
    agonistTimer = 0;
    state.agonist = AGONISTS[(AGONISTS.indexOf(state.agonist) + 1) % AGONISTS.length];
    api.agonistsSync?.(state.agonist);
  }

  // While the Black Lab is open the chamber stands still and draws nothing.
  if (ready && !state.lab.open && !state.derm.open && !state.holly.open) {
    yaw += (progress * STEP - yaw) * (reduced ? 1 : 1 - Math.exp(-dt * 7));
    const lx = state.lookX + idleDrift;
    // The camera walks a small inner circle towards the station it faces, so
    // the station fills the view, and slides along its right vector for
    // parallax.
    const was = closer.k;
    closer.k += (closer.want - closer.k) * (reduced ? 1 : 1 - Math.exp(-dt * 3.4));
    if (Math.abs(closer.k - was) > 0.0005) {
      // Stepping in also tightens the lens, which is what a long look is.
      camera.fov = (innerHeight > innerWidth ? 66 : 52) - closer.k * 9;
      camera.updateProjectionMatrix();
    }
    const orbit = 4.6 + closer.k * 2.1;
    camera.rotation.y = -(yaw + lx * 0.13 * (1 - closer.k * 0.5));
    camera.rotation.x = -0.02 - state.lookY * 0.08;
    camera.position.set(
      Math.sin(yaw) * orbit + Math.cos(yaw) * lx * 0.45,
      2.2 - state.lookY * 0.18 + closer.k * 0.1,
      -Math.cos(yaw) * orbit + Math.sin(yaw) * lx * 0.45,
    );
    room.update(t, state);
    if (film) film.uniforms.uTime.value = t;
    state.receptorPhase = room.stations[indexOf('receptor')].holo.phase || 0;
    if (frame % 2 === 0) {
      for (let i = 0; i < STATIONS.length; i += 1) if (Math.abs(i - progress) < 1.6) drawScreen(i, t);
      scenes[current]?.update(state, t);
    }
    composer.render();
  }

  if (frame % 6 === 0) {
    $('tilt-read').textContent = motion.enabled && motion.live
      ? `β ${motion.beta.toFixed(0)}° · γ ${motion.gamma.toFixed(0)}°`
      : `finger ${look.x.toFixed(2)}, ${look.y.toFixed(2)}`;
  }
}

/* ------------------------------------------------------------------ boot */

function boot() {
  buildStations();
  setupDesk();
  const ok = initStage();
  const t = track();
  t.addEventListener('scroll', onScroll, { passive: true });
  t.addEventListener('wheel', onWheel, { passive: false });
  addEventListener('resize', () => go(current));
  addEventListener('pointermove', (e) => onPointer(e.clientX, e.clientY), { passive: true });
  addEventListener('touchmove', (e) => { const touch = e.touches[0]; if (touch) onPointer(touch.clientX, touch.clientY); }, { passive: true });
  addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea, select')) return;
    if (e.key === 'ArrowRight') { setCloser(false); go(target + 1); }
    if (e.key === 'ArrowLeft') { setCloser(false); go(target - 1); }
    if (e.key === 'f' || e.key === 'F') setCloser(!closer.want);
    if (e.key === 'm' || e.key === 'M' || e.key === '/') { e.preventDefault(); openMap(); }
    if (e.key === 'Escape') { if (mapOpen) openMap(false); else setCloser(false); }
  });
  t.addEventListener('click', (e) => {
    if (e.target.closest('.card, button, a, input, select, textarea')) return;
    if (!room) return;
    room.stations[current].pulse = 1;
    // Tap-to-pick: a hologram that exposes pickables (the holo-scan's organ
    // zones) gets a raycast from the tap.
    const holo = room.stations[current].holo;
    if (holo.stage?.atoms) {
      const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObject(holo.stage.atoms, false)[0];
      const residue = hit ? holo.stage.pick(holo.stage.atoms, hit.instanceId) : null;
      state.mol.pick = residue === state.mol.pick ? null : residue;
      api.theatreSync?.();
    }
    if (holo.pickables) {
      const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(holo.pickables, false)[0];
      if (hit) api[STATIONS[current].id]?.(holo.pick(hit.object));
    }
    if (current === 0) openDesk(true);
  });
  setupMap();
  $('btn-ar').addEventListener('click', () => openAR());
  $('prev').addEventListener('click', () => go(target - 1));
  $('next').addEventListener('click', () => go(target + 1));
  $('btn-motion').addEventListener('click', async () => {
    if (motion.enabled) disableMotion();
    else await enableMotion();
    setMotionButton();
  });
  $('btn-steer').addEventListener('click', async () => {
    motion.steer = !motion.steer;
    if (motion.steer && !motion.enabled) { await enableMotion(); setMotionButton(); }
    $('btn-steer').setAttribute('aria-pressed', String(motion.steer));
  });
  $('enter').addEventListener('click', async () => {
    $('gate').classList.add('gone');
    desk.lastArrival = current;
    // This tap is the gesture iOS needs before it hands over motion or speech.
    say(arrivalLine(current));
    if (phone) { await enableMotion(); setMotionButton(); }
    t.focus({ preventScroll: true });
  });

  const start = STATIONS.findIndex((s) => `#${s.id}` === location.hash);
  if (start > 0) {
    $('gate').classList.add('gone');
    target = start;
    desk.lastArrival = start;
    const land = (tries) => {
      jumpTo(start);
      if (Math.abs(t.scrollLeft - start * t.clientWidth) > 4 && tries > 0) setTimeout(() => land(tries - 1), 150);
    };
    setTimeout(() => land(20), 50);
  }
  markActive();
  if (ok) requestAnimationFrame(tick);

  window.__chamber = { blackLab, go, state, handle, api: () => api, voice, get current() { return current; }, get progress() { return progress; }, get room() { return room; }, get camera() { return camera; }, renderer, motion, look };
}

boot();
