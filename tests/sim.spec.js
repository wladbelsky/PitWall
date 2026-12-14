// The race as a model, in Node: js/sim.js is pure
const fs = require('fs'),
  path = require('path');
const { test, expect } = require('@playwright/test');
const src = [
    'noise',
    'biomes',
    'trackgen',
    'mapgen',
    'places',
    'city',
    'venue',
    'brands',
    'bodywork',
    'entry',
    'race',
    'sim',
    'save',
    'people',
    'career',
    'base',
    'garage',
    'rivals',
    'moments',
  ]
    .map(f => fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8').replace("'use strict';", ''))
    .join(String.fromCharCode(10)),
  M = {};
for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k];
M.random = () => {
  throw new Error('Math.random in the model');
};
const {
  STINT,
  TRACKGEN,
  MAP,
  ENTRY,
  RACE,
  SIM,
  SAVE,
  CAREER,
  LICENCE,
  BIOMES,
  PEOPLE,
  BASE,
  HQ,
  GARAGE,
  MODEL,
  UPGRADE,
  WORLD,
  SEASON,
  POINTS,
  BRANDS,
  STAFF,
  SHIFT,
  PAINT,
  MOMENTS,
  speedProfile,
} = new Function(
  'Math',
  src +
    ';return { STINT, TRACKGEN, MAP, ENTRY, RACE, SIM, SAVE, CAREER, LICENCE, BIOMES, PEOPLE, BASE, HQ, GARAGE, MODEL, UPGRADE, WORLD, SEASON, POINTS, BRANDS, STAFF, SHIFT, PAINT, MOMENTS, speedProfile };'
)(M);
const track = seed => {
    const p = TRACKGEN.roll(seed),
      T = TRACKGEN.build(p);
    MAP.build(T, p);
    return T;
  },
  race = (T, seed, o) =>
    RACE.start(T, ENTRY.roll(seed, 26, [0.4, 0.4]), Object.assign({ seed, mins: 60, weather: 'clear' }, o));
test('a long race: everybody stops for fuel and tyres, never runs dry, hands the car over to the next driver', () => {
  /* dry, never — not on the slow lap after the flag either (the review, 2026-12-10, and the user: a car short of that lap comes in for it; the fuel
     put in counts it, so that is rare) */
  test.setTimeout(60000);
  const T = track(5),
    R = race(T, 5, { mins: 180 }),
    dry = new Set(),
    use = SIM.use;
  SIM.use = function (R2, c, d, dt) {
    use.call(this, R2, c, d, dt);
    if (c.fuel <= 0) dry.add(c.i);
  };
  try {
    SIM.ahead(R, 3 * 3600 + 600);
  } finally {
    SIM.use = use;
  }
  expect([...dry]).toEqual([]);
  for (const c of R.cars) {
    if (c.mode === 'gone' || c.mode === 'out') continue;
    expect(c.stops).toBeGreaterThanOrEqual(2);
    expect(c.wear).toBeLessThan(1);
    expect(c.dr).toBeGreaterThanOrEqual(0);
  }
  expect(R.over).toBe(true);
  expect(R.cars.filter(c => c.done).length).toBeGreaterThan(18);
  expect(R.cars.some(c => c.dr > 0)).toBe(true);
});
test('rain: slicks come off for rain tyres', () => {
  test.setTimeout(60000);
  const T = track(14),
    R = race(T, 14, { mins: 40 });
  R.w.plan = [
    [0, 'clear'],
    [600, 'storm'],
  ];
  SIM.ahead(R, 1500);
  const on = R.cars.filter(c => c.mode === 'race');
  expect(on.filter(c => c.tyre === 'W').length / on.length).toBeGreaterThan(0.8);
});
test('the race worked out lap by lap goes as fast as the one on the screen', () => {
  test.setTimeout(90000);
  const T = track(3),
    a = race(T, 3, { mins: 20 }),
    b = race(T, 3, { mins: 20 }),
    K = RACE.K,
    alarm = RACE.alarm;
  RACE.K = { slip: 0, spin: 0, hit: 0 };
  RACE.alarm = () => {};
  try {
    for (let i = 0; i < 600 / RACE.dt; i++) RACE.step(a);
    SIM.ahead(b, 600 - b.t);
  } finally {
    RACE.K = K;
    RACE.alarm = alarm;
  } // nobody errs and no flag is shown (a touch can still shed a part): it is the speed that is compared, not who met a safety car
  // the mean over the cars that on the screen lost no part and made no stop (a touch can still cost a wing and a stop for it: luck, not speed)
  const lead = R => R.cars.reduce((m, c) => Math.max(m, c.p), 0),
    fair = a.cars.map((c, i) => c.mode === 'race' && b.cars[i].mode === 'race' && !c.stops && !c.off),
    mean = R => R.cars.filter((c, i) => fair[i]).reduce((s, c) => s + c.p, 0) / fair.filter(Boolean).length;
  expect(fair.filter(Boolean).length).toBeGreaterThan(8);
  expect(Math.abs(lead(b) / lead(a) - 1)).toBeLessThan(0.03);
  expect(Math.abs(mean(b) / mean(a) - 1)).toBeLessThan(0.04);
  for (const c of b.all) expect(Number.isFinite(c.x + c.z + c.o)).toBe(true);
  const on = b.cars.filter(c => c.mode === 'race');
  for (const c of on)
    for (const d of on)
      if (c !== d) expect(Math.abs(RACE.apart(T, c.s, d.s)) > 6 || Math.abs(c.o - d.o) > 2).toBe(true);
  for (let i = 0; i < 30 / RACE.dt; i++) RACE.step(b);
  expect(b.cars.filter(c => c.mode === 'race').length).toBeGreaterThan(20); // and the screen goes on from there
});
test('saved and loaded, a race goes on the same; a broken save is set aside, never lost', () => {
  test.setTimeout(60000);
  const T = track(7),
    a = race(T, 7, { mins: 30 });
  for (let i = 0; i < 300 / RACE.dt; i++) RACE.step(a);
  const d = JSON.parse(JSON.stringify(SIM.save(a))),
    b = SIM.load(race(T, 7, { mins: 30 }), d);
  expect(b.t).toBe(a.t);
  b.cars.forEach((c, i) => {
    expect(c.p).toBeCloseTo(a.cars[i].p, 6);
    expect(c.fuel).toBeCloseTo(a.cars[i].fuel, 6);
    expect(c.tyre).toBe(a.cars[i].tyre);
  });
  for (let i = 0; i < 60 / RACE.dt; i++) RACE.step(b);
  expect(b.cars.filter(c => c.mode === 'race').length).toBeGreaterThan(20);
  const m = new Map(),
    store = {
      getItem: k => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: k => m.delete(k),
      key: i => [...m.keys()][i],
      get length() {
        return m.size;
      },
    };
  SAVE.use(store);
  const S = { v: 1, track: { seed: 7 }, race: d };
  expect(SAVE.write(S, 1000)).toBe(true);
  expect(SAVE.load(2000, SIM.valid).state.race.t).toBe(a.t);
  m.set('pw.a', '{broken');
  m.set('pw.b', '{broken');
  const r = SAVE.load(3000, SIM.valid);
  expect(r.recovered).toBe(true);
  expect([...m.keys()].some(k => k.startsWith('pw.corrupt.'))).toBe(true);
});

/* the career: what is offered, what a race brings, the forecast the race keeps to, an old save */
test('the career: licences widen the offers, races pay, sponsors sign, the forecast comes true', () => {
  test.setTimeout(60000);
  const t = CAREER.team(3);
  CAREER.pitches(t);
  let O = [];
  for (let i = 0; i < 20; i++) O.push(...CAREER.offers(t));
  expect(O.every(e => LICENCE[0].mins.includes(e.mins))).toBe(true);
  expect(O.filter(e => e.club).every(e => e.fee === 0)).toBe(true);
  t.lic = 2;
  O = [];
  for (let i = 0; i < 30; i++) O.push(...CAREER.offers(t));
  expect(O.some(e => e.mins === 180)).toBe(true);
  expect(O.some(e => e.mins === 20)).toBe(true); // the sprints stay
  const t2 = CAREER.team(4);
  CAREER.pitches(t2);
  const m0 = t2.money;
  expect(CAREER.sign(t2, 0)).toBe(true);
  const ev = CAREER.offers(t2)[1];
  CAREER.enter(t2, ev);
  const out = CAREER.settle(t2, ev, [
    { pos: 1, done: true },
    { pos: 30, done: false },
  ]);
  expect(out.prize).toBe(CAREER.paid(ev, 1));
  expect(out.pay).toBeGreaterThan(0);
  expect(out.rep).toBeGreaterThan(0);
  expect(out.wages).toBeGreaterThan(0);
  expect(t2.money).toBe(m0 - ev.fee + out.prize + out.pay + out.bonus.reduce((a, b) => a + b.sum, 0) - out.wages);
  expect(t2.races).toBe(1);
  expect(CAREER.can(t2)).toBe(false);
  t2.rep = 999;
  t2.money = 1e6;
  expect(CAREER.upgrade(t2)).toBe(true);
  expect(t2.lic).toBe(1);
  for (let i = 0; i < 40; i++) {
    const e = CAREER.pick(t2, CAREER.offers(t2));
    CAREER.enter(t2, e);
    CAREER.quick(t2, e);
  }
  expect(t2.races).toBe(41);
  expect(t2.hist.length).toBe(30);
  expect(Number.isFinite(t2.money)).toBe(true);
  const e = CAREER.offers(CAREER.team(9))[2],
    T = track(e.track.seed),
    R = RACE.start(T, ENTRY.roll(e.seed, e.n, [0.3, 0.3], e.str), {
      seed: e.seed,
      mins: e.mins,
      wx: BIOMES[e.track.biome].wx,
    });
  expect(R.w.plan.filter(p => p[0] < R.len)).toEqual(CAREER.forecast(e));
  SAVE.use({
    m: new Map(),
    getItem(k) {
      return this.m.has(k) ? this.m.get(k) : null;
    },
    setItem(k, v) {
      this.m.set(k, String(v));
    },
    removeItem(k) {
      this.m.delete(k);
    },
    key(i) {
      return [...this.m.keys()][i];
    },
    get length() {
      return this.m.size;
    },
  });
  const R1 = RACE.start(T, ENTRY.roll(5, 26, [0.4, 0.4]), { seed: 5, mins: 30 });
  SAVE.write(
    { v: 1, at: 0, track: { seed: 5, biome: 'woods' }, cars: 26, rating: 0.4, next: 6, race: SIM.save(R1) },
    1000
  );
  const L = SAVE.load(2000, SIM.valid);
  expect(L.migrated).toBe(true);
  expect(L.state.v).toBe(SIM.v);
  expect(L.state.team.world.teams.length).toBe(18);
  expect(L.state.team.cars.length).toBe(2);
  expect(L.state.mode).toBe('race');
  expect(L.state.team.hq.workshop).toBe(1);
  expect(L.state.team.money).toBeGreaterThan(0);
  expect(L.state.team.staff.filter(p => p.role === 'driver').map(p => p.s.pace)).toEqual([0.4, 0.4]);
  expect(L.state.event.mins).toBe(30);
  expect(L.state.team.staff.every(p => p.tk === null)).toBe(true); // 7 → 8: nobody's training chosen yet
});

