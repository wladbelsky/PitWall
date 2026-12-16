// The page comes up, draws something and logs no error (WebGL 2 on SwiftShader)
const { test, expect } = require('./support/harness');
for (const cam of ['over', 'fly', 'at', 'tv', 'heli', 'car'])
  test('the scene is drawn: ' + cam, async ({ wp }) => {
    await wp.boot({ query: `?seed=5&len=3&elev=0.6&cx=0.5&hour=14&cam=${cam}&s=600` });
    await wp.sim(1);
    const s = await wp.run(() => __t.stats());
    expect(s.spread).toBeGreaterThan(40);
    expect(s.mean[1]).toBeGreaterThan(30);
  });
const SKIES = [
  ['woods', 'storm', 15],
  ['city', 'clear', 23],
  ['coast', 'fog', 8],
  ['alpine', 'rain', 22],
  ['desert', 'drying', 18],
];
for (const [biome, weather, hour] of SKIES)
  test(`${biome}, ${weather}, ${hour}:00`, async ({ wp }) => {
    await wp.boot({ query: `?seed=9&len=2.8&elev=0.6&cx=0.5&biome=${biome}&weather=${weather}&hour=${hour}` });
    await wp.sim(1);
    expect((await wp.run(() => __t.stats())).spread).toBeGreaterThan(30);
  });
test('a wet track dries, the racing line first', async ({ wp }) => {
  await wp.boot({ query: '?seed=9&len=2.4&elev=0.3&cx=0.5&weather=rain&hour=14' });
  const r = await wp.run(() => {
    const R = ACTION.R,
      go = s => {
        for (let i = 0; i < s * 5; i++) {
          SIM.weather(R, 0.2);
          WEATHER.update(0.2);
        }
        return [WEATHER.wet, WEATHER.line];
      };
    const a = go(60);
    R.w.plan = [[0, 'clear']];
    return [a, go(150), go(900), WEATHER.kind];
  }); // the race has its own sky; what is seen follows it
  expect(r[0]).toEqual([1, 0]);
  expect(r[1][0]).toBeGreaterThan(0.4);
  expect(r[1][1]).toBeGreaterThan(0.5);
  expect(r[2]).toEqual([0, 1]);
  expect(r[3]).toBe('clear');
});
/* what the page rolled before the race was there is not seen: the page's first race and a minute and more away take the race's sky at once (the user:
   rain under "clear"); a race begun again on the screen and a short pause ease into it, as ever (the review: the sky changed in a frame) */
test("the sky is the race's from the first frame", async ({ wp }) => {
  await wp.boot({ query: '?seed=9&len=2.4&elev=0.3&cx=0.5&weather=clear&hour=14' });
  const r = await wp.run(() => {
    const look = () => {
        WEATHER.update(0.02);
        const R = ACTION.R;
        return [
          R.w.kind,
          WEATHER.kind,
          +Math.abs(WEATHER.cur.rain - WX[R.w.kind].rain).toFixed(3),
          WEATHER.mesh.visible,
        ];
      },
      storm = () => WEATHER.set('storm', true);
    storm();
    WEATHER.R = null;
    const first = look();
    storm();
    ACTION.restart();
    const again = look();
    storm();
    GAME.catchUp(4);
    const pause = look();
    storm();
    GAME.catchUp(120);
    return { first, again, pause, away: look() };
  });
  for (const x of [r.first, r.away]) {
    expect(x[0]).toBe('clear');
    expect(x[1]).toBe('clear');
    expect(x[2]).toBeLessThan(0.01);
    expect(x[3]).toBe(false);
  }
  for (const x of [r.again, r.pause]) {
    expect(x[0]).toBe('clear');
    expect(x[1]).toBe('clear');
    expect(x[2]).toBeGreaterThan(0.5);
    expect(x[3]).toBe(true);
  }
});
test('a race runs on the screen, and after its end the next one begins', async ({ wp }) => {
  await wp.boot({ query: '?seed=5&len=3&elev=0.3&cx=0.4&hour=14&cam=tv&mins=1&t=20' });
  const r = await wp.run(() => {
    const at = CARS.list.map(v => v.x);
    for (let i = 0; i < 60; i++) step(0.05);
    const moved = CARS.list.filter((v, i) => Math.abs(v.x - at[i]) > 3).length,
      R = ACTION.R;
    ACTION.rate = 8;
    for (let i = 0; i < 4000 && ACTION.R === R; i++) {
      step(0.05);
      placeCamera(0.05);
    }
    return { moved, over: R.over, next: ACTION.R !== R && ACTION.R.flag, win: R.win };
  });
  expect(r.moved).toBeGreaterThan(18);
  expect(r.over).toBe(true);
  expect(r.next).toBe('grid');
  expect(r.win).toBeGreaterThanOrEqual(0);
});
test('cars do not jump, and the camera holds on to its car — in a crash too', async ({ wp }) => {
  await wp.boot({ query: '?seed=61&len=3.4&elev=0.6&cx=0.8&biome=riviera&hour=10&cam=tv&t=60' });
  const r = await wp.run(() => {
    const c = ACTION.R.rank[4],
      P = new V3(),
      was = CARS.list.map(v => [v.x, v.z]),
      worth = CAMS.worth;
    CAMS.worth = function (v, n) {
      return v.c === c ? 99 : worth.call(this, v, n);
    };
    CAMS.shot = null;
    let shot = null,
      p0 = null,
      d0 = null,
      jerk = 0,
      jump = 0;
    for (let i = 0; i < 200; i++) {
      if (i === 10) RACE.trip(ACTION.R, c, 'spin');
      __t.sim(0.05);
      placeCamera(0);
      camera.updateMatrixWorld();
      CARS.list.forEach((v, j) => {
        jump = Math.max(jump, Math.hypot(v.x - was[j][0], v.z - was[j][1]) - v.c.v * 0.055);
        was[j] = [v.x, v.z];
      });
      const S = CAMS.shot;
      P.set(S.v.x, S.v.y + 0.6, S.v.z).project(camera);
      if (S !== shot) {
        shot = S;
        p0 = d0 = null;
      }
      const d = p0 && [P.x - p0[0], P.y - p0[1]];
      if (d && d0) jerk = Math.max(jerk, Math.hypot(d[0] - d0[0], d[1] - d0[1]));
      d0 = d;
      p0 = [P.x, P.y];
    }
    return { jerk, jump };
  });
  expect(r.jump, 'm a car moved further than its speed').toBeLessThan(1.2);
  expect(r.jerk, 'how the car jumps in the picture').toBeLessThan(0.07);
});
test('the race is kept: after a reload it goes on, and the half hour the wallpaper was off is worked out', async ({
  wp,
}) => {
  await wp.boot({ query: '?len=3&elev=0.3&cx=0.4&hour=14&cam=over&mins=90&race=1' });
  await wp.sim(2);
  const a = await wp.run(() => {
    for (let i = 0; i < 1200; i++) RACE.step(ACTION.R);
    const S = GAME.state();
    S.at -= 1800 * 1000;
    SAVE.use(localStorage);
    SAVE.write(S, Date.now(), true);
    GAME.save = () => {};
    return { seed: TRACK.seed, t: ACTION.R.t, lap: ACTION.R.first.lap };
  });
  await wp.boot({ query: '?len=3&elev=0.3&cx=0.4&hour=14&cam=over&mins=90&race=1' });
  const b = await wp.run(() => ({
    seed: TRACK.seed,
    t: ACTION.R.t,
    lap: ACTION.R.first.lap,
    away: GAME.away,
    on: ACTION.R.cars.filter(c => c.mode === 'race' || c.mode === 'pit').length,
  }));
  expect(b.seed).toBe(a.seed);
  expect(b.t).toBeGreaterThan(a.t + 1790);
  expect(b.lap).toBeGreaterThan(a.lap + 5);
  expect(b.on).toBeGreaterThan(16);
});

