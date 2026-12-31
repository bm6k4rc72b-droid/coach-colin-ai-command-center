// Desert mission: kit first, then two ways through. Loud rocket breach, or hack the bunker terminal.
const MISSION = { on: false, tower: false, hacked: false, path: '', done: false, quiet: true };
const store = { path: '', jedi: true, saber: 'blue' };
function startDesert(o = {}) {
  MISSION.on = true; MISSION.tower = false; MISSION.hacked = false; MISSION.path = ''; MISSION.done = false;
  TERM.used = false; TERM.prog = 0; TOWER.down = false; TOWER.hp = 1;
  ALARM.lv = 0; RULE.fire = 'hold'; HABIT.loud = 0;
  me.jedi = o.jedi !== false && store.jedi; me.saberCol = store.saber === 'green' ? 0x44ff88 : 0x3aa0ff;
  me.gun = me.jedi ? 'saber' : 'dc15a'; me.saberOn = me.jedi; me.hp = 140; me.alive = true;
  me.ammo = WEAP[me.gun].mag; me.reserve = WEAP[me.gun].res;
  me.pos.set(0, H(0, -26), -26); me.yaw = 0; cam.yaw = 0; cam.pitch = -.08;
  restyleMe(); spawnSquad(); spawnFoes();
  G.mode = 'play'; document.body.classList.add('playing'); show('play');
    caption('rex', 'Breach tower on your mark. Or Echo can hack the bunker.');
  $('#voice').textContent = 'REX: BREACH TOWER';
}
function missionTick(dt) {
  if (!MISSION.on || MISSION.done) return;
  if (hypot(me.pos.x, me.pos.z + 26) > 6) MISSION.quiet = false;
  if (ALARM.lv) HABIT.loud += dt * .2;
  if (TOWER.down && !MISSION.done) {
    MISSION.done = true; store.path = MISSION.path || 'loud';
    const why = store.path === 'hack' ? 'Hacked and dropped' : 'Breached with rockets';
    $('#doneWhy').textContent = why.toUpperCase();
    $('#doneText').textContent = store.path === 'hack' ? 'Echo cut the tower from the bunker. The next pass can remember that you went quiet.' : 'The tower is scrap. The next pass can remember that you went loud.';
    if (!TEST) setTimeout(() => { if (G.mode === 'play') { G.mode = 'done'; document.body.classList.remove('playing'); show('done'); } }, 2200);
  }
}
function tryHack() {
  if (TERM.used) return;
  if (hypot(me.pos.x - TERM.pos.x, me.pos.z - TERM.pos.z) > 2.4) return;
  TERM.prog = Math.min(1, TERM.prog + .34); snd('hack');
  caption('me', 'Slicing the bunker console ' + Math.round(TERM.prog * 100) + '%');
  if (TERM.prog >= 1) { TERM.used = true; MISSION.path = 'hack'; MISSION.hacked = true; HABIT.hack++; collapseTower(); }
}
function toast(a, b) { caption('rex', a + (b ? '. ' + b : '')); }