/* the people: hired, trained, tired by racing, rested; how they make a car faster */
test('people: hiring, training, fatigue, and what they do in a race', () => {
  test.setTimeout(60000);
  const t = CAREER.team(11);
  t.money = 1e6;
  const D = PEOPLE.of(t, 'driver');
  expect(D.length).toBe(2);
  expect(D.map(p => p.seat).sort()).toEqual([0, 1]);
  expect(t.market.length).toBe(5);
  const i = t.market.findIndex(p => p.role === 'driver');
  expect(PEOPLE.hire(t, i)).toBe(true);
  expect(PEOPLE.of(t, 'driver').length).toBe(3);
  const p = D[0],
    ov = PEOPLE.ov(p),
    g = PEOPLE.train(t, p.id);
  expect(g).not.toBe(null);
  expect(PEOPLE.ov(p)).toBeGreaterThan(ov);
  expect(PEOPLE.canTrain(t, p)).toBe(false);
  // what a training raises (the user): with nothing chosen the weakest stat, as before; the one chosen while it is short of the potential; then the weakest again
  {
    const q = PEOPLE.of(t, 'driver')[1],
      weak = Object.keys(q.s).reduce((a, b) => (q.s[b] < q.s[a] ? b : a));
    expect(q.tk).toBe(null);
    expect(PEOPLE.target(q)).toBe(weak);
    q.pot = 0.9;
    const s0 = q.s.pace,
      w0 = q.s[weak];
    PEOPLE.aim(t, q.id, 'pace');
    expect(PEOPLE.target(q)).toBe('pace');
    expect(PEOPLE.train(t, q.id).k).toBe('pace');
    expect(q.s.pace).toBeGreaterThan(s0);
    expect(q.s[weak]).toBe(w0);
    PEOPLE.aim(t, q.id, 'speed');
    expect(q.tk).toBe('pace');
    q.s.pace = q.pot;
    expect(PEOPLE.capped(q, 'pace')).toBe(true);
    expect(PEOPLE.target(q)).toBe(weak);
    PEOPLE.aim(t, q.id, 'rain');
    expect(q.tk).toBe('rain');
    PEOPLE.aim(t, q.id, 'pace');
    expect(q.tk).toBe('pace');
  } // (another role's stat cannot be chosen; one at the potential can, and the button says so; the team manager's trainings then go to the weakest)
  const ev = { name: 'x', mins: 360, n: 24, str: 0.3, purse: 50000, fee: 0, seed: 5 };
  const f0 = p.fat;
  PEOPLE.after(t, ev);
  expect(p.fat).toBeGreaterThan(f0);
  const spare = PEOPLE.of(t, 'driver').find(q => q.seat < 0);
  expect(spare.fat).toBeLessThan(p.fat);
  for (let k = 0; k < 4; k++) PEOPLE.after(t, { mins: 20 });
  expect(PEOPLE.canTrain(t, p)).toBe(true);
  expect(PEOPLE.fire(t, spare.id)).toBe(true);
  expect(PEOPLE.fire(t, D[0].id)).toBe(false); // two drivers stay
  // one of every other role stays (the user fired the only manager): a role of one is replaced by a hire, and the one there goes with a day's wage
  {
    const m = PEOPLE.of(t, 'mgr')[0];
    expect(PEOPLE.fire(t, m.id)).toBe(false);
    t.market[0] = PEOPLE.roll(t, 'mgr', 0.6);
    const n = t.market[0],
      cost = PEOPLE.hireCost(t, n),
      m0 = t.money;
    expect(cost).toBe(n.wage * STAFF.sign + m.wage * STAFF.part);
    expect(PEOPLE.hire(t, 0)).toBe(true);
    expect(PEOPLE.of(t, 'mgr')).toEqual([n]);
    expect(m0 - t.money).toBe(cost);
    const e = PEOPLE.of(t, 'eng')[0];
    expect(PEOPLE.fire(t, e.id)).toBe(false);
    t.market[0] = PEOPLE.roll(t, 'eng', 0.6);
    expect(PEOPLE.hire(t, 0)).toBe(true);
    expect(PEOPLE.of(t, 'eng').length).toBe(2);
    expect(PEOPLE.fire(t, e.id)).toBe(true);
    // the pit crews: up to three, the last one stays; the manager is never fired, two of them or one
    const c0 = PEOPLE.of(t, 'crew')[0];
    expect(PEOPLE.fire(t, c0.id)).toBe(false);
    for (let k = 0; k < 2; k++) {
      t.market[0] = PEOPLE.roll(t, 'crew', 0.5);
      expect(PEOPLE.hire(t, 0)).toBe(true);
    }
    expect(PEOPLE.of(t, 'crew').length).toBe(3);
    t.market[0] = PEOPLE.roll(t, 'crew', 0.5);
    expect(PEOPLE.hire(t, 0)).toBe(false);
    expect(PEOPLE.fire(t, c0.id)).toBe(true);
    expect(PEOPLE.of(t, 'crew').length).toBe(2);
    expect(PEOPLE.canFire(t, PEOPLE.of(t, 'mgr')[0])).toBe(false);
  }
  // a strong line-up beats a weak one in the same field
  // metres driven, nobody erring: what the people give is a few tenths of a per cent of pace, and one mistake more or less drowns it (the
  // review of 2026-12-06: it passed by a weak car's crash)
  const race2 = (q, sd) => {
    const T = track(sd),
      E = ENTRY.roll(sd, 24, [0.5, 0.5]);
    for (const e of E)
      if (e.mine)
        Object.assign(e, {
          dv: [{ pace: 0.5, cons: q, rain: q, night: q, stam: q, fat: 0 }],
          kit: { speed: q, care: q, setup: q, tyres: q, strat: q },
        });
    const K = RACE.K;
    RACE.K = { slip: 0, spin: 0, hit: 0 };
    try {
      const R = RACE.start(T, E, { seed: sd, mins: 40, weather: 'clear' });
      SIM.ahead(R, 2700);
      return R.cars.filter(c => c.mine).reduce((a, c) => a + c.p, 0);
    } finally {
      RACE.K = K;
    }
  };
  for (const sd of [5, 7, 9]) expect(race2(0.95, sd), 'seed ' + sd).toBeGreaterThan(race2(0.05, sd));
});

/* the base: a building costs, takes its hours, and gives what it says */
/* fatigue: two drivers in sprints stood at 100 and nothing brought it down (the user) — they rest between two races too; a better manager's
   logistics and the motorhome make them rest sooner (logistics did the opposite) */
test('people: drivers rest between races, sooner with logistics and the motorhome', () => {
  const t = CAREER.team(11),
    D = PEOPLE.of(t, 'driver');
  D.forEach(p => {
    p.fat = 1;
  });
  for (let k = 0; k < 30; k++) PEOPLE.after(t, { mins: 20 });
  for (const p of D) {
    expect(p.fat).toBeGreaterThan(0.15);
    expect(p.fat).toBeLessThan(0.6);
  }
  const after = (logis, mh) => {
    const u = CAREER.team(11),
      q = PEOPLE.of(u, 'driver')[0];
    PEOPLE.of(u, 'mgr').forEach(x => {
      x.s.logis = logis;
    });
    u.hq = Object.assign(u.hq || {}, { motorhome: mh });
    q.seat = -1;
    q.fat = 1;
    PEOPLE.after(u, { mins: 20 });
    return q.fat;
  };
  expect(after(0.2, 0)).toBeLessThan(0.9);
  expect(after(0.8, 0)).toBeLessThan(after(0.2, 0) - 0.05);
  expect(after(0.2, 3)).toBeLessThan(after(0.2, 0) - 0.05);
  const u = CAREER.team(11),
    q = PEOPLE.of(u, 'driver')[0];
  q.seat = -1;
  q.fat = 1;
  for (let k = 0; k < 4; k++) PEOPLE.after(u, { mins: 20 });
  expect(q.fat).toBeLessThan(0.5); // a resting one is fresh in a few races
});

/* the dark counts as much as the track is unlit: under floodlights all the way a good driver in the dark gains little, on a dark track a lot */
test('a driver good in the dark gains most where the track is unlit', () => {
  const T = track(5),
    R = race(T, 5, { mins: 20 }),
    q = R.cars[3],
    d = n => ({ pace: 0.5, cons: 0.5, rain: 0.5, night: n, stam: 0.5, fat: 0 });
  R.dark = 1;
  const gain = share => {
    T.litShare = share;
    q.dv = [d(0.9)];
    q.dr = 0;
    const hi = SIM.pace(R, q);
    q.dv = [d(0.1)];
    return hi / SIM.pace(R, q) - 1;
  };
  const lit = gain(1),
    dark = gain(0.05);
  expect(dark).toBeGreaterThan(lit * 3);
  expect(lit).toBeGreaterThan(0);
  R.dark = 0;
  expect(gain(0.05)).toBeCloseTo(0, 6);
});

test('the base: building takes money and time; the levels count', () => {
  const t = CAREER.team(2);
  t.money = 1e6;
  expect(BASE.lv(t, 'workshop')).toBe(1);
  expect(BASE.lv(t, 'sim')).toBe(0);
  const k0 = PEOPLE.lineup(t, 0).kit;
  expect(BASE.build(t, 'sim', 0)).toBe(true);
  expect(t.money).toBe(1e6 - HQ.sim.cost[1]);
  expect(BASE.build(t, 'tyres', 0)).toBe(false); // one at a time
  expect(BASE.tick(t, HQ.sim.hours[1] * 3600e3 - 1)).toBe(null);
  expect(BASE.tick(t, HQ.sim.hours[1] * 3600e3)).toBe('sim');
  expect(BASE.lv(t, 'sim')).toBe(1);
  expect(t.build).toBe(null);
  Object.assign(t.hq, { workshop: 3, tunnel: 2, tyres: 3, transport: 3 });
  const k1 = PEOPLE.lineup(t, 0).kit;
  expect(k1.setup).toBeGreaterThan(k0.setup + 0.1);
  expect(k1.tyres).toBeGreaterThan(k0.tyres + 0.1);
  expect(k1.fix).toBeLessThan(0.7);
  expect(CAREER.offers(t).length).toBe(5);
  const p = BASE.track(t);
  expect(p.base).toBe(true);
  expect(BIOMES[p.biome].city).toBeFalsy();
  const u = CAREER.team(3);
  u.money = 5e6;
  BASE.manage(u, 0);
  expect(u.build).not.toBe(null); // the team manager builds when there is plenty
});

