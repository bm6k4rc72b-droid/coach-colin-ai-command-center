// What the driver sees. The dials are the simulation's own numbers, not a decoration: the boost gauge
// is the real manifold pressure, the AFR gauge is the real mixture, and the knock light comes on when
// the real knock margin runs out.
import { el, $, clamp, lerp, fmt, mph, kph, SET, G, PI, min, max } from './core.js';
import * as W from './world.js';

export const HUD = { root: null, on: 0 };
let dial, dctx, mapc, mctx, bars = {}, tele = null, board = null, msg = null, msgT = 0;

export function build() {
  const r = el('div', 'hud');
  HUD.root = r;
  r.innerHTML = `
    <div class="h-left">
      <canvas class="h-dial" width="300" height="300"></canvas>
      <div class="h-speed"><b>0</b><i>mph</i></div>
      <div class="h-gear">N</div>
    </div>
    <div class="h-right">
      <canvas class="h-map" width="220" height="220"></canvas>
      <div class="h-board"></div>
    </div>
    <div class="h-strip">
      <div class="h-bar" data-k="boost"><label>BOOST</label><span></span><u>0.0 bar</u></div>
      <div class="h-bar" data-k="afr"><label>LAMBDA</label><span></span><u>1.00</u></div>
      <div class="h-bar" data-k="coolant"><label>COOLANT</label><span></span><u>90&deg;</u></div>
      <div class="h-bar" data-k="oil"><label>OIL</label><span></span><u>95&deg;</u></div>
      <div class="h-bar" data-k="tyre"><label>TYRES</label><span></span><u>40&deg;</u></div>
      <div class="h-bar" data-k="fuel"><label>FUEL</label><span></span><u>100%</u></div>
      <div class="h-bar" data-k="nos"><label>NITROUS</label><span></span><u>-</u></div>
    </div>
    <div class="h-tele"></div>
    <div class="h-msg"></div>
    <div class="h-lights"></div>`;
  dial = r.querySelector('.h-dial'); dctx = dial.getContext('2d');
  mapc = r.querySelector('.h-map'); mctx = mapc.getContext('2d');
  for (const b of r.querySelectorAll('.h-bar')) bars[b.dataset.k] = { fill: b.querySelector('span'), val: b.querySelector('u'), box: b };
  tele = r.querySelector('.h-tele'); board = r.querySelector('.h-board'); msg = r.querySelector('.h-msg');
  HUD.lights = r.querySelector('.h-lights');
  HUD.on = 1;
  return r;
}

export const show = (on) => { if (HUD.root) HUD.root.style.display = on ? '' : 'none'; HUD.on = on ? 1 : 0; };
export function say(text, secs = 2.4) { if (!msg) return; msg.textContent = text; msg.classList.add('on'); msgT = secs; }

/** The rev counter, drawn fresh each frame: the red line is the one the engine actually has. */
function drawDial(car) {
  const c = dctx, R = 134, cx = 150, cy = 150;
  c.clearRect(0, 0, 300, 300);
  const limit = car.D.limit, red = car.E.vePeak * 1.12;
  const a0 = PI * .75, a1 = PI * 2.25;
  c.lineWidth = 16; c.lineCap = 'butt';
  c.strokeStyle = 'rgba(255,255,255,.08)';
  c.beginPath(); c.arc(cx, cy, R, a0, a1); c.stroke();
  // the band where this engine actually makes its power, worked out from its own curve
  const p0 = a0 + (a1 - a0) * clamp(red / limit), p1 = a0 + (a1 - a0) * clamp(limit * .96 / limit);
  c.strokeStyle = 'rgba(255,92,48,.45)';
  c.beginPath(); c.arc(cx, cy, R, p0, p1); c.stroke();
  const t = clamp(car.rpm / limit);
  const grad = c.createLinearGradient(0, 0, 300, 300);
  grad.addColorStop(0, '#39d6ff'); grad.addColorStop(.6, '#ffd166'); grad.addColorStop(1, '#ff3b2f');
  c.strokeStyle = grad; c.lineWidth = 16;
  c.beginPath(); c.arc(cx, cy, R, a0, a0 + (a1 - a0) * t); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.82)'; c.font = '600 26px ui-monospace,monospace'; c.textAlign = 'center';
  c.fillText((car.rpm | 0).toLocaleString(), cx, cy + 56);
  c.font = '500 11px ui-sans-serif,system-ui'; c.fillStyle = 'rgba(255,255,255,.42)';
  c.fillText('RPM', cx, cy + 72);
}

