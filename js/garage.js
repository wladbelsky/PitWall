'use strict';
/* ===== The team's cars and their paint =====
   Pure. A model is one of the bodies (CARS_OF) with a character of its own: pace, how kind it is to its tyres, how little it drinks, how
   much of a knock it takes (all 0 … 1). The team has one car for each of its two seats: { type, up: { engine, aero, chassis } }.
   Upgrades are bought level by level; the workshop's level bounds engine and chassis, the wind tunnel's the aero.
   The paint (t.paint) is a livery as LIVERY draws it: a palette, a scheme, the numbers the scheme is drawn by; the team's sponsors
   are the names on it — the one in the main place (the doors, the hood) pays a little more for it.                              */
const MODEL = {
  box: { name: 'Brakk 400', price: 60000, pace: 0.3, tyres: 0.55, fuel: 0.5, tough: 0.8 },
  muscle: { name: 'Dorvan V8', price: 90000, pace: 0.42, tyres: 0.35, fuel: 0.25, tough: 0.75 },
  tourer: { name: 'Anselo GT', price: 140000, pace: 0.5, tyres: 0.55, fuel: 0.55, tough: 0.55 },
  fastback: { name: 'Kestrin RS', price: 190000, pace: 0.56, tyres: 0.75, fuel: 0.6, tough: 0.45 },
  wedge: { name: 'Virelle M', price: 260000, pace: 0.66, tyres: 0.4, fuel: 0.5, tough: 0.4 },
  chisel: { name: 'Halcyra', price: 340000, pace: 0.74, tyres: 0.5, fuel: 0.3, tough: 0.45 },
  arrow: { name: 'Sagivar', price: 480000, pace: 0.84, tyres: 0.45, fuel: 0.45, tough: 0.25 }
};
const UPGRADE = {   // a level's price: cost × grow^level; what a level gives; the building whose level bounds it (two levels of the car a level of the building)
  engine: { label: 'Engine', cost: 22000, grow: 1.7, max: 6, gives: { pace: 0.028, fuel: -0.02 }, needs: 'workshop' },
  aero: { label: 'Aero', cost: 30000, grow: 1.7, max: 6, gives: { pace: 0.032 }, needs: 'tunnel' },
  chassis: { label: 'Chassis', cost: 18000, grow: 1.7, max: 6, gives: { tyres: 0.04, tough: 0.035 }, needs: 'workshop' }
};
const PAINT = { colours: [0xc8201c, 0xf0741a, 0xf2c21a, 0x7fb02a, 0x0f5a3c, 0x0a7a8a, 0x2f9be0, 0x123a6e, 0x5a1f7a, 0xd83a7a, 0x7a1a2a, 0xf4f4f0, 0x8a8f96, 0x17191d], main: 1.15, trade: 0.4 };
const GARAGE = {
  start(t) {
    const r = mulberry32(t.seed * 613 + 29), L = LIVERY_ROLL(t.seed); t.cars = [0, 1].map(() => ({ type: 'box', up: { engine: 0, aero: 0, chassis: 0 } }));
    t.paint = { pal: L.pal.slice(), scheme: L.scheme, r: L.r, gloss: L.gloss, rim: Math.floor(r() * 5), dark: Math.floor(r() * 4) }; t.main = ''; t.col = t.paint.pal[0];
  },
  /* a car's character, its upgrades counted */
  stats(c) { const M = MODEL[c.type], s = { pace: M.pace, tyres: M.tyres, fuel: M.fuel, tough: M.tough }; for (const k in UPGRADE) for (const q in UPGRADE[k].gives) s[q] = clamp(s[q] + UPGRADE[k].gives[q] * c.up[k], 0, 1); return s; },
  /* what the car adds to its crew's kit in a race */
  kit(t, k, kit) { const c = t.cars && t.cars[k]; if (!c) return kit; const s = this.stats(c); return Object.assign(kit, { pace: s.pace, tyres: clamp(kit.tyres + (s.tyres - 0.5) * 0.3, 0, 1), burn: 1.12 - 0.24 * s.fuel, soak: 1.2 - 0.4 * s.tough }); },
  cost(c, k) { const U = UPGRADE[k]; return Math.round(U.cost * U.grow ** c.up[k] / 100) * 100; },
  /* why a level cannot be bought: '' when it can */
  why(t, i, k) { const c = t.cars[i], U = UPGRADE[k]; if (c.up[k] >= U.max) return 'at its best'; const need = Math.ceil((c.up[k] + 1) / 2); if (BASE.lv(t, U.needs) < need) return HQ[U.needs].label.toLowerCase() + ' level ' + need; return t.money < this.cost(c, k) ? 'cannot afford' : ''; },
  upgrade(t, i, k) { if (this.why(t, i, k)) return false; const c = t.cars[i]; t.money -= this.cost(c, k); c.up[k]++; return true; },
  /* what the old car is taken back for: a part of its price and of what was put into it */
  trade(c) { let v = MODEL[c.type].price; for (const k in UPGRADE) for (let n = 0; n < c.up[k]; n++) v += UPGRADE[k].cost * UPGRADE[k].grow ** n * 0.5; return Math.round(v * PAINT.trade / 100) * 100; },
  price(t, i, type) { return MODEL[type].price - this.trade(t.cars[i]); },
  buy(t, i, type) { const c = t.cars[i]; if (!MODEL[type] || c.type === type || t.money < this.price(t, i, type)) return false; t.money -= this.price(t, i, type); t.cars[i] = { type, up: { engine: 0, aero: 0, chassis: 0 } }; return true; },
  /* how good a car is, in one number (the team manager's guesses, the races not seen) */
  score(c) { const s = this.stats(c); return s.pace * 0.7 + s.tyres * 0.12 + s.fuel * 0.08 + s.tough * 0.1; },
  /* the team manager: a faster model when it is easily paid for, else the cheapest level on offer */
  manage(t) {
    for (const i of [0, 1]) { const now = MODEL[t.cars[i].type], next = Object.keys(MODEL).filter(k => MODEL[k].pace > this.stats(t.cars[i]).pace + 0.04).sort((a, b) => MODEL[a].price - MODEL[b].price)[0]; if (next && now && t.money > this.price(t, i, next) * 3 + PEOPLE.wages(t) * 3) this.buy(t, i, next); }
    let b = null; for (const i of [0, 1]) for (const k in UPGRADE) if (!this.why(t, i, k)) { const c = this.cost(t.cars[i], k); if (t.money > c * 4 + PEOPLE.wages(t) * 2 && (!b || c < b[2])) b = [i, k, c]; } if (b) this.upgrade(t, b[0], b[1]);
  },

  /* ---- paint ---- */
  ink(h) { return ((h >> 16) * 0.3 + (h >> 8 & 255) * 0.59 + (h & 255) * 0.11) / 255 > 0.55 ? 0x17191d : 0xf4f4f0; },
  colour(t, i, h) { const p = t.paint; p.pal[i] = h; p.pal[3] = this.ink(p.pal[0]); t.col = p.pal[0]; },
  scheme(t, s) { t.paint.scheme = s; },
  /* the same scheme drawn another way */
  vary(t) { const r = CAREER.rng(t, 6); t.paint.r = Array.from({ length: 12 }, r); },
  /* the names on the car, the one in the main place first; none signed: none on it */
  names(t) { const S = t.sponsors.map(s => s.name); if (!S.includes(t.main)) t.main = S[0] || ''; return S.sort((a, b) => (b === t.main) - (a === t.main)); },
  /* the livery LIVERY.draw wants: brands by place — 0 doors and hood, 1 sills and tail deck, 2 nose, 3 by the rear wheel, 4 the back */
  livery(t) { const S = this.names(t).map(n => BRANDS.findIndex(b => b.name === n)), g = i => S.length ? S[Math.min(i, S.length - 1)] : -1, p = t.paint; return { pal: p.pal, scheme: p.scheme, r: p.r, gloss: p.gloss, brands: [g(0), g(1), g(2), g(1), g(2)] }; }
};
/* a first livery for a new team, rolled without the canvas (LIVERY, js/livery.js, is not pure) */
function LIVERY_ROLL(seed) { const r = mulberry32(seed * 7919 + 13); return { pal: GARAGE_PAL[Math.floor(r() * GARAGE_PAL.length)], scheme: GARAGE_SCHEMES[Math.floor(r() * GARAGE_SCHEMES.length)], r: Array.from({ length: 12 }, r), gloss: r() < 0.16 ? 0.15 : 1 }; }
const GARAGE_SCHEMES = ['stripes', 'sweep', 'bars', 'two', 'shards', 'dots', 'hoop', 'fade', 'waves', 'split'];
const GARAGE_PAL = [[0xc8201c, 0xf4f4f0, 0x17191d, 0xf4f4f0], [0x123a6e, 0xf0b21a, 0xf4f4f0, 0xf4f4f0], [0xf4f4f0, 0x1f5fb8, 0xc8201c, 0x17191d], [0x17191d, 0xf0b21a, 0x8a8f96, 0xf0b21a], [0xf0741a, 0x17314e, 0xf4f4f0, 0xf4f4f0], [0x0f5a3c, 0xd8c078, 0xf4f4f0, 0xf4f4f0], [0xf2c21a, 0x17191d, 0xc8201c, 0x17191d], [0x2f9be0, 0xf4f4f0, 0x123a6e, 0xf4f4f0]];
