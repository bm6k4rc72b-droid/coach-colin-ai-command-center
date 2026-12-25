// Sub-pixel shift between two square grey pictures by phase correlation (Hann window, peak refined by a parabola).
// Shared by pathcheck.mjs --source (each final frame against its own source frame) and grainhold.mjs (the picture's own move).
// N must be a power of two. A picture is a Uint8Array/Buffer of N*N grey values starting at offset o.
function fft(re, im, inv) {
  const L = re.length;
  for (let i = 1, j = 0; i < L; i++) { let b = L >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= L; len <<= 1) {
    const a = (inv ? 2 : -2) * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a), h = len / 2;
    for (let i = 0; i < L; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < h; k++) {
        const ur = re[i + k], ui = im[i + k], vr = re[i + k + h] * cr - im[i + k + h] * ci, vi = re[i + k + h] * ci + im[i + k + h] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + h] = ur - vr; im[i + k + h] = ui - vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
function fft2(re, im, inv, N) {
  const a = new Float64Array(N), b = new Float64Array(N);
  for (let y = 0; y < N; y++) { for (let x = 0; x < N; x++) { a[x] = re[y * N + x]; b[x] = im[y * N + x]; } fft(a, b, inv); for (let x = 0; x < N; x++) { re[y * N + x] = a[x]; im[y * N + x] = b[x]; } }
  for (let x = 0; x < N; x++) { for (let y = 0; y < N; y++) { a[y] = re[y * N + x]; b[y] = im[y * N + x]; } fft(a, b, inv); for (let y = 0; y < N; y++) { re[y * N + x] = a[y]; im[y * N + x] = b[y]; } }
}
const hann = new Map();
// the spectrum of one picture, reusable against many others
export function spectrum(buf, o, N) {
  if (!hann.has(N)) { const h = new Float64Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = (0.5 - 0.5 * Math.cos(2 * Math.PI * x / (N - 1))) * (0.5 - 0.5 * Math.cos(2 * Math.PI * y / (N - 1))); hann.set(N, h); }
  const w = hann.get(N), re = new Float64Array(N * N), im = new Float64Array(N * N); let m = 0;
  for (let i = 0; i < N * N; i++) m += buf[o + i]; m /= N * N;
  for (let i = 0; i < N * N; i++) re[i] = (buf[o + i] - m) * w[i];
  fft2(re, im, false, N); return [re, im, N];
}
// how far picture b sits from picture a: { x, y } in pixels, and peak (about 1 for the same picture moved, near 0 for unrelated)
export function shift(a, b) {
  const N = a[2], re = new Float64Array(N * N), im = new Float64Array(N * N);
  for (let i = 0; i < N * N; i++) { const x = b[0][i] * a[0][i] + b[1][i] * a[1][i], y = b[1][i] * a[0][i] - b[0][i] * a[1][i], m = Math.hypot(x, y) + 1e-9; re[i] = x / m; im[i] = y / m; }
  fft2(re, im, true, N);
  let best = -Infinity, bx = 0, by = 0; for (let i = 0; i < N * N; i++) if (re[i] > best) { best = re[i]; bx = i % N; by = (i / N) | 0; }
  const at = (x, y) => re[((y + N) % N) * N + (x + N) % N], sub = (m, c, p) => { const d = m - 2 * c + p; return d ? 0.5 * (m - p) / d : 0; };
  let x = bx + sub(at(bx - 1, by), best, at(bx + 1, by)), y = by + sub(at(bx, by - 1), best, at(bx, by + 1));
  if (x > N / 2) x -= N; if (y > N / 2) y -= N;
  return { x, y, peak: best / (N * N) };
}
