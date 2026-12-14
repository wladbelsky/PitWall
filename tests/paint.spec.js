const { test, expect } = require('./support/harness');
/* the paint at the base (the user): the car stands before its garage and the arrows take the camera round it, an eighth at a time; it drives on
   when the panel shuts, and the team mate does not stop in the garage meanwhile */
test('the paint at the base: the car before its garage, the camera round it, on its way again after', async ({
  wp,
}) => {
  test.setTimeout(300000);
  const errs = [];
  wp.page.on('pageerror', e => errs.push(e.message));
  await wp.boot({ query: '?hour=12' });
  await wp.sim(2);
  await wp.run(() => {
    document.querySelector('#paddock [data-act=tab][data-tab=cars]').click();
    PADDOCK.draw();
  });
  await wp.sim(1.5);
  const at = () =>
    wp.run(() => {
      const c = ACTION.R.cars.find(e => e.mine),
        v = CARS.list[c.i],
        p = camera.position;
      return {
        mode: c.mode,
        pit: c.pit,
        show: !!(c.call && c.call.show),
        v: c.v,
        a: Math.atan2(p.z - v.z, p.x - v.x),
        d: Math.hypot(p.x - v.x, p.z - v.z),
        arrows: getComputedStyle(document.querySelector('#paddock .turn')).display,
        other: ACTION.R.cars.find(e => e.mine && e !== c),
      };
    });
  const a = await at();
  expect([a.mode, a.pit, a.show, a.v, a.arrows]).toEqual(['pit', 3, true, 0, 'flex']);
  expect(a.d).toBeGreaterThan(3);
  expect(a.d).toBeLessThan(9);
  await wp.run(() => document.querySelector('#paddock .turn [data-k="1"]').click());
  await wp.sim(2);
  const b = await at();
  const turned = Math.abs(Math.atan2(Math.sin(b.a - a.a), Math.cos(b.a - a.a)));
  expect(turned).toBeGreaterThan(0.6);
  expect(turned).toBeLessThan(0.95); // an eighth of the way round: 0.79
  expect(
    await wp.run(() => {
      const R = ACTION.R,
        o = R.cars.find(e => e.mine && !(e.call && e.call.show));
      return SIM.plan(R, o);
    })
  ).toBe(null);
  // the team mate still comes in while the paint is open (it may stay open for hours): it stops at its place beside the shown car, never in it, and goes
  const mate = await wp.run(() => {
    const R = ACTION.R,
      s = RACE.mine(R),
      o = R.cars.find(e => e.mine && e !== s),
      plan = SIM.plan;
    SIM.plan = (R, c) =>
      c === o ? { why: ['tyres'], tyre: 'M', fuel: 10, swap: false, slip: false, hold: 6 } : plan(R, c);
    let near = 1e9,
      stopped = false,
      out = false;
    for (let i = 0; i < 20 * 300 && !out; i++) {
      step(0.05);
      if (o.mode === 'pit') {
        const a = CARS.list[s.i],
          b = CARS.list[o.i];
        near = Math.min(near, Math.hypot(a.x - b.x, a.z - b.z));
        if (o.pit === 1) stopped = true;
      }
      if (stopped && o.mode === 'race') out = true;
    }
    SIM.plan = plan;
    return { near, stopped, out, show: !!(s.call && s.call.show) };
  });
  expect([mate.stopped, mate.out, mate.show]).toEqual([true, true, true]);
  expect(mate.near).toBeGreaterThan(3);
  // one half of the panel at a time, each inside it: Wallpaper Engine has no scrolling
  const fits = () =>
    wp.run(() => {
      const b = document.querySelector('#paddock .body.garage');
      return [b.scrollHeight <= b.clientHeight + 1, !!b.querySelector('.paint'), !!b.querySelector('[data-act=up]')];
    });
  expect(await fits()).toEqual([true, true, false]);
  await wp.run(() => document.querySelector('#paddock [data-act=half][data-k=cars]').click());
  expect(await fits()).toEqual([true, false, true]);
  // let go, it drives off from where it stands: not sideways first, towards the garages, at a standstill
  await wp.run(() => document.querySelector('#paddock [data-act=shut]').click());
  const side = await wp.run(() => {
    const c = ACTION.R.cars.find(e => e.mine),
      s0 = c.ss,
      o0 = c.o;
    let o = 0;
    for (let i = 0; i < 40 && Math.abs(c.ss - s0) < 0.5; i++) {
      step(0.05);
      o = Math.max(o, Math.abs(c.o - o0));
    }
    return o;
  });
  expect(side).toBeLessThan(0.05);
  await wp.sim(3);
  const c = await at();
  expect(c.show).toBe(false);
  expect(c.v).toBeGreaterThan(5);
  expect(c.arrows).toBe('none');
  // the cars' own shadow map as strong as the sun's, which the weather turns down
  expect(
    await wp.run(() => {
      sun.shadow.intensity = 0.55;
      CARSH.fit();
      return CARSH.light.shadow.intensity;
    })
  ).toBe(0.55);
  expect(errs).toEqual([]);
});

