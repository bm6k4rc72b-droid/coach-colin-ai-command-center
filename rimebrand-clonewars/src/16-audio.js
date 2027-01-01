// Recorded Revan Saber Lab clips. The WAVs are packed into the page and also kept in assets/audio/saber.
const SABER_WAV = ['ignite', 'hum', 'swing-1-aggressive', 'swing-2-aggressive', 'swing-3-aggressive', 'clash', 'retract', 'training-blaster', ...'lost bright red generator dusk afterglow tierfon'.split(' ').flatMap(b => ['ignite', 'hum', 'swing1', 'swing2', 'block'].map(k => b + '-' + k))];
let saberLoad = null;
function saberBytes(n) { const e = document.querySelector('script.wav[data-n="' + n + '"]'); if (!e) return null; const raw = Uint8Array.from(atob(e.textContent.trim()), c => c.charCodeAt(0)); return raw.buffer; }
function saberDecode() {
  if (!AC) return Promise.resolve();
  if (saberLoad) return saberLoad;
  saberLoad = Promise.all(SABER_WAV.map(async n => {
    if (SB[n] && SB[n].duration > .2) return;
    const buf = saberBytes(n); if (!buf) return;
    try { SB[n] = await AC.decodeAudioData(buf.slice(0)); const k = n.replace(/\d+$/, ''); (SETS[k] ||= []).push(n); } catch (x) { console.warn('saber', n, x.message); }
  }));
  return saberLoad;
}
const soundsStartS = soundsStart;
soundsStart = function () { soundsStartS(); saberDecode(); };
const audioStartS = audioStart;
audioStart = function () { audioStartS(); saberDecode(); };