/* the team's garage (the user, 2026-12-08: a car bought put the old one away, its upgrades lost): kept as it was, the full price paid; back
   into a seat, the one there taking its place; sold for what a dealer gives; full, or the money short of the full price, a car is traded in */
test('the garage keeps the cars a new one replaces, gives them back, sells them', () => {
  const t = CAREER.team(5);
  t.money = 3e6;
  expect(t.garage).toEqual([]);
  GARAGE.upgrade(t, 0, 'engine');
  const old = t.cars[0],
    m = t.money;
  expect(GARAGE.how(t, 0, 'arrow')).toBe('keep');
  expect(GARAGE.buy(t, 0, 'arrow')).toBe(true);
  expect(t.money).toBe(m - MODEL.arrow.price);
  expect(t.garage).toEqual([old]);
  expect(t.garage[0].up.engine).toBe(1);
  expect(GARAGE.seat(t, 0, 1)).toBe(true);
  expect(t.cars[1]).toBe(old);
  expect(t.garage.map(c => c.type)).toEqual(['box']); // car 2's box into the garage, the upgraded one in its seat
  const m1 = t.money,
    v = GARAGE.trade(t.garage[0]);
  expect(GARAGE.sell(t, 0)).toBe(true);
  expect(t.money).toBe(m1 + v);
  expect(t.garage).toEqual([]);
  expect(GARAGE.sell(t, 0)).toBe(false);
  t.garage = Array.from({ length: GARAGE.ROOM }, () => ({ type: 'box', up: { engine: 0, aero: 0, chassis: 0 } }));
  expect(GARAGE.how(t, 1, 'wedge')).toBe('trade');
  const m2 = t.money,
    p = GARAGE.price(t, 1, 'wedge');
  expect(GARAGE.buy(t, 1, 'wedge')).toBe(true);
  expect(t.money).toBe(m2 - p);
  expect(t.garage.length).toBe(GARAGE.ROOM);
  t.garage = [];
  t.money = MODEL.chisel.price - 1;
  expect(GARAGE.how(t, 0, 'chisel')).toBe(GARAGE.price(t, 0, 'chisel') <= t.money ? 'trade' : '');
  expect(GARAGE.how(t, 0, 'arrow')).toBe('');
  // a save of before has no garage: the migration gives it an empty one
  const S = SAVE.MIGRATIONS[8]({ v: 8, team: { cars: t.cars } });
  expect([S.v, S.team.garage]).toEqual([9, []]);
});

/* the garage: cars with a character, upgrades bounded by the base, a new model traded in; the paint and its names */
test('the garage: upgrades, a new car, the paint', () => {
  const t = CAREER.team(5);
  t.money = 2e6;
  const c = t.cars[0],
    s0 = GARAGE.stats(c);
  expect(c.type).toBe('box');
  expect(GARAGE.why(t, 0, 'aero')).toContain('wind tunnel'); // no tunnel, no aero
  expect(GARAGE.upgrade(t, 0, 'engine')).toBe(true);
  expect(GARAGE.upgrade(t, 0, 'engine')).toBe(true);
  expect(GARAGE.why(t, 0, 'engine')).toContain('workshop level 2');
  expect(GARAGE.stats(c).pace).toBeGreaterThan(s0.pace);
  expect(GARAGE.stats(c).fuel).toBeLessThan(s0.fuel);
  const k0 = PEOPLE.lineup(t, 0).kit,
    m = t.money,
    price = GARAGE.price(t, 0, 'arrow');
  expect(price).toBeLessThan(MODEL.arrow.price);
  expect(GARAGE.buy(t, 0, 'arrow', 'trade')).toBe(true);
  expect(t.money).toBe(m - price);
  expect(t.cars[0].up.engine).toBe(0);
  expect(t.garage).toEqual([]);
  const k1 = PEOPLE.lineup(t, 0).kit;
  expect(k1.pace).toBeGreaterThan(k0.pace + 0.3);
  expect(k1.soak).toBeGreaterThan(k0.soak);
  expect(PEOPLE.lineup(t, 1).kit.pace).toBe(MODEL.box.pace);
  // a fast car is faster, the driver the same (a race's result is too much at the mercy of a safety car to measure it by)
  const T = track(5),
    R = race(T, 5, { mins: 20 }),
    q = R.cars[3],
    kb = PEOPLE.lineup(t, 1).kit,
    ka = PEOPLE.lineup(t, 0).kit;
  q.kit = kb;
  const slow = SIM.pace(R, q);
  q.kit = ka;
  expect(SIM.pace(R, q)).toBeGreaterThan(slow * 1.004);
  expect(SIM.burn(q)).toBeGreaterThan(0);
  // paint: a colour changes the ink with it; the variant goes round eight; sponsors are the names: one is all over the car, of more the one that pays
  // most has the doors (and is paid more for them: nobody chooses, the user) and every one has a place
  GARAGE.colour(t, 0, 0xf4f4f0);
  expect(t.paint.pal[3]).toBe(0x17191d);
  GARAGE.colour(t, 0, 0x17191d);
  expect(t.paint.pal[3]).toBe(0xf4f4f0);
  expect(GARAGE.livery(t).brands).toEqual(Array(8).fill(-1));
  const v0 = GARAGE.cutOf(t.paint);
  GARAGE.cut(t, 1);
  expect(GARAGE.cutOf(t.paint)).toBe((v0 + 1) % 8);
  for (let k = 0; k < 2; k++) GARAGE.cut(t, -1);
  expect(GARAGE.cutOf(t.paint)).toBe((v0 + 7) % 8);
  const idx = n => BRANDS.findIndex(b => b.name === n);
  CAREER.pitches(t);
  CAREER.sign(t, 0);
  expect(new Set(GARAGE.livery(t).brands)).toEqual(new Set([idx(t.sponsors[0].name)]));
  CAREER.sign(t, 0);
  t.sponsors[0].per = 1000;
  t.sponsors[1].per = 9000;
  const n = t.sponsors.map(q => q.name),
    L = GARAGE.livery(t).brands;
  expect(GARAGE.names(t)[0]).toBe(n[1]);
  expect(t.main).toBe(n[1]);
  expect(L[0]).toBe(idx(n[1]));
  expect(new Set(L)).toEqual(new Set(n.map(idx)));
  const ev = CAREER.offers(t)[0],
    out = CAREER.settle(t, ev, [
      { pos: 5, done: true },
      { pos: 9, done: true },
    ]),
    a = t.sponsors.concat([]).length;
  expect(out.pay).toBeGreaterThan(0);
});

/* what a review of all the code found (2026-12-06) */
test('at the flag: the order goes by laps, and a car still running is classified, not retired', () => {
  test.setTimeout(120000);
  const T = track(5);
  for (const fine of [false, true]) {
    const R = race(T, 5, { mins: fine ? 6 : 60 });
    if (fine) {
      for (let i = 0; i < 40000 && !R.over; i++) RACE.step(R);
    } else SIM.ahead(R, 3600 + 1200);
    expect(R.over).toBe(true);
    const A = R.rank.filter(c => c.done);
    for (let i = 1; i < A.length; i++) expect(A[i].lap, `${fine} place ${i + 1}`).toBeLessThanOrEqual(A[i - 1].lap);
    for (const c of R.cars)
      if (c.mode !== 'out' && c.mode !== 'gone') expect(c.done, `${fine} car ${c.i} mode ${c.mode}`).toBe(true);
  }
});
/* a part slides on from racing speed, but stays by the track (it used to be found kilometres away) */
test('what comes off a car lies where it fell; a driver change is kept with the save; a team in debt may still race', () => {
  const T = track(7),
    R = race(T, 7, { mins: 30 });
  for (let i = 0; i < 1500; i++) RACE.step(R);
  const c = R.cars[5],
    x = c.x,
    z = c.z;
  RACE.part(R, c, 1, 12);
  const b = R.deb[R.deb.length - 1];
  for (let i = 0; i < 400; i++) RACE.step(R);
  expect(Math.hypot(b.x - x, b.z - z)).toBeLessThan(400);
  expect(Math.abs(b.o)).toBeLessThan(80);
  const q = R.cars[3];
  q.crew = [0.3, 0.7];
  q.dv = [
    { pace: 0.3, cons: 0.5, rain: 0.5, night: 0.5, stam: 0.5, fat: 0 },
    { pace: 0.7, cons: 0.5, rain: 0.5, night: 0.5, stam: 0.5, fat: 0 },
  ];
  q.dr = 1;
  q.rating = 0.7;
  const L = SIM.load(race(T, 7, { mins: 30 }), JSON.parse(JSON.stringify(SIM.save(R))));
  expect(L.cars[3].dr).toBe(1);
  expect(L.cars[3].rating).toBe(0.7);
  const t = CAREER.team(8);
  t.money = -500;
  const O = CAREER.offers(t),
    e = CAREER.pick(t, O);
  expect(e.fee).toBe(0);
  t.staff.push(PEOPLE.roll(t, 'eng', 0.3));
  const id = PEOPLE.of(t, 'eng')[0].id;
  expect(PEOPLE.fire(t, id)).toBe(false); // nobody is let go on credit (a second engineer: the only one never goes)
  // a long race for a team of six: the manager seats enough of them, and a lone driver does not grind to a halt
  const u = CAREER.team(9);
  u.lic = 3;
  u.money = 5e6;
  for (let i = 0; i < 12; i++) {
    PEOPLE.market(u);
    PEOPLE.manage(u);
  }
  expect(PEOPLE.lineup(u, 0).dv.length).toBeGreaterThanOrEqual(2);
  const car = R.cars[0];
  car.stint = 12 * 3600;
  expect(SIM.pace(R, car)).toBeGreaterThan(0.9);
});

/* the other teams: the same eighteen every time, a field drawn by the event's strength, the table, the season's end */
/* a rival's car by its team's strength (the user, 2026-12-10: the first car, Brakk 400 at 0.30, was slower than any rival's — a club team's 0.44 at the
   least): a club team's 0.30–0.42, a national one's 0.42–0.54, stronger as before */
