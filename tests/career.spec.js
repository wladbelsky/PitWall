const { test, expect } = require('./support/harness');
/* the career on the screen: a race ends, the paddock offers the next events, the one picked is raced on its own track after a reload */
test('a race ends, the paddock opens, the event picked comes next', async ({ wp }) => {
  test.setTimeout(400000); const errs = []; wp.page.on('pageerror', e => errs.push(e.message)); await wp.boot({ query: '?mins=4&cars=20&len=3&cam=over&hour=12' });
  await wp.run(() => { const R = ACTION.R; for (let i = 0; i < 60000 && !R.over; i++) RACE.step(R); }); await wp.sim(1);
  expect(await wp.run(() => PADDOCK.on && document.querySelectorAll('#paddock .ev').length)).toBe(3);
  const a = await wp.run(() => { const e = GAME.offer[1]; return { seed: e.track.seed, mins: e.mins, money: GAME.team.money - e.fee, n: e.n }; });
  const nav = wp.page.waitForNavigation({ timeout: 120000 }); await wp.run(() => document.querySelector('#paddock [data-act=enter][data-i="1"]').click()); await nav;
  await wp.page.waitForFunction(() => typeof shadersReady !== 'undefined' && shadersReady, null, { timeout: 180000, polling: 100 });
  const b = await wp.run(() => ({ seed: TRACK.seed, len: ACTION.R.len, n: ACTION.R.cars.length, races: GAME.team.races, money: GAME.team.money, pad: PADDOCK.on }));
  expect(b.seed).toBe(a.seed); expect(b.len).toBe(a.mins * 60); expect(b.n).toBe(a.n); expect(b.races).toBe(1); expect(b.money).toBe(a.money); expect(b.pad).toBe(false); expect(errs).toEqual([]);
});
