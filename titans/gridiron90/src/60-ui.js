// Screens, score bug and play-call sheet.
const $ = s => document.querySelector(s);
function show(id) { document.querySelectorAll('.scr').forEach(el => el.classList.toggle('on', el.id === id)); G.screen = id; }
function banner(t) { const el = $('#banner'); el.textContent = t; el.classList.add('on'); clearTimeout(banner._t); banner._t = setTimeout(() => el.classList.remove('on'), 1400); }
function hideCall() { $('#call').classList.remove('on'); }
function showCall() {
  const box = $('#call'); box.classList.add('on');
  const off = G.user === G.poss;
  $('#callwho').textContent = off ? 'Offense · ' + TEAMS[G.poss].city : 'Defense · ' + TEAMS[G.user].city;
  const list = off ? OFF_PLAYS : DEF_PLAYS;
  $('#plays').innerHTML = list.map(p => '<button data-play="' + p.id + '"><b>' + p.name + '</b><span>' + p.form + '</span></button>').join('');
  $('#plays').querySelectorAll('button').forEach(b => b.onclick = () => {
    const p = list.find(x => x.id === b.dataset.play);
    if (off) G.offPlay = p; else G.defPlay = p;
    cpuPick();
    G.phase = 'presnap'; hideCall(); lineup('scrimmage'); banner('Ready · Space to snap');
  });
}
function showKickPrompt() {
  const box = $('#call'); box.classList.add('on');
  $('#callwho').textContent = 'Kickoff';
  $('#plays').innerHTML = '<button data-play="kick"><b>Kick off</b><span>Space</span></button>';
  $('#plays button').onclick = () => { hideCall(); kickNow(); };
}
function showFinal() {
  show('final');
  $('#finalscore').textContent = TEAMS.sf.abbr + ' ' + G.score.sf + '  ·  ' + TEAMS.den.abbr + ' ' + G.score.den;
}
function hud() {
  const fmt = s => { s = Math.max(0, s | 0); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
  $('#bug').innerHTML = '<b>' + TEAMS.sf.abbr + '</b> ' + G.score.sf + '<i></i><b>' + TEAMS.den.abbr + '</b> ' + G.score.den +
    '<em>Q' + G.q + ' ' + fmt(G.clock) + '</em><span>' + G.down + dow(G.down) + ' & ' + Math.max(0, G.toGo | 0) + ' · ball ' + (G.ballOn | 0) + '</span>';
  $('#who').textContent = G.ctrl ? G.ctrl.name + ' #' + G.ctrl.num : '';
  $('#phase').textContent = G.phase;
}
function dow(n) { return n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'; }

function bindMenus() {
  $('#playbtn').onclick = () => { audioStart(); show('select'); drawSelect(); };
  $('#helpbtn').onclick = () => show('help');
  $('#helpback').onclick = () => show('title');
  $('#again').onclick = () => location.reload();
}
function drawSelect() {
  const root = $('#teams');
  root.innerHTML = ['sf', 'den'].map(id => {
    const T = TEAMS[id];
    const stars = ROSTER[id].filter(p => ['Joe Montana', 'Jerry Rice', 'Roger Craig', 'John Taylor', 'Ronnie Lott', 'John Elway', 'Bobby Humphrey', 'Steve Atwater', 'Shannon Sharpe', 'Karl Mecklenburg'].includes(p[2]));
    return '<button class="team" data-team="' + id + '" style="--c:' + T.colors.pri + '"><strong>' + T.city + '</strong><b>' + T.name + '</b><span>' + T.record + ' · ' + T.coach + '</span><em>' + T.home + '</em><small>' + stars.map(p => p[1] + ' ' + p[2]).join(' · ') + '</small></button>';
  }).join('');
  root.querySelectorAll('button').forEach(b => b.onclick = () => startGame(b.dataset.team));
}
function startGame(team) {
  G.user = team; G.home = team; G.stadium = team;
  G.poss = team === 'sf' ? 'den' : 'sf'; // user receives opening kickoff
  G.dir = 1; G.score = { sf: 0, den: 0 }; G.q = 1; G.clock = G.quarterLen; G.plays = 0;
  clearWorld(); addBowl(G.stadium);
  document.body.classList.add('playing');
  show('hud');
  kickoffBy(team === 'sf' ? 'den' : 'sf');
  // kickoffBy sets poss to other(team). We want user to receive, so poss should be user.
  G.poss = team; G.dir = 1; G.ballOn = 35;
  startKickoff();
}