test('rivals’ cars: a club team’s as slow as the first car, a national one’s from 0.42', () => {
  expect(WORLD.carPace(0.02)).toBeCloseTo(0.308, 2);
  expect(WORLD.carPace(0.3)).toBeCloseTo(0.42, 3);
  expect(WORLD.carPace(0.6)).toBeCloseTo(0.536, 3);
  expect(WORLD.carPace(0.9)).toBeCloseTo(0.584, 3);
  const t = CAREER.team(12),
    club = CAREER.event(t, true),
    E = ENTRY.roll(club.seed, club.n, [0.4, 0.4], club.str, WORLD.field(t, club)),
    P = E.filter(e => !e.mine).map(e => e.kit.pace);
  expect(Math.min(...P), P.join(' ')).toBeLessThan(0.4);
  expect(Math.min(...P)).toBeGreaterThanOrEqual(0.3);
});
test('the series: teams with names, points for the first ten, a season that ends and pays', () => {
  test.setTimeout(60000);
  const t = CAREER.team(12),
    W = t.world;
  expect(W.teams.length).toBe(18);
  expect(new Set(W.teams.map(q => q.name)).size).toBe(18);
  expect(t.name.length).toBeGreaterThan(3);
  const weak = CAREER.event(t, true),
    strong = Object.assign(CAREER.event(t), { str: 0.95, n: 26 }),
    mean = e => {
      const F = WORLD.field(t, e);
      return F.reduce((a, q) => a + q.str, 0) / F.length;
    };
  expect(mean(strong)).toBeGreaterThan(mean(weak) + 0.25);
  const E = ENTRY.roll(strong.seed, strong.n, [0.4, 0.4], strong.str, WORLD.field(t, strong));
  expect(E.length).toBe(26);
  expect(E.filter(e => e.mine).length).toBe(2);
  expect(new Set(E.map(e => e.no)).size).toBe(26);
  expect(E.filter(e => !e.mine).every(e => e.tid > 0 && e.dv.length === 3 && e.kit)).toBe(true);
  expect(ENTRY.roll(strong.seed, strong.n, [0.4, 0.4], strong.str, WORLD.field(t, strong)).map(e => e.paint)).toEqual(
    E.map(e => e.paint)
  ); // the same teams in the same paint
  const T = track(strong.track.seed),
    R = RACE.start(T, E, { seed: strong.seed, mins: 20, weather: 'clear' });
  SIM.ahead(R, 1800);
  expect(R.over).toBe(true);
  expect(R.cars.every(c => c.tid >= 0)).toBe(true);
  const out = WORLD.score(
      t,
      R.cars.map(c => ({ tid: c.tid, pos: c.pos, done: c.done }))
    ),
    sum = Object.values(W.pts).reduce((a, b) => a + b, 0);
  expect(sum).toBe(POINTS.reduce((a, b) => a + b, 0));
  expect(W.round).toBe(1);
  expect(WORLD.table(t).length).toBe(19);
  expect(WORLD.rival(t)).not.toBe(null);
  const m = t.money;
  for (let i = 0; i < SEASON.rounds - 1; i++) {
    const e = CAREER.pick(t, CAREER.offers(t));
    CAREER.enter(t, e);
    const q = CAREER.quick(t, e);
    if (i === SEASON.rounds - 2) expect(q.out.series.season).not.toBe(null);
  }
  expect(W.season).toBe(2);
  expect(W.round).toBe(0);
  expect(W.champs.length).toBe(1);
  expect(Object.keys(W.pts).length).toBe(0);
});

/* the pit crews (the user): the race in shifts, as many as the length asks and the team has; a crew tires with its hours, and a tired one is slower
   and fumbles more — one crew through six and a half hours against three in shifts */
test('pit crews work in shifts; a tired crew is slower and errs', () => {
  test.setTimeout(120000);
  const R = { t: 0, go: 0, len: 6 * 3600 },
    c = {
      kit: {
        crews: [
          { speed: 0.6, care: 0.6, fat: 0 },
          { speed: 0.6, care: 0.6, fat: 0.4 },
          { speed: 0.6, care: 0.6, fat: 0 },
        ],
      },
    };
  const at = h => {
    R.t = h * 3600;
    return SIM.crew(R, c);
  };
  expect(at(0.5).fat).toBeCloseTo(SHIFT.hour * 0.5, 3);
  expect(at(1.9).fat).toBeCloseTo(SHIFT.hour * 1.9, 3);
  expect(at(2.5).fat).toBeCloseTo(0.4 + SHIFT.hour * 0.5, 3);
  expect(at(4.01).fat).toBeLessThan(0.01);
  expect(at(5.9).speed).toBeLessThan(0.6); // each crew its own hours: the second came in tired, the third fresh
  expect(SIM.crew(R, { kit: { speed: 0.7, care: 0.2 } })).toEqual({ speed: 0.7, care: 0.2, fat: 0 }); // a rival's, or a save from before
  // the team: one crew through a 6.5-hour race is far more tired after it than each of three in shifts
  const tired = n => {
    const t = CAREER.team(5);
    for (let k = 1; k < n; k++) t.staff.push(PEOPLE.roll(t, 'crew', 0.3));
    for (const p of PEOPLE.of(t, 'crew')) p.fat = 0;
    PEOPLE.after(t, { mins: 390 });
    return Math.max(...PEOPLE.of(t, 'crew').map(p => p.fat));
  };
  expect(tired(1)).toBeGreaterThan(tired(3) * 2);
  // a race: every car's stops with one crew, worn out, against three fresh ones in shifts — sticking wheel nuts, seconds in the box
  const run = crews => {
    const p = TRACKGEN.roll(6),
      T = TRACKGEN.build(p);
    MAP.build(T, p);
    const E = ENTRY.roll(6, 20, [0.5, 0.5]);
    for (const e of E)
      e.kit = {
        speed: 0.5,
        care: 0.5,
        setup: 0.5,
        tyres: 0.5,
        strat: 0.5,
        pace: 0.5,
        crews: crews.map(q => Object.assign({}, q)),
      };
    const R = RACE.start(T, E, { seed: 6, mins: 390, weather: 'clear' }),
      plan = SIM.plan;
    let n = 0,
      slips = 0,
      hold = 0;
    SIM.plan = function (R, c) {
      const q = plan.call(this, R, c);
      if (q && !q.park) {
        n++;
        slips += q.slip ? 1 : 0;
        hold += q.hold;
      }
      return q;
    };
    try {
      SIM.ahead(R, 390 * 60 + 600);
    } finally {
      SIM.plan = plan;
    }
    return { n, slips: slips / n, hold: hold / n };
  };
  const one = run([{ speed: 0.5, care: 0.5, fat: 0.6 }]),
    three = run([0, 1, 2].map(() => ({ speed: 0.5, care: 0.5, fat: 0 })));
  expect(one.n).toBeGreaterThan(60);
  expect(one.slips).toBeGreaterThan(three.slips * 1.4); // (the time in the box as a whole is the fuel and the drivers too: two races, two mixes of stops)
});
/* a soak: sixty days of a career with nobody at the wheel, and a day-long race */
/* races: ~234 (over 300 before 2026-12-10 — the purse as long as the race, the team manager takes the long ones oftener) */
test('sixty days of the team manager: nothing breaks, nothing grows without end', () => {
  test.setTimeout(120000);
  const t = CAREER.team(21);
  CAREER.pitches(t);
  let now = 0,
    O = CAREER.offers(t),
    size = 0;
  for (let day = 0; day < 60; day++) {
    for (let n = 0; n < 40 && now < (day + 1) * 86400e3; n++) {
      BASE.tick(t, now);
      CAREER.manage(t, now);
      const e = CAREER.pick(t, O);
      CAREER.enter(t, e);
      const q = CAREER.quick(t, e);
      O = CAREER.offers(t);
      now += (e.mins + 7) * 60e3;
      expect(Number.isFinite(t.money + t.rep)).toBe(true);
      expect(q.out.res.length).toBe(2);
    }
    if (day === 9) size = JSON.stringify(t).length;
  }
  expect(t.races).toBeGreaterThan(200);
  expect(t.lic).toBeGreaterThanOrEqual(3);
  expect(t.staff.length).toBeLessThanOrEqual(12);
  expect(PEOPLE.of(t, 'driver').length).toBeLessThanOrEqual(6);
  expect(t.hist.length).toBeLessThanOrEqual(30);
  expect(t.world.season).toBeGreaterThan(20);
  expect(JSON.stringify(t).length).toBeLessThan(size * 1.5 + 4000); // the save does not swell
  expect(t.world.teams.every(q => q.str > 0 && q.str < 1)).toBe(true);
  expect(PEOPLE.strength(t)).toBeGreaterThan(0.3);
});
test('a race of twenty-four hours, worked out while away: it ends, everybody running is classified, the drivers took turns', () => {
  test.setTimeout(180000);
  const t = CAREER.team(22);
  t.lic = 5;
  t.money = 9e6;
  for (let i = 0; i < 14; i++) {
    PEOPLE.market(t);
    PEOPLE.manage(t);
  }
  const ev = Object.assign(CAREER.event(t), { mins: 1440, n: 26 }),
    T = track(ev.track.seed),
    L = [0, 1].map(k => PEOPLE.lineup(t, k)),
    E = ENTRY.roll(
      ev.seed,
      ev.n,
      L.map(l => l.rating),
      ev.str,
      WORLD.field(t, ev)
    );
  for (const e of E) if (e.mine) Object.assign(e, { dv: L[e.slot].dv, kit: L[e.slot].kit });
  const R = RACE.start(T, E, { seed: ev.seed, mins: ev.mins, wx: BIOMES[ev.track.biome].wx });
  for (let h = 0; h < 26 && !R.over; h++) SIM.ahead(R, 3600);
  expect(R.over).toBe(true);
  const mine = R.cars.filter(c => c.mine);
  for (const c of R.cars) {
    expect(Number.isFinite(c.p + c.fuel + c.wear)).toBe(true);
    if (c.mode !== 'out' && c.mode !== 'gone') {
      expect(c.done).toBe(true);
      expect(c.stops).toBeGreaterThan(8);
    }
  }
  expect(mine.every(c => c.crew.length >= 2)).toBe(true);
  expect(R.first.lap).toBeGreaterThan(400);
});