/* the user's telephone ran slow in the long shots: the picture gets smaller when frames run long, and comes back */
test('slow frames bring the resolution down, fast ones bring it back', async ({ wp }) => {
  await wp.boot({ query: '?seed=5&len=3&hour=14&cam=tv' });
  const r = await wp.run(() => {
    const w0 = renderer.domElement.width,
      run = (dt, s) => {
        for (let t = 0; t < s; t += dt) RES.tick(dt);
        return RES.k;
      };
    const a = run(1 / 60, 10),
      b = run(1 / 28, 12),
      w1 = renderer.domElement.width,
      c = run(1 / 60, 90),
      w2 = renderer.domElement.width;
    return { a, b, c, w0, w1, w2 };
  });
  expect(r.a).toBe(1);
  expect(r.b).toBeLessThan(0.75);
  expect(r.b).toBeGreaterThanOrEqual(0.5);
  expect(r.w1).toBeLessThan(r.w0 * 0.8);
  expect(r.c).toBe(1);
  expect(r.w2).toBe(r.w0);
});

/* but only when it is the card that is late (2026-12-16: an RTX 5080 with nothing to do was given 0.7 of its pixels, for the screen's uneven pace);
   nor is such a card given the low preset for it */
test('late frames with the card idle leave the picture whole, and bring a smaller one back', async ({ wp }) => {
  await wp.boot({ query: '?seed=5&len=3&hour=14&cam=tv&q=low' });
  const r = await wp.run(() => {
    fpsLimit = 60;
    let n = 0;
    const run = (dt, s, card, page) => {
      for (let t = 0; t < s; t += dt) {
        RES.g.push(card + (++n % 3 ? 14 : 0)); // the processor busy: most looks come late, the quick ones tell
        RES.w.push(page);
        RES.tick(dt);
      }
      return RES.k;
    };
    const idle = run(1 / 40, 15, 4, 5),
      spare = RES.spare,
      busy = run(1 / 40, 15, 24, 5),
      none = RES.spare,
      back = run(1 / 40, 40, 4.8, 5), // the way to the card and back, 4–5 ms, does not shrink with the picture
      slowPage = run(1 / 40, 5, 2, 22);
    return { idle, spare, busy, none, back, slowPage, page: RES.spare };
  });
  expect(r).toMatchObject({ idle: 1, spare: true, none: false, back: 1, slowPage: 1, page: false });
  expect(r.busy).toBeLessThan(0.8);
});

/* what is sent to the card (2026-12-16): three.js sends a buffer marked DynamicDrawUsage again in every pass whether it changed or not — 6.8 MB
   and 3.6 ms of every frame —, so nothing is marked so; the marks of two steps of one frame both get there; the houses' own copy is let go once
   the card has them, and they are still drawn */
test('only what changed is sent to the card, and the houses are kept once', async ({ wp }) => {
  await wp.boot({ query: '?seed=4&biome=city&len=3&hour=14&cam=tv&q=low' });
  const r = await wp.run(() => {
    const A = new Set(),
      H = new Set();
    scene.traverse(o => {
      if (!o.geometry) return;
      for (const k in o.geometry.attributes) A.add(o.geometry.attributes[k]);
      if (o.instanceMatrix) A.add(o.instanceMatrix);
      if (o.instanceColor) A.add(o.instanceColor);
    });
    for (const q of TOWN.cells) H.add(q.near.geometry);
    __t.render();
    const left = MARKS.pa.updateRanges.length,
      P = { x: 0, y: 0, z: 0 },
      Q = { x: 3, y: 0, z: 0 },
      lay = () => {
        for (const G of MARKS.ring) {
          G.lo = 1e9;
          G.hi = -1;
        }
        MARKS.quad(1, P, Q, 1, 0, 0);
        MARKS.flush();
      };
    lay();
    lay();
    const kept = [...H].reduce((a, g) => a + Object.values(g.attributes).reduce((b, t) => b + t.array.length, 0), 0);
    return {
      dynamic: [...A].filter(a => a.usage === THREE.DynamicDrawUsage).length,
      ranges: MARKS.pa.updateRanges.length - left,
      trims: [...H].filter(g => g.isInstancedBufferGeometry && g.instanceCount > 0).length,
      houses: [...H].reduce((a, g) => a + (g.isInstancedBufferGeometry ? 0 : g.drawRange.count), 0),
      kept,
    };
  });
  expect(r.dynamic).toBe(0);
  expect(r.ranges).toBe(2);
  expect(r.trims).toBeGreaterThan(5);
  expect(r.houses).toBeGreaterThan(100000);
  expect(r.kept).toBeLessThan(10000); // the two models of TRIM, shared
});

