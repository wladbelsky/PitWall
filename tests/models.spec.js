// The showroom: every model can be built on its own, without an error (WebGL 2 on SwiftShader)
const { test, expect } = require('./support/harness');
test('every model in the showroom is built', async ({ page, errors }) => {
  test.setTimeout(240000);
  await page.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
  });
  await page.goto('/models.html?gl=webgl2&hour=14');
  await page.waitForFunction(() => shownReady, null, { timeout: 60000, polling: 100 });
  const n = await page.evaluate(() => {
    let n = 0;
    for (const k in ITEMS) {
      show(k);
      SHOW.on.traverse(o => {
        if (o.isMesh) {
          const p = o.geometry.attributes.position.array;
          for (let i = 0; i < p.length; i += 97) if (!Number.isFinite(p[i])) throw new Error(k + ': a broken vertex');
          n++;
        }
      });
    }
    draw(0.1);
    return n;
  });
  expect(n).toBeGreaterThan(30);
  expect(errors).toEqual([]);
});

/* two faces in one plane flicker (the user saw the start gantry's corner at the base: the beam and the pillars were as deep as each other and
   met flush, 44 pairs of faces). Faces of two colours that lie in one plane (within 1.2 cm) and overlap: none on the gantry of slabs; on the
   truss one a sliver of the lights' box against a diagonal (3) */
test('the start gantry has no two faces in one plane', async ({ page }) => {
  test.setTimeout(240000);
  await page.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
  });
  const out = [];
  for (const seed of [1, 2, 3, 8]) {
    await page.goto(`/models.html?gl=webgl2&hour=14&seed=${seed}`);
    await page.waitForFunction(() => shownReady, null, { timeout: 60000, polling: 100 });
    out.push(
      await page.evaluate(() => {
        show('Start gantry');
        const T = [],
          v = new THREE.Vector3();
        SHOW.on.updateMatrixWorld(true);
        SHOW.on.traverse(o => {
          if (!o.isMesh || o.isInstancedMesh) return;
          const g = o.geometry,
            P = g.attributes.position,
            C = g.attributes.color,
            I = g.index,
            n = I ? I.count : P.count;
          for (let k = 0; k < n; k += 3) {
            const at = j => (I ? I.getX(k + j) : k + j),
              p = [0, 1, 2].map(j => {
                v.fromBufferAttribute(P, at(j)).applyMatrix4(o.matrixWorld);
                return [v.x, v.y, v.z];
              });
            T.push({ p, c: C ? [C.getX(at(0)), C.getY(at(0)), C.getZ(at(0))].map(x => x.toFixed(2)).join() : '' });
          }
        });
        const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
          cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
          dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        for (const t of T) {
          const n = cr(sub(t.p[1], t.p[0]), sub(t.p[2], t.p[0])),
            L = Math.hypot(...n);
          t.a = L / 2;
          t.n = L ? n.map(x => x / L) : [0, 0, 0];
          t.d = dot(t.n, t.p[0]);
        }
        const ov = (A, B, n) => {
          const u = cr(n, Math.abs(n[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0]),
            w = cr(n, u),
            pr = t => t.map(q => [dot(q, u), dot(q, w)]),
            a = pr(A),
            b = pr(B);
          for (const S of [a, b])
            for (let i = 0; i < 3; i++) {
              const p = S[i],
                q = S[(i + 1) % 3],
                e = [q[1] - p[1], p[0] - q[0]],
                ra = a.map(x => x[0] * e[0] + x[1] * e[1]),
                rb = b.map(x => x[0] * e[0] + x[1] * e[1]);
              if (Math.max(...ra) <= Math.min(...rb) + 1e-3 || Math.max(...rb) <= Math.min(...ra) + 1e-3) return false;
            }
          return true;
        };
        const big = T.filter(t => t.a > 1e-4);
        let pairs = 0;
        for (let i = 0; i < big.length; i++)
          for (let j = i + 1; j < big.length; j++) {
            const A = big[i],
              B = big[j],
              c = dot(A.n, B.n);
            if (Math.abs(c) < 0.9999 || Math.abs(A.d - Math.sign(c) * B.d) > 0.012 || A.c === B.c) continue;
            if (ov(A.p, B.p, A.n)) pairs++;
          }
        return { tris: T.length, pairs };
      })
    );
  }
  expect(out.some(o => o.tris < 600)).toBe(true);
  for (const o of out) expect(o.pairs, JSON.stringify(o)).toBeLessThanOrEqual(o.tris < 600 ? 0 : 3); // (both kinds among the seeds)
});

/* the position's panel (the user: behind the windscreen, its top corner on the passenger's side, the right): every body has glass for it,
   up near the top of the windscreen and on the right, laid along the glass's slope (w its sine); the font has its 36 characters of 7 rows */
test('every body has its position panel behind the windscreen, on the right', async ({ page }) => {
  await page.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
  });
  await page.goto('/models.html?gl=webgl2&hour=14');
  await page.waitForFunction(() => shownReady, null, { timeout: 60000, polling: 100 });
  const r = await page.evaluate(() => ({
    pan: Object.keys(CARS_OF).map(k => [k, ...CARS.type(k).pan.map(v => +v.toFixed(2))]),
    font: CARS.FONT.length,
    rows: CARS.FONT.every(g => /^[0-9a-f]{14}$/.test(g)),
    codes: ['A', 'Z', '0', '9', ' '].map(CARS.code),
  }));
  for (const [k, x, y, z, w] of r.pan) {
    expect(y, k).toBeGreaterThan(0.85);
    expect(z, k).toBeGreaterThan(0.05);
    expect(x, k).toBeGreaterThan(-0.6);
    expect(w, k).toBeGreaterThan(0.05);
    expect(w, k).toBeLessThanOrEqual(1);
  }
  expect([r.font, r.rows, r.codes]).toEqual([36, true, [1, 26, 27, 36, 0]]);
});