/* the review of 2026-12-05 */
test('the series: level on points the stronger first, the player by its drivers; what the series gives is in the race’s sums; an entered event keeps its field', () => {
  test.setTimeout(60000);
  const t = CAREER.team(31),
    T0 = WORLD.table(t),
    me = T0.find(x => x.q.mine),
    R0 = WORLD.rival(t);
  expect(me.pos).toBeGreaterThan(1);
  expect(R0.str).toBeGreaterThanOrEqual(PEOPLE.strength(t));
  expect(T0.slice(0, me.pos - 1).every(x => x.q.str >= PEOPLE.strength(t))).toBe(true); // nobody has points: the weak new team is not on top
  let seen = false;
  for (let i = 0; i < SEASON.rounds; i++) {
    const e = CAREER.pick(t, CAREER.offers(t));
    CAREER.enter(t, e);
    expect(e.field.length).toBe(WORLD.field(Object.assign({}, t), Object.assign({}, e, { field: null })).length);
    const rep = t.rep,
      money = t.money,
      q = CAREER.quick(t, e),
      o = q.out;
    expect(t.rep - rep).toBe(o.rep);
    expect(t.hist[0].rep).toBe(o.rep);
    if (o.series.season) {
      seen = true;
      expect(o.season).toBe(o.series.season.prize);
      expect(t.hist[0].sum).toBe(
        o.prize + o.pay + o.bonus.reduce((a, b) => a + b.sum, 0) + o.season - o.wages - (e.paid || 0)
      );
    }
  }
  expect(seen).toBe(true);
  const e = CAREER.pick(t, CAREER.offers(t));
  CAREER.enter(t, e);
  const F = WORLD.field(t, e).map(q => q.id + q.type + q.str);
  for (const q of t.world.teams) {
    q.type = 'arrow';
    q.str = 0.5;
  }
  expect(WORLD.field(t, e).map(q => q.id + q.type + q.str)).toEqual(F); // the season's end changed the teams: the race entered is still the one it was
  expect(SIM.KEEP).toContain('tid');
});
test('a save code from elsewhere carries no markup into the page', () => {
  const S = {
      v: SIM.v,
      mode: 'base',
      team: { name: '<img src=x onerror=alert(1)>', races: '"><b>', hist: [{ name: "a'b`c" }] },
    },
    r = SAVE.importCode(SAVE.exportCode(S));
  expect(r.state.team.name).toBe('img src=x onerror=alert(1)');
  expect(r.state.team.races).toBe('b');
  expect(r.state.team.hist[0].name).toBe('abc');
});

/* after the flag (the user, 2026-12-05): a slow lap, then into the pit lane and its garage, and there it stays — the paddock may wait a long while */
test('after the flag every car drives a slow lap and parks at its garage, a team mate beside the other; the same after a load and after time away', () => {
  test.setTimeout(120000);
  const T = track(5),
    R = race(T, 5, { mins: 6 });
  for (let i = 0; i < 300000 && !R.over; i++) RACE.step(R);
  expect(R.over).toBe(true);
  for (let i = 0; i < Math.round((T.lap * 2.6) / RACE.dt); i++) RACE.step(R);
  const live = L => L.cars.filter(c => c.mode !== 'out' && c.mode !== 'gone'),
    A = live(R);
  expect(A.length).toBeGreaterThan(15);
  expect(
    A.filter(c => !(c.mode === 'pit' && c.pit === 3 && c.v < 0.5)).map(c => [c.i, c.mode, c.pit, +c.v.toFixed(1)])
  ).toEqual([]);
  // two cars in one another: nearer than a car's length along and a car's width across
  const overlap = L => {
    let n = 0;
    for (const a of L)
      for (const b of L) if (a.i < b.i && Math.abs(RACE.apart(T, a.s, b.s)) < 4.6 && Math.abs(a.o - b.o) < 2.1) n++;
    return n;
  };
  expect(overlap(A)).toBe(0);
  const S = SIM.save(R),
    R2 = race(T, 5, { mins: 6 });
  SIM.load(R2, S);
  expect(overlap(live(R2))).toBe(0);
  for (let i = 0; i < 2000; i++) RACE.step(R2);
  expect(live(R2).every(c => c.mode === 'pit' && c.pit === 3 && c.v < 0.5)).toBe(true);
  // time away: the cars put in their places again, not where the screen left them
  const R3 = race(T, 5, { mins: 6 });
  SIM.load(R3, S);
  SIM.settle(R3, false);
  expect(live(R3).every(c => c.pit === 3)).toBe(true);
  expect(overlap(live(R3))).toBe(0);
  expect(new Set(live(R3).map(c => c.team)).size).toBeLessThan(live(R3).length); // (teams with both cars in: the mates stand beside each other)
});

/* the dirt of a car (the user, before the release: dirt and wear over a race, a new part clean): it grows with the distance, a dusty land and
   the desert give more dust, rain washes the dust off but not the grime, a part put on in the pits and new tyres are clean; saved rounded */
test('a car gathers dirt over a race; rain washes the dust, a new part is clean', () => {
  test.setTimeout(60000);
  const T = track(5),
    R = race(T, 5, { mins: 60, soil: [3, 0.5] });
  SIM.ahead(R, 1800);
  const on = R.cars.filter(c => c.mode === 'race'),
    g = c => c.dirt[0][0],
    s = c => c.dirt[0][1];
  for (const c of on) {
    expect(g(c)).toBeGreaterThan(0.1);
    expect(g(c)).toBeLessThan(1);
    expect(s(c)).toBeGreaterThan(0.2);
    expect(c.dirt[4][0]).toBeGreaterThan(c.stops ? 0 : g(c));
  }
  const c = on[0],
    d0 = s(c),
    g0 = g(c);
  R.w.plan = [[0, 'storm']];
  SIM.ahead(R, 600);
  expect(s(c)).toBeLessThan(d0 * 0.5);
  expect(g(c)).toBeGreaterThan(g0);
  c.off = 0b0011;
  c.call = { fuel: 0, tyre: 'W' };
  SIM.serve(R, c);
  expect(c.dirt[0]).toEqual([0, 0, 0]);
  expect(c.dirt[1]).toEqual([0, 0, 0]);
  expect(c.dirt[2][0]).toBeGreaterThan(0);
  expect(c.dirt[4]).toEqual([0, 0, 0]);
  const d = JSON.parse(JSON.stringify(SIM.save(R)));
  expect(d.cars[0].dirt[2][0]).toBe(Math.round(c.dirt[2][0] * 1000) / 1000);
  const old = JSON.parse(JSON.stringify(d));
  for (const q of old.cars) delete q.dirt;
  const b = SIM.load(race(T, 5, { mins: 60 }), old);
  expect(b.cars[0].dirt[0]).toEqual([0, 0, 0]); // a save from before: clean
  // back after a night the team manager raced on (the user, 2026-12-08): the race begun after it is as dirty as the time away made it, by the time alone
  const n = race(T, 5, { mins: 60, soil: [3, 0.5] });
  n.w.rain = 0;
  SIM.age(n, 8 * 3600);
  for (const q of n.cars) {
    expect(q.dirt[0][0]).toBeGreaterThan(0.9);
    expect(q.dirt[0][1]).toBeGreaterThan(0.5);
    expect(q.dirt[1][2]).toBeGreaterThan(0.5);
  }
  const w = race(T, 5, { mins: 60, soil: [3, 0.5] });
  w.w.rain = 0.8;
  SIM.age(w, 8 * 3600);
  for (const q of w.cars)
    for (const p of q.dirt)
      for (const v of p) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      } // the rain now washes, never below clean
  const city = race(T, 5, { mins: 60, soil: BIOMES.city.soil });
  SIM.ahead(city, 1800);
  expect(s(city.cars.find(q => q.mode === 'race'))).toBeLessThan(d0 / 3);
});
test("the paint's finish goes round gloss, matt, pearl", () => {
  expect(PAINT.FINISH.map(f => f[0])).toEqual(['GLOSS', 'MATT', 'PEARL']);
  expect([1, 0.15, 0.6, 0.62].map(g => PAINT.finish(g)[0])).toEqual(['GLOSS', 'MATT', 'PEARL', 'PEARL']);
});

/* the marshals' posts (the user, 2026-12-08): some a shelter, its marshals and a light panel, some flags only, some a panel alone by the barrier;
   a circuit more modern (more panels) or older (more flags) */
test('marshals’ posts of three kinds, mixed by the circuit', () => {
  test.setTimeout(120000);
  const all = [0, 0, 0],
    share = [];
  for (let seed = 1; seed <= 10; seed++) {
    track(seed);
    const n = [0, 0, 0];
    for (const q of MAP.posts) {
      n[q.kind]++;
      all[q.kind]++;
    }
    share.push(n[2] / MAP.posts.length);
  }
  for (const k of all) expect(k).toBeGreaterThan(5);
  expect(Math.max(...share) - Math.min(...share)).toBeGreaterThan(0.15);
});

/* the user, 2026-12-08: reputation can be lost (never below nothing) — a car in the last quarter of the field costs it; both cars at the back, the race
   costs reputation; one first and one last, less than the first alone; a car out counts as the last */
test('reputation is lost at the back of the field, never below nothing', () => {
  const ev = { n: 20, mins: 30, str: 0.4, purse: 10000 },
    r = c => CAREER.repOf(ev, c);
  expect(r({ pos: 1, done: true })).toBeGreaterThan(r({ pos: 2, done: true }));
  expect(r({ pos: 15, done: true })).toBeGreaterThan(0);
  expect(r({ pos: 17, done: true })).toBeLessThan(0);
  expect(r({ pos: 20, done: true })).toBeLessThan(0);
  expect(r({ pos: 9, done: false })).toBe(r({ pos: 20, done: true }));
  const race = res => {
    const t = CAREER.team(4);
    t.rep = 30;
    t.sponsors = [];
    const o = CAREER.settle(t, Object.assign({ fee: 0, paid: 0, name: 'Test' }, ev), res);
    return [o.rep, t.rep];
  };
  const [both] = race([
      { pos: 19, done: true },
      { pos: 20, done: true },
    ]),
    [mix] = race([
      { pos: 1, done: true },
      { pos: 20, done: true },
    ]),
    [one] = race([
      { pos: 1, done: true },
      { pos: 10, done: true },
    ]);
  expect(both).toBeLessThan(0);
  expect(mix).toBeGreaterThan(0);
  expect(mix).toBeLessThan(one);
  const t = CAREER.team(4);
  t.rep = 2;
  t.sponsors = [];
  const o = CAREER.settle(t, Object.assign({ fee: 0, paid: 0, name: 'Test' }, ev), [
    { pos: 20, done: true },
    { pos: 20, done: false },
  ]);
  expect([t.rep, o.rep]).toEqual([0, -2]); // what it shows is what it took
});
test('a change of reputation is written with its sign, and CAREER still signs sponsors', () => {
  expect([CAREER.signed(12), CAREER.signed(-4), CAREER.signed(0)]).toEqual(['+12', '−4', '+0']);
  const t = CAREER.team(3);
  CAREER.pitches(t);
  const n = t.sponsors.length;
  expect(CAREER.sign(t, 0)).toBe(true);
  expect(t.sponsors.length).toBe(n + 1);
});

/* the user, 2026-12-08: are the last and the best lap kept? Over a reload they are (KEEP); over time away the last lap stayed the one before it, and
   the next on the screen was timed from then — ten minutes. SIM.ahead times the laps it runs as RACE does */
