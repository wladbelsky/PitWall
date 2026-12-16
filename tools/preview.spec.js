// Review sheets into review/<name>.jpg. Run in Docker:
//   powershell -ExecutionPolicy Bypass -File tools/test.ps1 -c tools/preview.config.js [-g "biome|weather|night|close|model|sheet"]
// One picture of any query, for a quick look:  $env:SHOT = '?seed=3&cam=fly&s=400'; … -g quick
const fs = require('fs');
const { test } = require('../tests/support/harness');
test.setTimeout(10 * 60 * 1000);
test.use({ viewport: { width: 1920, height: 1080 } });
const W = '?seed=11&len=4.4&elev=0.45&cx=0.5',
  AL = '?seed=19&len=5&elev=0.9&cx=0.6&biome=alpine',
  V1 = '?seed=1&weather=fair',
  RV = '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&weather=fair&hour=10&cam=at&s=744',
  AU = '?seed=12&len=4&elev=0.8&cx=1&biome=autumn',
  SHOTS = {
    'biome 1 woods': W + '&biome=woods&weather=fair&hour=16',
    'biome 2 autumn': AU + '&weather=fair&hour=16',
    'biome 3 alpine': AL + '&weather=fair&hour=16',
    'biome 4 desert': '?seed=21&len=5&elev=0.6&cx=0.5&biome=desert&weather=clear&hour=17.5',
    'biome 5 mediterranean': '?seed=33&len=4.5&elev=0.7&cx=0.7&biome=med&weather=clear&hour=17',
    'biome 6 coast': '?seed=44&len=4.8&elev=0.6&cx=0.6&biome=coast&weather=fair&hour=15',
    'biome 7 north': '?seed=52&len=4.6&elev=0.4&cx=0.6&biome=north&weather=fair&hour=10',
    'biome 8 city': '?seed=61&len=3.6&elev=0.2&cx=0.6&biome=city&weather=fair&hour=16.5',
    'biome 9 riviera': '?seed=77&len=3.2&elev=0.8&cx=0.9&biome=riviera&weather=clear&hour=10',
    'biome 9 riviera 2': '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&weather=fair&hour=16.5',
    'biome 10 marina': '?seed=23&len=5&elev=0.5&cx=0.6&biome=marina&weather=clear&hour=17',
    'night 5 riviera': '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&weather=clear&hour=22',
    'close 7 riviera': '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&weather=fair&hour=17&cam=fly&s=1100',
    'close 8 harbour':
      '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&weather=fair&hour=17&cam=at&s=744&d=250&el=11&az=250',
    'close 9 waterfront':
      '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&weather=fair&hour=10&cam=at&s=744&d=150&el=24&az=70',
    'model 1 yacht': RV + '&on=boat2:1&d=80&el=12&az=0',
    'model 2 boats': RV + '&on=boat0:3&d=34&el=14&az=40',
    'model 3 quay': RV + '&on=boat2:1&d=45&el=4&az=165',
    'model 4 street': RV + '&on=block0:4&d=60&el=14&az=120',
    'model 5 corner': RV + '&on=block1:2&d=60&el=14&az=120',
    'model 6 village': W + '&biome=woods&weather=fair&hour=16&cam=at&s=900&on=house:2&d=45&el=14&az=40',
    'model 7 firs': W + '&biome=woods&weather=fair&hour=16&cam=at&s=900&on=tree1&d=32&el=8&az=250',
    'model 8 palm': RV + '&on=tree3&d=34&el=8&az=40',
    'model 9 night harbour': RV.replace('hour=10', 'hour=22') + '&on=boat0:3&d=60&el=14&az=40',
    'model 10 night street': RV.replace('hour=10', 'hour=22') + '&on=block0:4&d=60&el=14&az=120',
    'venue 1 straight': V1 + '&hour=15&cam=fly&s=-170',
    'venue 2 pits': V1 + '&hour=15&cam=at&s=-30&d=230&el=20&az=270',
    'venue 3 paddock': V1 + '&hour=15&cam=at&s=-60&d=170&el=24&az=250',
    'venue 4 night': V1 + '&hour=22&cam=fly&s=-170',
    'venue 5 garages': '?seed=1&weather=fair&hour=15&cam=at&s=-60&d=19&el=14&az=80',
    'venue 6 wing': '?seed=2&weather=fair&hour=15&cam=at&s=-30&on=stand3&d=70&el=10&az=230',
    'venue 7 tents': '?seed=3&biome=coast&weather=fair&hour=15&cam=fly&s=-160',
    'venue 8 bridge': W + '&biome=woods&weather=fair&hour=15&cam=at&s=900&on=span1&d=48&el=8&az=200',
    'venue 9 city': '?seed=61&len=3.6&elev=0.2&cx=0.6&biome=city&weather=fair&hour=16.5&cam=fly&s=-170',
    'venue 10 riviera': '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&weather=fair&hour=10&cam=fly&s=700',
    'venue 11 entry': V1 + '&hour=15&cam=at&s=-270&d=90&el=24&az=200',
    'venue 12 corner': '?seed=3&biome=coast&weather=fair&hour=15&cam=at&s=1400&on=stand0&d=50&el=10&az=190',
    'cars 1 grid': V1 + '&hour=15&cam=at&s=-30&d=34&el=12&az=20',
    'cars 2 front': V1 + '&hour=15&cam=at&s=-20&d=14&el=9&az=35',
    'cars 3 behind': V1 + '&hour=15&cam=at&s=-50&d=60&el=22&az=200',
    'cars 4 night': V1 + '&hour=22&cam=at&s=-20&d=20&el=8&az=30',
    'cars 5 side': V1 + '&hour=15&cam=at&s=-38&d=20&el=5&az=75',
    'cars 6 sunset': V1 + '&hour=19.8&cam=at&s=-26&d=26&el=6&az=25',
    'width 1 wide': W + '&vary=1&biome=woods&weather=fair&hour=15&cam=at&s=300&d=170&el=40&az=200',
    'width 2 narrow': W + '&vary=1&biome=woods&weather=fair&hour=15&cam=at&s=2150&d=170&el=40&az=200',
    'width 3 wide': W + '&vary=1&biome=woods&weather=fair&hour=15&cam=fly&s=215',
    'width 4 narrow': W + '&vary=1&biome=woods&weather=fair&hour=15&cam=fly&s=2050',
    'weather 1 storm': W + '&biome=woods&weather=storm&hour=14',
    'weather 2 fog': '?seed=52&len=4.6&elev=0.6&cx=0.6&biome=north&weather=fog&hour=7',
    'weather 3 drying': AU + '&weather=drying&hour=16&cam=at&s=900&d=110&el=16&az=160',
    'weather 4 rain': W + '&biome=woods&weather=rain&hour=15&cam=fly&s=1100',
    'night 1 woods': W + '&biome=woods&weather=clear&hour=23',
    'night 2 city': '?seed=61&len=3.6&elev=0.2&cx=0.6&biome=city&weather=clear&hour=23',
    'night 4 city rain': '?seed=61&len=3.6&elev=0.2&cx=0.6&biome=city&weather=rain&hour=22&cam=fly&s=1900',
    'close 6 city': '?seed=61&len=3.6&elev=0.2&cx=0.6&biome=city&weather=fair&hour=17&cam=fly&s=1900',
    'night 3 rain': W + '&biome=woods&weather=rain&hour=22.5&cam=fly&s=1100',
    'close 1 alpine': AL + '&weather=fair&hour=9&cam=fly&s=700',
    'close 2 desert': '?seed=21&len=5&elev=0.6&cx=0.5&biome=desert&weather=clear&hour=17&cam=fly&s=2600',
    'close 3 valley': W + '&biome=woods&weather=fair&hour=17&cam=at&s=3950&d=330&el=15&az=250',
    'close 4 coast': '?seed=44&len=4.8&elev=0.6&cx=0.6&biome=coast&weather=fair&hour=18.3&cam=fly&s=2300',
    'close 5 mediterranean': '?seed=33&len=4.5&elev=0.7&cx=0.7&biome=med&weather=clear&hour=17&cam=fly&s=3300',
  };
(process.env.SHOT || '')
  .split('|')
  .filter(Boolean)
  .forEach((q, i) => {
    SHOTS['quick ' + i] = q;
  });
