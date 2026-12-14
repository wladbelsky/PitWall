// The bodies of the cars, in Node: js/bodywork.js is pure
const fs = require('fs'),
  path = require('path');
const { test, expect } = require('@playwright/test');
const src = ['noise', 'bodywork', 'entry']
    .map(f => fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8').replace("'use strict';", ''))
    .join(String.fromCharCode(10)),
  M = {};
for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k];
M.random = () => {
  throw new Error('Math.random in a body');
};
const { BODY, CARS_OF, ENTRY } = new Function('Math', src + ';return { BODY, CARS_OF, ENTRY };')(M);
for (const k in CARS_OF)
  test(`the ${k}: a GT car's size, no holes, its wheels free, windows, lamps and both bumpers where they belong`, () => {
    const D = CARS_OF[k],
      Q = BODY.mesh(D, 0.06),
      B = { pos: [], nor: [], mask: [], uv: [] },
      size = Q.map(p => p.idx.length);
    for (const p of Q)
      for (const i of p.idx)
        for (const [a, m] of [
          ['pos', 3],
          ['nor', 3],
          ['mask', 4],
          ['uv', 2],
        ])
          for (let d = 0; d < m; d++) B[a].push(p[a][i * m + d]);
    const n = B.pos.length / 3,
      lo = [9, 9, 9],
      hi = [-9, -9, -9];
    for (let i = 0; i < n; i++)
      for (let d = 0; d < 3; d++) {
        const v = B.pos[i * 3 + d];
        if (!Number.isFinite(v) || !Number.isFinite(B.nor[i * 3 + d])) throw new Error('a broken corner');
        lo[d] = Math.min(lo[d], v);
        hi[d] = Math.max(hi[d], v);
      }
    expect(hi[0] - lo[0]).toBeGreaterThan(4.2);
    expect(hi[0] - lo[0]).toBeLessThan(4.85);
    expect(hi[2] - lo[2]).toBeGreaterThan(1.9);
    expect(hi[2] - lo[2]).toBeLessThan(2.1);
    expect(hi[1]).toBeGreaterThan(1.08);
    expect(hi[1]).toBeLessThan(1.36);
    expect(lo[1]).toBeGreaterThan(0.04);
    // every edge is shared by two triangles (or four, where two sheets meet)
    const E = new Map(),
      id = i => [0, 1, 2].map(d => Math.round(B.pos[i * 3 + d] * 1e5)).join(',');
    for (let t = 0; t < n; t += 3)
      for (const [a, b] of [
        [0, 1],
        [1, 2],
        [2, 0],
      ]) {
        const p = id(t + a),
          q = id(t + b);
        if (p === q) continue;
        const e = p < q ? p + '|' + q : q + '|' + p;
        E.set(e, (E.get(e) || 0) + 1);
      }
    let open = 0;
    for (const c of E.values()) if (c % 2) open++;
    expect(open / E.size).toBeLessThan(0.004);
    for (const x of [D.xf, D.xr])
      for (let a = 0; a < 6.28; a += 0.3)
        for (const z of [0.72, 0.85, 0.98])
          if (D.f(x + Math.cos(a) * BODY.R, BODY.Y0 + Math.sin(a) * BODY.R, z) < 0)
            throw new Error('the body in a tyre');
    for (const x of [D.xf - 0.12, D.xf, D.xf + 0.08, D.xr, D.xr + 0.12])
      for (const z of [0.75, 0.85, 0.93])
        if (
          D.f(
            x,
            BODY.Y0 + Math.sqrt(BODY.ARCH ** 2 - Math.min(Math.abs(x - D.xf), Math.abs(x - D.xr)) ** 2) + 0.045,
            z
          ) > 0
        )
          throw new Error(`the wing over a wheel is too thin at ${x.toFixed(2)}, ${z}`);
    const has = (c, f) => {
      let s = 0;
      for (let i = 0; i < n; i++) if (B.mask[i * 4 + c] > 0 && f(B.pos[i * 3], B.pos[i * 3 + 1])) s++;
      return s;
    };
    expect(has(0, () => true)).toBeGreaterThan(200);
    expect(has(1, x => x > 1)).toBeGreaterThan(5);
    expect(has(1, x => x < -1)).toBeGreaterThan(5);
    expect(size[1]).toBeGreaterThan(500);
    expect(size[2]).toBeGreaterThan(300);
    expect(Q[0].pos.length / 3, 'corners shared').toBeLessThan(size[0] * 0.45);
    for (const u of B.uv) if (u < 0 || u > 1) throw new Error('paint off the picture');
  });
test('the numbers: 98 and 99 for a team that begins, 1 and 2 for the best; the better driver has the smaller one; none twice', () => {
  for (let seed = 1; seed < 40; seed++)
    for (const [mine, want] of [
      [
        [0, 0],
        [98, 99],
      ],
      [
        [1, 1],
        [1, 2],
      ],
      [[0.5, 0.5], null],
    ]) {
      const F = ENTRY.roll(seed, 26, mine),
        no = F.map(c => c.no);
      expect(new Set(no).size).toBe(26);
      expect(Math.min(...no)).toBeGreaterThan(0);
      expect(Math.max(...no)).toBeLessThan(100);
      if (want)
        expect(
          F.filter(c => c.mine)
            .map(c => c.no)
            .sort((a, b) => a - b)
        ).toEqual(want);
      const S = F.slice().sort((a, b) => b.rating - a.rating);
      for (let i = 1; i < 26; i++) if (S[i].rating < S[i - 1].rating) expect(S[i].no).toBeGreaterThan(S[i - 1].no);
    }
  expect(new Set(ENTRY.numbers(Array(60).fill(0))).size).toBe(60);
});
