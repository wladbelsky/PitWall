const { test, expect } = require('./support/harness');
/* the recovery as scenes (the user, 2026-12-10): a car stopped off the road is fetched in still scenes, each changed only out of the picture —
   a truck by a gate (its bed down behind it, the car up it, the car on it) or, by a barrier near enough, a crane behind it (the car in the air
   over the barrier, then set down behind it); all of it goes when the race takes the car away and nobody looks */
test('a car out is fetched in scenes changed out of the picture, and goes with them', async ({ wp }) => {
  test.setTimeout(300000);
  const errs = [];
  wp.page.on('pageerror', e => errs.push(e.message));
  await wp.boot({ query: '?seed=2&mins=30&cam=over&hud=0&q=low&start=standing&t=30' });
  const r = await wp.run(() => {
    const R = ACTION.R,
      T = R.T,
      out = {},
      dt = 0.05,
      run = sec => {
        for (let t = 0; t < sec; t += dt) step(dt);
      };
    // a car stopped on the gravel of the first corner's outside (s 270, the right: 46 m of run-off), no flag for it
    const k = MAP.si(T, 270),
      c = R.cars.find(q => q.mode === 'race'),
      n = R.all.indexOf(c),
      o = T.w[k] / 2 + 5;
    Object.assign(c, {
      mode: 'out',
      v: 0,
      s: k * T.ds,
      k,
      o,
      u: 0,
      x: T.x[k] - T.tz[k] * o,
      z: T.z[k] + T.tx[k] * o,
      a: Math.atan2(T.tz[k], T.tx[k]) + 0.6,
    });
    c.px = c.x;
    c.pz = c.z;
    c.pa = c.a;
    run(0.5);
    const S = RECOV.sets.find(q => q.c === c);
    out.planned = !!S && S.kind;
    out.wait = S ? S.st : -1;
    // seen, nothing changes; out of the picture, the scenes go on: 1, 2, 3
    const seen = RECOV.seen;
    RECOV.seen = () => true;
    run(S.wait + 12);
    out.held = S.st;
    RECOV.seen = seen;
    // the next scene only once this one was shown (the user, 2026-12-10: the first look found the car on the truck already): not shown, it holds
    const st = [];
    for (let t = 0; t < 20 && S.st < 1; t += 0.5) run(0.5);
    st.push(S.st);
    run(15);
    out.unshown = S.st;
    for (let n = 0; n < 2; n++) {
      RECOV.took(S.v, R);
      for (let t = 0; t < 14 && S.st === st[st.length - 1]; t += 0.5) run(0.5);
      st.push(S.st);
    }
    out.stages = st.join();
    const v = CARS.list[n],
      g = groundH(v.x, v.z);
    out.onBed = +(v.y - g).toFixed(2);
    out.men = RECOV.men.count;
    out.ropes = RECOV.ropes[1].count;
    out.gate = S.gate >= 0 ? RECOV.gWant[S.gate] : -1;
    // the race takes it away: gone, and the scene with it
    c.mode = 'gone';
    run(0.5);
    out.after = [
      RECOV.sets.length,
      v.gone,
      RECOV.men.count,
      S.slot.truck.visible,
      S.gate >= 0 ? RECOV.gWant[S.gate] : 0,
    ];
    return out;
  });
  expect(errs).toEqual([]);
  expect(r.planned).toBe('truck');
  expect(r.wait).toBe(0);
  expect(r.held).toBe(0);
  expect(r.unshown).toBe(1);
  expect(r.stages).toBe('1,2,3');
  expect(r.onBed).toBeGreaterThan(0.9);
  expect(r.men).toBe(3);
  expect(r.ropes).toBe(4);
  expect(r.after).toEqual([0, true, 0, false, 0]);
});

test('a car by a near barrier is lifted over it by a crane on the service road', async ({ wp }) => {
  test.setTimeout(300000);
  const errs = [];
  wp.page.on('pageerror', e => errs.push(e.message));
  await wp.boot({ query: '?seed=2&mins=30&cam=over&hud=0&q=low&start=standing&t=30&rec=crane2&s=548' });
  const r = await wp.run(() => {
    step(0.05);
    step(0.05);
    const S = RECOV.sets[0];
    if (!S) return null;
    const v = S.v,
      e = S.sc[1].mesh[0][1].elements,
      W = MAP.walls;
    let road = false;
    for (const w of W)
      if (w.road)
        for (let m = 0; m < w.n; m++)
          if (
            w.road[m] >= 0 &&
            Math.hypot(w.x[m] - w.nx[m] * w.road[m] - e[12], w.z[m] - w.nz[m] * w.road[m] - e[14]) < 4
          )
            road = true;
    return {
      kind: S.kind,
      st: S.st,
      air: +(v.y - groundH(v.x, v.z)).toFixed(2),
      behind: +MAP.sample(MAP.wallRoom, e[12], e[14]).toFixed(1),
      road,
      ropes: RECOV.ropes[0].count + RECOV.ropes[1].count,
    };
  });
  expect(errs).toEqual([]);
  expect(r).not.toBeNull();
  expect(r.kind).toBe('crane');
  expect(r.st).toBe(2);
  expect(r.air).toBeGreaterThan(2.5);
  expect(r.behind).toBeLessThan(-2.4);
  expect(r.road).toBe(true);
  expect(r.ropes).toBe(5);
});