for (let [name, query] of Object.entries(SHOTS))
  test(name, async ({ wp }) => {
    wp.page.on('console', m => {
      if (m.type() === 'log' || m.type() === 'warning') console.log(m.text().slice(0, 500));
    });
    if (!query.includes('cam=')) query += '&cam=over';
    await wp.boot({ query });
    await wp.sim(0.5);
    fs.mkdirSync('review', { recursive: true });
    await wp.shot(`review/${name.replace(/ /g, '-')}.jpg`);
  });
for (const [name, q] of [
  ['sheet dials', ''],
  ['sheet seeds', '?set=seeds&from=200&n=16'],
  ['sheet eights', '?set=eights&from=1&n=16'],
])
  test(name, async ({ page }) => {
    await page.setViewportSize({ width: 1800, height: 1000 });
    await page.goto('/tracks.html' + q);
    await page.waitForFunction(() => document.title === 'ready', null, { timeout: 120000 });
    fs.mkdirSync('review', { recursive: true });
    await page.screenshot({ path: `review/${name.replace(/ /g, '-')}.jpg`, type: 'jpeg', quality: 90, fullPage: true });
  });
/* the showroom: SHOW='Stand: wing|Arch' … -g models */
test('models', async ({ page }) => {
  const list = (process.env.SHOW || '').split('|').filter(Boolean);
  await page.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
  });
  await page.setViewportSize({ width: 960, height: 540 });
  await page.goto(
    '/models.html?gl=webgl2' + (/hour=/.test(process.env.SHOWQ || '') ? '' : '&hour=15') + (process.env.SHOWQ || '')
  );
  await page.waitForFunction(() => shownReady, null, { timeout: 60000, polling: 100 });
  await page.evaluate(() => {
    document.getElementById('n').style.display = 'none';
  });
  fs.mkdirSync('review', { recursive: true });
  let i = 0;
  for (const m of list)
    fs.writeFileSync(
      `review/quick-m${i++}.jpg`,
      Buffer.from(
        await page.evaluate(async n => {
          show(n);
          for (let k = 0; k < 2; k++) {
            renderer._nodes.nodeFrame.update();
            draw(0.1);
          }
          return renderer.domElement.toDataURL('image/jpeg', 0.9).split(',')[1];
        }, m),
        'base64'
      )
    );
});
/* one model from several sides: SHOW='Car: wedge' … -g "cars round" (SHOWQ='&hour=1' at night) */
test('cars round', async ({ page }) => {
  page.on('console', m => console.log(m.text().slice(0, 300)));
  const list = (process.env.SHOW || '').split('|').filter(Boolean);
  await page.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
  });
  await page.setViewportSize({ width: 960, height: 540 });
  await page.goto(
    '/models.html?gl=webgl2' + (/hour=/.test(process.env.SHOWQ || '') ? '' : '&hour=15') + (process.env.SHOWQ || '')
  );
  await page.waitForFunction(() => shownReady, null, { timeout: 60000, polling: 100 });
  fs.mkdirSync('review', { recursive: true });
  let i = 0;
  for (const m of list)
    for (const [az, el, d] of process.env.VIEWS
      ? JSON.parse(process.env.VIEWS)
      : [
          [-50, 14, 7.2],
          [-90, 5, 7.2],
          [130, 16, 7.2],
          [0, 8, 6.6],
          [-35, 45, 7.2],
          [180, 8, 6.6],
        ])
      fs.writeFileSync(
        `review/quick-c${i++}.jpg`,
        Buffer.from(
          await page.evaluate(
            async ([n, az, el, d]) => {
              show(n);
              SHOW.az = az * DEG;
              SHOW.el = el * DEG;
              SHOW.d = d;
              for (let k = 0; k < 2; k++) {
                renderer._nodes.nodeFrame.update();
                draw(0.1);
              }
              return renderer.domElement.toDataURL('image/jpeg', 0.9).split(',')[1];
            },
            [m, az, el, d]
          ),
          'base64'
        )
      );
});
/* a race followed for a while: FILM='?seed=7&t=20' FRAMES=8 STEP=3 … -g film → review/film-N.jpg */
test('film', async ({ wp }) => {
  wp.page.on('console', m => {
    if (m.type() === 'log' || m.type() === 'warning') console.log(m.text().slice(0, 500));
  });
  await wp.page.setViewportSize({ width: 960, height: 540 });
  await wp.boot({ query: process.env.FILM || '?seed=7' });
  fs.mkdirSync('review', { recursive: true });
  if (process.env.DO)
    await wp.run(s => {
      (0, eval)(s);
    }, process.env.DO);
  for (let i = 0; i < +(process.env.FRAMES || 8); i++) {
    await wp.sim(+(process.env.STEP || 3));
    await wp.shot(`review/film-${i}.jpg`, 0.85);
    console.log(
      i,
      await wp.run(() => {
        const S = CAMS.shot,
          R = ACTION.R;
        return `t ${R.t.toFixed(0)} ${R.flag} ${S ? S.k + ' car ' + S.v.no + ' ' + S.v.c.mode + ' v ' + (S.v.c.v * 3.6).toFixed(0) + ' pos ' + S.v.c.pos + ' fov ' + camera.fov.toFixed(0) : ''}`;
      })
    );
  }
});

/* the marshals (the user, before the release): a local yellow waved at the post before a car spinning and held at the one before; the safety
   car's — yellow and the board at every post; blue ahead of a car about to be lapped; the chequered flag at the line; green at a rolling
   start → review/marshals-N.jpg */
test('marshals', async ({ wp }) => {
  test.setTimeout(900000);
  await wp.page.setViewportSize({ width: 960, height: 540 });
  fs.mkdirSync('review', { recursive: true });
  let n = 0;
  const shot = () => wp.shot(`review/marshals-${n++}.jpg`, 0.88);
  const Q = '?seed=7&hour=11&weather=clear&hud=0&labels=0&cam=at&el=7&fresh',
    look = () =>
      wp.run(() => {
        const T = TRACK,
          q = MARSH.posts.reduce((b, p) => (Math.abs(p.s - CFG.s) < Math.abs(b.s - CFG.s) ? p : b)),
          i = q.p.i,
          o = (q.p.z - T.z[i]) * T.tx[i] - (q.p.x - T.x[i]) * T.tz[i];
        VIEW.az = (o > 0 ? -110 : 110) * DEG;
      });
  await wp.boot({ query: Q + '&mins=12&on=post&s=2278&d=18' });
  await look();
  await wp.run(() => {
    const R = ACTION.R,
      T = R.T,
      s0 = 2278,
      ahead = q => (((s0 - q.s) % T.L) + T.L) % T.L;
    for (let i = 0; i < 9000 && R.t < R.go + 50; i++) RACE.step(R);
    let c = null;
    for (let i = 0; i < 30000 && !c; i++) {
      RACE.step(R);
      c = R.cars.find(q => q.mode === 'race' && ahead(q) > 60 && ahead(q) < 140) || null;
    }
    RACE.trip(R, c, 'spin');
    for (let i = 0; i < 3000 && c.mode === 'race'; i++) RACE.step(R);
  });
  await wp.sim(1.2);
  await shot();
  await wp.run(() => {
    CFG.s = 2106;
  });
  await look();
  await wp.sim(0.6);
  await shot();
  await wp.run(() => {
    const R = ACTION.R;
    R.flag = 'sc';
    R.scT = R.t;
    R.clearT = R.t + 120;
    R.sc.out = false;
    CFG.s = 2278;
    CFG.dist = 13;
  });
  await look();
  await wp.sim(2);
  await shot();
  await wp.boot({ query: Q + '&mins=30&on=post&d=16' });
  await wp.run(() => {
    const R = ACTION.R;
    let c = null;
    for (let i = 0; i < 45000 && !c; i++) {
      RACE.step(R);
      c =
        (R.flag === 'green' && R.cars.find(q => q.mode === 'race' && q.blue !== undefined && R.t - q.blue < 0.05)) ||
        null;
    }
    if (c) CFG.s = MARSH.posts[Math.max(0, MARSH.after(c.s))].s;
  });
  await look();
  await wp.sim(1);
  await shot();
  for (const q of ['&mins=2&start=standing', '&mins=12&start=rolling']) {
    await wp.boot({ query: Q + q + '&d=11' });
    await wp.run(() => {
      const L = PITS.line,
        R = ACTION.R;
      CFG.s = L.s - 6;
      VIEW.az = (TRACK.pit.side > 0 ? -100 : 100) * DEG;
      for (let i = 0; i < 40000 && !(R.rolling ? R.flag === 'green' : R.flag === 'end'); i++) RACE.step(R);
    });
    await wp.sim(1.4);
    await shot();
  }
});

