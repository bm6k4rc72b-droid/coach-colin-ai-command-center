// The events. A sprint across town, a lap of the ring, a roll race, a half mile from a standstill,
// a run up the hill, and the rollers in the garage. Each one asks a different question of the build,
// which is the point: a car that wins the mile will not win the hill.
import { clamp, hypot, atan2, PI, rnd, fmt, mph, G, SAVE, keep } from './core.js';
import * as W from './world.js';
import { Rival, RIVALS } from './drivers.js';

/** A route is a string of points down the roads: the line the rivals drive and the line you are judged on. */
function route(from, to, hops = 10) {
  const pts = [{ x: from.x, z: from.z }];
  let at = { x: from.x, z: from.z };
  for (let i = 0; i < hops; i++) {
    const t = (i + 1) / hops;
    const want = { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
    const n = W.nearestRoad(want.x, want.z);
    if (n) at = { x: n.x, z: n.z }; else at = want;
    pts.push({ x: at.x, z: at.z });
  }
  pts.push({ x: to.x, z: to.z });
  return pts;
}

/** A straight down one road: how the drag and roll races are laid out. */
function straight(roadKind, len = 805) {
  const r = W.ROADS.find(r => r.kind === roadKind) || W.ROADS[0];
  const pts = [];
  const start = Math.max(0, (r.len - len) / 2);
  for (let t = 0; t <= len; t += 40) pts.push({ x: r.x0 + r.dx * (start + t), z: r.z0 + r.dz * (start + t) });
  return pts;
}

/** A lap of the ring, as a loop of points. */
function loop() {
  const pts = [];
  for (const r of W.ROADS.filter(r => r.kind === 'highway')) for (let t = 0; t < r.len; t += 70) pts.push({ x: r.x0 + r.dx * t, z: r.z0 + r.dz * t });
  return pts;
}

export const EVENTS = [
  { id: 'mile', name: 'Harbour Half Mile', kind: 'drag', zone: 'mile', entry: 250, purse: 1600, rivals: 1, note: 'Standing start, 805 metres. Nothing but power, grip and gearing.', make: () => straight('mile', 805) },
  { id: 'roll', name: 'Dock Roll Race', kind: 'roll', zone: 'docks', entry: 300, purse: 1900, rivals: 1, note: 'Rolling from 60 km/h. Boost already up, so it is all about the mid range.', make: () => straight('mile', 1100) },
  { id: 'sprint', name: 'Crosstown Sprint', kind: 'sprint', zone: 'garage', entry: 400, purse: 2600, rivals: 3, note: 'Across town through traffic. Brakes and a car that turns matter as much as power.', make: () => route({ x: -120, z: 60 }, { x: 620, z: 980 }, 14) },
  { id: 'hill', name: 'Cedar Rise Climb', kind: 'sprint', zone: 'hills', entry: 450, purse: 3000, rivals: 2, note: 'Up and over the hill. Thin air up top, hot tyres, and a lot of corner exits.', make: () => route({ x: -120, z: 60 }, { x: -760, z: -640 }, 12) },
  { id: 'ring', name: 'Ring Road Circuit', kind: 'circuit', laps: 2, zone: 'ring', entry: 700, purse: 4800, rivals: 4, note: 'Two laps of the loop. Downforce, cooling and fuel all start to count.', make: () => loop() },
  { id: 'tunnel', name: 'Low Tunnel Run', kind: 'sprint', zone: 'tunnel', entry: 350, purse: 2200, rivals: 2, note: 'Through the tunnel and out. Tight, loud, and no room for a mistake.', make: () => route({ x: -980, z: -520 }, { x: 420, z: -300 }, 10) },
];

/** One running race: the clock, the places, the rivals, and what it pays. */
export class Race {
  constructor(ev, player, mats) {
    this.ev = ev; this.player = player;
    this.route = ev.make();
    this.laps = ev.laps || 1;
    this.state = 'grid'; this.light = 3.2; this.t = 0;
    this.i = 0; this.lap = 0; this.done = 0; this.place = 0; this.pay = 0;
    const pool = RIVALS.slice().sort(() => Math.random() - .5).slice(0, ev.rivals);
    this.rivals = pool.map((w, k) => {
      const r = new Rival(w, this.route, mats, ['coupe', 'muscle', 'exotic', 'sedan', 'hatch'][k % 5]);
      return r;
    });
    this.grid();
  }
  /** Line everyone up on the start, side by side, facing down the route. */
  grid() {
    const a = this.route[0], b = this.route[1];
    const ry = atan2(b.x - a.x, b.z - a.z), nx = Math.cos(ry), nz = -Math.sin(ry);
    const roll = this.ev.kind === 'roll' ? 16.7 : 0;
    this.player.car.x = a.x - nx * 2.2; this.player.car.z = a.z - nz * 2.2;
    this.player.car.ry = ry; this.player.car.v = roll; this.player.car.gear = roll ? 2 : 0;
    this.player.car.rpm = roll ? 2800 : 900;
    this.rivals.forEach((r, k) => {
      r.place(a.x + nx * (2.2 + k * 3.1), a.z + nz * (2.2 + k * 3.1), ry);
      r.car.v = roll; r.car.gear = roll ? 2 : 0; r.i = 0;
    });
  }
  /** The lights, then the race, then the result. */
  step(dt) {
    this.t += dt;
    if (this.state === 'grid') {
      this.light -= dt;
      if (this.light <= 0) this.state = 'run';
      return;
    }
    if (this.state !== 'run') return;
    for (const r of this.rivals) r.step(dt, [this.player, ...this.rivals]);
    // the player's own progress along the route
    const c = this.player.car, R = this.route;
    while (this.i < R.length - 1 && hypot(c.x - R[this.i].x, c.z - R[this.i].z) < 20) this.i++;
    for (const r of this.rivals) if (!r.done && r.i >= R.length - 1) { r.done = 1; r.t = this.t; }
    if (this.i >= R.length - 1) {
      this.lap++;
      if (this.lap >= this.laps) this.finish();
      else { this.i = 0; }
    }
  }
  finish() {
    this.state = 'done';
    const ahead = this.rivals.filter(r => r.done).length;
    this.place = ahead + 1;
    const n = this.rivals.length + 1;
    this.pay = this.place === 1 ? this.ev.purse : this.place === 2 ? Math.round(this.ev.purse * .35) : 0;
    SAVE.cash += this.pay;
    const key = this.ev.id, best = SAVE.best[key];
    if (!best || this.t < best) SAVE.best[key] = this.t;
    if (this.place === 1 && !SAVE.won.includes(key)) SAVE.won.push(key);
    keep();
  }
  /** Who is where, for the board on the screen. */
  order() {
    const all = [{ name: 'You', i: this.i + this.lap * this.route.length, t: this.t, you: 1 },
    ...this.rivals.map(r => ({ name: r.who.name, i: r.i + r.lap * this.route.length, t: r.t, you: 0 }))];
    return all.sort((a, b) => b.i - a.i);
  }
  gone() { for (const r of this.rivals) r.gone(); }
}
