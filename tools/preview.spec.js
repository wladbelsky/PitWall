// Review sheets into review/<name>.jpg. Run in Docker:
//   powershell -ExecutionPolicy Bypass -File tools/test.ps1 -c tools/preview.config.js [-g "over|close|hour|sheet"]
// One picture of any query, for a quick look:  $env:SHOT = '?seed=3&cam=fly&s=400'; … -g quick
const fs = require('fs');
const { test } = require('../tests/support/harness');
test.setTimeout(10 * 60 * 1000);
test.use({ viewport: { width: 1920, height: 1080 } });
const A = '?seed=19&len=6.5&elev=1&cx=0.6', B = '?seed=11&len=4.4&elev=0.45&cx=0.5', SHOTS = {
  'over 1 fast flat': '?seed=7&len=5.5&elev=0.15&cx=0.1&hour=10&az=200', 'over 2 short hilly': '?seed=42&len=3.2&elev=0.6&cx=0.8&hour=16&az=60',
  'over 3 long mountain': A + '&hour=16.5&el=32', 'over 4 medium': B + '&hour=8.5',
  'over 5 very long': '?seed=31&len=9.5&elev=0.8&cx=0.75&hour=15.5&el=34', 'over 6 twisty': '?seed=12&len=4&elev=0.8&cx=1&hour=17&el=34',
  'close 1 chicane': A + '&hour=10&cam=at&s=2470&d=190&el=20&az=200', 'close 2 gravel': A + '&hour=15&cam=at&s=2752&d=150&el=20&az=20',
  'close 3 kerbs': B + '&hour=17&cam=fly&s=1150', 'close 4 woods': A + '&hour=17&cam=fly&s=4050',
  'close 5 climb': A + '&hour=9&cam=fly&s=2180', 'close 6 start': A + '&hour=15&cam=at&s=6440&d=120&el=16&az=190',
  'hour 1 morning': A + '&hour=5.6&cam=fly&s=3560', 'hour 2 sunset': A + '&hour=18.9&el=24&az=150', 'hour 3 night': A + '&hour=23.5&el=32'
};
(process.env.SHOT || '').split('|').filter(Boolean).forEach((q, i) => { SHOTS['quick ' + i] = q; });
for (const [name, query] of Object.entries(SHOTS)) test(name, async ({ wp }) => {
  wp.page.on('console', m => { if (m.type() === 'log' || m.type() === 'warning') console.log(m.text().slice(0, 500)); });
  await wp.boot({ query }); await wp.sim(0.5); fs.mkdirSync('review', { recursive: true }); await wp.shot(`review/${name.replace(/ /g, '-')}.jpg`);
});
for (const [name, q] of [['sheet dials', ''], ['sheet seeds', '?set=seeds&from=200&n=16']]) test(name, async ({ page }) => {
  await page.setViewportSize({ width: 1800, height: 1000 }); await page.goto('/tracks.html' + q); await page.waitForFunction(() => document.title === 'ready', null, { timeout: 120000 });
  fs.mkdirSync('review', { recursive: true }); await page.screenshot({ path: `review/${name.replace(/ /g, '-')}.jpg`, type: 'jpeg', quality: 90, fullPage: true });
});
