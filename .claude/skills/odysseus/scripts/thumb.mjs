#!/usr/bin/env node
// Thumbnails and covers from one picture. See guides/publishing.md.
//   node scripts/thumb.mjs --pic frame.jpg --text "Most people|rinse rice|*WRONG*" --look yellow-box <folder>
//   [--for youtube,vertical] [--pic2 b.jpg] [--focus 70,40] [--point 62,40] [--accent "#FFD400"] [--font brand.ttf] [--title "the video title"]
// Lines are split by |. *words* are the accent: a box, a colour or the big number, by look.
//   node scripts/thumb.mjs --fonts <folder> [--text "RINSE RICE"] [--match "black|bold|condensed"] [--from <font folder>] [--max 40]
//        the fonts on this computer, each drawing YOUR words, on one sheet (fonts.jpg, heaviest first) with fonts.json; pick one and pass its file as --font.
//        Fonts that cannot draw the words (symbol fonts, a missing letter) are left off and counted. Nothing is installed or changed.
//   node scripts/thumb.mjs --qr "https://your.link" <folder> [--pic logo.png] [--px 1200] [--ink "#151515"]
//        a QR code for an end card, a poster or an ad (qr.png), made here by code with the strongest error correction, so a small picture
//        (--pic: a logo or a face, about a fifth of the width) can sit in its middle. It is read back before it is handed over when this ffmpeg
//        can read QR codes; if not, it says so: scan it with a phone. Up to 119 characters. A code that does not read back is refused.
//   node scripts/thumb.mjs test
// Writes youtube.jpg (1280x720), vertical.jpg (1080x1920, for Shorts, Reels, TikTok and Facebook) and check.jpg.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { open, temp } from './browser.mjs';

