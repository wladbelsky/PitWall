'use strict';
/* ===== The team's base: its buildings, what each level gives, building in real time; where they stand =====
   Pure. Levels 0 (a bare plot) … 3; one project at a time, finished `hours` after it starts (the clock is passed in: `now`, ms).
   The base is a scene of its own: the team's test track (TRACKGEN with p.base), no stands, the buildings on level plots
   beside the pits (MAP.hq).                                                                                                    */
const HQ = {
  workshop: {
    label: 'Workshop',
    what: 'Cars better set up; repairs in the pits go faster',
    cost: [0, 40000, 160000, 480000],
    hours: [0, 0.5, 3, 10],
    start: 1,
    size: [44, 26],
  },
  offices: {
    label: 'Offices',
    what: 'Better sponsor deals; room for a third sponsor from level 2',
    cost: [0, 30000, 140000, 420000],
    hours: [0, 0.5, 3, 10],
    start: 1,
    size: [32, 22],
  },
  sim: {
    label: 'Simulator',
    what: 'Training gives more and tires less; drivers learn faster racing',
    cost: [0, 50000, 180000, 520000],
    hours: [0, 1, 4, 12],
    start: 0,
    size: [24, 18],
  },
  tyres: {
    label: 'Tyre store',
    what: 'Tyres last longer',
    cost: [0, 35000, 130000, 380000],
    hours: [0, 0.5, 3, 9],
    start: 0,
    size: [28, 18],
  },
  tunnel: {
    label: 'Wind tunnel',
    what: 'More pace from the car',
    cost: [0, 120000, 380000, 900000],
    hours: [0, 2, 8, 20],
    start: 0,
    size: [58, 16],
  },
  transport: {
    label: 'Transport',
    what: 'Lower entry fees; one more event to pick from at levels 2 and 3',
    cost: [0, 45000, 170000, 460000],
    hours: [0, 1, 4, 12],
    start: 0,
    size: [40, 24],
  },
  motorhome: {
    label: 'Motorhome',
    what: 'Drivers rest faster and tire less',
    cost: [0, 30000, 120000, 360000],
    hours: [0, 0.5, 3, 9],
    start: 0,
    size: [34, 16],
  },
};
const HQ_KEYS = Object.keys(HQ);
const BASE = {
  /* the base a team starts with, and its home: the test track's land */
  start(t) {
    t.hq = {};
    for (const k of HQ_KEYS) t.hq[k] = HQ[k].start;
    t.build = null;
    t.home = 1 + (((t.seed * 2654435761) >>> 0) % 99991);
    t.col = [0xd0312a, 0x1f6fd0, 0x1d9a5b, 0xf29a1f, 0x7a3fd0, 0x0f8f9a][t.seed % 6];
  },
  lv(t, k) {
    return t.hq ? t.hq[k] || 0 : 0;
  },
  /* the test track: short, gentle, in the country (never a street circuit) */
  track(t) {
    const p = TRACKGEN.roll(t.home);
    if (BIOMES[p.biome].city || BIOMES[p.biome].sea) p.biome = 'woods';
    return Object.assign(p, { eight: false, len: 2.3, elev: Math.min(p.elev, 0.35), cx: 0.3, vary: 0, base: true });
  },

  /* ---- building ---- */
  next(t, k) {
    const l = this.lv(t, k);
    return l < 3 ? { lv: l + 1, cost: HQ[k].cost[l + 1], hours: HQ[k].hours[l + 1] } : null;
  },
  can(t, k) {
    const n = this.next(t, k);
    return !!n && !t.build && t.money >= n.cost;
  },
  build(t, k, now) {
    if (!this.can(t, k)) return false;
    const n = this.next(t, k);
    t.money -= n.cost;
    t.build = { k, lv: n.lv, from: now, end: now + n.hours * 3600e3 };
    return true;
  },
  /* a project finished? → its key */
  tick(t, now) {
    const b = t.build;
    if (!b || now < b.end) return null;
    t.hq[b.k] = b.lv;
    t.build = null;
    return b.k;
  },
  done(t, now) {
    const b = t.build;
    return b ? clamp((now - b.from) / (b.end - b.from), 0, 1) : 0;
  },
  /* the team manager: the cheapest next level, when it leaves plenty */
  manage(t, now) {
    if (t.build) return;
    let b = null;
    for (const k of HQ_KEYS) {
      const n = this.next(t, k);
      if (n && t.money > n.cost * 1.6 + PEOPLE.wages(t) && (!b || n.cost < b.cost)) b = { k, cost: n.cost };
    }
    if (b) this.build(t, b.k, now);
  },

  /* ---- what the levels give ---- */
  kit(t, kit) {
    const w = this.lv(t, 'workshop'),
      a = this.lv(t, 'tunnel'),
      y = this.lv(t, 'tyres');
    return Object.assign(kit, {
      setup: Math.min(1, kit.setup + 0.02 * w + 0.035 * a),
      tyres: Math.min(1, kit.tyres + 0.05 * y),
      fix: 1 - 0.12 * w,
    });
  },
  train(t) {
    const s = this.lv(t, 'sim');
    return { gain: 1 + 0.25 * s, tire: 1 - 0.25 * s, xp: 1 + 0.3 * s };
  },
  rest(t) {
    const m = this.lv(t, 'motorhome');
    return { rest: 1 + 0.25 * m, drive: 1 - 0.1 * m };
  },
  slots(t) {
    return this.lv(t, 'offices') >= 2 ? 1 : 0;
  },
  deals(t) {
    return 0.05 * this.lv(t, 'offices');
  },
  fee(t) {
    return 1 - 0.08 * this.lv(t, 'transport');
  },
  offers(t) {
    const l = this.lv(t, 'transport');
    return 3 + (l >= 2) + (l >= 3);
  },
};

