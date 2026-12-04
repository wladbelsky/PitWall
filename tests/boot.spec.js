// The page comes up, draws something and logs no error (WebGL 2 on SwiftShader)
const { test, expect } = require('./support/harness');
for (const cam of ['over', 'fly', 'at']) test('the scene is drawn: ' + cam, async ({ wp }) => {
  await wp.boot({ query: `?seed=5&len=3&elev=0.6&cx=0.5&hour=14&cam=${cam}&s=600` }); await wp.sim(1);
  const s = await wp.run(() => __t.stats()); expect(s.spread).toBeGreaterThan(40); expect(s.mean[1]).toBeGreaterThan(30);
});
