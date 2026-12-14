const { test, expect } = require('./support/harness');
/* a race on a figure of eight: the cars go over the bridge and under it lap after lap, nobody leaves the road there, nothing goes wrong on the page */
test('a race on a figure of eight runs over the bridge and under it', async ({ wp }) => {
  test.setTimeout(300000);
  const errs = [];
  wp.page.on('pageerror', e => errs.push(e.message));
  await wp.boot({ query: '?seed=212&mins=20&cam=over&hud=0&q=low&start=standing' });
  const r = await wp.run(() => {
    const R = ACTION.R,
      T = R.T,
      X = T.cross;
    if (!X) return null;
    const L = T.L,
      over = new Set(),
      under = new Set(),
      off = new Set(),
      seen = c => [X.up, X.lo].map(i => i * T.ds);
    for (let i = 0; i < 25 * 60 * 3 && R.t < 180; i++) {
      RACE.step(R);
      for (const c of R.cars) {
        if (c.mode !== 'race' && c.mode !== 'free') continue;
        for (const [j, S] of [
          [X.up, over],
          [X.lo, under],
        ]) {
          const d = Math.abs(((((c.s - j * T.ds) % L) + L * 1.5) % L) - L / 2);
          if (d < 20) {
            S.add(c.i);
            if (c.mode === 'free' || Math.abs(c.o) > T.w[j] / 2 + 1) off.add(c.i);
          }
        }
      }
    }
    return {
      over: over.size,
      under: under.size,
      off: off.size,
      cars: R.cars.length,
      deck: MAP.deck(T, X.up),
      half: X.half,
    };
  });
  expect(errs).toEqual([]);
  expect(r).not.toBeNull();
  expect(r.deck).toBe(true);
  expect(r.over).toBeGreaterThan(r.cars * 0.8);
  expect(r.under).toBeGreaterThan(r.cars * 0.8);
  expect(r.off).toBeLessThan(3);
});

/* the HUD's map of an eight (the user, 2026-12-12): the upper road goes over, the road under it shows a gap at the bridge's edges on a desktop's
   map and a telephone's (the bridge was 40 m each way: on a small map the road under it showed through), and a local yellow on the road under
   it stops at the bridge (it was drawn over it); a yellow on the upper road takes the bridge in */
test("the map draws an eight's bridge over the road under it, with a yellow under it or on it", async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?seed=212&mins=20&t=200&cam=tv&hud=1&labels=0&q=low' });
  await wp.sim(0.5);
  const r = await wp.run(() => {
    const R = ACTION.R,
      T = R.T,
      X = T.cross,
      C = HUD.mapC,
      P = MARSH.posts,
      L = T.L,
      cars = CARS.list,
      out = [],
      flag = R.flag;
    MARSH.think = () => {};
    CARS.list = [];
    R.flag = 'green';
    const yellow = i => {
      P.forEach(q => {
        q.y = 0;
      });
      if (i < 0) return;
      const s = i * T.ds;
      let k = 0,
        best = 1e9;
      P.forEach((q, j) => {
        const d = (((s - q.s) % L) + L) % L;
        if (d > 250 && d < best) {
          best = d;
          k = j;
        }
      });
      P[k].y = 1;
      P[k].at = ((((s - P[k].s) % L) + L) % L) + 20;
      P[(k - 1 + P.length) % P.length].y = 2;
    };
    const sin = Math.abs(T.tx[X.up] * T.tz[X.lo] - T.tz[X.up] * T.tx[X.lo]);
    for (const [w, h, px] of [
      [250, 200, 1],
      [150, 104, 2],
    ])
      for (const i of [-1, X.lo, X.up]) {
        Object.defineProperty(window, 'devicePixelRatio', { value: px, configurable: true });
        C.style.width = w + 'px';
        C.style.height = h + 'px';
        yellow(i);
        HUD.lap = null;
        HUD.map(R);
        const M = HUD.lap,
          g = C.getContext('2d'),
          cx = X.x * M.k + M.ox,
          cz = X.z * M.k + M.oz,
          at = u =>
            Array.from(
              g.getImageData(Math.floor(cx + T.tx[X.lo] * u * px), Math.floor(cz + T.tz[X.lo] * u * px), 1, 1).data
            );
        // the middle, the road under it 3 px off the upper road's middle (each side: the bridge's dark edge), and 7 px off before the bridge (the road under it; the yellow from 250 m before)
        out.push({
          w,
          i: i === X.lo ? 'under' : i === X.up ? 'over' : 'none',
          mid: at(0),
          edge: [at(-3 / sin), at(3 / sin)],
          before: at(-7 / sin),
        });
      }
    CARS.list = cars;
    R.flag = flag;
    return out;
  });
  const yel = c => c[0] > 200 && c[1] > 150 && c[2] < 120,
    white = c => c[0] > 180 && c[2] > 180,
    dark = c => c[0] < 40 && c[1] < 40 && c[2] < 40;
  for (const q of r) {
    expect(q.i === 'over' ? yel(q.mid) : white(q.mid), JSON.stringify(q)).toBe(true);
    for (const e of q.edge) expect(dark(e), JSON.stringify(q)).toBe(true);
    expect(q.i === 'under' ? yel(q.before) : white(q.before), JSON.stringify(q)).toBe(true);
  }
});