/* the paint's other car (the user, 2026-12-08: the two may differ): the one there drives off down the pit lane and the other comes in from out
   of the picture and stops in its place, the camera where it was; a new model bought at the base is delivered so, the page not loaded again,
   and the car it replaces goes to the garage */
test('the paint at the base: the other car brought in, a new model delivered without a reload', async ({ wp }) => {
  test.setTimeout(300000);
  const errs = [];
  wp.page.on('pageerror', e => errs.push(e.message));
  await wp.boot({ query: '?hour=12' });
  await wp.sim(2);
  await wp.run(() => {
    window.__mark = 1;
    document.querySelector('#paddock [data-act=tab][data-tab=cars]').click();
    PADDOCK.draw();
  });
  await wp.sim(1.5);
  const look = () =>
    wp.run(() => {
      const R = ACTION.R,
        M = R.cars.filter(c => c.mine),
        seat = c => ACTION.entries[c.i].slot,
        sh = M.find(c => c.call && c.call.show && c.pit === 3),
        p = camera.position;
      return {
        seat: sh ? seat(sh) : -1,
        v: sh ? sh.v : -1,
        cam: [p.x, p.z],
        types: M.map(c => [seat(c), c.type, CARS.list[c.i].type]).sort((a, b) => a[0] - b[0]),
        mark: window.__mark,
        on: [...document.querySelectorAll('#paddock .turn [data-seat]')].map(b => b.classList.contains('on')),
      };
    });
  const a = await look();
  expect([a.seat, a.v, a.on]).toEqual([0, 0, [true, false]]);
  const first = await wp.run(() => ACTION.R.cars.find(c => c.mine && c.call && c.call.show).i);
  await wp.run(() => document.querySelector('#paddock .turn [data-seat="1"]').click());
  await wp.sim(1.2);
  const b = await wp.run(i => {
    const c = ACTION.R.cars[i];
    return [!!(c.call && c.call.show), c.v > 2];
  }, first);
  expect(b).toEqual([false, true]); // the first drives off
  let c = null;
  for (let k = 0; k < 30 && !(c && c.seat === 1); k++) {
    await wp.sim(1);
    c = await look();
  }
  expect([c.seat, c.v, c.on]).toEqual([1, 0, [false, true]]);
  expect(Math.hypot(c.cam[0] - a.cam[0], c.cam[1] - a.cam[1])).toBeLessThan(0.5); // the second in its place, the camera where it was
  // a new model for car 2, bought where it stands: it drives off, comes back the new one; the old one is in the garage, the page never left
  const r = await wp.run(() => {
    const t = GAME.team;
    t.money = 5e6;
    const old = t.cars[1].type,
      k = Object.keys(MODEL).find(q => q !== old && q !== t.cars[0].type);
    PADDOCK.half = 'cars';
    PADDOCK.shop = 1;
    PADDOCK.draw();
    document.querySelector(`#paddock [data-act=buy][data-k="${k}"]`).click();
    PADDOCK.half = 'garage';
    PADDOCK.draw();
    return {
      old,
      k,
      garage: t.garage.map(q => q.type),
      leaving: GAME.leaving,
      rows: document.querySelectorAll('#paddock .kept .kc').length,
    };
  });
  expect([r.garage, r.leaving, r.rows]).toEqual([[r.old], false, 1]);
  let d = null;
  for (let k = 0; k < 40 && !(d && d.seat === 1 && d.types[1][1] === r.k); k++) {
    await wp.sim(1);
    d = await look();
  }
  expect(d.mark).toBe(1);
  expect([d.seat, d.v]).toEqual([1, 0]);
  expect(d.types[1]).toEqual([1, r.k, r.k]);
  // the old one back into car 2's seat from the garage: the new one goes in its place, and is brought again as the old model
  await wp.run(() => {
    document.querySelector('#paddock [data-act=fit][data-i="1"]').click();
    PADDOCK.draw();
  });
  let e = null;
  for (let k = 0; k < 40 && !(e && e.seat === 1 && e.types[1][1] === r.old); k++) {
    await wp.sim(1);
    e = await look();
  }
  expect(e.types[1]).toEqual([1, r.old, r.old]);
  expect(await wp.run(() => GAME.team.garage.map(q => q.type))).toEqual([r.k]);
  expect(errs).toEqual([]);
});

