// The generator alone, in Node (no page): js/noise.js, trackgen.js and mapgen.js are pure
const fs = require('fs'),
  path = require('path');
const { test, expect } = require('@playwright/test');
const src = ['noise', 'biomes', 'trackgen', 'mapgen', 'places', 'city', 'venue']
  .map(f => fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8').replace("'use strict';", ''))
  .join('\n');
const M = {};
for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k];
M.random = () => {
  throw new Error('Math.random in the generator');
};
const load = () => new Function('Math', src + ';return { TRACKGEN, MAP, TG, groundH, BIOME_KEYS, CITY };')(M);
const G = load(),
  AX = [0.05, 0.35, 0.65, 0.95],
  mean = a => a.reduce((x, y) => x + y, 0) / a.length;

for (const cx of AX)
  test(`circuits of complexity ${cx}: closed, as long as asked, never crossing, no corner too tight`, () => {
    for (const len of [2.2, 3.5, 5, 7, 10])
      for (let seed = 1; seed <= 12; seed++) {
        const T = G.TRACKGEN.build({ seed, len, elev: 0.5, cx }),
          at = `seed ${seed} len ${len}`,
          N = T.N;
        expect(Math.abs(T.L / 1000 / len - 1), at).toBeLessThan(0.02);
        let gap = 0;
        for (let i = 0; i < N; i++)
          gap = Math.max(gap, Math.hypot(T.x[(i + 1) % N] - T.x[i], T.z[(i + 1) % N] - T.z[i]));
        expect(gap, at + ': a gap').toBeLessThan(T.ds * 1.2);
        expect(G.TRACKGEN.stats(T).minR, at).toBeGreaterThan(G.TG.minR * 0.9);
        let near = 1e9;
        for (let i = 0; i < N; i += 4)
          for (let j = i + 80; j < N; j += 4)
            if (N - (j - i) > 80) near = Math.min(near, Math.hypot(T.x[i] - T.x[j], T.z[i] - T.z[j]));
        expect(near, at + ': parts too near').toBeGreaterThan(30);
        expect(T.straight.L, at).toBeGreaterThan(180);
        expect(T.corners.length, at).toBeGreaterThan(3);
        expect(T.kerbs.length, at).toBeGreaterThan(3);
      }
  });

test('the dials do what they say: more complexity, more corners a km; more elevation, more of a climb', () => {
  const by = AX.map(cx =>
    mean(
      [3, 5, 7].flatMap(len =>
        [1, 2, 3, 4, 5, 6, 7, 8].map(seed => {
          const T = G.TRACKGEN.build({ seed, len, elev: 0.5, cx });
          return T.corners.length / len;
        })
      )
    )
  );
  for (let i = 1; i < by.length; i++) expect(by[i], by.map(x => x.toFixed(2)).join(' ')).toBeGreaterThan(by[i - 1]);
  const up = AX.map(elev =>
    mean(
      [1, 2, 3, 4, 5, 6].map(seed => {
        const p = { seed, len: 4.5, elev, cx: 0.5 },
          T = G.TRACKGEN.build(p);
        G.MAP.seat(T, p);
        return G.TRACKGEN.stats(T).drop;
      })
    )
  );
  for (let i = 1; i < up.length; i++)
    expect(up[i], up.map(x => x.toFixed(0)).join(' ')).toBeGreaterThan(up[i - 1] * 1.2);
});

