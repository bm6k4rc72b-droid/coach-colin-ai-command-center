/**
 * Selfie skin view: synthetic faces with a known red patch, dark patch and
 * highlight must light up the matching maps in the right zone, and tone
 * must read the ITA° band of the skin colour.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITA_BANDS, analyse, itaBand, paint } from '../../public/astra/showcase/selfieview.js';

function face({ w = 120, h = 160, skin = [205, 150, 120], red = null, dark = null, shine = null } = {}) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      const inFace = ((x - w / 2) / (w * 0.38)) ** 2 + ((y - h / 2) / (h * 0.45)) ** 2 < 1;
      let c = inFace ? [...skin] : [20, 30, 60];
      const at = (p) => p && Math.hypot(x - p.x, y - p.y) < p.r;
      if (inFace && at(red)) c = [Math.min(255, skin[0] + 25), skin[1] - 35, skin[2] - 20];
      if (inFace && at(dark)) c = skin.map((v) => v - 40);
      if (inFace && at(shine)) c = [250, 248, 245];
      data.set([...c, 255], i);
    }
  }
  return { width: w, height: h, data };
}

test('a red patch on the cheek lights the redness map in the mid-face', () => {
  const A = analyse(face({ red: { x: 40, y: 80, r: 10 } }));
  const mid = A.zones.find((z) => z.name === 'Mid-face');
  const top = A.zones.find((z) => z.name === 'Forehead');
  assert.ok(mid.redness > 5, `mid-face redness ${mid.redness}%`);
  assert.ok(top.redness < 1, `forehead redness ${top.redness}%`);
});

test('a dark patch shows on the evenness map, a highlight on the shine map', () => {
  const A = analyse(face({ dark: { x: 60, y: 45, r: 7 }, shine: { x: 60, y: 110, r: 5 } }));
  assert.ok(A.zones[0].evenness > 3, `forehead uneven ${A.zones[0].evenness}%`);
  assert.ok(A.zones[2].shine > 1, `lower-face shine ${A.zones[2].shine}%`);
  assert.equal(A.zones[0].shine, 0);
});

test('an even face marks almost nothing', () => {
  const A = analyse(face());
  for (const z of A.zones) for (const k of ['redness', 'evenness', 'shine']) assert.ok(z[k] <= 2, `${z.name} ${k} ${z[k]}%`);
  assert.equal(A.quality, 'good');
});

test('tone reads ITA° bands from light to deep skin', () => {
  assert.match(analyse(face({ skin: [240, 205, 185] })).tone.band, /light/i);
  assert.match(analyse(face({ skin: [110, 70, 50] })).tone.band, /Brown|Dark/);
  assert.equal(itaBand(60), 'Very light');
  assert.equal(itaBand(-40), 'Dark');
  assert.equal(ITA_BANDS.length, 6);
});

test('paint keeps the photo untouched for "photo" and dims off-skin pixels for a map', () => {
  const img = face();
  const A = analyse(img);
  assert.deepEqual(paint(img, A, 'photo'), img.data);
  const out = paint(img, A, 'redness');
  assert.ok(out[0] < img.data[0], 'background corner dimmed');
});
