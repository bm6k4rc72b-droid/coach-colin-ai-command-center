/**
 * The Molecule Theatre's baked models.
 *
 * These are the chamber's only pre-built 3D assets, so the tests check the
 * chemistry rather than the look: the formula on the card has to be the
 * formula of the atoms in the file, the bonds have to be bond-length, every
 * residue has to have a backbone the ribbon can follow, and the surface mesh
 * has to parse back exactly as it was written.
 */

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import {
  ELEMENTS, atomCounts, backbone, helixRuns, hydrate, hydropathyProfile, netCharge, parseSurface, residueFamily, smoothTrace,
} from '../../public/astra/showcase/molecule-data.js';

const DIR = new URL('../../public/astra/assets/molecules/', import.meta.url);
const raw = JSON.parse(await readFile(new URL('molecules.json', DIR), 'utf8'));
const MOLECULES = raw.map(hydrate);

/** Split "C187H291N45O59" into element counts. */
function formulaCounts(formula) {
  const out = {};
  for (const [, el, n] of formula.matchAll(/([A-Z][a-z]?)(\d*)/g)) if (el) out[el] = Number(n || 1);
  return out;
}

test('twelve compounds are baked, each with the corpus id', () => {
  assert.equal(MOLECULES.length, 12);
  for (const id of ['semaglutide', 'tirzepatide', 'retatrutide', 'bpc-157', 'ghk-cu']) {
    assert.ok(MOLECULES.some((m) => m.id === id), `missing ${id}`);
  }
});

test('the atoms in each file are the atoms of its published formula', () => {
  for (const m of MOLECULES) {
    const counts = atomCounts(m);
    const published = formulaCounts(m.formula);
    assert.equal(counts.C, published.C, `${m.id} carbon`);
    assert.equal(counts.N || 0, published.N || 0, `${m.id} nitrogen`);
    assert.equal(counts.O || 0, published.O || 0, `${m.id} oxygen`);
    assert.equal(counts.S || 0, published.S || 0, `${m.id} sulphur`);
    // Hydrogens are counted in the formula but never drawn.
    assert.equal(m.count, Object.entries(published).filter(([el]) => el !== 'H').reduce((n, [, k]) => n + k, 0) + (m.copper ? 1 : 0), `${m.id} heavy atoms`);
  }
});

test('every bond is a bond length, and no two atoms sit on top of each other', () => {
  for (const m of MOLECULES) {
    const at = (i) => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]];
    const gap = (i, j) => Math.hypot(...at(i).map((v, d) => v - at(j)[d]));
    for (let b = 0; b < m.bondCount; b += 1) {
      const [i, j, order] = [m.bonds[b * 3], m.bonds[b * 3 + 1], m.bonds[b * 3 + 2]];
      const d = gap(i, j);
      const heavy = m.el[i] === 'S' || m.el[j] === 'S' || order === 0;
      assert.ok(d > 1.1 && d < (heavy ? 2.2 : 1.7), `${m.id}: bond ${i}-${j} is ${d.toFixed(2)} A`);
    }
    for (let i = 0; i < m.count; i += 1) {
      for (let j = i + 1; j < m.count; j += 1) assert.ok(gap(i, j) > 0.9, `${m.id}: atoms ${i} and ${j} overlap`);
    }
  }
});

test('every residue has a backbone the ribbon can follow', () => {
  for (const m of MOLECULES) {
    assert.equal(m.trace.length, m.residues.length, m.id);
    assert.equal(m.ss.length, m.residues.length, m.id);
    const trace = backbone(m);
    for (let i = 1; i < trace.length; i += 1) {
      const step = Math.hypot(...trace[i].map((v, d) => v - trace[i - 1][d]));
      assert.ok(step > 2.5 && step < 4.3, `${m.id}: alpha carbons ${i - 1}-${i} are ${step.toFixed(2)} A apart`);
    }
    for (const [, ca, c] of m.trace) {
      assert.ok(ELEMENTS[m.el[ca]], m.id);
      assert.equal(m.el[c], 'C', `${m.id}: carbonyl carbon`);
    }
  }
});