/* every instanced mesh draws a whole number of its instances (2026-12-11: the low preset's thinning set count undefined on what else sits in
   TERRAIN.veg — the campsites, the boats, the stands — and WebGPU drew nothing at all; WebGL 2 let it pass) */
for (const q of ['?seed=11&len=4.4&biome=woods&mins=360&cam=fly&s=900', '?seed=61&len=3.4&biome=riviera&cam=at&s=744'])
  for (const k of ['low', 'high'])
    test(`instance counts are whole: ${q.split('&')[2]} ${k}`, async ({ wp }) => {
      await wp.boot({ query: q + '&q=' + k });
      await wp.sim(1);
      expect(
        await wp.run(() => {
          const bad = [];
          scene.traverse(o => {
            if (o.isInstancedMesh && !(Number.isInteger(o.count) && o.count >= 0 && o.count <= o.instanceMatrix.count))
              bad.push(o.count);
          });
          return bad;
        })
      ).toEqual([]);
    });

/* `auto` (the user, 2026-12-11): the first guess by the card's name; a card it does not know measured in its first race — too slow, the low
   preset from then on, kept for that card; on time, the full picture kept */
test('auto quality: guessed by the card, then measured in the first race', async ({ wp }) => {
  await wp.boot({ query: '?seed=5&len=3&hour=14&cam=tv&t=150&autoq' });
  const r = await wp.run(() => {
    const names = {
      'ANGLE (Intel, Intel(R) UHD Graphics 770 (0x00004680) Direct3D11 vs_5_0 ps_5_0, D3D11)': true,
      'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)': true,
      'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11)': false,
      'ANGLE (NVIDIA, NVIDIA GeForce RTX 5080 (0x00002C02) Direct3D11 vs_5_0 ps_5_0, D3D11)': false,
      'ANGLE (NVIDIA, NVIDIA A100-SXM4-40GB Direct3D11)': false,
      'ANGLE (AMD, AMD Radeon(TM) Graphics (0x0000164E) Direct3D11)': true,
      'ANGLE (AMD, AMD Radeon 780M Graphics Direct3D11)': true,
      'ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics Direct3D11)': true,
      'ANGLE (AMD, AMD Radeon RX 7800 XT Direct3D11)': false,
      'ANGLE (AMD, Radeon RX Vega 56 Direct3D11)': false,
      'ANGLE (AMD, ANGLE Metal Renderer: AMD Radeon Pro 5600M)': false,
      'Mali-G78': true,
      'Adreno (TM) 740': true,
      'Apple M2': false,
      'Apple GPU': false,
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))': false,
    };
    const wrong = Object.keys(names).filter(n => weakGPU(n) !== names[n]);
    AUTOQ.restart = () => {
      AUTOQ.again = (AUTOQ.again || 0) + 1;
    };
    RES.auto = false;
    RES.hz = 60;
    fpsLimit = 60;
    const go = dt => {
      AUTOQ.done = false;
      AUTOQ.age = 0;
      AUTOQ.d.length = AUTOQ.k.length = 0;
      localStorage.removeItem('pw.autoq');
      for (let t = 0; t < 45; t += dt) AUTOQ.tick(dt);
      return JSON.parse(localStorage.getItem('pw.autoq'));
    };
    const fast = go(1 / 60),
      after = AUTOQ.again || 0,
      slow = go(1 / 30);
    return {
      wrong,
      low: CFG.low,
      fast: fast && fast.q,
      after,
      slow: slow && slow.q,
      again: AUTOQ.again || 0,
      gpu: slow && slow.gpu === CFG.gpu,
    };
  });
  expect(r).toEqual({ wrong: [], low: false, fast: 'high', after: 0, slow: 'low', again: 1, gpu: true });
  await wp.boot({ query: '?seed=5&len=3&hour=14&cam=tv&t=150&autoq' });
  expect(await wp.run(() => [CFG.low, CFG.autoq && CFG.autoq.q, AUTOQ.on()])).toEqual([true, 'low', false]);
});

