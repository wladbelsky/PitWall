const { test, expect } = require('./support/harness');
/* the career on the screen: the game starts at the base; the event picked is raced on its own track; its result, then back to the base */
const ready = wp =>
  wp.page.waitForFunction(() => typeof shadersReady !== 'undefined' && shadersReady, null, {
    timeout: 180000,
    polling: 100,
  });
test('the base, the race picked there, its result, the base again', async ({ wp }) => {
  test.setTimeout(600000);
  const errs = [];
  wp.page.on('pageerror', e => errs.push(e.message));
  await wp.boot({ query: '?cam=over&hour=12&hud=1' });
  const a = await wp.run(() => {
    const e = GAME.offer[1];
    e.mins = 4;
    return {
      mode: GAME.mode,
      hq: MAP.hq.length,
      cars: ACTION.R.cars.length,
      seed: e.track.seed,
      money: GAME.team.money - e.fee,
      n: e.n,
      tags: document.querySelectorAll('#paddock .tag').length,
    };
  });
  expect(a.mode).toBe('base');
  expect(a.hq).toBe(7);
  expect(a.tags).toBe(7);
  expect(a.cars).toBe(2);
  // the base is kept before any race is run: loaded again, the same team is there
  await wp.run(() => {
    GAME.team.money = 61234;
    GAME.save();
    GAME.save = () => {};
  });
  await wp.boot({ query: '?cam=over&hour=12&hud=1' });
  expect(await wp.run(() => GAME.team.money)).toBe(61234);
  await wp.run(() => {
    GAME.team.money = 60000;
  });
  // a building begins: money goes, a crane goes up
  const b0 = await wp.run(() => {
    const t = GAME.team;
    t.money += 50000;
    const m = t.money;
    document.querySelector('#paddock [data-act=tab][data-tab=base]').click();
    document.querySelector('#paddock [data-act=build][data-k=sim]').click();
    return { spent: m - t.money, build: t.build && t.build.k };
  });
  expect(b0.spent).toBe(50000);
  expect(b0.build).toBe('sim');
  let nav = wp.page.waitForNavigation({ timeout: 120000 });
  await wp.run(() => {
    document.querySelector('#paddock [data-act=tab][data-tab=race]').click();
    document.querySelector('#paddock [data-act=enter][data-i="1"]').click();
  });
  await nav;
  await ready(wp);
  const b = await wp.run(() => ({
    mode: GAME.mode,
    seed: TRACK.seed,
    len: ACTION.R.len,
    n: ACTION.R.cars.length,
    money: GAME.team.money,
    build: GAME.team.build && GAME.team.build.k,
  }));
  expect(b.mode).toBe('race');
  expect(b.seed).toBe(a.seed);
  expect(b.len).toBe(240);
  expect(b.n).toBe(a.n);
  expect(b.money).toBe(a.money);
  expect(b.build).toBe('sim'); // +50000 given, 50000 spent on the simulator
  await wp.run(() => {
    const R = ACTION.R;
    for (let i = 0; i < 60000 && !R.over; i++) RACE.step(R);
  });
  await wp.sim(1);
  expect(await wp.run(() => !!document.querySelector('#hud .panel.result [data-act=home]'))).toBe(true);
  nav = wp.page.waitForNavigation({ timeout: 120000 });
  await wp.run(() => document.querySelector('#hud [data-act=home]').click());
  await nav;
  await ready(wp);
  const c = await wp.run(() => ({
    mode: GAME.mode,
    races: GAME.team.races,
    hq: MAP.hq.length,
    offers: GAME.offer.length,
    open: PADDOCK.on,
  }));
  expect(c.mode).toBe('base');
  expect(c.races).toBe(1);
  expect(c.hq).toBe(7);
  expect(c.offers).toBeGreaterThanOrEqual(3);
  expect(c.open).toBe(true);
  expect(errs).toEqual([]);
});

/* a move between the base and a race: the frames shut over the picture, the next page starts shut (no splash) with where it is, and opens
   once it is ready (js/wipe.js; the user's word: a television's wipe, the first start keeps the splash) */
test('a move shuts the wipe, the next page opens it', async ({ wp }) => {
  test.setTimeout(300000);
  const errs = [];
  wp.page.on('pageerror', e => errs.push(e.message));
  await wp.boot({ query: '?cam=over&hour=12', splash: true });
  expect(
    await wp.run(() => [
      document.documentElement.classList.contains('wiping'),
      getComputedStyle(document.getElementById('splash')).display !== 'none',
    ])
  ).toEqual([false, true]); // the first start: the splash
  const nav = wp.page.waitForNavigation({ timeout: 120000 });
  const a = await wp.run(() => {
    const i = GAME.offer.findIndex(e => !e.fee),
      e = GAME.offer[i];
    e.mins = 4;
    document.querySelector('#paddock [data-act=tab][data-tab=race]').click();
    document.querySelector(`#paddock [data-act=enter][data-i="${i}"]`).click();
    return {
      name: e.name,
      shut: document.getElementById('wipe').classList.contains('shut'),
      kept: JSON.parse(sessionStorage.getItem('pw.wipe')),
    };
  });
  expect(a.shut).toBe(true);
  expect(a.kept.to).toBe(a.name);
  expect(a.kept.lb).toBe('NEXT RACE');
  await nav;
  await ready(wp);
  const b = await wp.run(() => ({
    mode: GAME.mode,
    wiping: document.documentElement.classList.contains('wiping'),
    splash: getComputedStyle(document.getElementById('splash')).display,
    to: document.querySelector('#wipe .to').textContent,
    kept: sessionStorage.getItem('pw.wipe'),
  }));
  expect(b).toEqual({ mode: 'race', wiping: true, splash: 'none', to: a.name, kept: null });
  await wp.sim(1);
  expect(
    await wp.run(() => [
      document.documentElement.classList.contains('wiping'),
      document.getElementById('wipe').classList.contains('shut'),
    ])
  ).toEqual([false, false]);
  await wp.page.waitForTimeout(1200);
  expect(await wp.run(() => document.getElementById('wipe').classList.contains('on'))).toBe(false);
  expect(errs).toEqual([]);
});

