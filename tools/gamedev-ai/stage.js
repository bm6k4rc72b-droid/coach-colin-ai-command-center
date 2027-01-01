// Plays the packed effects in a game's own scene: each one is built once, kept, and started again wherever it is needed.
import { Group } from 'three'; import FX from './fx.js';
export { FX };
export function stage(scene, cap = 2) {
  const pool = {}, all = [], make = n => { const g = new Group(), e = FX[n].make({ scene: g }); g.visible = false; g.position.y = -900; scene.add(g); const o = { n, g, e, t: 0, to: 0, on: false, at: 0 }; (pool[n] ||= []).push(o); all.push(o); return o; };
  let wait = null, tickN = 0;
  return { all,
    // drawn once, far under the floor, so the first real use does not stop the picture
    warm(names) { wait = names.slice(); },
    play(n, p, o = {}) { const L = pool[n] || []; let q = L.find(x => !x.on) || (L.length < cap ? make(n) : L.reduce((a, b) => a.at < b.at ? a : b)); const d = FX[n].def; q.e.set({ ...d, ...(o.set || {}) }); q.t = o.from || 0; q.to = Math.min(o.to ?? 1e9, q.e.timeline.duration - .001); q.rate = o.rate || 1; q.at = ++tickN; q.on = true; q.follow = o.follow; q.still = o.still; q.warm = 0; const s = o.s || 1; q.g.scale.setScalar(s); q.g.position.copy(p); q.g.position.y += (o.y || 0) - q.e.layout.supportY * s * (o.mid ? 0 : 1); q.g.rotation.set(0, o.ry || 0, 0); q.g.visible = true; q.e.update(q.t); return q; },
    tick(dt) { if (wait) { for (const q of all) if (q.warm === 2) { q.g.visible = q.on; q.warm = 0; } else if (q.warm) q.warm++; if (wait.length && !all.some(q => q.warm)) { const q = make(wait.shift()); q.e.set(FX[q.n].def); q.e.update(q.e.timeline.duration * .4); q.g.visible = true; q.warm = 1; } if (!wait.length && !all.some(q => q.warm)) wait = null; }
      for (const q of all) { if (!q.on) continue; q.t += dt * q.rate; if (q.t >= q.to) { q.on = false; q.g.visible = false; continue; } if (q.follow) { const y = q.g.position.y; q.g.position.x = q.follow.x; q.g.position.z = q.follow.z; q.g.position.y = y; } q.e.update(q.t); } },
    clear() { for (const q of all) { q.on = false; q.warm = 0; q.g.visible = false; } }, busy: () => all.filter(q => q.on).map(q => q.n) };
}