/* stage 13: Wallpaper Engine's properties; ten minutes of a race drawn without anything piling up */
test("Wallpaper Engine's properties are obeyed", async ({ wp }) => {
  await wp.boot({ query: '?seed=5&len=3&hour=14&cam=tv&hud=1&mins=10&t=60' });
  await wp.sim(1);
  const r = await wp.run(() => {
    wallpaperPropertyListener.applyUserProperties({
      camera: { value: 'over' },
      hud: { value: false },
      manager: { value: 'off' },
      wait: { value: 200 },
      timemode: { value: 'fixed' },
      fixedhour: { value: 22 },
    });
    for (let i = 0; i < 10; i++) step(0.05);
    __t.render();
    PERF.recs.push({ frame: [], sim: [], draw: [], calls: [], tris: [], res: [], last: 0 });
    PERF.sample(100, 1, 2);
    PERF.sample(116, 1, 2);
    const p = PERF.recs.pop();
    return {
      cam: CFG.cam,
      hud: HUD.el.style.display,
      manager: CFG.manager,
      T: GAME.T(),
      hour: getNow().getHours(),
      perf: p.frame.length === 1 && p.tris[0] > 1000,
    };
  });
  expect(r).toEqual({ cam: 'over', hud: 'none', manager: 'off', T: 200, hour: 22, perf: true });
});
test('five minutes of a race, drawn: nothing piles up', async ({ wp }) => {
  // a small picture and the low preset: what is counted here does not hang on the size, and SwiftShader took 5-38 s a frame at 1280 × 720
  // (thirty frames past the time left; drawn without waiting they piled up behind the test and hung the next one's browser in CI)
  test.setTimeout(300000);
  const errs = [];
  wp.page.on('pageerror', e => errs.push(e.message));
  await wp.page.setViewportSize({ width: 480, height: 270 });
  await wp.boot({ query: '?seed=5&len=3&hour=14&cam=tv&hud=1&mins=30&t=30&q=low' });
  const r = await wp.run(() => {
    const mem = () => ({
      g: renderer.info.memory.geometries,
      t: renderer.info.memory.textures,
      n: document.querySelectorAll('*').length,
    });
    const lap = n => {
      for (let s = 0; s < n; s++) {
        for (let i = 0; i < 200; i++) step(0.05);
        __t.render();
      }
    };
    lap(20);
    const a = mem();
    lap(10);
    return { a, b: mem(), t: ACTION.R.t };
  }); // time for the director to have shown the track round once (geometries are counted when first drawn), then as much again
  expect(r.t).toBeGreaterThan(300);
  expect(r.b.g).toBeLessThanOrEqual(r.a.g + 12);
  expect(r.b.t).toBeLessThanOrEqual(r.a.t + 6);
  expect(r.b.n).toBeLessThan(r.a.n + 150);
  expect(errs).toEqual([]);
});

/* in a browser the page is installable as an app (the user: as Motherbase): a manifest, icons, a service worker; inside Wallpaper Engine none of it */
test('in a browser the page is installable as an app; inside Wallpaper Engine it is not', async ({ wp }) => {
  await wp.boot({ we: false, query: '?app&cam=over' });
  const m = await wp.run(async () => {
    const l = document.querySelector('link[rel="manifest"]');
    if (!l) return null;
    const j = await (await fetch(l.href)).json();
    const icons = await Promise.all(
      j.icons.map(async i => {
        const r = await fetch(new URL(i.src, l.href));
        const b = new Uint8Array(await r.arrayBuffer());
        return [r.ok, b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47, i.sizes];
      })
    );
    const sw = await fetch('sw.js'),
      fav = await fetch(document.querySelector('link[rel="icon"]').href);
    return {
      name: j.name,
      start: j.start_url,
      scope: j.scope,
      display: j.display,
      icons,
      sw: sw.ok && /addEventListener\('fetch'/.test(await sw.text()),
      fav: fav.ok && /<svg/.test(await fav.text()),
      on: APP.on,
      touch: !!document.querySelector('link[rel="apple-touch-icon"]'),
    };
  });
  expect(m).toEqual({
    name: 'Pit Wall',
    start: './',
    scope: './',
    display: 'standalone',
    icons: [
      [true, true, '192x192'],
      [true, true, '512x512'],
    ],
    sw: true,
    fav: true,
    on: true,
    touch: true,
  });
});
test('no manifest and no service worker inside Wallpaper Engine', async ({ wp }) => {
  await wp.boot({ query: '?app&cam=over' });
  expect(await wp.run(() => [APP.on, !!document.querySelector('link[rel="manifest"]')])).toEqual([false, false]);
});

/* the cameras (the user, 2026-12-05): the broadcast mixes every camera, the chase behind a car among them; the helicopter alone; both
   can follow the player's cars only */
test('cameras: the broadcast mixes its kinds (no chase), the helicopter only itself, behind your car, "only your cars" keeps to them', async ({
  wp,
}) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?race=1&mins=20&cam=tv&hour=14' });
  await wp.run(() => {
    const R = ACTION.R;
    for (let i = 0; i < 3000; i++) RACE.step(R);
  });
  await wp.sim(1); // (the cars put where the race has them: the posts look for them there)
  // cuts at five moments of the race: at one alone the car most worth a look may stand where no post sees it (a car spun to a stop between two)
  const kinds = async (cam, follow) => {
    const k = {},
      who = new Set();
    for (let m = 0; m < 5; m++) {
      const r = await wp.run(
        ([cam, follow]) => {
          CFG.cam = cam;
          CFG.follow = follow;
          const k = {},
            who = [];
          for (let i = 0; i < 80; i++) {
            CAMS.cut();
            k[CAMS.shot.k] = (k[CAMS.shot.k] || 0) + 1;
            who.push(!!CAMS.shot.v.c.mine);
          }
          return { k, who };
        },
        [cam, follow]
      );
      for (const x in r.k) k[x] = (k[x] || 0) + r.k[x];
      r.who.forEach(w => who.add(w));
      await wp.sim(4);
    }
    return { k, mineOnly: who.size === 1 && who.has(true) };
  };
  const tv = await kinds('tv', 'all');
  expect(
    [!!tv.k.heli, !!tv.k.post, Object.keys(tv.k).filter(x => !['heli', 'post', 'pit'].includes(x))],
    JSON.stringify(tv.k)
  ).toEqual([true, true, []]);
  expect(tv.mineOnly).toBe(false); // behind a car is a camera of its own (the user)
  const he = await kinds('heli', 'all');
  expect(Object.keys(he.k)).toEqual(['heli']);
  const mt = await kinds('tv', 'mine');
  expect(mt.mineOnly).toBe(true);
  const mh = await kinds('heli', 'mine');
  expect(mh.mineOnly).toBe(true);
  await wp.run(() => {
    CFG.cam = 'heli';
    CFG.follow = 'all';
    CAMS.shot = null;
  });
  await wp.sim(2);
  expect(await wp.run(() => [CAMS.shot.k, camera.position.y - CAMS.shot.v.y > 5])).toEqual(['heli', true]);
  await wp.run(() => wallpaperPropertyListener.applyUserProperties({ camera: { value: 'car' } }));
  await wp.sim(2);
  expect(
    await wp.run(() => [
      CFG.cam,
      CAMS.shot.k,
      CAMS.shot.v.c.mine,
      camera.position.distanceTo(
        CAMS.shot.v.b.elements.length ? new THREE.Vector3().setFromMatrixPosition(CAMS.shot.v.b) : camera.position
      ) < 12,
    ])
  ).toEqual(['car', 'own', true, true]);
});

