// The car itself: the engine, the gears, the tyres and the air, all arguing with each other sixty times a second.
// Nothing about how it looks lives here, so the dyno, the drag strip and the tests can run a car with no scene at all.
import * as E from './engine.js'; import * as A from './aero.js'; import * as D from './drive.js'; import * as T from './tyres.js';

const clamp = (x, a, b) => x < a ? a : x > b ? b : x, sign = Math.sign;
export const G = 9.80665;

/** Everything a car is, built out of a spec the garage wrote. */
export class Car {
  constructor(spec) {
    this.spec = spec;
    this.E = E.finish(spec.engine); this.D = { ...D.BASE_DRIVE, ...spec.drive }; this.B = { ...A.BASE_BODY, ...spec.body };
    this.D.limit = this.E.limit;
    this.tyres = [0, 1, 2, 3].map(i => ({ ...T.BASE_TYRE, ...(spec.tyre || {}), ...(i < 2 ? spec.tyreFront || {} : spec.tyreRear || {}) }));
    this.D.tyre = this.tyres[2];
    this.mass = spec.mass ?? 1380; this.wb = spec.wheelbase ?? 2.62; this.track = spec.track ?? 1.56;
    this.cg = spec.cg ?? .44;                 // how much of the weight sits on the front axle
    this.h = spec.cgHeight ?? .50;            // centre of gravity height: the lever that moves weight about
    this.tank = spec.tank ?? 50; this.fuel = spec.fuel ?? 38;    // litres
    this.x = 0; this.z = 0; this.y = 0; this.ry = 0;
    this.v = 0; this.vlat = 0; this.yaw = 0; this.rpm = this.E.limit * .12 + 700;
    this.gear = 0; this.clutch = 1; this.shift = 0; this.launch = 0;
    this.throttle = 0; this.brake = 0; this.steer = 0; this.hand = 0; this.nos = spec.nosBottle ?? 0; this.nosOn = 0;
    this.coolant = 90; this.oil = 92; this.soak = 0; this.boost = 0; this.knockWear = 0; this.damage = 0;
    this.slipF = 0; this.slipR = 0; this.wheelSlip = 0; this.draft = 0; this.odo = 0; this.airborne = 0;
    this.S = { T: 298, p: 101325, rh: .45, fuel: spec.fuelMix || { ron: 98, eth: 0 }, heatSoak: 0 };
  }

  /** Kerb weight plus what is in the tank, plus the driver. */
  get weight() { return this.mass + this.fuel * .745 + 78; }

  /** Flywheel torque right now, with the heat and the wear the engine has picked up. */
  torqueAt(rpm, throttle = this.throttle) {
    const S = { ...this.S, heatSoak: this.soak, nos: this.nos > 0, nosOn: this.nosOn && this.nos > 0 };
    const p = E.point(this.E, rpm, throttle, S);
    const hot = this.coolant > 108 ? clamp(1 - (this.coolant - 108) / 40, .55, 1) : 1;
    this.last = p;
    return p.torque * hot * (1 - this.damage * .35) * (1 - this.knockWear * .25);
  }

  /** The pull at the road in a gear, used by the top-speed solver and by the HUD. */
  driveAt(v, gear = this.gear) { return D.wheelForce(this.D, Math.max(0, this.torqueAt(D.rpmAt(this.D, v, gear), 1)), gear); }

  /** Weight on each axle, including what the air is pushing down. */
  loads(accel = 0) {
    const W = this.weight * G, f = A.forces(this.B, Math.abs(this.v), this.S, this.draft);
    const shift = this.weight * accel * this.h / this.wb;
    return { front: Math.max(60, W * this.cg - shift + f.front), rear: Math.max(60, W * (1 - this.cg) + shift + f.rear), aero: f };
  }

  /** How much the driven tyres can put down at their best, before they let go. */
  traction(accel = 0) {
    const L = this.loads(accel), ax = D.axleSplit(this.D), peak = .12;
    const gf = T.grip(this.tyres[0], L.front / 2, peak, this.S) * 2;
    const gr = T.grip(this.tyres[2], L.rear / 2, peak, this.S) * 2;
    // four wheel drive sends the torque where the grip is, within what the centre coupling allows;
    // with one driven axle, that axle is the whole story
    let n, share = ax.f;
    if (ax.f > 0 && ax.r > 0) {
      share = Math.max(this.D.awdMin ?? .12, Math.min(this.D.awdMax ?? .58, gf / (gf + gr)));
      n = Math.min(gf / share, gr / (1 - share));
    } else n = ax.r > 0 ? gr : gf;
    this.splitF = share;
    return { n, front: gf, rear: gr, L };
  }

