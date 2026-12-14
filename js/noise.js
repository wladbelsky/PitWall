'use strict';
/* ===== Maths, the seeded random stream and noise =====
   Pure: no THREE, no DOM, no Date, no Math.random — js/noise.js, mapgen.js and trackgen.js also run in Node (the tests,
   and later a race worked out while the wallpaper was off): the same seed gives the same track everywhere.            */
const DEG = Math.PI / 180,
  TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const angleWrap = a => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};
function mulberry32(s) {
  s >>>= 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* an integer hash of a lattice point → 0..1 (no Math.sin: the same on every engine) */
function hash2(i, j, seed) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519 | 0);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/* value noise 0..1 (masks) */
function vnoise(x, z, seed) {
  const i = Math.floor(x),
    j = Math.floor(z),
    f = x - i,
    g = z - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g);
  return lerp(
    lerp(hash2(i, j, seed), hash2(i + 1, j, seed), u),
    lerp(hash2(i, j + 1, seed), hash2(i + 1, j + 1, seed), u),
    v
  );
}
/* gradient noise, about −1..1 (heights: no lattice showing through, a smooth second derivative) */
const GRAD_N = 32,
  GRAD = new Float64Array(GRAD_N * 2);
for (let i = 0; i < GRAD_N; i++) {
  GRAD[i * 2] = Math.cos((i / GRAD_N) * TAU);
  GRAD[i * 2 + 1] = Math.sin((i / GRAD_N) * TAU);
}
function gnoise(x, z, seed) {
  const i = Math.floor(x),
    j = Math.floor(z),
    f = x - i,
    g = z - j,
    u = f * f * f * (f * (f * 6 - 15) + 10),
    v = g * g * g * (g * (g * 6 - 15) + 10);
  const at = (a, b) => {
    const k = ((hash2(i + a, j + b, seed) * GRAD_N) | 0) * 2;
    return GRAD[k] * (f - a) + GRAD[k + 1] * (g - b);
  };
  return lerp(lerp(at(0, 0), at(1, 0), u), lerp(at(0, 1), at(1, 1), u), v) * 1.5;
}
/* a closed array smoothed by a Gaussian of `sigma` samples (three box passes) */
function smoothLoop(a, sigma) {
  const n = a.length,
    r = Math.max(0, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  if (!r) return Float64Array.from(a);
  let src = Float64Array.from(a);
  for (let p = 0; p < 3; p++) {
    const out = new Float64Array(n);
    let s = 0;
    for (let k = -r; k <= r; k++) s += src[((k % n) + n) % n];
    for (let i = 0; i < n; i++) {
      out[i] = s / (2 * r + 1);
      s += src[(i + r + 1) % n] - src[(((i - r) % n) + n) % n];
    }
    src = out;
  }
  return src;
}
