// The mountains of Skyburner: ridged noise with a flight course carved through it, then rain. Two million drops run downhill, pick rock up where they are fast and drop it where they are slow.
// gcc -O3 -march=native -fopenmp -o peaks peaks.c -lm; ./peaks course.f32 n out.raw   (see peaks.py)
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define W 640
#define D 1536
#define C 14.f
static float h[W * D], h0[W * D], fl[W * D], dist_[W * D], fy[W * D], sh[W * D], ao[W * D]; static unsigned S = 7; static float rf() { S ^= S << 13; S ^= S >> 17; S ^= S << 5; return (S & 0xffffff) / 16777216.f; }
static float hs(int x, int y, int k) { unsigned n = x * 374761393u + y * 668265263u + k * 2147483647u; n = (n ^ (n >> 13)) * 1274126177u; return ((n ^ (n >> 16)) & 0xffffff) / 16777216.f; }
static float vn(float x, float y, int k) { int i = floorf(x), j = floorf(y); float u = x - i, v = y - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); float a = hs(i, j, k), b = hs(i + 1, j, k), c = hs(i, j + 1, k), d = hs(i + 1, j + 1, k); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
static float ridge(float x, float y) { float a = 1, s = 0, n = 0, w = 1; for (int o = 0; o < 7; o++) { float r = 1 - fabsf(vn(x, y, o) * 2 - 1); r *= r; r *= w; w = fminf(1, fmaxf(0, r * 1.7f)); s += r * a; n += a; a *= .5f; float t = x * 1.62f + y * 1.18f; y = y * 1.62f - x * 1.18f; x = t + 7.3f; } return s / n; }
static float fbm(float x, float y) { float a = .5f, v = 0; for (int o = 0; o < 6; o++) { v += a * vn(x, y, 60 + o); a *= .5f; float t = x * 1.6f + y * 1.2f; y = y * 1.6f - x * 1.2f; x = t; } return v; }
static float sm(float a, float b, float x) { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
int main(int c, char **v) {
  int n = atoi(v[2]); float *P = malloc(n * 16); FILE *f = fopen(v[1], "rb"); if (fread(P, 16, n, f) != (size_t)n) return 1; fclose(f);
#pragma omp parallel for
  for (int j = 0; j < D; j++) for (int i = 0; i < W; i++) { float x = (i - W / 2) * C, l = j * C, b = 1e9, y = 0, w = 0; for (int k = 0; k < n; k++) { float dx = x - P[k * 4], dl = l - P[k * 4 + 1], d = dx * dx + dl * dl; if (d < b) { b = d; y = P[k * 4 + 2]; w = P[k * 4 + 3]; } } b = sqrtf(b); int q = j * W + i; dist_[q] = b - w * (.82f + .5f * vn(x / 310, l / 310, 50)) - 60 * (vn(x / 90, l / 90, 51) - .5f); fy[q] = y;
    float wx = x + 260 * (vn(x / 900, l / 900, 21) - .5f), wl = l + 260 * (vn(x / 900, l / 900, 22) - .5f), r = .62f * ridge(wx / 1750 + 3, wl / 1750 + 9) + .30f * ridge(wx / 690 + 13, wl / 690 + 2) + .34f * (fbm(wx / 1300, wl / 1300) - .22f), big = .55f + .9f * vn(x / 3300, l / 3300, 31), amp = 2050 * big * (1 - sm(14600, 16600, l)) + 46 * sm(14600, 16600, l) * (1 - sm(19000, 19800, l)), up = sm(-40, 1050, dist_[q]), wall = sm(-20, 260, dist_[q]) * (1 - sm(14300, 15400, l));
    float base = y + (vn(x / 130, l / 130, 40) - .5f) * 14 + wall * (120 + 190 * vn(x / 420, l / 420, 41)) + amp * r * (.15f * wall + .85f * up * up * (3 - 2 * up)); if (l > 19000) base -= sm(19000, 20600, l) * 70; h[q] = base; }
  memcpy(h0, h, sizeof h); const int N = 2100000;
  for (int k = 0; k < N; k++) { float x = rf() * (W - 3) + 1, y = rf() * (D - 3) + 1, dx = 0, dy = 0, sp = 1, wa = 1, sd = 0; if (y > 1180) continue; for (int t = 0; t < 70; t++) { int i = x, j = y, q = j * W + i; float u = x - i, w = y - j, a = h[q], b = h[q + 1], e = h[q + W], g = h[q + W + 1], gx = ((b - a) * (1 - w) + (g - e) * w) / C, gy = ((e - a) * (1 - u) + (g - b) * u) / C, hh = a * (1 - u) * (1 - w) + b * u * (1 - w) + e * (1 - u) * w + g * u * w; dx = dx * .06f - gx * .94f; dy = dy * .06f - gy * .94f; float L = sqrtf(dx * dx + dy * dy); if (L < 1e-5f) break; dx /= L; dy /= L; x += dx; y += dy; if (x < 2 || y < 2 || x > W - 4 || y > D - 4) break; fl[q] += wa; int i2 = x, j2 = y, q2 = j2 * W + i2; float u2 = x - i2, w2 = y - j2, h2 = h[q2] * (1 - u2) * (1 - w2) + h[q2 + 1] * u2 * (1 - w2) + h[q2 + W] * (1 - u2) * w2 + h[q2 + W + 1] * u2 * w2, dh = h2 - hh, cap = fmaxf(-dh / C, .012f) * sp * wa * 26;
      if (sd > cap || dh > 0) { float m = dh > 0 ? fminf(dh, sd) : (sd - cap) * .26f; sd -= m; h[q] += m * (1 - u) * (1 - w); h[q + 1] += m * u * (1 - w); h[q + W] += m * (1 - u) * w; h[q + W + 1] += m * u * w; } else { float m = fminf((cap - sd) * .34f, -dh) * .75f; if (h[q] < h0[q] - 190) m = 0; for (int jj = -1; jj <= 1; jj++) for (int ii = -1; ii <= 1; ii++) { float k9 = (ii == 0 && jj == 0) ? .28f : (ii == 0 || jj == 0) ? .11f : .07f; h[q + jj * W + ii] -= m * k9; } sd += m; }
      sp = sqrtf(fmaxf(.02f, sp * sp - dh * .16f)); if (sp > 7) sp = 7; wa *= .982f; } }
  for (int q = 0; q < W * D; q++) { float lo = h0[q] - 210, hi = h0[q] + 70; h[q] = h[q] < lo ? lo : h[q] > hi ? hi : h[q]; }   /* nothing digs for ever */
  for (int r = 0; r < 14; r++) for (int j = 1; j < D - 1; j++) for (int i = 1; i < W - 1; i++) { int q = j * W + i; float mx = 0; int b = 0; int nb[4] = {q - 1, q + 1, q - W, q + W}; for (int k = 0; k < 4; k++) { float d = h[q] - h[nb[k]]; if (d > mx) { mx = d; b = nb[k]; } } float T = C * 1.75f; if (mx > T) { float m = (mx - T) * .25f; h[q] -= m; h[b] += m; } }
  for (int q = 0; q < W * D; q++) { float d = dist_[q]; float k = 1 - sm(-60, 30, d), bed = 9 * (1 - sm(-150, -70, d)); h[q] = h[q] * (1 - k) + fminf(h[q], fy[q] + 9 - bed) * k; }   /* the course itself stays open */
  float sx = -.5199f / .9541f, sz = .7998f / .9541f, st = .29994f / .9541f;   /* the game's sun */
#pragma omp parallel for
  for (int j = 0; j < D; j++) for (int i = 0; i < W; i++) { int q = j * W + i; float s = 1, o = 0; for (float t = 1; t < 330; t += 1 + t * .02f) { float x = i + sx * t, y = j + sz * t; int a = x, b = y; if (a < 0 || b < 0 || a > W - 2 || b > D - 2) break; float u = x - a, w = y - b, hh = h[b * W + a] * (1 - u) * (1 - w) + h[b * W + a + 1] * u * (1 - w) + h[(b + 1) * W + a] * (1 - u) * w + h[(b + 1) * W + a + 1] * u * w, d = (h[q] + 2 + st * t * C - hh) / (t * C); if (d < s * .028f) s = fmaxf(0, d / .028f); if (s <= 0) break; } sh[q] = s;
    for (int k = 0; k < 12; k++) { float a = k * .5236f, m = 0; for (float t = 2; t < 40; t *= 1.5f) { int x = i + cosf(a) * t, y = j + sinf(a) * t; if (x < 0 || y < 0 || x >= W || y >= D) break; float d = (h[y * W + x] - h[q]) / (t * C); if (d > m) m = d; } o += m / sqrtf(1 + m * m); } ao[q] = 1 - o / 12; }
  f = fopen(v[3], "wb"); fwrite(h, 4, W * D, f); fwrite(sh, 4, W * D, f); fwrite(ao, 4, W * D, f); fwrite(fl, 4, W * D, f); fclose(f); return 0; }
