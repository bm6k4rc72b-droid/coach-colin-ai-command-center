// Behaviour trees, after the way LimboAI builds them (github.com/limbonaut/limboai, MIT): small tasks that answer yes, no or still busy, joined by ones that choose between them. A choice higher up interrupts one lower down.
import { random, rnd } from './core.js';
export const NO = 0, YES = 1, BUSY = 2; let ids = 0;
const N = (tick, kids = [], exit) => ({ id: ids++, tick, kids, exit });
const mem = (p, n) => p.bt[n.id] ||= {}; export const drop = (n, p) => { const m = p.bt[n.id]; if (m?.on) { m.on = 0; n.exit?.(p, m); } for (const k of n.kids) drop(k, p); };
const run = (n, p, dt) => { const m = mem(p, n), was = m.on, r = n.tick(p, dt, m); m.on = r === BUSY ? 1 : 0; if (r !== BUSY && n.exit && (was || r === YES)) n.exit(p, m); return r; };
// the first child that does not say no; asked again from the top every time, so what matters most always wins
export const first = (...k) => N((p, dt, m) => { for (let i = 0; i < k.length; i++) { const r = run(k[i], p, dt); if (r !== NO) { if (m.last !== undefined && m.last > i) drop(k[m.last], p); m.last = r === BUSY ? i : undefined; return r; } } m.last = undefined; return NO; }, k);
export const inturn = (...k) => N((p, dt, m) => { if (!m.on) m.i = 0; while (m.i < k.length) { const r = run(k[m.i], p, dt); if (r !== YES) return r; m.i++; } return YES; }, k);
export const when = (f, k) => N((p, dt, m) => { if (f(p, dt)) return run(k, p, dt); if (m.on) drop(k, p); return NO; }, [k]);          // only while it is true
export const once = (f, k) => N((p, dt, m) => m.on || f(p, dt) ? run(k, p, dt) : NO, [k]);                                            // true to begin with is enough
export const rest = (a, b, k) => N((p, dt, m) => { if (!m.on && p.age < (m.till ?? 0)) return NO; const r = run(k, p, dt); if (r === YES) m.till = p.age + rnd(a, b); return r; }, [k], (p, m) => { m.till = p.age + rnd(a, b); });   // not again for a while
export const odds = (perSecond, k) => N((p, dt, m) => m.on || random() < perSecond * dt ? run(k, p, dt) : NO, [k]);
export const during = (a, b, k) => N((p, dt, m) => { if (!m.on) m.t = rnd(a, b); if ((m.t -= dt) < 0) { drop(k, p); return YES; } const r = run(k, p, dt); return r === NO ? NO : BUSY; }, [k]);
export const act = (f, exit) => N(f, [], exit); export const think = (tree, p, dt) => run(tree, p, dt);