  /** Should the box change gear? Shift up near the limiter, down when the next gear keeps you in the band. */
  autoShift(dt) {
    if (this.shift > 0) { this.shift -= dt; if (this.shift <= 0) { this.clutch = 1; } return; }
    if (this.D.box === 'manual' && this.manual) return;
    const up = this.E.limit * .965, down = this.E.limit * .58;
    if (this.rpm > up && this.gear < this.D.gears.length - 1) this.changeTo(this.gear + 1);
    else if (this.rpm < down && this.gear > 0 && D.rpmAt(this.D, this.v, this.gear - 1) < up * .97) this.changeTo(this.gear - 1);
  }

  changeTo(g) {
    g = clamp(g, 0, this.D.gears.length - 1); if (g === this.gear) return;
    this.gear = g; this.shift = D.shiftTime(this.D); this.clutch = 0;
    this.bov = !D.holdsBoost(this.D) && this.boost > 20;   // the dump valve, for the sound
  }

  /** One step of the whole car. dt in seconds. */
  step(dt, input = {}) {
    const th = this.throttle = clamp(input.throttle ?? this.throttle, 0, 1);
    this.brake = clamp(input.brake ?? 0, 0, 1); this.steer = clamp(input.steer ?? 0, -1, 1);
    this.hand = clamp(input.hand ?? 0, 0, 1); this.nosOn = input.nos && this.nos > 0 ? 1 : 0;
    const v = this.v, speed = Math.abs(v);

    // engine speed: tied to the wheels through the clutch, free to rev when it is not
    const geared = D.rpmAt(this.D, v, this.gear);
    const hold = this.launchRpm ?? Math.min(this.E.limit * .78, Math.max(this.E.vePeak * .82, 3200));
    const launching = this.gear === 0 && th > .35 && speed < 10 && geared < hold * (.55 + .45 * th);
    const free = this.shift > 0;
    if (free) {                                        // mid-shift: the engine is on its own
      const t = this.torqueAt(this.rpm, D.holdsBoost(this.D) ? Math.max(th, .4) : 0);
      this.rpm = clamp(this.rpm + t / (this.E.inertia ?? .19) * dt * 2.4 - dt * 900, this.D.idle, this.E.limit);
      this.clutch = 0;
    } else if (launching) {                            // the clutch is slipping, holding the engine up where it pulls
      this.rpm = clamp(Math.max(geared, hold * (.55 + .45 * th)), this.D.idle, this.E.limit);
      this.clutch = clamp(speed / 9, .2, 1);
    } else {
      this.rpm = clamp(geared, this.D.idle, this.E.limit * 1.03);
      this.clutch = 1;
    }
    this.autoShift(dt);

    // what the engine is making, and what the tyres will take
    const flyw = free ? 0 : this.torqueAt(this.rpm, th);
    const want = D.wheelForce(this.D, flyw, this.gear) * (free ? 0 : launching ? .92 : 1);
    const tr = this.traction(want / this.weight);
    let drive = clamp(want, -tr.n * 1.25, tr.n);
    // engine braking slows you down; it never pushes the car backwards
    let engBrake = 0;
    if (drive < 0 && v > -.05) { engBrake = -drive; drive = 0; }
    this.wheelSlip = tr.n > 1 ? clamp((Math.abs(want) - tr.n) / tr.n, 0, 1) * .5 + .02 : .02;
    if (this.hand > .4) { this.wheelSlip = Math.max(this.wheelSlip, .45); drive *= .25; }

    // air, rolling drag and the brakes, all of which only ever push against the way you are going
    const F = A.forces(this.B, speed, this.S, this.draft);
    const roll = T.rolling(this.tyres[0], this.weight * G, speed);
    const brakeF = Math.min(this.brake * (this.spec.brake ?? 16000) * (this.coolant > 125 ? .78 : 1), tr.front + tr.rear);
    const dir = speed > .05 ? sign(v) : 0;
    const net = drive - (F.drag + roll + brakeF + engBrake) * dir;
    this.accel = net / this.weight;
    this.v = v + net / this.weight * dt;
    if (dir !== 0 && sign(this.v) !== dir && drive * dir <= 0) this.v = 0;    // do not let drag drive it backwards
    if (this.brake > .1 && Math.abs(this.v) < .4) this.v = 0;

    // turning: the front tyres ask, the rear tyres decide whether to follow
    const lock = (this.spec.lock ?? .52) * (1 - Math.min(.55, speed / 72));
    const sa = this.steerAngle = this.steer * lock;
    const latF = T.grip(this.tyres[0], tr.L.front / 2, Math.abs(sa) * (speed > 2 ? 1 : .2), this.S) * 2 * sign(sa || 1);
    const slipR = Math.abs(this.vlat) / Math.max(4, speed) + this.wheelSlip * .9;
    const latR = T.grip(this.tyres[2], tr.L.rear / 2, slipR, this.S) * 2;
    this.slipF = Math.abs(sa); this.slipR = slipR;
    const yawWant = speed * sa / this.wb;
    const kGrip = clamp(latR / Math.max(1, latF * 1.3), .35, 1.6);
    this.yaw += ((yawWant * kGrip - this.yaw) * (3.4 + speed * .05) - this.vlat * .25) * dt;
    this.vlat += (Math.abs(sa) * speed * .9 * sign(sa || 1) - this.vlat * (2.6 * kGrip + .4)) * dt;
    this.ry += this.yaw * dt;
    this.drift = clamp(this.vlat / Math.max(6, speed), -1, 1);   // how far sideways it is actually travelling
    this.lat = this.vlat;

    // where that leaves it on the map
    const c = Math.cos(this.ry), s = Math.sin(this.ry);
    this.x += (s * this.v + c * this.vlat * .35) * dt; this.z += (c * this.v - s * this.vlat * .35) * dt;
    this.odo += Math.abs(this.v) * dt;

    // heat, fuel and the slow damage of asking too much
    const p = this.last || { heat: 0, fuel: 0, boost: 0, knock: 0 };
    this.boost += (p.boost - this.boost) * Math.min(1, dt * 7);
    // a thermostat that stays shut until it is warm, then a radiator that works harder the faster you go.
    // the radiator is sized to the engine, the way a real car's is, so a big V8 is not cooled by a hatchback core.
    const open = clamp((this.coolant - 85) / 15, 0, 1);
    const radF = (this.spec.rad ?? 1) * (1 + this.E.disp / 2000);
    const cool = open * .00063 * radF * (this.coolant - 34) * (1 + speed * .06);
    this.coolant += (p.heat * 2e-6 - cool) * dt;
    this.oil += ((this.coolant - this.oil) * .22 + p.heat * 4e-6) * dt;
    this.soak += ((speed < 4 ? 16 : -6 - speed * .4) - this.soak * .5) * dt * .35; this.soak = clamp(this.soak, 0, 26);
    const burn = p.fuel * dt / .745;                      // kilograms to litres
    this.fuel = Math.max(0, this.fuel - burn);
    if (this.fuel <= 0) this.throttle = 0;
    if (this.nosOn) this.nos = Math.max(0, this.nos - dt * .9);
    this.knockWear = clamp(this.knockWear + (p.knock || 0) * dt * .02 - dt * .0005, 0, 1);
    if (this.coolant > 124) this.damage = clamp(this.damage + (this.coolant - 124) * dt * .004, 0, 1);
    for (let i = 0; i < 4; i++) T.heat(this.tyres[i], (i < 2 ? this.slipF : this.slipR) * speed * .05, speed, dt, this.S);
    return this;
  }

