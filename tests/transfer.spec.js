const { test, expect } = require('./support/harness');
/* The save out of the game and into it (js/transfer.js; the user, 2026-12-05: as Motherbase, without the cloud), the browser's settings
   (js/settings.js), the properties (project.json ↔ js/properties.js), and the lamps' glow where the lamps are. */
const ready = wp =>
  wp.page.waitForFunction(() => typeof shadersReady !== 'undefined' && shadersReady, null, {
    timeout: 180000,
    polling: 100,
  });

test('a save goes out as a code and comes back: asked first, the present career kept as a backup', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ we: false, query: '?cam=over&hour=12' });
  const a = await wp.run(() => {
    const t = GAME.team;
    t.money = 123456;
    t.name = 'Exported Racing';
    const code = GAME.exportCode();
    t.money = 5;
    t.name = 'Present Racing';
    GAME.save();
    return code;
  });
  expect(a).toMatch(/^PW1\.[A-Za-z0-9+/=]+\.[0-9a-f]{8}$/);
  const bad = await wp.run(
    c =>
      [
        SAVEIO.offer('PW1.abc'),
        SAVEIO.offer(c.slice(0, -1) + (c.endsWith('0') ? '1' : '0')),
        SAVEIO.offer('hello'),
      ].map(r => r.error),
    a
  );
  expect(bad).toEqual(['format', 'checksum', 'format']);
  const ask = await wp.run(c => {
    SAVEIO.offer(c);
    const e = document.getElementById('ask');
    return { shown: !e.hidden, text: e.textContent };
  }, a);
  expect(ask.shown).toBe(true);
  expect(ask.text).toContain('Exported Racing');
  expect(ask.text).toContain('$123,456');
  expect(
    await wp.run(() => {
      document.querySelector('#ask [data-a=no]').click();
      return [document.getElementById('ask').hidden, GAME.team.name, GAME.leaving];
    })
  ).toEqual([true, 'Present Racing', false]); // cancelled: nothing happens
  const nav = wp.page.waitForNavigation({ timeout: 120000 });
  await wp.run(c => {
    SAVEIO.offer(c);
    document.querySelector('#ask [data-a=yes]').click();
  }, a);
  await nav;
  await ready(wp);
  const b = await wp.run(() => ({
    name: GAME.team.name,
    money: GAME.team.money,
    backup: Object.keys(localStorage).filter(k => k.includes('snap.m.') && k.includes('import')).length,
    wipe: document.querySelector('#wipe .lb').textContent,
  }));
  expect(b).toEqual({ name: 'Exported Racing', money: 123456, backup: 1, wipe: 'SAVE IMPORTED' });
});

test('between races the save fits one QR code: drawn, read back from its picture, the same career', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ we: false, query: '?cam=over&hour=12' });
  const r = await wp.run(async () => {
    const q = await SAVEIO.qr();
    if (!q) return null;
    const cv = document.querySelector('#qrbox canvas'),
      px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data,
      text = QR.read(px, cv.width, cv.height);
    const long = await SAVEIO.expand(text.slice(text.indexOf('#save=') + 6)),
      back = SAVE.importCode(long, s => SIM.valid(s));
    return {
      v: q.v,
      shown: !document.getElementById('qrbox').hidden,
      url: text.startsWith(SAVEIO.URL + '#save=PW3.'),
      same: !!back.state && JSON.stringify(back.state) === JSON.stringify(SAVEIO.slim(GAME.state())),
      digits: text.length,
    };
  });
  expect(r).not.toBe(null);
  expect(r.shown).toBe(true);
  expect(r.url).toBe(true);
  expect(r.same).toBe(true);
  expect(r.v).toBeLessThanOrEqual(40);
  expect(await wp.run(async () => [await SAVEIO.expand('PW3.12345'), await SAVEIO.expand('PW1.x')])).toEqual([
    '',
    null,
  ]); // damaged; not a short code
});

test('a race under way is too much for one QR code: it says so; a finished one is left out and the paddock opens', async ({
  wp,
}) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?race=1&cam=over&hour=12&mins=4' });
  await wp.run(() => {
    const R = ACTION.R;
    for (let i = 0; i < 3000; i++) RACE.step(R);
  });
  expect(
    await wp.run(async () => [await SAVEIO.qr(), document.getElementById('toast').textContent.slice(0, 22)])
  ).toEqual([null, 'A race under way is to']);
  const s = await wp.run(() => {
    const R = ACTION.R;
    for (let i = 0; i < 60000 && !R.over; i++) RACE.step(R);
    GAME.over(R);
    const S = SAVEIO.slim(GAME.state());
    return { race: S.race, homeT: S.homeT, done: S.event.done };
  });
  expect(s).toEqual({ race: null, homeT: 0, done: true });
});