/* the kerbs and the painted run-off (the user, 2026-12-08): on several circuits the longest painted run (its board, if there is one) seen from the
   track, and the series' name on top slid to a sponsor → review/runoff-N.jpg */
test('runoff', async ({ wp }) => {
  test.setTimeout(900000);
  await wp.page.setViewportSize({ width: 960, height: 540 });
  fs.mkdirSync('review', { recursive: true });
  let n = 0;
  for (const q of process.env.SHOT
    ? process.env.SHOT.split('|')
    : [
        '?seed=12&biome=city',
        '?seed=5&biome=riviera',
        '?seed=9&biome=marina',
        '?seed=21&biome=coast',
        '?seed=33&biome=desert',
        '?seed=41&biome=woods',
      ]) {
    await wp.boot({ query: q + '&mins=12&cam=at&el=16&d=26&hour=13&weather=fair&hud=0&labels=0&fresh' });
    const say = await wp.run(() => {
      const T = TRACK,
        M = TRACKMESH,
        b = M.boards[0],
        R = M.runs.slice().sort((p, o) => o.b - o.a - (p.b - p.a))[0];
      if (!R) return 'no painted run';
      const s = b ? b.s : (((R.a + R.b) / 2) % T.N) * T.ds,
        sg = b ? b.sg : R.sg;
      CFG.s = s;
      VIEW.az = (sg > 0 ? -125 : 125) * DEG;
      CFG.dist = 26;
      return `kerbs ${M.look(T)
        .map(c => c.toString(16))
        .join(
          '/'
        )}, pattern ${M.made.kind}, colours ${M.made.pair.map(c => c.toString(16)).join('/')}, band ${M.made.PW > 100 ? 'all of it' : M.made.PW.toFixed(1) + ' m'}, painted ${M.style(T).on}, wide bands ${M.style(T).rings}, runs ${M.runs.length}, boards ${M.boards.length}`;
    });
    console.log(q, say);
    await wp.sim(0.4);
    await wp.shot(`review/runoff-${n++}.jpg`, 0.88);
  }
  await wp.page.setViewportSize({ width: 1440, height: 810 });
  await wp.boot({ query: '?seed=5&mins=12&cam=tv&hour=13&hud=1&labels=0&fresh' });
  const top = async () => {
    const b = await wp.run(() => {
      const r = document.querySelector('#hud .top').getBoundingClientRect();
      return { x: r.left - 8, y: r.top - 6, width: r.width + 16, height: r.height + 12 };
    });
    await wp.page.screenshot({ path: `review/runoff-${n++}.jpg`, clip: b, quality: 92 });
  };
  await wp.run(() => {
    const R = ACTION.R;
    while (R.t < HUD.BRAND[0] - 12) RACE.step(R);
  });
  await wp.sim(0.6);
  await top();
  await wp.run(() => {
    const R = ACTION.R;
    while (R.t < HUD.BRAND[0] - 4) RACE.step(R);
  });
  await wp.sim(0.3);
  await wp.page.waitForTimeout(250);
  await top();
  await wp.sim(1.2);
  await wp.page.waitForTimeout(900);
  await top(); // (the slide is the stylesheet's, in real time)
});

// Wallpaper Engine's thumbnail (project.json "preview"), animated: a few seconds of a race as the director shows it
// → copy review/preview.gif to preview.gif (tools/gif.js writes it; under 1 MB for the Workshop)
test('preview gif', async ({ wp }) => {
  test.setTimeout(600000);
  const { gif } = require('./gif.js'),
    W = 240,
    N = 30,
    DT = 0.12;
  await wp.page.setViewportSize({ width: W, height: W });
  await wp.boot({ query: process.env.FILM || '?seed=27&mins=30&t=34&cam=tv&hour=17.6&weather=fair&q=high', we: false });
  await wp.sim(1);
  const frames = [];
  for (let k = 0; k < N; k++) {
    await wp.sim(DT);
    const b64 = await wp.run(W => {
      __t.render();
      const c = document.createElement('canvas');
      c.width = c.height = W;
      const x = c.getContext('2d');
      x.drawImage(renderer.domElement, 0, 0, W, W);
      const d = x.getImageData(0, 0, W, W).data;
      let s = '';
      for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode.apply(null, d.subarray(i, i + 8192));
      return btoa(s);
    }, W);
    frames.push(new Uint8Array(Buffer.from(b64, 'base64')));
    if (k % 13 === 6) await wp.shot(`review/preview-${k}.jpg`, 0.9);
  }
  fs.mkdirSync('review', { recursive: true });
  const out = gif(frames, W, W, Math.round(DT * 100));
  fs.writeFileSync('review/preview.gif', out);
  console.log('preview.gif', out.length, 'bytes');
});
/* the app's icons from favicon.svg (… -g icons): 32 px for the tab as it is, 192 and 512 with square corners (an installed app's icon is
   cut to the platform's own shape; everything that matters lies well inside the middle 80 %) */
