// Tyres: everything the car does, it does through four patches of rubber the size of a hand.
// Grip is not a single number. It depends on how hard the tyre is pressed down, how hot it is,
// how much it is sliding, and what it is made of — and it runs out of road the moment you ask for
// braking and cornering at the same time.

export const COMPOUND = {
  street:  { mu: 1.00, peak: 318, band: 64, wear: .25, wet: .92, warm: 1.4, name: 'All-season street' },
  sport:   { mu: 1.16, peak: 336, band: 54, wear: .45, wet: .74, warm: 1.0, name: 'Summer sport' },
  semi:    { mu: 1.34, peak: 350, band: 44, wear: .75, wet: .48, warm: .75, name: 'Semi-slick' },
  slick:   { mu: 1.50, peak: 364, band: 38, wear: 1.0, wet: .22, warm: .55, name: 'Track slick' },
  drag:    { mu: 1.78, peak: 348, band: 40, wear: 1.5, wet: .20, warm: .7, name: 'Drag radial' },
  snow:    { mu: .86, peak: 288, band: 72, wear: .35, wet: 1.0, warm: 1.8, name: 'Winter' },
};

/** Contact patch area (cm^2): wider tyre and softer pressure spread the load over more rubber. */
export const patch = T => (T.load || 4000) / (T.psi * 6894.76) * 1e4 * (1 + (T.width - 225) / 2200);

/**
 * How much grip is left once the tyre is leaned on. Rubber is not linear: double the load and you get
 * less than double the grip, which is why weight transfer costs lap time and why downforce is free grip.
 */
export const loadSens = (N, ref = 4000) => Math.pow(ref / Math.max(300, N), .16);

/** Temperature window. Cold rubber slides, cooked rubber greases. */
export function heatGrip(C, T) {
  const x = (T - C.peak) / C.band;
  return Math.max(.70, 1 - x * x * .38);
}

/** Pressure window: too soft and the carcass rolls over, too hard and the patch goes narrow. */
export function psiGrip(T) {
  const want = T.wantPsi ?? 32, x = (T.psi - want) / 7;
  return Math.max(.72, 1 - x * x * .18);
}

/**
 * The slip curve. Grip climbs steeply with a little slip, peaks just past it, and falls away once the
 * tyre is properly sliding. Both braking and cornering read from this one shape.
 */
export function slipGrip(slip, C) {
  const s = Math.abs(slip), p = C.sharp ?? .12;
  if (s <= p) return Math.sin(Math.PI / 2 * (s / p));
  const over = (s - p) / (.55 + (C.band || 40) / 160);
  return Math.max(.62, 1 - over * over * .38);
}

/**
 * All of it together: the force (newtons) one tyre can put down right now.
 * `down` is the load on it including aero, `slip` the slip ratio or angle in the same units the curve expects.
 */
export function grip(T, down, slip, S = {}) {
  const C = COMPOUND[T.compound] || COMPOUND.sport;
  const wet = S.wet ? C.wet : 1, worn = 1 - .3 * Math.min(1, T.wear || 0);
  const w = 1 + (T.width - 245) / 1400;                           // wider is more, with less and less to gain
  return down * C.mu * w * loadSens(down) * heatGrip(C, T.temp ?? 300) * psiGrip(T) * slipGrip(slip, C) * wet * worn;
}

/** The circle: a tyre only has so much to give, however you spend it between turning and stopping. */
export function circle(long, lat, max) {
  const m = Math.hypot(long, lat);
  if (m <= max || m === 0) return { long, lat, over: 0 };
  const k = max / m;
  return { long: long * k, lat: lat * k, over: m / max - 1 };
}

/** Rubber takes heat from sliding and loses it to the air. Rolling resistance warms it gently. */
export function heat(T, slide, v, dt, S = {}) {
  const C = COMPOUND[T.compound] || COMPOUND.sport;
  const amb = (S.T ?? 298) - 1;
  const inHeat = (slide * slide * 2.1 + Math.abs(v) * .02) * (1.4 - C.warm * .3);
  const out = (T.temp - amb) * (.055 + Math.abs(v) * .0016);
  T.temp = Math.max(amb, (T.temp ?? amb) + (inHeat - out) * dt);
  T.wear = Math.min(1, (T.wear || 0) + slide * slide * C.wear * 2.4e-5 * dt);
  return T.temp;
}

/** Rolling drag (N): hot, wide, soft tyres cost more than hard narrow ones. */
export const rolling = (T, N, v) => N * (.0095 + (T.width - 200) * 6e-6 + Math.max(0, 34 - T.psi) * 2.4e-4) * (1 + Math.abs(v) / 180);

export const BASE_TYRE = { width: 245, profile: 40, rim: 18, compound: 'sport', psi: 32, wantPsi: 32, temp: 312, wear: 0 };
