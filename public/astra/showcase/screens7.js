/**
 * The Molecule Theatre's wall: the sequence as a ladder, its helical stretch
 * banded in gold, the hydropathy trace under it, and the chemistry read off
 * the model standing on the pedestal.
 *
 * @module astra/showcase/screens7
 */

import { DRAWERS, ink } from './screens.js';
import { ELEMENTS, atomCounts, helixRuns, hydropathyProfile, netCharge } from './molecule-data.js';

const { chrome, text, GOLD, ICE, TEXT, DIM } = ink;

/** The molecule the theatre is holding, handed over by the card. */
let current = null;

/** Tell the wall which model is on the pedestal. */
export function setTheatreMolecule(molecule) { current = molecule; }

function ladder(ctx, w, h, t, s, molecule) {
  const codes = molecule.residues;
  const x0 = w * 0.05;
  const span = w * 0.62;
  const y = h * 0.42;
  const step = span / Math.max(1, codes.length);
  const size = Math.min(h * 0.045, step * 1.05);
  // Gold bands behind the helical stretch.
  for (const [a, b] of helixRuns(molecule)) {
    ctx.fillStyle = 'rgba(240,183,90,0.14)';
    ctx.fillRect(x0 + a * step - 1, y - size * 1.5, (b - a + 1) * step, size * 3);
    text(ctx, 'HELIX', x0 + a * step + ((b - a + 1) * step) / 2, y - size * 1.9, { size: h * 0.022, align: 'center', color: GOLD });
  }
  codes.forEach((r, i) => {
    const x = x0 + i * step;
    const on = s.mol?.pick === i;
    const sweep = Math.max(0, 1 - Math.abs(((t * 0.22) % 1.4) * codes.length - i) / 6);
    ctx.fillStyle = on ? GOLD : `rgba(233,238,248,${0.35 + sweep * 0.5})`;
    ctx.fillRect(x, y - size, Math.max(1.5, step * 0.74), size * 2);
    if (step > h * 0.03) text(ctx, r.c, x + step * 0.37, y + size * 2.9, { size: h * 0.028, align: 'center', color: on ? GOLD : DIM });
  });
  text(ctx, `${codes.length} residues`, x0, y - size * 2.9, { size: h * 0.032, color: ICE });

  // Hydropathy: above the line is water-shy, below it water-loving.
  const prof = hydropathyProfile(molecule);
  const base = h * 0.76;
  const amp = h * 0.11;
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x0, base); ctx.lineTo(x0 + span, base); ctx.stroke();
  ctx.strokeStyle = ICE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  prof.forEach((v, i) => {
    const x = x0 + i * step + step / 2;
    const yy = base - (v / 4.5) * amp;
    if (i === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
  });
  ctx.stroke();
  text(ctx, 'HYDROPATHY · Kyte–Doolittle, window 5', x0, base + h * 0.14, { size: h * 0.026, color: DIM });
}

function theatre(ctx, w, h, t, s) {
  chrome(ctx, w, h, 'MOLECULE THEATRE', 'Models built from published sequences · not measured structures');
  const molecule = current;
  if (!molecule) {
    text(ctx, 'LOADING MODEL…', w * 0.06, h * 0.5, { size: h * 0.05, color: ICE, glow: 10 });
    return;
  }
  ladder(ctx, w, h, t, s, molecule);
  const counts = atomCounts(molecule);
  const x = w * 0.72;
  text(ctx, molecule.id.toUpperCase().replace(/-/g, ' '), x, h * 0.3, { size: h * 0.052, weight: 700, color: GOLD, glow: 10 });
  const rows = [
    ['Formula', molecule.formula],
    ['Mass', `${molecule.mass.toFixed(1)} g/mol`],
    ['Heavy atoms', String(molecule.count)],
    ['Net charge', `${netCharge(molecule) > 0 ? '+' : ''}${netCharge(molecule)} at pH 7.4`],
    ['Longest span', `${molecule.span.toFixed(2)} nm`],
  ];
  rows.forEach(([k, v], i) => {
    const y = h * 0.4 + i * h * 0.082;
    text(ctx, k.toUpperCase(), x, y, { size: h * 0.026, color: DIM });
    text(ctx, v, x, y + h * 0.045, { size: h * 0.04, weight: 700, color: TEXT });
  });
  // Element tally, as a stack of coloured pips.
  let px = x;
  for (const [el, n] of Object.entries(counts)) {
    ctx.fillStyle = ELEMENTS[el].colour;
    ctx.beginPath(); ctx.arc(px, h * 0.9, h * 0.016, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${el === 'U' ? 'Cu' : el}${n}`, px + h * 0.028, h * 0.908, { size: h * 0.03, color: DIM });
    px += h * 0.1;
  }
}

DRAWERS.theatre = theatre;
