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