test('a scanned link and the "Save code" property are offered once the game is up', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?cam=over&hour=12' });
  const code = await wp.run(() => {
    GAME.team.name = 'Linked GT';
    const c = GAME.exportCode();
    GAME.team.name = 'Here GT';
    return c;
  });
  await wp.run(c => wallpaperPropertyListener.applyUserProperties({ savecode: { value: c } }), code);
  await wp.sim(0.6);
  expect(
    await wp.run(() => [!document.getElementById('ask').hidden, document.querySelector('#ask .nm').textContent])
  ).toEqual([true, 'Linked GT']);
  await wp.run(c => {
    document.querySelector('#ask [data-a=no]').click();
    wallpaperPropertyListener.applyUserProperties({ savecode: { value: c } });
  }, code);
  await wp.sim(0.2);
  expect(await wp.run(() => document.getElementById('ask').hidden), 'the same code is not asked about again').toBe(
    true
  );
  const short = await wp.run(async () => (await SAVEIO.short()).slice(4));
  await wp.boot({ query: '?cam=over&hour=12&gl=webgl2&hud=0&scan#save=PW3.' + short });
  await wp.sim(0.6); // (another address: a change of the #fragment alone loads nothing)
  console.log(
    'DEBUG',
    JSON.stringify(
      await wp.run(() => ({
        T,
        splash: splash === null ? 'null' : typeof splash,
        link: !!SAVEIO.link,
        ready: shadersReady,
      }))
    )
  );
  await wp.page.waitForFunction(() => document.getElementById('ask') || document.getElementById('toast'), null, {
    timeout: 10000,
    polling: 100,
  }); // (the short code is unpacked by a stream: it takes a moment)
  expect(
    await wp.run(() => [
      !!document.getElementById('ask') && !document.getElementById('ask').hidden,
      location.hash,
      (document.getElementById('toast') || {}).textContent || '',
    ])
  ).toEqual([true, '', '']); // taken out of the address at once
});

const acts = wp =>
  wp.run(() => {
    document.querySelector('#paddock [data-act=tab][data-tab=series]').click();
    return [...document.querySelectorAll('#paddock .io [data-act=io]')].map(b => b.dataset.k);
  });
test('the paddock has the save: in Wallpaper Engine the clipboard and the QR code', async ({ wp }) => {
  await wp.boot({ query: '?cam=over&hour=12' });
  expect(await acts(wp)).toEqual(['savecopy', 'saveqr']);
});
test('the paddock has the save: in a browser files and pasting too', async ({ wp }) => {
  await wp.boot({ we: false, query: '?cam=over&hour=12' });
  expect(await acts(wp)).toEqual(['savefile', 'loadfile', 'savecopy', 'loadpaste', 'saveqr', 'loadqr']);
});

test('project.json and js/properties.js agree; every property is handled by the listener', async ({ wp }) => {
  await wp.boot({ query: '?cam=over&hour=12' });
  const r = await wp.run(async () => {
    const pj = await (await fetch('project.json')).json(),
      src = window.wallpaperPropertyListener.applyUserProperties.toString(),
      P = pj.general.properties;
    return {
      same: JSON.stringify(P) === JSON.stringify(WE_PROPERTIES),
      unhandled: Object.keys(P).filter(k => k !== 'schemecolor' && !src.includes(`'${k}'`)),
      dup: Object.keys(P).filter(k => Object.keys(P).some(j => j !== k && P[j].order === P[k].order)),
    };
  });
  expect(r.same, 'run tools/gen_properties.py').toBe(true);
  expect(r.unhandled).toEqual([]);
  expect(r.dup).toEqual([]);
});

