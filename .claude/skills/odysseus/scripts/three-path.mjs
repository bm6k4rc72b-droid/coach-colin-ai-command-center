// Where three.js is. The full repo has it vendored; an installed plugin leaves that file out (over 256 KiB),
// so there it comes from npm: three 0.170.0, the version vendor/anidoodle/engine/package.json pins.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const skill = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const THREE_VENDOR = path.join(skill, 'vendor', 'anidoodle', 'engine', 'vendor', 'three', 'three.module.js');
const PLACES = [
  THREE_VENDOR,
  path.join(skill, 'node_modules', 'three', 'build', 'three.module.js'),
  path.join(skill, 'vendor', 'anidoodle', 'engine', 'node_modules', 'three', 'build', 'three.module.js'),
];
export const THREE_MISSING = `three.js is not in this copy of Odysseus (installed plugins leave it out): run "npm install three@0.170.0" in the skill folder (${skill}), or get the full repo: git clone https://github.com/shihaanhussain/odysseus`;

// The first copy that exists, or null
export function findThree() { return PLACES.find(p => fs.existsSync(p)) || null; }
// The path a page should load: the copy found, else the vendored path (so importing a script never fails; needThree() refuses later)
export function threePath() { return findThree() || THREE_VENDOR; }
// The copy found, or a plain one-line Error saying how to get it
export function needThree() { const f = findThree(); if (!f) throw new Error(THREE_MISSING); return f; }