/** The map: the roads around you, the route if you are racing, and where everyone is. */
function drawMap(car, race) {
  const c = mctx, S = 220, half = S / 2, span = 420;
  c.clearRect(0, 0, S, S);
  c.save(); c.translate(half, half); c.rotate(-car.ry);
  const k = half / span;
  c.strokeStyle = 'rgba(150,180,220,.30)';
  c.save(); c.beginPath(); c.rect(-half, -half, S, S); c.clip();
  for (const r of W.ROADS) {
    const x0 = (r.x0 - car.x) * k, z0 = (r.z0 - car.z) * k, x1 = (r.x1 - car.x) * k, z1 = (r.z1 - car.z) * k;
    c.lineWidth = r.kind === 'street' ? 1.4 : 2.8;
    c.strokeStyle = r.kind === 'street' ? 'rgba(150,180,220,.30)' : 'rgba(170,205,245,.55)';
    c.beginPath(); c.moveTo(x0, z0); c.lineTo(x1, z1); c.stroke();
  }
  c.restore();
  if (race) {
    c.strokeStyle = 'rgba(255,196,86,.9)'; c.lineWidth = 2;
    c.beginPath();
    race.route.forEach((p, i) => { const x = (p.x - car.x) * k, z = (p.z - car.z) * k; i ? c.lineTo(x, z) : c.moveTo(x, z); });
    c.stroke();
    for (const r of race.rivals) { c.fillStyle = '#ff6a4d'; c.beginPath(); c.arc((r.car.x - car.x) * k, (r.car.z - car.z) * k, 3, 0, 7); c.fill(); }
  } else {
    for (const z of W.ZONES) {
      const x = (z.x - car.x) * k, zz = (z.z - car.z) * k;
      if (Math.abs(x) > half || Math.abs(zz) > half) continue;
      c.fillStyle = z.kind === 'garage' ? '#6fe3a0' : '#9fd2ff';
      c.beginPath(); c.arc(x, zz, 4, 0, 7); c.fill();
    }
  }
  c.restore();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(half, half - 6); c.lineTo(half - 4, half + 5); c.lineTo(half + 4, half + 5); c.fill();
}

const bar = (k, v, text, warn = 0) => {
  const b = bars[k]; if (!b) return;
  b.fill.style.width = clamp(v) * 100 + '%';
  b.val.textContent = text;
  b.box.classList.toggle('warn', !!warn);
};

/** Update everything once a frame. */
export function tick(car, race, dt) {
  if (!HUD.on) return;
  drawDial(car);
  drawMap(car, race);
  const sp = SET.units === 'mph' ? mph(Math.abs(car.v)) : kph(Math.abs(car.v));
  HUD.root.querySelector('.h-speed b').textContent = sp.toFixed(0);
  HUD.root.querySelector('.h-speed i').textContent = SET.units;
  HUD.root.querySelector('.h-gear').textContent = car.v < -.4 ? 'R' : car.gear === 0 && Math.abs(car.v) < 1 ? 'N' : String(car.gear + 1);
  const d = car.last || {};
  const boost = (d.boost || 0) / 100;
  bar('boost', clamp(boost / 2.2), fmt(boost, 2) + ' bar');
  bar('afr', clamp((d.lambda ?? 1) / 1.4), fmt(d.lambda ?? 1, 2), (d.lambda ?? 1) > 1.05);
  bar('coolant', clamp(car.coolant / 135), fmt(car.coolant, 0) + '\u00b0', car.coolant > 110);
  bar('oil', clamp(car.oil / 160), fmt(car.oil, 0) + '\u00b0', car.oil > 130);
  const tt = car.tyres.reduce((a, t) => a + t.temp, 0) / car.tyres.length;
  bar('tyre', clamp((tt - 280) / 120), fmt(tt - 273, 0) + '\u00b0', tt > 390 || tt < 300);
  bar('fuel', clamp(car.fuel / car.tank), fmt(car.fuel / car.tank * 100, 0) + '%', car.fuel / car.tank < .12);
  bar('nos', clamp(car.nos / (car.nosBottle || 1)), car.nosBottle ? fmt(car.nos, 0) + 's' : '-');
  // the engineer's read-out: this is the engine model talking
  tele.innerHTML = `
    <span>VE <b>${fmt((d.ve ?? 0) * 100, 0)}%</b></span>
    <span>MAP <b>${fmt((d.map ?? 101325) / 1000, 0)} kPa</b></span>
    <span>IAT <b>${fmt((d.iat ?? 298) - 273, 0)}\u00b0</b></span>
    <span>SPARK <b>${fmt((d.spark ?? 1) * 100, 0)}%</b></span>
    <span>BSFC <b>${fmt(d.bsfc ?? 0, 0)}</b></span>
    <span>HP <b>${fmt(d.hp ?? 0, 0)}</b></span>
    <span class="${d.knock ? 'bad' : ''}">KNOCK</span>
    <span class="${d.lean > .05 ? 'bad' : ''}">LEAN</span>`;
  // the race board
  if (race) {
    const o = race.order();
    board.innerHTML = `<div class="b-head">${race.ev.name}${race.laps > 1 ? ` &middot; lap ${min(race.lap + 1, race.laps)}/${race.laps}` : ''}</div>` +
      o.map((p, i) => `<div class="${p.you ? 'you' : ''}">${i + 1}. ${p.name}</div>`).join('') +
      `<div class="b-time">${fmt(race.t, 2)}s</div>`;
    board.style.display = '';
    if (race.state === 'grid') {
      const n = Math.ceil(race.light);
      HUD.lights.textContent = n > 0 ? String(n) : 'GO';
      HUD.lights.className = 'h-lights on' + (n <= 0 ? ' go' : '');
    } else HUD.lights.className = 'h-lights';
  } else { board.style.display = 'none'; HUD.lights.className = 'h-lights'; }
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) msg.classList.remove('on'); }
}
