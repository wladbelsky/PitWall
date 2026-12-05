// Review sheets into review/<name>.jpg. Run in Docker:
//   powershell -ExecutionPolicy Bypass -File tools/test.ps1 -c tools/preview.config.js [-g "biome|weather|night|close|model|sheet"]
// One picture of any query, for a quick look:  $env:SHOT = '?seed=3&cam=fly&s=400'; … -g quick
const fs = require('fs');
const { test } = require('../tests/support/harness');
test.setTimeout(10 * 60 * 1000);
test.use({ viewport: { width: 1920, height: 1080 } });
const W = '?seed=11&len=4.4&elev=0.45&cx=0.5', AL = '?seed=19&len=5&elev=0.9&cx=0.6&biome=alpine', V1 = '?seed=1&weather=fair', RV = '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&weather=fair&hour=10&cam=at&s=744', AU = '?seed=12&len=4&elev=0.8&cx=1&biome=autumn', SHOTS = {
  'biome 1 woods': W + '&biome=woods&weather=fair&hour=16', 'biome 2 autumn': AU + '&weather=fair&hour=16', 'biome 3 alpine': AL + '&weather=fair&hour=16', 'biome 4 desert': '?seed=21&len=5&elev=0.6&cx=0.5&biome=desert&weather=clear&hour=17.5',
  'biome 5 mediterranean': '?seed=33&len=4.5&elev=0.7&cx=0.7&biome=med&weather=clear&hour=17', 'biome 6 coast': '?seed=44&len=4.8&elev=0.6&cx=0.6&biome=coast&weather=fair&hour=15',
  'biome 7 north': '?seed=52&len=4.6&elev=0.4&cx=0.6&biome=north&weather=fair&hour=10', 'biome 8 city': '?seed=61&len=3.6&elev=0.2&cx=0.6&biome=city&weather=fair&hour=16.5',
  'biome 9 riviera': '?seed=77&len=3.2&elev=0.8&cx=0.9&biome=riviera&weather=clear&hour=10', 'biome 9 riviera 2': '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&weather=fair&hour=16.5', 'biome 10 marina': '?seed=23&len=5&elev=0.5&cx=0.6&biome=marina&weather=clear&hour=17',
  'night 5 riviera': '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&weather=clear&hour=22', 'close 7 riviera': '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&weather=fair&hour=17&cam=fly&s=1100', 'close 8 harbour': '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&weather=fair&hour=17&cam=at&s=744&d=250&el=11&az=250', 'close 9 waterfront': '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&weather=fair&hour=10&cam=at&s=744&d=150&el=24&az=70',
  'model 1 yacht': RV + '&on=boat2:1&d=80&el=12&az=0', 'model 2 boats': RV + '&on=boat0:3&d=34&el=14&az=40', 'model 3 quay': RV + '&on=boat2:1&d=45&el=4&az=165', 'model 4 street': RV + '&on=block0:4&d=60&el=14&az=120', 'model 5 corner': RV + '&on=block1:2&d=60&el=14&az=120',
  'model 6 village': W + '&biome=woods&weather=fair&hour=16&cam=at&s=900&on=house:2&d=45&el=14&az=40', 'model 7 firs': W + '&biome=woods&weather=fair&hour=16&cam=at&s=900&on=tree1&d=32&el=8&az=250', 'model 8 palm': RV + '&on=tree3&d=34&el=8&az=40',
  'model 9 night harbour': RV.replace('hour=10', 'hour=22') + '&on=boat0:3&d=60&el=14&az=40', 'model 10 night street': RV.replace('hour=10', 'hour=22') + '&on=block0:4&d=60&el=14&az=120',
  'venue 1 straight': V1 + '&hour=15&cam=fly&s=-170', 'venue 2 pits': V1 + '&hour=15&cam=at&s=-30&d=230&el=20&az=270', 'venue 3 paddock': V1 + '&hour=15&cam=at&s=-60&d=170&el=24&az=250', 'venue 4 night': V1 + '&hour=22&cam=fly&s=-170', 'venue 5 garages': '?seed=1&weather=fair&hour=15&cam=at&s=-60&d=19&el=14&az=80',
  'venue 6 wing': '?seed=2&weather=fair&hour=15&cam=at&s=-30&on=stand3&d=70&el=10&az=230', 'venue 7 tents': '?seed=3&biome=coast&weather=fair&hour=15&cam=fly&s=-160', 'venue 8 bridge': W + '&biome=woods&weather=fair&hour=15&cam=at&s=900&on=span1&d=48&el=8&az=200', 'venue 9 city': '?seed=61&len=3.6&elev=0.2&cx=0.6&biome=city&weather=fair&hour=16.5&cam=fly&s=-170',
  'venue 10 riviera': '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&weather=fair&hour=10&cam=fly&s=700', 'venue 11 entry': V1 + '&hour=15&cam=at&s=-270&d=90&el=24&az=200', 'venue 12 corner': '?seed=3&biome=coast&weather=fair&hour=15&cam=at&s=1400&on=stand0&d=50&el=10&az=190',
  'cars 1 grid': V1 + '&hour=15&cam=at&s=-30&d=34&el=12&az=20', 'cars 2 front': V1 + '&hour=15&cam=at&s=-20&d=14&el=9&az=35', 'cars 3 behind': V1 + '&hour=15&cam=at&s=-50&d=60&el=22&az=200', 'cars 4 night': V1 + '&hour=22&cam=at&s=-20&d=20&el=8&az=30', 'cars 5 side': V1 + '&hour=15&cam=at&s=-38&d=20&el=5&az=75', 'cars 6 sunset': V1 + '&hour=19.8&cam=at&s=-26&d=26&el=6&az=25',
  'width 1 wide': W + '&vary=1&biome=woods&weather=fair&hour=15&cam=at&s=300&d=170&el=40&az=200', 'width 2 narrow': W + '&vary=1&biome=woods&weather=fair&hour=15&cam=at&s=2150&d=170&el=40&az=200', 'width 3 wide': W + '&vary=1&biome=woods&weather=fair&hour=15&cam=fly&s=215', 'width 4 narrow': W + '&vary=1&biome=woods&weather=fair&hour=15&cam=fly&s=2050',
  'weather 1 storm': W + '&biome=woods&weather=storm&hour=14', 'weather 2 fog': '?seed=52&len=4.6&elev=0.6&cx=0.6&biome=north&weather=fog&hour=7', 'weather 3 drying': AU + '&weather=drying&hour=16&cam=at&s=900&d=110&el=16&az=160', 'weather 4 rain': W + '&biome=woods&weather=rain&hour=15&cam=fly&s=1100',
  'night 1 woods': W + '&biome=woods&weather=clear&hour=23', 'night 2 city': '?seed=61&len=3.6&elev=0.2&cx=0.6&biome=city&weather=clear&hour=23', 'night 4 city rain': '?seed=61&len=3.6&elev=0.2&cx=0.6&biome=city&weather=rain&hour=22&cam=fly&s=1900', 'close 6 city': '?seed=61&len=3.6&elev=0.2&cx=0.6&biome=city&weather=fair&hour=17&cam=fly&s=1900', 'night 3 rain': W + '&biome=woods&weather=rain&hour=22.5&cam=fly&s=1100',
  'close 1 alpine': AL + '&weather=fair&hour=9&cam=fly&s=700', 'close 2 desert': '?seed=21&len=5&elev=0.6&cx=0.5&biome=desert&weather=clear&hour=17&cam=fly&s=2600', 'close 3 valley': W + '&biome=woods&weather=fair&hour=17&cam=at&s=3950&d=330&el=15&az=250',
  'close 4 coast': '?seed=44&len=4.8&elev=0.6&cx=0.6&biome=coast&weather=fair&hour=18.3&cam=fly&s=2300', 'close 5 mediterranean': '?seed=33&len=4.5&elev=0.7&cx=0.7&biome=med&weather=clear&hour=17&cam=fly&s=3300'
};
(process.env.SHOT || '').split('|').filter(Boolean).forEach((q, i) => { SHOTS['quick ' + i] = q; });
for (let [name, query] of Object.entries(SHOTS)) test(name, async ({ wp }) => {
  wp.page.on('console', m => { if (m.type() === 'log' || m.type() === 'warning') console.log(m.text().slice(0, 500)); });
  if (!query.includes('cam=')) query += '&cam=over'; await wp.boot({ query }); await wp.sim(0.5); fs.mkdirSync('review', { recursive: true }); await wp.shot(`review/${name.replace(/ /g, '-')}.jpg`);
});
for (const [name, q] of [['sheet dials', ''], ['sheet seeds', '?set=seeds&from=200&n=16']]) test(name, async ({ page }) => {
  await page.setViewportSize({ width: 1800, height: 1000 }); await page.goto('/tracks.html' + q); await page.waitForFunction(() => document.title === 'ready', null, { timeout: 120000 });
  fs.mkdirSync('review', { recursive: true }); await page.screenshot({ path: `review/${name.replace(/ /g, '-')}.jpg`, type: 'jpeg', quality: 90, fullPage: true });
});
/* the showroom: SHOW='Stand: wing|Arch' … -g models */
test('models', async ({ page }) => {
  const list = (process.env.SHOW || '').split('|').filter(Boolean); await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await page.setViewportSize({ width: 960, height: 540 }); await page.goto('/models.html?gl=webgl2&hour=15' + (process.env.SHOWQ || '')); await page.waitForFunction(() => shownReady, null, { timeout: 60000, polling: 100 }); await page.evaluate(() => { document.getElementById('n').style.display = 'none'; });
  fs.mkdirSync('review', { recursive: true }); let i = 0; for (const m of list) fs.writeFileSync(`review/quick-m${i++}.jpg`, Buffer.from(await page.evaluate(async n => { show(n); for (let k = 0; k < 2; k++) { renderer._nodes.nodeFrame.update(); draw(0.1); } return renderer.domElement.toDataURL('image/jpeg', 0.9).split(',')[1]; }, m), 'base64'));
});
/* one model from several sides: SHOW='Body: wedge' … -g "cars round" */
test('cars round', async ({ page }) => {
  page.on('console', m => console.log(m.text().slice(0, 300))); const list = (process.env.SHOW || '').split('|').filter(Boolean); await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await page.setViewportSize({ width: 960, height: 540 }); await page.goto('/models.html?gl=webgl2&hour=15' + (process.env.SHOWQ || '')); await page.waitForFunction(() => shownReady, null, { timeout: 60000, polling: 100 });
  fs.mkdirSync('review', { recursive: true }); let i = 0; for (const m of list) for (const [az, el, d] of (process.env.VIEWS ? JSON.parse(process.env.VIEWS) : [[-50, 14, 7.2], [-90, 5, 7.2], [130, 16, 7.2], [0, 8, 6.6], [-35, 45, 7.2], [180, 8, 6.6]])) fs.writeFileSync(`review/quick-c${i++}.jpg`, Buffer.from(await page.evaluate(async ([n, az, el, d]) => { show(n); SHOW.az = az * DEG; SHOW.el = el * DEG; SHOW.d = d; for (let k = 0; k < 2; k++) { renderer._nodes.nodeFrame.update(); draw(0.1); } return renderer.domElement.toDataURL('image/jpeg', 0.9).split(',')[1]; }, [m, az, el, d]), 'base64'));
});
/* a race followed for a while: FILM='?seed=7&t=20' FRAMES=8 STEP=3 … -g film → review/film-N.jpg */
test('film', async ({ wp }) => {
  wp.page.on('console', m => { if (m.type() === 'log' || m.type() === 'warning') console.log(m.text().slice(0, 500)); }); await wp.page.setViewportSize({ width: 960, height: 540 }); await wp.boot({ query: process.env.FILM || '?seed=7' }); fs.mkdirSync('review', { recursive: true }); if (process.env.DO) await wp.run(s => { (0, eval)(s); }, process.env.DO);
  for (let i = 0; i < +(process.env.FRAMES || 8); i++) { await wp.sim(+(process.env.STEP || 3)); await wp.shot(`review/film-${i}.jpg`, 0.85); console.log(i, await wp.run(() => { const S = CAMS.shot, R = ACTION.R; return `t ${R.t.toFixed(0)} ${R.flag} ${S ? S.k + ' car ' + S.v.no + ' ' + S.v.c.mode + ' v ' + (S.v.c.v * 3.6).toFixed(0) + ' pos ' + S.v.c.pos + ' fov ' + camera.fov.toFixed(0) : ''}`; })); }
});

