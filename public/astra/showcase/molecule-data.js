/**
 * The Molecule Theatre's data layer: the baked models, and the arithmetic the
 * card and the wall screen read from them.
 *
 * The models are built offline by `scripts/astra-molecules/build.py` from each
 * compound's published sequence — real residues, real bonds, with the formula
 * and mass checked against the published ones before anything is written out.
 * Nothing here is measured structure: the shapes are plausible low-energy
 * models, and the chamber says so on the card.
 *
 * This module deliberately knows nothing about Three.js, so the chemistry can
 * be tested on its own.
 *
 * @module astra/showcase/molecule-data
 */

/** Where the baked models live, relative to the chamber. */
export const MOLECULE_BASE = '../assets/molecules/';

/** One character per element in the baked files. */
export const ELEMENTS = {
  C: { name: 'Carbon', colour: '#d8dbe4', radius: 1.7 },
  N: { name: 'Nitrogen', colour: '#6fa8ff', radius: 1.55 },
  O: { name: 'Oxygen', colour: '#ff6b5e', radius: 1.52 },
  S: { name: 'Sulphur', colour: '#f0b75a', radius: 1.8 },
  U: { name: 'Copper', colour: '#ff9a3c', radius: 1.4 },
};

/** Kyte–Doolittle hydropathy: positive is water-shy, negative water-loving. */
export const HYDROPATHY = {
  I: 4.5, V: 4.2, L: 3.8, F: 2.8, C: 2.5, M: 1.9, A: 1.8, G: -0.4, T: -0.7, S: -0.8,
  W: -0.9, Y: -1.3, P: -1.6, H: -3.2, E: -3.5, Q: -3.5, D: -3.5, N: -3.5, K: -3.9, R: -4.5, X: 0.6,
};

/** Charge at blood pH, give or take. */
export const CHARGE = { D: -1, E: -1, K: 1, R: 1, H: 0.1 };

/** How a residue is painted when the model is coloured by chemistry. */
export function residueFamily(code) {
  if (CHARGE[code] < 0) return 'acidic';
  if (CHARGE[code] > 0) return 'basic';
  if ('STNQCY'.includes(code)) return 'polar';
  if ('GP'.includes(code)) return 'special';
  return 'greasy';
}

export const FAMILY_COLOUR = {
  acidic: '#ff6b5e', basic: '#6fa8ff', polar: '#6fd3ff', greasy: '#f0b75a', special: '#c4a0ff',
};

/**
 * Unpack one baked molecule into typed arrays.
 *
 * @param {object} raw An entry of molecules.json.
 * @returns {object} The molecule, with positions in ångström.
 */
export function hydrate(raw) {
  const count = raw.el.length;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < pos.length; i += 1) pos[i] = raw.xyz[i] / 100;
  const bonds = new Uint16Array(raw.bonds.length);
  bonds.set(raw.bonds);
  return {
    ...raw,
    count,
    pos,
    bonds,
    bondCount: bonds.length / 3,
    ao: Float32Array.from(raw.ao, (v) => v / 99),
    radius: Math.max(...Array.from({ length: count }, (_, i) => Math.hypot(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]))),
  };
}

/** Count the atoms of each element, for the formula readout. */
export function atomCounts(molecule) {
  const counts = {};
  for (const ch of molecule.el) counts[ch] = (counts[ch] || 0) + 1;
  return counts;
}

/** Net charge at blood pH: the side chains, plus the free ends. */
export function netCharge(molecule) {
  let total = molecule.cap ? 0 : 1; // free N-terminus
  if (!molecule.amide) total -= 1; // free C-terminal acid
  for (const r of molecule.residues) total += CHARGE[r.c] || 0;
  return Math.round(total * 10) / 10;
}

