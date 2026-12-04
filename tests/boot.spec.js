// The page comes up, draws something and logs no error (WebGL 2 on SwiftShader)
const { test, expect } = require('./support/harness');
for (const cam of ['over', 'fly', 'at']) test('the scene is drawn: ' + cam, async ({ wp }) => {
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
