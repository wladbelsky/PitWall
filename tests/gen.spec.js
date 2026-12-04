// The generator alone, in Node (no page): js/noise.js, trackgen.js and mapgen.js are pure
const fs = require('fs'), path = require('path');
const { test, expect } = require('@playwright/test');
const src = ['noise', 'trackgen', 'mapgen'].map(f => fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8').replace("'use strict';", '')).join('\n');
const M = {}; for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k]; M.random = () => { throw new Error('Math.random in the generator'); };
const load = () => new Function('Math', src + ';return { TRACKGEN, MAP, TG, groundH };')(M);
const G = load(), AX = [0.05, 0.35, 0.65, 0.95], mean = a => a.reduce((x, y) => x + y, 0) / a.length;

for (const cx of AX) test(`circuits of complexity ${cx}: closed, as long as asked, never crossing, no corner too tight`, () => {
  for (const len of [2.2, 3.5, 5, 7, 10]) for (let seed = 1; seed <= 12; seed++) {
    const T = G.TRACKGEN.build({ seed, len, elev: 0.5, cx }), at = `seed ${seed} len ${len}`, N = T.N;
    expect(Math.abs(T.L / 1000 / len - 1), at).toBeLessThan(0.02);
    let gap = 0; for (let i = 0; i < N; i++) gap = Math.max(gap, Math.hypot(T.x[(i + 1) % N] - T.x[i], T.z[(i + 1) % N] - T.z[i])); expect(gap, at + ': a gap').toBeLessThan(T.ds * 1.2);
    expect(G.TRACKGEN.stats(T).minR, at).toBeGreaterThan(G.TG.minR * 0.9);
    let near = 1e9; for (let i = 0; i < N; i += 4) for (let j = i + 80; j < N; j += 4) if (N - (j - i) > 80) near = Math.min(near, Math.hypot(T.x[i] - T.x[j], T.z[i] - T.z[j])); expect(near, at + ': parts too near').toBeGreaterThan(30);
    expect(T.straight.L, at).toBeGreaterThan(180); expect(T.corners.length, at).toBeGreaterThan(3); expect(T.kerbs.length, at).toBeGreaterThan(3);
  }
});

test('the dials do what they say: more complexity, more corners a km; more elevation, more of a climb', () => {
  const by = AX.map(cx => mean([3, 5, 7].flatMap(len => [1, 2, 3, 4, 5, 6, 7, 8].map(seed => { const T = G.TRACKGEN.build({ seed, len, elev: 0.5, cx }); return T.corners.length / len; }))));
  for (let i = 1; i < by.length; i++) expect(by[i], by.map(x => x.toFixed(2)).join(' ')).toBeGreaterThan(by[i - 1]);
  const up = AX.map(elev => mean([1, 2, 3, 4, 5, 6].map(seed => { const p = { seed, len: 4.5, elev, cx: 0.5 }, T = G.TRACKGEN.build(p); G.MAP.seat(T, p); return G.TRACKGEN.stats(T).drop; })));
  for (let i = 1; i < up.length; i++) expect(up[i], up.map(x => x.toFixed(0)).join(' ')).toBeGreaterThan(up[i - 1] * 1.2);
});

test('even the simplest circuit has a hard corner', () => { for (let seed = 1; seed <= 25; seed++) { const T = G.TRACKGEN.build({ seed, len: 5, elev: 0.3, cx: 0.05 }); expect(Math.min(...T.corners.map(c => c.R)), `seed ${seed}`).toBeLessThan(60); } });

test('the land lets the road through: no ground over the asphalt, no tree on the track, no ramp too steep', () => {
  for (const [seed, len, elev, cx] of [[1, 2.4, 1, 0.9], [2, 4.5, 0.6, 0.5], [3, 6.5, 1, 0.7], [4, 5, 0.05, 0.2], [5, 9, 0.8, 0.95]]) {
    const p = { seed, len, elev, cx }, T = G.TRACKGEN.build(p); G.MAP.build(T, p); let over = -1e9, sunk = 0, at = 0;
    for (let i = 0; i < T.N; i += 2) for (const u of [-1, -0.5, 0, 0.5, 1]) { const o = u * T.w[i] / 2, d = G.groundH(T.x[i] - T.tz[i] * o, T.z[i] + T.tx[i] * o) - G.MAP.road(T, i, o); if (d > over) { over = d; at = i * T.ds; } sunk = Math.min(sunk, d); }
    expect(over, `seed ${seed}: the ground over the road at s ${at.toFixed(0)}`).toBeLessThan(-0.005); expect(sunk, `seed ${seed}: the road in the air`).toBeGreaterThan(-0.6);
    expect(G.TRACKGEN.stats(T).grade, `seed ${seed}`).toBeLessThan(0.15);
    const t = G.MAP.trees; expect(t.length / 5).toBeGreaterThan(2000); for (let k = 0; k < t.length; k += 5) if (G.MAP.sample(G.MAP.edge, t[k], t[k + 1]) < 7) throw new Error(`seed ${seed}: a tree ${G.MAP.sample(G.MAP.edge, t[k], t[k + 1]).toFixed(1)} m from the road`);
  }
});

test('the same seed is the same track, whatever was made before it', () => {
  const p = { seed: 77, len: 4.4, elev: 0.7, cx: 0.6 }, hash = g => { const T = g.TRACKGEN.build(p); g.MAP.build(T, p); let h = 0; for (const a of [T.x, T.z, T.y, T.line, g.MAP.h, g.MAP.trees]) for (let i = 0; i < a.length; i++) h = (Math.imul(h, 31) + Math.round(a[i] * 1000)) | 0; return h; };
  const a = hash(G); G.TRACKGEN.build({ seed: 3, len: 3, elev: 0, cx: 1 }); expect(hash(G)).toBe(a); expect(hash(load())).toBe(a);
});
