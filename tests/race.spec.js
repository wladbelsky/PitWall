// The race without a screen, in Node: js/race.js is pure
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
  ]
    .map(f => fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8').replace("'use strict';", ''))
    .join(String.fromCharCode(10)),
  M = {};
for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k];
M.random = () => {
  throw new Error('Math.random in a race');
};
const { TRACKGEN, MAP, ENTRY, RACE, angleWrap } = new Function(
  'Math',
  src + ';return { TRACKGEN, MAP, ENTRY, RACE, angleWrap };'
)(M);
function run(seed, mins, wet = 0, start) {
  const p = TRACKGEN.roll(seed),
    T = TRACKGEN.build(p);
  MAP.build(T, p);
  const R = RACE.start(T, ENTRY.roll(seed, 26, [0.4, 0.4]), { seed, mins, wet, start }),
    n = {};
  let over = 0,
    still = 0,
    off = 0,
    sum = 0;
  const say = RACE.say;
  RACE.say = function (R, k, ...a) {
    n[k] = (n[k] || 0) + 1;
    return say.call(this, R, k, ...a);
  };
  try {
    for (let i = 0; !R.over && R.t < mins * 60 + 900; i++) {
      RACE.step(R);
      if (i % 25) continue;
      for (const a of R.cars) {
        sum += a.x + a.z;
        if (a.mode === 'race' && a.v < 2 && R.t > R.go + 15) still++;
        if (
          a.mode === 'race' &&
          !a.err &&
          Math.abs(a.o) > T.w[a.k] / 2 + 0.8 + (T.kerbW ? T.kerbW[a.o > 0 ? 1 : 0][a.k] : 0)
        )
          off++;
        for (const b of R.cars)
          if (
            a.i < b.i &&
            a.mode === 'race' &&
            b.mode === 'race' &&
            Math.abs(RACE.apart(T, a.s, b.s)) < 4 &&
            Math.abs(a.o - b.o) < 1.4
          )
            over++;
      }
    }
  } finally {
    RACE.say = say;
  }
  return { R, T, n, over, still, off, sum };
}
test('races are run to their end: at the speed of the track, cars neither in one another nor on the grass nor stuck', () => {
  test.setTimeout(120000);
  let passes = 0,
    stops = 0,
    scs = 0;
  for (const seed of [3, 5, 14, 21, 27]) {
    const { R, T, n, over, still, off } = run(seed, 10),
      best = R.cars.map(c => c.best).filter(b => b > 0),
      in1 = R.cars.filter(c => c.done).length,
      say = `seed ${seed} ${JSON.stringify(n)}`;
    expect(R.over, say).toBe(true);
    expect(R.win).toBeGreaterThanOrEqual(0);
    expect(in1, say).toBeGreaterThan(16);
    expect(n.start, say).toBe(1);
    expect(n.end, say).toBe(1);
    expect(Math.min(...best), say).toBeGreaterThan(T.lap * 0.97);
    if (!n.sc) expect(Math.min(...best), say).toBeLessThan(T.lap * 1.04);
    expect(over, say).toBeLessThan(40);
    expect(still, say + ' standing').toBeLessThan(400);
    expect(off, say + ' on the grass').toBeLessThan(150);
    passes += n.pass || 0;
    stops += n.pit || 0;
    scs += n.sc || 0;
  }
  expect(passes).toBeGreaterThan(100);
  expect(stops).toBeLessThan(40);
  // ten-minute races start with fuel to the flag and the slow lap after it (the user, 2026-12-09): no cheap stop under the safety car, only repairs
});
/* the user, 2026-12-06 (a line cut from apex to apex had gone out): the cars jerky, now and then one on the grass. A car on the line with no
   mistake of its own keeps near it; its place, differentiated twice, has hardly a jolt (over 45 m/s²); and a wheel is rarely far past a kerb */
