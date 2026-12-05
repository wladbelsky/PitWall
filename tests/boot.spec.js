// The page comes up, draws something and logs no error (WebGL 2 on SwiftShader)
const { test, expect } = require('./support/harness');
for (const cam of ['over', 'fly', 'at', 'tv', 'car']) test('the scene is drawn: ' + cam, async ({ wp }) => {
  await wp.boot({ query: `?seed=5&len=3&elev=0.6&cx=0.5&hour=14&cam=${cam}&s=600` }); await wp.sim(1);
  const s = await wp.run(() => __t.stats()); expect(s.spread).toBeGreaterThan(40); expect(s.mean[1]).toBeGreaterThan(30);
});
const SKIES = [['woods', 'storm', 15], ['city', 'clear', 23], ['coast', 'fog', 8], ['alpine', 'rain', 22], ['desert', 'drying', 18]];
for (const [biome, weather, hour] of SKIES) test(`${biome}, ${weather}, ${hour}:00`, async ({ wp }) => {
  await wp.boot({ query: `?seed=9&len=2.8&elev=0.6&cx=0.5&biome=${biome}&weather=${weather}&hour=${hour}` }); await wp.sim(1); expect((await wp.run(() => __t.stats())).spread).toBeGreaterThan(30);
});
test('a wet track dries, the racing line first', async ({ wp }) => {
  await wp.boot({ query: '?seed=9&len=2.4&elev=0.3&cx=0.5&weather=rain&hour=14' });
  const r = await wp.run(() => { const go = s => { for (let i = 0; i < s * 5; i++) WEATHER.update(0.2); return [WEATHER.wet, WEATHER.line]; }; const a = go(60); WEATHER.set('clear'); return [a, go(150), go(900)]; });
  expect(r[0]).toEqual([1, 0]); expect(r[1][0]).toBeGreaterThan(0.4); expect(r[1][1]).toBeGreaterThan(0.5); expect(r[2]).toEqual([0, 1]);
});
test('a race runs on the screen, and after its end the next one begins', async ({ wp }) => {
  await wp.boot({ query: '?seed=5&len=3&elev=0.3&cx=0.4&hour=14&cam=tv&mins=1&t=20' }); const r = await wp.run(() => { const at = CARS.list.map(v => v.x); for (let i = 0; i < 60; i++) step(0.05); const moved = CARS.list.filter((v, i) => Math.abs(v.x - at[i]) > 3).length, R = ACTION.R; ACTION.rate = 8; for (let i = 0; i < 4000 && ACTION.R === R; i++) { step(0.05); placeCamera(0.05); } return { moved, over: R.over, next: ACTION.R !== R && ACTION.R.flag, win: R.win }; });
  expect(r.moved).toBeGreaterThan(18); expect(r.over).toBe(true); expect(r.next).toBe('grid'); expect(r.win).toBeGreaterThanOrEqual(0);
});
test('cars do not jump, and the camera holds on to its car — in a crash too', async ({ wp }) => {
  await wp.boot({ query: '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&hour=10&cam=tv&t=60' }); const r = await wp.run(() => {
    const c = ACTION.R.rank[4], P = new V3(), was = CARS.list.map(v => [v.x, v.z]), worth = CAMS.worth; CAMS.worth = function (v, n) { return v.c === c ? 99 : worth.call(this, v, n); }; CAMS.shot = null; let shot = null, p0 = null, d0 = null, jerk = 0, jump = 0;
    for (let i = 0; i < 200; i++) {
      if (i === 10) RACE.trip(ACTION.R, c, 'spin'); __t.sim(0.05); placeCamera(0); camera.updateMatrixWorld(); CARS.list.forEach((v, j) => { jump = Math.max(jump, Math.hypot(v.x - was[j][0], v.z - was[j][1]) - v.c.v * 0.055); was[j] = [v.x, v.z]; });
      const S = CAMS.shot; P.set(S.v.x, S.v.y + 0.6, S.v.z).project(camera); if (S !== shot) { shot = S; p0 = d0 = null; } const d = p0 && [P.x - p0[0], P.y - p0[1]]; if (d && d0) jerk = Math.max(jerk, Math.hypot(d[0] - d0[0], d[1] - d0[1])); d0 = d; p0 = [P.x, P.y];
    } return { jerk, jump }; });
  expect(r.jump, 'm a car moved further than its speed').toBeLessThan(1.2); expect(r.jerk, 'how the car jumps in the picture').toBeLessThan(0.07);
});
