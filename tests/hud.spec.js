const { test, expect } = require('./support/harness');
/* the HUD: the order, the player's cars, the radio, the result at the end, the time away */
test('the HUD shows the race', async ({ wp }) => {
  test.setTimeout(300000);
  const errs = [];
  wp.page.on('pageerror', e => errs.push(e.message));
  await wp.boot({ query: '?seed=9&mins=4&t=100&cam=tv&hud=1' });
  await wp.sim(2);
  const a = await wp.run(() => ({
    rows: document.querySelectorAll('#hud .tower .r').length,
    cards: document.querySelectorAll('#hud .card').length,
    top: document.querySelector('#hud .top').textContent,
  }));
  expect(a.rows).toBeGreaterThanOrEqual(10);
  expect(a.cards).toBe(2);
  expect(a.top).toContain('LAP');
  // race control speaks when a flag comes out: under a safety car already out (the race's own) an alarm brings no new one, so on a green
  for (let i = 0; i < 60 && (await wp.run(() => ACTION.R.flag)) !== 'green'; i++) await wp.sim(2);
  expect(await wp.run(() => ACTION.R.flag)).toBe('green');
  await wp.run(() => {
    const R = ACTION.R;
    RACE.alarm(R, null, 300);
  });
  await wp.sim(1);
  expect(await wp.run(() => HUD.radio.some(m => m.who === 'rc'))).toBe(true);
  for (let i = 0; i < 120 && !(await wp.run(() => !!HUD.res)); i++) await wp.sim(3);
  await wp.sim(0.5);
  expect(await wp.run(() => document.querySelectorAll('#hud .panel.result .res .r').length)).toBeGreaterThanOrEqual(10);
  // the driver: a plain surname in the rows (they are saved), drawn in the result; the order's arrow "down" is not taken for it
  expect(
    await wp.run(() => {
      const r = HUD.result(ACTION.R)[0];
      return [
        /^[A-Z][A-Z' -]+$/.test(r.dn),
        !!document.querySelector('#hud .panel.result .res .r .dvr'),
        document.querySelectorAll('#hud .r .dn, #hud .r .dc').length,
      ];
    })
  ).toEqual([true, true, 0]);
  await wp.run(() => document.querySelector('#hud [data-act=close]').click());
  expect(await wp.run(() => document.querySelector('#hud .panel'))).toBe(null);
  await wp.run(() => GAME.catchUp(900));
  await wp.sim(0.5);
  expect(await wp.run(() => document.querySelector('#hud .panel.away .car') !== null)).toBe(true);
  expect(errs).toEqual([]);
});

/* the user's telephone: held upright the HUD lay on top of itself; then, drawn smaller, it was as small as a desktop's ("desktop site"
   changed nothing). A telephone has a layout of its own at full size (body.phone); "desktop site" (980 wide) gets the desktop's. */
for (const [w, h, phone] of [
  [412, 915, 1],
  [360, 640, 1],
  [915, 412, 1],
  [800, 360, 1],
  [980, 2000, 0],
  [1280, 720, 0],
])
  test(`on a screen ${w} by ${h} no part of the HUD covers another`, async ({ wp }) => {
    await wp.page.setViewportSize({ width: w, height: h });
    await wp.boot({ query: '?seed=9&mins=20&t=200&cam=tv&hud=1' });
    await wp.run(() => RACE.alarm(ACTION.R, null, 300));
    await wp.sim(2);
    const r = await wp.run(() => {
      const B = ['.top', '.tower', '.map', '.side'].map(k => {
          const b = document.querySelector('#hud ' + k).getBoundingClientRect();
          return [k, b.left, b.top, b.right, b.bottom];
        }),
        hit = [];
      for (let i = 0; i < B.length; i++)
        for (let j = i + 1; j < B.length; j++) {
          const a = B[i],
            b = B[j];
          if (a[1] < b[3] - 1 && b[1] < a[3] - 1 && a[2] < b[4] - 1 && b[2] < a[4] - 1)
            hit.push(a[0] + ' over ' + b[0]);
        }
      return {
        hit,
        out: B.filter(b => b[1] < -1 || b[3] > innerWidth + 1 || b[4] > innerHeight + 1).map(b => b[0]),
        phone: document.body.classList.contains('phone'),
        zoom: +getComputedStyle(document.getElementById('hud')).zoom,
        font: parseFloat(getComputedStyle(document.querySelector('#hud .tower .r')).fontSize),
      };
    });
    expect(r.hit).toEqual([]);
    expect(r.out).toEqual([]);
    expect(r.phone).toBe(!!phone);
    if (phone) {
      expect(r.zoom).toBe(1);
      expect(r.font).toBeGreaterThanOrEqual(12);
    }
    // cars a lap and more down: the gap on its row's one line, the row inside the order (on a telephone "+1 LAP" ran onto a second line over the rows below)
    const g = await wp.run(() => {
      const R = ACTION.R,
        A = R.rank || R.cars,
        L = R.T.L;
      [1.2, 2.3, 12.4].forEach((k, i) => {
        A[i + 1].p = A[0].p - k * L;
      });
      HUD.gaps(R);
      HUD.tower(R);
      return [...document.querySelectorAll('#hud .tower .r')].slice(1, 4).map(e => {
        const q = e.querySelector('.g');
        return [q.innerText, q.getBoundingClientRect().height <= e.clientHeight, e.scrollWidth <= e.clientWidth];
      });
    });
    expect(g).toEqual((phone ? ['+1L', '+2L', '+12L'] : ['+1 LAP', '+2 LAPS', '+12 LAPS']).map(t => [t, true, true]));
  });

/* the base on a telephone: the strip at full size inside the screen, its buttons big enough for a finger, every panel under it and
   inside the screen, its contents scrolled, not cut */
for (const [w, h] of [
  [412, 915],
  [360, 640],
  [915, 412],
])
  test(`the base on a telephone ${w} by ${h}`, async ({ wp }) => {
    test.setTimeout(300000);
    await wp.page.setViewportSize({ width: w, height: h });
    await wp.boot({ query: '?cam=over&hour=12' });
    await wp.sim(0.5);
    const S = await wp.run(() => {
      const s = document.querySelector('#paddock .strip'),
        b = s.getBoundingClientRect(),
        tabs = [...s.querySelectorAll('.tabs button')].map(e => e.getBoundingClientRect());
      return {
        zoom: +getComputedStyle(s).zoom,
        l: b.left,
        r: b.right,
        bottom: b.bottom,
        tab: Math.min(...tabs.map(t => t.height)),
        out: tabs.filter(t => t.right > innerWidth || t.left < 0).length,
        font: parseFloat(getComputedStyle(s.querySelector('span:nth-child(2)')).fontSize),
      };
    });
    expect(S.zoom).toBe(1);
    expect(S.l).toBeGreaterThanOrEqual(0);
    expect(S.r).toBeLessThanOrEqual(w);
    expect(S.tab).toBeGreaterThanOrEqual(30);
    expect(S.out).toBe(0);
    expect(S.font).toBeGreaterThanOrEqual(13);
    for (const tab of ['race', 'team', 'cars', 'base', 'series']) {
      const P = await wp.run(k => {
        document.querySelector(`#paddock [data-act=tab][data-tab=${k}]`).click();
        PADDOCK.draw();
        const p = document.querySelector('#paddock .pad').getBoundingClientRect(),
          s = document.querySelector('#paddock .strip').getBoundingClientRect(),
          b = document.querySelector('#paddock .pad .body');
        return {
          top: p.top,
          bottom: p.bottom,
          left: p.left,
          right: p.right,
          strip: s.bottom,
          scroll: b.scrollHeight <= b.clientHeight + 1 || getComputedStyle(b).overflowY === 'auto',
        };
      }, tab);
      expect(P.top, tab).toBeGreaterThanOrEqual(P.strip - 1);
      expect(P.bottom, tab).toBeLessThanOrEqual(h + 1);
      expect(P.left, tab).toBeGreaterThanOrEqual(0);
      expect(P.right, tab).toBeLessThanOrEqual(w + 1);
      expect(P.scroll, tab).toBe(true);
    }
  });

/* a label is put on a car that has been in the shot a second and will stay in it (the user: at a crash every car going past got a label that went at once).
   Two and a half minutes of the director's shots: before this 82 labels of 110 were gone within a second in their own shot, 71 within half of one */
test('drivers’ labels: not on a car that only flashes past', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?race=1&career=1&seed=3&mins=10&cam=tv&hud=1&hour=14&start=standing' });
  await wp.run(() => {
    CAMS.rng = mulberry32(1);
    const R = ACTION.R;
    for (let i = 0; i < 2500; i++) RACE.step(R);
  });
  await wp.sim(1);
  const r = await wp.run(() => {
    const dt = 1 / 30,
      N = 30 * 150,
      on = new Map(),
      life = [];
    let t = 0,
      cov = 0;
    for (let n = 0; n < N; n++) {
      step(dt);
      placeCamera(dt);
      t += dt;
      const S = CAMS.shot,
        now = new Set(LABELS.items.filter(q => q.car >= 0 && !q.off).map(q => q.car));
      cov += now.size > 0;
      for (const i of now) if (!on.has(i)) on.set(i, { t, S, first: S && S.v === CARS.list[i] });
      for (const [i, o] of on)
        if (!now.has(i)) {
          on.delete(i);
          if (o.S === S && !o.first) life.push(t - o.t);
        }
    }
    return { n: life.length, short: life.filter(d => d < 1).length, cov: cov / N };
  });
  // fewer labels go within their own shot since the heading every shot follows is on a spring (2026-12-09: 5 of them, it asked for over 5; then 3)
  expect(r.n, JSON.stringify(r)).toBeGreaterThanOrEqual(3);
  expect(r.short, JSON.stringify(r)).toBeLessThanOrEqual(4);
  expect(r.cov).toBeGreaterThan(0.6);
});

