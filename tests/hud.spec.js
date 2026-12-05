const { test, expect } = require('./support/harness');
/* the HUD: the order, the player's cars, the radio, the result at the end, the time away */
test('the HUD shows the race', async ({ wp }) => {
  test.setTimeout(300000); const errs = []; wp.page.on('pageerror', e => errs.push(e.message)); await wp.boot({ query: '?seed=9&mins=4&t=230&cam=tv&hud=1' }); await wp.sim(2);
  const a = await wp.run(() => ({ rows: document.querySelectorAll('#hud .tower .r').length, cards: document.querySelectorAll('#hud .card').length, top: document.querySelector('#hud .top').textContent }));
  expect(a.rows).toBeGreaterThanOrEqual(10); expect(a.cards).toBe(2); expect(a.top).toContain('LAP');
  await wp.run(() => { const R = ACTION.R; RACE.alarm(R, null, 300); }); await wp.sim(1); expect(await wp.run(() => HUD.radio.some(m => m.who === 'rc'))).toBe(true);
  for (let i = 0; i < 120 && !(await wp.run(() => !!HUD.res)); i++) await wp.sim(3); await wp.sim(0.5);
  expect(await wp.run(() => document.querySelectorAll('#hud .panel.result .res .r').length)).toBeGreaterThanOrEqual(10);
  await wp.run(() => document.querySelector('#hud [data-act=close]').click()); expect(await wp.run(() => document.querySelector('#hud .panel'))).toBe(null);
  await wp.run(() => GAME.catchUp(900)); await wp.sim(0.5); expect(await wp.run(() => document.querySelector('#hud .panel.away .car') !== null)).toBe(true);
  expect(errs).toEqual([]);
});

/* the user's telephone: held upright the HUD lay on top of itself */
for (const [w, h] of [[412, 915], [915, 412], [980, 2000]]) test(`on a screen ${w} by ${h} no part of the HUD covers another`, async ({ wp }) => {
  await wp.page.setViewportSize({ width: w, height: h }); await wp.boot({ query: '?seed=9&mins=20&t=200&cam=tv&hud=1' }); await wp.run(() => RACE.alarm(ACTION.R, null, 300)); await wp.sim(2);
  const r = await wp.run(() => { const B = ['.top', '.tower', '.map', '.side'].map(k => { const b = document.querySelector('#hud ' + k).getBoundingClientRect(); return [k, b.left, b.top, b.right, b.bottom]; }), hit = []; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (a[1] < b[3] - 1 && b[1] < a[3] - 1 && a[2] < b[4] - 1 && b[2] < a[4] - 1) hit.push(a[0] + ' over ' + b[0]); } return { hit, out: B.filter(b => b[1] < -1 || b[3] > innerWidth + 1 || b[4] > innerHeight + 1).map(b => b[0]) }; });
  expect(r.hit).toEqual([]); expect(r.out).toEqual([]);
});
