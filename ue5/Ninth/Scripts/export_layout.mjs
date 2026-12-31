// Export the web game's island plan into Content/Data/city_layout.json.
// Reads ninth/src/map.js constants and ninth/src/real.js footprints.
// Web units are metres, X east, Z south. The Unreal builder converts to centimetres, Y = web Z.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REAL } from '../../../ninth/src/real.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '..', 'Content', 'Data', 'city_layout.json');

const AX = Array.from({ length: 7 }, (_, i) => -330 + 110 * i);
const SZ = Array.from({ length: 12 }, (_, j) => -396 + 72 * j);
const AW = 9, AS = 14.5, SW = 5.8, SS = 9.8;
const EDGE = { x0: -376, x1: 376, z0: -412, z1: 446 };
const PARK = { x0: AX[2] + AS, x1: AX[4] - AS, z0: SZ[0] + SS, z1: SZ[3] - SS };
const AVN = ['Riverside', 'Ninth', 'Mercer', 'Grand', 'Lantern', 'Orchard', 'East Drive'];
const STN = ['Cloister', 'Alder', 'Birch', 'Parkgate', 'Fulton Row', 'Signal', 'Crossing', 'Tanner', 'Abara', 'Pearl', 'Custom', 'Battery'];
const inPark = (i, j) => i >= 2 && i <= 3 && j >= 0 && j <= 2;
const SPECIAL = { '0,8': 'yard', '2,5': 'plaza', '4,7': 'vale', '1,10': 'market' };

function aabb(ring) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < ring.length; i += 2) {
    x0 = Math.min(x0, ring[i]); x1 = Math.max(x1, ring[i]);
    z0 = Math.min(z0, ring[i + 1]); z1 = Math.max(z1, ring[i + 1]);
  }
  return { x0, x1, z0, z1 };
}

const buildings = [];
for (const [key, [src, list]] of Object.entries(REAL)) {
  const [i, j] = key.split(',').map(Number);
  if (SPECIAL[key] === 'vale') continue;
  for (const [h10, mat, use, tiers] of list) {
    const t0 = tiers[0];
    const ring = t0[2].map(v => v / 10);
    const box = aabb(ring);
    const h = h10 / 10;
    if (box.x1 - box.x0 < 2 || box.z1 - box.z0 < 2) continue;
    buildings.push({
      x: (box.x0 + box.x1) / 2,
      z: (box.z0 + box.z1) / 2,
      w: box.x1 - box.x0,
      d: box.z1 - box.z0,
      h,
      mat, use, src, i, j,
    });
  }
}

const blocks = [];
for (let j = 0; j < 11; j++) {
  for (let i = 0; i < 6; i++) {
    if (inPark(i, j)) continue;
    blocks.push({
      i, j,
      x0: AX[i] + AS, x1: AX[i + 1] - AS,
      z0: SZ[j] + SS, z1: SZ[j + 1] - SS,
      k: SPECIAL[i + ',' + j] || '',
    });
  }
}

const roads = [];
for (let i = 0; i < 7; i++) {
  roads.push({ kind: 'avenue', name: AVN[i], x: AX[i], z0: SZ[0], z1: SZ[11], half: AW });
}
for (let j = 0; j < 12; j++) {
  roads.push({ kind: 'street', name: STN[j], z: SZ[j], x0: AX[0], x1: AX[6], half: SW });
}

const yardBlock = blocks.find(b => b.k === 'yard');
const plaza = blocks.find(b => b.k === 'plaza');
const vale = blocks.find(b => b.k === 'vale');
const market = blocks.find(b => b.k === 'market');
const yard = { x: yardBlock.x0 + 20, z: (yardBlock.z0 + yardBlock.z1) / 2 + 4 };
const square = { x: plaza.x1 - 8, z: (plaza.z0 + plaza.z1) / 2 };
const valePlace = { x: (vale.x0 + vale.x1) / 2, z: (vale.z0 + vale.z1) / 2 };
const vault = { x: valePlace.x, z: valePlace.z + 8 };
const marketPlace = { x: (market.x0 + market.x1) / 2, z: market.z1 - 12 };

