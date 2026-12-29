/**
 * The Molecule Theatre's card: pick a compound, choose how it is drawn, and
 * take any residue out of the chain to look at it.
 *
 * @module astra/showcase/cards4
 */

import { PEPTIDES } from '../js/data/peptides.js';
import { chipRow, el, picker } from './cards.js';
import { atomCounts, netCharge } from './molecule-data.js';
import { setTheatreMolecule } from './screens7.js';

const MODES = [
  { id: 'sticks', name: 'Sticks' },
  { id: 'ball', name: 'Ball & stick' },
  { id: 'space', name: 'Space-filling' },
  { id: 'ribbon', name: 'Ribbon' },
  { id: 'surface', name: 'Surface' },
];

const SCHEMES = [
  { id: 'element', name: 'By element' },
  { id: 'residue', name: 'By chemistry' },
  { id: 'buried', name: 'By burial' },
];

const MODE_NOTE = {
  sticks: 'Every bond, drawn as a rod. The quickest way to see what is joined to what.',
  ball: 'Atoms at a fraction of their real size, so the skeleton still shows through.',
  space: 'Atoms at their true van der Waals radius: the shape a water molecule meets.',
  ribbon: 'The chain itself, traced through the alpha carbons — gold where it coils into a helix.',
  surface: 'The solvent-excluded skin, drawn translucent so the chain inside stays visible.',
};

const SCHEME_NOTE = {
  element: 'Carbon pale, nitrogen blue, oxygen red, sulphur gold, copper orange.',
  residue: 'Acidic red, basic blue, polar ice, water-shy gold, glycine and proline violet.',
  buried: 'Ice where the atom is open to water, gold where it is buried in the core.',
};

/**
 * Build the card.
 *
 * @param {object} state Shared chamber state.
 * @param {object} hooks { stage, closer, go, index, say, api }.
 * @returns {Node[]} Card contents.
 */
export function buildTheatreCard(state, hooks) {
  state.mol = state.mol || { id: 'semaglutide', mode: 'sticks', scheme: 'element', pick: null, spin: true };
  const nameOf = (id) => PEPTIDES.find((p) => p.id === id)?.name || id;

  const readout = el('p', { class: 'readout', text: 'Loading the models…' });
  const strip = el('div', { class: 'mol-strip', role: 'list', 'aria-label': 'Residues' });
  const note = el('p', { class: 'cite' });
  const pick = picker('Compound', [{ id: state.mol.id, name: nameOf(state.mol.id) }], state.mol.id, (id) => choose(id));
  const modeRow = chipRow(MODES, state.mol.mode, (m) => { state.mol.mode = m.id; describe(); });
  const schemeRow = chipRow(SCHEMES, state.mol.scheme, (m) => { state.mol.scheme = m.id; describe(); });

  let molecule = null;

  function describe() {
    note.textContent = `${MODE_NOTE[state.mol.mode]} ${SCHEME_NOTE[state.mol.scheme]} Shapes are low-energy models built from the published sequence, not measured structures.`;
  }

  function show() {
    if (!molecule) return;
    const counts = atomCounts(molecule);
    const charge = netCharge(molecule);
    const tally = Object.entries(counts).map(([e, n]) => `${e === 'U' ? 'Cu' : e}${n}`).join(' · ');
    const picked = state.mol.pick;
    readout.replaceChildren(
      el('b', { text: nameOf(molecule.id) }), ` — ${molecule.formula}, `,
      el('span', { class: 'mono', text: `${molecule.mass.toFixed(1)} g/mol` }),
      `. ${molecule.residues.length} residues, ${molecule.count} heavy atoms (${tally}), net charge ${charge > 0 ? '+' : ''}${charge} at blood pH, ${molecule.span.toFixed(2)} nm end to end.`,
      picked === null ? '' : el('span', { text: ` Holding ${molecule.residues[picked].n} ${picked + 1}.` }),
      molecule.note ? el('span', { class: 'mol-note', text: ` ${molecule.note}` }) : '',
    );
  }

  function buildStrip() {
    strip.replaceChildren(...molecule.residues.map((r, i) => el('button', {
      class: `mol-res${molecule.ss[i] === 'H' ? ' helix' : ''}${state.mol.pick === i ? ' on' : ''}`,
      type: 'button', role: 'listitem', title: `${r.n} ${i + 1}`, text: r.c,
      onclick: () => setPick(state.mol.pick === i ? null : i),
    })));
  }

  function sync() {
    strip.querySelectorAll('.mol-res').forEach((b, k) => b.classList.toggle('on', k === state.mol.pick));
    const on = strip.querySelector('.mol-res.on');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    show();
  }

  function setPick(i) {
    state.mol.pick = i;
    sync();
  }

  // Tapping an atom on the pedestal picks its residue too.
  hooks.api.theatreSync = sync;

  function choose(id) {
    state.mol.id = id;
    state.mol.pick = null;
    const stage = hooks.stage();
    molecule = stage?.models?.get(id) || null;
    if (molecule) { setTheatreMolecule(molecule); buildStrip(); show(); }
  }

  // The models arrive a moment after the room does.
  const wire = () => {
    const stage = hooks.stage();
    if (!stage) { setTimeout(wire, 250); return; }
    stage.onReady((list) => {
      pick.select.replaceChildren(...list.map((m) => el('option', { value: m.id, text: nameOf(m.id) })));
      pick.select.value = state.mol.id;
      choose(state.mol.id);
    });
    if (stage.failed) readout.textContent = 'The models could not be loaded here.';
  };
  wire();
  describe();

  hooks.api.theatre = (id) => {
    if (id) { pick.select.value = id; choose(id); }
    hooks.go(hooks.index('theatre'));
  };

  return [
    pick.node,
    modeRow,
    schemeRow,
    readout,
    strip,
    el('div', { class: 'mol-tools' }, [
      el('button', { class: 'chip', type: 'button', text: '⤢ Look closer', onclick: () => hooks.closer() }),
      el('button', {
        class: 'chip',
        type: 'button',
        text: '↻ Build it again',
        onclick: () => { const s = hooks.stage(); if (s) { s.reveal = 0; s.scanner.material.opacity = 0.5; } },
      }),
      el('button', {
        class: 'chip',
        type: 'button',
        text: '⏸ Stop turning',
        onclick: (e) => {
          state.mol.spin = !state.mol.spin;
          e.target.textContent = state.mol.spin ? '⏸ Stop turning' : '▶ Turn it';
        },
      }),
      el('button', { class: 'chip', type: 'button', text: 'Its studies →', onclick: () => hooks.api.studies({ peptide: state.mol.id }) }),
    ]),
    note,
  ];
}