/* the drivers' labels (js/labels.js; the user, 2026-12-05): over the cars near enough, place, number, driver, team; off by the property; in the
   overview only the player's cars, always */
test('drivers’ labels: over the cars in the picture, off when asked, the player’s in the overview', async ({ wp }) => {
  // one track and the director's own stream: an object made anywhere draws its id from Math.random, and a new career's track and every shot came out of the same
  // stream (the cars' shadow map moved them all on, 2026-12-06); on a track of its own the labels are not always where this test looks for them (half the seeds failed)
  test.setTimeout(300000);
  await wp.boot({ query: '?race=1&career=1&seed=3&mins=10&cam=tv&hud=1&hour=14&start=standing' });
  await wp.run(() => {
    CAMS.rng = mulberry32(1);
    const R = ACTION.R;
    for (let i = 0; i < 2500; i++) RACE.step(R);
  });
  await wp.sim(1);
  const seen = () =>
    wp.run(() =>
      [...document.querySelectorAll('#tags .dl:not(.off)')].map(e => ({
        pos: +e.querySelector('.ps').textContent,
        no: e.querySelector('.no').textContent,
        nm: e.querySelector('.nm').textContent,
        tm: e.querySelector('.tm').textContent,
        me: e.classList.contains('me'),
        line: parseFloat(e.querySelector('.ln').style.height),
      }))
    );
  let a = [];
  for (let i = 0; i < 30 && !a.length; i++) {
    await wp.sim(1);
    a = await seen();
  } // the director's next shot may be from far off
  expect(a.length).toBeGreaterThan(0);
  expect(a.length).toBeLessThanOrEqual(4);
  for (const l of a) {
    expect(l.pos).toBeGreaterThan(0);
    expect(l.no).toMatch(/^#\d{1,2}$/);
    expect(l.nm).toMatch(/^[A-Z]\. \S+/);
    expect(l.tm.length).toBeGreaterThan(2);
    expect(l.line).toBeGreaterThanOrEqual(8);
  }
  const at = () =>
    wp.run(() =>
      Object.fromEntries(
        [...document.querySelectorAll('#tags .dl:not(.off)')].map(e => [
          e.querySelector('.no').textContent,
          [e.querySelector('.bx').style.transform, e.querySelector('.ln').style.transform],
        ])
      )
    );
  // one shot: the box stands, the line follows its car (by the car's number: a label that went shifted the rest; a few half seconds, as a car that
  // rises on the screen takes its box up with it: then the director's next shots, three at the most)
  let stood = false,
    seen0 = '';
  for (let s = 0; s < 3 && !stood; s++) {
    if (s) {
      await wp.run(() => {
        CAMS.shot.T = 0;
      });
      for (let i = 0; i < 20 && !Object.keys(await at()).length; i++) await wp.sim(1);
    }
    await wp.run(() => {
      CAMS.shot.T = 999;
    });
    for (let k = 0; k < 6 && !stood; k++) {
      const b0 = await at();
      await wp.sim(0.5);
      const b1 = Object.entries(await at()).filter(([no]) => b0[no]);
      seen0 += JSON.stringify([b0, b1]).slice(0, 300);
      stood = b1.some(([no, [bx, ln]]) => bx === b0[no][0] && ln !== b0[no][1]);
    }
  }
  expect(stood, seen0).toBe(true);
  // a car hidden behind something has none (the user: cars behind trees and houses were labelled): a crown of 40 m round a labelled car
  const behind = await wp.run(() => {
    const o = LABELS.items.find(q => q.car >= 0 && !q.off),
      v = CARS.list[o.car],
      O = LABELS.occ || LABELS.occluders(),
      r = 40;
    for (let i = Math.floor((v.x - r) / O.C); i <= Math.floor((v.x + r) / O.C); i++)
      for (let j = Math.floor((v.z - r) / O.C); j <= Math.floor((v.z + r) / O.C); j++) {
        const k = O.key(i, j);
        if (!O.G.get(k)) O.G.set(k, []);
        O.G.get(k).push({ b: 0, x: v.x, y: v.y + 1, z: v.z, iw: 1 / (r * r), ih: 1 / (r * r) });
      }
    CAMS.shot.T = 999;
    return [o.car, LABELS.hidden(v.x, v.y + 0.9, v.z)];
  });
  expect(behind[1], 'seen as hidden').toBe(true);
  await wp.sim(0.6);
  expect(await wp.run(i => LABELS.items.some(q => q.car === i && !q.off), behind[0]), 'its label gone').toBe(false);
  await wp.run(() => {
    LABELS.occ = null;
    CAMS.shot.T = 0;
  });
  for (let k = 0; k < 30 && !(await seen()).length; k++) await wp.sim(1); // (back again, and the director free: a car is labelled after a second in the shot, and the held one may have gone by)
  // never under a panel (the user: one went under the timing table): the table made as wide as half the screen, the boxes keep out of it
  const under = () =>
    wp.run(() => {
      const t = document.querySelector('#hud .tower').getBoundingClientRect(),
        B = [...document.querySelectorAll('#tags .dl:not(.off) .bx')].map(b => b.getBoundingClientRect());
      return [
        B.length,
        B.filter(r => r.left < t.right && t.left < r.right && r.top < t.bottom && t.top < r.bottom).length,
      ];
    });
  const cover = () =>
    wp.run(() => {
      const b = document.querySelector('#tags .dl:not(.off) .bx').getBoundingClientRect(),
        t = document.querySelector('#hud .tower');
      CAMS.shot.T = 999;
      Object.assign(t.style, {
        left: b.left - 20 + 'px',
        top: b.top - 16 + 'px',
        width: b.width + 40 + 'px',
        height: b.height + 26 + 'px',
        overflow: 'hidden',
      });
    }); // the table moved over a box, not over its car
  await cover();
  let shown = 0,
    hid = 1;
  for (let k = 0; k < 10 && hid; k++) {
    await wp.sim(0.3);
    [shown, hid] = await under();
  } // (it slides there: a box that moved as the walls were read 0.25 s later was 10 px short of the table's edge at 1.2 s)
  expect(hid, 'boxes under the table').toBe(0);
  expect(shown, 'labels still shown beside it').toBeGreaterThan(0);
  await wp.run(() => {
    document.querySelector('#hud .tower').style.cssText = '';
  });
  await wp.run(() => wallpaperPropertyListener.applyUserProperties({ labels: { value: false } }));
  await wp.sim(0.6);
  expect((await seen()).length).toBe(0);
  await wp.run(() => wallpaperPropertyListener.applyUserProperties({ camera: { value: 'over' } }));
  await wp.sim(0.6);
  // every one of the player's cars still running (one may have crashed out by now: the race is a real one) and not under a panel (none is labelled there)
  const o = await seen(),
    mine = await wp.run(
      () =>
        CARS.list.filter(
          v =>
            v.c &&
            v.c.mine &&
            !v.gone &&
            v.c.mode !== 'out' &&
            LABELS.spot(
              v,
              0,
              innerWidth,
              innerHeight,
              camera.position,
              true,
              innerHeight / (2 * Math.tan((camera.fov / 2) * DEG))
            )
        ).length
    );
  expect(mine).toBeGreaterThan(0);
  expect(o.length).toBe(mine);
  expect(o.every(l => l.me)).toBe(true);
  await wp.run(() => wallpaperPropertyListener.applyUserProperties({ hud: { value: false } }));
  await wp.sim(0.6);
  expect((await seen()).length).toBe(0);
});

/* "while you were away" from ten minutes away; back sooner, nothing is said */
test('"while you were away" only after ten minutes', async ({ wp }) => {
  await wp.boot({ query: '?seed=9&mins=30&t=200&cam=tv&hud=1' });
  await wp.sim(0.5);
  await wp.run(() => GAME.catchUp(420));
  await wp.sim(0.5);
  expect(await wp.run(() => !!document.querySelector('#hud .panel.away'))).toBe(false);
  await wp.run(() => GAME.catchUp(700));
  await wp.sim(0.5);
  expect(await wp.run(() => !!document.querySelector('#hud .panel.away'))).toBe(true);
});

/* time away is worked out for a day at the most (the user; it was three days); the base's building is finished by the clock all the same */
test("time away: a day at the most, the base's building by the clock", async ({ wp }) => {
  await wp.boot({ query: '?cam=over&hour=12' });
  const r = await wp.run(() => {
    const t = GAME.team,
      a = GAME.away;
    t.money += 1e6;
    BASE.build(t, 'sim', Date.now() - 5 * 86400e3);
    GAME.atBase(5 * 86400);
    return { away: GAME.away - a, log: GAME.log && GAME.log.s, built: !t.build && t.hq.sim >= 1 };
  });
  expect(r).toEqual({ away: 86400, log: 86400, built: true });
});

/* back after a short while, the race over meanwhile: no "while you were away", but its result (the review of 2026-12-05) */
test('a race that ended in a short absence still shows its result', async ({ wp }) => {
  await wp.boot({ query: '?seed=9&mins=4&t=200&cam=tv&hud=1' });
  await wp.sim(0.5);
  expect(
    await wp.run(() => {
      GAME.catchUp(500);
      return ACTION.R.t < 300;
    })
  ).toBe(true);
  await wp.sim(0.5);
  expect(
    await wp.run(() => [!!document.querySelector('#hud .panel.result'), !!document.querySelector('#hud .panel.away')])
  ).toEqual([true, false]); // (a new race under way: the one that ended is behind it)
});

/* the pit wall says each thing in several ways, never the same twice running, every blank filled (the user: it read like a log); our two cars
   passing or touching each other are team mates, not a rival beaten */
test('the radio: each line in its ways; our two cars are team mates on it; at the flag by the place against the start', async ({
  wp,
}) => {
  await wp.boot({ query: '?seed=9&mins=30&t=200&cam=tv&hud=1' });
  await wp.sim(0.5);
  const r = await wp.run(() => {
    const v = {
        d: 'Mika (#7)',
        n: '#7',
        o: '#12',
        m: '#8',
        p: 'P3',
        why: 'tyres',
        w: ' — softs',
        t: '1:32.4',
        part: 'rear wing',
        rival: 'Vantor',
        cars: '#3 and #4',
        from: 'from P9',
        k: '3 places',
      },
      out = {};
    for (const k in HUD.LINES) {
      const said = [];
      for (let i = 0; i < 12; i++) said.push(HUD.line(k, v));
      out[k] = {
        ways: HUD.LINES[k].length,
        seen: new Set(said).size,
        twice: said.some((x, i) => i && x === said[i - 1]),
        blank: said.some(x => /[{}]|undefined/.test(x)),
      };
    }
    const R = ACTION.R,
      [a, b] = R.cars.filter(c => c.mine).sort((p, q) => p.pos - q.pos),
      flush = () => {
        for (const p of HUD.pend) p.due = R.t;
        HUD.events(R);
      },
      text = k => {
        R.ev.push({ k, a: a.i, b: b.i, t: R.t });
        HUD.quiet.clear();
        HUD.events(R);
        flush();
        return HUD.radio[HUD.radio.length - 1].text;
      }; // a pass is said 5 s on (flush), if it still holds
    const fill = (k, x) => HUD.LINES[k].map(s => s.replace(/\{(\w+)\}/g, (_, q) => x[q])),
      pass = text('pass'),
      touch = text('touch');
    /* at the flag by the place against the start (the user, 2026-12-08): the car's place on the grid is c.i + 1 */
    const at = (i, pos) => {
      const c = Object.assign({}, a, { i, pos });
      return Object.keys(HUD.LINES).find(k =>
        fill(k, {
          d: 'Mika (#7)',
          p: 'P' + pos,
          from: i ? 'from P' + (i + 1) : 'from pole',
          k: Math.abs(i + 1 - pos) + (Math.abs(i + 1 - pos) === 1 ? ' place' : ' places'),
        }).includes(HUD.flagged(c, 'Mika (#7)'))
      );
    };
    const flag = [at(5, 1), at(0, 1), at(0, 3), at(9, 4), at(3, 4), at(3, 9)];
    /* passed and passed back within the 5 s: nothing said (the user, 2026-12-09: "lost one" of a place taken back at once) */
    const o = R.cars.find(c => !c.mine && c.mode === 'race'),
      last = HUD.radio[HUD.radio.length - 1];
    HUD.quiet.clear();
    R.ev.push({ k: 'pass', a: o.i, b: a.i, t: R.t });
    HUD.events(R);
    R.ev.push({ k: 'pass', a: a.i, b: o.i, t: R.t });
    HUD.events(R);
    flush();
    const quiet = HUD.radio[HUD.radio.length - 1] === last && !HUD.pend.length;
    return {
      out,
      flag,
      pass: fill('swap', { n: '#' + a.no, m: '#' + b.no, p: 'P' + a.pos }).includes(pass),
      touch: fill('mates', { d: HUD.name(a), n: '#' + a.no, m: '#' + b.no }).includes(touch),
      pass_text: pass,
      quiet,
    };
  });
  for (const k in r.out) {
    const o = r.out[k];
    expect(o.ways, k).toBeGreaterThanOrEqual(3);
    expect(o.seen, k).toBeGreaterThanOrEqual(2);
    expect([o.twice, o.blank], k).toEqual([false, false]);
  }
  expect([r.pass, r.touch, r.quiet], r.pass_text).toEqual([true, true, true]);
  expect(r.flag).toEqual(['win', 'win', 'podium', 'gained', 'held', 'lost']);
});

/* the radio's messages fade out and go (the user: the faded ones stayed for good); the team waits for the player by default */
test('radio messages fade and go; the team waits by default', async ({ wp }) => {
  await wp.boot({ query: '?seed=9&mins=30&t=200&cam=tv&hud=1' });
  await wp.sim(0.5);
  const n = () => wp.run(() => document.querySelectorAll('#hud .radio .m').length);
  await wp.run(() => {
    HUD.say(ACTION.R, 'rc', 'A test message');
    HUD.t = 0;
  });
  await wp.sim(0.3);
  expect(await n()).toBeGreaterThan(0);
  await wp.sim(await wp.run(() => RADIO_SHOW + RADIO_FADE + 1));
  expect(await wp.run(() => HUD.radio.some(m => m.text === 'A test message'))).toBe(false);
  expect(
    await wp.run(() => [...document.querySelectorAll('#hud .radio .m')].every(e => parseFloat(e.style.opacity) > 0))
  ).toBe(true);
  expect(await wp.run(() => [CFG.manager, WE_PROPERTIES.manager.value])).toEqual(['off', 'off']);
});

/* the order shows a chequered flag where PIT stands for a car that has taken the flag (the user, 2026-12-05) */
test('a car that has finished has the chequered flag in the order', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?seed=5&len=3&mins=4&cam=over&hud=1&hour=14' });
  await wp.run(() => {
    const R = ACTION.R;
    for (let i = 0; i < 200000 && !R.cars.some(c => c.done); i++) RACE.step(R);
  });
  await wp.sim(0.6);
  const r = await wp.run(() => {
    const done = ACTION.R.cars.filter(c => c.done).length,
      rows = [...document.querySelectorAll('#hud .tower .r')];
    return {
      done,
      flags: document.querySelectorAll('#hud .tower .x.fin').length,
      pit: rows.filter(e => e.querySelector('.x.fin') && e.querySelector('.x.pit')).length,
    };
  });
  expect(r.done).toBeGreaterThan(0);
  expect(r.flags).toBeGreaterThan(0);
  expect(r.flags).toBeLessThanOrEqual(r.done);
  expect(r.pit).toBe(0);
});

