// Air is the other half of a fast car. Drag is what the engine fights at the top end; downforce is grip you
// cannot buy with tyres. Every number here comes out of the shape the player built, not out of a table.
import { density } from './engine.js';

/**
 * Frontal area (m^2) from the car's own measurements: width, height, ride height and how much of the box it fills.
 * A saloon fills about .83 of its bounding box, a low coupe a little less.
 */
export const frontal = B => (B.width * (B.height - B.ride * .55)) * (B.fill ?? .82);

/**
 * Drag coefficient of the built car. Each part moves it, and the parts argue with each other:
 * a big wing on a slippery body costs more of the top end than the same wing on a brick.
 */
export function cd(B) {
  let c = B.cdBase ?? .34;
  c += (B.wing || 0) * .055;                 // a wing is drag you are choosing to pay for
  c += (B.splitter || 0) * .012;
  c -= (B.diffuser || 0) * .010;             // a diffuser works the air you already dragged under the car
  c -= (B.smooth || 0) * .035;               // flat floor, sealed grille, mirror delete
  c += (B.widebody || 0) * .018;
  c += (B.roofbox || 0) * .09;
  c += Math.max(0, (B.ride - .11)) * .22;    // the higher it sits, the more air goes underneath
  c -= Math.max(0, (.11 - B.ride)) * .16;    // dropping it seals the floor, to a point
  c += (B.vent || 0) * .006;
  return Math.max(.19, c);
}

/** Lift coefficients, front and rear. Negative is downforce. Balance matters as much as the total. */
export function cl(B) {
  const f = -(B.splitter || 0) * .26 - (B.diffuser || 0) * .10 - Math.max(0, .12 - B.ride) * .9 + (B.nose === 'high' ? .07 : 0);
  const r = -(B.wing || 0) * .62 - (B.diffuser || 0) * .34 - (B.ducktail || 0) * .12 + (B.nose === 'high' ? .02 : 0);
  return { f, r };
}

/** Air the car is actually swimming in, given the weather and how high the city sits. */
export const air = (S = {}) => density(S.p ?? 101325, S.T ?? 298, S.rh ?? .4);

/**
 * The three forces air puts on the car at this speed: drag back, and downforce on each axle.
 * `draft` is how deeply the car is sitting in another's wake: 1 is right behind it.
 */
export function forces(B, v, S = {}, draft = 0) {
  const rho = air(S), A = frontal(B), q = .5 * rho * v * v;
  const wake = 1 - .42 * Math.max(0, Math.min(1, draft));       // a tow is worth real speed on a straight
  const L = cl(B);
  const yaw = 1 + .35 * Math.min(1, Math.abs(S.yaw || 0));      // sideways, the car is a much bigger brick
  return {
    drag: q * cd(B) * A * wake * yaw,
    front: -q * L.f * A,
    rear: -q * L.r * A,
    q, rho, area: A, cd: cd(B) * wake,
  };
}

/** Where the air sits on the car: .5 is even, more than .5 means the rear end is carrying it. */
export function balance(B, v, S = {}) {
  const f = forces(B, v, S); const t = f.front + f.rear;
  return t === 0 ? .5 : f.rear / t;
}

/**
 * Top speed: the fastest the car can still out-push the air. Walked up in small steps rather than solved,
 * because a car can be out of breath in one gear and fine in the next.
 */
export function topSpeed(driveAt, B, S = {}, hi = 160) {
  let top = 0;
  for (let v = 4; v <= hi; v += .5) {
    const resist = forces(B, v, S).drag + (S.roll ? S.roll(v) : 180 + v * 2.2);
    if (driveAt(v) > resist) top = v; else if (top > 10 && v > top + 6) break;
  }
  return top;
}

/** A plain body to start from: a street coupe on standard springs. */
export const BASE_BODY = {
  width: 1.84, height: 1.36, ride: .13, fill: .82, cdBase: .34,
  wing: 0, splitter: 0, diffuser: 0, smooth: 0, widebody: 0, roofbox: 0, ducktail: 0, vent: 0, nose: 'low',
};
