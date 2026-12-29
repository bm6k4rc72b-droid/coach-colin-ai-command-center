/**
 * The Molecule Theatre's pedestal: the selected compound, built atom by atom
 * and held in the light.
 *
 * One instanced mesh carries every atom, another every bond, and the ribbon
 * and the solvent surface are built once per compound and kept until it is
 * swapped. Switching how it is drawn never rebuilds anything: the radii and
 * colours ease from one setting to the next, which is why a mode change reads
 * as the model breathing rather than as a cut.
 *
 * @module astra/showcase/molecules
 */

import * as THREE from 'three';
import {
  ELEMENTS, FAMILY_COLOUR, backbone, helixRuns, loadMolecules, loadSurface, residueFamily, smoothTrace,
} from './molecule-data.js';
import { GOLD, ICE, hot, label } from './kit.js';

/** How each mode draws an atom and a bond, in ångström. */
export const MODES = {
  sticks: { atom: 0.26, vdw: 0, bond: 0.15, ribbon: 0, surface: 0 },
  ball: { atom: 0.1, vdw: 0.3, bond: 0.12, ribbon: 0, surface: 0 },
  space: { atom: 0, vdw: 1, bond: 0, ribbon: 0, surface: 0 },
  ribbon: { atom: 0.12, vdw: 0, bond: 0.07, ribbon: 1, surface: 0 },
  surface: { atom: 0.2, vdw: 0, bond: 0.12, ribbon: 0, surface: 1 },
};

const SCRATCH = new THREE.Matrix4();
const QUAT = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const DIR = new THREE.Vector3();
const COLOUR = new THREE.Color();
const SPARE = new THREE.Color();

/** The colour of one atom under the chosen scheme. */
export function atomColour(molecule, i, scheme, target = new THREE.Color()) {
  const element = molecule.el[i];
  if (scheme === 'residue') {
    const code = molecule.residues[molecule.own[i]]?.c || 'A';
    return target.set(element === 'U' ? ELEMENTS.U.colour : FAMILY_COLOUR[residueFamily(code)]);
  }
  if (scheme === 'buried') {
    // Open to the solvent is ice; buried in the core is gold.
    return target.set(ICE).lerp(SPARE.set(GOLD), Math.min(1, Math.max(0, (molecule.ao[i] - 0.35) / 0.5)));
  }
  return target.set(ELEMENTS[element].colour);
}

/** Fit the model into the pedestal's light: ångström to room units. */
export function fitScale(molecule) {
  return 2.05 / Math.max(7, molecule.radius);
}

/**
 * How much to fatten the drawing for a long molecule.
 *
 * A 39-residue chain has to be shrunk to fit the pedestal, and true-to-scale
 * bonds then come out as hairs. The rods and balls are drawn thicker as the
 * model gets longer, exactly as a textbook figure does; the space-filling
 * mode is left alone, because there the radius is the point.
 */
export function drawGain(molecule) {
  return Math.min(2.8, Math.max(1, molecule.radius / 11));
}

/* --------------------------------------------------------------- the stage */