/* every company of this world (js/brands.js) on one sheet: its logo on its colour, its name, its trade; the series' sponsors marked (… -g sponsors → review/sponsors.png) */
test('sponsors', async ({ wp }) => {
  await wp.boot({ query: '?hour=12&cam=over&hud=0' });
  fs.mkdirSync('review', { recursive: true });
  const n = await wp.run(() => BRANDS.length),
    C = 6;
  await wp.page.setViewportSize({ width: 1500, height: 56 + Math.ceil(n / C) * 122 });
  await wp.run(C => {
    const d = document.createElement('div');
    d.style.cssText = `position:fixed;inset:0;z-index:99999;background:#101216;padding:22px;display:grid;grid-template-columns:repeat(${C},1fr);gap:14px;align-content:start;font:600 14px Bahnschrift,Arial,sans-serif;color:#e8eaee`;
    d.innerHTML = BRANDS.map(
      (b, i) =>
        `<div><div style="background:${LOGO.css(b.bg)};height:64px;border-radius:4px;display:flex;align-items:center;justify-content:center"><img src="${LOGO.url(i)}" style="height:54px"></div><div style="margin-top:6px">${i + 1}. ${b.name}${SERIES.by.includes(i) ? ' <span style="color:#e0301e">· SERIES</span>' : ''}</div><div style="opacity:.6;font-weight:400">${b.what}</div></div>`
    ).join('');
    document.body.appendChild(d);
  }, C);
  await wp.page.waitForTimeout(400);
  await wp.page.screenshot({ path: 'review/sponsors.png' });
});
test('icons', async ({ page }) => {
  const svg = fs.readFileSync('favicon.svg', 'utf8');
  fs.mkdirSync('icons', { recursive: true });
  for (const [n, square] of [
    [32, false],
    [192, true],
    [512, true],
  ]) {
    await page.setViewportSize({ width: n, height: n });
    const s = square ? svg.replace('rx="14"', 'rx="0"') : svg;
    await page.setContent(
      `<html><body style="margin:0;background:transparent"><img style="display:block;width:${n}px;height:${n}px" src="data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}"></body></html>`
    );
    await page.waitForFunction(() => document.images[0].complete);
    await page.screenshot({
      path: `icons/icon-${n}.png`,
      omitBackground: true,
      clip: { x: 0, y: 0, width: n, height: n },
    });
  }
});
/* a local yellow on the HUD's map (the user, 2026-12-10; … -g "local yellow"): a car made to spin, the lap yellow from the post waving it to past the car */
test('local yellow', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.page.setViewportSize({ width: 1440, height: 810 });
  await wp.boot({ query: '?seed=5&mins=20&t=420&cam=tv&hour=13&weather=clear&hud=1&labels=0&q=low' });
  fs.mkdirSync('review', { recursive: true });
  await wp.run(() => {
    const R = ACTION.R;
    for (const c of R.cars.filter(c => c.mode === 'race' && c.pos > 6).slice(0, 2)) RACE.trip(R, c, 'spin');
  });
  for (let i = 0; i < 60 && !(await wp.run(() => MARSH.posts.some(q => q.y === 1))); i++) await wp.sim(1);
  for (const n of [0, 1]) {
    console.log(
      n,
      await wp.run(() => {
        const R = ACTION.R;
        return `t ${R.t.toFixed(0)} ${R.flag}; posts waving ${MARSH.posts
          .filter(q => q.y === 1)
          .map(q => `${q.s.toFixed(0)} m (+${q.at.toFixed(0)})`)
          .join(', ')}; cars off ${R.cars
          .filter(c => c.mode === 'free' || c.mode === 'back' || c.mode === 'out')
          .map(c => `#${c.no} ${c.mode} at ${c.s.toFixed(0)}`)
          .join(', ')}`;
      })
    );
    await wp.run(() => __t.render());
    await wp.page.screenshot({ path: `review/yellow-${n}.jpg`, type: 'jpeg', quality: 88 });
    const b = await wp.run(() => {
      const r = HUD.mapC.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    });
    await wp.page.screenshot({ path: `review/yellow-map-${n}.png`, clip: b });
    await wp.sim(3);
  }
});

/* a telephone (… -g phone): the base, its panels and a race, as a page screenshot (the HUD is DOM over the canvas) */
const page2 = async (wp, file) => {
  await wp.run(() => __t.render());
  await wp.page.screenshot({ path: file, type: 'jpeg', quality: 88 });
};
for (const [name, w, h] of [
  ['phone upright', 412, 915],
  ['phone sideways', 915, 412],
])
  test(name, async ({ wp }) => {
    await wp.page.setViewportSize({ width: w, height: h });
    fs.mkdirSync('review', { recursive: true });
    const f = n => `review/${name.replace(/ /g, '-')}-${n}.jpg`;
    await wp.boot({ query: '?hour=15&weather=fair' });
    await wp.sim(1);
    await page2(wp, f('1-base'));
    for (const [i, tab] of [
      [2, 'race'],
      [3, 'team'],
      [4, 'cars'],
    ]) {
      await wp.run(k => {
        document.querySelector(`#paddock [data-act=tab][data-tab=${k}]`).click();
        for (let j = 0; j < 4; j++) PADDOCK.idle();
        PADDOCK.draw();
      }, tab);
      await wp.sim(tab === 'cars' ? 3 : 0.3);
      await page2(wp, f(i + '-' + tab));
    }
    // the paint's other car asked for, and the team's garage (three cars in it)
    await wp.run(() => {
      const t = GAME.team;
      t.garage = ['muscle', 'tourer', 'arrow'].map(k => ({ type: k, up: { engine: 1, aero: 0, chassis: 2 } }));
      document.querySelector('#paddock .turn [data-seat="1"]').click();
    });
    await wp.sim(1);
    await page2(wp, f('4b-car2'));
    await wp.run(() => {
      document.querySelector('#paddock [data-act=half][data-k=garage]').click();
      PADDOCK.draw();
    });
    await wp.sim(0.3);
    await page2(wp, f('4c-garage'));
    await wp.boot({ query: '?seed=9&mins=20&t=200&cam=tv&hud=1&hour=15&weather=fair' });
    await wp.run(() => RACE.alarm(ACTION.R, null, 300));
    await wp.sim(3);
    await page2(wp, f('5-race'));
  });
/* the start lights in the HUD (… -g "start lights"): three of five lit, all out as the cars go, green at a rolling start; a desktop and a telephone */
for (const [name, w, h] of [
  ['start lights desktop', 1280, 720],
  ['start lights phone', 412, 915],
])
  test(name, async ({ wp }) => {
    test.setTimeout(300000);
    await wp.page.setViewportSize({ width: w, height: h });
    fs.mkdirSync('review', { recursive: true });
    const f = n => `review/${name.replace(/ /g, '-')}-${n}.jpg`;
    await wp.boot({ query: '?seed=7&mins=30&cam=tv&hud=1&start=standing&hour=13&weather=fair' });
    const go = await wp.run(() => ACTION.R.go - ACTION.R.t);
    await wp.sim(go - 3.5);
    await page2(wp, f('1-three'));
    await wp.sim(4);
    await page2(wp, f('2-out'));
    await wp.boot({ query: '?seed=7&mins=30&cam=tv&hud=1&start=rolling&hour=13&weather=fair' });
    for (let i = 0; i < 240 && (await wp.run(() => ACTION.R.flag)) === 'grid'; i++) await wp.sim(0.5);
    await wp.sim(0.4);
    await page2(wp, f('3-green'));
  });
/* the wipe between two places (… -g wipe): shutting, frame by frame in real time, at a desktop's size and a telephone's */
for (const [name, w, h] of [
  ['wipe desktop', 1280, 720],
  ['wipe phone', 412, 915],
])
  test(name, async ({ wp }) => {
    await wp.page.setViewportSize({ width: w, height: h });
    fs.mkdirSync('review', { recursive: true });
    await wp.boot({ query: '?seed=9&mins=20&t=200&cam=tv&hud=1&hour=15&weather=fair' });
    await wp.sim(2);
    await wp.run(() => {
      document.getElementById('wipe').style.display = '';
      __t.render();
    });
    const at = async (file, ms) => {
      await wp.run(t => {
        for (const a of document.getAnimations())
          if (a.transitionProperty) {
            a.pause();
            a.currentTime = t;
          }
      }, ms);
      await wp.page.screenshot({ path: `review/${name.replace(/ /g, '-')}-${file}.jpg`, type: 'jpeg', quality: 88 });
    }; // the transitions held still, each frame at its time
    await wp.run(() => {
      WIPE.close(
        { mode: 'race', event: { name: 'Tregen Raceway', mins: 360, n: 24, track: { biome: 'desert' } } },
        () => {}
      );
      for (const a of document.getAnimations()) a.pause();
    });
    for (const ms of [150, 260, 340, 420, 1100]) await at('shut-' + ms, ms);
    await wp.run(() => {
      for (const a of document.getAnimations()) if (a.transitionProperty) a.finish();
      const e = document.getElementById('wipe');
      e.className = '';
      document.documentElement.classList.add('wiping');
      WIPE.open();
      for (const a of document.getAnimations()) a.pause();
    });
    for (const ms of [120, 260, 380, 560]) await at('open-' + ms, ms);
  });
/* the browser's settings and the save (… -g "settings|glow"): the drawer, the series panel's save, the question, the QR code */
for (const [name, w, h] of [
  ['settings desktop', 1280, 720],
  ['settings phone', 412, 915],
])
  test(name, async ({ wp }) => {
    await wp.page.setViewportSize({ width: w, height: h });
    fs.mkdirSync('review', { recursive: true });
    const f = n => `review/${name.replace(/ /g, '-')}-${n}.jpg`;
    await wp.boot({ we: false, query: '?hour=15&weather=fair&cfg' });
    await wp.sim(1);
    await page2(wp, f('1-base'));
    await wp.run(() => document.getElementById('cfgGear').click());
    await wp.page.waitForTimeout(400);
    await page2(wp, f('2-drawer'));
    await wp.run(() => {
      document.getElementById('cfgGear').click();
      document.querySelector('#paddock [data-act=tab][data-tab=series]').click();
      const b = document.querySelector('#paddock .pad .body');
      b.scrollTop = b.scrollHeight;
    });
    await wp.page.waitForTimeout(400);
    await page2(wp, f('3-series'));
    await wp.run(() => {
      const c = GAME.exportCode();
      SAVEIO.offer(c);
    });
    await page2(wp, f('4-ask'));
    await wp.run(async () => {
      document.querySelector('#ask [data-a=no]').click();
      await SAVEIO.qr();
    });
    await page2(wp, f('5-qr'));
  });