test('the width: one all the way, or wide where cars brake and narrow where they queue; even along the garages; no corner folds', () => {
  const spread = vary =>
    mean(
      Array.from({ length: 24 }, (_, k) => {
        const T = G.TRACKGEN.build({ seed: 40 + k, len: 2.6 + (k % 5), elev: 0.5, cx: (k % 8) / 8, vary }),
          w = Array.from(T.w),
          P = T.pit,
          at = `seed ${40 + k}, vary ${vary}`;
        expect(Math.min(...w), at).toBeGreaterThan(8);
        expect(Math.max(...w), at).toBeLessThan(19.6);
        const g = [];
        for (let s = P.s0 - 20; s < P.s1 + 20; s += 4) g.push(w[((Math.round(s / T.ds) % T.N) + T.N) % T.N]);
        expect(Math.max(...g) - Math.min(...g), at).toBeLessThan(0.3);
        for (let i = 0; i < T.N; i++) {
          if (1 / Math.max(1e-6, Math.abs(T.k[i])) - w[i] / 2 < 2.4) throw new Error(`${at}: the inside edge folds`);
          if (Math.abs(w[(i + 1) % T.N] - w[i]) / T.ds > 0.16) throw new Error(`${at}: a step in the width`);
        }
        return Math.max(...w) - Math.min(...w);
      })
    );
  const a = spread(0),
    b = spread(0.5),
    c = spread(1);
  expect(a).toBeLessThan(4);
  expect(b).toBeGreaterThan(a + 1);
  expect(c).toBeGreaterThan(b + 1);
});
/* the user, twice: through a chicane the cars kept to the middle and turned sharply twice. A tight one (two corners of 50° or more, back to
   back) is cut from apex to apex — the line near the inside kerb at both — and still braked for hard */
test('a tight chicane is cut from apex to apex, and braked for', () => {
  let n = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const T = G.TRACKGEN.build(G.TRACKGEN.roll(seed)),
      { N, ds } = T,
      C = T.corners;
    // how near the line comes to the inside kerb round a corner's tightest point (the line's apex may lie a few metres from it), 1 on it
    const inside = c => {
      let m = -1;
      for (let k = -4; k <= 4; k++) {
        const i = (c.ia + k + N) % N;
        m = Math.max(m, (T.line[i] * Math.sign(c.ang)) / (T.w[i] / 2 - 1.35 + T.kroom[c.ang > 0 ? 1 : 0][i]));
      }
      return m;
    };
    for (let j = 0; j < C.length; j++) {
      const a = C[j],
        b = C[(j + 1) % C.length],
        gap = ((b.ia - a.ia + N) % N) * ds;
      if (
        Math.sign(a.ang) === Math.sign(b.ang) ||
        gap > 30 ||
        a.R > 16 ||
        b.R > 16 ||
        Math.min(Math.abs(a.ang), Math.abs(b.ang)) < (50 * Math.PI) / 180
      )
        continue;
      n++;
      const at = `seed ${seed} at ${(a.ia * ds).toFixed(0)} m`;
      expect(inside(a), at + ': the first apex').toBeGreaterThan(0.6);
      expect(inside(b), at + ': the second apex').toBeGreaterThan(0.6);
      let v = 1e9,
        va = 0;
      for (let k = -5; k < gap / ds + 5; k++) v = Math.min(v, T.v[(a.ia + k + N) % N]);
      for (let k = 10; k < 200 / ds; k++) va = Math.max(va, T.v[(a.ia - k + N) % N]);
      expect(v * 3.6, at + ': through it, km/h').toBeLessThan(115);
      expect(va * 3.6 - v * 3.6, at + ': braked for, km/h').toBeGreaterThan(70);
    }
  }
  expect(n).toBeGreaterThan(8);
});

/* the user, 2026-12-06: the cars jerked through the chicanes and ran on to the grass. The speeds were worked out from the line's bend taken
   over 6 m and smoothed, which hid the short tight arcs of a line cut from apex to apex: 41 m/s² across where 21 was meant. The bend from a
   sample to the next times the speed squared is what a car there needs */
test('the speeds know the line’s own bend: nowhere far more grip than a car has', () => {
  let worst = 0,
    over = 0,
    n = 0;
  for (let seed = 1; seed <= 14; seed++) {
    const T = G.TRACKGEN.build(G.TRACKGEN.roll(seed)),
      { N } = T,
      X = [],
      Z = [];
    for (let i = 0; i < N; i++) {
      X.push(T.x[i] - T.tz[i] * T.line[i]);
      Z.push(T.z[i] + T.tx[i] * T.line[i]);
    }
    for (let i = 0; i < N; i++) {
      const a = (i + N - 1) % N,
        b = (i + 1) % N,
        ax = X[i] - X[a],
        az = Z[i] - Z[a],
        bx = X[b] - X[i],
        bz = Z[b] - Z[i],
        g =
          T.v[i] ** 2 *
          Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz) / ((Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2));
      worst = Math.max(worst, g);
      n++;
      if (g > 24) over++;
    }
  }
  expect(worst).toBeLessThan(50);
  expect(over / n).toBeLessThan(0.0025);
});