test('the cars follow the line: near it, without jolts, and not over the kerbs on to the grass', () => {
  test.setTimeout(120000);
  let steps = 0,
    jolts = 0,
    dev = 0,
    hot = 0,
    far = 0,
    all = 0;
  for (const seed of [3, 5, 33]) {
    const p = TRACKGEN.roll(seed),
      T = TRACKGEN.build(p);
    MAP.build(T, p);
    const R = RACE.start(T, ENTRY.roll(seed, 26, [0.4, 0.4]), { seed, mins: 6 }),
      H = new Map();
    while (!R.over && R.t < 900) {
      RACE.step(R);
      for (const c of R.cars) {
        if (c.mode !== 'race' || c.err || R.t < R.go + 30 || R.flag !== 'green') {
          H.delete(c.i);
          continue;
        }
        all++;
        if (Math.abs(c.o) + 0.82 - T.w[c.k] / 2 - T.kerbW[c.o > 0 ? 1 : 0][c.k] > 2) far++;
        const alone = c.to === null && c.att < 0 && Math.abs(c.D || 0) < 0.3,
          h = H.get(c.i) || [];
        h.push([c.x, c.z, alone]);
        if (h.length > 3) h.shift();
        H.set(c.i, h);
        if (alone) {
          dev += Math.abs(c.o - RACE.at(T, T.line, c.s));
          hot++;
        }
        if (h.length === 3 && h[0][2] && h[1][2] && h[2][2]) {
          steps++;
          if (Math.hypot(h[2][0] - 2 * h[1][0] + h[0][0], h[2][1] - 2 * h[1][1] + h[0][1]) / RACE.dt ** 2 > 45) jolts++;
        }
      }
    }
  }
  // (in these three races, then: 0.45 % of the steps a jolt, 0.35 m off the line, a wheel 2 m past a kerb 0.22 %; now 0.10 %, 0.19 m, 0.06 %)
  expect(jolts / steps, 'jolts').toBeLessThan(0.002);
  expect(dev / hot, 'm off the line').toBeLessThan(0.3);
  expect(far / all, 'a wheel 2 m past a kerb').toBeLessThan(0.001);
});
/* the user, 2026-12-06: through a chicane a car jerked. A car alone, without mistakes, round ten circuits: its heading (what the screen
   turns the body by) changes its rate of turning by more than 25°/s from a step to the next almost never — 0.106 % of the steps when the
   line first cut the chicanes (its angle to the road smoothed with a step's lag, against a road that turns at 150°/s under it), 0.007 % now */
test('a car alone turns smoothly: no jolt in its heading, in tight chicanes too', () => {
  test.setTimeout(180000);
  const dare = RACE.dare;
  RACE.dare = () => {};
  let n = 0,
    kinks = 0;
  try {
    for (let seed = 1; seed <= 10; seed++) {
      const p = TRACKGEN.roll(seed),
        T = TRACKGEN.build(p);
      MAP.build(T, p);
      const R = RACE.start(T, ENTRY.roll(seed, 26, [0.4, 0.4]), { seed, mins: 30 }),
        c = R.cars[0],
        A = [];
      for (const e of R.cars)
        if (e !== c) {
          e.mode = 'gone';
          e.p = -1e6;
        }
      R.all = [c];
      while (R.t < 200) {
        RACE.step(R);
        if (c.mode !== 'race' || R.t < R.go + 20) continue;
        A.push(c.a);
        if (A.length > 3) A.shift();
        if (A.length < 3) continue;
        n++;
        if (((Math.abs(angleWrap(A[2] - A[1]) - angleWrap(A[1] - A[0])) / RACE.dt) * 180) / Math.PI > 25) kinks++;
      }
    }
  } finally {
    RACE.dare = dare;
  }
  expect(kinks / n).toBeLessThan(0.0003);
});
/* the user, 2026-12-07 (seed 65575, a tight chicane): a car turned 90° at once. One that held its place on the road went round on the road's own
   radius less its offset, 6 m at 100 km/h. The way a car goes in the world turns as fast as grip allows (RACE.GRIP) and no faster. Measured
   once over twelve circuits (ten minutes each): steps over 60 m/s² across 596 → 35 (what is left: contacts), turning faster than 200°/s 66 → 0.
   Here three of them, the user's among them: over 60 m/s² was ~1 step in 10 000 before (0.011 %), the bound is half of one in 10 000 */