test('the lap times survive a reload and time away: the last lap is a lap, and so is the next on the screen', () => {
  test.setTimeout(60000);
  const T = track(5),
    R = race(T, 5, { mins: 60 });
  while (R.t < 400) RACE.step(R);
  const D = JSON.parse(JSON.stringify(SIM.save(R))),
    b = SIM.load(race(T, 5, { mins: 60 }), D);
  expect(b.cars.map(c => [c.last, c.best, c.lapT])).toEqual(R.cars.map(c => [c.last, c.best, c.lapT]));
  SIM.ahead(R, 600);
  const on = R.cars.filter(c => c.mode === 'race'),
    last = on.map(c => c.last / T.lap).sort((a, b) => a - b),
    mid = last[last.length >> 1];
  expect(mid).toBeGreaterThan(0.95);
  expect(mid).toBeLessThan(1.25);
  for (const c of on) expect(R.t - c.lapT).toBeLessThan(T.lap * 2);
  const f = R.first,
    n = f.lap,
    fl = new Set();
  while (f.lap === n) {
    RACE.step(R);
    fl.add(R.flag);
  }
  expect(f.last / T.lap).toBeLessThan(fl.has('sc') || fl.has('fcy') ? 1.9 : 1.3); // a lap under the yellow or the safety car is a slow one
});

/* the user, 2026-12-08: the rain over and the track drying, under the safety car cars took wets and came in for slicks a lap or two later. On slicks they
   stay on slicks while the track dries within a few laps; a shower still sends the field to wets, and back once */
test('the rain over and the track drying, nobody goes to wets for a lap or two; a shower still sends them to wets and back', () => {
  test.setTimeout(120000);
  const T = track(5);
  let toW = 0,
    flips = 0;
  for (const at of [0.3, 0.45, 0.7]) {
    const R = race(T, 5, { mins: 50, weather: 'rain', wet: 1 });
    R.w.plan = [
      [0, 'rain'],
      [600, 'overcast'],
    ];
    while (R.t < 600 || R.w.wet > at) RACE.step(R);
    for (const c of R.cars) {
      c.tyre = 'M';
      c.wear = 0.45;
      c.call = null;
    }
    RACE.alarm(R, null, 100);
    if (R.flag !== 'sc') {
      R.flag = 'sc';
      R.scT = R.t;
      R.clearT = R.t + 70;
      R.sc.out = false;
    }
    const t0 = R.t;
    while (R.t < t0 + T.lap * 6 && !R.over) {
      RACE.step(R);
      for (const c of R.cars) if (c.tyre === 'W') toW++;
    }
  }
  expect(toW).toBe(0);
  const R = race(T, 5, { mins: 40, weather: 'clear' });
  R.w.plan = [
    [0, 'clear'],
    [400, 'rain'],
    [1100, 'overcast'],
  ];
  const seq = new Map(R.cars.map(c => [c.i, ['S']]));
  while (!R.over && R.t < 40 * 60) {
    RACE.step(R);
    for (const c of R.cars) {
      const s = seq.get(c.i),
        k = c.tyre === 'W' ? 'W' : 'S';
      if (s[s.length - 1] !== k) s.push(k);
    }
  }
  const S = [...seq.values()].map(s => s.join(''));
  expect(S.filter(s => s.includes('W')).length).toBeGreaterThan(R.cars.length * 0.8);
  expect(S.filter(s => /WSW/.test(s)).length).toBe(0);
  expect(S.filter(s => /WS/.test(s)).length).toBeGreaterThan(R.cars.length * 0.6);
});

/* the safety car's place in the pits (the user, 2026-12-08, at the base: after the paint a car stood for good at the pit lane's way out behind a
   car nobody knew): it was put 16 m past the last garage, which where the garages end near the way out is in the lane as it bends back to the
   track. Now RACE.box's place, clear of the lane; a car let go before its garage drives out past it — and a save with it in the lane is put right */
test('the safety car at home leaves the way out of the pits clear', () => {
  const p = { seed: 61321, biome: 'north', len: 2.3, elev: 0.35, cx: 0.3, vary: 0, base: true },
    T = TRACKGEN.build(p);
  MAP.build(T, p);
  const R = race(T, 61321, { mins: 600 }),
    S = R.sc,
    P = T.pit;
  expect(P.s1 + 16).toBeGreaterThan(P.a1 - P.t); // the garages end near the way out here
  S.out = true;
  S.mode = 'race';
  SIM.home(R);
  const lane = P.side * (RACE.at(T, T.w, S.s) / 2 + TRACKGEN.pitLane(T, S.ss));
  expect(Math.abs(S.o - lane)).toBeGreaterThan(4);
  const c = R.cars[0];
  RACE.show(R, c, true);
  for (let i = 0; i < 40; i++) RACE.step(R);
  RACE.show(R, c, false);
  let t = 0;
  while (c.mode === 'pit' && t < 60) {
    RACE.step(R);
    t += RACE.dt;
  }
  expect(c.mode).toBe('race');
  S.p = Math.floor(S.p / T.L) * T.L + P.s1 + 16;
  RACE.fix(R, S);
  S.o = RACE.lane(R, S, S.ss);
  const D = SIM.save(R),
    R2 = race(T, 61321, { mins: 600 });
  SIM.load(R2, D);
  expect(Math.abs(R2.sc.ss - RACE.box(R2, R2.sc))).toBeLessThan(0.5); // a save of before
});

/* under the safety car the field closes up behind it (the user, 2026-12-08: everybody went slowly, nobody closed up — a car was slow within
   60 m of the one ahead, and a field 40–80 m apart all was): only a car in the queue (25 m) goes at the queue's pace, the others on to it, the
   safety car slower once the leader is behind it. Four minutes after the safety car is out the field is in a queue, a car every 20 or 30 m */
test('under the safety car the field closes up behind it', () => {
  test.setTimeout(120000);
  const med = [];
  for (const seed of [5, 14, 21]) {
    const T = track(seed),
      R = race(T, seed, { mins: 60 });
    while (R.t < 600) RACE.step(R);
    R.flag = 'green';
    RACE.alarm(R, null, 0);
    R.clearT = R.t + 900;
    while (R.sc.mode === 'pit' && R.t < 900) RACE.step(R);
    const t0 = R.t;
    while (R.t < t0 + 240) RACE.step(R); // from when the safety car is out (it may wait for the leader in its box a minute and more), and out for all of it: a short one went in and a restart's crash brought it out again
    const C = R.cars.filter(c => c.mode === 'race').sort((a, b) => a.pos - b.pos),
      gaps = C.slice(1)
        .map((c, i) => RACE.apart(T, c.s, C[i].s))
        .sort((a, b) => a - b);
    med.push(gaps[gaps.length >> 1]);
  }
  expect(Math.max(...med), JSON.stringify(med)).toBeLessThan(35);
});

/* a driver's car (the user, 2026-12-09: in the team panel no driver moved): with two drivers the button swaps them; with a third the one moved
   off car 2 rests and the third takes the car; a car always keeps a driver */
test('a driver is put in the other car, and the cars keep a driver each', () => {
  const t = CAREER.team(5),
    D = () => PEOPLE.of(t, 'driver'),
    seats = () => D().map(p => p.seat);
  expect(D().length).toBe(2);
  const [a, b] = D(),
    s0 = [a.seat, b.seat];
  PEOPLE.seat(t, a.id);
  expect([a.seat, b.seat]).toEqual([s0[1], s0[0]]);
  PEOPLE.seat(t, a.id);
  expect([a.seat, b.seat]).toEqual(s0);
  const c = Object.assign(JSON.parse(JSON.stringify(b)), { id: 9999, seat: -1, fat: 0 });
  t.staff.push(c);
  const one = D().find(p => p.seat === 1);
  PEOPLE.seat(t, one.id);
  expect(one.seat).toBe(-1);
  expect(c.seat).toBe(1);
  for (const k of [0, 1]) expect(seats()).toContain(k);
});

/* time away worked out (SIM.ahead): a car that goes out stands off the road, and is taken away when the yellow ends, as on the screen (the user,
   2026-12-09: after the wallpaper came back a car stood on the racing line under green, unseen by everybody, and was hit). Mistakes made common */
test('after time away no car out is left on the road', () => {
  test.setTimeout(60000);
  const k0 = RACE.K.spin;
  RACE.K.spin = k0 * 40;
  let outs = 0,
    bad = [];
  try {
    for (const seed of [5, 14, 21]) {
      const T = track(seed),
        R = race(T, seed, { mins: 120 });
      while (R.t < 120) RACE.step(R);
      for (let n = 0; n < 12; n++) {
        SIM.ahead(R, 300);
        for (const c of R.cars)
          if (c.mode === 'out') {
            outs++;
            if (R.flag === 'green' || Math.abs(c.o) < RACE.at(T, T.w, c.s) / 2 + 2)
              bad.push([seed, n, R.flag, +c.o.toFixed(1)]);
          }
      }
      const D = SIM.save(R),
        R2 = race(T, seed, { mins: 120 });
      SIM.load(R2, D);
      if (R2.flag === 'green' && R2.cars.some(c => c.mode === 'out')) bad.push([seed, 'load']);
    }
  } finally {
    RACE.K.spin = k0;
  }
  expect(bad).toEqual([]);
  expect(outs).toBeGreaterThan(0);
});

/* the teams' gambles on the weather (the user, 2026-12-08; the kit's `bet` from STYLE): the bold go to slicks first on a drying track and wait
   before wets as the rain comes, the careful keep their wets longer and take them sooner; the race says when it paid and when it did not */