/* the frame limit (VSYNC, js/main.js; the review of 2026-12-06): never over it, even frames where the screen allows, and a frame that comes
   late (a slow card) drawn at once */
test('the frame limit: never over it, even where it can be, nothing lost on a slow card', async ({ wp }) => {
  await wp.boot({ query: '?cam=over&hour=12' });
  const r = await wp.run(() => {
    const run = (hz, lim, cost = 0, we = false) => {
      const was = fpsLimit,
        w0 = CFG.we;
      fpsLimit = lim;
      CFG.we = we;
      VSYNC.hz = hz;
      VSYNC.due = 0;
      let t = 0,
        n = 0,
        gaps = new Set(),
        last = -1;
      const vs = 1000 / hz;
      while (t < 10000) {
        if (!VSYNC.skip(t)) {
          n++;
          if (last >= 0) gaps.add(Math.round((t - last) / vs));
          last = t;
          t += Math.max(vs, Math.ceil(cost / vs) * vs);
        } else t += vs;
      }
      fpsLimit = was;
      CFG.we = w0;
      return { fps: +(n / 10).toFixed(1), gaps: [...gaps].sort() };
    };
    return {
      60: run(60, 60),
      75: run(75, 60),
      90: run(90, 60),
      120: run(120, 60),
      144: run(144, 60),
      165: run(165, 60),
      240: run(240, 60),
      slow: run(60, 30, 35),
      none: run(165, 0),
      we165: run(165, 60, 0, true),
      we144: run(144, 60, 0, true),
      we60: run(60, 60, 0, true),
    };
  });
  for (const k of ['60', '75', '90', '120', '144', '165', '240']) expect(r[k].fps, k + ' Hz').toBeLessThanOrEqual(60.2);
  for (const k of ['60', '120', '240']) {
    expect(r[k].fps, k + ' Hz').toBeGreaterThan(59.8);
    expect(r[k].gaps.length, k + ' Hz: even').toBe(1);
  }
  expect(r['165'].gaps).toEqual([3]);
  expect(r['165'].fps).toBeCloseTo(55, 0); // 165 Hz in a browser: every third, 55 even rather than 60 uneven
  for (const k of ['we165', 'we144', 'we60']) {
    expect(r[k].fps, k).toBeGreaterThan(59.5);
    expect(r[k].fps, k).toBeLessThanOrEqual(60.2);
  } // Wallpaper Engine's limit exactly (the user)
  expect(
    r.slow.fps,
    'a frame of 35 ms at 60 Hz and a limit of 30: every third frame of the screen, not every fourth'
  ).toBeGreaterThanOrEqual(19.9);
  expect(r.none.fps).toBeGreaterThan(164.8);
});

/* a browser gives a frame's time in tenths of a millisecond (2026-12-16): the limiter's error added up and a frame was left out every 8 s */
test('the frame limit: ten minutes of a browser’s rounded times, and no frame left out', async ({ wp }) => {
  await wp.boot({ query: '?cam=over&hour=12' });
  const r = await wp.run(() => {
    const run = hz => {
      fpsLimit = 60;
      CFG.we = false;
      Object.assign(VSYNC, { hz: 60, due: 0, last: 0, d: [] });
      const R = mulberry32(5),
        gaps = {};
      let last = 0;
      for (let i = 1; i < hz * 600; i++) {
        const ms = Math.round(((i * 1000) / hz + (R() - 0.5) * 0.2) * 10) / 10;
        VSYNC.tick(ms);
        if (VSYNC.skip(ms)) continue;
        const g = Math.round(((ms - last) * hz) / 1000);
        if (i > hz * 5) gaps[g] = (gaps[g] || 0) + 1;
        last = ms;
      }
      return Object.keys(gaps).join();
    };
    return Object.fromEntries([60, 59.94, 120, 164, 165, 240].map(hz => [hz, run(hz)]));
  });
  expect(r).toEqual({ 60: '1', 59.94: '1', 120: '2', 164: '3', 165: '3', 240: '4' });
});

/* the floodlights (the user): masts only on the stretches the track has lit — on a long twisty one not all of them — and the race's card says how lit */
test('floodlights stand only where the track is lit; the race card says how much', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?seed=13&len=8&cx=0.9&elev=0.3&biome=desert&hour=23&cam=over' });
  const r = await wp.run(() => ({
    level: TRACK.light,
    share: TRACK.litShare,
    masts: LIGHTS.masts.length,
    dark: LIGHTS.masts.filter(m => !TRACK.lit[m.i]).length,
    laps: TRACK.L,
  }));
  expect(r.level).toBeLessThan(0.6);
  expect(r.masts).toBeGreaterThan(3);
  expect(r.dark).toBe(0);
  expect(r.masts).toBeLessThan((r.laps / 46) * (r.share + 0.1));
  await wp.boot({ query: '?hour=12&cam=over' });
  const c = await wp.run(() => {
    document.querySelector('#paddock [data-act=tab][data-tab=race]').click();
    PADDOCK.draw();
    return [...document.querySelectorAll('#paddock .ev')].map(
      e => [...e.querySelectorAll('.kv')].find(k => /Floodlights/.test(k.textContent))?.querySelector('b').textContent
    );
  });
  expect(c.length).toBeGreaterThan(0);
  for (const x of c) expect(['Full', 'Partial', 'Pits only']).toContain(x);
});

