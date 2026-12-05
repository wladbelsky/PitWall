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
  const r = await wp.run(() => { const R = ACTION.R, go = s => { for (let i = 0; i < s * 5; i++) { SIM.weather(R, 0.2); WEATHER.update(0.2); } return [WEATHER.wet, WEATHER.line]; }; const a = go(60); R.w.plan = [[0, 'clear']]; return [a, go(150), go(900), WEATHER.kind]; });   // the race has its own sky; what is seen follows it
  expect(r[0]).toEqual([1, 0]); expect(r[1][0]).toBeGreaterThan(0.4); expect(r[1][1]).toBeGreaterThan(0.5); expect(r[2]).toEqual([0, 1]); expect(r[3]).toBe('clear');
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
test('the race is kept: after a reload it goes on, and the half hour the wallpaper was off is worked out', async ({ wp }) => {
  await wp.boot({ query: '?len=3&elev=0.3&cx=0.4&hour=14&cam=over&mins=90&race=1' }); await wp.sim(2);
  const a = await wp.run(() => { for (let i = 0; i < 1200; i++) RACE.step(ACTION.R); const S = GAME.state(); S.at -= 1800 * 1000; SAVE.use(localStorage); SAVE.write(S, Date.now(), true); GAME.save = () => {}; return { seed: TRACK.seed, t: ACTION.R.t, lap: ACTION.R.first.lap }; });
  await wp.boot({ query: '?len=3&elev=0.3&cx=0.4&hour=14&cam=over&mins=90&race=1' }); const b = await wp.run(() => ({ seed: TRACK.seed, t: ACTION.R.t, lap: ACTION.R.first.lap, away: GAME.away, on: ACTION.R.cars.filter(c => c.mode === 'race' || c.mode === 'pit').length }));
  expect(b.seed).toBe(a.seed); expect(b.t).toBeGreaterThan(a.t + 1790); expect(b.lap).toBeGreaterThan(a.lap + 5); expect(b.on).toBeGreaterThan(16);
});

/* the user's telephone ran slow in the long shots: the picture gets smaller when frames run long, and comes back */
test('slow frames bring the resolution down, fast ones bring it back', async ({ wp }) => {
  await wp.boot({ query: '?seed=5&len=3&hour=14&cam=tv' }); const r = await wp.run(() => {
    const w0 = renderer.domElement.width, run = (dt, s) => { for (let t = 0; t < s; t += dt) RES.tick(dt); return RES.k; };
    const a = run(1 / 60, 10), b = run(1 / 28, 12), w1 = renderer.domElement.width, c = run(1 / 60, 90), w2 = renderer.domElement.width; return { a, b, c, w0, w1, w2 }; });
  expect(r.a).toBe(1); expect(r.b).toBeLessThan(0.75); expect(r.b).toBeGreaterThanOrEqual(0.5); expect(r.w1).toBeLessThan(r.w0 * 0.8); expect(r.c).toBe(1); expect(r.w2).toBe(r.w0);
});

/* stage 13: Wallpaper Engine's properties; ten minutes of a race drawn without anything piling up */
test("Wallpaper Engine's properties are obeyed", async ({ wp }) => {
  await wp.boot({ query: '?seed=5&len=3&hour=14&cam=tv&hud=1&mins=10&t=60' }); await wp.sim(1);
  const r = await wp.run(() => { wallpaperPropertyListener.applyUserProperties({ camera: { value: 'over' }, hud: { value: false }, manager: { value: 'off' }, wait: { value: 200 }, timemode: { value: 'fixed' }, fixedhour: { value: 22 }, volume: { value: 30 } }); for (let i = 0; i < 10; i++) step(0.05); __t.render(); PERF.recs.push({ frame: [], sim: [], draw: [], calls: [], tris: [], res: [], last: 0 }); PERF.sample(100, 1, 2); PERF.sample(116, 1, 2); const p = PERF.recs.pop();
    return { cam: CFG.cam, hud: HUD.el.style.display, manager: CFG.manager, T: GAME.T(), hour: getNow().getHours(), sound: !!SOUND.ac, perf: p.frame.length === 1 && p.tris[0] > 1000 }; });
  expect(r).toEqual({ cam: 'over', hud: 'none', manager: 'off', T: 200, hour: 22, sound: true, perf: true });
});
test('five minutes of a race, drawn: nothing piles up', async ({ wp }) => {
  test.setTimeout(300000); const errs = []; wp.page.on('pageerror', e => errs.push(e.message)); await wp.boot({ query: '?seed=5&len=3&hour=14&cam=tv&hud=1&mins=30&t=30' });
  const r = await wp.run(() => { const mem = () => ({ g: renderer.info.memory.geometries, t: renderer.info.memory.textures, n: document.querySelectorAll('*').length }); const lap = n => { for (let s = 0; s < n; s++) { for (let i = 0; i < 200; i++) step(0.05); __t.render(); } }; lap(20); const a = mem(); lap(10); return { a, b: mem(), t: ACTION.R.t }; });   // time for the director to have shown the track round once (geometries are counted when first drawn), then as much again
  expect(r.t).toBeGreaterThan(300); expect(r.b.g).toBeLessThanOrEqual(r.a.g + 12); expect(r.b.t).toBeLessThanOrEqual(r.a.t + 6); expect(r.b.n).toBeLessThan(r.a.n + 150); expect(errs).toEqual([]);
});
