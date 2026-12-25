// Shared by the storyboard and Studio. Board shot numbers follow script order.
export function boardShots(script) {
  const KEYS = ['SEE', 'HEAR', 'TEXT', 'SOUND', 'SHOT', 'CUT'];
  const shots = [];
  let cur = null;
  const start = () => (cur = { see: '', hear: '', text: '', sound: '', shot: '', cut: '', beat: '', t: null }, shots.push(cur), cur);
  const time = s => { const m = s.match(/^(\d+):(\d{1,2}(?:\.\d+)?)$/); return m ? +m[1] * 60 + +m[2] : null; };
  for (let line of script.split(/\r?\n/)) {
    line = line.trim();
    if (!line || line.startsWith('#')) continue;
    let lead = line.match(/^\[([^\]]+)\]\s*/);
    if (lead || (cur && cur.see && /^SEE:/i.test(line)) || !cur) start();
    while ((lead = line.match(/^\[([^\]]+)\]\s*/))) {
      const v = lead[1].trim(), t = time(v);
      if (t !== null) cur.t = t; else cur.beat = cur.beat ? cur.beat + ', ' + v : v;
      line = line.slice(lead[0].length);
    }
    const re = new RegExp(`\\b(${KEYS.join('|')}):`, 'gi');
    const marks = [...line.matchAll(re)];
    const plain = marks.length ? line.slice(0, marks[0].index).trim() : line;
    if (plain) cur.hear += (cur.hear ? ' ' : '') + plain;
    marks.forEach((m, i) => {
      const k = m[1].toLowerCase(), v = line.slice(m.index + m[0].length, i + 1 < marks.length ? marks[i + 1].index : undefined).trim().replace(/^["“]|["”]$/g, '');
      cur[k] += (cur[k] ? ' ' : '') + v;
    });
  }
  // a script with words only: one shot per sentence
  if (shots.length === 1 && shots[0].t === null && !shots[0].beat &&
      KEYS.every(key => key === 'HEAR' || !shots[0][key.toLowerCase()])) {
    const s = shots[0].hear.split(/(?<=[.!?])\s+/).filter(Boolean);
    shots.length = 0;
    for (const h of s) shots.push({ see: '', hear: h, text: '', sound: '', shot: '', cut: '', beat: '', t: null });
  }
  return shots;
}