/* the user, 2026-12-08: at the flag one car was told of its best lap, the other nothing — what was said by the place came with the call to park,
   a lap later, when the paddock was up and the HUD hidden. Now as each of our cars crosses the line, and that crossing's best lap is not said too */
test('as our cars take the flag the pit wall speaks to each of them by its place', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?seed=5&len=3&mins=4&cam=over&hud=1&hour=14' });
  const r = await wp.run(() => {
    const R = ACTION.R,
      mine = R.cars.filter(c => c.mine),
      got = [],
      said = [],
      f = HUD.flagged,
      s = HUD.say;
    HUD.flagged = (c, d) => {
      const x = f.call(HUD, c, d);
      got.push({ i: c.i, t: R.t, x });
      return x;
    };
    HUD.say = (R2, who, text, c) => {
      said.push({ who, text, i: c ? c.i : -1, t: R.t });
      return s.call(HUD, R2, who, text, c);
    };
    HUD.watch(R, true);
    for (let i = 0; i < 200000 && !(R.flag === 'end' && mine.every(c => c.done || !HUD.live(c))); i++) {
      RACE.step(R);
      if (i % 6 === 5) HUD.watch(R);
    }
    for (let i = 0; i < 6; i++) {
      RACE.step(R);
    }
    HUD.watch(R);
    const fin = mine.filter(c => c.done);
    return {
      fin: fin.map(c => c.i).sort(),
      got: got.map(g => g.i).sort(),
      heard: got.every(g => said.some(q => q.text === g.x && q.who === 'pw')),
      soon: fin.every(c => got.some(g => g.i === c.i && g.t - c.endT < 0.5)),
      best: said.filter(
        q => fin.some(c => c.i === q.i && Math.abs(q.t - c.endT) < 0.5) && /best|Great lap/.test(q.text)
      ).length,
    };
  });
  expect(r.fin.length).toBeGreaterThan(0);
  expect(r.got).toEqual(r.fin);
  expect([r.heard, r.soon, r.best]).toEqual([true, true, 0]);
});