test('the bold gamble on slicks, the careful keep their wets; the race says whether it paid', () => {
  test.setTimeout(300000);
  const dry = { 1: [], '-1': [], 0: [] },
    wetT = { 1: [], '-1': [], 0: [] },
    wetW = { 1: [], '-1': [], 0: [] },
    said = [],
    boxed = [];
  // six showers: when the rain finds a car on its lap moves a mean by ±0.03 over three (the margin there was 0.10 against 0.08 asked)
  for (const [seed, plan] of [
    [
      5,
      [
        [0, 'clear'],
        [400, 'rain'],
        [1100, 'overcast'],
      ],
    ],
    [
      14,
      [
        [0, 'clear'],
        [500, 'rain'],
        [800, 'fair'],
      ],
    ],
    [
      21,
      [
        [0, 'rain'],
        [300, 'fair'],
      ],
    ],
    [
      3,
      [
        [0, 'clear'],
        [450, 'rain'],
        [1000, 'fair'],
      ],
    ],
    [
      9,
      [
        [0, 'clear'],
        [350, 'storm'],
        [900, 'overcast'],
      ],
    ],
    [
      11,
      [
        [0, 'clear'],
        [600, 'rain'],
        [1200, 'fair'],
      ],
    ],
  ]) {
    const T = track(seed),
      R = race(T, seed, { mins: 40, weather: plan[0][1], wet: plan[0][1] === 'rain' ? 1 : 0 });
    R.w.plan = plan;
    R.cars.forEach(c => {
      if (c.mine) c.kit.strat = 0.95;
      else c.kit.bet = [1, -1, 0][c.team % 3];
    });
    const was = new Map(R.cars.map(c => [c.i, c.tyre === 'W'])),
      seen = new Set(),
      why = new Map();
    let acc = 0; // only the stops for the weather: a repair or a cheap stop under yellow takes what the track wants then
    while (!R.over && R.t < 30 * 60) {
      RACE.step(R);
      if ((acc += RACE.dt) >= 0.5) {
        const n0 = R.mo ? R.mo.list.length : 0;
        MOMENTS.scan(R, acc);
        acc = 0;
        for (const m of R.mo.list.slice(n0))
          if (m.k === 'bet' && (m.bet === 'slicks' || m.bet === 'early'))
            boxed.push(R.cars[m.cars[0]].mode === 'pit' || R.cars[m.cars[0]].stops > 0);
      }
      for (const c of R.cars) {
        if (c.call) why.set(c.i, c.call.why);
        const w = c.tyre === 'W';
        if (w !== was.get(c.i)) {
          was.set(c.i, w);
          if (c.mine || !(why.get(c.i) || []).includes('weather')) continue;
          if (w && !seen.has(c.i)) {
            seen.add(c.i);
            wetT[c.kit.bet].push(R.t);
            wetW[c.kit.bet].push(R.w.wet);
          }
          if (!w) dry[c.kit.bet].push(R.w.wet);
        }
      }
    }
    said.push(
      ...R.mo.list
        .filter(m => m.k.startsWith('bet'))
        .map(m => Object.assign({ mine: m.cars.some(i => R.cars[i].mine) }, m))
    );
  }
  const mean = A => A.reduce((a, b) => a + b, 0) / Math.max(1, A.length),
    m = {
      dry: [1, 0, -1].map(b => +mean(dry[b]).toFixed(3)),
      wetT: [1, 0, -1].map(b => Math.round(mean(wetT[b]))),
      wetW: [1, 0, -1].map(b => +mean(wetW[b]).toFixed(3)),
      n: [1, 0, -1].map(b => wetW[b].length),
    };
  expect(m.dry[0], JSON.stringify(m)).toBeGreaterThan(m.dry[1] + 0.08);
  expect(m.dry[1], JSON.stringify(m)).toBeGreaterThan(m.dry[2] + 0.02);
  expect(m.wetW[0], JSON.stringify(m)).toBeGreaterThan(m.wetW[2] + 0.05);
  expect(m.wetW[2]).toBeLessThan(m.wetW[1]); // to wets on a wetter track the bolder (when, in seconds, hangs on where the rain finds a car on its lap)
  const k = new Set(said.map(x => x.k));
  expect([...k].sort(), said.map(x => x.text).join(' / ')).toEqual(['bet', 'betLost', 'betWon']);
  for (const x of said) expect(x.text).not.toMatch(/[{}]|undefined|NaN/);
  expect(said.filter(x => x.mine).length, said.map(x => x.text).join(' / ')).toBeGreaterThan(0); // ours too: its engineer's (SIM.bet)
  expect(boxed.length).toBeGreaterThan(0);
  expect(boxed.every(Boolean)).toBe(true); // a gamble made by a stop is said in the box (the user, 2026-12-09), not at the call
});

/* the player's team has no character, and its engineer may still gamble — any of the four (the user, 2026-12-09): the better its strategy, the
   oftener and the righter. As the rain comes, on slicks: a short rain is sat out, a long one met with wets; as it dries, on wets: slicks early
   unless it comes back */
test('our engineer gambles too: the better, the oftener and the righter', () => {
  const T = track(5),
    R = race(T, 5, { mins: 60, weather: 'clear' }),
    c = R.cars.find(q => q.mine),
    lap = T.lap,
    out = {};
  for (const st of [0.1, 0.9]) {
    c.kit.strat = st;
    let n = 0,
      bets = 0,
      right = 0;
    for (let k = 0; k < 160; k++) {
      const t0 = 600 + k * 53,
        len = k % 2 ? lap * 1.5 : lap * 9,
        dry = k % 4 >= 2;
      R.w.plan = [
        [0, 'clear'],
        [t0, 'rain'],
        [t0 + len, 'fair'],
        ...(dry && k % 8 >= 4
          ? [
              [t0 + len + lap * 2, 'rain'],
              [t0 + len + lap * 12, 'fair'],
            ]
          : []),
      ];
      if (dry) {
        R.t = t0 + len + 20;
        R.w.rain = 0;
        c.tyre = 'W';
      } else {
        R.t = t0 + 20;
        R.w.rain = 0.6;
        c.tyre = 'M';
      }
      const b = SIM.bet(R, c),
        want = dry ? (k % 8 >= 4 ? -1 : 1) : len < lap * 3 ? 1 : -1;
      n++;
      if (b) {
        bets++;
        if (b === want) right++;
      }
    }
    out[st] = { bets: bets / n, right: right / Math.max(1, bets) };
  }
  expect(out[0.9].bets, JSON.stringify(out)).toBeGreaterThan(out[0.1].bets + 0.15);
  expect(out[0.9].right).toBeGreaterThan(0.78);
  expect(out[0.1].right).toBeLessThan(0.7);
  const r = R.cars.find(q => !q.mine);
  r.kit.bet = undefined;
  expect(SIM.bet(R, r)).toBe(0);
  r.kit.bet = -1;
  expect(SIM.bet(R, r)).toBe(-1); // a rival: its team's character, none without one
});

/* the way to the flag (the user, 2026-12-09: half the field, the leader too, came in for fuel on the last lap with half a lap in the tank): a car
   stops for fuel only if what it has does not reach its own flag and the slow lap after it to the garages (the review and the user, 2026-12-10: it
   counted to the flag alone, and a car ran dry after it); and the fuel put in — at the start, at a stop — reaches both (the user: so that it comes
   up less often) */
test('nobody comes in for fuel on the way to the flag it can reach; a sprint needs no fuel stop', () => {
  test.setTimeout(180000);
  for (const [seed, mins, kgLaps] of [
    [5, 12, 1.4],
    [14, 20, 2],
    [21, 20, 2.6],
  ]) {
    const T = track(seed),
      R = race(T, seed, { mins });
    while (R.t - R.go < R.len - T.lap * 0.3) RACE.step(R);
    for (const c of R.cars) c.fuel = T.L * SIM.burn(c) * kgLaps;
    const bad = [];
    while (!R.over && R.t < mins * 60 + 900) {
      const was = new Map(R.cars.map(c => [c.i, c.call]));
      RACE.step(R);
      for (const c of R.cars)
        if (
          c.call &&
          !was.get(c.i) &&
          !c.call.park &&
          c.call.why.includes('fuel') &&
          c.fuel >= (SIM.toFlag(R, c) + T.L + T.pit.s1) * SIM.burn(c) * 1.02
        )
          bad.push(c.no);
    } // the plan keeps 2 % (a car with 0.14 of a lap for 0.14 came in)
    expect(bad, `seed ${seed}`).toEqual([]);
    expect(R.over).toBe(true);
    expect(
      R.cars.filter(c => c.done && c.fuel <= 0).map(c => c.no),
      `seed ${seed}: parked dry`
    ).toEqual([]);
  }
  for (const [seed, mins] of [
    [5, 12],
    [14, 20],
    [11, 15],
    [9, 25],
  ]) {
    const T = track(seed),
      R = race(T, seed, { mins }),
      why = [];
    while (!R.over && R.t < mins * 60 + 900) {
      const was = new Map(R.cars.map(c => [c.i, c.call]));
      RACE.step(R);
      for (const c of R.cars) if (c.call && !was.get(c.i) && !c.call.park) why.push(...c.call.why);
    }
    expect(
      why.filter(w => w === 'fuel'),
      `seed ${seed}`
    ).toEqual([]);
    expect(
      R.cars.filter(c => c.done && c.fuel <= 0).map(c => c.no),
      `seed ${seed}: parked dry`
    ).toEqual([]);
  } // the slow lap after the flag counted too (the user)
});

/* escape roads past long chicanes (the user, 2026-12-09; TRACKGEN.escapes): on one circuit in ten, off the track and far from
   its other parts, half of them with blocks to be gone round; a car that misses its braking takes one and comes back after the chicane */
test('escape roads: where they go, and cars that take them come back', () => {
  test.setTimeout(240000);
  let n = 0,
    tracks = 0,
    bol = 0;
  const seeds = [];
  for (let seed = 1; seed <= 120; seed++) {
    const T = TRACKGEN.build(TRACKGEN.roll(seed));
    if (!T.esc.length) continue;
    tracks++;
    n += T.esc.length;
    if (seeds.length < 4) seeds.push(seed);
    for (const E of T.esc) {
      bol += E.bol.length ? 1 : 0;
      expect(E.x.every(Number.isFinite) && E.z.every(Number.isFinite)).toBe(true);
      expect(E.L).toBeGreaterThan(100);
      let near = 1e9;
      for (let q = 0; q < E.x.length; q += 3)
        for (let i = 0; i < T.N; i += 3) {
          const far = (i - E.i0 + T.N) % T.N > ((E.i1 - E.i0 + T.N) % T.N) + 40 && (E.i0 - i + T.N) % T.N > 40;
          if (far) near = Math.min(near, Math.hypot(T.x[i] - E.x[q], T.z[i] - E.z[q]) - T.w[i] / 2 - E.w / 2);
        }
      expect(near, `seed ${seed}`).toBeGreaterThan(15);
    }
  }
  expect(tracks).toBeGreaterThan(6);
  expect(bol).toBeGreaterThan(2);
  expect(bol).toBeLessThan(n);
  let taken = 0,
    back = 0,
    left = 0,
    nan = 0;
  for (const seed of seeds) {
    const T = track(seed),
      R = race(T, seed, { mins: 20 }),
      was = new Map();
    while (!R.over && R.t < 20 * 60 + 300) {
      RACE.step(R);
      for (const c of R.cars) {
        const m = was.get(c.i);
        if (c.mode === 'esc' && m !== 'esc') taken++;
        if (m === 'esc' && c.mode !== 'esc') back++;
        if (!Number.isFinite(c.x + c.z + c.p)) nan++;
        was.set(c.i, c.mode);
      }
    }
    left += R.cars.filter(c => c.mode === 'esc' || c.mode === 'back').length;
  }
  expect(taken, `taken ${taken}`).toBeGreaterThan(2);
  expect(back).toBe(taken);
  expect(left).toBe(0);
  expect(nan).toBe(0); // (an expect a car a step: three million, the test ran for minutes)
});