test('even the simplest circuit has a hard corner', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const T = G.TRACKGEN.build({ seed, len: 5, elev: 0.3, cx: 0.05 });
    expect(Math.min(...T.corners.map(c => c.R)), `seed ${seed}`).toBeLessThan(60);
  }
});

test('the land lets the road through: no ground over the asphalt, no tree on the track, no ramp too steep', () => {
  for (const [seed, len, elev, cx] of [
    [1, 2.4, 1, 0.9],
    [2, 4.5, 0.6, 0.5],
    [3, 6.5, 1, 0.7],
    [4, 5, 0.05, 0.2],
    [5, 9, 0.8, 0.95],
  ]) {
    const p = { seed, len, elev, cx },
      T = G.TRACKGEN.build(p);
    G.MAP.build(T, p);
    let over = -1e9,
      sunk = 0,
      at = 0;
    for (let i = 0; i < T.N; i += 2)
      for (const u of [-1, -0.5, 0, 0.5, 1]) {
        const o = (u * T.w[i]) / 2,
          d = G.groundH(T.x[i] - T.tz[i] * o, T.z[i] + T.tx[i] * o) - G.MAP.road(T, i, o);
        if (d > over) {
          over = d;
          at = i * T.ds;
        }
        sunk = Math.min(sunk, d);
      }
    expect(over, `seed ${seed}: the ground over the road at s ${at.toFixed(0)}`).toBeLessThan(-0.005);
    expect(sunk, `seed ${seed}: the road in the air`).toBeGreaterThan(-0.6);
    expect(G.TRACKGEN.stats(T).grade, `seed ${seed}`).toBeLessThan(0.15);
    const t = G.MAP.trees;
    expect(t.length / 5).toBeGreaterThan(2000);
    for (let k = 0; k < t.length; k += 5)
      if (G.MAP.sample(G.MAP.edge, t[k], t[k + 1]) < 7)
        throw new Error(`seed ${seed}: a tree ${G.MAP.sample(G.MAP.edge, t[k], t[k + 1]).toFixed(1)} m from the road`);
  }
});

test('the same seed is the same track, whatever was made before it', () => {
  const p = { seed: 77, len: 4.4, elev: 0.7, cx: 0.6 },
    hash = g => {
      const T = g.TRACKGEN.build(p);
      g.MAP.build(T, p);
      let h = 0;
      for (const a of [T.x, T.z, T.y, T.line, g.MAP.h, g.MAP.trees])
        for (let i = 0; i < a.length; i++) h = (Math.imul(h, 31) + Math.round(a[i] * 1000)) | 0;
      return h;
    };
  const a = hash(G);
  G.TRACKGEN.build({ seed: 3, len: 3, elev: 0, cx: 1 });
  expect(hash(G)).toBe(a);
  expect(hash(load())).toBe(a);
});