/* the start lights (the user): lit one a second with the gantry's, all out as the cars go, then gone; green at a rolling start */
test('the start lights: one a second, out at the start, green at a rolling one', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?seed=7&mins=30&cam=tv&hud=1&start=standing' });
  const go = await wp.run(() => ACTION.R.go - ACTION.R.t);
  const st = () =>
    wp.run(() => {
      const e = document.querySelector('#hud .lights');
      return [e.hidden, e.querySelectorAll('i.on').length, e.classList.contains('go'), ACTION.R.lights || 0];
    });
  await wp.sim(go - 3.5);
  expect(await st()).toEqual([false, 3, false, 3]);
  await wp.sim(4);
  expect((await st()).slice(0, 2)).toEqual([false, 0]);
  await wp.sim(1.5);
  expect((await st())[0]).toBe(true);
  await wp.boot({ query: '?seed=7&mins=30&cam=tv&hud=1&start=rolling' });
  for (let i = 0; i < 240 && (await wp.run(() => ACTION.R.flag)) === 'grid'; i++) await wp.sim(0.5);
  expect((await st()).slice(0, 3)).toEqual([false, 5, true]);
  await wp.sim(3);
  expect((await st())[0]).toBe(true);
});

/* the last race's money ends in a total, which is what the race did to the funds (the user) */
test("the last race's money has a total", async ({ wp }) => {
  await wp.boot({ query: '?cam=over&hour=12' });
  const r = await wp.run(() => {
    const G = GAME,
      t = G.team,
      ev = G.offer.find(e => e.fee > 0) || G.offer[0];
    t.money += ev.fee;
    const m1 = t.money;
    CAREER.enter(t, ev);
    G.event = ev;
    G.sum = CAREER.settle(t, ev, [
      { pos: 2, done: true },
      { pos: 30, done: false },
    ]);
    G.sum.rows = [];
    PADDOCK.tab = 'race';
    PADDOCK.open();
    const b = document.querySelector('#paddock .last .money .sum b');
    return {
      shown: b && b.textContent,
      want: (t.money > m1 ? '+' : '') + CAREER.money(t.money - m1),
      fee: ev.paid,
      last: [...document.querySelectorAll('#paddock .last .money > div')].pop().className,
    };
  });
  expect(r.shown).toBe(r.want);
  expect(r.last).toBe('rep');
});

