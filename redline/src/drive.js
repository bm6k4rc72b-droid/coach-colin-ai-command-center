// Gearbox, clutch, differential and the loss between the flywheel and the road.
// Gearing is where a build is won or thrown away: the engine only makes its power over a narrow band,
// and the gears decide how often you are in it.

/** Rolling radius (m) of a tyre written the way the sidewall writes it: 255/35 R19. */
export function radius(t) {
  const sec = t.width * (t.profile / 100) / 1000;
  return (t.rim * 25.4 / 1000) / 2 + sec * (1 - (t.squash ?? .025));
}

/** Road speed (m/s) for an engine speed in a given gear. */
export const speedAt = (D, rpm, g) => rpm * Math.PI / 30 * radius(D.tyre) / (D.gears[g] * D.final);

/** Engine speed for a road speed in a given gear. */
export const rpmAt = (D, v, g) => Math.abs(v) / radius(D.tyre) * D.gears[g] * D.final * 30 / Math.PI;

/** What reaches the road: flywheel torque through the gears, less the drivetrain's cut. */
export function wheelForce(D, torque, g) {
  const loss = 1 - (D.loss ?? (D.layout === 'awd' ? .17 : .13));
  return torque * D.gears[g] * D.final * loss / radius(D.tyre);
}

/** The gear that pulls hardest at this speed, and what it pulls. Used by the car and by the auto box. */
export function best(D, v, torqueAt) {
  let bg = 0, bf = -1e9;
  for (let g = 0; g < D.gears.length; g++) {
    const r = rpmAt(D, v, g);
    if (r > D.limit * 1.02 || r < D.idle * .8) continue;
    const f = wheelForce(D, torqueAt(r), g);
    if (f > bf) { bf = f; bg = g; }
  }
  return { gear: bg, force: bf };
}

/**
 * How the two driven wheels share the torque. An open diff gives both wheels whatever the slipping one
 * will take; a limited slip holds them together until the difference gets past its lock.
 */
export function split(D, loadL, loadR, gripL, gripR) {
  const lock = D.lsd ?? 0;                       // 0 open, 1 welded
  const even = .5, bias = (gripL + 1e-6) / (gripL + gripR + 2e-6);
  const k = even * lock + bias * (1 - lock);
  return { l: k, r: 1 - k };
}

/** Where the drive goes between the axles. */
export const axleSplit = D => D.layout === 'fwd' ? { f: 1, r: 0 } : D.layout === 'rwd' ? { f: 0, r: 1 } : { f: D.awdFront ?? .4, r: 1 - (D.awdFront ?? .4) };

/**
 * Shift time in seconds. A clutch pedal and a stick cost real time; a twin clutch barely lifts.
 * A flat-foot shift on an anti-lag car keeps the turbo lit, which is why it feels like cheating.
 */
export const shiftTime = D => D.box === 'dct' ? .06 : D.box === 'sequential' ? .11 : D.box === 'auto' ? .28 : .34;

/** Does this gearbox hold the boost while it shifts? */
export const holdsBoost = D => !!D.flatfoot && (D.box === 'dct' || D.box === 'sequential');

/** A set of gears spread between two ratios, the way a close-ratio kit is cut. */
export function ladder(first, last, n, spread = 1) {
  const out = []; const k = Math.pow(last / first, 1 / (n - 1));
  for (let i = 0; i < n; i++) out.push(+(first * Math.pow(k, i * spread + (1 - spread) * i)).toFixed(3));
  return out;
}

/** Road speed at the limiter in top gear: what the gearing will let you see, before the air gets a say. */
export const geared = D => speedAt(D, D.limit, D.gears.length - 1);

export const BASE_DRIVE = {
  layout: 'rwd', box: 'manual', gears: [3.54, 2.11, 1.45, 1.0, .82, .68], final: 3.9,
  lsd: .55, loss: .13, idle: 850, limit: 7000, flatfoot: 0,
  tyre: { width: 245, profile: 40, rim: 18, compound: 'sport' },
};
