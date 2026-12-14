'use strict';
/* ===== The team's cars and their paint =====
   Pure. A model is one of the bodies (CARS_OF) with a character of its own: pace, how kind it is to its tyres, how little it drinks, how
   much of a knock it takes (all 0 … 1). The team has one car for each of its two seats: { type, up: { engine, aero, chassis } }, and the
   cars it keeps beside them in its garage (t.garage, GARAGE.ROOM of them), upgrades and all.
   Upgrades are bought level by level; the workshop's level bounds engine and chassis, the wind tunnel's the aero.
   The paint (t.paint) is a livery as LIVERY draws it: a palette, a scheme, the numbers the scheme is drawn by; the team's sponsors
   are the names on it — the one in the main place (the doors, the hood) pays a little more for it.                              */
const MODEL = {
  box: { name: 'Brakk 400', price: 60000, pace: 0.3, tyres: 0.55, fuel: 0.5, tough: 0.8 },
  muscle: { name: 'Dorvan V8', price: 90000, pace: 0.42, tyres: 0.35, fuel: 0.25, tough: 0.75 },
  tourer: { name: 'Anselo GT', price: 140000, pace: 0.5, tyres: 0.55, fuel: 0.55, tough: 0.55 },
  fastback: { name: 'Kestrin RS', price: 190000, pace: 0.56, tyres: 0.75, fuel: 0.6, tough: 0.45 },
  wedge: { name: 'Virelle M', price: 260000, pace: 0.66, tyres: 0.4, fuel: 0.5, tough: 0.4 },
  blade: { name: 'Ostrella V', price: 300000, pace: 0.7, tyres: 0.6, fuel: 0.45, tough: 0.5 },
  chisel: { name: 'Halcyra', price: 340000, pace: 0.74, tyres: 0.5, fuel: 0.3, tough: 0.45 },
  arrow: { name: 'Sagivar', price: 480000, pace: 0.84, tyres: 0.45, fuel: 0.45, tough: 0.25 },
};
const UPGRADE = {
  // a level's price: cost × grow^level; what a level gives; the building whose level bounds it (two levels of the car a level of the building)
  engine: { label: 'Engine', cost: 22000, grow: 1.7, max: 6, gives: { pace: 0.028, fuel: -0.02 }, needs: 'workshop' },
  aero: { label: 'Aero', cost: 30000, grow: 1.7, max: 6, gives: { pace: 0.032 }, needs: 'tunnel' },
  chassis: {
    label: 'Chassis',
    cost: 18000,
    grow: 1.7,
    max: 6,
    gives: { tyres: 0.04, tough: 0.035 },
    needs: 'workshop',
  },
};
const PAINT = {
  colours: [
    0xc8201c, 0xf0741a, 0xf2c21a, 0x7fb02a, 0x0f5a3c, 0x0a7a8a, 0x2f9be0, 0x123a6e, 0x5a1f7a, 0xd83a7a, 0x7a1a2a,
    0xf4f4f0, 0x8a8f96, 0x17191d,
  ],
  main: 1.15,
  trade: 0.4,
  FINISH: [
    ['GLOSS', 1],
    ['MATT', 0.15],
    ['PEARL', 0.6],
  ], // paint.gloss: the shader takes 0.6 for pearl (the user, before the release); the button goes round them
  finish(g) {
    return this.FINISH.reduce((b, f) => (Math.abs(f[1] - g) < Math.abs(b[1] - g) ? f : b));
  },
};
const GARAGE = {
  start(t) {
    const r = mulberry32(t.seed * 613 + 29),
      L = LIVERY_ROLL(t.seed);
    t.cars = [0, 1].map(() => ({ type: 'box', up: { engine: 0, aero: 0, chassis: 0 } }));
    t.garage = [];
    t.paint = {
      pal: L.pal.slice(),
      scheme: L.scheme,
      r: L.r,
      gloss: L.gloss,
      rim: Math.floor(r() * 5),
      dark: Math.floor(r() * 4),
    };
    t.main = '';
    t.col = t.paint.pal[0];
  },
  /* a car's character, its upgrades counted */
  stats(c) {
    const M = MODEL[c.type],
      s = { pace: M.pace, tyres: M.tyres, fuel: M.fuel, tough: M.tough };
    for (const k in UPGRADE) for (const q in UPGRADE[k].gives) s[q] = clamp(s[q] + UPGRADE[k].gives[q] * c.up[k], 0, 1);
    return s;
  },
  /* what the car adds to its crew's kit in a race */
  kit(t, k, kit) {
    const c = t.cars && t.cars[k];
    if (!c) return kit;
    const s = this.stats(c);
    return Object.assign(kit, {
      pace: s.pace,
      tyres: clamp(kit.tyres + (s.tyres - 0.5) * 0.3, 0, 1),
      burn: 1.12 - 0.24 * s.fuel,
      soak: 1.2 - 0.4 * s.tough,
    });
  },
  cost(c, k) {
    const U = UPGRADE[k];
    return Math.round((U.cost * U.grow ** c.up[k]) / 100) * 100;
  },
  /* why a level cannot be bought: '' when it can */
  why(t, i, k) {
    const c = t.cars[i],
      U = UPGRADE[k];
    if (c.up[k] >= U.max) return 'at its best';
    const need = Math.ceil((c.up[k] + 1) / 2);
    if (BASE.lv(t, U.needs) < need) return HQ[U.needs].label.toLowerCase() + ' level ' + need;
    return t.money < this.cost(c, k) ? 'cannot afford' : '';
  },
  upgrade(t, i, k) {
    if (this.why(t, i, k)) return false;
    const c = t.cars[i];
    t.money -= this.cost(c, k);
    c.up[k]++;
    return true;
  },
  /* what the old car is taken back for: a part of its price and of what was put into it */
  trade(c) {
    let v = MODEL[c.type].price;
    for (const k in UPGRADE) for (let n = 0; n < c.up[k]; n++) v += UPGRADE[k].cost * UPGRADE[k].grow ** n * 0.5;
    return Math.round((v * PAINT.trade) / 100) * 100;
  },
  /* what a new model costs in seat i with the car there traded in */
  price(t, i, type) {
    return MODEL[type].price - this.trade(t.cars[i]);
  },
  /* the garage (the user, 2026-12-08: a car bought used to be traded in, its upgrades lost): the car a new one replaces goes into it as it
     is, the full price paid — or, the garage full or the money short of the full price, it is traded in as before. Out of it a car goes back
     into a seat (the one there takes its place), or is sold for what a dealer gives for it (trade). The team manager trades in */
  ROOM: 6,
  /* how a new model is had in seat i: 'keep' (the car there to the garage), 'trade' (taken in part payment), or '' (not at all) */
  how(t, i, type) {
    const c = t.cars[i];
    if (!MODEL[type] || c.type === type) return '';
    if (t.garage.length < this.ROOM && t.money >= MODEL[type].price) return 'keep';
    return t.money >= this.price(t, i, type) ? 'trade' : '';
  },
  buy(t, i, type, how = this.how(t, i, type)) {
    const c = t.cars[i];
    if ((how !== 'trade' && how !== 'keep') || !MODEL[type] || c.type === type) return false;
    const p = how === 'keep' ? MODEL[type].price : this.price(t, i, type);
    if (t.money < p || (how === 'keep' && t.garage.length >= this.ROOM)) return false;
    t.money -= p;
    if (how === 'keep') t.garage.push(c);
    t.cars[i] = { type, up: { engine: 0, aero: 0, chassis: 0 } };
    return true;
  },
  /* car j of the garage into seat i, the one there into its place */
  seat(t, j, i) {
    const c = t.garage[j];
    if (!c || !t.cars[i]) return false;
    t.garage[j] = t.cars[i];
    t.cars[i] = c;
    return true;
  },
  sell(t, j) {
    const c = t.garage[j];
    if (!c) return false;
    t.money += this.trade(c);
    t.garage.splice(j, 1);
    return true;
  },
  /* how good a car is, in one number (the team manager's guesses, the races not seen) */
  score(c) {
    const s = this.stats(c);
    return s.pace * 0.7 + s.tyres * 0.12 + s.fuel * 0.08 + s.tough * 0.1;
  },
  /* the team manager: a faster model when it is easily paid for, else the cheapest level on offer */
  manage(t) {
    for (const i of [0, 1]) {
      const now = MODEL[t.cars[i].type],
        next = Object.keys(MODEL)
          .filter(k => MODEL[k].pace > this.stats(t.cars[i]).pace + 0.04)
          .sort((a, b) => MODEL[a].price - MODEL[b].price)[0];
      if (next && now && t.money > this.price(t, i, next) * 3 + PEOPLE.wages(t) * 3) this.buy(t, i, next, 'trade');
    }
    let b = null;
    for (const i of [0, 1])
      for (const k in UPGRADE)
        if (!this.why(t, i, k)) {
          const c = this.cost(t.cars[i], k);
          if (t.money > c * 4 + PEOPLE.wages(t) * 2 && (!b || c < b[2])) b = [i, k, c];
        }
    if (b) this.upgrade(t, b[0], b[1]);
  },

  /* ---- paint ---- */
  ink(h) {
    return ((h >> 16) * 0.3 + ((h >> 8) & 255) * 0.59 + (h & 255) * 0.11) / 255 > 0.55 ? 0x17191d : 0xf4f4f0;
  },
  colour(t, i, h) {
    const p = t.paint;
    p.pal[i] = h;
    p.pal[3] = this.ink(p.pal[0]);
    t.col = p.pal[0];
  },
  scheme(t, s) {
    t.paint.scheme = s;
  },
  /* the scheme's variant, one of eight (LIVERY.draw reads it from r[11]): the arrows in the paint */
  cutOf: p => Math.floor((p.r[11] || 0) * 8) % 8,
  cut(t, d) {
    const p = t.paint,
      v = (this.cutOf(p) + d + 8) % 8;
    p.r = p.r.slice();
    p.r[11] = (v + 0.5) / 8;
  },
  /* the names on the car, the one that pays most first: it has the doors, and pays PAINT.main more for them (the user: no choosing) */
  names(t) {
    const S = t.sponsors
      .slice()
      .sort((a, b) => b.per - a.per)
      .map(s => s.name);
    t.main = S[0] || '';
    return S;
  },
  /* where each goes, by how many there are (the places LIVERY.draw knows: doors, hood, sills, by the front wheel, by the rear one, nose, tail,
     the deck over it): one is everywhere (the user), two share the car out, three and four take a place each and share the rest */
  SPOTS: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 1, 1, 0, 1, 0, 1, 0],
    [0, 1, 2, 2, 1, 1, 0, 2],
    [0, 1, 2, 3, 3, 1, 0, 2],
  ],
  PLACE: ['doors', 'hood', 'sills', 'front wings', 'rear quarters', 'nose', 'tail', 'rear deck'],
  livery(t) {
    const S = this.names(t).map(n => BRANDS.findIndex(b => b.name === n)),
      p = t.paint,
      q = S.length ? this.SPOTS[Math.min(S.length, 4) - 1] : null;
    return { pal: p.pal, scheme: p.scheme, r: p.r, gloss: p.gloss, brands: q ? q.map(k => S[k]) : Array(8).fill(-1) };
  },
};
/* a first livery for a new team, rolled without the canvas (LIVERY, js/livery.js, is not pure) */
function LIVERY_ROLL(seed) {
  const r = mulberry32(seed * 7919 + 13);
  return {
    pal: GARAGE_PAL[Math.floor(r() * GARAGE_PAL.length)],
    scheme: GARAGE_SCHEMES[Math.floor(r() * GARAGE_SCHEMES.length)],
    r: Array.from({ length: 12 }, r),
    gloss: r() < 0.16 ? 0.15 : 1,
  };
}
const GARAGE_SCHEMES = [
  'stripes',
  'sweep',
  'two',
  'hoop',
  'sash',
  'bars',
  'chevrons',
  'fade',
  'dots',
  'checks',
  'pixels',
  'hex',
  'shards',
  'flames',
  'waves',
]; // LIVERY.draw draws them; split gone (the user), a scheme no longer here is drawn as 'two'
const GARAGE_PAL = [
  [0xc8201c, 0xf4f4f0, 0x17191d, 0xf4f4f0],
  [0x123a6e, 0xf0b21a, 0xf4f4f0, 0xf4f4f0],
  [0xf4f4f0, 0x1f5fb8, 0xc8201c, 0x17191d],
  [0x17191d, 0xf0b21a, 0x8a8f96, 0xf0b21a],
  [0xf0741a, 0x17314e, 0xf4f4f0, 0xf4f4f0],
  [0x0f5a3c, 0xd8c078, 0xf4f4f0, 0xf4f4f0],
  [0xf2c21a, 0x17191d, 0xc8201c, 0x17191d],
  [0x2f9be0, 0xf4f4f0, 0x123a6e, 0xf4f4f0],
];
