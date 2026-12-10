const { test, expect } = require('./support/harness');
/* a race on a figure of eight: the cars go over the bridge and under it lap after lap, nobody leaves the road there, nothing goes wrong on the page */
test('a race on a figure of eight runs over the bridge and under it', async ({ wp }) => {
  test.setTimeout(300000); const errs = []; wp.page.on('pageerror', e => errs.push(e.message)); await wp.boot({ query: '?seed=212&mins=20&cam=over&hud=0&q=low&start=standing' });
  const r = await wp.run(() => {
    const R = ACTION.R, T = R.T, X = T.cross; if (!X) return null; const L = T.L, over = new Set(), under = new Set(), off = new Set(), seen = c => [X.up, X.lo].map(i => i * T.ds);
    for (let i = 0; i < 25 * 60 * 3 && R.t < 180; i++) { RACE.step(R); for (const c of R.cars) { if (c.mode !== 'race' && c.mode !== 'free') continue; for (const [j, S] of [[X.up, over], [X.lo, under]]) { const d = Math.abs(((c.s - j * T.ds) % L + L * 1.5) % L - L / 2); if (d < 20) { S.add(c.i); if (c.mode === 'free' || Math.abs(c.o) > T.w[j] / 2 + 1) off.add(c.i); } } } }
    return { over: over.size, under: under.size, off: off.size, cars: R.cars.length, deck: MAP.deck(T, X.up), half: X.half };
  });
  expect(errs).toEqual([]); expect(r).not.toBeNull(); expect(r.deck).toBe(true); expect(r.over).toBeGreaterThan(r.cars * 0.8); expect(r.under).toBeGreaterThan(r.cars * 0.8); expect(r.off).toBeLessThan(3);
});
