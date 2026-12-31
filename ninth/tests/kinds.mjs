// the kinds of car the game knows, read straight from its source
import { readFileSync } from 'node:fs'; const s = readFileSync(new URL('../src/cars.js', import.meta.url), 'utf8'), a = s.indexOf('export const TYPES = {'), b = s.indexOf('};', a); export const TYPES = [...s.slice(a, b).matchAll(/(\w+): \{ m:/g)].map(m => m[1]);