for (const [name, q] of [
  ['glow front', '?seed=1&weather=clear&hour=22.5&cam=at&s=-24&d=13&el=5&az=8'],
  ['glow side', '?seed=1&weather=clear&hour=22.5&cam=at&s=-24&d=12&el=6&az=38'],
])
  test(name, async ({ wp }) => {
    await wp.boot({ query: q });
    await wp.sim(0.5);
    fs.mkdirSync('review', { recursive: true });
    await wp.shot(`review/${name.replace(/ /g, '-')}.jpg`);
  });
/* the drivers' labels and the three cameras (… -g labels): a career race so the teams have names */
for (const [name, cam, w, h] of [
  ['labels tv', 'tv', 1920, 1080],
  ['labels heli', 'heli', 1920, 1080],
  ['labels over', 'over', 1920, 1080],
  ['labels phone', 'tv', 412, 915],
])
  test(name, async ({ wp }) => {
    test.setTimeout(600000);
    await wp.page.setViewportSize({ width: w, height: h });
    fs.mkdirSync('review', { recursive: true });
    await wp.boot({ query: `?race=1&mins=20&cam=${cam}&hud=1&hour=15&weather=fair` });
    await wp.run(() => {
      const R = ACTION.R;
      for (let i = 0; i < 2600; i++) RACE.step(R);
    });
    await wp.sim(1.5);
    for (let i = 0; i < (cam === 'over' ? 1 : 3); i++) {
      if (cam !== 'over') {
        for (let k = 0; k < 40 && !(await wp.run(() => document.querySelectorAll('#tags .dl:not(.off)').length)); k++)
          await wp.sim(0.5);
      }
      await page2(wp, `review/${name.replace(/ /g, '-')}-${i + 1}.jpg`);
      await wp.sim(cam === 'heli' ? 9 : 7);
    }
  });
/* the labels in one shot over time (… -g "labels follow"): the box stands, the line follows the car */
for (const cam of ['heli', 'tv'])
  test('labels follow ' + cam, async ({ wp }) => {
    test.setTimeout(600000);
    await wp.page.setViewportSize({ width: 1600, height: 900 });
    fs.mkdirSync('review', { recursive: true });
    await wp.boot({ query: `?race=1&mins=20&cam=${cam}&hud=1&hour=15&weather=fair` });
    await wp.run(() => {
      const R = ACTION.R;
      for (let i = 0; i < 2600; i++) RACE.step(R);
    });
    await wp.sim(1.5);
    for (let k = 0; k < 40 && (await wp.run(() => document.querySelectorAll('#tags .dl:not(.off)').length)) < 2; k++)
      await wp.sim(0.5);
    await wp.run(() => {
      CAMS.shot.T = 999;
    });
    for (let i = 0; i < 3; i++) {
      await page2(wp, `review/labels-follow-${cam}-${i + 1}.jpg`);
      await wp.sim(1.6);
    }
  });
/* after the flag the cars park at their garages (… -g parked) */
test('parked', async ({ wp }) => {
  test.setTimeout(600000);
  fs.mkdirSync('review', { recursive: true });
  await wp.boot({ query: '?race=1&mins=4&cam=at&s=-40&d=150&el=30&az=250&hour=15&weather=fair' });
  await wp.run(() => {
    const R = ACTION.R;
    for (let i = 0; i < 300000 && !R.over; i++) RACE.step(R);
    for (let i = 0; i < Math.round((R.T.lap * 2.6) / RACE.dt); i++) RACE.step(R);
  });
  await wp.sim(1);
  for (const [i, az, d, el] of [
    [1, 80, 45, 22],
    [2, 100, 70, 26],
    [3, 60, 30, 16],
  ]) {
    await wp.run(
      ([az, d, el]) => {
        VIEW.az = az * DEG;
        CFG.dist = d;
        CFG.el = el;
      },
      [az, d, el]
    );
    await wp.sim(0.2);
    await wp.shot(`review/parked-${i}.jpg`);
  }
});
/* a pit stop close up (… -g "pit stop"): the crew run out, round the car and back — legs and arms swing, the body dips at each step */
test('pit stop', async ({ wp }) => {
  test.setTimeout(600000);
  fs.mkdirSync('review', { recursive: true });
  await wp.boot({ query: '?seed=5&len=3&mins=30&hour=14&weather=fair&cam=at&d=20&el=30&dof=0&t=100' });
  const got = await wp.run(() => {
    const R = ACTION.R,
      P = R.T.pit,
      c = R.cars[4];
    window.__pc = c;
    for (let i = 0; i < 40000; i++) {
      RACE.step(R);
      if (c.mode === 'race' && c.ss > P.a0 - 200 && c.ss < P.a0 - 120) {
        c.call = { why: ['tyres'], tyre: 'M', fuel: 40, swap: true, slip: false, hold: 24 };
        break;
      }
    }
    for (let i = 0; i < 40000 && c.mode !== 'pit'; i++) RACE.step(R);
    return c.mode;
  });
  if (got !== 'pit') throw new Error('the car did not come in: ' + got);
  /* the camera put after placeCamera, whoever calls it (the frame drawn calls it too) */
  await wp.run(() => {
    const pc = placeCamera,
      V = new V3(),
      E = new V3();
    placeCamera = dt => {
      pc(dt);
      const R = ACTION.R,
        T = R.T,
        P = T.pit,
        c = __pc,
        b = RACE.box(R, c),
        i = MAP.si(T, b),
        o0 = P.side * (T.w[i] / 2 + 16);
      pt(b, o0 + 1.2 * P.side, 0.7, V);
      pt(b - 7, o0 - 7 * P.side, 4.5, E);
      camera.position.copy(E);
      camera.lookAt(V);
      camera.fov = 42;
      camera.near = 0.3;
      camera.updateProjectionMatrix();
    };
  });
  const look = () => wp.run(() => [__pc.pit, __pc.stop ? +__pc.stop.toFixed(1) : 0]);
  for (let k = 0; k < 240 && !(await wp.run(() => __pc.pit === 1)); k++) await wp.sim(0.1);
  let n = 0;
  for (const dt of [0.1, 2.6, 0.25, 0.25, 0.25, 0.25, 6, 0.3, 0.3, 9, 0.3, 0.3]) {
    await wp.sim(dt);
    const st = await look();
    await page2(wp, `review/pitstop-${++n}.jpg`);
    console.log(n, JSON.stringify(st));
  }
});
/* the cars at night (… -g "night cars"): one car followed from beside as it brakes from speed — its discs glow, its pipes pop, its numbers
   are lit and the panel behind its windscreen shows its place; then the same at dusk */
for (const [name, hour] of [
  ['night cars', 22.5],
  ['dusk cars', 20],
])
  test(name, async ({ wp }) => {
    test.setTimeout(600000);
    fs.mkdirSync('review', { recursive: true });
    const f = n => `review/${name.replace(/ /g, '-')}-${n}.jpg`;
    await wp.boot({ query: `?career=1&race=1&hour=${hour}&weather=clear&cam=at&d=20&el=30&dof=0` });
    await wp.sim(40); /* a career's race: its drivers have names (the panel shows them) */
    /* the camera and what it looks at in the car's own frame (x ahead, y up, z to its right); 'pan' the position's panel */
    await wp.run(() => {
      window.__pc = ACTION.R.cars[3];
      const pc = placeCamera,
        V = new V3(),
        W = (v, p, o) =>
          o.set(
            v.x + Math.cos(v.a) * p[0] - Math.sin(v.a) * p[2],
            v.y + p[1],
            v.z + Math.sin(v.a) * p[0] + Math.cos(v.a) * p[2]
          );
      placeCamera = dt => {
        pc(dt);
        const v = CARS.list[__pc.i],
          P = CARS.type(v.type).pan,
          [e, t] = window.__view.map(q => (q === 'pan' ? P : q));
        W(v, e === P ? [P[0] + 1.3, P[1] + 0.2, P[2]] : e, camera.position);
        W(v, t, V);
        camera.lookAt(V);
        camera.fov = 44;
        camera.near = 0.1;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        CARS.update(camera.position, innerHeight / (2 * Math.tan(22 * DEG)));
      };
    }); // the grains for this camera (placeCamera chose them for its own)
    let n = 0;
    for (const view of [
      [
        [1.2, 1.1, 5.2],
        [-0.4, 0.45, 0],
      ],
      [
        [-6.5, 1.2, -2.2],
        [-1.6, 0.4, 0],
      ],
      [
        [7, 1.3, 2.5],
        [0, 0.6, 0],
      ],
      ['pan', 'pan'],
    ]) {
      await wp.run(v => {
        window.__view = v;
      }, view);
      for (let k = 0; k < 600 && !(await wp.run(() => __pc.mode === 'race' && __pc.ax < -12 && __pc.v > 40)); k++)
        await wp.sim(0.05);
      /* behind: a pop just made (ACTION.pop, as a lift makes one), or one would be caught only by luck */
      for (const dt of [0.05, 0.35, 0.6, 1.2]) {
        await wp.sim(dt);
        if (view[0][0] < -3) {
          await wp.run(() => ACTION.pop(CARS.list[__pc.i]));
          await wp.sim(0.03);
        }
        await page2(wp, f(++n));
        console.log(
          n,
          JSON.stringify(
            await wp.run(() => ({
              v: +__pc.v.toFixed(1),
              ax: +__pc.ax.toFixed(1),
              pos: __pc.pos,
              heat: CARS.list[__pc.i].heat.map(h => +h.toFixed(2)),
              tag: [...CARS.tagTex().image.data.slice(__pc.i * 4, __pc.i * 4 + 4)],
            }))
          )
        );
      }
      await wp.sim(4);
    }
  });