const argv = process.argv.slice(2), a = { _: [] };
for (let i = 0; i < argv.length; i++) argv[i].startsWith('--') ? a[argv[i].slice(2)] = argv[++i] : a._.push(argv[i]);
const LOOKS = ['yellow-box', 'big-word', 'number', 'versus', 'before-after', 'question', 'top-hook', 'quote', 'clean', 'circle'];
const out = a._[0];
if (out === 'test' && !a.pic && !a.fonts) { await selfTest(); process.exit(0) }
if (a.fonts) { await fontSheet(); process.exit(0) }
if (a.qr) { await qrCard(); process.exit(0) }
if (!out || !a.pic || a.list) {
  console.log('node scripts/thumb.mjs --pic frame.jpg --text "Line one|line two|*ACCENT*" --look yellow-box <folder>\nLooks: ' + LOOKS.join(', ') + '\nOptions: --for youtube,vertical  --pic2 b.jpg (versus)  --focus x,y (percent)  --point x,y (circle)  --accent "#FFD400"  --font brand.ttf  --badge "EP 3"  --title "video title"');
  process.exit(a.list ? 0 : 1);
}
const look = a.look || 'yellow-box';
if (!LOOKS.includes(look)) { console.error(`No look "${look}". Looks: ${LOOKS.join(', ')}`); process.exit(1); }
for (const f of [a.pic, a.pic2, a.font]) if (f && !fs.existsSync(f)) { console.error('File not found: ' + f); process.exit(1); }
if ((look === 'versus' || look === 'before-after') && !a.pic2) { console.error(look + ' needs --pic2'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
// The accent is the one colour that must be the brightest, most different patch. Yellow is only one answer:
// with no --accent (or --accent auto) it is picked from the picture, as the bright colour furthest from the picture's own colours.
function autoAccent(file) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=8:8', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 20 });
  if (r.status || !r.stdout?.length) return '#FFD400';
  const px = []; for (let i = 0; i + 2 < r.stdout.length; i += 3) px.push([r.stdout[i], r.stdout[i + 1], r.stdout[i + 2]]);
  const hue = ([R, G, B]) => { const mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn; if (!d) return [0, 0]; const h = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4; return [(h * 60 + 360) % 360, d / 255]; };
  const H = px.map(hue);
  const CHOICES = { '#FFD400': 51, '#00E5FF': 187, '#B6FF00': 77, '#FF7A00': 29, '#FF3D8B': 335, '#FFFFFF': -1 };
  let best = '#FFD400', score = -1;
  for (const [c, h] of Object.entries(CHOICES)) {
    // distance from every coloured pixel's hue, weighted by how coloured it is; white wins only on very colourful pictures
    const d = h < 0 ? 40 + 60 * (H.reduce((s, [, sat]) => s + sat, 0) / H.length) : H.reduce((s, [ph, sat]) => s + Math.min(Math.abs(ph - h), 360 - Math.abs(ph - h)) * (0.3 + sat), 0) / H.length;
    if (d > score) { score = d; best = c; }
  }
  return best;
}
const accent = a.accent && a.accent !== 'auto' ? a.accent : look === 'yellow-box' && !a.accent ? '#FFD400' : look === 'circle' && !a.accent ? '#FF2A2A' : autoAccent(a.pic);
const url = f => pathToFileURL(path.resolve(f)).href;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const lines = (a.text || '').split('|').map(s => s.trim()).filter(Boolean);
const accented = s => esc(s).replace(/\*([^*]+)\*/g, '<b class="ac">$1</b>');
const isAcc = s => /^\*[^*]+\*$/.test(s);
const plain = s => s.replace(/\*/g, '');
const [fx, fy] = (a.focus || (look === 'yellow-box' ? '72,45' : '50,45')).split(',').map(Number);
const [px, py] = (a.point || '65,45').split(',').map(Number);

// text zones (left, top, width, height in percent): out of each platform's buttons and corners
const ZONE = { youtube: [5, 9, 52, 72], vertical: [8, 17, 84, 40] };
function page(kind, W, H) {
  const v = kind === 'vertical', [zl, zt, zw, zh] = look === 'yellow-box' && v ? [8, 14, 84, 26] : ZONE[kind], m = Math.min(W, H);
  let shade = '', body = '', css = '', align = v ? 'center' : 'left', move = '';
  const block = (inner, extra = '') => `<div class="fit" style="left:${zl}%;top:${zt}%;width:${zw}%;height:${zh}%;text-align:${align};${extra}"><div class="in">${inner}</div></div>`;
  if (look === 'yellow-box') {
    shade = v ? 'linear-gradient(180deg,rgba(0,0,0,.78) 0,rgba(0,0,0,.45) 45%,rgba(0,0,0,0) 70%)' : 'linear-gradient(90deg,rgba(0,0,0,.88) 0,rgba(0,0,0,.55) 42%,rgba(0,0,0,0) 68%)';
    body = block(lines.map(l => isAcc(l) ? `<div><span class="box">${esc(plain(l))}</span></div>` : `<div>${accented(l)}</div>`).join(''));
    move = v ? 'transform:translateY(16%)' : 'transform:translateX(16%)';
    css = `.in{text-shadow:0 ${m * .006}px ${m * .02}px rgba(0,0,0,.55)}.box{background:${accent};color:#111;padding:.02em .18em .06em;display:inline-block;margin-top:.12em;text-shadow:none;box-shadow:0 ${m * .008}px ${m * .03}px rgba(0,0,0,.5)}.ac{color:${accent}}`;
  } else if (look === 'big-word') {
    shade = 'linear-gradient(0deg,rgba(0,0,0,.7) 0,rgba(0,0,0,0) 55%)';
    body = block(lines.map(l => `<div>${isAcc(l) ? `<b class="ac">${esc(plain(l))}</b>` : accented(l)}</div>`).join(''), v ? '' : `top:${zt + 10}%;height:${zh}%`);
    css = `.in{-webkit-text-stroke:${(m * .008).toFixed(1)}px #000;paint-order:stroke fill;text-shadow:0 ${m * .01}px ${m * .03}px rgba(0,0,0,.6)}.ac{color:${accent}}`;
  } else if (look === 'number') {
    shade = v ? 'linear-gradient(180deg,rgba(0,0,0,.8) 0,rgba(0,0,0,0) 65%)' : 'linear-gradient(90deg,rgba(0,0,0,.85) 0,rgba(0,0,0,0) 62%)';
    body = block(lines.map(l => isAcc(l) ? `<div class="num">${esc(plain(l))}</div>` : `<div class="sm">${accented(l)}</div>`).join(''));
    css = `.num{color:${accent};font-size:2.6em;line-height:.9;letter-spacing:-.03em}.sm{font-size:.8em}.ac{color:${accent}}`;
  } else if (look === 'versus') {
    const half = (src, pos, lab) => `<div class="half" style="${pos}"><img src="${src}"><span class="lab">${esc(plain(lab || ''))}</span></div>`;
    body = (v ? half(url(a.pic), 'left:0;top:0;width:100%;height:50%', lines[0]) + half(url(a.pic2), 'left:0;top:50%;width:100%;height:50%', lines[1])
      : half(url(a.pic), 'left:0;top:0;width:50%;height:100%', lines[0]) + half(url(a.pic2), 'left:50%;top:0;width:50%;height:100%', lines[1]))
      + `<div class="bar"></div><div class="vs">${esc(plain(lines[2] || 'VS'))}</div>`;
    css = `.half{position:absolute;overflow:hidden}.half img{width:100%;height:100%;object-fit:cover}.lab{position:absolute;${v ? 'left:50%;transform:translateX(-50%);bottom:12%' : 'left:6%;top:8%'};background:#000c;color:#fff;font-size:${m * .085}px;padding:.05em .3em;white-space:nowrap}
.bar{position:absolute;background:#fff;${v ? `left:0;right:0;top:calc(50% - ${m * .008}px);height:${m * .016}px` : `top:0;bottom:0;left:calc(50% - ${m * .008}px);width:${m * .016}px`}}
.vs{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:${accent};color:#111;border-radius:50%;width:${m * .24}px;height:${m * .24}px;display:flex;align-items:center;justify-content:center;font-size:${m * .09}px;border:${m * .012}px solid #fff}`;
  } else if (look === 'before-after') {
    // one picture, then the other, joined by a big arrow: the change is the story
    const L = lines.length ? lines : ['BEFORE', 'AFTER'];
    const pane = (src, pos, lab) => `<div class="half" style="${pos}"><img src="${src}"><span class="lab">${esc(plain(lab || ''))}</span></div>`;
    body = (v ? pane(url(a.pic), 'left:0;top:0;width:100%;height:50%', L[0]) + pane(url(a.pic2), 'left:0;top:50%;width:100%;height:50%', L[1])
      : pane(url(a.pic), 'left:0;top:0;width:50%;height:100%', L[0]) + pane(url(a.pic2), 'left:50%;top:0;width:50%;height:100%', L[1]))
      + `<svg class="arr" viewBox="0 0 100 60"><path d="M4 22 H60 V6 L96 30 L60 54 V38 H4 Z" fill="${accent}" stroke="#111" stroke-width="3" stroke-linejoin="round"/></svg>`;
    css = `.half{position:absolute;overflow:hidden}.half img{width:100%;height:100%;object-fit:cover}.half:first-child img{filter:saturate(.55) brightness(.8)}.lab{position:absolute;${v ? 'left:50%;transform:translateX(-50%);top:8%' : 'left:50%;transform:translateX(-50%);bottom:7%'};background:#000c;color:#fff;font-size:${m * .08}px;padding:.05em .3em;white-space:nowrap}
.arr{position:absolute;left:50%;top:50%;width:${m * .32}px;transform:translate(-50%,-50%)${v ? ' rotate(90deg)' : ''};filter:drop-shadow(0 ${m * .01}px ${m * .02}px rgba(0,0,0,.6))}`;
  } else if (look === 'top-hook') {
    // the first frame of a reel or TikTok: the hook in capitals at the top, the picture below
    shade = 'linear-gradient(180deg,rgba(0,0,0,.55) 0,rgba(0,0,0,0) 45%)';
    body = `<div class="fit" style="left:${v ? 7 : 4}%;top:${v ? 14 : 6}%;width:${v ? 86 : 92}%;height:${v ? 20 : 30}%;text-align:center"><div class="in">${lines.map(l => `<div>${accented(l.toUpperCase())}</div>`).join('')}</div></div>`;
    css = `.in{-webkit-text-stroke:${(m * .012).toFixed(1)}px #000;paint-order:stroke fill;line-height:1.08}.ac{color:${accent}}`;
  } else if (look === 'quote') {
    // a quote card: big words in a serif, who said it in small type
    const said = lines.filter(l => !isAcc(l)), who = lines.filter(isAcc).map(plain);
    shade = v ? 'linear-gradient(180deg,rgba(0,0,0,.82) 0,rgba(0,0,0,.55) 55%,rgba(0,0,0,.2) 80%)' : 'linear-gradient(90deg,rgba(0,0,0,.88) 0,rgba(0,0,0,.6) 50%,rgba(0,0,0,.1) 75%)';
    body = block(`<div class="q">&ldquo;${said.map(esc).join('<br>')}&rdquo;</div>${who.length ? `<div class="who">${esc(who.join(' '))}</div>` : ''}`);
    move = v ? '' : 'transform:translateX(14%)';
    css = `.q{font-family:Georgia,"Times New Roman",serif;font-weight:700;font-style:italic;letter-spacing:0}.who{font-size:.36em;margin-top:.5em;color:${accent};font-weight:800;letter-spacing:.06em;text-transform:uppercase}`;
  } else if (look === 'question') {
    shade = 'linear-gradient(0deg,rgba(0,0,0,.35),rgba(0,0,0,.35))';
    body = `<div class="band" style="${v ? `top:${zt + 6}%` : 'top:7%'}"><div class="fit" style="position:relative;left:4%;width:92%;height:100%;text-align:center"><div class="in">${lines.map(l => `<div>${esc(plain(l))}</div>`).join('')}</div></div></div>`;
    css = `.band{position:absolute;left:0;right:0;height:${v ? 20 : 30}%;background:${accent}}.band .in{color:#111}`;
  } else if (look === 'clean') {
    shade = 'linear-gradient(0deg,rgba(0,0,0,.55) 0,rgba(0,0,0,0) 40%)';
    body = lines.length ? `<div class="fit" style="left:${v ? 8 : 5}%;top:${v ? 50 : 72}%;width:${v ? 84 : 50}%;height:${v ? 9 : 14}%;text-align:${v ? 'center' : 'left'}"><div class="in">${lines.map(l => `<div>${accented(l)}</div>`).join('')}</div></div>` : '';
    css = `.in{font-weight:600;letter-spacing:.04em;text-transform:uppercase}.ac{color:${accent}}`;
  } else if (look === 'circle') {
    const r = m * .13, cx = px / 100 * W, cy = py / 100 * H, left = px > 50;
    const tx = v ? W * .5 : (left ? W * .27 : W * .73), ty = v ? H * .27 : H * .2;
    const ang = Math.atan2(cy - ty, cx - tx), ex = cx - Math.cos(ang) * r * 1.15, ey = cy - Math.sin(ang) * r * 1.15, sx = tx + Math.cos(ang) * m * .12, sy = ty + Math.sin(ang) * m * .12;
    const lw = m * .022, hl = m * .07;
    body = `<svg width="${W}" height="${H}" style="position:absolute;inset:0"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${accent}" stroke-width="${lw}"/><line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${accent}" stroke-width="${lw}" stroke-linecap="round"/><path d="M${ex},${ey} l${-Math.cos(ang - .5) * hl},${-Math.sin(ang - .5) * hl} M${ex},${ey} l${-Math.cos(ang + .5) * hl},${-Math.sin(ang + .5) * hl}" stroke="${accent}" stroke-width="${lw}" stroke-linecap="round"/></svg>`
      + `<div class="fit" style="left:${(tx / W * 100 - (v ? 42 : 24)).toFixed(1)}%;top:${(ty / H * 100 - (v ? 8 : 12)).toFixed(1)}%;width:${v ? 84 : 48}%;height:${v ? 12 : 18}%;text-align:center"><div class="in">${lines.map(l => `<div>${accented(l)}</div>`).join('')}</div></div>`;
    shade = 'linear-gradient(0deg,rgba(0,0,0,.2),rgba(0,0,0,.2))';
    css = `.in{-webkit-text-stroke:${(m * .007).toFixed(1)}px #000;paint-order:stroke fill}.ac{color:${accent}}`;
  }
  // a small series or length badge, top right, out of the time stamp's corner
  if (a.badge) { body += `<div class="badge">${esc(a.badge)}</div>`; css += `.badge{position:absolute;right:${v ? 6 : 3}%;top:${v ? 12 : 5}%;background:${accent};color:#111;font-size:${m * .06}px;padding:.08em .35em;border-radius:.2em;box-shadow:0 ${m * .006}px ${m * .02}px rgba(0,0,0,.5)}`; }
  const bg = look === 'versus' || look === 'before-after' ? '' : (move ? `<img class="bg" src="${url(a.pic)}" style="object-position:${fx}% ${fy}%;filter:blur(${(m * .03).toFixed(0)}px) brightness(.55);transform:scale(1.15)">` : '') + `<img class="bg" src="${url(a.pic)}" style="object-position:${fx}% ${fy}%;${move}">`;  // the shifted picture leaves a strip: fill it with a blurred copy, never bare black
  return `<!DOCTYPE html><meta charset="utf-8"><style>
${a.font ? `@font-face{font-family:Brand;src:url("${url(a.font)}")}` : ''}
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#111}
.bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.shade{position:absolute;inset:0;background:${shade || 'none'}}
.fit{position:absolute;display:flex;flex-direction:column;justify-content:center}
html{font-family:${a.font ? 'Brand,' : ''}"Arial Black","Segoe UI Black","Helvetica Neue",Impact,sans-serif;font-weight:900}
.in{color:#fff;line-height:1.02;white-space:nowrap;letter-spacing:-.01em}
${css}</style><body>${bg}<div class="shade"></div>${body}
<script>
const fit=()=>{for(const f of document.querySelectorAll('.fit')){const i=f.firstElementChild;let s=f.clientHeight*.9;i.style.fontSize=s+'px';while(s>8&&(i.scrollWidth>f.clientWidth||i.scrollHeight>f.clientHeight)){s*=.95;i.style.fontSize=s+'px'}f.dataset.size=Math.round(s)}};
window.film={seconds:1,ready:document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>0)))).then(()=>{fit();return 1}),draw(){}};
</script>`;
}

const kinds = (a.for || 'youtube,vertical').split(',').map(s => s.trim()).filter(k => ZONE[k]);
const SZ = { youtube: [1280, 720], vertical: [1080, 1920] };
const made = {}, sizes = {};
for (const k of kinds) {
  const [W, H] = SZ[k], dir = temp(), f = path.join(dir, 'thumb.html');
  fs.writeFileSync(f, page(k, W, H));
  const b = await open(pathToFileURL(f).href, W, H);
  try {
    await b.run('paint()');
    sizes[k] = await b.run('[...document.querySelectorAll(".fit")].map(f=>+f.dataset.size)');
    made[k] = path.join(out, k + '.jpg');
    fs.writeFileSync(made[k], await b.shot());
    fs.writeFileSync(path.join(out, k + '.html'), fs.readFileSync(f, 'utf8'));
  } finally { await b.close(); fs.rmSync(dir, { recursive: true, force: true }); }
}

// the test sheet: how people really see it
const ins = [], parts = [];
if (made.youtube) { ins.push('-i', made.youtube); const n = ins.length / 2 - 1; parts.push(`[${n}:v]scale=420:-2[a]`, `[${n}:v]scale=168:-2[b]`, `[${n}:v]scale=168:-2,format=gray,format=yuv420p[c]`); }
if (made.vertical) { ins.push('-i', made.vertical); const n = ins.length / 2 - 1; parts.push(`[${n}:v]crop=iw:iw*4/3,scale=180:240[d]`, `[${n}:v]scale=135:240[e]`); }
const tiles = (made.youtube ? ['a', 'b', 'c'] : []).concat(made.vertical ? ['d', 'e'] : []);
if (tiles.length) {
  const pad = tiles.map(t => `[${t}]pad=iw+24:250:12:(250-ih)/2:color=0x262626[p${t}]`);
  const fc = [...parts, ...pad, `${tiles.map(t => `[p${t}]`).join('')}${tiles.length > 1 ? `hstack=inputs=${tiles.length}` : 'null'}[o]`].join(';');
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...ins, '-filter_complex', fc, '-map', '[o]', '-frames:v', '1', '-q:v', '3', path.join(out, 'check.jpg')], { encoding: 'utf8' });
  if (r.status) console.error(r.stderr || 'ffmpeg failed');
}