/* Windows' taskbar lies over the wallpaper (the user): in Wallpaper Engine the graphics keep its height clear ("Taskbar space", 48 px by default); the picture stays full */
test('the graphics keep above the taskbar in Wallpaper Engine', async ({ wp }) => {
  await wp.boot({ query: '?seed=9&mins=10&t=60&cam=tv&hud=1' });
  await wp.sim(0.5);
  const at = () =>
    wp.run(() => {
      const s = document.querySelector('#hud .side').getBoundingClientRect(),
        m = document.querySelector('#hud .map').getBoundingClientRect(),
        c = document.getElementById('c').getBoundingClientRect();
      return {
        side: Math.round(innerHeight - s.bottom),
        map: Math.round(innerHeight - m.bottom),
        canvas: Math.round(c.height) - innerHeight,
      };
    });
  const a = await at();
  await wp.run(() => wallpaperPropertyListener.applyUserProperties({ taskbar: { value: 60 } }));
  await wp.sim(0.3);
  const b = await at();
  expect(b.side - a.side).toBeGreaterThanOrEqual(58);
  expect(b.map - a.map).toBeGreaterThanOrEqual(58);
  expect(b.canvas).toBe(0);
  await wp.run(() => wallpaperPropertyListener.applyUserProperties({ taskbar: { value: 60 } }, 'web'));
  expect(await wp.run(() => CFG.tb)).toBe(60); // (the browser's settings never set it: it is not among them)
});