/* the stripe on a tyre's side is its compound's colour (the user: all were yellow) — S red, M yellow, H white, W blue: the wheels carry it */
test('a tyre says its compound', async ({ wp }) => {
  await wp.boot({ query: '?seed=9&len=2.4&elev=0.3&cx=0.5&mins=10&t=40&cam=tv&hour=14&weather=clear' });
  await wp.sim(0.3);
  const r = await wp.run(() => {
    const R = ACTION.R,
      [a, b] = R.cars;
    a.tyre = 'S';
    b.tyre = 'W';
    CARS.update(camera.position, innerHeight / (2 * Math.tan((camera.fov / 2) * DEG)));
    const out = {};
    for (const p of CARS.pools) {
      const A = p.geometry.attributes.car.array;
      for (let i = 0; i < p.count; i++) {
        const car = A[i * 4];
        if (car === a.i || car === b.i) (out[car] = out[car] || new Set()).add(A[i * 4 + 2]);
      }
    }
    return { a: [...(out[a.i] || [])], b: [...(out[b.i] || [])] };
  });
  expect(r.a).toContain(1);
  expect(r.b).toContain(4); // (a body's slot is its brake lamps: 0 or 1)
});

/* the user, 2026-12-08 (seed 82464, a chicane of 12 m on a drop of 12 %): a car over the inner kerb stood level, the road under it falling at 20° —
   a wheel's place was the car's s plus its distance along the car, and on the inside of a tight corner a metre of the car is two or three metres
   of the middle line. Now its point in the world is found on the track (ACTION.place), from a guess metres off */
test('a wheel is found where it stands on the track, on the inside of a tight corner too', async ({ wp }) => {
  test.setTimeout(180000);
  await wp.boot({ query: '?seed=82464&len=4.86&elev=0.99&cx=0.44&vary=0.71&biome=riviera&cam=over&hour=12&q=low' });
  const r = await wp.run(() => {
    const T = TRACK,
      L = T.L,
      q = [0, 0];
    let worst = 0,
      n = 0,
      tight = 0;
    for (let i = 0; i < T.N; i += 2)
      for (const o of [-9, -6, -3, 0, 3, 6, 9]) {
        const ko = T.k[i] * o;
        if (ko > 0.66) continue;
        const x = T.x[i] - T.tz[i] * o,
          z = T.z[i] + T.tx[i] * o;
        for (const g of [-2.6, 1.4, 3]) {
          ACTION.place(T, i * T.ds + g, x, z, q);
          const ds = Math.abs(((((q[0] - i * T.ds) % L) + L * 1.5) % L) - L / 2);
          worst = Math.max(worst, ds, Math.abs(q[1] - o));
          n++;
          if (ko > 0.5) tight++;
        }
      }
    return { worst, n, tight };
  });
  expect(r.tight).toBeGreaterThan(20);
  expect(r.worst).toBeLessThan(0.05);
});

/* the user, 2026-12-08: under the safety car the broadcast showed it standing in its box waiting for the leader, twenty seconds of a still picture —
   it is looked at only on its way: sent out of its box and moving, or on the road with the field close behind it */
test('the broadcast looks at the safety car only on its way', async ({ wp }) => {
  test.setTimeout(180000);
  await wp.boot({ query: '?seed=7&mins=12&cam=tv&hud=0&q=low&start=standing' });
  const r = await wp.run(() => {
    const R = ACTION.R,
      S = R.sc,
      n = CARS.list.findIndex(q => q.c === S),
      v = CARS.list[n],
      w = () => CAMS.worth(v, n);
    for (let i = 0; i < 2500; i++) RACE.step(R);
    R.flag = 'sc';
    R.scT = R.t;
    R.clearT = R.t + 1e4;
    S.out = false;
    const out = { box: w(), moving: null, alone: null, train: null };
    for (let i = 0; i < 30000 && out.train === null; i++) {
      RACE.step(R);
      if (S.mode === 'pit' && S.out && S.v > 2 && out.moving === null) out.moving = w();
      if (S.mode === 'race') {
        const f = RACE.next(R, S),
          g = f ? RACE.apart(R.T, f.s, S.s) : 1e9;
        if (g > 300 && out.alone === null) out.alone = w();
        if (g < 60) out.train = w();
      }
    }
    return out;
  });
  expect(r.box).toBe(-9);
  expect(r.moving).toBeGreaterThan(-9);
  expect(r.train).toBeGreaterThan(-9);
  if (r.alone !== null) expect(r.alone).toBe(-9);
});

/* the kerbs and the run-off (the user, 2026-12-08): more colours for the kerbs, the run-off painted in one of ten patterns in the kerbs' two colours
   (the whole of it or a band), some circuits grey, the wide bands of the marina's on others too, now and then a company's board painted on it */
test('kerbs and run-off: circuits differ, the paint goes with the kerbs, it lies on the asphalt', async ({ wp }) => {
  test.setTimeout(180000);
  await wp.boot({ query: '?seed=5&biome=riviera&mins=12&cam=over&q=low&hour=12' });
  const r = await wp.run(() => {
    const S = Array.from({ length: 120 }, (_, k) => TRACKMESH.style({ seed: k + 1 })),
      M = TRACKMESH,
      T = TRACK,
      st = M.style(T);
    const fit = M.runs.every(q => {
      for (let n = q.a; n < q.b; n++) {
        const i = n % T.N;
        if ((q.sg > 0 ? T.tarR : T.tarL)[i] < Math.max(M.kout[q.sg > 0 ? 1 : 0][i], 0.3) + 2.2) return false;
      }
      return true;
    });
    return {
      looks: new Set(S.map(s => s.look.join())).size,
      kinds: new Set(S.filter(s => s.on).map(s => s.kind)).size,
      grey: S.filter(s => !s.on).length,
      rings: S.filter(s => s.rings).length,
      full: S.filter(s => s.PW > 100).length,
      boards: S.filter(s => s.logos).length,
      kerbs: S.every(s => s.pair.every(c => s.look.includes(c)) && s.pair[0] !== s.pair[1]),
      turned: S.filter(s => s.pair[0] === s.look[1]).length,
      runs: M.runs.length,
      fit,
      drawn: M.group.children.length > T.kerbs.length,
      on: st.on,
    };
  });
  expect(r.looks).toBeGreaterThanOrEqual(10);
  expect(r.kinds).toBe(10);
  expect(r.grey).toBeGreaterThan(15);
  expect(r.rings).toBeGreaterThan(10);
  expect(r.full).toBeGreaterThan(25);
  expect(r.boards).toBeGreaterThan(40);
  expect(r.kerbs).toBe(true);
  expect(r.turned).toBeGreaterThan(30);
  expect(r.turned).toBeLessThan(90); // the kerbs' two colours, either the pattern
  expect(r.on).toBe(true);
  expect(r.runs).toBeGreaterThan(2);
  expect(r.fit).toBe(true);
  expect(r.drawn).toBe(true);
});