/* the player chooses what a training raises (the user: two trainings went to the weakest stat, the night and the rain): a stat clicked, the button names it */
test('a training goes to the stat chosen', async ({ wp }) => {
  await wp.boot({ query: '?cam=over&hour=12' });
  const r = await wp.run(() => {
    const t = GAME.team;
    t.money += 1e6;
    GAME.save = () => {};
    document.querySelector('#paddock [data-act=tab][data-tab=team]').click();
    const row = document.querySelector('#paddock [data-act=tk][data-k=pace]'),
      id = +row.dataset.id,
      p = t.staff.find(q => q.id === id),
      before = { pace: p.s.pace, weak: PEOPLE.target(p) },
      b0 = document.querySelector(`#paddock [data-act=train][data-id="${id}"]`),
      first = { label: b0.innerText, off: b0.disabled };
    row.click();
    const b = document.querySelector(`#paddock [data-act=train][data-id="${id}"]`),
      label = b.innerText,
      on = document.querySelector(`#paddock [data-act=tk][data-id="${id}"][data-k=pace]`).classList.contains('tk');
    b.click();
    return { first, weak: before.weak, tk: p.tk, label, on, grew: p.s.pace > before.pace };
  }); // nothing chosen yet: the button asks for a skill (the user)
  expect(r.first.off).toBe(true);
  expect(r.first.label).toMatch(/^PICK A SKILL/);
  expect(r.tk).toBe('pace');
  expect(r.on).toBe(true);
  expect(r.label).toMatch(/^TRAIN PACE/);
  expect(r.grew).toBe(true);
});

/* a new career (the user: SAVE.reset in the console did nothing — with no slots the newest snapshot, the career just put aside, came back): two clicks,
   the save is a new team at its base, the old career a snapshot */
test('a new career: asked twice, the old one kept aside', async ({ wp }) => {
  await wp.boot({ query: '?cam=over&hour=12&noreload' });
  const r = await wp.run(() => {
    const t = GAME.team;
    t.money = 777777;
    t.races = 9;
    GAME.save();
    const name = t.name,
      seed = t.seed;
    document.querySelector('#paddock [data-act=tab][data-tab=series]').click();
    const b = () => document.querySelector('#paddock [data-act=anew]'),
      first = b().textContent;
    b().click();
    const sure = b().textContent;
    b().click();
    const L = SAVE.load(Date.now(), SIM.valid),
      snaps = SAVE.keys('snap.').filter(k => k.includes('reset.')),
      old = snaps.length ? SAVE.read(snaps[snaps.length - 1]).state.team : null;
    return {
      first,
      sure,
      mode: L.state.mode,
      money: L.state.team.money,
      races: L.state.team.races,
      same: L.state.team.seed === seed,
      old: old && [old.money, old.races, old.name === name],
    };
  });
  expect(r.first).toBe('START A NEW CAREER');
  expect(r.sure).toBe('SURE? START OVER');
  expect(r.mode).toBe('base');
  expect(r.races).toBe(0);
  expect(r.money).not.toBe(777777);
  expect(r.same).toBe(false);
  expect(r.old).toEqual([777777, 9, true]);
});

/* a skill at its potential can be picked (the user could not, and did not know why): the button says it is at its limit and cannot be pressed */
test('a skill at its limit: picked, the button says so', async ({ wp }) => {
  await wp.boot({ query: '?cam=over&hour=12' });
  const r = await wp.run(() => {
    const t = GAME.team;
    t.money += 1e6;
    GAME.save = () => {};
    const p = PEOPLE.of(t, 'driver')[0];
    p.s.pace = p.pot;
    document.querySelector('#paddock [data-act=tab][data-tab=team]').click();
    document.querySelector(`#paddock [data-act=tk][data-id="${p.id}"][data-k=pace]`).click();
    const b = document.querySelector(`#paddock [data-act=train][data-id="${p.id}"]`);
    return { tk: p.tk, label: b.innerText.split(String.fromCharCode(10)).join(' '), off: b.disabled };
  });
  expect(r).toEqual({ tk: 'pace', label: 'PACE AT ITS LIMIT', off: true });
});