// checks
const warn = [];
const words = plain(lines.join(' ')).split(/\s+/).filter(Boolean);
if (words.length > 6) warn.push(`${words.length} words. Three or four read best; the title carries the rest.`);
if (lines.filter(isAcc).length > 1 && look !== 'versus') warn.push('More than one accent line. One accent is read first; two compete.');
for (const [k, s] of Object.entries(sizes)) { const min = k === 'youtube' ? 60 : 70; if (s.some(x => x < min)) warn.push(`${k}: text shrank to ${Math.min(...s)} px to fit. Use fewer or shorter words.`); }
if (a.title) {
  const tw = new Set(plain(a.title).toLowerCase().match(/[a-z0-9$]+/g) || []), mine = words.map(w => w.toLowerCase().replace(/[^a-z0-9$]/g, '')).filter(w => w.length > 2);
  const same = mine.filter(w => tw.has(w));
  if (mine.length && same.length / mine.length > .5) warn.push(`The thumbnail repeats the title (${same.join(', ')}). Say the other half of the idea.`);
}
for (const k of Object.keys(made)) console.log('wrote ' + made[k]);
if (tiles.length) console.log('wrote ' + path.join(out, 'check.jpg') + '  (YouTube at home and sidebar size, sidebar in grey, the reel grid crop, the vertical cover small)');
console.log(warn.length ? '\nTo fix:\n' + warn.map(w => '- ' + w).join('\n') : '\nNo problems found. Now look at check.jpg: can you read it and feel it at the smallest size?');

