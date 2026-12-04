// The showroom: every model can be built on its own, without an error (WebGL 2 on SwiftShader)
const { test, expect } = require('./support/harness');
test('every model in the showroom is built', async ({ page, errors }) => {
  test.setTimeout(240000); await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await page.goto('/models.html?gl=webgl2&hour=14'); await page.waitForFunction(() => shownReady, null, { timeout: 60000, polling: 100 });
  const n = await page.evaluate(() => { let n = 0; for (const k in ITEMS) { show(k); SHOW.on.traverse(o => { if (o.isMesh) { const p = o.geometry.attributes.position.array; for (let i = 0; i < p.length; i += 97) if (!Number.isFinite(p[i])) throw new Error(k + ': a broken vertex'); n++; } }); } draw(0.1); return n; });
  expect(n).toBeGreaterThan(30); expect(errors).toEqual([]);
});