/* WebGPU takes 8 vertex buffers a pipeline at the most (the user's console, 2026-12-08: the marshals had 9, their pipeline and its shadow's
   failed); these tests draw with WebGL 2, which takes 16, and never saw it. So counted here, on a race and at the base, the city's and the
   marina's too: a geometry's attributes (the instances' matrices go as a buffer of their own past 1000) */
test('no mesh asks for more than 8 vertex buffers', async ({ wp }) => {
  const over = [];
  for (const q of [
    '?seed=7&mins=12&cam=over&q=low',
    '?seed=9&biome=marina&mins=12&cam=over',
    '?seed=12&biome=city&mins=12&cam=over',
    '?cam=over&hour=12',
  ]) {
    await wp.boot({ query: q });
    await wp.sim(0.5);
    over.push(
      ...(await wp.run(q => {
        const out = [];
        scene.traverse(o => {
          if (!o.isMesh || !o.geometry) return;
          const A = Object.keys(o.geometry.attributes),
            n = A.length + (o.isInstancedMesh && o.count > 1000 ? 1 : 0);
          if (n > 8) out.push(`${q} ${o.material.type}: ${A.join(' ')}`);
        });
        return out;
      }, q))
    );
  }
  expect(over).toEqual([]);
});

/* the camera behind the car follows its heading on a spring, the softer the sharper it turns (the user, 2026-12-08: through a chicane it swung
   with every flick): over a minute of a race its turning eases in and out (angular acceleration, 95th percentile, was 0.28–0.48 rad/s²; the
   worst 1.3–1.6), and it never falls more than ~0.6 rad behind the car's heading */
test('the camera behind the car turns smoothly', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?seed=9&mins=12&cam=car&hud=0&labels=0&t=120&q=low' });
  await wp.sim(0.5);
  const r = await wp.run(() => {
    const d = new V3(),
      Y = [],
      C = [],
      dt = 1 / 30;
    for (let i = 0; i < 30 * 60; i++) {
      step(dt);
      placeCamera(dt);
      camera.updateMatrixWorld();
      camera.getWorldDirection(d);
      Y.push(Math.atan2(d.z, d.x));
      C.push(CAMS.shot.v.a);
    }
    const rate = A => A.slice(1).map((y, i) => angleWrap(y - A[i]) / dt),
      cy = rate(Y),
      acc = cy
        .slice(1)
        .map((w, i) => Math.abs(w - cy[i]) / dt)
        .sort((a, b) => a - b);
    let lag = 0;
    for (let i = 0; i < Y.length; i++) lag = Math.max(lag, Math.abs(angleWrap(Y[i] - C[i])));
    return { acc95: acc[Math.floor(acc.length * 0.95)], accMax: acc[Math.floor(acc.length * 0.999)], lag };
  });
  expect(r.acc95, JSON.stringify(r)).toBeLessThan(0.3);
  expect(r.accMax).toBeLessThan(0.8);
  expect(r.lag).toBeLessThan(0.65);
});

/* the helicopter flies from car to car, never cuts (the user, 2026-12-09: its is the calm camera, the broadcast's keeps jumping): over three
   minutes several cars followed, the camera's place never jumps (a cut moved it 50–300 m in a frame) and its view turns gently */
test('the helicopter flies from car to car', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?seed=5&mins=30&cam=heli&hud=0&labels=0&t=120&q=low' });
  await wp.sim(0.5);
  const r = await wp.run(() => {
    const d = new V3(),
      d0 = new V3(),
      P0 = new V3(),
      dt = 1 / 30,
      cars = new Set(),
      J = [],
      W = [];
    let pass = 0;
    for (let i = 0; i < 30 * 180; i++) {
      step(dt);
      placeCamera(dt);
      camera.updateMatrixWorld();
      camera.getWorldDirection(d);
      if (i) {
        J.push(camera.position.distanceTo(P0));
        W.push(d.angleTo(d0));
      }
      P0.copy(camera.position);
      d0.copy(d);
      cars.add(CAMS.shot.v.c.i);
      if (CAMS.from) pass++;
    }
    J.sort((a, b) => a - b);
    W.sort((a, b) => a - b);
    return {
      cars: cars.size,
      pass: +(pass / 30).toFixed(1),
      jump: +J[J.length - 1].toFixed(2),
      jump99: +J[Math.floor(J.length * 0.99)].toFixed(2),
      turn: +W[W.length - 1].toFixed(3),
      turn99: +W[Math.floor(W.length * 0.99)].toFixed(3),
    };
  });
  console.log('HELI', JSON.stringify(r));
  expect(r.cars, JSON.stringify(r)).toBeGreaterThanOrEqual(4);
  expect(r.pass).toBeGreaterThan(5);
  expect(r.jump).toBeLessThan(25);
  expect(r.turn).toBeLessThan(0.2);
});