// ---- the font sheet: this computer's fonts, each drawing the maker's own words. Idea from font manager apps (706972745/FontManager is GPL: nothing copied).
function fontDirs() {
  const h = process.env.HOME || process.env.USERPROFILE || '';
  return process.platform === 'win32' ? [path.join(process.env.WINDIR || 'C:/Windows', 'Fonts'), path.join(process.env.LOCALAPPDATA || path.join(h, 'AppData/Local'), 'Microsoft/Windows/Fonts')]
    : process.platform === 'darwin' ? ['/System/Library/Fonts', '/Library/Fonts', path.join(h, 'Library/Fonts')] : ['/usr/share/fonts', '/usr/local/share/fonts', path.join(h, '.fonts'), path.join(h, '.local/share/fonts')];
}
// the name and weight a TrueType or OpenType file says about itself (tables "name" and "OS/2"); null when it is not one
function fontInfo(b) {
  try {
    if (b.length < 12 || ![0x00010000, 0x4F54544F, 0x74727565].includes(b.readUInt32BE(0))) return null;
    const n = b.readUInt16BE(4), T = {}; for (let i = 0; i < n; i++) { const o = 12 + i * 16; T[b.toString('latin1', o, o + 4)] = [b.readUInt32BE(o + 8), b.readUInt32BE(o + 12)] }
    if (!T.name) return null;
    const [no] = T.name, count = b.readUInt16BE(no + 2), so = no + b.readUInt16BE(no + 4), got = {};
    for (let i = 0; i < count; i++) {
      const r = no + 6 + i * 12, plat = b.readUInt16BE(r), id = b.readUInt16BE(r + 6), len = b.readUInt16BE(r + 8), off = so + b.readUInt16BE(r + 10); if (![1, 2, 4].includes(id) || off + len > b.length) continue;
      const raw = b.subarray(off, off + len), t = plat === 1 ? raw.toString('latin1') : Buffer.from(raw).swap16().toString('utf16le'), rank = plat === 3 && b.readUInt16BE(r + 4) === 0x409 ? 3 : plat === 3 ? 2 : 1;
      if (t.trim() && (!got[id] || got[id][0] < rank)) got[id] = [rank, t.trim()];
    }
    const name = got[4] ? got[4][1] : got[1] ? got[1][1] + (got[2] && !/regular/i.test(got[2][1]) ? ' ' + got[2][1] : '') : null; if (!name) return null;
    return { name: name.replace(/[^\x20-\x7e\u00a0-\uffff]/g, '').slice(0, 80), weight: T['OS/2'] && T['OS/2'][0] + 6 <= b.length ? b.readUInt16BE(T['OS/2'][0] + 4) : 400 };
  } catch { return null }
}
function listFonts(dirs, match) {
  const out = { fonts: [], unreadable: 0, collections: 0 }, seen = new Set(), re = match ? new RegExp(match, 'i') : null;
  const walk = (d, depth) => { let E = []; try { E = fs.readdirSync(d, { withFileTypes: true }) } catch { return }
    for (const e of E) { const p = path.join(d, e.name);
      if (e.isDirectory()) { if (depth < 4) walk(p, depth + 1) } else if (/\.ttc$/i.test(e.name)) out.collections++;
      else if (/\.(ttf|otf)$/i.test(e.name)) { let i = null; try { const fd = fs.openSync(p, 'r'), st = fs.fstatSync(fd), b = Buffer.alloc(Math.min(st.size, 4 << 20)); fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd); i = fontInfo(b) } catch { }
        if (!i) out.unreadable++; else if (!seen.has(i.name) && (!re || re.test(i.name))) { seen.add(i.name); out.fonts.push({ ...i, file: p }) } } } };
  for (const d of dirs) walk(d, 0);
  out.fonts.sort((x, y) => y.weight - x.weight || x.name.localeCompare(y.name));
  return out;
}
async function fontSheet() {
  const dir = a.fonts, text = a.text ? plainText(a.text) : 'Rinse Rice 123', max = Math.max(1, Math.min(120, +a.max || 40)), from = a.from ? [a.from] : fontDirs();
  let L; try { L = listFonts(from, a.match) } catch (e) { console.error('--match is not a pattern this can read (' + e.message + '). Use plain words with | between them, like "black|bold".'); process.exit(1) }
  if (!L.fonts.length) { console.error('No fonts' + (a.match ? ' whose name fits "' + a.match + '"' : '') + ' found in ' + from.join(', ') + '. Give a folder of .ttf or .otf files with --from.'); process.exit(1) }
  const cand = L.fonts.slice(0, max * 3), esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), cols = 2, W = 1600, rowH = 170;
  const html = (list, h) => '<!DOCTYPE html><meta charset="utf-8"><style>' + list.map((x, i) => '@font-face{font-family:"F' + i + '";src:url("' + pathToFileURL(x.file).href + '")}').join('') +
    'body{margin:0;background:#161616;color:#f4f1ea;width:' + W + 'px;height:' + h + 'px;overflow:hidden}.g{display:grid;grid-template-columns:repeat(' + cols + ',1fr)}.c{height:' + rowH + 'px;box-sizing:border-box;padding:14px 24px;border-bottom:1px solid #333;border-right:1px solid #333;overflow:hidden}.t{font-size:84px;line-height:104px;white-space:nowrap;overflow:hidden}.n{font:20px Arial,Helvetica,sans-serif;color:#9c988f;white-space:nowrap;overflow:hidden}</style>' +
    '<div class="g">' + list.map((x, i) => '<div class="c"><div class="t" style="font-family:\'F' + i + '\'">' + esc(text) + '</div><div class="n">' + (i + 1) + '. ' + esc(x.name) + ' &middot; weight ' + x.weight + ' &middot; ' + esc(path.basename(x.file)) + '</div></div>').join('') + '</div>' +
    '<script>const T=' + JSON.stringify(text) + ',N=' + list.length + ';const m=f=>{const s=document.createElement("span");s.style.cssText="position:absolute;visibility:hidden;font-size:80px;white-space:nowrap;font-family:"+f;s.textContent=T;document.body.appendChild(s);const w=s.offsetWidth;s.remove();return w};' +
    'window.covers=()=>Array.from({length:N},(_,i)=>m("\\"F"+i+"\\",monospace")===m("\\"F"+i+"\\",serif"));window.film={seconds:1,ready:Promise.all(Array.from({length:N},(_,i)=>document.fonts.load("80px \\"F"+i+"\\"",T).catch(()=>0))).then(()=>1),draw(){}};</script>';
  fs.mkdirSync(dir, { recursive: true });
  const tmp = temp(), page = path.join(tmp, 'fonts.html'); let ok = [], shot;
  try {
    fs.writeFileSync(page, html(cand, 200)); let b = await open(pathToFileURL(page).href, W, 200);
    try { const c = await b.run('window.covers()'); ok = cand.filter((_, i) => c[i]).slice(0, max) } finally { await b.close() }
    if (!ok.length) { console.error('None of the ' + cand.length + ' fonts tried can draw "' + text + '". Try other words, or another --from folder.'); process.exit(1) }
    const H = Math.ceil(ok.length / cols) * rowH; fs.writeFileSync(page, html(ok, H)); b = await open(pathToFileURL(page).href, W, H);
    try { await b.run('paint()'); shot = await b.shot() } finally { await b.close() }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  fs.writeFileSync(path.join(dir, 'fonts.jpg'), shot);
  fs.writeFileSync(path.join(dir, 'fonts.json'), JSON.stringify({ text, from, fonts: ok.map((x, i) => ({ n: i + 1, ...x })) }, null, 1));
  console.log('wrote ' + path.join(dir, 'fonts.jpg') + '  (' + ok.length + ' fonts drawing "' + text + '", heaviest first; ' + L.fonts.length + ' found' + (a.match ? ' for "' + a.match + '"' : '') + ')');
  console.log('wrote ' + path.join(dir, 'fonts.json'));
  const notes = [cand.length < L.fonts.length && (L.fonts.length - cand.length) + ' lighter fonts were not tried (raise --max or narrow with --match)', L.collections && L.collections + ' font collections (.ttc) are not shown: a browser cannot load one face from them', L.unreadable && L.unreadable + ' files could not be read as fonts'].filter(Boolean);
  if (notes.length) console.log('Left off: ' + notes.join('; ') + '.');
  console.log('Show the sheet to the maker; they pick by number. Then: node scripts/thumb.mjs --pic frame.jpg --text "..." --font "' + ok[0].file + '" <folder>\nA font on this computer is not always free to use in a video that earns money: check its licence (guides/rights.md).');
}
function plainText(t) { return String(t).replace(/[|*]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Rinse Rice 123' }

// ---- a QR code made here (byte mode, the strongest error correction, sizes 1 to 10), from the public QR standard (ISO/IEC 18004).
// Why: a scannable code with a picture in it for end cards and posters (the idea in nejcar20/picto-qr, MIT; no code taken).
function qrTable() { return [null, [17, [[1, 9]]], [28, [[1, 16]]], [22, [[2, 13]]], [16, [[4, 9]]], [22, [[2, 11], [2, 12]]], [28, [[4, 15]]], [26, [[4, 13], [1, 14]]], [26, [[4, 14], [2, 15]]], [24, [[4, 12], [4, 13]]], [28, [[6, 15], [2, 16]]]] } // per size: check words a block, [blocks, data words] (a function, so the early command line can reach it)
function gfMul(x, y) { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x } return z & 255 }
function rsDivisor(deg) { const r = Array(deg).fill(0); r[deg - 1] = 1; let root = 1; for (let i = 0; i < deg; i++) { for (let j = 0; j < deg; j++) { r[j] = gfMul(r[j], root); if (j + 1 < deg) r[j] ^= r[j + 1] } root = gfMul(root, 2) } return r }
function rsRemainder(data, div) { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= gfMul(c, f) }) } return r }
function qrCodewords(bytes, v) {
  const [ec, groups] = qrTable()[v], total = groups.reduce((a, [n, d]) => a + n * d, 0), bits = [], put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1) };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); for (const b of bytes) put(b, 8); put(0, Math.min(4, total * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(bits.slice(i, i + 8).reduce((a, b) => a << 1 | b, 0)); for (let p = 0xEC; cw.length < total; p ^= 0xEC ^ 0x11) cw.push(p);
  const div = rsDivisor(ec), blocks = []; let at = 0; for (const [n, d] of groups) for (let i = 0; i < n; i++) { const data = cw.slice(at, at + d); at += d; blocks.push({ data, ec: rsRemainder(data, div) }) }
  const out = []; for (let i = 0; i < Math.max(...blocks.map(b => b.data.length)); i++) for (const b of blocks) if (i < b.data.length) out.push(b.data[i]); for (let i = 0; i < ec; i++) for (const b of blocks) out.push(b.ec[i]);
  return out;
}
function qrMatrix(text) {
  const bytes = [...Buffer.from(String(text), 'utf8')]; let v = 0; for (let i = 1; i <= 10 && !v; i++) if (bytes.length <= qrTable()[i][1].reduce((a, [n, d]) => a + n * d, 0) - (i < 10 ? 2 : 3)) v = i;
  if (!bytes.length) throw new Error('--qr needs the link or the words the code should carry.');
  if (!v) throw new Error('That is ' + bytes.length + ' characters: a code with room for a picture holds up to 119. Use a shorter link (the channel handle, or a short link you own).');
  const n = 17 + 4 * v, m = Array.from({ length: n }, () => Array(n).fill(false)), fn = Array.from({ length: n }, () => Array(n).fill(false)), set = (x, y, d) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = !!d; fn[y][x] = true } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0) }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4) }
  if (v > 1) { const k = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (k * 2 - 2)) * 2, pos = [6]; for (let p = n - 7; pos.length < k; p -= step) pos.splice(1, 0, p);
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) if (!((i === 0 && j === 0) || (i === 0 && j === k - 1) || (i === k - 1 && j === 0))) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1) }
  const format = mask => { const data = 2 << 3 | mask; let r = data; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = (data << 10 | r) ^ 0x5412, bit = i => (b >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i)); set(8, n - 8, true) };
  format(0);
  if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = v << 12 | r; for (let i = 0; i < 18; i++) { const x = n - 11 + i % 3, y = Math.floor(i / 3); set(x, y, (b >>> i) & 1); set(y, x, (b >>> i) & 1) } }
  const cw = qrCodewords(bytes, v); let i = 0;
  for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - vert : vert; if (!fn[y][x] && i < cw.length * 8) { m[y][x] = ((cw[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++ } } }
  const MASK = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0, (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
  const flip = k => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fn[y][x] && MASK[k](x, y)) m[y][x] = !m[y][x] };
  const penalty = () => { let p = 0, dark = 0; const line = g => { let run = 1; for (let k = 1; k <= n; k++) { if (k < n && g(k) === g(k - 1)) run++; else { if (run >= 5) p += run - 2; run = 1 } } for (let k = 0; k + 10 < n; k++) { const t = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(d => g(k + d) ? 1 : 0).join(''); if (t === '10111010000' || t === '00001011101') p += 40 } };
    for (let a = 0; a < n; a++) { line(k => m[a][k]); line(k => m[k][a]) }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (m[y][x]) dark++; if (x + 1 < n && y + 1 < n && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3 }
    return p + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10 };
  let best = 0, low = Infinity; for (let k = 0; k < 8; k++) { flip(k); format(k); const p = penalty(); if (p < low) { low = p; best = k } flip(k) }
  flip(best); format(best);
  return { m, version: v, mask: best };
}
async function qrCard() {
  const stop = (msg, code = 1) => { console.error(msg); process.exit(code) }, text = String(a.qr === undefined ? '' : a.qr).trim(), dir = a._[0];
  if (!dir) stop('Where should it go? node scripts/thumb.mjs --qr "https://your.link" <folder> [--pic logo.png]');
  if (a.pic && !fs.existsSync(a.pic)) stop('File not found: ' + a.pic);
  let q; try { q = qrMatrix(text) } catch (e) { stop(e.message) }
  const hx = (c, d) => { const mm = /^#?([0-9a-f]{6})$/i.exec(c || d); if (!mm) stop('A colour is six hex digits, like "#151515" (got ' + c + ').'); return [0, 2, 4].map(i => parseInt(mm[1].slice(i, i + 2), 16)) }, ink = hx(a.ink, '#151515');
  if (0.299 * ink[0] + 0.587 * ink[1] + 0.114 * ink[2] > 110) stop('That ink is too light: a phone needs dark squares on white. Pick a dark colour.');
  const n = q.m.length, cells = n + 8, k = Math.max(4, Math.round((+a.px || 1200) / cells)), W = cells * k, px = Buffer.alloc(W * W * 3, 255);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.m[y][x]) for (let dy = 0; dy < k; dy++) { const o = ((y + 4) * k + dy) * W * 3 + (x + 4) * k * 3; for (let dx = 0; dx < k; dx++) { px[o + dx * 3] = ink[0]; px[o + dx * 3 + 1] = ink[1]; px[o + dx * 3 + 2] = ink[2] } }
  fs.mkdirSync(dir, { recursive: true }); const out = path.join(dir, 'qr.png'), cover = Math.max(0.08, Math.min(0.9, +a.cover || 0.2)), S = Math.round(n * k * cover / 2) * 2, P = S + 2 * k;
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', W + 'x' + W, '-i', '-', ...(a.pic ? ['-i', a.pic, '-filter_complex', '[1:v]scale=' + S + ':' + S + ':force_original_aspect_ratio=decrease,pad=' + P + ':' + P + ':(ow-iw)/2:(oh-ih)/2:white[l];[0:v][l]overlay=(W-w)/2:(H-h)/2'] : []), '-frames:v', '1', out], { input: px, maxBuffer: 1 << 28, encoding: 'buffer' });
  if (r.error) stop('This needs ffmpeg to write the picture (node scripts/doctor.mjs says how to add it).'); if (r.status) stop('ffmpeg could not write ' + out + ': ' + String(r.stderr).trim().slice(-200));
  console.log('wrote ' + out + '  (' + W + ' px, ' + n + ' squares a side' + (a.pic ? ', ' + path.basename(a.pic) + ' in the middle over ' + Math.round(cover * 100) + ' % of the width' : '') + ')');
  const { ffmpegHas } = await import('./drawtext.mjs');
  if (!ffmpegHas('quirc')) { console.log('Not read back here: this ffmpeg cannot read QR codes. Scan it with a phone before it goes on an end card.'); return }
  const d = spawnSync('ffmpeg', ['-v', 'error', '-i', out, '-vf', 'quirc,metadata=mode=print:file=-', '-f', 'null', '-'], { encoding: 'utf8' }), got = /lavfi\.quirc\.0\.payload=([^\r\n]*)/.exec(d.stdout || '');
  if (!got || got[1] !== text) { try { fs.renameSync(out, path.join(dir, 'qr-unreadable.png')) } catch { } stop('The code does not read back' + (got ? ' as written (it says "' + got[1].slice(0, 60) + '")' : '') + (a.pic ? ': the picture covers too much of it. Use a smaller --cover (0.2 is safe) or leave the picture out.' : '.') + ' It was kept as qr-unreadable.png, never as qr.png.', 2) }
  console.log('Read back: the code says exactly "' + text + '".\nOn the end card keep it at least a fifth of the frame wide, on a plain light patch, on screen for 4 seconds or more, and say where it leads. A phone held at a moving video is harder than this test: scan the finished film once.');
}

