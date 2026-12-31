// Everything that came over from Raven's Creed: textured bodies, suits, weapons and spirits. Each is unpacked the first time somebody picks it.
const BLOB = {}, GOT = {}, USED = []; const rvnScan = () => { for (const c of ['rvn', 'vox']) document.querySelectorAll('.' + c).forEach(e => BLOB[c + ':' + e.dataset.n] = e); };
const need = n => GOT[n] ||= (async () => { const e = BLOB['rvn:' + n]; if (!e) throw Error('missing ' + n); const t = e.textContent.trim(); return /^(gear|suit_|wyrm)/.test(n) ? loadModels(t) : skinLoad(t).then(L => { L.forEach(denser); return L; }); })();
function usedSkin(k) {   // keep the last eight textured bodies on the card and let older ones go
  const i = USED.indexOf(k); if (i >= 0) USED.splice(i, 1); USED.push(k); const live = new Set([...P, show].filter(Boolean).map(f => f.a.model)); for (let j = 0; USED.length > 8 && j < USED.length; j++) { const q = USED[j]; if (live.has(q) || q === k) continue; USED.splice(j--, 1); GEO[q].dispose(); Object.values(SKIN[q].x).forEach(t => t.dispose()); }
}