/* the cars by day (… -g "dirt cars"): one car followed close — clean, after 150 km, after 600 km, its nose new after a repair — in the desert
   and in the rain on a city's streets (km driven are worked out by SIM.soil at once: the screen does not wait hours) */
for (const [name, q] of [
  ['dirt desert', '?seed=31&biome=desert&hour=13&weather=clear'],
  ['dirt rain', '?seed=12&biome=city&hour=13&weather=rain'],
])
  test(name, async ({ wp }) => {
    test.setTimeout(600000);
    fs.mkdirSync('review', { recursive: true });
    const f = n => `review/${name.replace(/ /g, '-')}-${n}.jpg`;
    await wp.boot({ query: q + '&cam=at&d=20&el=30&dof=0' });
    await wp.sim(30);
    await wp.run(() => {
      window.__pc = ACTION.R.cars[3];
      const pc = placeCamera,
        V = new V3(),
        W = (v, p, o) =>
          o.set(
            v.x + Math.cos(v.a) * p[0] - Math.sin(v.a) * p[2],
            v.y + p[1],
            v.z + Math.sin(v.a) * p[0] + Math.cos(v.a) * p[2]
          );
      placeCamera = dt => {
        pc(dt);
        const v = CARS.list[__pc.i];
        W(v, window.__view[0], camera.position);
        W(v, window.__view[1], V);
        camera.lookAt(V);
        camera.fov = 40;
        camera.near = 0.1;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        CARS.update(camera.position, innerHeight / (2 * Math.tan(20 * DEG)));
      };
    });
    let n = 0;
    for (const [km, fix] of [[0], [150], [600], [600, true]]) {
      await wp.run(
        ([km, fix]) => {
          const R = ACTION.R,
            c = __pc;
          if (!fix) {
            c.dirt = SIM.clean();
            for (let k = 0; k < km; k++) SIM.soil(R, c, 1000, 18);
          } else {
            c.off = 0b0010;
            c.call = { fuel: 0 };
            SIM.serve(R, c);
          }
        },
        [km, fix]
      );
      for (const view of [
        [
          [3.2, 1.3, 4.2],
          [0.2, 0.45, 0],
        ],
        [
          [-5.5, 1.6, -2.4],
          [-1.2, 0.5, 0],
        ],
        [
          [5.8, 0.9, -0.6],
          [0, 0.45, 0],
        ],
      ]) {
        await wp.run(v => {
          window.__view = v;
        }, view);
        await wp.sim(0.05);
        await page2(wp, f(++n));
      }
      console.log(km, fix || '', JSON.stringify(await wp.run(() => __pc.dirt.map(q => q.map(v => +v.toFixed(2))))));
    }
  });

/* the paint's other car and the team's garage (the user, 2026-12-08; … -g showcase): car 1 before its garage, car 2 asked for — car 1 off down
   the lane, car 2 in its place — and the cars' half with two cars kept in the garage → review/showcase-N.jpg */
test('showcase', async ({ wp }) => {
  test.setTimeout(600000);
  fs.mkdirSync('review', { recursive: true });
  await wp.page.setViewportSize({ width: 1440, height: 810 });
  let n = 0;
  const shot = async () => page2(wp, `review/showcase-${n++}.jpg`);
  await wp.boot({ query: '?hour=13&weather=fair' });
  await wp.sim(2);
  await wp.run(() => {
    const t = GAME.team;
    t.money = 4e6;
    t.cars[1] = { type: 'wedge', up: { engine: 2, aero: 1, chassis: 0 } };
    t.garage = [
      { type: 'muscle', up: { engine: 1, aero: 0, chassis: 2 } },
      { type: 'tourer', up: { engine: 0, aero: 0, chassis: 0 } },
    ];
    document.querySelector('#paddock [data-act=tab][data-tab=cars]').click();
    PADDOCK.draw();
  });
  await wp.sim(1.5);
  await shot();
  await wp.run(() => document.querySelector('#paddock .turn [data-seat="1"]').click());
  await wp.sim(1.6);
  await shot();
  for (let k = 0; k < 30; k++) {
    await wp.sim(1);
    if (
      await wp.run(() => {
        const c = ACTION.shown(ACTION.R);
        return !!(c && c.call && c.call.show && c.pit === 3);
      })
    )
      break;
  }
  await wp.sim(0.5);
  await shot();
  await wp.run(() => {
    document.querySelector('#paddock [data-act=half][data-k=cars]').click();
    PADDOCK.draw();
  });
  await wp.sim(0.4);
  await shot();
  await wp.run(() => {
    const t = GAME.team;
    for (const k of ['box', 'fastback', 'chisel', 'arrow'])
      t.garage.push({ type: k, up: { engine: 3, aero: 2, chassis: 1 } });
    document.querySelector('#paddock [data-act=half][data-k=garage]').click();
    PADDOCK.draw();
  });
  await wp.sim(0.4);
  await shot();
  // between races (the panel as the paddock of a race draws it): the garage under the two seats, six cars in it
  await wp.run(() => {
    const t = GAME.team;
    t.garage = ['muscle', 'tourer', 'box', 'fastback', 'chisel', 'arrow'].map(k => ({
      type: k,
      up: { engine: 1, aero: 0, chassis: 2 },
    }));
    GAME.mode = 'race';
    PADDOCK.tab = 'cars';
    PADDOCK.half = 'paint';
    PADDOCK.draw();
  });
  await wp.sim(0.3);
  await shot();
  await wp.run(() => {
    PADDOCK.half = 'garage';
    PADDOCK.draw();
  });
  await wp.sim(0.3);
  await shot();
  console.log(
    'between races',
    await wp.run(() => {
      const b = document.querySelector('#paddock .body.garage'),
        p = document.querySelector('#paddock .pad');
      return [b.scrollHeight, b.clientHeight, p.getBoundingClientRect().bottom, innerHeight];
    })
  );
});

/* the teams' gambles on the weather (the user, 2026-12-08): the moment and the radio as one begins and as it pays or not, the rival's on our pit
   wall too; wide and on a telephone → review/gamble-N.jpg */
