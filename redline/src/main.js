// The game itself: boot the world, put a car in it, and run the loop. Driving is free roam until you
// pull into a meet; then the lights come down and the clock starts.
import { THREE, AIR, airy, G, SET, SAVE, keep, TIER, TEST, Q_, TOUCH, clamp, lerp, damp, hypot, atan2, wrap, PI, min, max, mph, el, $ } from './core.js';
import { scene, camera, Herd, materials, cityMat, neonMat } from './kit.js';
import { viewTick, Eye } from './view.js';
import * as R from './render.js';
import * as W from './world.js';
import * as City from './city.js';
import { Car } from './car.js';
import { assemble, STOCK } from './parts.js';
import { buildCar, SHELLS, shell as shellGeo, wheel as wheelGeo } from './shape.js';
import { Traffic } from './drivers.js';
import { Race, EVENTS } from './race.js';
import * as HUD from './hud.js';
import * as Garage from './garage.js';
import { EngineVoice, Squeal, Wind, music, beep, wake, levels } from './audio.js';

const T = { };
window.T = T;
let player = null, traffic = null, race = null, mats = null, voice = null, squeal = null, wind = null;
let camLag = new THREE.Vector3(), look = new THREE.Vector3(), shake = 0, last = 0, started = 0, beam = null;
const key = {};

/** The player's car: the simulation, the mesh and the noise it makes. */
function makePlayer(spec, shellId) {
  if (player) { scene.remove(player.view.grp); voice?.stop(); }
  const car = new Car(spec);
  const view = buildCar(spec, shellId, mats);
  scene.add(view.grp);
  player = { car, view, spec, shellId };
  if (started) voice = new EngineVoice({ cyl: spec.engine.cyl, loud: spec.look?.loud ?? .3, induct: spec.look?.induct || 'none' });
  T.player = player;
  return player;
}

/** Steering, throttle, brake, handbrake, nitrous, gears. Keyboard, pad or thumbs. */
function input(dt) {
  const k = key;
  let steer = (k.ArrowLeft || k.KeyA ? -1 : 0) + (k.ArrowRight || k.KeyD ? 1 : 0);
  let throttle = (k.ArrowUp || k.KeyW ? 1 : 0);
  let brake = (k.ArrowDown || k.KeyS ? 1 : 0);
  const pads = navigator.getGamepads?.() || [];
  for (const p of pads) {
    if (!p) continue;
    if (Math.abs(p.axes[0]) > .12) steer = p.axes[0];
    throttle = max(throttle, p.buttons[7]?.value || 0);
    brake = max(brake, p.buttons[6]?.value || 0);
    if (p.buttons[0]?.pressed) k.Space = 1;
  }
  if (T.touch) { steer = T.touch.steer; throttle = T.touch.gas; brake = T.touch.brake; }
  return { steer, throttle, brake, hand: !!k.Space, nos: !!k.ShiftLeft || !!k.ShiftRight, up: k.shiftUp, down: k.shiftDown };
}

/** The chase camera: it sits back further the faster you go, and it leans into the slide. */
function follow(dt) {
  const c = player.car, v = player.view;
  const back = SET.cam === 'hood' ? -.3 : 5.6 + clamp(c.v * .10, 0, 3.4);
  const high = SET.cam === 'hood' ? 1.25 : 2.0 + clamp(c.v * .012, 0, .8);
  const yaw = c.ry - c.drift * .35;
  const wantX = c.x - Math.sin(yaw) * back, wantZ = c.z - Math.cos(yaw) * back;
  const y = W.ground(c.x, c.z);
  camLag.x = damp(camLag.x, wantX, SET.cam === 'hood' ? 24 : 7, dt);
  camLag.z = damp(camLag.z, wantZ, SET.cam === 'hood' ? 24 : 7, dt);
  camLag.y = damp(camLag.y, y + high, 8, dt);
  camera.position.copy(camLag);
  look.set(c.x + Math.sin(c.ry) * 12, y + 1.1, c.z + Math.cos(c.ry) * 12);
  camera.lookAt(look);
  // the shake is the road and the engine, not a camera operator
  shake = damp(shake, clamp(Math.abs(c.v) / 70, 0, 1) * (c.onRoad ? .5 : 1.6) + (c.rpm > c.D.limit * .95 ? .5 : 0), 6, dt);
  const s = shake * SET.shake * .035;
  camera.position.x += (Math.random() - .5) * s;
  camera.position.y += (Math.random() - .5) * s;
  camera.fov = lerp(camera.fov, 60 + clamp(Math.abs(c.v) * .34, 0, 26) + (c.nosOn ? 6 : 0), 1 - Math.exp(-4 * dt));
  camera.updateProjectionMatrix();
}