  /** The numbers the garage and the HUD want: a pull on the rollers, the gearing and what the air allows. */
  sheet() {
    const dy = E.dyno(this.E, { ...this.S, heatSoak: 0 });
    const gearsN = this.D.gears.length;
    const pull = v => { let f = 0; for (let g = 0; g < gearsN; g++) { const r = D.rpmAt(this.D, v, g); if (r > this.E.limit || r < 1100) continue; f = Math.max(f, D.wheelForce(this.D, Math.max(0, this.torqueAt(r, 1)), g)); } return f; };
    const roll = v => T.rolling(this.tyres[0], this.weight * G, v);
    const top = A.topSpeed(pull, this.B, { ...this.S, roll }, 150);
    const gearedTop = D.geared(this.D);
    const L = this.loads(0), f = A.forces(this.B, 55, this.S);
    return {
      hp: dy.peakHp, hpRpm: dy.peakHpRpm, nm: dy.peakNm, nmRpm: dy.peakNmRpm, curve: dy.curve,
      weight: this.weight, power2weight: dy.peakHp / (this.weight / 1000),
      cd: A.cd(this.B), area: A.frontal(this.B), drag55: f.drag, down55: f.front + f.rear, balance: A.balance(this.B, 55, this.S),
      top: Math.min(top, gearedTop), topLimit: top < gearedTop ? 'air' : 'gearing',
      front: L.front, rear: L.rear, grip: this.traction(0).n,
    };
  }
}

/** Drag strip: let the car go from a standstill and write down the lights. */
export function strip(car, metres = 402.336, dt = 1 / 240) {
  const c = car;
  for (const t of c.tyres) t.temp = Math.max(t.temp, 330);          // the burnout before the lights
  c.v = 0; c.x = 0; c.z = 0; c.gear = 0; c.rpm = c.E.limit * .55; c.clutch = 1;
  let d = 0, t = 0, sixty = 0, hundred = 0, eighth = 0, mph60 = 26.8224, kph100 = 27.778;
  while (d < metres && t < 60) {
    c.step(dt, { throttle: 1, steer: 0, brake: 0 });
    d += Math.abs(c.v) * dt; t += dt;
    if (!sixty && c.v >= mph60) sixty = t;
    if (!hundred && c.v >= kph100) hundred = t;
    if (!eighth && d >= 201.168) eighth = t;
  }
  return { et: t, trap: c.v * 2.23694, sixty, hundred, eighth, gear: c.gear, rpm: c.rpm };
}
