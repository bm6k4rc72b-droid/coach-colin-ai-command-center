// A director's grade as an ffmpeg filter chain, built from the palette in directors.json:
// shadows lean to the 2nd colour, mids to the 3rd, highlights to the 5th, then saturation, contrast and black lift.
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const lean = (h, k) => { const c = rgb(h), m = (c[0] + c[1] + c[2]) / 3; return c.map(x => Math.max(-0.12, Math.min(0.12, (x - m) * k)).toFixed(3)) };
export function directorChain(p) {
  const [s, m, h] = [lean(p.colours[1], 0.5), lean(p.colours[2], 0.25), lean(p.colours[4], 0.5)];
  return `colorbalance=rs=${s[0]}:gs=${s[1]}:bs=${s[2]}:rm=${m[0]}:gm=${m[1]}:bm=${m[2]}:rh=${h[0]}:gh=${h[1]}:bh=${h[2]},eq=saturation=${p.saturation}:contrast=${p.contrast},curves=all='0/${p.lift} 1/1'`;
}