/** Put the car where the world says the ground is, and make the wheels turn and lean. */
function syncCar(dt) {
  const c = player.car, v = player.view;
  const y = W.ground(c.x, c.z);
  v.grp.position.set(c.x, y, c.z);
  v.grp.rotation.y = c.ry;
  v.grp.rotation.z = lerp(v.grp.rotation.z, -clamp(c.lat * .06, -.09, .09), 1 - Math.exp(-8 * dt));
  v.grp.rotation.x = lerp(v.grp.rotation.x, clamp(-c.accel * .006, -.05, .05), 1 - Math.exp(-6 * dt));
  for (let i = 0; i < 4; i++) {
    const w = v.wheels[i];
    w.rotation.x -= c.v / v.r * dt;
    if (i < 2) w.rotation.y = lerp(w.rotation.y, c.steerAngle ?? 0, 1 - Math.exp(-14 * dt));
  }
  if (v.glow) v.glow.visible = true;
  if (beam) {
    const s = Math.sin(c.ry), co = Math.cos(c.ry);
    beam.position.set(c.x + s * 1.6, y + .78, c.z + co * 1.6);
    beam.target.position.set(c.x + s * 46, y + .1 - Math.min(10, Math.abs(c.v) * .1), c.z + co * 46);
    beam.target.updateMatrixWorld();
  }
}

/** What is nearby that you can drive into, and what happens when you do. */
function bump() {
  const c = player.car;
  const hit = W.unstick(c.x, c.z, 1.25);
  if (hit) {
    c.x = hit.x; c.z = hit.z;
    const into = Math.abs(c.v) * clamp(Math.abs(Math.sin(c.ry) * hit.nx + Math.cos(c.ry) * hit.nz), .2, 1);
    c.v *= .45; c.damage = clamp(c.damage + into * .004, 0, 1);
    if (into > 6) { voice?.blow('pop'); HUD.say('That is going to cost you.'); }
  }
  const t = traffic?.near(c.x, c.z, 3.1);
  if (t) { c.v *= .6; t.v *= 1.3; c.damage = clamp(c.damage + .01, 0, 1); }
}

/** Driving over a meet starts it; driving over the lockup opens the garage. */
function zones() {
  if (race) return;
  const c = player.car;
  for (const z of W.ZONES) {
    if (hypot(c.x - z.x, c.z - z.z) > z.r) continue;
    if (z.kind === 'garage' && Math.abs(c.v) < 4) { garageOffer(); return; }
    const ev = EVENTS.find(e => e.zone === z.id);
    if (ev && Math.abs(c.v) < 4) { offer(ev); return; }
  }
  hideOffer();
}

let offered = null;
function garageOffer() {
  if (offered === 'garage') return;
  offered = 'garage';
  const box = $('.offer');
  box.innerHTML = `<h3>The Lockup</h3><p>Your own bay. Thirty-six categories of parts, and every one of them changes what the car does, not just what it looks like.</p>
    <button class="o-go">Open the garage <i>(G)</i></button>`;
  box.classList.add('on');
  box.querySelector('.o-go').onclick = () => { hideOffer(); pit(); };
}

function offer(ev) {
  if (offered === ev.id) return;
  offered = ev.id;
  const box = $('.offer');
  box.innerHTML = `<h3>${ev.name}</h3><p>${ev.note}</p>
    <div class="o-row"><span>Entry $${ev.entry}</span><span>Winner takes $${ev.purse.toLocaleString()}</span>
    <span>${SAVE.best[ev.id] ? 'Your best ' + SAVE.best[ev.id].toFixed(2) + 's' : 'No time set'}</span></div>
    <button class="o-go">Line up <i>(E)</i></button>`;
  box.classList.add('on');
  box.querySelector('.o-go').onclick = () => startRace(ev);
}
function hideOffer() { offered = null; $('.offer')?.classList.remove('on'); }

function startRace(ev) {
  if (SAVE.cash < ev.entry) { HUD.say('You cannot cover the entry.'); return; }
  SAVE.cash -= ev.entry; keep();
  hideOffer();
  race?.gone();
  race = new Race(ev, player, mats);
  T.race = race;
  HUD.say(ev.name, 3);
  beep(440, .2);
}

function endRace() {
  const r = race; if (!r) return;
  const box = $('.offer');
  box.innerHTML = `<h3>${r.place === 1 ? 'You took it' : 'Place ' + r.place}</h3>
    <p>${r.ev.name} in ${r.t.toFixed(2)} seconds${r.pay ? `, and that is $${r.pay.toLocaleString()} in your pocket.` : '. Nothing for that one.'}</p>
    <button class="o-go">Back to the street</button>`;
  box.classList.add('on');
  box.querySelector('.o-go').onclick = () => { r.gone(); race = null; T.race = null; hideOffer(); };
  beep(r.place === 1 ? 880 : 300, .3);
}

/** The garage: stop the world, open the spanners, and rebuild the car when it closes. */
function pit() {
  if (Garage.Garage.open) return;
  G.paused = 1; HUD.show(0);
  Garage.openGarage(player.shellId, spec => {
    G.paused = 0; HUD.show(1);
    const c = player.car;
    const was = { x: c.x, z: c.z, ry: c.ry };
    makePlayer(spec, player.shellId);
    player.car.x = was.x; player.car.z = was.z; player.car.ry = was.ry;
    HUD.say('Built. Go and see what it does.');
  });
}