for (const biome of G.BIOME_KEYS)
  test(`biome ${biome}: nothing on the track, nobody under water, lakes and lanes where they belong`, () => {
    for (const [seed, len] of [
      [3, 4],
      [8, 7],
      [15, 2.6],
    ]) {
      const p = { seed, len, elev: 0.6, cx: 0.6, biome },
        T = G.TRACKGEN.build(p),
        M = G.MAP,
        at = `seed ${seed}`;
      M.build(T, p);
      for (let i = 0; i < T.N; i += 3)
        for (const u of [-1, 0, 1]) {
          const o = (u * T.w[i]) / 2,
            d = G.groundH(T.x[i] - T.tz[i] * o, T.z[i] + T.tx[i] * o) - M.road(T, i, o);
          if (d > -0.005) throw new Error(`${at}: the ground over the road by ${d.toFixed(2)} m`);
          if (M.sea && T.y[i] < M.sea.y + 1) throw new Error(`${at}: the track under the sea`);
        }
      const H = M.houses;
      for (let i = 0; i < H.length; i += 8) {
        if (M.sample(M.room, H[i], H[i + 1]) > -7) throw new Error(`${at}: a house in the run-off`);
        if (M.wet(H[i], H[i + 1], 0)) throw new Error(`${at}: a house in the water`);
      }
      const C = M.blocks;
      if (M.city) expect(C.length / 8, at).toBeGreaterThan(400);
      for (let i = 0; i < C.length; i += 8)
        if (M.sample(M.room, C[i], C[i + 1]) > (M.B.street ? -6 : -10) || M.wet(C[i], C[i + 1], 0))
          throw new Error(`${at}: a city building where none may stand`);
      if (M.B.street) {
        expect(M.boats.length, at).toBeGreaterThan(60);
        for (const b of M.boats)
          if (M.sample(M.room, b[0], b[1]) > -6 || M.sample(M.h, b[0], b[1]) > M.sea.y - 0.3)
            throw new Error(`${at}: a boat ashore`);
      }
      const t = M.trees;
      for (let k = 0; k < t.length; k += 5) {
        if (M.wet(t[k], t[k + 1], 0.2)) throw new Error(`${at}: a tree in the water`);
        const hs = M.built.get(Math.floor(t[k] / 24) + ',' + Math.floor(t[k + 1] / 24));
        if (hs && hs.some(q => Math.hypot(q[0] - t[k], q[1] - t[k + 1]) < q[2]))
          throw new Error(`${at}: a tree in a house`);
      }
      const inside = (x, z) => {
        let c = false;
        for (let i = 0, j = T.N - 1; i < T.N; j = i++)
          if (T.z[i] > z !== T.z[j] > z && x < ((T.x[j] - T.x[i]) * (z - T.z[i])) / (T.z[j] - T.z[i]) + T.x[i]) c = !c;
        return c;
      };
      for (let i = 0; i < C.length; i += 8)
        if (inside(C[i], C[i + 1])) throw new Error(`${at}: a city building inside the track`);
      /* the road round the track (the user, 2026-12-07: the streets ended cut off at the park): metres into the city from its edge (MAP.cd) — no building
       on it nor its pavements, no tree on its road, and it runs beside the track (the city's edge is within 60 m of a fifth of the lap at least) */
      if (M.city) {
        const band = 2 * G.CITY.walk + G.CITY.ring,
          h = M.half - 8;
        for (let i = 0; i < C.length; i += 8) {
          const a = C[i + 2],
            w = C[i + 3],
            d = C[i + 4];
          for (const [u, v] of [
            [0, 0],
            [1, 1],
            [-1, 1],
            [1, -1],
            [-1, -1],
          ]) {
            const X = C[i] + (Math.cos(a) * u * w - Math.sin(a) * v * d) / 2,
              Z = C[i + 1] + (Math.sin(a) * u * w + Math.cos(a) * v * d) / 2;
            if (Math.max(Math.abs(X), Math.abs(Z)) < h && M.sample(M.cd, X, Z) < band)
              throw new Error(`${at}: a building on the road round the track`);
          }
        }
        for (let k = 0; k < t.length; k += 5) {
          const c = M.sample(M.cd, t[k], t[k + 1]);
          if (
            Math.max(Math.abs(t[k]), Math.abs(t[k + 1])) < h &&
            c > G.CITY.walk + 0.3 &&
            c < G.CITY.walk + G.CITY.ring - 0.3
          )
            throw new Error(`${at}: a tree on the road round the track`);
        }
        let near = 0;
        for (let i = 0; i < T.N; i += 10) {
          let hit = false;
          for (const sg of [-1, 1])
            for (let q = T.w[i] / 2; q < 60 && !hit; q += 4) {
              const x = T.x[i] - T.tz[i] * sg * q,
                z = T.z[i] + T.tx[i] * sg * q;
              if (Math.max(Math.abs(x), Math.abs(z)) < h && M.sample(M.cd, x, z) > 0) hit = true;
            }
          if (hit) near++;
        }
        expect(near / Math.ceil(T.N / 10), at).toBeGreaterThan(0.2);
      }
      for (const L of M.lanes)
        for (const q of L) if (M.sample(M.room, q[0], q[1]) > -4) throw new Error(`${at}: a lane across the track`);
      // what js/venue.js puts round the track
      const P = T.pit;
      expect(P.n, at).toBeGreaterThanOrEqual(12);
      expect(P.s0 > P.a0 && P.s1 < P.a1, at).toBe(true);
      expect(M.walls.length, at).toBeGreaterThanOrEqual(2);
      expect(M.stands.length, at).toBeGreaterThan(2);
      expect(M.posts.length, at).toBeGreaterThan(5);
      for (let s = P.a0 + 4; s < P.a1 - 4; s += 7)
        for (let v = 1; v < G.TRACKGEN.pitOut(T, s) - 1; v += 5) {
          const i = M.si(T, s),
            o = P.side * (T.w[i] / 2 + v),
            d = G.groundH(T.x[i] - T.tz[i] * o, T.z[i] + T.tx[i] * o) - M.road(T, i, o);
          if (d > 0)
            throw new Error(`${at}: the ground over the pits' asphalt by ${d.toFixed(2)} m at ${s.toFixed(0)}, ${v}`);
        }
      for (const W of M.walls)
        for (let m = 0; m < W.n; m += 3)
          if (M.sample(M.edge, W.x[m], W.z[m]) < 1.6) throw new Error(`${at}: a barrier on the track`);
      for (const S of M.stands)
        for (const [u, v] of [
          [-S.L / 2, 0],
          [0, 0],
          [S.L / 2, 0],
          [-S.L / 2, S.D],
          [S.L / 2, S.D],
        ]) {
          const x = S.x + S.ux * u + S.vx * v,
            z = S.z + S.uz * u + S.vz * v;
          if (M.sample(M.wallRoom, x, z) > -1.2) throw new Error(`${at}: a stand in the run-off`);
          if (M.wet(x, z, 0.2)) throw new Error(`${at}: a stand in the water`);
          for (let k = 0; k < C.length; k += 8)
            if (Math.hypot(C[k] - x, C[k + 1] - z) < 5) throw new Error(`${at}: a stand in a house`);
        }
      for (const q of [...M.posts, ...M.screens])
        if (M.sample(M.wallRoom, q.x, q.z) > -1.2) throw new Error(`${at}: a post in the run-off`);
      for (const L of M.lakes) expect(M.sample(M.room, L.x, L.z), at).toBeLessThan(-20);
    }
  });