/* steep banking on a corner or two (the user, 2026-12-09; TRACKGEN.banking): on three circuits in ten but the street ones (2026-12-10: two in five), 8–20°, taken faster than flat */
test('steeply banked corners: how often, how steep, and faster', () => {
  test.setTimeout(120000);
  let n = 0,
    faster = 0,
    flatOut = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const T = TRACKGEN.build(TRACKGEN.roll(seed));
    let m = 0;
    for (let i = 0; i < T.N; i++) m = Math.max(m, Math.abs(T.steep[i]));
    if (!m) continue;
    n++;
    expect((Math.atan(m) * 180) / Math.PI).toBeLessThan(20.5);
    // the slowest of the banked stretch, banked and flat (a corner taken flat out either way says nothing)
    const span = [],
      low = v => Math.min(...span.map(i => v[i]));
    for (let i = 0; i < T.N; i++) if (Math.abs(T.steep[i]) > m * 0.6) span.push(i);
    const st = T.steep;
    T.steep = null;
    const flat = low(speedProfile(T).v);
    T.steep = st;
    const bank = low(speedProfile(T).v);
    if (flat > 0.95 * 77) flatOut++;
    else if (bank > flat * 1.03) faster++;
  }
  expect(n).toBeGreaterThan(80 * 0.12);
  expect(n).toBeLessThan(80 * 0.4);
  expect(faster, `${faster} of ${n - flatOut}`).toBeGreaterThan((n - flatOut) * 0.7);
});

/* a team's two cars come in on different laps (the user, 2026-12-09: in long races both came in at once and the lane jammed) */
test('in a long race a team’s two cars do not come in together', () => {
  test.setTimeout(240000);
  const T = track(21),
    R = race(T, 21, { mins: 150 }),
    entered = new Map();
  let both = 0,
    stops = 0;
  while (!R.over && R.t < 150 * 60 + 900) {
    const was = new Map(R.cars.map(c => [c.i, c.mode]));
    RACE.step(R);
    for (const c of R.cars)
      if (c.mode === 'pit' && was.get(c.i) !== 'pit' && !(c.call && c.call.park)) {
        stops++;
        const m = R.cars.find(e => e !== c && e.team === c.team);
        if (m && entered.has(m.i) && R.t - entered.get(m.i) < 45) both++;
        entered.set(c.i, R.t);
      }
  }
  expect(stops).toBeGreaterThan(40);
  expect(both, `${both} of ${stops}`).toBeLessThan(stops * 0.08);
  expect(R.cars.filter(c => c.done && c.fuel <= 0).length).toBe(0); // without it 22 of 92
});

/* a damaged car (the HUD's DAMAGED, over 0.3) comes in for repairs under a yellow, not under green nor in the last three laps (the user, 2026-12-11) */
test('damaged, it is repaired under the yellow', () => {
  const T = track(3),
    R = race(T, 3, { mins: 60 });
  for (let i = 0; i < 240 / RACE.dt; i++) RACE.step(R);
  const c = R.cars.find(
    e =>
      e.mode === 'race' &&
      !e.call &&
      !e.sc &&
      !e.hurt &&
      !R.cars.some(m => m !== e && m.team === e.team && (m.call || m.mode === 'pit'))
  );
  const f = R.flag,
    len = R.len,
    must = R.must,
    at = (flag, hurt) => {
      R.flag = flag;
      c.hurt = hurt;
      const q = SIM.plan(R, c);
      return q ? q.why.join() : '';
    };
  try {
    expect(at('green', 0.4)).toBe('');
    expect(at('sc', 0.2)).toBe('');
    expect(at('sc', 0.4)).toBe('cheap,repair');
    expect(at('fcy', 0.4)).toBe('cheap,repair');
    expect(at('green', 0.6)).toBe('repair');
    R.must = 0;
    R.len = R.t - R.go + T.lap * 2;
    expect(at('sc', 0.4)).toBe('');
  } finally {
    R.flag = f;
    R.len = len;
    R.must = must;
    c.hurt = 0;
  }
});
/* no stop under yellow for nothing (the user, 2026-12-09: ours came in under the safety car twice running on fresh tyres and a full tank, 47
   minutes from the end — softs short of the flag by a lap, softs again at the stop; then drivers of 20 minutes brought in at every yellow, and a
   stop for the rules followed by one for the driver 8 minutes later): five yellows in three hours, no car in under yellow within 20 minutes of
   its last stop, nobody's stint past its limit, nobody dry */
test('under a safety car nobody comes in for nothing', () => {
  test.setTimeout(240000);
  const T = track(3),
    R = race(T, 3, { mins: 180 }),
    was = new Map(),
    last = new Map();
  let again = 0,
    cheap = 0,
    sc = 0;
  while (!R.over && R.t < 180 * 60 + 600) {
    const f = R.flag;
    RACE.step(R);
    if (f !== 'sc' && R.flag === 'sc') sc++;
    for (const c of R.cars) {
      if (c.call && !was.get(c.i) && !c.call.park) {
        if (c.call.why.includes('cheap') && !c.call.why.includes('repair')) {
          cheap++;
          if (last.has(c.i) && R.t - last.get(c.i) < 1200) again++;
        }
        last.set(c.i, R.t);
      }
      was.set(c.i, c.call);
    }
  }
  expect(sc).toBeGreaterThan(2);
  expect(cheap).toBeGreaterThan(10);
  expect(again, `${again} of ${cheap}`).toBeLessThanOrEqual(1);
  expect(Math.max(...R.cars.map(c => c.stint))).toBeLessThan(STINT);
  expect(R.cars.filter(c => c.done && c.fuel <= 0).length).toBe(0); // 31 of 85 before
});

/* the compound for the stint (the user, 2026-12-09: no hards were ever fitted, not in 24 hours — more than an hour to go was always mediums):
   four hours of a desert's afternoon run mostly on hards, as long of a night mostly on mediums */
test('hards in the heat, mediums at night', () => {
  test.setTimeout(120000);
  const T = track(21),
    km = o => {
      const R = race(T, 21, Object.assign({ mins: 240 }, o)),
        K = { S: 0, M: 0, H: 0, W: 0 },
        use = SIM.use;
      SIM.use = function (R2, c, d, dt) {
        use.call(this, R2, c, d, dt);
        if (!c.done) K[c.tyre] += d;
      };
      try {
        SIM.ahead(R, 240 * 60 + 600);
      } finally {
        SIM.use = use;
      }
      const t = K.S + K.M + K.H + K.W;
      return { S: +(K.S / t).toFixed(2), M: +(K.M / t).toFixed(2), H: +(K.H / t).toFixed(2) };
    };
  const day = km({ heat: 1 }),
    night = km({ heat: 0.45, dark: Array(40).fill(1) });
  expect(day.H, JSON.stringify({ day, night })).toBeGreaterThan(0.6);
  expect(night.H).toBeLessThan(0.1);
  expect(night.M).toBeGreaterThan(0.7);
});

/* the user, 2026-12-10: a 6-hour race's best laps 31–60 s on a lap of 83 — SIM.ahead brought the field up behind the safety car in a moment, and the lap
   that jump was in was timed */
test('time away times only real laps: a car brought up to the queue in a moment has no lap of 30 s', () => {
  for (const seed of [7956, 5]) {
    const T = track(seed),
      R = race(T, seed, { mins: 360 });
    while (R.t < R.go + 60) RACE.step(R);
    SIM.ahead(R, 6 * 3600);
    for (const c of R.cars) if (c.best) expect(c.best, `seed ${seed}`).toBeGreaterThan(T.lap * 0.9);
  }
});

/* the user, 2026-12-10: a team of good drivers lost $39k in a 6-hour race it won — the wages are by the hour, the sponsors paid by the race */
test('the money follows the length of a race: the purse as long as it, the sponsors more past 30 minutes, a long race worth running', () => {
  expect(CAREER.purse(360, 0.5) / CAREER.purse(30, 0.5)).toBeCloseTo(12, 1);
  const t = CAREER.team(22);
  t.sponsors = [9800, 10800, 13700].map((per, i) => ({
    name: BRANDS[i].name,
    what: '',
    left: 5,
    races: 5,
    per,
    goal: { k: 'win', need: 9 },
    bonus: 0,
    have: 0,
    got: false,
  }));
  const s = t.sponsors[0];
  expect(CAREER.pays(t, s, 20)).toBe(CAREER.pays(t, s, 30));
  expect(CAREER.pays(t, s, 360) / CAREER.pays(t, s, 30)).toBeCloseTo(12 ** 0.6, 1);
  for (const p of t.staff) p.wage = 442600 / t.staff.length; // the user's: $442,600 a day
  const ev = { name: 'x', mins: 360, n: 24, str: 0.48, purse: CAREER.purse(360, 0.48), fee: 9000, seed: 5 },
    out = CAREER.settle(t, ev, [
      { pos: 1, done: true },
      { pos: 8, done: true },
    ]);
  expect(out.prize + out.pay - out.wages - ev.fee).toBeGreaterThan(50000);
});

/* the user, 2026-12-10: back after twenty hours of a 24-hour race the track should show what happened — a car let go is noted (RACE.mark) for its marks
   (js/marks.js draws them again), time away notes its own, the last RACE.MK are kept, a save keeps them */
test('the marks of a long race: a car let go is noted, time away notes its own, the last of them kept by a save', () => {
  const T = track(5),
    R = race(T, 5, { mins: 1440 });
  while (R.t < R.go + 30) RACE.step(R);
  const c = R.cars[3];
  RACE.loose(R, c, 2, 'spin');
  expect(R.mk.length).toBe(1);
  expect(R.mk[0][0]).toBe(1);
  expect(R.mk[0][7]).toBe(0);
  expect(Math.abs(R.mk[0][1] - c.s)).toBeLessThan(0.1);
  // ~7.5 an hour away: RACE.MK keeps a whole day's
  SIM.ahead(R, 20 * 3600);
  expect(R.mk.length).toBeGreaterThan(100);
  expect(R.mk.length).toBeLessThanOrEqual(RACE.MK);
  expect(R.mk.every((q, k) => q[7] === (k ? 1 : 0) && Number.isFinite(q[1] + q[2] + q[3] + q[4] + q[5] + q[8]))).toBe(
    true
  ); /* the first, the screen's */
  const D = JSON.parse(JSON.stringify(SIM.save(R))),
    R2 = SIM.load(race(T, 5, { mins: 1440 }), D);
  expect(R2.mk).toEqual(R.mk);
  expect(R2.mkN).toBe(R.mkN);
});