/* by the pits the helicopter keeps to the track's side of the lane (the user, 2026-12-09: it looked over the garages' roofs at a car in its stop,
   the car hidden): a car brought in for fuel, followed from its call to the lane's way out, never seen from the garages' side */
test('the helicopter sees a car in the pits from the lane', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?seed=5&mins=30&cam=heli&hud=0&labels=0&t=120&q=low' });
  await wp.sim(0.5);
  const r = await wp.run(() => {
    const R = ACTION.R,
      T = R.T,
      P = T.pit,
      c = R.cars.find(e => e.mode === 'race' && !e.sc && Math.abs(RACE.apart(T, P.a0 - 300, e.s)) > 400),
      worth = CAMS.worth,
      dt = 1 / 30;
    let n = 0,
      bad = 0,
      worst = -99,
      pit = false;
    c.fuel = 4.5;
    CAMS.worth = function (v, k) {
      return v.c === c ? 99 : worth.call(this, v, k);
    };
    CAMS.shot = null;
    CAMS.from = null;
    try {
      for (let i = 0; i < 30 * 240 && !(pit && c.mode === 'race'); i++) {
        step(dt);
        placeCamera(dt);
        if (c.mode !== 'pit') continue;
        pit = true;
        const S = CAMS.shot;
        if (S.v.c !== c || CAMS.from || S.age < 1.5) continue;
        const k = c.k,
          o = (camera.position.x - T.x[k]) * -T.tz[k] + (camera.position.z - T.z[k]) * T.tx[k],
          d = (o - c.o) * P.side;
        n++;
        worst = Math.max(worst, d);
        if (d > 1) bad++;
      }
    } finally {
      CAMS.worth = worth;
    }
    return { n, bad, worst: +worst.toFixed(1), stops: c.stops };
  });
  expect(r.n, JSON.stringify(r)).toBeGreaterThan(100);
  expect(r.stops).toBeGreaterThan(0);
  expect(r.bad).toBe(0);
});

/* every shader is made before the splash goes (the user, 2026-12-09: the wallpaper hung once or twice just after it came up): 20 were made by
   the first frame (the shadows', the bloom's, the output's) and a few more every few seconds after it (what was hidden or out of the first
   view: a house's near grain, the near crowd, the garages' things, the run-off's paint, the water). Thirty seconds of a city's night, none */
test('no shader is made after the start', async ({ wp }) => {
  test.setTimeout(600000);
  await wp.page.setViewportSize({ width: 320, height: 180 });
  await wp.boot({ query: '?seed=12&biome=city&mins=12&cam=tv&hud=1&hour=22' }); // small and every second second drawn (2026-12-11: 30 frames of 640 × 360 ran past 5 min on a CI runner); what a cut shows is made as it is drawn
  await wp.run(() => {
    const P = renderer._pipelines,
      f = P.getForRender.bind(P);
    window.__late = [];
    P.getForRender = (e, t) => {
      const n0 = P.programs.vertex.size + P.programs.fragment.size,
        r = f(e, t);
      if (P.programs.vertex.size + P.programs.fragment.size > n0)
        __late.push(
          `${e.material && e.material.type} ${Object.keys(e.object.geometry ? e.object.geometry.attributes : {}).join(',')} t ${T.toFixed(0)}`
        );
      return r;
    };
  });
  for (let i = 0; i < 30; i++) {
    await wp.sim(1);
    if (i % 2) await wp.run(() => __t.render());
  }
  expect(await wp.run(() => __late)).toEqual([]);
});

/* on a portrait screen the camera keeps closer to the car's heading (the user, 2026-12-09: on the phone, in long tight corners, the road ahead
   was out of the picture) */
test('the camera behind the car keeps closer on a portrait screen', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.page.setViewportSize({ width: 390, height: 844 });
  await wp.boot({ query: '?seed=9&mins=12&cam=car&hud=0&labels=0&t=120&q=low' });
  await wp.sim(0.5);
  const r = await wp.run(() => {
    const d = new V3(),
      dt = 1 / 30,
      L = [],
      Y = [];
    for (let i = 0; i < 30 * 60; i++) {
      step(dt);
      placeCamera(dt);
      camera.updateMatrixWorld();
      camera.getWorldDirection(d);
      Y.push(Math.atan2(d.z, d.x));
      L.push(Math.abs(angleWrap(Y[i] - CAMS.shot.v.a)));
    }
    const cy = Y.slice(1).map((y, i) => angleWrap(y - Y[i]) / dt),
      acc = cy
        .slice(1)
        .map((w, i) => Math.abs(w - cy[i]) / dt)
        .sort((a, b) => a - b);
    return { lag: Math.max(...L), acc95: acc[Math.floor(acc.length * 0.95)], aspect: camera.aspect };
  });
  expect(r.aspect, JSON.stringify(r)).toBeLessThan(0.6);
  expect(r.lag).toBeLessThan(0.3);
  expect(r.acc95).toBeLessThan(0.45); // the minute's own traffic: 0.37 … 0.40 as the race changed (the tyres, 2026-12-09)
});

/* the grid waits for the picture (the user, 2026-12-09: the splash went and the race had started): a short gap before the start (the page loaded
   again, its shaders made) is not run through; time away is */
test('a race not started yet waits through a short gap, not through time away', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?seed=3&mins=12&cam=tv&hud=0&labels=0&q=low' });
  const r = await wp.run(() => {
    const R = ACTION.R,
      t0 = R.t,
      f0 = R.flag;
    GAME.catchUp(30);
    const a = { t: R.t - t0, flag: R.flag, f0 };
    GAME.catchUp(120);
    return Object.assign(a, { t2: R.t - t0, flag2: R.flag });
  });
  expect(r, JSON.stringify(r)).toMatchObject({ f0: 'grid', flag: 'grid', flag2: 'green' });
  expect(r.t).toBeLessThan(0.1);
  expect(r.t2).toBeGreaterThan(100);
});
