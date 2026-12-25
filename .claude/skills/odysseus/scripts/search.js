// Ranks the styles for a few plain words. Shared by find.mjs and the gallery.
// S = styles, N = names.json (famous names, each with the styles closest to it)
const STOP = new Set('a an the of in on for to and or with like look looks looking make made makes it its is are be as at by my me i we you your that this from into some something want need give show please style styled styles type kind sort about video videos picture image images art animation animated animations'.split(' '));
const SAME = { colour: 'color', colours: 'color', watercolour: 'watercolor', watercolours: 'watercolor', grey: 'gray', theatre: 'theater', miniatures: 'miniature', maths: 'math', mathematics: 'math', claymotion: 'claymation', stopmotion: 'stop-motion', cinema: 'film', movie: 'film', movies: 'film', films: 'film', scary: 'horror', spooky: 'horror', creepy: 'horror', funny: 'comedy', humor: 'comedy', humour: 'comedy', cute: 'kawaii', kids: 'children', kid: 'children', medieval: 'gothic', vintage: 'retro', oldschool: 'retro', teaching: 'education', educational: 'education', learning: 'education', school: 'school', ad: 'commercial', ads: 'commercial', advert: 'commercial', anime: 'anime', cartoons: 'cartoon', drawing: 'drawn', drawings: 'drawn', sketch: 'sketch', knitted: 'knit', stitched: 'stitch', '90s': '1990s', '80s': '1980s', '70s': '1970s', '60s': '1960s', dreamy: 'dream', sad: 'melancholy' };
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']s\b/g, '').replace(/[’']/g, '');
const words = s => plain(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const stem = w => w.length > 4 ? w.replace(/(ies)$/, 'y').replace(/([^s])s$/, '$1') : w;
// edit distance, given up once it passes max
function far(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...c) > max) return max + 1;
    p = c;
  }
  return p[b.length];
}
let memo = null;
function index(S) {
  if (memo && memo.S === S) return memo;
  const df = new Map(), D = S.map((o, i) => {
    const name = words(o.name).map(stem), ref = words(o.reference || o.r || '').map(stem), grp = words((o.group || o.g) + ' ' + (o.section || o.s) + (/^Explainer/.test(o.section || o.s) ? ' explainer' : '')).map(stem), look = words((o.look || o.d) + ' ' + (o.best || o.b || '')).map(stem);
    for (const w of new Set([...name, ...ref, ...grp, ...look])) df.set(w, (df.get(w) || 0) + 1);
    return { o, i, name, joined: words(o.name).join(''), flat: words(o.name).join(' '), n: new Set(name), r: new Set(ref), g: new Set(grp), l: new Set(look) };
  });
  return memo = { S, D, df, at: new Map(S.map((o, i) => [o.slug, i])) };
}
export function search(S, query, N = {}, limit = 8) {
  const { D, df, at } = index(S), raw = words(query), q = raw.join(' '), joined = raw.join('');
  if (!raw.length) return [];
  const score = new Float64Array(S.length), why = new Array(S.length).fill('');
  // famous names, also inside a longer sentence, and misspelled by one letter or two
  for (const k in N) {
    const kw = words(k), kf = kw.join(' '), kj = kw.join('');
    const hit = (' ' + q + ' ').includes(' ' + kf + ' ') || joined === kj ? 1 : kj.length > 6 && far(joined, kj, kj.length > 8 ? 2 : 1) <= (kj.length > 8 ? 2 : 1) ? .9 : 0;
    if (hit) N[k].split(' ').forEach((slug, i) => { const x = at.get(slug); if (x != null) { score[x] += (90 - i * 4) * hit; why[x] = k } });
  }
  let terms = [...new Set(raw.filter(w => !STOP.has(w)))];
  if (!terms.length) terms = raw;
  const total = S.length, found = new Uint8Array(S.length);
  for (const t of terms) {
    const forms = [...new Set([stem(t), ...(SAME[t] ? words(SAME[t]).map(stem) : [])])];
    let use = forms.filter(f => df.has(f)), cost = 1;
    if (!use.length && t.length > 3) { // start of a word, then a spelling mistake
      use = [...df.keys()].filter(w => w.startsWith(stem(t))); cost = .7;
      if (!use.length) { const max = t.length > 7 ? 2 : 1; let best = max + 1; for (const w of df.keys()) { const d = w.length > 3 ? far(stem(t), w, max) + (w[0] === t[0] ? 0 : .5) : 9; if (d < best) { best = d; use = [w] } else if (d === best && d <= max) use.push(w) } cost = .6 }
    }
    if (!use.length) continue;
    const rare = Math.log(1 + total / Math.max(...use.map(w => df.get(w))));
    for (const d of D) {
      let s = 0;
      for (const w of use) s = Math.max(s, (d.n.has(w) ? 5 : d.r.has(w) ? 4 : d.l.has(w) ? 2 : d.g.has(w) ? 1.6 : 0) * (w === use[0] ? 1 : .85));
      if (s) { score[d.i] += s * rare * cost; found[d.i]++ }
    }
  }
  for (const d of D) {
    if (d.flat === q) score[d.i] += 120; else if (joined.length > 3 && d.joined === joined) score[d.i] += 110;
    else if (joined.length > 4 && d.joined.includes(joined)) score[d.i] += 30;
    if (score[d.i]) { score[d.i] *= .5 + .5 * Math.min(1, (found[d.i] || (why[d.i] ? terms.length : 0)) / terms.length); score[d.i] -= d.name.length * .05 }
  }
  const out = D.filter(d => score[d.i] > 0).sort((a, b) => score[b.i] - score[a.i]);
  const top = out.length ? score[out[0].i] : 0;
  return out.filter(d => score[d.i] > top * .12).slice(0, limit).map(d => ({ o: d.o, score: score[d.i], why: why[d.i], all: found[d.i] >= terms.length || !!why[d.i] }));
}