// Wallpaper Engine's thumbnail (project.json "preview"), animated: a few seconds of a race as the director shows it
// → copy review/preview.gif to preview.gif (tools/gif.js writes it; under 1 MB for the Workshop)
test('preview gif', async ({ wp }) => {
  test.setTimeout(600000); const { gif } = require('./gif.js'), W = 240, N = 30, DT = 0.12;
  await wp.page.setViewportSize({ width: W, height: W }); await wp.boot({ query: process.env.FILM || '?seed=27&mins=30&t=34&cam=tv&hour=17.6&weather=fair&q=high', we: false });
  await wp.sim(1); const frames = [];
  for (let k = 0; k < N; k++) { await wp.sim(DT); const b64 = await wp.run(W => { __t.render(); const c = document.createElement('canvas'); c.width = c.height = W; const x = c.getContext('2d'); x.drawImage(renderer.domElement, 0, 0, W, W); const d = x.getImageData(0, 0, W, W).data; let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode.apply(null, d.subarray(i, i + 8192)); return btoa(s); }, W);
    frames.push(new Uint8Array(Buffer.from(b64, 'base64'))); if (k % 13 === 6) await wp.shot(`review/preview-${k}.jpg`, 0.9); }
  fs.mkdirSync('review', { recursive: true }); const out = gif(frames, W, W, Math.round(DT * 100)); fs.writeFileSync('review/preview.gif', out); console.log('preview.gif', out.length, 'bytes');
});