test('gamble', async ({ wp }) => {
  test.setTimeout(900000);
  fs.mkdirSync('review', { recursive: true });
  let n = 0;
  for (const [w, h] of [
    [1440, 810],
    [390, 844],
  ]) {
    await wp.page.setViewportSize({ width: w, height: h });
    await wp.boot({ query: '?seed=21&mins=40&weather=rain&hour=14&cam=tv&hud=1&fresh' });
    await wp.sim(0.5);
    await wp.run(() => {
      const R = ACTION.R;
      R.w.plan = [
        [0, 'rain'],
        [300, 'fair'],
        [900, 'rain'],
        [1500, 'fair'],
      ];
      R.cars.forEach(c => {
        if (c.mine) c.kit.strat = 0.95;
        else c.kit.bet = [1, -1, 0][c.team % 3];
      });
    });
    for (const k of ['bet', 'betWon|betLost', 'bet|betWon|betLost|mine']) {
      const ok = await wp.run(k => {
        const R = ACTION.R,
          K = k.split('|'),
          me = K.includes('mine');
        let m = null;
        for (let i = 0; i < 60000 && !m && !R.over; i++) {
          RACE.step(R);
          if (i % 12 === 11) {
            MOMENTS.scan(R, 0.48);
            m =
              R.mo.list.find(x => K.includes(x.k) && x.t > R.t - 1 && (!me || x.cars.some(j => R.cars[j].mine))) ||
              null;
          }
        }
        window.__m = m;
        if (m) {
          const c = R.cars[m.cars[0]];
          HUD.rival = c.mine ? null : { id: c.tid, name: 'Kasdrell Racing' };
        }
        return m && m.text;
      }, k);
      console.log(k, ok);
      if (!ok) continue;
      await wp.sim(0.6);
      await wp.run(() => {
        HUD.seen.delete(__m);
        __m.until = ACTION.R.t + 12;
      });
      await wp.sim(1.5);
      await page2(wp, `review/gamble-${n++}.jpg`);
    }
  }
});

/* the gear, the revs and the speed over our cars, behind our car (the user, 2026-12-09): on a straight, braking, wide and on a telephone
   → review/tele-N.jpg */
test('tele', async ({ wp }) => {
  test.setTimeout(600000);
  fs.mkdirSync('review', { recursive: true });
  let n = 0;
  for (const [w, h] of [
    [1440, 810],
    [390, 844],
  ]) {
    await wp.page.setViewportSize({ width: w, height: h });
    await wp.boot({ query: '?seed=3&mins=12&t=70&cam=car&hud=1&hour=14&weather=fair' });
    await wp.sim(1);
    for (const want of ['fast', 'brake']) {
      await wp.run(want => {
        for (let i = 0; i < 3000; i++) {
          step(1 / 30);
          const v = CAMS.shot.v;
          if (want === 'fast' ? v.rpm > 0.93 && v.gear >= 4 : v.c.brk && v.gear >= 2 && v.rpm > 0.6) break;
        }
      }, want);
      await wp.sim(0.1);
      await page2(wp, `review/tele-${n++}.jpg`);
    }
  }
});

/* the escape road (the user, 2026-12-09): our car sent straight on at a chicane with one, from behind it, at its blocks → review/escape-N.jpg */
test('escape', async ({ wp }) => {
  test.setTimeout(600000);
  fs.mkdirSync('review', { recursive: true });
  await wp.page.setViewportSize({ width: 1280, height: 720 });
  await wp.boot({ query: '?seed=3&mins=20&t=200&cam=car&hud=1&labels=0&hour=13&weather=clear' });
  await wp.sim(0.5);
  const at = await wp.run(() => {
    const R = ACTION.R,
      T = R.T,
      E = T.esc.find(e => e.bol.length) || T.esc[0],
      c = ACTION.shown(R) || R.cars.find(q => q.mine),
      g = T.esc.indexOf(E),
      C = T.corners[E.c];
    for (let i = 0; i < 40000; i++) {
      RACE.step(R);
      const d = RACE.ahead(T, c.k, E.i0) * T.ds;
      if (c.mode === 'race' && d > 150 && d < 400 && !c.err) {
        c.seen = -1;
        c.err = { k: 'esc', e: g, ia: C.i0, i1: (C.i0 + 8) % T.N, t: R.t + 60, out: 1, q: 0.5 };
        break;
      }
    }
    for (let i = 0; i < 20000 && c.mode !== 'esc'; i++) RACE.step(R);
    return c.mode;
  });
  let n = 0;
  for (const k of [1.2, 2.5, 2.5]) {
    await wp.sim(k);
    await page2(wp, `review/escape-${n++}.jpg`);
  }
  console.log('mode', at);
});

/* an eight on the HUD's map (… -g "eight map"): the bridge drawn over the road under it, on a desktop's map and a telephone's (upright, sideways),
   plain and with a local yellow on the lower road and on the upper one; the full map and the crossing ×4 → review/eight-map-<DO>.png */
test('eight map', async ({ wp }) => {
  test.setTimeout(600000);
  await wp.page.setViewportSize({ width: 1440, height: 810 });
  fs.mkdirSync('review', { recursive: true });
  const rows = [],
    real = [];
  for (const seed of (process.env.SHOT || '286|61|212|405|891').split('|')) {
    await wp.boot({ query: `?seed=${seed}&mins=20&t=200&cam=tv&hour=13&weather=clear&hud=1&labels=0&q=low&fresh` });
    await wp.sim(0.5);
    if (!real.length)
      for (const under of [false, true]) {
        // the map as it is on the screen, over the picture: the first circuit, plain and with a yellow under the bridge
        const r = await wp.run(under => {
          const R = ACTION.R,
            T = R.T,
            X = T.cross,
            P = MARSH.posts,
            L = T.L;
          MARSH.think = () => {};
          P.forEach(q => {
            q.y = 0;
          });
          if (under) {
            const s = X.lo * T.ds;
            let k = 0,
              best = 1e9;
            P.forEach((q, j) => {
              const d = (((s - q.s) % L) + L) % L;
              if (d > 15 && d < best) {
                best = d;
                k = j;
              }
            });
            P[k].y = 1;
            P[k].at = ((((s - P[k].s) % L) + L) % L) + 20;
            P[(k - 1 + P.length) % P.length].y = 2;
          }
          HUD.map(R);
          __t.render();
          const b = HUD.mapC.getBoundingClientRect();
          return { x: b.x, y: b.y, width: b.width, height: b.height };
        }, under);
        real.push('data:image/png;base64,' + (await wp.page.screenshot({ clip: r })).toString('base64'));
      }
    rows.push(
      await wp.run(seed => {
        const R = ACTION.R,
          T = R.T,
          X = T.cross,
          C = HUD.mapC,
          P = MARSH.posts,
          L = T.L,
          TL = 240,
          out = document.createElement('canvas'),
          o = out.getContext('2d');
        const yellow = i => {
          P.forEach(q => {
            q.y = 0;
          });
          if (i < 0) return;
          const s = i * T.ds,
            k = P.reduce((b, q, j) => {
              const d = (((s - q.s) % L) + L) % L;
              return d > 15 && (b < 0 || d < (((s - P[b].s) % L) + L) % L) ? j : b;
            }, -1),
            q = P[k];
          q.y = 1;
          q.at = ((((s - q.s) % L) + L) % L) + 20;
          P[(k - 1 + P.length) % P.length].y = 2;
        };
        const draw = (w, h, px, i) => {
          Object.defineProperty(window, 'devicePixelRatio', { value: px, configurable: true });
          C.style.width = w + 'px';
          C.style.height = h + 'px';
          yellow(i);
          HUD.lap = null;
          HUD.map(R);
          return HUD.lap;
        };
        out.width = 250 + 6 * (TL + 8) + 8;
        out.height = TL + 30;
        o.fillStyle = '#1b1f26';
        o.fillRect(0, 0, out.width, out.height);
        o.imageSmoothingEnabled = false;
        o.font = '13px sans-serif';
        const put = (x, label, crop) => {
          o.fillStyle = '#0b0e13';
          o.fillRect(x, 24, crop ? TL : 250, crop ? TL : 200);
          if (crop) {
            const M = HUD.lap,
              cx = X.x * M.k + M.ox,
              cz = X.z * M.k + M.oz,
              r = crop;
            o.drawImage(C, cx - r, cz - r, 2 * r, 2 * r, x, 24, TL, TL);
          } else o.drawImage(C, x, 24);
          o.fillStyle = '#cfd6de';
          o.fillText(label, x + 2, 16);
        };
        draw(250, 200, 1, -1);
        put(4, `seed ${seed} · ${T.L.toFixed(0)} m · ${((X.ang * 180) / Math.PI).toFixed(0)}° · ${R.flag}`);
        const cases = [
          [250, 200, 1, -1, 'desktop'],
          [250, 200, 1, X.lo, 'desktop, yellow under'],
          [250, 200, 1, X.up, 'desktop, yellow over'],
          [176, 150, 2, -1, 'phone'],
          [150, 104, 2, -1, 'phone sideways'],
          [150, 104, 2, X.lo, 'sideways, yellow under'],
        ];
        cases.forEach(([w, h, px, i, label], n) => {
          draw(w, h, px, i);
          put(262 + n * (TL + 8), label, 30 * px);
        });
        return out.toDataURL('image/png');
      }, seed)
    );
  }
  const sheet = await wp.run(
    async ([rows, real]) => {
      const load = u =>
          new Promise(r => {
            const i = new Image();
            i.onload = () => r(i);
            i.src = u;
          }),
        im = await Promise.all(rows.map(load)),
        re = await Promise.all(real.map(load)),
        c = document.createElement('canvas');
      c.width = im[0].width;
      c.height = im.reduce((a, i) => a + i.height, 0) + 3 * re[0].height + 8;
      const g = c.getContext('2d');
      g.fillStyle = '#1b1f26';
      g.fillRect(0, 0, c.width, c.height);
      let y = 0;
      for (const i of im) {
        g.drawImage(i, 0, y);
        y += i.height;
      }
      g.imageSmoothingEnabled = false;
      re.forEach((i, n) => g.drawImage(i, 4 + n * (3 * i.width + 8), y + 4, 3 * i.width, 3 * i.height));
      return c.toDataURL('image/png');
    },
    [rows, real]
  );
  fs.writeFileSync(`review/eight-map-${process.env.DO || 'x'}.png`, Buffer.from(sheet.split(',')[1], 'base64'));
});

