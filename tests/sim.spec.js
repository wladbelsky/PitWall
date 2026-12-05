// The race as a model, in Node: js/sim.js is pure
const fs = require('fs'), path = require('path'); const { test, expect } = require('@playwright/test');
const src = ['noise', 'biomes', 'trackgen', 'mapgen', 'places', 'city', 'venue', 'brands', 'bodywork', 'entry', 'race', 'sim', 'save'].map(f => fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8').replace("'use strict';", '')).join(String.fromCharCode(10)), M = {}; for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k]; M.random = () => { throw new Error('Math.random in the model'); };
const { TRACKGEN, MAP, ENTRY, RACE, SIM, SAVE } = new Function('Math', src + ';return { TRACKGEN, MAP, ENTRY, RACE, SIM, SAVE };')(M);
const track = seed => { const p = TRACKGEN.roll(seed), T = TRACKGEN.build(p); MAP.build(T, p); return T; }, race = (T, seed, o) => RACE.start(T, ENTRY.roll(seed, 26, [0.4, 0.4]), Object.assign({ seed, mins: 60, weather: 'clear' }, o));
test('a long race: everybody stops for fuel and tyres, never runs dry, hands the car over to the next driver', () => {
  test.setTimeout(60000); const T = track(5), R = race(T, 5, { mins: 180 }); SIM.ahead(R, 3 * 3600 + 600);
  for (const c of R.cars) { if (c.mode === 'gone' || c.mode === 'out') continue; expect(c.stops).toBeGreaterThanOrEqual(2); expect(c.fuel).toBeGreaterThan(0); expect(c.wear).toBeLessThan(1); expect(c.dr).toBeGreaterThanOrEqual(0); }
  expect(R.over).toBe(true); expect(R.cars.filter(c => c.done).length).toBeGreaterThan(18); expect(R.cars.some(c => c.dr > 0)).toBe(true);
});
test('rain: slicks come off for rain tyres', () => { test.setTimeout(60000); const T = track(14), R = race(T, 14, { mins: 40 }); R.w.plan = [[0, 'clear'], [600, 'storm']]; SIM.ahead(R, 1500); const on = R.cars.filter(c => c.mode === 'race'); expect(on.filter(c => c.tyre === 'W').length / on.length).toBeGreaterThan(0.8); });
test('the race worked out lap by lap goes as fast as the one on the screen', () => {
  test.setTimeout(90000); const T = track(3), a = race(T, 3, { mins: 20 }), b = race(T, 3, { mins: 20 }); for (let i = 0; i < 600 / RACE.dt; i++) RACE.step(a); SIM.ahead(b, 600 - b.t);
  const lead = R => R.cars.reduce((m, c) => Math.max(m, c.p), 0), mean = R => R.cars.filter(c => c.mode === 'race').reduce((s, c) => s + c.p, 0) / R.cars.filter(c => c.mode === 'race').length;
  expect(Math.abs(lead(b) / lead(a) - 1)).toBeLessThan(0.03); expect(Math.abs(mean(b) / mean(a) - 1)).toBeLessThan(0.04);
  for (const c of b.all) expect(Number.isFinite(c.x + c.z + c.o)).toBe(true); const on = b.cars.filter(c => c.mode === 'race'); for (const c of on) for (const d of on) if (c !== d) expect(Math.abs(RACE.apart(T, c.s, d.s)) > 6 || Math.abs(c.o - d.o) > 2).toBe(true);
  for (let i = 0; i < 30 / RACE.dt; i++) RACE.step(b); expect(b.cars.filter(c => c.mode === 'race').length).toBeGreaterThan(20);   // and the screen goes on from there
});
test('saved and loaded, a race goes on the same; a broken save is set aside, never lost', () => {
  test.setTimeout(60000); const T = track(7), a = race(T, 7, { mins: 30 }); for (let i = 0; i < 300 / RACE.dt; i++) RACE.step(a); const d = JSON.parse(JSON.stringify(SIM.save(a))), b = SIM.load(race(T, 7, { mins: 30 }), d);
  expect(b.t).toBe(a.t); b.cars.forEach((c, i) => { expect(c.p).toBeCloseTo(a.cars[i].p, 6); expect(c.fuel).toBeCloseTo(a.cars[i].fuel, 6); expect(c.tyre).toBe(a.cars[i].tyre); }); for (let i = 0; i < 60 / RACE.dt; i++) RACE.step(b); expect(b.cars.filter(c => c.mode === 'race').length).toBeGreaterThan(20);
  const m = new Map(), store = { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; } }; SAVE.use(store); const S = { v: 1, track: { seed: 7 }, race: d };
  expect(SAVE.write(S, 1000)).toBe(true); expect(SAVE.load(2000, SIM.valid).state.race.t).toBe(a.t); m.set('pw.a', '{broken'); m.set('pw.b', '{broken'); const r = SAVE.load(3000, SIM.valid); expect(r.recovered).toBe(true); expect([...m.keys()].some(k => k.startsWith('pw.corrupt.'))).toBe(true);
});