test('a car turns no faster than its grip allows, in a tight chicane too', () => {
  test.setTimeout(120000);
  let steps = 0,
    hard = 0,
    yaw = 0;
  for (const p of [
    TRACKGEN.roll(3),
    TRACKGEN.roll(5),
    { seed: 65575, biome: 'marina', len: 5.79, elev: 0.73, cx: 0.83, vary: 0.45 },
  ]) {
    const T = TRACKGEN.build(p);
    MAP.build(T, p);
    const R = RACE.start(T, ENTRY.roll(p.seed, 26, [0.4, 0.4]), { seed: p.seed, mins: 10 }),
      H = new Map();
    while (!R.over && R.t < 900) {
      RACE.step(R);
      for (const c of R.cars) {
        if (c.mode !== 'race' || R.t < R.go + 20) {
          H.delete(c.i);
          continue;
        }
        const h = H.get(c.i) || [];
        h.push([c.x, c.z, c.a]);
        if (h.length > 3) h.shift();
        H.set(c.i, h);
        if (h.length < 3) continue;
        const [a, b, d] = h,
          v = Math.hypot(d[0] - b[0], d[1] - b[1]) / RACE.dt;
        if (v < 3) continue;
        steps++;
        if (
          (Math.abs(angleWrap(Math.atan2(d[1] - b[1], d[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]))) / RACE.dt) *
            v >
          60
        )
          hard++;
        if (Math.abs(angleWrap(d[2] - b[2])) / RACE.dt > (200 * Math.PI) / 180) yaw++;
      }
    }
  }
  expect(hard / steps, 'over 60 m/s² across').toBeLessThan(0.00005);
  expect(yaw, 'turning faster than 200°/s').toBeLessThanOrEqual(2);
});
/* the user, 2026-12-06: crashes — "let us bring survival to 90 %". Ten minutes on six circuits without a driver's mistake: the cars that come
   through with no part lost and no stop. 96 % with the line before it cut the corners, 78 % then (the car behind did not see the one it would
   meet on the line as it braked; the line pulled cars into the one beside them), 94 % now; the passes stay */
test('without mistakes nine cars in ten come through a race undamaged, and they still pass', () => {
  test.setTimeout(240000);
  const K = RACE.K,
    alarm = RACE.alarm,
    say = RACE.say;
  let cars = 0,
    clean = 0,
    passes = 0;
  RACE.K = { slip: 0, spin: 0, hit: 0 };
  RACE.alarm = () => {};
  RACE.say = function (R, k, ...a) {
    if (k === 'pass') passes++;
    return say.call(this, R, k, ...a);
  };
  try {
    for (const seed of [3, 5, 14, 21, 27, 33]) {
      const p = TRACKGEN.roll(seed),
        T = TRACKGEN.build(p);
      MAP.build(T, p);
      const R = RACE.start(T, ENTRY.roll(seed, 26, [0.4, 0.4]), { seed, mins: 20 });
      for (let i = 0; i < 600 / RACE.dt; i++) RACE.step(R);
      for (const c of R.cars) {
        cars++;
        if (c.mode === 'race' && !c.stops && !c.off) clean++;
      }
    }
  } finally {
    RACE.K = K;
    RACE.alarm = alarm;
    RACE.say = say;
  }
  expect(clean / cars).toBeGreaterThanOrEqual(0.9);
  expect(passes).toBeGreaterThan(200);
});
/* the user, 2026-12-07: in the pit lane a chain of cars waited for the teams ahead to finish. Teams' garages are 12–18 m apart, and a car went in
   over 21 m and out over 22, through the place of the garage before or after its own, and was held by a car standing there. Forty minutes on
   eight circuits with a safety car early (everybody comes in at once): standing in the lane outside the stop itself 16.5 s a visit → 4.5, the
   lane 61 s → 50, cars inside one another 2448 steps → 124. Here three of them; the safety car past 28 % of the race, where the stop the rules
   ask for is made under it (with fuel to the flag there is no other: 2026-12-09) */
