// Explosions solved as real fluids in Blender (tools/mantaflow), laid over every vehicle explosion and every heavy blast.
const _flipMake = /*__FLIP__*/ null; let FLIPS = null;
const flipBoom = (p, R) => { FLIPS ||= _flipMake(THREE, scene, { max: 10 }); const g = groundAt(p.x, p.z, p.y + 1), low = p.y - g < R * 0.6, at = { x: p.x, y: low ? g : p.y - R * 0.5, z: p.z }; FLIPS.boom(at, R * 1.5, { t: Math.min(3, 1.5 + R * 0.1), c: [4.2, 1.5, 0.34] }); if (low) FLIPS.dust({ x: p.x, y: g, z: p.z }, R * 2, { a: 0.7 }); };
const _boomFlip = boom; boom = function (p, R, dmg, by) { _boomFlip(p, R, dmg, by); flipBoom(p, R); };
const _wbFlip = worldBlast; worldBlast = function (hit, radius, dmg, opt = {}) { const r = _wbFlip(hit, radius, dmg, opt); if (hit && hit.p && dmg >= 30 && radius >= 2.6 && hit.kind !== 'foe') flipBoom(hit.p, radius); return r; };
const _hudFlip = updateCombatHud; updateCombatHud = function (dt) { _hudFlip(dt); if (FLIPS) { FLIPS.lit.value = ENV && ENV.daylight !== undefined ? 0.35 + ENV.daylight : 1; FLIPS.tick(dt, camera); } };

setTimeout(() => { if (window.__game) window.__game._flips = () => FLIPS; }, 0);
