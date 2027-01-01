// ---- five effects from csdjk/gamedev-ai (MIT), played in this world: a seal for the healing hand, a rift for Undertow, a meteor for the barges, a storm for the masters, a mirror for a broken ward
let WON = null; const WONN = ['astral-seal', 'rift-strike', 'meteor-fall', 'vfx-dark-lightning', 'mirror-fracture'], hexOf = c => { const m = max(...c, .001); return '#' + new THREE.Color(c[0] / m, c[1] / m, c[2] / m).getHexString(); };
const won = (n, p, o) => { WON ||= stage(scene); return WON.play(n, p, o); }, facing = p => atan2(EYE.x - p.x, EYE.z - p.z);
{ const c0 = castPower; castPower = function (i) { const p = POWERS[i], ok = c0(i); if (!ok || !p) return ok;
  if (p.id === 'mend') won('astral-seal', me.pos, { y: .04, s: 1.5, from: 1.66, rate: 1.1, set: { tint: '#ffb347' } });
  else if (p.id === 'still') won('astral-seal', me.pos, { y: .04, s: 2.1, from: 2.2, to: 3.95, rate: .42, set: { tint: '#8fc4ff', points: 9, column: .1, spinRate: .12 } });
  else if (p.id === 'barge') { const h = cast(EYE, aim(), 80), q = h ? h.p.clone() : EYE.clone().addScaledVector(aim(), 40); q.y = max(H(q.x, q.z), q.y - .3); if (q.y > -5) won('meteor-fall', q, { s: 3.2, from: .12, set: { tint: '#ff7a1e', mass: .6 } }); }
  return ok; }; }
{ const p0 = powersTick; powersTick = function (dt) { const s = me.slam, n = TOWS.length; p0(dt); if (s && !me.slam && me.alive) won('meteor-fall', me.pos, { s: 1.7, from: WONHIT, set: { tint: hexOf(sabC()) } }); }; }
const WONHIT = 1.32;
{ const w0 = wardBreak; wardBreak = function () { const p = EYE.clone().addScaledVector(aim(), 3.2); w0(); won('mirror-fracture', p, { mid: 1, s: .8, ry: facing(p), from: .5, to: 2.2, rate: 1.7, set: { tint: hexOf(sabC()) } }); }; }
// the sky comes for the masters when they change their minds, and when they fall
const stormOn = (p, c, s = .62) => won('vfx-dark-lightning', p, { s, from: 1.1, rate: 1.35, set: { tint: hexOf(c) } });
{ const f0 = First.prototype.hurt; First.prototype.hurt = function (...a) { const ph = this.ph, al = this.alive(), r = f0.apply(this, a); if (al && (this.ph !== ph || !this.alive())) stormOn(V3(this.pos.x, H(this.pos.x, this.pos.z), this.pos.z), this.k === 'prec' ? [1, .62, .2] : [1, .12, .2]); return r; }; }