const shops = [
  ['paint', 'Fresh Coat', -1, 3, 1], ['paint', 'Fresh Coat', 5, 8, -1], ['paint', 'Fresh Coat', 4, 2, 1],
  ['tools', 'Lock & Barrel', 1, 6, 1], ['tools', 'Lock & Barrel', 4, 9, 1],
  ['cloth', 'Thimble & Thread', 2, 7, 1], ['cloth', 'Thimble & Thread', 5, 4, -1],
  ['food', 'Slice Harbor', 1, 8, 1], ['food', 'Slice Harbor', 3, 4, -1], ['food', 'Slice Harbor', 4, 5, 1], ['food', 'Slice Harbor', 5, 1, -1],
].map(([k, name, i, j, s]) => {
  i = Math.max(0, i);
  return { k, name, x: AX[i] + s * (k === 'paint' ? AS + 1 : AS - 1.2), z: SZ[j] + 36 };
});

const piers = [
  [-376, -470, -150, -122], [-376, -470, 20, 50], [-376, -482, 250, 284],
  [376, 452, -60, -34], [376, 470, 190, 222], [-60, -34, 446, 520], [90, 122, 446, 536],
].map(([a, b, c, d]) => ({ x0: Math.min(a, b), x1: Math.max(a, b), z0: c, z1: d }));

const layout = {
  source: 'ninth/src/map.js + ninth/src/real.js',
  units: 'metres, X east, Z south, Y up',
  avenues: AX, streets: SZ, avenueHalf: AW, streetHalf: SW, sidewalkAve: AS, sidewalkStreet: SS,
  avenueNames: AVN, streetNames: STN,
  edge: EDGE, park: PARK,
  lake: { x: (PARK.x0 + PARK.x1) / 2 + 22, z: (PARK.z0 + PARK.z1) / 2 - 12, rx: 40, rz: 26 },
  bridge: { x0: 330, x1: 700, z0: SZ[4] - 9, z1: SZ[4] + 9 },
  places: {
    yard, square, vale: valePlace, vault, market: marketPlace,
    pier: { x: 106, z: 470 }, boat: { x: 106, z: 566 },
    nellHome: { x: yard.x - 17, z: yard.z + 3 },
    tinoHome: { x: -96, z: 160 },
    orchardCoupe: { x: 212, z: -262 },
    alderPickup: { x: -172, z: SZ[1] + 7.4 },
    paperRoute: [[-208, 110], [-318, 40], [-206, -100], [-96, -178], [14, -106], [98, 40]],
  },
  shops, piers, blocks, roads, buildings,
  valeTower: {
    x: valePlace.x, z: valePlace.z,
    tiers: [
      { w: 52, d: 38, y0: 10, y1: 92 },
      { w: 42, d: 30, y0: 92, y1: 172 },
      { w: 30, d: 22, y0: 172, y1: 236 },
      { w: 16, d: 12, y0: 0, y1: 10 },
    ],
  },
  jobs: [
    { n: 'Night Shift', who: 'nell', pay: 250 },
    { n: 'Repossession', who: 'nell', pay: 600 },
    { n: 'Paper Route', who: 'tino', pay: 700 },
    { n: 'Long Lens', who: 'nell', pay: 900 },
    { n: 'Moving Day', who: 'nell', pay: 1500 },
    { n: 'Soup and Signs', who: 'nell', pay: 1800 },
    { n: 'Parcel Nine', who: 'tino', pay: 5000 },
    { n: 'Last Boat', who: 'nell', pay: 12000 },
  ],
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(layout));
console.log(`wrote ${OUT} buildings=${buildings.length} blocks=${blocks.length} roads=${roads.length}`);
