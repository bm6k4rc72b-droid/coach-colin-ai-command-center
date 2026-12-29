// Everyone else on the road: the traffic that gets in the way, and the rivals who are trying to beat you.
// Rivals run the same simulation the player does — the same engine, the same tyres, the same air — so a
// rival with a big turbo really does pull away on the mile and really does cook its tyres in the hills.
import { THREE, clamp, lerp, wrap, hypot, atan2, PI, rnd, pick, seeded, TIER, min, max } from './core.js';
import { scene, Herd } from './kit.js';
import { Car } from './car.js';
import { assemble } from './parts.js';
import { buildCar, SHELLS } from './shape.js';
import * as W from './world.js';
import { sees } from './view.js';

/** Traffic: pooled, so the same twenty cars are reused all night instead of being made and thrown away. */
export class Traffic {
  constructor(geos, mat, n = TIER > 1 ? 26 : TIER ? 18 : 10) {
    this.herd = new Herd(geos.body, mat, n + 4, { shadow: TIER > 1, colour: true });
    this.wheelHerd = new Herd(geos.wheel, mat, (n + 4) * 4, { shadow: false });
    this.pool = []; this.n = n; this.R = seeded(7);
    for (let i = 0; i < n; i++) this.pool.push({ live: 0, x: 0, z: 0, ry: 0, v: 0, road: null, t: 0, side: 1, col: new THREE.Color(), lane: 0 });
  }
  /** Put a sleeping car back on the road, somewhere near the player but out of shot. */
  wake(c, px, pz) {
    const r = W.ROADS[(this.R() * W.ROADS.length) | 0];
    const t = this.R();
    const x = r.x0 + r.dx * r.len * t, z = r.z0 + r.dz * r.len * t;
    if (hypot(x - px, z - pz) > 340 || hypot(x - px, z - pz) < 60) return false;
    c.road = r; c.t = t; c.side = this.R() > .5 ? 1 : -1; c.lane = (this.R() * (r.lanes / 2)) | 0;
    const nx = -r.dz, nz = r.dx, off = (c.lane + .5) * W.LANE * c.side;
    c.x = x + nx * off; c.z = z + nz * off;
    c.ry = atan2(r.dx * c.side, r.dz * c.side);
    c.v = (r.kind === 'highway' || r.kind === 'mile' ? 24 : 12) * (.75 + this.R() * .5);
    c.col.setHSL(this.R(), .25 + this.R() * .3, .18 + this.R() * .3);
    c.live = 1; return true;
  }
  tick(dt, px, pz) {
    let asleep = 0;
    for (const c of this.pool) {
      if (!c.live) { asleep++; continue; }
      const r = c.road, nx = -r.dz, nz = r.dx, off = (c.lane + .5) * W.LANE * c.side;
      c.t += c.v * dt / r.len * c.side;
      if (c.t < 0 || c.t > 1) { c.live = 0; continue; }
      const bx = r.x0 + r.dx * r.len * c.t, bz = r.z0 + r.dz * r.len * c.t;
      c.x = bx + nx * off; c.z = bz + nz * off;
      if (hypot(c.x - px, c.z - pz) > 420) c.live = 0;
    }
    for (let i = 0; i < 2 && asleep > 0; i++) { const c = this.pool.find(c => !c.live); if (c) this.wake(c, px, pz); }
  }
  draw(cam) {
    this.herd.start(); this.wheelHerd.start();
    for (const c of this.pool) {
      if (!c.live || !sees(c.x, c.z, 2.4, 1.6)) continue;
      const y = W.ground(c.x, c.z);
      this.herd.put(c.x, y, c.z, c.ry, 1, c.col);
    }
    this.herd.end(); this.wheelHerd.end();
  }
  /** Anything solid in front of the player? Traffic is a wall at speed. */
  near(x, z, r = 3) { for (const c of this.pool) if (c.live && hypot(c.x - x, c.z - z) < r) return c; return null; }
}

/** The names on the other cars. All invented for this game. */
export const RIVALS = [
  { name: 'Odile Marchetti', crew: 'Harbour Nine', skill: .94, build: 'mile' },
  { name: 'Bex Tarrant', crew: 'Harbour Nine', skill: .88, build: 'sprint' },
  { name: 'Niko Alvarez', crew: 'Cedar Rise', skill: .91, build: 'hill' },
  { name: 'Sunny Okafor', crew: 'Cedar Rise', skill: .85, build: 'balanced' },
  { name: 'Rhea Vance', crew: 'Dock Seven', skill: .97, build: 'mile' },
  { name: 'Tomas Ilves', crew: 'Dock Seven', skill: .83, build: 'balanced' },
  { name: 'Kit Ferreira', crew: 'No crew', skill: .90, build: 'sprint' },
];

/** The builds the rivals turn up in: the same catalogue the player shops from. */
export const RIVAL_BUILDS = {
  mile: { block: 'i6', piston: 'forgeL', induct: 't3', boost: 'b4', ic: 'race', inject: 'i1600', blend: 'e85', tune: 'race', exhaust: 'head', cam: 'turbo', head: 'cnc', springs: 'dual', tyre: 'drag', wheel: '18', susp: 'coil', box: 'dct', diff: 'lsd2', final: 'f33', ratio: 'drag', kit: 'aero', paint: 'ember' },
  sprint: { block: 'i4b', piston: 'forgeL', induct: 't2', boost: 'b3', ic: 'front', inject: 'i1000', blend: '98', tune: 'street', exhaust: 'head', cam: 'turbo', head: 'port', tyre: 'semi', wheel: '18', susp: 'coil', box: 'man6', diff: 'lsd2', kit: 'street', wing: 'street', split: 'split', paint: 'acid' },
  hill: { block: 'f6', piston: 'forgeH', cam: 'race', head: 'cnc', intake: 'ind', throttle: '88', springs: 'ti', exhaust: 'race', blend: '100', tune: 'race', tyre: 'semi', wheel: '19', susp: 'race', box: 'seq', diff: 'lsd2', weight: 'cage', kit: 'wide', wing: 'gt', split: 'split', floor: 'diff', paint: 'plum' },
  balanced: { block: 'v8', piston: 'forgeM', cam: 'sport', head: 'port', exhaust: 'head', blend: '98', tune: 'street', tyre: 'sport2', wheel: '19', susp: 'coil', box: 'man6', diff: 'lsd', kit: 'street', wing: 'duck', paint: 'gunmetal' },
};