// ---- self-test (the font sheet)
async function selfTest() {
  const ok = (c, m) => { if (!c) { console.error('thumb self-test failed: ' + m); process.exit(1) } };
  const u16 = t => Buffer.from([...t].flatMap(c => [c.charCodeAt(0) >> 8, c.charCodeAt(0) & 255]));
  const fake = (name, weight) => { // the smallest file with a name table and a weight: what fontInfo reads
    const str = u16(name), nameT = Buffer.concat([Buffer.from([0, 0, 0, 1, 0, 18, 0, 3, 0, 1, 4, 9, 0, 4, str.length >> 8, str.length & 255, 0, 0]), str]), os2 = Buffer.alloc(8); os2.writeUInt16BE(weight, 4);
    const head = Buffer.alloc(12 + 32); head.writeUInt32BE(0x00010000, 0); head.writeUInt16BE(2, 4);
    head.write('OS/2', 12, 'latin1'); head.writeUInt32BE(44, 20); head.writeUInt32BE(os2.length, 24); head.write('name', 28, 'latin1'); head.writeUInt32BE(44 + os2.length, 36); head.writeUInt32BE(nameT.length, 40);
    return Buffer.concat([head, os2, nameT]);
  };
  const i = fontInfo(fake('Night Poster Black', 900));
  ok(i && i.name === 'Night Poster Black' && i.weight === 900, 'a font file gives its real name and weight, not its file name (' + JSON.stringify(i) + ')');
  ok(fontInfo(Buffer.from('this is not a font at all, only text')) === null && fontInfo(Buffer.alloc(3)) === null && fontInfo(fake('X', 400).subarray(0, 30)) === null, 'planted fault: a file that only has a font\'s ending, or is cut short, is unreadable, never a crash');
  const os = await import('node:os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fonts-')), sub = path.join(tmp, 'more'); fs.mkdirSync(sub);
  fs.writeFileSync(path.join(tmp, 'thin.ttf'), fake('Airy Thin', 200)); fs.writeFileSync(path.join(sub, 'heavy.otf'), fake('Slab Heavy', 800)); fs.writeFileSync(path.join(tmp, 'mid.TTF'), fake('Plain Regular', 400));
  fs.writeFileSync(path.join(tmp, 'broken.ttf'), 'not a font'); fs.writeFileSync(path.join(tmp, 'pack.ttc'), 'x'); fs.writeFileSync(path.join(tmp, 'readme.txt'), 'x');
  const L = listFonts([tmp]);
  ok(L.fonts.map(x => x.name).join() === 'Slab Heavy,Plain Regular,Airy Thin', 'fonts are found in subfolders too and come heaviest first (' + L.fonts.map(x => x.name).join() + ')');
  ok(L.unreadable === 1 && L.collections === 1, 'a broken file and a font collection are counted, not put on the sheet');
  ok(listFonts([tmp], 'slab|thin').fonts.length === 2 && listFonts([tmp], 'nothing-like-this').fonts.length === 0, '--match keeps the fonts whose name fits');
  ok(listFonts([path.join(tmp, 'gone')]).fonts.length === 0, 'a folder that is not there gives no fonts, no crash');
  const none = spawnSync(process.execPath, [process.argv[1], '--fonts', path.join(tmp, 'o'), '--from', path.join(tmp, 'gone')], { encoding: 'utf8' });
  ok(none.status === 1 && /No fonts/.test(none.stderr), 'no fonts found is said in plain words (' + none.stderr.trim().slice(0, 120) + ')');
  { // the QR code
  const q = qrMatrix('https://example.com/'), n = q.m.length, row = y => q.m[y].map(v => v ? 1 : 0).join('');
  ok(q.version === 3 && n === 29, 'a 20-letter link needs the third size of code (29 squares a side; the second holds 14 letters): size ' + q.version + ', ' + n + ' a side');
  ok(row(0).startsWith('11111110') && row(1).startsWith('10000010') && row(2).startsWith('10111010') && row(6).startsWith('11111110') && row(0).endsWith('01111111') && row(n - 1).startsWith('11111110'), 'the three corner eyes are drawn');
  ok(q.m[n - 8][8] === true && [...Array(n - 16)].every((_, i) => q.m[6][8 + i] === (i % 2 === 0)), 'the dark square and the timing line are in place');
  const fb = (() => { let b = 0; for (let i = 0; i <= 5; i++) b |= (q.m[i][8] ? 1 : 0) << i; b |= (q.m[7][8] ? 1 : 0) << 6; b |= (q.m[8][8] ? 1 : 0) << 7; b |= (q.m[8][7] ? 1 : 0) << 8; for (let i = 9; i < 15; i++) b |= (q.m[8][14 - i] ? 1 : 0) << i; return b ^ 0x5412 })();
  ok((fb >> 13) === 2 && (() => { let r = fb >> 10; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); return (r & 1023) === (fb & 1023) })(), 'the code says which error correction it carries (the strongest), with a valid check word');
  ok(qrMatrix('x'.repeat(119)).version === 10 && qrMatrix('x'.repeat(98)).version === 9 && qrMatrix('x'.repeat(7)).version === 1, 'the code grows with the text: 7, 98 and 119 letters fill sizes 1, 9 and 10');
  let long = ''; try { qrMatrix('x'.repeat(120)) } catch (e) { long = e.message } ok(/119/.test(long), 'a text over 119 characters is refused in plain words, never cut short');
  ok(qrCodewords([...Buffer.from('hello')], 1).length === 26 && (() => { const c = qrCodewords([...Buffer.from('hello')], 1), g = rsDivisor(17); return rsRemainder(c, g).every(v => v === 0) })(), 'the error correction words fit their data (dividing the whole block leaves nothing)');
  ok(JSON.stringify(qrMatrix('https://example.com/').m) === JSON.stringify(q.m) && JSON.stringify(qrMatrix('https://example.com/a').m) !== JSON.stringify(q.m), 'the same text gives the same code, another text another code');
  if ((await import('./drawtext.mjs')).ffmpegHas('quirc')) {
    for (const text of ['https://example.com/', 'https://www.youtube.com/@watchsuppa?sub_confirmation=1', 'Zürich café 東京', 'x'.repeat(119)]) {
      const r = spawnSync(process.execPath, [process.argv[1], '--qr', text, path.join(tmp, 'qr' + text.length)], { encoding: 'utf8' });
      ok(r.status === 0 && /Read back: the code says exactly/.test(r.stdout), 'a real decoder reads the code back (' + text.slice(0, 30) + '): ' + (r.stderr || r.stdout).slice(-200));
    }
    const logo = path.join(tmp, 'logo.png'); spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=red:s=200x200', '-frames:v', '1', logo]);
    const r1 = spawnSync(process.execPath, [process.argv[1], '--qr', 'https://example.com/shop', path.join(tmp, 'qrl'), '--pic', logo], { encoding: 'utf8' });
    ok(r1.status === 0 && /Read back/.test(r1.stdout), 'a code with a picture in its middle still reads back: ' + (r1.stderr || r1.stdout).slice(-200));
    const r2 = spawnSync(process.execPath, [process.argv[1], '--qr', 'https://example.com/shop', path.join(tmp, 'qrb'), '--pic', logo, '--cover', '0.7'], { encoding: 'utf8' });
    ok(r2.status === 2 && /does not read back/.test(r2.stderr), 'planted fault: a picture that covers most of the code makes it unreadable, and that is refused');
  }
  }
  // the real sheet, when this computer has fonts and a browser
  const real = listFonts(fontDirs()); let exe = null; try { exe = (await import('./browser.mjs')).findBrowser() } catch { }
  if (!real.fonts.length || !exe) { console.log('thumb self-test: ok (the pure checks; ' + (exe ? 'no fonts found on this computer' : 'no browser here') + ', so no sheet was drawn)'); return }
  const q = spawnSync(process.execPath, [process.argv[1], '--fonts', path.join(tmp, 'sheet'), '--text', 'Rinse Rice 7', '--max', '6'], { encoding: 'utf8', timeout: 120000 });
  ok(q.status === 0 && /wrote .*fonts\.jpg/.test(q.stdout), 'the sheet is drawn from this computer\'s fonts: ' + (q.stderr || q.stdout).slice(-300));
  const j = JSON.parse(fs.readFileSync(path.join(tmp, 'sheet', 'fonts.json'), 'utf8'));
  ok(j.fonts.length >= 1 && j.fonts.length <= 6 && j.fonts.every(x => fs.existsSync(x.file)), 'fonts.json lists at most --max fonts, each with its file');
  const pr = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path.join(tmp, 'sheet', 'fonts.jpg')], { encoding: 'utf8' });
  ok(!pr.stdout || /^1600,\d+/.test(pr.stdout.trim()), 'the sheet is a 1600-wide picture (' + pr.stdout.trim() + ')');
  console.log('thumb self-test: ok');
}