export class MoleculeStage {
  constructor(envMap) {
    this.group = new THREE.Group();
    this.envMap = envMap;
    this.molecule = null;
    this.wanted = null;
    this.models = null;
    this.surfaces = new Map();
    this.mode = 'sticks';
    this.scheme = 'element';
    this.reveal = 0;
    this.picked = null;
    this.shown = { atom: 0.26, vdw: 0, bond: 0.15, ribbon: 0, surface: 0 };
    this.spin = 0;
    this.listeners = [];

    this.inner = new THREE.Group();
    this.group.add(this.inner);

    this.atomMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff, metalness: 0.25, roughness: 0.22, envMap, envMapIntensity: 0.7,
      emissive: 0xffffff, emissiveIntensity: 0.28, transparent: true, opacity: 0.97,
    });
    // Each instance glows its own colour, so the scheme reads in the dark.
    this.atomMaterial.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n totalEmissiveRadiance *= vColor;\n#endif',
      );
    };
    this.bondMaterial = this.atomMaterial.clone();
    this.bondMaterial.onBeforeCompile = this.atomMaterial.onBeforeCompile;

    // A scan ring that climbs the model while it assembles.
    this.scanner = new THREE.Mesh(
      new THREE.RingGeometry(0.1, 1.5, 64),
      new THREE.MeshBasicMaterial({ color: hot(ICE, 2), transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.scanner.rotation.x = -Math.PI / 2;
    this.inner.add(this.scanner);

    this.tag = null;
    loadMolecules()
      .then((list) => {
        this.models = new Map(list.map((m) => [m.id, m]));
        this.ready = true;
        this.listeners.forEach((fn) => fn(list));
        this.show(this.wanted || list[0].id);
      })
      .catch(() => { this.failed = true; });
  }

  /** Called with the list once the models have loaded. */
  onReady(fn) {
    if (this.models) fn([...this.models.values()]);
    else this.listeners.push(fn);
  }

  /** Put a compound on the pedestal, and rebuild it in front of the visitor. */
  show(id) {
    this.wanted = id;
    if (!this.models || !this.models.has(id) || this.molecule?.id === id) return;
    this.clear();
    const molecule = this.models.get(id);
    this.molecule = molecule;
    this.reveal = 0;
    this.picked = null;
    this.inner.scale.setScalar(fitScale(molecule));
    this.gain = drawGain(molecule);
    this.scanner.scale.setScalar(molecule.radius / 1.5);

    const atoms = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), this.atomMaterial, molecule.count);
    atoms.frustumCulled = false;
    const bonds = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), this.bondMaterial, molecule.bondCount);
    bonds.frustumCulled = false;
    this.atoms = atoms;
    this.bonds = bonds;
    this.inner.add(bonds, atoms);
    this.paint();

    // The ribbon: a tube through the alpha carbons, fat and gold where the
    // chain is helical, thin and cool where it is not.
    const points = smoothTrace(backbone(molecule), 7).map((p) => new THREE.Vector3(...p));
    if (points.length > 3) {
      const curve = new THREE.CatmullRomCurve3(points);
      const tube = new THREE.TubeGeometry(curve, points.length * 2, 0.42, 10, false);
      const helix = helixRuns(molecule);
      const residueAt = (u) => u * (molecule.residues.length - 1);
      const colours = new Float32Array(tube.attributes.position.count * 3);
      const radial = 11;
      for (let i = 0; i < tube.attributes.position.count; i += 1) {
        const ring = Math.floor(i / radial);
        const r = residueAt(ring / Math.max(1, points.length * 2));
        const inHelix = helix.some(([a, b]) => r >= a - 0.5 && r <= b + 0.5);
        COLOUR.copy(inHelix ? hot(GOLD, 1.35) : ICE).multiplyScalar(inHelix ? 1 : 0.6);
        colours.set([COLOUR.r, COLOUR.g, COLOUR.b], i * 3);
      }
      tube.setAttribute('color', new THREE.BufferAttribute(colours, 3));
      this.ribbon = new THREE.Mesh(tube, new THREE.MeshStandardMaterial({
        vertexColors: true, metalness: 0.75, roughness: 0.3, envMap: this.envMap,
        emissive: 0xffffff, emissiveIntensity: 0.22, transparent: true, opacity: 0,
      }));
      this.ribbon.visible = false;
      this.inner.add(this.ribbon);
    }

    // The surface arrives on its own, the moment it is first asked for.
    this.surface = null;
    this.wantSurface = id;
  }

  /** Build the solvent surface for the compound on the pedestal. */
  async buildSurface() {
    const molecule = this.molecule;
    if (!molecule || this.surface || this.surfaceBusy) return;
    this.surfaceBusy = true;
    try {
      const mesh = this.surfaces.get(molecule.id) || await loadSurface(molecule.id);
      this.surfaces.set(molecule.id, mesh);
      if (this.molecule !== molecule) return;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(mesh.position, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(mesh.normal, 3));
      geometry.setIndex(new THREE.BufferAttribute(mesh.index, 1));
      const colours = new Float32Array(mesh.owner.length * 3);
      for (let i = 0; i < mesh.owner.length; i += 1) {
        atomColour(molecule, mesh.owner[i], this.scheme === 'element' ? 'buried' : this.scheme, COLOUR);
        colours.set([COLOUR.r, COLOUR.g, COLOUR.b], i * 3);
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
      this.surface = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({
        vertexColors: true, transparent: true, opacity: 0, metalness: 0.1, roughness: 0.45,
        transmission: 0.35, thickness: 1.2, envMap: this.envMap, side: THREE.DoubleSide, depthWrite: false,
      }));
      this.surface.renderOrder = 2;
      this.inner.add(this.surface);
    } catch (error) {
      this.surfaceFailed = true;
    } finally {
      this.surfaceBusy = false;
    }
  }

  /** Recolour every atom and bond under the current scheme. */
  paint() {
    const molecule = this.molecule;
    if (!molecule || !this.atoms) return;
    for (let i = 0; i < molecule.count; i += 1) this.atoms.setColorAt(i, atomColour(molecule, i, this.scheme, COLOUR));
    this.atoms.instanceColor.needsUpdate = true;
    for (let b = 0; b < molecule.bondCount; b += 1) {
      atomColour(molecule, molecule.bonds[b * 3], this.scheme, COLOUR);
      atomColour(molecule, molecule.bonds[b * 3 + 1], this.scheme, SPARE);
      this.bonds.setColorAt(b, COLOUR.lerp(SPARE, 0.5).multiplyScalar(0.85));
    }
    this.bonds.instanceColor.needsUpdate = true;
    if (this.surface) {
      const mesh = this.surfaces.get(molecule.id);
      const colours = this.surface.geometry.attributes.color;
      for (let i = 0; i < mesh.owner.length; i += 1) {
        atomColour(molecule, mesh.owner[i], this.scheme === 'element' ? 'buried' : this.scheme, COLOUR);
        colours.setXYZ(i, COLOUR.r, COLOUR.g, COLOUR.b);
      }
      colours.needsUpdate = true;
    }
  }

  clear() {
    for (const mesh of [this.atoms, this.bonds, this.ribbon, this.surface]) {
      if (!mesh) continue;
      this.inner.remove(mesh);
      mesh.geometry.dispose();
      if (mesh !== this.atoms && mesh !== this.bonds) mesh.material.dispose();
    }
    if (this.tag) { this.inner.remove(this.tag); this.tag = null; }
    this.atoms = this.bonds = this.ribbon = this.surface = null;
  }

  /** The residue a tapped atom belongs to. */
  pick(object, instanceId) {
    if (!this.molecule || object !== this.atoms) return null;
    return this.molecule.own[instanceId] ?? null;
  }

  /** Lay out every atom and bond for this frame. */
  place(t) {
    const molecule = this.molecule;
    const gain = this.gain || 1;
    const atom = this.shown.atom * gain;
    const bond = this.shown.bond * gain;
    const { vdw } = this.shown;
    const residues = Math.max(1, molecule.residues.length);
    const grown = (i) => {
      // Residues appear in order as the scan climbs, each with a small
      // overshoot, so the chain builds from its N-terminus.
      const due = (molecule.own[i] + 1) / (residues + 1);
      const u = Math.min(1, Math.max(0, (this.reveal - due * 0.85) / 0.18));
      return u <= 0 ? 0 : u * (1 + 0.35 * Math.sin(Math.min(1, u) * Math.PI));
    };
    for (let i = 0; i < molecule.count; i += 1) {
      const element = molecule.el[i];
      const lit = this.picked === null || molecule.own[i] === this.picked;
      let r = (atom + vdw * ELEMENTS[element].radius) * grown(i);
      if (element === 'U') r = Math.max(r, 0.5 * grown(i));
      if (this.picked !== null) r *= lit ? 1.25 : 0.72;
      SCRATCH.makeScale(r, r, r).setPosition(molecule.pos[i * 3], molecule.pos[i * 3 + 1], molecule.pos[i * 3 + 2]);
      this.atoms.setMatrixAt(i, SCRATCH);
    }
    this.atoms.instanceMatrix.needsUpdate = true;
    for (let b = 0; b < molecule.bondCount; b += 1) {
      const i = molecule.bonds[b * 3];
      const j = molecule.bonds[b * 3 + 1];
      const order = molecule.bonds[b * 3 + 2];
      const u = Math.min(grown(i), grown(j));
      const lit = this.picked === null || molecule.own[i] === this.picked || molecule.own[j] === this.picked;
      A.set(molecule.pos[i * 3], molecule.pos[i * 3 + 1], molecule.pos[i * 3 + 2]);
      B.set(molecule.pos[j * 3], molecule.pos[j * 3 + 1], molecule.pos[j * 3 + 2]);
      DIR.subVectors(B, A);
      const length = DIR.length();
      // Order 0 is the copper's coordination: drawn as a thin dashed-looking strut.
      const r = bond * u * (order === 2 ? 1.3 : order === 0 ? 0.55 : 1) * (this.picked !== null && !lit ? 0.5 : 1);
      QUAT.setFromUnitVectors(UP, DIR.normalize());
      SCRATCH.compose(A.addScaledVector(DIR, length / 2), QUAT, new THREE.Vector3(r, length * u, r));
      this.bonds.setMatrixAt(b, SCRATCH);
    }
    this.bonds.instanceMatrix.needsUpdate = true;
    this.atoms.visible = atom + vdw > 0.01;
    this.bonds.visible = bond > 0.004;
    if (this.ribbon) {
      this.ribbon.visible = this.shown.ribbon > 0.01;
      this.ribbon.material.opacity = this.shown.ribbon * Math.min(1, this.reveal * 1.2);
      this.ribbon.material.emissiveIntensity = 0.18 + 0.12 * Math.sin(t * 1.6);
    }
    if (this.surface) {
      this.surface.visible = this.shown.surface > 0.01;
      this.surface.material.opacity = this.shown.surface * 0.42 * Math.min(1, this.reveal);
    }
  }

  /** Name the residue being held, floating beside it. */
  showTag(index) {
    if (this.tag) { this.inner.remove(this.tag); this.tag.material.map.dispose(); this.tag.material.dispose(); this.tag = null; }
    const molecule = this.molecule;
    if (index === null || !molecule) return;
    const residue = molecule.residues[index];
    const [, ca] = molecule.trace[index];
    const tag = label(`${residue.n} ${index + 1}`, { size: 44, width: 420 });
    tag.position.set(molecule.pos[ca * 3], molecule.pos[ca * 3 + 1] + 1.8, molecule.pos[ca * 3 + 2]);
    tag.scale.multiplyScalar(5.5);
    this.inner.add(tag);
    this.tag = tag;
  }

  update(t, s) {
    const wish = s.mol || {};
    if (wish.id && wish.id !== this.wanted) this.show(wish.id);
    if (wish.scheme && wish.scheme !== this.scheme) { this.scheme = wish.scheme; this.paint(); }
    if (wish.mode && wish.mode !== this.mode) {
      this.mode = wish.mode;
      if (this.mode === 'surface') this.buildSurface();
    }
    if ((wish.pick ?? null) !== this.picked) {
      this.picked = wish.pick ?? null;
      this.showTag(this.picked);
    }
    if (!this.molecule) {
      this.scanner.material.opacity = 0;
      return;
    }
    // Real seconds, so the build takes the same time on a slow machine as a
    // fast one.
    const dt = Math.min(0.1, Math.max(0, t - (this.lastT ?? t - 0.016)));
    this.lastT = t;
    const target = MODES[this.mode] || MODES.sticks;
    const ease = 1 - Math.exp(-(s.speed > 0.5 ? 6 : 24) * dt);
    let moved = false;
    for (const key of Object.keys(this.shown)) {
      const next = this.shown[key] + (target[key] - this.shown[key]) * ease;
      if (Math.abs(next - this.shown[key]) > 1e-4) moved = true;
      this.shown[key] = next;
    }
    const was = this.reveal;
    this.reveal = Math.min(1, this.reveal + dt * (s.speed > 0.5 ? 0.62 : 4));
    if (moved || this.reveal !== was || this.pickDirty) this.place(t);
    this.pickDirty = false;

    // The scan ring rides the build, then fades.
    const building = this.reveal < 1;
    this.scanner.material.opacity = building ? 0.33 : Math.max(0, this.scanner.material.opacity - dt * 2.4);
    this.scanner.position.y = (this.reveal * 2 - 1) * this.molecule.radius * 1.05;

    // It turns slowly on its own, and the visitor's look nudges it.
    this.spin += dt * (wish.spin === false ? 0 : 0.42) * (s.speed ?? 1);
    this.inner.rotation.y = this.spin + s.lookX * 0.55;
    this.inner.rotation.x = s.lookY * 0.22;
    this.group.position.y = 2.05 + Math.sin(t * 0.6) * 0.04;
  }
}

/** Station builder: the theatre's pedestal is the stage itself. */
export function theatreHologram(envMap) {
  const stage = new MoleculeStage(envMap);
  return {
    group: stage.group,
    stage,
    pickables: null,
    update: (t, s) => stage.update(t, s),
  };
}

export const THEATRE_HOLOGRAMS = { theatre: theatreHologram };