/* Wallpaper Engine gives its properties once: a page loaded again (base ↔ race, a pick, F5) got none, and the taskbar's room and the frame limit were lost (the user) */
test('the properties Wallpaper Engine gave are kept for a page loaded again; at the base the camera stays its own', async ({
  wp,
}) => {
  const q = '?len=3&elev=0.3&cx=0.4&hour=12&race=1&wecache';
  await wp.boot({ query: q });
  await wp.run(() => {
    wallpaperPropertyListener.applyUserProperties({
      taskbar: { value: 60 },
      camera: { value: 'over' },
      labels: { value: false },
      manager: { value: 'race' },
      savecode: { value: '' },
    });
    wallpaperPropertyListener.applyGeneralProperties({ fps: 30 });
  });
  await wp.boot({ query: q });
  const r = await wp.run(() => {
    const was = [CFG.cam, GAME.mode];
    CFG.cam = 'base';
    GAME.mode = 'base';
    WECACHE.apply();
    const base = CFG.cam;
    [CFG.cam, GAME.mode] = was;
    return {
      tb: CFG.tb,
      css: getComputedStyle(document.documentElement).getPropertyValue('--tb').trim(),
      cam: CFG.cam,
      labels: CFG.labels,
      manager: CFG.manager,
      fps: fpsLimit,
      we: CFG.we,
      code: 'savecode' in JSON.parse(localStorage.getItem('pw.we')),
      base,
    };
  });
  expect(r).toEqual({
    tb: 60,
    css: '60px',
    cam: 'over',
    labels: false,
    manager: 'race',
    fps: 30,
    we: true,
    code: false,
    base: 'base',
  });
  await wp.boot({ query: q.replace('&wecache', '') });
  expect(await wp.run(() => [CFG.tb, fpsLimit === (CFG.low ? 30 : 60)])).toEqual([0, true]); // under automation without ?wecache nothing is given again
});

test('in a browser the settings list every property, feed the same listener, keep what is set; the address wins', async ({
  wp,
}) => {
  await wp.boot({ we: false, query: '?cam=over&hour=12&cfg' });
  const r = await wp.run(() => {
    const ctl = k => document.querySelector(`#cfg [data-k="${k}"]`),
      keys = Object.keys(WE_PROPERTIES).filter(k => !['schemecolor', 'savecode', 'taskbar'].includes(k)),
      missing = keys.filter(k => !ctl(k));
    const m = ctl('manager');
    m.value = 'race';
    m.dispatchEvent(new Event('change'));
    const c = ctl('camera');
    c.value = 'heli';
    c.dispatchEvent(new Event('change'));
    return {
      gear: !!document.getElementById('cfgGear'),
      web: document.body.classList.contains('web'),
      we: CFG.we,
      missing,
      manager: CFG.manager,
      waitHidden: ctl('wait').closest('.cfg-row').style.display === 'none',
      hourHidden: ctl('fixedhour').closest('.cfg-row').style.display === 'none',
      kept: JSON.parse(localStorage.getItem('pw.settings.v2')).props,
      io: document.querySelectorAll('#cfg [data-io]').length,
    };
  });
  expect(r).toEqual({
    gear: true,
    web: true,
    we: false,
    missing: [],
    manager: 'race',
    waitHidden: false,
    hourHidden: true,
    kept: { manager: 'race', camera: 'heli' },
    io: 6,
  }); // only what differs from the default is kept
  await wp.boot({ we: false, query: '?cam=over&hour=12&cfg' });
  expect(await wp.run(() => [CFG.manager, CFG.cam])).toEqual(['race', 'over']); // kept; the camera the address names wins
});
/* the user, 2026-12-08: the team manager set to pick races in a browser's settings, an event picked, the tab shut for the night — one race
   run, nothing picked after it: the time away was worked out before js/settings.js had given the page its settings (the manager 'off') */
test('in a browser the time away is worked out with the settings kept: the team manager picks race after race', async ({
  wp,
}) => {
  const q = '?len=3&elev=0.3&cx=0.4&hour=12&race=1&cfg&noreload';
  await wp.boot({ we: false, query: q });
  await wp.run(() => {
    localStorage.setItem('pw.settings.v2', JSON.stringify({ props: { manager: 'race' } }));
    const S = GAME.state();
    S.at = Date.now() - 3 * 3600e3;
    GAME.leaving = true;
    SAVE.write(S, S.at);
  });
  await wp.boot({ we: false, query: q });
  const r = await wp.run(() => {
    const t = SAVE.load(Date.now(), SIM.valid).state.team;
    return { manager: CFG.manager, races: t.races, sponsors: t.sponsors.length, slots: t.slots };
  });
  expect(r.manager).toBe('race');
  expect(r.races).toBeGreaterThanOrEqual(3);
  expect(r.sponsors).toBe(
    r.slots
  ); /* picking races only it signs sponsors as they run out too (the user, 2026-12-08) */
  /* the race the team manager began while nobody looked, loaded: its cars as dirty as three hours made them, not clean (the user, 2026-12-08) */
  await wp.boot({ we: false, query: q });
  expect(await wp.run(() => [ACTION.R.t < 3 * 3600, ACTION.R.cars.every(c => c.dirt[0][0] > 0.5)])).toEqual([
    true,
    true,
  ]);
});
test('no settings drawer inside Wallpaper Engine', async ({ wp }) => {
  await wp.boot({ query: '?cam=over&hour=12&cfg' });
  expect(await wp.run(() => [!!document.getElementById('cfgGear'), document.body.classList.contains('web')])).toEqual([
    false,
    false,
  ]);
});