/** Mean hydropathy over a sliding window, for the wall screen's plot. */
export function hydropathyProfile(molecule, window = 5) {
  const codes = molecule.residues.map((r) => r.c);
  const half = Math.floor(window / 2);
  return codes.map((_, i) => {
    let sum = 0;
    let n = 0;
    for (let k = i - half; k <= i + half; k += 1) {
      if (k < 0 || k >= codes.length) continue;
      sum += HYDROPATHY[codes[k]] ?? 0;
      n += 1;
    }
    return sum / n;
  });
}

/** Runs of helix in the model, as [start, end] residue indices, inclusive. */
export function helixRuns(molecule) {
  const runs = [];
  let start = -1;
  for (let i = 0; i <= molecule.ss.length; i += 1) {
    const helix = molecule.ss[i] === 'H';
    if (helix && start < 0) start = i;
    if (!helix && start >= 0) { runs.push([start, i - 1]); start = -1; }
  }
  return runs;
}

/**
 * The alpha-carbon trace: one point per residue, the spine a ribbon follows.
 *
 * @returns {number[][]} Points in ångström.
 */
export function backbone(molecule) {
  return molecule.trace.map(([, ca]) => [molecule.pos[ca * 3], molecule.pos[ca * 3 + 1], molecule.pos[ca * 3 + 2]]);
}

/** Catmull–Rom through the trace, `per` samples between residues. */
export function smoothTrace(points, per = 6) {
  if (points.length < 2) return points.slice();
  const at = (i) => points[Math.min(points.length - 1, Math.max(0, i))];
  const out = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < per; k += 1) {
      const u = k / per;
      const u2 = u * u;
      const u3 = u2 * u;
      out.push([0, 1, 2].map((d) => 0.5 * (
        2 * p1[d]
        + (p2[d] - p0[d]) * u
        + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u2
        + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * u3
      )));
    }
  }
  out.push(points[points.length - 1].slice());
  return out;
}

/**
 * Read a baked surface mesh.
 *
 * Layout: two little-endian uint32 counts, then per vertex a position as three
 * int16 hundredths-of-a-tenth of an ångström (×200), the index of its nearest
 * atom as uint16 and a normal as four int8; then triangles as uint16 triples.
 *
 * @param {ArrayBuffer} buffer The .surf file.
 * @returns {{ position: Float32Array, normal: Float32Array, owner: Uint16Array, index: Uint16Array }} The mesh.
 */
export function parseSurface(buffer) {
  const head = new Uint32Array(buffer, 0, 2);
  const [vertices, faces] = head;
  let at = 8;
  const raw = new Int16Array(buffer, at, vertices * 3);
  at += vertices * 6;
  const owner = new Uint16Array(buffer.slice(at, at + vertices * 2));
  at += vertices * 2;
  const packed = new Int8Array(buffer, at, vertices * 4);
  at += vertices * 4;
  const index = new Uint16Array(buffer.slice(at, at + faces * 6));
  const position = new Float32Array(vertices * 3);
  const normal = new Float32Array(vertices * 3);
  for (let i = 0; i < vertices; i += 1) {
    for (let d = 0; d < 3; d += 1) {
      position[i * 3 + d] = raw[i * 3 + d] / 200;
      normal[i * 3 + d] = packed[i * 4 + d] / 127;
    }
  }
  return { position, normal, owner, index };
}

/** The models, fetched once. */
let pending = null;

/**
 * Load every baked molecule.
 *
 * @param {Function} [get] Fetch, for tests.
 * @returns {Promise<object[]>} Hydrated molecules.
 */
export function loadMolecules(get = fetch) {
  pending ||= get(`${MOLECULE_BASE}molecules.json`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`molecules ${r.status}`))))
    .then((list) => list.map(hydrate))
    .catch((error) => { pending = null; throw error; });
  return pending;
}

/**
 * Load one molecule's surface mesh.
 *
 * @param {string} id Compound id.
 * @param {Function} [get] Fetch, for tests.
 * @returns {Promise<object>} The parsed mesh.
 */
export function loadSurface(id, get = fetch) {
  return get(`${MOLECULE_BASE}${id}.surf`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`surface ${r.status}`))))
    .then(parseSurface);
}
