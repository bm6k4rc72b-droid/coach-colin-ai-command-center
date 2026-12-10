// ===== The cast in console-grade PBR: the jarls, the lawspeaker, Hild, the völva, the merchant and the three enemy
// kinds, each a textured model made like Bjorn's (Higgsfield image-to-3D from a full-body reference, auto-rigged with
// tools/mifblender/models/char_rig.py). They decode in the background after the world is up and swap in as they land;
// one geometry and texture set is shared by everyone wearing it. Enemies get their own copy of the material so each
// can flash when struck. Townsfolk and guards keep the shapes-built look. =====
const CAST_GLB = {
  eirik: /*__EIRIK_GLB__*/ '', thorvald: /*__THORVALD_GLB__*/ '', hild: /*__HILD_GLB__*/ '', sigrid: /*__SIGRID_GLB__*/ '', ulfhild: /*__ULFHILD_GLB__*/ '',
  grani: /*__GRANI_GLB__*/ '', cutthroat: /*__CUTTHROAT_GLB__*/ '', wolfhead: /*__WOLFHEAD_GLB__*/ '', berserker: /*__BERSERKER_GLB__*/ '',
};
// which character wears which model (by the name its look was built with), and how far its arms hang out
const CAST_OF = { Eirik: 'eirik', Thorvald: 'thorvald', 'Thorvald Grimsson': 'thorvald', Hild: 'hild', Sigrid: 'sigrid', Ulfhild: 'ulfhild', Grani: 'grani', 'Circle Cutthroat': 'cutthroat', 'Wolf-head Raider': 'wolfhead', Berserker: 'berserker' };
// enemies go by their kind (a named foe like the berserker chief keeps his kind's look)
const CAST_FOE = { cutthroat: 'cutthroat', wolfhead: 'wolfhead', huskarl: 'wolfhead', reaver: 'wolfhead', berserker: 'berserker', reaverBrute: 'berserker', warlord: 'berserker', champion: 'thorvald' };
const CAST_ARMS = { eirik: 0.08, berserker: 0.16, wolfhead: 0.07, grani: 0.07 };
const CAST = { models: {}, loading: false, applied: 0, foe: CAST_FOE };
async function loadCastModels() {
  if (CAST.loading) return; CAST.loading = true;
  for (const [k, b64] of Object.entries(CAST_GLB)) {
    if (!b64) continue;
    try { CAST.models[k] = await parseCharGLB(b64); } catch (e) { console.warn('cast model ' + k + ' unavailable', e && e.message); }
    await new Promise((r) => setTimeout(r, 0)); // let frames through between models
  }
}
function castModelFor(ch) { const k = ch && ch.o && CAST_OF[ch.o.name]; return k ? [k, CAST.models[k]] : [k, null]; }
function applyCastModels() {
  for (const p of NPCS) {
    const ch = p.ch; if (!ch || ch.model) continue; const [k, m] = castModelFor(ch); if (!m) continue;
    bindCharModel(ch, m, m.mat, CAST_ARMS[k] ?? 0.05); CAST.applied++;
  }
  for (const e of ENEMIES) {
    const ch = e.ch; if (!ch || ch.model) continue; const k = CAST_FOE[e.type], m = k && CAST.models[k]; if (!m) continue;
    const mat = m.mat.clone(); mat.onBeforeCompile = m.mat.onBeforeCompile; mat.customProgramCacheKey = m.mat.customProgramCacheKey; mat.emissive = new THREE.Color(0, 0, 0);
    bindCharModel(ch, m, mat, CAST_ARMS[k] ?? 0.05); e.mat = mat; CAST.applied++;
  }
}
// new enemies arrive all game long (invasion waves, sieges): dress anyone new each frame, which costs a lookup
const _updateLODCast = updateLOD;
updateLOD = function () { if (Object.keys(CAST.models).length) applyCastModels(); _updateLODCast(); };