test('at night the lamps glow where they are: two at the front, two at the back', async ({ wp }) => {
  await wp.boot({ query: '?seed=5&len=3&hour=23&cam=tv&mins=10&t=60' });
  await wp.sim(0.5);
  const r = await wp.run(() => {
    const v = CARS.list[0];
    camera.position.set(v.x, 1e6, v.z);
    ACTION.lamps();
    const A = FX.G.A.array,
      P = ACTION.lampAt(v.type),
      ca = Math.cos(v.a),
      sa = Math.sin(v.a),
      at = j => {
        const x = A[j * 4] - v.x,
          z = A[j * 4 + 2] - v.z;
        return [+(x * ca + z * sa).toFixed(2), +(-x * sa + z * ca).toFixed(2)];
      };
    return {
      pts: [0, 1, 2, 3].map(at),
      P,
      n: FX.G.n >= CARS.list.length * 4,
      sh: CARS.sh.count === CARS.list.filter(c => !c.gone).length && CARS.shadeK.value > 0.9,
    };
  });
  expect(r.n).toBe(true);
  expect(r.sh, 'a shadow under every car, darker at night').toBe(true);
  const [f1, f2, b1, b2] = r.pts;
  expect(f1[0]).toBeCloseTo(r.P.f[0], 0);
  expect(f2[0]).toBeCloseTo(r.P.f[0], 0);
  expect(Math.abs(f1[1] - f2[1])).toBeCloseTo(2 * r.P.f[2], 0);
  expect(Math.abs(f1[1] + f2[1])).toBeLessThan(0.2); // (the body's own matrix: it leans and pitches a little)
  expect(b1[0]).toBeLessThan(-1.5);
  expect(Math.abs(b1[1] - b2[1])).toBeGreaterThan(0.6);
  expect(r.P.f[2]).toBeGreaterThan(0.5);
});

test('the import question shows a hostile save as text', async ({ wp }) => {
  await wp.boot({ we: false, query: '?cam=over&hour=12' });
  const r = await wp.run(() => {
    const S = GAME.state();
    S.team = Object.assign({}, S.team, {
      name: 'X<img src=x onerror="window.__x=1">',
      races: '<img src=x onerror="window.__x=2">',
    });
    S.event = { name: '<b>E</b>' };
    S.mode = 'race';
    SAVEIO.ask(S, 'PW1.x.00000000');
    return {
      img: document.querySelectorAll('#ask img, #ask b:not(.x)').length,
      text: document.querySelector('#ask .nm').textContent,
    };
  });
  await wp.page.waitForTimeout(200);
  expect(r.img).toBe(0);
  expect(r.text).toBe('X<img src=x onerror="window.__x=1">');
  expect(await wp.run(() => window.__x)).toBe(undefined);
});
test('settings kept by an older version lose its defaults: the team manager is the new default', async ({ wp }) => {
  await wp.boot({ we: false, query: '?hour=12&cfg' });
  await wp.run(() => {
    localStorage.removeItem('pw.settings.v2');
    localStorage.setItem('pw.settings.v1', JSON.stringify({ props: { manager: 'all', camera: 'heli', hud: true } }));
  });
  await wp.boot({ we: false, query: '?hour=12&cfg' }); // (the first load of a page clears the storage: the old settings go in between)
  expect(
    await wp.run(() => [
      CFG.manager,
      document.querySelector('#cfg [data-k="camera"]').value,
      localStorage.getItem('pw.settings.v1'),
      JSON.parse(localStorage.getItem('pw.settings.v2')).props,
    ])
  ).toEqual(['off', 'heli', null, { camera: 'heli' }]); // a choice of its own is kept, at once in the new place
  await wp.boot({ we: false, query: '?hour=12&cfg' });
  expect(await wp.run(() => document.querySelector('#cfg [data-k="camera"]').value)).toBe('heli'); // and after another load
});