/* a driver's car is chosen in TEAM (its button: data-act "seat"): the paint's CAR 1 / CAR 2 had the same action and took every such click, so
   no driver moved (the user, 2026-12-09); the switch is "look" now */
test('a driver is put in the other car from the team panel', async ({ wp }) => {
  await wp.boot({ query: '?hour=12&cam=over' });
  await wp.sim(0.5);
  const r = await wp.run(() => {
    document.querySelector('#paddock [data-act=tab][data-tab=team]').click();
    PADDOCK.draw();
    const b = document.querySelector('#paddock [data-act=seat]'),
      p = GAME.team.staff.find(q => q.id === +b.dataset.id),
      was = p.seat,
      car = PADDOCK.car;
    b.click();
    return {
      was,
      now: p.seat,
      car,
      after: PADDOCK.car,
      switch: [...document.querySelectorAll('#paddock .turn button')].filter(q => q.dataset.act === 'seat').length,
    };
  });
  expect(r.now).not.toBe(r.was);
  expect([r.after, r.switch]).toEqual([r.car, 0]);
});

/* every scheme in its eight variants: each drawn without a fault, none the same as another (the user: a selector, not "another cut") */
test('every scheme draws, and its eight variants differ', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?hour=12&cam=over' });
  const r = await wp.run(() =>
    GARAGE_SCHEMES.map(scheme => {
      const sums = new Set();
      for (let v = 0; v < 8; v++) {
        const L = {
            pal: [0xf4f4f0, 0xc8201c, 0x17191d, 0x17191d],
            scheme,
            r: Array.from({ length: 12 }, (_, k) => (k === 11 ? (v + 0.5) / 8 : 0.5)),
            gloss: 1,
            brands: Array(8).fill(-1),
            type: 'box',
            no: 7,
          },
          d = LIVERY.draw(L);
        let s = 0;
        for (let i = 0; i < d.length; i += 4 * 97) s = (s * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) % 1e9;
        sums.add(s);
      }
      return [scheme, sums.size];
    })
  );
  expect(r.length).toBe(15);
  expect(r.filter(([, n]) => n < 8)).toEqual([]);
});

/* every company has a logo (the old ones too: the user), drawn wherever it goes; the boards' picture holds them all above the small signs */
test('every company has a logo, on the boards too', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?hour=12&cam=over' });
  const r = await wp.run(() => {
    const c = document.createElement('canvas'),
      g = c.getContext('2d', { willReadFrequently: true });
    c.width = 240;
    c.height = 60;
    const blank = [];
    BRANDS.forEach((b, i) => {
      for (const o of [{}, { ink: '#f4f4f0', edge: { w: 3, c: '#000' } }]) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, 240, 60);
        g.translate(120, 30);
        LOGO.draw(g, i, 230, 56, o);
        const d = g.getImageData(0, 0, 240, 60).data;
        let n = 0;
        for (let k = 3; k < d.length; k += 4) if (d[k] > 128) n++;
        if (n < 400 || !LOGO.M[b.L[0]]) blank.push(b.name);
      }
    });
    return {
      n: BRANDS.length,
      names: new Set(BRANDS.map(b => b.name)).size,
      blank,
      top: Math.min(...BRANDS.map((_, i) => KIT.board(i)[1])),
      cells: KIT.cellV(64)[1],
      url: LOGO.url(0).length,
    };
  });
  expect(r.n).toBe(72);
  expect(r.names).toBe(r.n);
  expect(r.blank).toEqual([]);
  expect(r.top).toBeGreaterThanOrEqual(r.cells - 1e-9);
  /* the boards above the small cells */ expect(r.url).toBeGreaterThan(1000);
});

