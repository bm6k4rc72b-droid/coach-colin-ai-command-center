// What the camera can actually see. Two questions, asked thousands of times a frame and answered
// in plan: is it in front of you at all, and is there a building standing in the way?
// Everything close enough to cast a shadow into shot is kept whatever the answer, so nothing
// pops and no shadow goes missing.
import { THREE, abs, min, max, floor, hypot, G } from './core.js'; import * as M from './world.js';

// The city fits in a square; a cell is coarse enough that the march is short and fine enough
// that a street gap between two towers still lets the light through.
const CELL = 10, HALF = 1400, N = (HALF * 2 / CELL) | 0;
const HEIGHT = new Float32Array(N * N);   // the tallest solid standing in each cell
let built = 0;

/** Build the occluder grid once, from everything solid the city put down. */
function build() {
  built = 1;
  for (const s of M.SOLID) {
    // Only things you cannot see past: no fences, railings, kerbs or parked cars.
    if (s.fence || s.rail || s.off || s.h < 6) continue;
    const a0 = floor((s.x0 + HALF) / CELL), a1 = floor((s.x1 + HALF) / CELL);
    const b0 = floor((s.z0 + HALF) / CELL), b1 = floor((s.z1 + HALF) / CELL);
    for (let a = max(0, a0); a <= min(N - 1, a1); a++) for (let b = max(0, b0); b <= min(N - 1, b1); b++) {
      const k = a * N + b; if (s.h > HEIGHT[k]) HEIGHT[k] = s.h;
    }
  }
}

/** Where the eye is, where it looks, and how wide. Set once a frame by the room. */
export const Eye = { x: 0, y: 1.7, z: 0, fx: 0, fz: -1, cos: -1, near: 26, shadow: 56, on: 1, stamp: 0, tested: 0, hidden: 0 };

const F = new THREE.Vector3();

/**
 * Point the view at whatever the camera is doing now.
 *
 * @param {THREE.Camera} camera The camera being drawn from.
 * @param {number} shadow How far the sun's shadow reaches: inside that, nothing is culled.
 */
export function viewTick(camera, shadow = 56) {
  if (!built) build();
  camera.getWorldDirection(F);
  const l = hypot(F.x, F.z) || 1;
  Eye.x = camera.position.x; Eye.y = camera.position.y; Eye.z = camera.position.z;
  Eye.fx = F.x / l; Eye.fz = F.z / l;
  // Half the horizontal field of view, widened by a third, so nothing clips at the edge of the
  // screen when the camera whips round between two of the field's rebuilds.
  const vfov = (camera.fov || 50) * Math.PI / 180, hfov = 2 * Math.atan(Math.tan(vfov / 2) * (camera.aspect || 1.6));
  Eye.cos = Math.cos(min(2.9, hfov * 0.5 * 1.34 + 0.22));
  Eye.shadow = shadow;
  Eye.stamp++;
}

/** Is the point in front of the camera, allowing for its own size? */
export function inView(x, z, r = 1) {
  const dx = x - Eye.x, dz = z - Eye.z, d = hypot(dx, dz);
  if (d < Eye.shadow) return true;                 // close enough to show, or to throw a shadow in
  const dot = (dx * Eye.fx + dz * Eye.fz) / d;
  // The slack grows with the thing's own radius: a wide object straddling the edge still counts.
  return dot >= Eye.cos - r / d;
}

/**
 * Is a building in the way? A short march in plan from the eye to the point: if some cell on the
 * line stands higher than the straight line of sight where it crosses, the point is hidden.
 *
 * @param {number} x Where the thing stands.
 * @param {number} z Where the thing stands.
 * @param {number} top How tall it is: its head has to be hidden too.
 */
export function clear(x, z, top = 2) {
  const dx = x - Eye.x, dz = z - Eye.z, d = hypot(dx, dz);
  if (d < Eye.near) return true;
  const steps = min(96, (d / CELL) | 0);
  if (steps < 2) return true;
  const sx = dx / steps, sz = dz / steps, ey = Eye.y, dy = (top - ey) / steps;
  let px = Eye.x, pz = Eye.z, py = ey;
  for (let i = 1; i < steps; i++) {
    px += sx; pz += sz; py += dy;
    const a = ((px + HALF) / CELL) | 0, b = ((pz + HALF) / CELL) | 0;
    if (a < 0 || b < 0 || a >= N || b >= N) continue;
    // A margin, so a wall you are looking straight along does not blink its own pavement out.
    if (HEIGHT[a * N + b] > max(py, top) + 1.2) return false;
  }
  return true;
}

/**
 * The whole question in one call: in front of the camera, and not behind a building.
 *
 * @param {number} x Where it stands.
 * @param {number} z Where it stands.
 * @param {number} r How wide it is.
 * @param {number} top How tall it is.
 */
export function sees(x, z, r = 1, top = 2) {
  if (!Eye.on) return true;
  Eye.tested++;
  if (!inView(x, z, r)) { Eye.hidden++; return false; }
  if (!clear(x, z, top)) { Eye.hidden++; return false; }
  return true;
}

/** How much of the work the two tests saved on the last frame, for the readout. */
export function viewCost() { const t = Eye.tested, h = Eye.hidden; Eye.tested = Eye.hidden = 0; return { t, h }; }

G.view = Eye;
Eye.test = { sees, clear, inView };