/* the README's screenshots (… -g readme; DO='race|night' takes some): docs/screens/, 1920 × 1080 on the high preset at full resolution (q=high&res=1), the HUD over the picture as a player sees it */
test('readme', async ({ wp }) => {
  test.setTimeout(1800000);
  fs.mkdirSync('docs/screens', { recursive: true });
  await wp.page.setViewportSize({ width: 1920, height: 1080 });
  const want = k => !process.env.DO || process.env.DO.split('|').some(d => k.includes(d)),
    jpg = async k => {
      await wp.run(() => __t.render());
      await wp.page.screenshot({ path: `docs/screens/${k}.jpg`, type: 'jpeg', quality: 86 });
    };
  /* a camera held in a car's own frame (x ahead, y up, z to its right): eye and aim; the car the one racing with another close behind it */
  const chase = (eye, aim, fov) =>
    wp.run(
      ([eye, aim, fov]) => {
        const R = ACTION.R;
        let c = null;
        for (const a of R.cars)
          if (
            a.mode === 'race' &&
            R.cars.some(
              b =>
                b !== a && b.mode === 'race' && Math.abs(RACE.apart(R.T, a.s, b.s) + 9) < 7 && Math.abs(a.o - b.o) < 3
            )
          ) {
            c = a;
            break;
          }
        window.__pc = c || R.cars.find(a => a.mode === 'race');
        const pc = placeCamera,
          V = new V3(),
          W = (v, p, o) =>
            o.set(
              v.x + Math.cos(v.a) * p[0] - Math.sin(v.a) * p[2],
              v.y + p[1],
              v.z + Math.sin(v.a) * p[0] + Math.cos(v.a) * p[2]
            );
        placeCamera = dt => {
          pc(dt);
          const v = CARS.list[__pc.i];
          W(v, eye, camera.position);
          W(v, aim, V);
          camera.lookAt(V);
          camera.fov = fov;
          camera.near = 0.2;
          camera.updateProjectionMatrix();
          camera.updateMatrixWorld();
          CARS.update(camera.position, innerHeight / (2 * Math.tan((fov / 2) * DEG)));
          LABELS.place && LABELS.place();
        };
        return __pc.no;
      },
      [eye, aim, fov]
    );
  const pair = async () => {
    for (
      let k = 0;
      k < 400 &&
      !(await wp.run(() => {
        const R = ACTION.R,
          c = window.__pc;
        return R.cars.some(b => b !== c && b.mode === 'race' && Math.abs(RACE.apart(R.T, c.s, b.s) + 9) < 8);
      }));
      k++
    )
      await wp.sim(0.25);
  };
  if (want('1-race')) {
    await wp.boot({ query: '?seed=5&mins=20&t=260&cam=tv&hud=1&labels=0&hour=14&weather=clear&fresh&q=high&res=1' });
    await chase([-1, 3.4, 10], [-6, 0.3, 0], 50);
    await pair();
    await wp.sim(2.5);
    await jpg('1-race');
  }
  if (want('2-weather')) {
    await wp.boot({
      query: '?seed=9&mins=20&t=260&cam=tv&hud=1&labels=0&hour=15&weather=rain&wet=1&dof=0&fresh&q=high&res=1',
    });
    await chase([-1, 3, 9], [-6, 0.4, 0], 50);
    await pair();
    await wp.sim(2.5);
    await jpg('2-weather');
  }
  if (want('6-night')) {
    await wp.boot({ query: '?seed=2&mins=20&t=300&cam=tv&hud=1&labels=0&hour=22.5&weather=clear&fresh&q=high&res=1' });
    await chase([-9, 3.2, 6.5], [-3, 0.4, 0], 44);
    await pair();
    await wp.sim(2.5);
    await jpg('6-night');
  }
  if (want('3-base') || want('4-paint')) {
    await wp.boot({ query: '?hour=15&weather=fair&q=high&res=1' });
    await wp.run(() => {
      const t = GAME.team;
      for (const k of Object.keys(HQ)) t.hq[k] = 3;
      t.build = null;
      t.money = 1250000;
      t.rep = 640;
      t.lic = 2;
      SAVE.use(localStorage);
      SAVE.write(GAME.state(), Date.now(), true);
      GAME.save = () => {};
    });
    await wp.boot({ query: '?hour=15&weather=fair&q=high&res=1' });
    await wp.sim(6);
    if (want('3-base')) await jpg('3-base');
    if (want('4-paint')) {
      await wp.run(() => {
        document.querySelector('#paddock [data-act=tab][data-tab=cars]').click();
        for (let j = 0; j < 4; j++) PADDOCK.idle();
        PADDOCK.draw();
      });
      await wp.sim(6);
      await jpg('4-paint');
    }
  }
  if (want('7-eight')) {
    await wp.boot({
      query:
        '?seed=212&mins=20&t=420&cam=at&s=470&az=-60&el=24&d=150&hud=0&labels=0&hour=17&weather=fair&fresh&q=high&res=1',
    });
    await wp.sim(1);
    await jpg('7-eight');
  }
  if (want('8-city')) {
    await wp.boot({
      query:
        '?seed=12&biome=city&mins=20&t=300&cam=at&s=300&el=30&d=260&hud=0&labels=0&hour=19.5&weather=clear&fresh&q=high&res=1',
    });
    await wp.sim(1);
    await jpg('8-city');
  }
  if (want('9-recovery')) {
    await wp.boot({
      query:
        '?seed=2&mins=30&t=30&start=standing&rec=crane2&s=548&on=rec&cam=at&az=-40&el=20&d=48&hud=0&labels=0&hour=13&weather=fair&fresh&q=high&res=1',
    });
    await wp.sim(1);
    await jpg('9-recovery');
  }
  if (want('10-wheel')) {
    await wp.boot({
      query:
        '?seed=61&mins=20&t=300&on=wheel&cam=at&el=8&d=120&hud=0&labels=0&hour=20.6&weather=clear&fresh&q=high&res=1',
    });
    await wp.sim(1);
    await jpg('10-wheel');
  }
  if (want('11-over')) {
    await wp.boot({
      query: '?seed=61&mins=20&t=400&cam=over&hud=1&labels=1&hour=19.2&weather=fair&fresh&q=high&res=1',
    });
    await wp.sim(2);
    await jpg('11-over');
  }
  if (want('5-tracks')) {
    await wp.page.setViewportSize({ width: 1560, height: 900 });
    await wp.page.goto('/tools/readme-tracks.html');
    await wp.page.waitForFunction(() => document.title === 'ready', null, { timeout: 120000 });
    await wp.page.screenshot({ path: 'docs/screens/5-tracks.png', fullPage: true });
  }
});