/* the floodlights (the user): a long, twisty track less lit than a short, simple one; the pits and the line lit always; as much of the lap lit
   as the level asks, the hardest braking first */
test('floodlights: less of a long twisty track lit, the pits and the line always', () => {
  const level = (len, cx) => mean(Array.from({ length: 300 }, (_, k) => G.TRACKGEN.lit({ seed: 100 + k, len, cx })));
  const a = level(2.5, 0.2),
    b = level(5, 0.5),
    c = level(9, 0.9);
  expect(a).toBeGreaterThan(0.9);
  expect(b).toBeLessThan(a - 0.15);
  expect(c).toBeLessThan(b - 0.15);
  expect(c).toBeLessThan(0.3);
  expect(G.TRACKGEN.lit({ seed: 7, len: 5, cx: 0.5 })).toBe(G.TRACKGEN.lit({ seed: 7, len: 5, cx: 0.5 }));
  const named = new Set();
  for (const [seed, len, cx] of [
    [11, 2.5, 0.2],
    [12, 5, 0.6],
    [13, 8, 0.9],
    [21, 9.5, 1],
    [22, 9.5, 0.95],
    [23, 2.2, 0.05],
  ]) {
    const T = G.TRACKGEN.build({ seed, len, elev: 0.5, cx }),
      P = T.pit,
      at = s => ((Math.round(s / T.ds) % T.N) + T.N) % T.N,
      k = `seed ${seed} level ${T.light} share ${T.litShare.toFixed(2)}`;
    expect(T.light, k).toBe(G.TRACKGEN.lit({ seed, len, cx }));
    expect([T.lit[at(0)], T.lit[at(P.s0)], T.lit[at(P.s1)]], k).toEqual([1, 1, 1]);
    const name = G.TRACKGEN.litName(T.light),
      pits = Array.from(T.lit).every((on, i) => {
        const s = (i > T.N / 2 ? i - T.N : i) * T.ds;
        return !on || (s > P.a0 - 140 && s < P.a1 + 140);
      }); // lit only about the pits
    if (name === 'Full') expect(T.litShare, k).toBe(1);
    else if (name === 'Pits only') expect(pits, k).toBe(true);
    else {
      expect(pits, k).toBe(false);
      expect(Math.abs(T.litShare - T.light), k).toBeLessThan(0.06);
    }
    if (name === 'Partial') {
      const brk = on => mean(Array.from(T.brk).filter((_, i) => T.lit[i] === on));
      expect(brk(1), k).toBeGreaterThan(brk(0));
    } // the braking lit before the straights
    named.add(name);
  }
  expect([...named].sort()).toEqual(['Full', 'Partial', 'Pits only']); // the six above meet all three
});

