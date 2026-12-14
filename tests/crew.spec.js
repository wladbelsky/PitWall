const { test, expect } = require('./support/harness');
/* the pit crews (the user: jerky, people jumping about): one crew a team at its garage all race — they no longer come and go with a car — and
   under a safety car, the whole field in, every one of them near the camera drawn, nobody moving further in a frame than a run takes them */
test('one crew a team, all of them drawn, none jumping, under a safety car', async ({ wp }) => {
  test.setTimeout(300000);
  const errs = [];
  wp.page.on('pageerror', e => errs.push(e.message));
  await wp.boot({ query: '?seed=7&mins=40&t=760&cam=over&hud=0' }); // past 28 % of the race: the stop the rules ask for is made under the safety car (with fuel to the flag there is no other: 2026-12-09)
  const r = await wp.run(() => {
    const R = ACTION.R,
      T = R.T,
      P = T.pit,
      teams = new Set(R.cars.map(c => c.team)),
      dt = 1 / 30,
      out = { teams: teams.size, crews: 0, cap: CREW.N, frames: 0, short: 0, jump: 0, two: 0, boxed: 0 };
    const s = (P.s0 + P.s1) / 2,
      i = MAP.si(T, s);
    CFG.cam = 'fixed';
    camera.position.set(T.x[i] - T.tz[i] * P.side * 20, groundH(T.x[i], T.z[i]) + 30, T.z[i] + T.tx[i] * P.side * 20);
    RACE.alarm(R, null, 300);
    let was = null;
    for (let f = 0; f < 120 * 30; f++) {
      step(dt);
      out.frames++;
      out.crews = Math.max(out.crews, CREW.S.size);
      const near = [...teams].filter(k => {
        const b = RACE.garage(R, k),
          j = MAP.si(T, b),
          o = P.side * (T.w[j] / 2 + 16);
        return (
          Math.hypot(
            T.x[j] - T.tz[j] * o - camera.position.x,
            T.z[j] + T.tx[j] * o - camera.position.z,
            groundH(T.x[j], T.z[j]) - camera.position.y
          ) < CREW.FAR
        );
      }).length;
      if (CREW.mesh[0].count + CREW.mesh[1].count < near * 8) out.short++;
      const now = new Map([...CREW.S].map(([k, A]) => [k, A.map(m => [m.f, m.r])]));
      if (was)
        for (const [k, A] of now) {
          const B = was.get(k);
          if (B)
            A.forEach((p, n) => {
              if (Math.hypot(p[0] - B[n][0], p[1] - B[n][1]) > CREW.V * dt * 1.05) out.jump++;
            });
        }
      was = now;
      const box = new Map();
      for (const c of R.cars)
        if (c.mode === 'pit' && c.pit === 1) {
          out.boxed++;
          box.set(c.team, (box.get(c.team) || 0) + 1);
        }
      if ([...box.values()].some(n => n > 1)) out.two++;
    }
    return out;
  });
  expect(r.crews).toBe(r.teams);
  expect(r.cap).toBeGreaterThanOrEqual(8 * r.teams);
  expect(r.boxed).toBeGreaterThan(0); // the field came in
  expect([r.short, r.jump, r.two]).toEqual([0, 0, 0]);
  expect(errs).toEqual([]);
});
