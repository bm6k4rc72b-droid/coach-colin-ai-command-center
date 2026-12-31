// Title, kit, armory, HUD, compass, order wheel, typed orders and Web Speech.
let wheelOn = false, typing = false;
const WHEEL = [['Focus fire', 'weapons free'], ['Flank', 'Cody, flank them'], ['Hold', 'everyone hold here'], ['Suppress', 'Rex, cover me'], ['Rocket tower', 'Fives, rocket the tower'], ['Hack console', 'Echo, hack the terminal'], ['Breach tower', 'Rex, breach tower'], ['On me', 'everyone follow me']];
function show(id) {
  document.querySelectorAll('.scr').forEach(e => e.classList.toggle('on', e.id === id));
  if (id !== 'play') document.body.classList.remove('playing');
}
function uiSetup() {
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { audioStart(); const g = b.dataset.go; if (g === 'title') { G.mode = 'title'; show('title'); } else show(g); });
  const kits = $('#kits');
  kits.innerHTML = `<button data-k="jedi-blue" class="main">Jedi, blue saber</button><button data-k="jedi-green">Jedi, green saber</button><button data-k="clone">Clone trooper</button>`;
  kits.querySelectorAll('button').forEach(b => b.onclick = () => { const k = b.dataset.k; store.jedi = k !== 'clone'; store.saber = k === 'jedi-green' ? 'green' : 'blue'; kits.querySelectorAll('button').forEach(x => x.classList.toggle('main', x === b)); });
  $('#goDesert').onclick = () => { audioStart(); startDesert({ jedi: store.jedi }); };
  $('#send').onclick = () => { const v = $('#say').value; comms(false); command(v, 'text'); };
  $('#say').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { const v = $('#say').value; comms(false); command(v, 'text'); } if (e.key === 'Escape') comms(false); });
  drawWheel();
}
function drawWheel() {
  const el = $('#wheel'); el.innerHTML = '';
  const lab = document.createElement('b'); lab.textContent = 'ORDERS'; el.append(lab);
  WHEEL.forEach((w, i) => { const b = document.createElement('button'); const a = -PI / 2 + i / WHEEL.length * PI * 2; b.style.left = 130 + cos(a) * 92 + 'px'; b.style.top = 130 + sin(a) * 92 + 'px'; b.textContent = w[0]; b.onclick = () => { wheel(false); command(w[1], 'click'); }; el.append(b); });
}
function wheel(on) { wheelOn = on; $('#wheel').classList.toggle('on', on); if (on) document.exitPointerLock?.(); }
function comms(on) { typing = on; $('#talk').classList.toggle('on', on); if (on) { $('#say').value = ''; $('#say').focus(); document.exitPointerLock?.(); } }
const MIC = { on: false };
function micStart() {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) { caption('me', 'No speech recognition here. Press T and type.'); return; }
  const rec = new R(); rec.lang = 'en-US'; rec.onresult = e => { const t = e.results[0][0].transcript; command(t, 'voice'); }; rec.start(); MIC.on = true;
}
function hud() {
  $('#squad').innerHTML = MATES.map(m => `<div style="--h:${m.C.hue};--p:${Math.max(0, m.hp / m.max)}"><i></i><b>${m.C.n}</b><em>${Math.round(m.hp)}</em><span>${m.role}</span><u></u></div>`).join('');
  const w = WEAP[me.gun]; $('#gun').textContent = me.jedi && me.gun === 'saber' ? 'LIGHTSABER' : w.n;
  $('#ammo').innerHTML = me.gun === 'saber' ? '<b>∞</b>' : `<b>${me.ammo}</b> ${me.reserve}`;
  const obj = TOWER.down ? ['Tower down', 'The desert assault is done'] : ['Disable the droid tower', 'Rocket it, order a breach, or hack the bunker terminal on the left'];
  $('#obj').innerHTML = `<b>${obj[0]}</b>${obj[1]}`;
  $('#roles').innerHTML = MATES.map(m => `${m.C.n} · ${m.role}`).join('<br>');
  if (LASTORD) $('#voice').textContent = LASTORD.toUpperCase();
  compass();
  if (CAPT > 0) CAPT -= .016; else if ($('#cap')) $('#cap').innerHTML = '';
}
function compass() {
  const c = $('#cmp').getContext('2d'), W = 720; c.clearRect(0, 0, W, 52);
  c.fillStyle = '#f4e6d0'; c.font = '600 22px "Saira Condensed"'; c.textAlign = 'center';
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, d = wrap(a - cam.yaw); if (Math.abs(d) > 1.1) continue; const x = W / 2 - d / 1.1 * W / 2; c.fillText(i % 4 === 0 ? ['N', 'W', 'S', 'E'][i / 4] : '·', x, 30); }
}