test('in the pit lane nobody waits for the garage next door', () => {
  test.setTimeout(180000);
  let visits = 0,
    wait = 0,
    over = 0;
  for (const seed of [3, 5, 14]) {
    const p = TRACKGEN.roll(seed),
      T = TRACKGEN.build(p);
    MAP.build(T, p);
    const R = RACE.start(T, ENTRY.roll(seed, 26, [0.4, 0.4]), { seed, mins: 40 }),
      V = new Map();
    let sc = false;
    while (!R.over && R.t < 40 * 60 + 600) {
      RACE.step(R);
      if (!sc && R.t > R.go + R.len * 0.3) {
        sc = true;
        R.flag = 'sc';
        R.scT = R.t;
        R.clearT = R.t + 60;
        R.sc.out = false;
      }
      for (const c of R.cars) {
        if (c.mode === 'pit' && !(c.call && c.call.park)) {
          V.set(c.i, (V.get(c.i) || 0) + (c.pit !== 1 && c.v < 0.5 ? RACE.dt : 0));
          if (R.cars.some(e => e !== c && e.mode === 'pit' && Math.abs(e.ss - c.ss) < 3.5 && Math.abs(e.o - c.o) < 1.6))
            over++;
        } else if (V.has(c.i)) {
          visits++;
          wait += V.get(c.i);
          V.delete(c.i);
        }
      }
    }
  }
  // both of a team in at the stop the rules ask for, the second waiting for the first's (one crew, fuel to the flag: 2026-12-09, 8.1)
  expect(visits).toBeGreaterThan(40);
  expect(wait / visits, 's standing in the lane a visit').toBeLessThan(9);
  expect(over / visits, 'steps inside another car a visit').toBeLessThan(2);
});
/* repairs are not left to luck (the review: a short race may have no wreck at all): a car hurt mid-race comes in, is mended, goes on */
test('a car badly hurt comes in for repairs', () => {
  test.setTimeout(60000);
  const p = TRACKGEN.roll(5),
    T = TRACKGEN.build(p);
  MAP.build(T, p);
  const R = RACE.start(T, ENTRY.roll(5, 26, [0.4, 0.4]), { seed: 5, mins: 30 });
  while (R.t < R.go + 150) RACE.step(R);
  const c = R.cars.find(c => c.mode === 'race' && c.pos > 5 && !c.call && c.hurt < 0.1),
    s0 = c.stops;
  c.hurt = 0.8;
  for (let i = 0; i < (T.lap * 2.5) / RACE.dt && c.stops === s0; i++) RACE.step(R);
  expect([c.stops, c.hurt, c.mode === 'gone' || c.mode === 'out']).toEqual([s0 + 1, 0, false]);
});
test('the same seed is the same race; in the rain it is slower', () => {
  test.setTimeout(60000);
  const a = run(9, 4),
    b = run(9, 4);
  expect(b.sum).toBe(a.sum);
  const K = RACE.K,
    A = RACE.alarm;
  RACE.K = { slip: 0, spin: 0, hit: 0 };
  RACE.alarm = () => {};
  let w, d;
  try {
    w = run(9, 5, 1);
    d = run(9, 5);
  } finally {
    RACE.K = K;
    RACE.alarm = A;
  } // nobody errs and no flag comes out (a touch may still spin a car): a safety car would say nothing of the rain
  expect(Math.min(...w.R.cars.map(c => c.best || 999))).toBeGreaterThan(
    Math.min(...d.R.cars.map(c => c.best || 999)) * 1.04
  );
});
test('a wheel on the track brings the safety car: it picks up the leader, the field closes up, then the race goes on', () => {
  test.setTimeout(60000);
  const p = TRACKGEN.roll(7),
    T = TRACKGEN.build(p);
  MAP.build(T, p);
  const R = RACE.start(T, ENTRY.roll(7, 26), { seed: 2, mins: 30 }),
    was = [];
  for (let i = 0; i < 60 / RACE.dt; i++) RACE.step(R);
  R.flag = 'green';
  RACE.alarm(R, null, 500);
  let led = 0,
    f = '';
  for (let i = 0; i < 900 / RACE.dt && !(f === 'in' && R.flag === 'green'); i++) {
    RACE.step(R);
    if (R.flag !== f) was.push((f = R.flag));
    if (
      R.sc.mode === 'race' &&
      R.first &&
      RACE.apart(T, R.first.s, R.sc.s) > 0 &&
      RACE.apart(T, R.first.s, R.sc.s) < 60
    )
      led++;
    if (f === 'in' && R.flag === 'green') break;
  }
  expect(was.join()).toContain('sc,in,green');
  expect(led * RACE.dt).toBeGreaterThan(20);
});
/* the start (the user, 2026-12-05: the cars went every way at once): off the grid each keeps its lane, then comes over to the line by the
   first braking; nobody turns sharply aside at walking pace */