/* a slow stop (the user: a tired crew errs, and that is a moment): of the player's cars and the first six, said once */
test('a slow stop is on the radio and a moment', async ({ wp }) => {
  await wp.boot({ query: '?race=1&career=1&seed=3&mins=10&cam=tv&hud=1&hour=14&start=standing' });
  await wp.run(() => {
    const R = ACTION.R;
    for (let i = 0; i < 1500; i++) RACE.step(R);
  });
  await wp.sim(0.5);
  const r = await wp.run(() => {
    const R = ACTION.R,
      c = R.cars.find(q => q.mine && q.mode === 'race');
    Object.assign(c, {
      mode: 'pit',
      pit: 1,
      v: 0,
      stop: 0,
      call: { why: ['tyres'], tyre: 'M', fuel: 0, swap: false, slip: true, hold: 30 },
    });
    c.hold = 30;
    return c.no;
  });
  await wp.sim(3.5);
  const s = await wp.run(
    no => ({
      radio: HUD.radio.map(m => m.who + ': ' + m.text).filter(t => t.includes('#' + no)),
      mo: ACTION.R.mo.list.filter(m => m.k === 'slow').map(m => m.text),
    }),
    r
  );
  expect(s.mo.some(t => t.includes('#' + r))).toBe(true);
  expect(s.radio.filter(t => /wheel nut|jacks|in the box/.test(t)).length, JSON.stringify(s.radio)).toBe(1); // once: the moment (the review: the pit wall said it too)
});