/* ---- the grounds: one level site beside the pits, laid out like a works — a gate towards the paddock, an avenue in, a street
   across with the buildings in two rows facing it, a car park off the avenue. In the site's frame u runs along the track, v away
   from it (0 the front fence); a building's own frame has its front at v 0, so the row nearer the track is turned round. ---- */
const SITE = {
  w: 244,
  d: 112, // m along the track, away from it
  gate: -104,
  street: 60, // the avenue's u, the street's v
  front: 52,
  back: 70, // where the two rows have their fronts
  rows: { f: { motorhome: -29, transport: 20, workshop: 76 }, b: { offices: -88, sim: -46, tunnel: 9, tyres: 68 } }, // the middle of each building, u
  park: { u: -76, v: 12, L: 36, D: 30 },
};
Object.assign(MAP, {
  hq: [],
  hqC: null,
  site: null,
  plots(T, p) {
    const P = T.pit,
      mid = (P.s0 + P.s1) / 2,
      W = SITE.w,
      D = SITE.d,
      C = [];
    this.hq = [];
    this.site = null;
    this.hqC = [T.x[0], T.z[0]];
    for (const sg of [P.side, -P.side])
      for (let s = mid - 220; s <= mid + 220; s += 16)
        for (let q = 44; q <= 320; q += 10)
          C.push({ s, q, sg, w: Math.abs(s + SITE.gate * sg - mid) * 0.7 + q + (sg === P.side ? 0 : 160) }); // the gate by the middle of the pits
    C.sort((a, b) => a.w - b.w);
    let S = null; // the nearest place that is not too rough: the land is made level anyway
    for (const lim of [12, 18, 26]) {
      for (const c of C) {
        const i = this.si(T, c.s),
          ux = T.tx[i] * c.sg,
          uz = T.tz[i] * c.sg, // u turned with the side, so the frame is never a mirror
          vx = -T.tz[i] * c.sg,
          vz = T.tx[i] * c.sg,
          x = T.x[i] + vx * c.q,
          z = T.z[i] + vz * c.q,
          g = this.clearFor(x, z, ux, uz, vx, vz, W, D, 3);
        if (!g || g.hi - g.lo > lim) continue;
        S = { x, z, ux, uz, vx, vz, W, D, y: (g.lo + g.hi) / 2, q: c.q, i, sg: c.sg };
        break;
      }
      if (S) break;
    }
    if (!S) return;
    this.site = S;
    this.take(S.x, S.z, S.ux, S.uz, S.vx, S.vz, W, D, S.y);
    const at = (u, v) => [S.x + S.ux * u + S.vx * v, S.z + S.uz * u + S.vz * v];
    for (const [row, R] of Object.entries(SITE.rows))
      for (const k in R) {
        const [L, d] = HQ[k].size,
          f = row === 'f' ? -1 : 1,
          [x, z] = at(R[k], row === 'f' ? SITE.front : SITE.back);
        this.hq.push({ k, x, z, ux: S.ux * f, uz: S.uz * f, vx: S.vx * f, vz: S.vz * f, L, D: d, y: S.y });
      }
    this.hqC = at(0, D / 2);
    // the way in: from the gate towards the track, as far as the paddock's asphalt (or the run-off's edge), the land made level under it bit by bit
    const j = this.si(T, this.sAt(T, S.i) + SITE.gate * S.sg),
      sj = this.sAt(T, j),
      inPit = S.sg === P.side && sj > P.a0 && sj < P.a1,
      end = T.w[j] / 2 + (inPit ? TRACKGEN.pitOut(T, sj) + 3 : this.run(T, j, S.sg) + 9),
      len = Math.max(0, S.q - end),
      [ex, ez] = at(SITE.gate, -len),
      ye = this.sample(this.h, ex, ez);
    for (let a = 0; a < len; a += 10) {
      const b = Math.min(len, a + 10),
        [x, z] = at(SITE.gate, -b);
      this.take(x, z, S.ux, S.uz, S.vx, S.vz, 12, b - a, lerp(S.y, ye, (a + b) / 2 / len));
    }
    S.road = len;
  },
});