const launch = (seed, keep = true) => {
  const p = TRACKGEN.roll(seed),
    T = TRACKGEN.build(p);
  MAP.build(T, p);
  const R = RACE.start(T, ENTRY.roll(seed, 26, [0.4, 0.4]), { seed, mins: 20 }),
    o0 = R.cars.map(c => c.o),
    p0 = R.cars.map(c => c.p),
    end = R.cars.map(() => -1e9);
  let lane = 0,
    ang = 0;
  for (let i = 0; R.t < R.go + 30; i++) {
    RACE.step(R);
    for (const c of R.cars) {
      if (c.launch) end[c.i] = c.launch[2];
      if (!keep && c.launch) c.launch = null;
      if (c.mode !== 'race' || c.err || !(c.p < end[c.i])) continue;
      if (c.p < p0[c.i] + 60) lane = Math.max(lane, Math.abs(c.o - o0[c.i]));
      if (c.v > 2) ang = Math.max(ang, (Math.abs(Math.atan(c.u / c.v)) * 180) / Math.PI);
    }
  }
  return { lane, ang };
};
test('off the grid the cars keep their lanes, then come over to the line', () => {
  for (const seed of [3, 5, 14, 21]) {
    const a = launch(seed),
      b = launch(seed, false);
    expect(a.lane, 'seed ' + seed).toBeLessThan(0.6);
    expect(a.ang, 'seed ' + seed).toBeLessThan(Math.min(10, b.ang * 0.5));
  }
});
/* a rolling start (the user, 2026-12-05): two by two behind the safety car, which goes into the pits; the green before the line, then the
   lanes as from the grid; the race runs to its end as a standing one does */
test('a rolling start: two by two behind the safety car, the green at the line, and a race like any other', () => {
  test.setTimeout(120000);
  for (const seed of [3, 5, 14, 21]) {
    const p = TRACKGEN.roll(seed),
      T = TRACKGEN.build(p);
    MAP.build(T, p);
    const R = RACE.start(T, ENTRY.roll(seed, 26, [0.4, 0.4]), { seed, mins: 20, start: 'rolling' }),
      col = R.cars.map(c => c.o),
      say = 'seed ' + seed;
    let lane = 0,
      swap = 0;
    expect(R.rolling, say).toBe(1);
    expect(R.sc.mode, say).toBe('race');
    expect(Math.min(...R.cars.map(c => c.v))).toBeGreaterThan(20);
    while (R.flag === 'grid' && R.t < 200) {
      RACE.step(R);
      for (const c of R.cars) {
        lane = Math.max(lane, Math.abs(c.o - col[c.i]));
        swap = Math.max(swap, Math.abs(((c.pos - 1) >> 1) - (c.i >> 1)));
      }
    }
    const atGreen = R.cars.filter(c => (c.pos - 1) >> 1 !== c.i >> 1).length;
    const f = R.first,
      back = Math.min(...R.cars.map(c => c.p));
    expect(R.flag, say).toBe('green');
    expect(R.sc.mode, say + ': the safety car is in').toBe('pit');
    expect(R.go, say).toBe(R.t);
    expect(f.p, say).toBeGreaterThan(RACE.green(R) - 1);
    expect(f.p, say).toBeLessThan(0);
    expect(lane, say + ': the columns held').toBeLessThan(0.6);
    expect(swap, say + ': an accordion in the corners, never more than a row').toBeLessThanOrEqual(1);
    expect(atGreen, say + ': in their rows at the green').toBeLessThanOrEqual(2);
    expect(f.p - back, say + ': the field together').toBeLessThan(13 * RACE.ROW + 60);
    expect(R.ev.filter(e => e.k === 'start').length, say).toBe(1);
  }
  for (const seed of [3, 14]) {
    const { R, over, still, off } = run(seed, 10, 0, 'rolling'),
      say = 'seed ' + seed + ' rolling';
    expect(R.over, say).toBe(true);
    expect(R.rolling, say).toBe(1);
    expect(over, say).toBeLessThan(40);
    expect(still, say).toBeLessThan(400);
    expect(off, say).toBeLessThan(60);
  }
});

/* the user, 2026-12-08, in a storm: cars crashed and the field queued behind them while the leaders went away. A car that had locked up behind a car
   standing at the road's edge stopped in its lane, and its mistake (over only at the end of its corner) held it there with no plan to go round —
   up to half a minute, the field behind it. Now a mistake ends as the car all but stops, and one stopped behind a standing car creeps on to go round */