/* a column of the team's that does not fit gets ▲ ▼ at its foot (the user's 1280 × 1024: the market ran off the screen; no wheel in Wallpaper Engine) */
test('a team column that does not fit scrolls by its arrows', async ({ wp }) => {
  await wp.page.setViewportSize({ width: 1280, height: 1024 });
  await wp.boot({ query: '?cam=over&hour=12' });
  const r = await wp.run(async () => {
    GAME.save = () => {};
    document.querySelector('#paddock [data-act=tab][data-tab=team]').click();
    await new Promise(f => setTimeout(f, 50));
    PADDOCK.draw();
    const col = document.querySelector('#paddock .team .col[data-scr="2"]'),
      dn = () => col.querySelector('[data-act=scr][data-d="1"]'),
      up = () => col.querySelector('[data-act=scr][data-d="-1"]');
    if (!dn()) return { arrows: false };
    const a = { arrows: true, upOff: up().disabled, top0: col.scrollTop };
    dn().click();
    await new Promise(f => setTimeout(f, 50));
    return Object.assign(a, {
      top1: col.scrollTop,
      upOn: !up().disabled,
      others: [0, 1].map(i => !!document.querySelector(`#paddock .team .col[data-scr="${i}"] .scr`)),
    });
  });
  expect(r.arrows).toBe(true);
  expect(r.upOff).toBe(true);
  expect(r.top1).toBeGreaterThan(r.top0 + 100);
  expect(r.upOn).toBe(true);
});

