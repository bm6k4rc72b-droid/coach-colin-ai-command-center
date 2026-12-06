// ===== "Say it your way": type what Bjorn says and Transformers.js (all-MiniLM-L6-v2 sentence embeddings, running in
// the browser) picks the reply that means the same, weighting both the words and the tone (Oath, Shadow, Rune, Crown,
// Threat). The ~23 MB model loads on first use; without a connection, the typed box explains and the buttons still work =====
const SPEAK = { pipe: null, loading: null, model: 'Xenova/all-MiniLM-L6-v2', lib: 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.1/+esm', vecs: new Map(), busy: false };
const TONE_MEANING = { Oath: 'I give you my honest word and promise to protect you', Shadow: 'a quiet secret deal, cunning trickery and bribes', Rune: 'the gods, omens, fate and the seeress', Crown: 'I want power, gold, ships and a high seat', Threat: 'do it or I will hurt you, kill you, drown you', Neutral: 'never mind, goodbye, leave' };
function speakStatus(t) { $('speakStatus').textContent = t; }
async function speakModel() {
  if (FORCE.embed) return FORCE.embed;
  if (SPEAK.pipe) return SPEAK.pipe;
  if (!SPEAK.loading) SPEAK.loading = (async () => {
    const T = await import(/* @vite-ignore */ SPEAK.lib); T.env.allowLocalModels = false;
    const p = await T.pipeline('feature-extraction', SPEAK.model, { dtype: 'q8', device: 'wasm', progress_callback: (x) => { if (x.status === 'progress' && x.file && x.file.endsWith('.onnx')) speakStatus(`Learning the tongue… ${Math.round(x.progress || 0)}%`); } });
    SPEAK.pipe = async (texts) => (await p(texts, { pooling: 'mean', normalize: true })).tolist(); return SPEAK.pipe;
  })().catch((e) => { SPEAK.loading = null; throw e; });
  return SPEAK.loading;
}
const dot3 = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
async function embedCached(embed, texts) {
  const miss = texts.filter((t) => !SPEAK.vecs.has(t));
  if (miss.length) { const out = await embed(miss); miss.forEach((t, i) => SPEAK.vecs.set(t, out[i])); }
  return texts.map((t) => SPEAK.vecs.get(t));
}
async function speakFreely(text) {
  const d = UI_STATE.dialog; text = text.trim(); if (!d || !text || SPEAK.busy) return;
  const opts = d.choices.map((q, i) => ({ q, i })).filter((o) => o.q.ok); if (!opts.length) { speakStatus('Wait for them to finish.'); return; }
  SPEAK.busy = true; speakStatus(SPEAK.pipe || FORCE.embed ? 'Bjorn chooses his words…' : 'Learning the tongue… (first time only)');
  try {
    const embed = await speakModel();
    const lines = opts.map((o) => o.q.c.Text.replace(/\[[^\]]*\]\s*/g, '')), tones = opts.map((o) => TONE_MEANING[o.q.c.Tone || 'Neutral']);
    const [[u], L, Tn] = [await embed([text]), await embedCached(embed, lines), await embedCached(embed, tones)];
    let best = -1, bs = -1; opts.forEach((o, j) => { const s = 0.65 * dot3(u, L[j]) + 0.35 * dot3(u, Tn[j]); if (s > bs) { bs = s; best = o.i; } });
    if (bs < 0.27) { speakStatus(`They stare at you. Nothing you can say like that here. (${Math.round(bs * 100)}% match)`); return; }
    speakStatus(`Bjorn: "${text}"`); $('speakIn').value = ''; chooseOption(best);
  } catch (e) { speakStatus('Free speech needs a connection to load the language model. The reply buttons still work.'); }
  finally { SPEAK.busy = false; }
}
(function speakUI() {
  const f = $('speakForm'), inp = $('speakIn');
  for (const ev of ['keydown', 'keyup', 'keypress']) inp.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') inp.blur(); });
  for (const ev of ['pointerdown', 'click']) f.addEventListener(ev, (e) => e.stopPropagation());
  inp.addEventListener('focus', () => { if (document.pointerLockElement) document.exitPointerLock(); if (!SPEAK.pipe && !FORCE.embed) speakModel().then(() => speakStatus('Speak freely. Bjorn will find the closest reply.')).catch(() => speakStatus('Free speech needs a connection to load the language model.')); });
  f.addEventListener('submit', (e) => { e.preventDefault(); speakFreely(inp.value); });
})();
const _showNodeSpeak = showNode;
showNode = function (id) { _showNodeSpeak(id); const d = UI_STATE.dialog; $('speakForm').hidden = !(d && d.choices.length); if (d && d.choices.length && !SPEAK.busy) speakStatus(''); };