test('a car stopped behind a standing car, after a mistake, goes round it', () => {
  test.setTimeout(60000);
  const K = RACE.K,
    A = RACE.alarm;
  RACE.K = { slip: 0, spin: 0, hit: 0 };
  RACE.alarm = () => {};
  try {
    const p = TRACKGEN.roll(5),
      T = TRACKGEN.build(p);
    MAP.build(T, p);
    const R = RACE.start(T, ENTRY.roll(5, 12, [0.4, 0.4]), { seed: 5, mins: 10 });
    while (R.t < R.go + 40) RACE.step(R);
    const on = R.cars.filter(c => c.mode === 'race').sort((a, b) => a.p - b.p),
      [b, a] = on,
      w = T.w[a.k] / 2;
    a.mode = 'out';
    a.v = 0;
    a.o = -(w - 1.3);
    RACE.fix(R, a);
    RACE.pose(R, a);
    b.p = a.p - 6.6;
    b.o = a.o + 1.6;
    b.v = 0;
    b.u = 0;
    RACE.fix(R, b);
    RACE.pose(R, b);
    b.err = { k: 'lock', ia: b.k, i1: (b.k + 40) % T.N, t: R.t + 30, out: 1, q: 0.6, far: 3 };
    let by = -1;
    for (let t = 0; t < 15 && by < 0; t += RACE.dt) {
      RACE.step(R);
      if (b.p > a.p + 6) by = t;
    }
    expect(b.err).toBe(null);
    expect(by).toBeGreaterThan(0);
    expect(by).toBeLessThan(3.5); // (4.1 s before, its mistake still on)
  } finally {
    RACE.K = K;
    RACE.alarm = A;
  }
});
/* the user, 2026-12-11: a local yellow stayed out over an empty stretch (seed 45959: a nose at rest 8 cm past the road's edge was the marshals'
   and nobody swept it, 259 s). A part on the road or within RACE.REACH of its edge goes 60 s after it came to rest, each its own, a car stopped
   far off meanwhile (its own 80 s) putting nothing back; one further off is nobody's; a car stopped on the safety car's last lap is fetched */
test('a part lying by the road is swept in its own minute, on it or just past its edge', () => {
  const p = TRACKGEN.roll(3),
    T = TRACKGEN.build(p);
  MAP.build(T, p);
  const R = RACE.start(T, ENTRY.roll(3, 26, [0.4, 0.4]), { seed: 3, mins: 10 });
  while (R.t < R.go + 20) RACE.step(R);
  const put = (k, o) => {
    const x = T.x[k] - T.tz[k] * o,
      z = T.z[k] + T.tx[k] * o,
      b = {
        bit: 1,
        car: 0,
        x,
        z,
        h: 0,
        at: [0, 0, 0],
        vx: 0,
        vz: 0,
        vh: 0,
        a: 0,
        b: 0,
        w: 0,
        wb: 0,
        rest: false,
        k,
        o,
        t: R.t,
      };
    R.deb.push(b);
    return b;
  };
  const k = Math.floor(T.N / 3),
    edge = put(k, T.w[k] / 2 + 0.1),
    road = put(k + 40, 0.5),
    far = put(k + 80, T.w[k + 80] / 2 + 2.5);
  RACE.step(R);
  expect([edge.rest, road.rest, far.rest]).toEqual([true, true, true]);
  expect(far.clr).toBeUndefined();
  for (let t = 0; t < 30; t += RACE.dt) RACE.step(R);
  expect(R.deb.includes(edge) && R.deb.includes(road)).toBe(true);
  // under green, whatever the race did meanwhile (the review, 2026-12-16: under a yellow this was skipped); no general clean-up nor a new
  // flag in the next 31 s, so the two parts can only go by their own sweep
  R.flag = 'green';
  R.sweep = 0;
  RACE.alarm(R, { o: T.w[k] / 2 + 40, k });
  expect(R.sweep).toBeGreaterThan(R.t + 79);
  const { clean, alarm } = RACE;
  RACE.clean = () => {};
  RACE.alarm = () => {};
  try {
    for (let t = 0; t < 31; t += RACE.dt) RACE.step(R);
  } finally {
    Object.assign(RACE, { clean, alarm });
  }
  expect(R.deb.includes(edge) || R.deb.includes(road)).toBe(false);
  // on the safety car's last lap and after the leader's flag a car stopped is fetched as in a formation
  for (const f of ['in', 'end']) {
    R.flag = f;
    R.sweep = 0;
    RACE.alarm(R, { o: 0, k });
    expect(R.sweep, f).toBeGreaterThan(R.t + 39);
  }
});