/** One frame. */
function frame(now) {
  requestAnimationFrame(frame);
  const t0 = performance.now();
  const dt = min(.05, (now - last) / 1000 || .016); last = now;
  G.dt = dt; G.t += dt; G.frame++;
  if (!G.paused && player) {
    const inp = input(dt);
    if (race && race.state === 'grid') { inp.throttle = key.ArrowUp || key.KeyW ? inp.throttle : 0; inp.steer = 0; }
    player.car.step(dt, inp);
    key.shiftUp = key.shiftDown = 0;
    bump();
    traffic.tick(dt, player.car.x, player.car.z);
    if (race) { race.step(dt); if (race.state === 'done' && !race.shown) { race.shown = 1; endRace(); } }
    else zones();
    syncCar(dt);
    follow(dt);
    viewTick(camera, 60);
    City.tick(camera.position);
    traffic.draw(camera.position);
    // the sound follows the engine, the tyres and the air
    const d = player.car.last || {};
    voice?.set(player.car.rpm, clamp(player.car.throttle ?? 0), { boost: d.boost || 0, vol: SET.cam === 'hood' ? 1 : .85 });
    squeal?.set(max(player.car.slipF || 0, player.car.slipR || 0), Math.abs(player.car.v));
    wind?.set(Math.abs(player.car.v));
    AIR.uWet.value = .35;
    HUD.tick(player.car, race, dt);
  }
  R.draw(dt);
  R.pace(performance.now() - t0, dt);
  G.ms = performance.now() - t0;
}

/** Boot: the city from one number, the car from the catalogue, then the loop. */
export async function start() {
  const canvas = $('#c');
  R.setup(canvas);
  // the paint carries a little of its own light, or a black car is invisible on a night street
  mats = {
    body: airy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .5 }), { key: 'body', bake: .20 }),
    lamp: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  const info = W.build(SAVE.seed);
  const built = City.build();
  T.world = { ...info, roadPatches: built.roads, blockPatches: built.blocks };
  // traffic uses two shared shapes, instanced, so twenty cars cost two draw calls
  traffic = new Traffic({ body: shellGeo({ body: { width: 1.8, ride: .14, wing: 0 }, look: { col: 0x2a2f3a } }, 'sedan'), wheel: wheelGeo({ width: 225, profile: 50, rim: 17 }) }, mats.body);
  T.traffic = traffic;
  const spec = assemble({ ...STOCK, ...(SAVE.builds[SAVE.car] || {}) });
  makePlayer(spec, SAVE.car || 'coupe');
  // park it on real tarmac outside the lockup, pointing down the road
  const z = W.ZONES[0], spot = W.nearestRoad(z.x + 20, z.z);
  player.car.x = spot.x; player.car.z = spot.z;
  player.car.ry = atan2(spot.r.dx, spot.r.dz);
  // the car's own headlights: one cone, so the road ahead is lit by the car and not by the sky
  if (TIER > 0) {
    beam = new THREE.SpotLight(0xfff0d8, TIER > 1 ? 7 : 4.5, 110, .52, .55, 1.2);
    beam.castShadow = false; scene.add(beam); scene.add(beam.target);
  }
  HUD.build(); Garage.build();
  T.G = G; T.car = () => player.car; T.scene = scene; T.camera = camera; T.pit = pit; T.startRace = startRace; T.EVENTS = EVENTS;
  T.view = Eye; T.quality = R.quality; T.R = R.R; T.stats = R.STATS; T.THREE = THREE; T.City = City;
  addEventListener('keydown', e => {
    key[e.code] = 1;
    if (!started) { started = 1; wake(); squeal = new Squeal(); wind = new Wind(); const sp = player.spec; voice = new EngineVoice({ cyl: sp.engine.cyl, loud: sp.look?.loud ?? .3, induct: sp.look?.induct || 'none' }); if (SET.music > .01) music(true); }
    if (e.code === 'KeyE' && offered) startRace(EVENTS.find(x => x.id === offered));
    if (e.code === 'KeyG') pit();
    if (e.code === 'KeyC') { SET.cam = SET.cam === 'chase' ? 'hood' : 'chase'; keep(); }
    if (e.code === 'KeyR' && race) { race.grid(); race.state = 'grid'; race.light = 3.2; race.t = 0; race.i = 0; race.lap = 0; }
    if (e.code === 'ShiftRight') key.shiftUp = 1;
    if (['ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => { key[e.code] = 0; });
  addEventListener('pointerdown', () => { if (!started) {
      started = 1; wake(); squeal = new Squeal(); wind = new Wind();
      const sp = player.spec;
      voice = new EngineVoice({ cyl: sp.engine.cyl, loud: sp.look?.loud ?? .3, induct: sp.look?.induct || 'none' });
      if (SET.music > .01) music(true);
    } }, { once: false });
  $('.load')?.remove();
  last = performance.now();
  requestAnimationFrame(frame);
  T.ready = 1; window.READY = 1;
}

if (!Q_.has('noboot')) start().catch(e => { window.FAILED = String(e && e.stack || e); console.error(e); });
