// The race without a screen, in Node: js/race.js is pure
const fs = require('fs'), path = require('path'); const { test, expect } = require('@playwright/test');
const src = ['noise', 'biomes', 'trackgen', 'mapgen', 'places', 'city', 'venue', 'brands', 'bodywork', 'entry', 'race', 'sim'].map(f => fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8').replace("'use strict';", '')).join(String.fromCharCode(10)), M = {}; for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k]; M.random = () => { throw new Error('Math.random in a race'); };
const { TRACKGEN, MAP, ENTRY, RACE } = new Function('Math', src + ';return { TRACKGEN, MAP, ENTRY, RACE };')(M);
function run(seed, mins, wet = 0) {
  const p = TRACKGEN.roll(seed), T = TRACKGEN.build(p); MAP.build(T, p); const R = RACE.start(T, ENTRY.roll(seed, 26, [0.4, 0.4]), { seed, mins, wet }), n = {}; let over = 0, still = 0, off = 0, sum = 0; const say = RACE.say; RACE.say = function (R, k, ...a) { n[k] = (n[k] || 0) + 1; return say.call(this, R, k, ...a); };
  try { for (let i = 0; !R.over && R.t < mins * 60 + 900; i++) { RACE.step(R); if (i % 25) continue; for (const a of R.cars) { sum += a.x + a.z; if (a.mode === 'race' && a.v < 2 && R.t > R.go + 15) still++; if (a.mode === 'race' && !a.err && Math.abs(a.o) > T.w[a.k] / 2 + 0.8) off++; for (const b of R.cars) if (a.i < b.i && a.mode === 'race' && b.mode === 'race' && Math.abs(RACE.apart(T, a.s, b.s)) < 4 && Math.abs(a.o - b.o) < 1.4) over++; } } } finally { RACE.say = say; }
  return { R, T, n, over, still, off, sum };
}
test('races are run to their end: at the speed of the track, cars neither in one another nor on the grass nor stuck', () => {
  test.setTimeout(120000); let passes = 0, stops = 0; for (const seed of [3, 5, 14, 21, 27]) {
    const { R, T, n, over, still, off } = run(seed, 10), best = R.cars.map(c => c.best).filter(b => b > 0), in1 = R.cars.filter(c => c.done).length, say = `seed ${seed} ${JSON.stringify(n)}`; expect(R.over, say).toBe(true); expect(R.win).toBeGreaterThanOrEqual(0); expect(in1, say).toBeGreaterThan(16); expect(n.start, say).toBe(1); expect(n.end, say).toBe(1);
    expect(Math.min(...best), say).toBeGreaterThan(T.lap * 0.97); if (!n.sc) expect(Math.min(...best), say).toBeLessThan(T.lap * 1.04); expect(over, say).toBeLessThan(40); expect(still, say + ' standing').toBeLessThan(400); expect(off, say + ' on the grass').toBeLessThan(150); passes += n.pass || 0; stops += n.pit || 0;
  } expect(passes).toBeGreaterThan(100); expect(stops).toBeGreaterThan(15);   // in ten-minute races stops come from the safety car (cheap ones) and repairs: as many as there are safety cars
});
test('the same seed is the same race; in the rain it is slower', () => { test.setTimeout(60000); const a = run(9, 4), b = run(9, 4); expect(b.sum).toBe(a.sum); const K = RACE.K; RACE.K = { slip: 0, spin: 0, hit: 0 }; let w, d; try { w = run(9, 5, 1); d = run(9, 5); } finally { RACE.K = K; }   // nobody errs: a safety car would say nothing of the rain
  expect(Math.min(...w.R.cars.map(c => c.best || 999))).toBeGreaterThan(Math.min(...d.R.cars.map(c => c.best || 999)) * 1.04); });
test('a wheel on the track brings the safety car: it picks up the leader, the field closes up, then the race goes on', () => {
  test.setTimeout(60000); const p = TRACKGEN.roll(7), T = TRACKGEN.build(p); MAP.build(T, p); const R = RACE.start(T, ENTRY.roll(7, 26), { seed: 2, mins: 30 }), was = []; for (let i = 0; i < 60 / RACE.dt; i++) RACE.step(R); R.flag = 'green'; RACE.alarm(R, null, 500); let led = 0, f = ''; for (let i = 0; i < 900 / RACE.dt && !(f === 'in' && R.flag === 'green'); i++) { RACE.step(R); if (R.flag !== f) was.push(f = R.flag); if (R.sc.mode === 'race' && R.first && RACE.apart(T, R.first.s, R.sc.s) > 0 && RACE.apart(T, R.first.s, R.sc.s) < 60) led++; if (f === 'in' && R.flag === 'green') break; }
  expect(was.join()).toContain('sc,in,green'); expect(led * RACE.dt).toBeGreaterThan(20);
});