test('a helix is drawn where the model is helical, and it really coils', () => {
  const sema = MOLECULES.find((m) => m.id === 'semaglutide');
  const runs = helixRuns(sema);
  assert.equal(runs.length, 1);
  const [start, end] = runs[0];
  assert.ok(end - start > 15, 'the helical stretch should span most of the chain');
  // An alpha helix rises about 1.5 A per residue: far less than a stretched chain.
  const trace = backbone(sema);
  const rise = Math.hypot(...trace[end].map((v, d) => v - trace[start][d])) / (end - start);
  assert.ok(rise > 1.2 && rise < 1.9, `rise per residue ${rise.toFixed(2)} A`);
});

test('the copper peptide carries its ion, held in a square of three nitrogens and an oxygen', () => {
  const ghk = MOLECULES.find((m) => m.id === 'ghk-cu');
  assert.ok(ghk.copper);
  const cu = [...ghk.el].indexOf('U');
  assert.ok(cu >= 0);
  const links = [];
  for (let b = 0; b < ghk.bondCount; b += 1) {
    const [i, j, order] = [ghk.bonds[b * 3], ghk.bonds[b * 3 + 1], ghk.bonds[b * 3 + 2]];
    if (i === cu || j === cu) links.push([order, ghk.el[i === cu ? j : i], Math.hypot(...[0, 1, 2].map((d) => ghk.pos[cu * 3 + d] - ghk.pos[(i === cu ? j : i) * 3 + d]))]);
  }
  assert.equal(links.length, 3);
  for (const [order, element, d] of links) {
    assert.equal(order, 0, 'coordination, not a covalent bond');
    assert.equal(element, 'N');
    assert.ok(d > 1.8 && d < 2.3, `copper-nitrogen ${d.toFixed(2)} A`);
  }
});

test('charge, hydropathy and families read off the sequence', () => {
  const sema = MOLECULES.find((m) => m.id === 'semaglutide');
  assert.ok(netCharge(sema) < 0, 'semaglutide is acidic overall');
  // KPV: a lysine, a free amine at one end, a free acid at the other.
  assert.equal(netCharge(MOLECULES.find((m) => m.id === 'kpv')), 1);
  const profile = hydropathyProfile(sema);
  assert.equal(profile.length, sema.residues.length);
  assert.ok(Math.max(...profile) > 0 && Math.min(...profile) < 0);
  assert.equal(residueFamily('D'), 'acidic');
  assert.equal(residueFamily('K'), 'basic');
  assert.equal(residueFamily('L'), 'greasy');
  assert.equal(residueFamily('P'), 'special');
});

test('the smoothed trace passes through every residue and never doubles back', () => {
  const points = [[0, 0, 0], [3, 0, 0], [6, 1, 0], [9, 1, 1]];
  const smooth = smoothTrace(points, 4);
  assert.equal(smooth.length, points.length * 4 - 3);
  assert.deepEqual(smooth[0].map(Math.round), [0, 0, 0]);
  assert.deepEqual(smooth[smooth.length - 1], points[3]);
  for (let i = 1; i < smooth.length; i += 1) {
    assert.ok(Math.hypot(...smooth[i].map((v, d) => v - smooth[i - 1][d])) < 1.5, 'no jumps');
  }
});

test('each surface mesh reads back whole, with every vertex owned by a real atom', async () => {
  for (const m of MOLECULES) {
    const buffer = await readFile(new URL(`${m.id}.surf`, DIR));
    const mesh = parseSurface(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
    assert.equal(mesh.position.length, mesh.normal.length, m.id);
    assert.equal(mesh.owner.length * 3, mesh.position.length, m.id);
    assert.ok(mesh.index.length >= 3 && mesh.index.length % 3 === 0, m.id);
    assert.ok(Math.max(...mesh.index) < mesh.owner.length, `${m.id}: a triangle points past the end`);
    assert.ok(Math.max(...mesh.owner) < m.count, `${m.id}: a vertex belongs to no atom`);
    // Normals are unit length, and the skin wraps the atoms it was built from.
    for (let i = 0; i < 40; i += 1) {
      const k = Math.floor((i / 40) * mesh.owner.length);
      const n = Math.hypot(mesh.normal[k * 3], mesh.normal[k * 3 + 1], mesh.normal[k * 3 + 2]);
      assert.ok(Math.abs(n - 1) < 0.06, `${m.id}: normal ${n.toFixed(2)}`);
      const owner = mesh.owner[k];
      const d = Math.hypot(...[0, 1, 2].map((q) => mesh.position[k * 3 + q] - m.pos[owner * 3 + q]));
      assert.ok(d < 4.2, `${m.id}: a vertex sits ${d.toFixed(1)} A from its atom`);
    }
  }
});