/* the player's garage worked out, and the two beside it (the user: more in the boxes, only for the paint — the races untouched): built at the base
   when the paint opens, shown only while it is open, the crew lit then, and a lamp that casts shadows; a race's page has none of it */
test('the garage worked out for the paint, and only there', async ({ wp }) => {
  test.setTimeout(300000);
  await wp.boot({ query: '?hour=22' });
  await wp.sim(1);
  const before = await wp.run(() => [
    !!PITS.extra,
    CREW.glow.value,
    !!PITS.spot && PITS.spot.intensity,
    PITS.spot.castShadow,
    PITS.spot.shadow.autoUpdate,
  ]);
  await wp.run(() => {
    document.querySelector('#paddock [data-act=tab][data-tab=cars]').click();
    PADDOCK.draw();
  });
  await wp.sim(1);
  const open = await wp.run(() => [
    !!PITS.extra && PITS.extra.visible,
    CREW.glow.value,
    PITS.spot.intensity,
    PITS.spot.shadow.autoUpdate,
    PITS.extra.children.length,
  ]);
  await wp.run(() => {
    document.querySelector('#paddock [data-act=tab][data-tab=team]').click();
    PADDOCK.draw();
  });
  await wp.sim(0.5);
  const shut = await wp.run(() => [
    PITS.extra.visible,
    CREW.glow.value,
    PITS.spot.intensity,
    PITS.spot.shadow.autoUpdate,
  ]);
  expect(before).toEqual([false, 0, 0, true, false]);
  expect(open[0]).toBe(true);
  expect(open[1]).toBeGreaterThan(0.2);
  expect(open[2]).toBeGreaterThan(2);
  expect(open[3]).toBe(true);
  expect(shut).toEqual([false, 0, 0, false]); // the lamp: dark and its shadows not drawn but for the paint
  await wp.boot({ query: '?seed=9&mins=10&t=60&cam=tv' });
  await wp.sim(1);
  expect(await wp.run(() => [PITS.extra, CREW.glow.value, PITS.spot])).toEqual([null, 0, null]);
});

/* on the low preset the garage has no lamp (the review: dark, it still cost every lit pixel of the base a light and a shadow's lookup) */
test('no garage lamp on the low preset', async ({ wp }) => {
  await wp.boot({ query: '?hour=22&q=low' });
  await wp.sim(0.5);
  await wp.run(() => {
    document.querySelector('#paddock [data-act=tab][data-tab=cars]').click();
    PADDOCK.draw();
  });
  await wp.sim(1);
  expect(await wp.run(() => [CFG.low, PITS.spot, !!PITS.extra && PITS.extra.visible])).toEqual([true, null, true]);
});

/* the flags before the offices are the paint's, and follow it when it changes (the review: only a finished building drew the base again) */
test('the flags follow the paint', async ({ wp }) => {
  await wp.boot({ query: '?hour=14' });
  await wp.sim(0.5);
  const r = await wp.run(() => {
    const k0 = HQV.flagK,
      t = GAME.team;
    document.querySelector('#paddock [data-act=tab][data-tab=cars]').click();
    PADDOCK.draw();
    const b = [...document.querySelectorAll('#paddock [data-act=col][data-i="0"]')].find(
      e => +e.dataset.k !== t.paint.pal[0]
    );
    b.click();
    return { before: k0, after: HQV.flagK, pal: t.paint.pal.join(), group: !!HQV.fg && HQV.fg.children.length };
  });
  expect(r.before).not.toBe(r.after);
  expect(r.after).toBe(r.pal);
  expect(r.group).toBe(1);
});