/* the series' name on top slides away to a sponsor of the series now and then, and back (the user, 2026-12-08) */
test('the series’ name on top now and then gives way to a sponsor of the series', async ({ wp }) => {
  await wp.boot({ query: '?seed=9&mins=30&t=200&cam=tv&hud=1' });
  const r = await wp.run(() => {
    const [T, on] = HUD.BRAND,
      at = t => HUD.brand({ t }),
      alt = h => /class="bw alt"/.test(h),
      who = h => (/alt="([^"]+)"/.exec(h) || [])[1];
    return {
      name: at(5).includes(SERIES.name),
      calm: [5, T - on - 1, T + 5].map(t => alt(at(t))),
      slid: [T - on + 0.5, T - 1, 2 * T - 1].map(t => alt(at(t))),
      two: who(at(T - 1)) !== who(at(2 * T - 1)),
      sponsors: SERIES.by.map(i => BRANDS[i].name).includes(who(at(T - 1))),
    };
  });
  expect(r).toEqual({ name: true, calm: [false, false, false], slid: [true, true, true], two: true, sponsors: true });
});

/* the gear, the revs and the speed of our car the camera rides behind (the user, 2026-12-09): a strip over our cars, only in that camera; the
   gearbox up at the limiter, down while braking, through the gears a lap asks for */
test('behind our car the strip shows its gear, revs and speed', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?seed=3&mins=12&t=60&cam=car&hud=1&labels=0&q=low' });
  await wp.sim(1);
  /* a minute with nobody's mistake (a yellow is cruising: shifts up early), up a gear at the limiter, down braking */
  const r = await wp.run(() => {
    const G = [],
      ups = [],
      downs = [],
      dt = 1 / 30,
      K = RACE.K;
    let bad = 0,
      p = null;
    RACE.K = { slip: 0, spin: 0, hit: 0 };
    try {
      for (let i = 0; i < 30 * 60; i++) {
        step(dt);
        HUD.update(dt);
        const v = CAMS.shot.v;
        if (v.rpm < 0 || v.rpm > 1) bad++;
        if (p && p.v === v) {
          if (v.gear > p.g && !v.cruise) ups.push(+p.rpm.toFixed(2));
          if (v.gear < p.g && v.gear) downs.push(v.c.brk || v.c.v < p.sp ? 1 : 0);
        }
        G.push(v.gear);
        p = { v, g: v.gear, rpm: v.rpm, sp: v.c.v };
      }
    } finally {
      RACE.K = K;
    }
    const e = document.querySelector('#hud .tele'),
      v = CAMS.shot.v;
    return {
      shown: !e.hidden,
      g: e.querySelector('.g').textContent,
      want: String(v.gear || 'N'),
      kmh: +e.querySelector('.kmh b').textContent,
      v: v.c.v * 3.6,
      gears: [...new Set(G)].sort(),
      ups,
      downs,
      bad,
    };
  });
  expect(r.shown, JSON.stringify(r)).toBe(true);
  expect(r.g).toBe(r.want);
  expect(Math.abs(r.kmh - r.v)).toBeLessThan(1.5);
  expect(r.bad).toBe(0);
  expect(r.gears.length).toBeGreaterThanOrEqual(3);
  expect(r.ups.length).toBeGreaterThan(2);
  expect(Math.min(...r.ups)).toBeGreaterThan(0.9);
  expect(r.downs.length).toBeGreaterThan(2);
  expect(r.downs.every(Boolean)).toBe(true);
  /* under a full-course yellow at 83 km/h it went on in first at 87 % of the revs (2026-12-09): now up a gear while it keeps 55 % */
  const y = await wp.run(() => {
    const R = ACTION.R,
      c = { mode: 'race', v: 23, ax: 0.2, brk: 0, k: 0, done: false },
      v = { gear: 1, rpm: 0.8 },
      Y = { flag: 'fcy', T: R.T, t: 0 };
    for (let i = 0; i < 90; i++) {
      Y.t += 1 / 30;
      ACTION.gearbox(Y, v, c, 1 / 30);
    }
    return { gear: v.gear, rpm: v.rpm };
  });
  expect(y.gear, JSON.stringify(y)).toBeGreaterThanOrEqual(2);
  expect(y.rpm).toBeLessThan(0.8);
  await wp.run(() => {
    CFG.cam = 'tv';
    CAMS.cut && CAMS.cut();
  });
  await wp.sim(1);
  expect(await wp.run(() => document.querySelector('#hud .tele').hidden)).toBe(true); // the broadcast: none
});
