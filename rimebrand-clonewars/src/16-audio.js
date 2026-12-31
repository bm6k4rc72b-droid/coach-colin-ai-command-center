// Clone Wars voices for the saber and the blasters, synthesised in the page. No recorded sound fonts.
function cwBuf(sec, fn) { if (!AC) return null; const n = max(1, floor(AC.sampleRate * sec)), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = fn(i / AC.sampleRate, i / n); return b; }
function cwFill() {
  if (!AC || SB.hum) return;
  const put = (k, b) => { if (b) { SB[k] = b; (SETS[k.replace(/\d+$/, '')] ||= []).push(k); } };
  put('hum', cwBuf(1.1, t => (sin(t * 2 * PI * 92) * .22 + sin(t * 2 * PI * 184) * .08 + sin(t * 2 * PI * 47) * .12) * (.85 + .15 * sin(t * 2 * PI * 6))));
  put('ignite', cwBuf(.7, (t, u) => sin(t * 2 * PI * (180 + u * 520)) * (1 - u) * .7 + (Math.random() * 2 - 1) * .08 * (1 - u)));
  put('retract', cwBuf(.45, (t, u) => sin(t * 2 * PI * (420 - u * 260)) * (1 - u) * .55));
  for (let i = 1; i <= 3; i++) put('swing-' + i + '-aggressive', cwBuf(.28, (t, u) => (Math.random() * 2 - 1) * .25 * sin(u * PI) + sin(t * 2 * PI * (240 + i * 40)) * .2 * (1 - u)));
  put('clash', cwBuf(.32, (t, u) => (Math.random() * 2 - 1) * .45 * (1 - u) + sin(t * 2 * PI * 1400) * .25 * (1 - u)));
  put('training-blaster', cwBuf(.18, (t, u) => sin(t * 2 * PI * (880 - u * 420)) * (1 - u) * .7));
  put('spindle', cwBuf(.16, (t, u) => sin(t * 2 * PI * (980 - u * 500)) * (1 - u) * .65 + (Math.random() * 2 - 1) * .05));
  put('lance', cwBuf(.14, (t, u) => sin(t * 2 * PI * (760 - u * 280)) * (1 - u) * .6));
}
const soundsStart0 = soundsStart;
soundsStart = function () { soundsStart0(); cwFill(); };
const audioStart0 = audioStart;
audioStart = function () { audioStart0(); cwFill(); };