/* the fans' campsites (MAP.camping): only for a long race, never in a city, well off the road, no tree in them */
test('the campsites of a long race: off the run-off, no tree in them, none in a short race', () => {
  let n = 0,
    got = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const p = G.TRACKGEN.roll(seed);
    G.MAP.build(G.TRACKGEN.build(p), p, { camp: true });
    if (G.MAP.B.city) {
      expect(G.MAP.camps.length).toBe(0);
      continue;
    }
    n++;
    if (G.MAP.camps.length) got++;
    for (const C of G.MAP.camps) {
      for (let u = -C.L / 2; u <= C.L / 2; u += 5)
        for (let v = 0; v <= C.D; v += 5)
          expect(
            G.MAP.sample(G.MAP.edge, C.x + C.ux * u + C.vx * v, C.z + C.uz * u + C.vz * v),
            `seed ${seed}`
          ).toBeGreaterThan(15);
      const t = G.MAP.trees;
      for (let k = 0; k < t.length; k += 5) {
        const dx = t[k] - C.x,
          dz = t[k + 1] - C.z,
          u = dx * C.ux + dz * C.uz,
          v = dx * C.vx + dz * C.vz;
        if (Math.abs(u) < C.L / 2 && v > 0 && v < C.D) throw new Error(`seed ${seed}: a tree in a campsite`);
      }
    }
  }
  expect(got / n).toBeGreaterThan(0.8);
  const p = G.TRACKGEN.roll(2);
  G.MAP.build(G.TRACKGEN.build(p), p);
  expect(G.MAP.camps.length).toBe(0);
});

/* the service roads and their gates (the user, 2026-12-10: the recovery as scenes): behind a barrier, 4.3 m and more, never on what was taken
   (a stand, a tower, a car park…); a gate in the armco, with a road behind it, nothing standing within 12 m; some on every circuit but a city's */
