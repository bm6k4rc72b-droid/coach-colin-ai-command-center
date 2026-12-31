// Shared odds and ends. One unit is one yard; the field runs along z, goal lines at z = -50 and 50, sidelines at x = -26.65 and 26.65.
export * as THREE from 'three'; import * as THREE from 'three';
export const { sin, cos, abs, min, max, hypot, atan2, sqrt, sign, floor, PI, exp, round, random } = Math, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Qt = () => new THREE.Quaternion();
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => lerp(a, b, 1 - exp(-k * dt)), ease = t => t * t * (3 - 2 * t), step = (a, b, x) => ease(clamp((x - a) / (b - a))), wrap = a => atan2(sin(a), cos(a)), rnd = (a, b) => a + random() * (b - a), pick = a => a[floor(random() * a.length)];
export const Q_ = new URLSearchParams(location.search), TEST = Q_.has('test'), TOUCH = matchMedia('(pointer:coarse)').matches || Q_.has('touch'), YD = 1.09361, HALF = 26.65, HASH = 3.08;
export const TIER = +(Q_.get('tier') ?? (TOUCH ? 0 : (navigator.hardwareConcurrency || 4) > 6 ? 2 : 1));
export const G = { t: 0, slow: 1, mode: 'title', shake: 0 }, bus = {};
export const file = async n => (await fetch('assets/' + n)).arrayBuffer(), unzip = async b => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
export const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1.7, .3, 900);