/**
 * A rival driver. Same car model as the player, plus a policy: look ahead down the route, work out how
 * fast the corner coming up can be taken, and brake or stand on it accordingly.
 */
export class Rival {
  constructor(who, route, mats, shellId = 'coupe') {
    this.who = who; this.route = route;
    const spec = assemble(RIVAL_BUILDS[who.build] || RIVAL_BUILDS.balanced);
    this.spec = spec; this.car = new Car(spec);
    this.view = buildCar(spec, shellId, mats);
    scene.add(this.view.grp);
    this.i = 0; this.lap = 0; this.done = 0; this.t = 0; this.gap = 0;
    this.nerve = who.skill; this.mistake = 0; this.wobble = rnd(1000);
  }
  place(x, z, ry) { const c = this.car; c.x = x; c.z = z; c.ry = ry; c.v = 0; c.gear = 0; }
  /** Where the driver is looking: a point down the route, further ahead the faster they are going. */
  aim() {
    const R = this.route, c = this.car;
    let i = this.i, look = clamp(14 + c.v * .9, 16, 90), acc = 0;
    let px = R[i].x, pz = R[i].z;
    while (acc < look && i < R.length - 1) { const a = R[i], b = R[i + 1]; acc += hypot(b.x - a.x, b.z - a.z); i++; px = R[i].x; pz = R[i].z; }
    return { x: px, z: pz, i };
  }
  /** How fast the bend after next can be taken, from the grip the tyres actually have. */
  cornerSpeed() {
    const R = this.route, c = this.car;
    let worst = 999;
    for (let k = 1; k < 7 && this.i + k + 1 < R.length; k++) {
      const a = R[this.i + k - 1], b = R[this.i + k], d = R[this.i + k + 1];
      const h1 = atan2(b.x - a.x, b.z - a.z), h2 = atan2(d.x - b.x, d.z - b.z);
      const turn = Math.abs(wrap(h2 - h1));
      if (turn < .04) continue;
      const seg = hypot(d.x - b.x, d.z - b.z), rad = seg / Math.max(.05, turn);
      const grip = this.car.traction(0).n / this.car.weight;            // metres per second squared available
      const v = Math.sqrt(Math.max(1, grip * rad)) * (.82 + this.nerve * .22);
      worst = Math.min(worst, v);
    }
    return worst;
  }
  step(dt, pack = []) {
    const c = this.car, R = this.route;
    if (this.done) { c.step(dt, { throttle: 0, brake: .4 }); this.sync(); return; }
    // advance along the route
    while (this.i < R.length - 1 && hypot(c.x - R[this.i].x, c.z - R[this.i].z) < 16) this.i++;
    const a = this.aim();
    const want = atan2(a.x - c.x, a.z - c.z);
    const err = wrap(want - c.ry);
    const steer = clamp(err * (1.9 - c.v * .006), -1, 1);
    const vmax = this.cornerSpeed();
    const over = c.v - vmax;
    let throttle = over > 1 ? 0 : clamp(1 - over * .35, 0, 1) * (.9 + this.nerve * .1);
    let brake = over > 2 ? clamp(over * .22, 0, 1) : 0;
    // a mistake now and then, so a perfect lap is not a given
    this.mistake = Math.max(0, this.mistake - dt);
    if (Math.random() < dt * (1 - this.nerve) * .22) this.mistake = .4 + Math.random() * .5;
    if (this.mistake > 0) { throttle *= .55; }
    // sitting in someone's wake is worth real speed, so they will use it
    c.draft = 0;
    for (const o of pack) {
      if (o === this) continue;
      const dx = o.car.x - c.x, dz = o.car.z - c.z, d = hypot(dx, dz);
      if (d < 26 && d > 2) { const ahead = (dx * Math.sin(c.ry) + dz * Math.cos(c.ry)) / d; if (ahead > .8) c.draft = Math.max(c.draft, 1 - d / 26); }
    }
    c.step(dt, { throttle, brake, steer, nos: this.nerve > .9 && c.v > 30 && this.i > R.length * .6 });
    const hit = W.unstick(c.x, c.z, 1.3);
    if (hit) { c.x = hit.x; c.z = hit.z; c.v *= .55; }
    this.t += dt; this.sync();
  }
  sync() {
    const c = this.car, v = this.view, y = W.ground(c.x, c.z);
    v.grp.position.set(c.x, y, c.z); v.grp.rotation.y = c.ry;
    v.grp.rotation.z = -clamp(c.yaw * c.v * .004, -.08, .08);
    for (let i = 0; i < 4; i++) { const w = v.wheels[i]; w.rotation.x -= c.v / v.r * .016; if (i < 2) w.rotation.y = lerp(w.rotation.y, c.steer * .5, .3); }
  }
  gone() { scene.remove(this.view.grp); }
}