test('the service roads run behind the barriers, their gates in the armco with a road behind', () => {
  let n = 0,
    got = 0,
    gates = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const p = G.TRACKGEN.roll(seed),
      T = G.TRACKGEN.build(p),
      M = G.MAP;
    M.build(T, p);
    const at = `seed ${seed}`;
    if (M.B.city) {
      expect(M.svc.length, at).toBe(0);
      expect(M.gates.length, at).toBe(0);
      continue;
    }
    n++;
    if (M.svc.some(r => !r.spur)) got++;
    for (const r of M.svc)
      if (!r.spur)
        for (const [x, z] of r.pts) {
          expect(M.sample(M.wallRoom, x, z), at).toBeLessThan(-5.4);
          expect(M.sample(M.room, x, z), at).toBeLessThan(-4);
        }
    const near = [...M.posts, ...M.marks, ...M.screens].map(q => [q.x, q.z]);
    for (const g of M.gates) {
      gates++;
      const W = M.walls[g.w];
      expect(W.kind[g.m], at).toBe(0);
      expect(W.net[g.m], at).toBe(0);
      expect(W.road[(g.m + 1) % W.n], at).toBeGreaterThan(0);
      for (const [x, z] of near) expect(Math.hypot(x - g.x, z - g.z), at).toBeGreaterThan(12);
    }
  }
  expect(got).toBe(n);
  expect(gates / n).toBeGreaterThan(3);
});

/* a figure of eight (the user, 2026-12-10: rare, kept if it comes out well): one circuit in twenty or fewer; it crosses itself once, at 55° and
   more, on straight road both ways, away from the start and the pits; the higher way goes over on a bridge 7.4 m above the other, the land
   under it the lower road's; no barrier across the upper road there, nothing standing on the bridge nor under it; every other seed as it was */
test('a figure of eight now and then: over a bridge, the land and the barriers under it the lower road’s', () => {
  let e = 0;
  for (let s = 1; s <= 2000; s++) if (G.TRACKGEN.roll(s).eight) e++;
  expect(e / 2000).toBeGreaterThan(0.02);
  expect(e / 2000).toBeLessThan(0.05);
  const seeds = [];
  for (let s = 1; seeds.length < 6; s++) if (G.TRACKGEN.roll(s).eight) seeds.push(s);
  for (const seed of seeds) {
    const p = G.TRACKGEN.roll(seed),
      T = G.TRACKGEN.build(p),
      M = G.MAP;
    M.build(T, p);
    const X = T.cross,
      at = `seed ${seed}`;
    expect(X, at).toBeTruthy();
    expect((X.ang * 180) / Math.PI, at).toBeGreaterThan(55);
    expect(T.y[X.up] - T.y[X.lo], at).toBeGreaterThan(7.3);
    for (const c of X.i) {
      let km = 0;
      for (let k = -50; k <= 50; k++) km = Math.max(km, Math.abs(T.k[(c + k + T.N) % T.N]));
      expect(km, at).toBeLessThan(1 / 350);
      expect(Math.min(c, T.N - c) * T.ds, at).toBeGreaterThan(250);
    }
    expect(Math.abs(G.groundH(X.x, X.z) - T.y[X.lo]), at).toBeLessThan(0.6);
    // no barrier across the upper road along the bridge; nothing standing on it
    const up = X.up,
      near = (x, z) => {
        for (let k = -Math.ceil((X.half + 8) / T.ds); k <= Math.ceil((X.half + 8) / T.ds); k++) {
          const i = (((up + k) % T.N) + T.N) % T.N,
            o = (z - T.z[i]) * T.tx[i] - (x - T.x[i]) * T.tz[i],
            al = (x - T.x[i]) * T.tx[i] + (z - T.z[i]) * T.tz[i];
          if (Math.abs(al) < T.ds && Math.abs(o) < T.w[i] / 2 + 1) return true;
        }
        return false;
      };
    let across = 0,
      on = 0,
      trees = 0;
    for (const W of M.walls)
      for (let m = 0; m < W.n; m++)
        if (!W.cut[m] && Math.hypot(W.x[m] - X.x, W.z[m] - X.z) < X.half + 30 && near(W.x[m], W.z[m])) across++;
    for (const q of [...M.posts, ...M.marks, ...M.screens])
      if (Math.hypot(q.x - X.x, q.z - X.z) < X.half && near(q.x, q.z)) on++;
    for (let k = 0; k < M.trees.length; k += 5)
      if (Math.hypot(M.trees[k] - X.x, M.trees[k + 1] - X.z) < X.half * 0.8) trees++;
    expect([across, on, trees], `${at}: barriers across the bridge, things on it, trees under it`).toEqual([0, 0, 0]);
  }
});
