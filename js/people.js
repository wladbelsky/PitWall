'use strict';
/* ===== The team's people: drivers, the pit crew, engineers, the manager =====
   Pure. A person: { id, n (name), role, s: { stat: 0 … 1 }, pot (how far training and racing can take them), wage (a day), fat (drivers'
   fatigue 0 … 1), seat (a driver's car: 0 1, −1 resting), tr (races before the next training) }.
   How they count in a race (SIM): a driver's pace is the rating, cons the mistakes, rain and night the pace in the wet and the dark,
   stam how a long stint tires; the crew's speed and care the stops; an engineer's setup the pace, tyres the wear, strat the calls;
   the manager's deals the sponsors, scout who can be hired, logis the entry fees and how soon drivers rest.                       */
const ROLE = {
  driver: {
    label: 'Driver',
    stats: ['pace', 'cons', 'rain', 'night', 'stam'],
    w: [0.46, 0.2, 0.12, 0.07, 0.15],
    max: 6,
    wage: 1.4,
  },
  crew: { label: 'Pit crew', stats: ['speed', 'care'], w: [0.6, 0.4], max: 3, wage: 0.8 },
  eng: { label: 'Engineer', stats: ['setup', 'tyres', 'strat'], w: [0.45, 0.3, 0.25], max: 2, wage: 1 },
  mgr: { label: 'Manager', stats: ['deals', 'scout', 'logis'], w: [0.45, 0.25, 0.3], max: 1, wage: 0.9 },
};
const STAFF = {
  wage: 4000,
  top: 80000,
  pow: 2.2, // a day: wage + top × overall^pow, × the role's
  sign: 2,
  part: 1, // days of wage to sign someone, to let them go
  train: { days: 1.5, cool: 3, gain: [0.012, 0.035], tire: 0.12 }, // its price in days of wage, races between two, what it gives, what it costs a driver
  xp: 0.006, // a stat a race grows by, × √hours, up to pot
  drive: 0.2,
  rest: 300, // fatigue an hour at the wheel (× how little stamina); minutes for half of it to go (× the manager's logistics, the motorhome)
  gap: [60, 0.25], // the rest between two races, in minutes: an hour, and a quarter of the race's length more (two drivers in sprints
  // stood at 100 with rest only in the race; the user). Two in 20 / 30 / 60-minute races settle near 35 / 45 / 65
  market: 5,
  start: [0.3, 0.27], // people on the market after every race; the first two drivers
};
const NONE = { speed: 0.1, care: 0.1, setup: 0.1, tyres: 0.1, strat: 0.1, deals: 0.1, scout: 0.1, logis: 0.1 }; // nobody in the role
const PEOPLE = {
  /* ---- who they are ---- */
  name(r) {
    const F = [
        'Teo',
        'Mara',
        'Ilan',
        'Sova',
        'Kai',
        'Lena',
        'Ravi',
        'Ines',
        'Oskar',
        'Yuna',
        'Davor',
        'Nell',
        'Ezio',
        'Tamsin',
        'Bram',
        'Lior',
        'Ada',
        'Joss',
        'Mika',
        'Rhea',
        'Anouk',
        'Cato',
        'Pia',
        'Soren',
      ],
      A = [
        'Mar',
        'Vel',
        'Hol',
        'Kes',
        'Bran',
        'Tor',
        'Lun',
        'Dav',
        'Ost',
        'Fen',
        'Rav',
        'Sil',
        'Cor',
        'Hask',
        'Alb',
        'Wyn',
      ],
      B = [
        'lund',
        'ova',
        'stad',
        'ari',
        'enko',
        'wick',
        'eira',
        'berg',
        'ani',
        'hoff',
        'sen',
        'ell',
        'oni',
        'ström',
        'ez',
        'quist',
      ];
    const p = x => x[Math.floor(r() * x.length)];
    return p(F) + ' ' + p(A) + p(B);
  },
  ov(p) {
    const R = ROLE[p.role];
    return R.stats.reduce((a, k, i) => a + p.s[k] * R.w[i], 0);
  },
  pay(role, ov) {
    return Math.round(((STAFF.wage + STAFF.top * ov ** STAFF.pow) * ROLE[role].wage) / 100) * 100;
  },
  /* someone of that role, about that good */
  roll(t, role, q) {
    const r = CAREER.rng(t, 3),
      R = ROLE[role],
      s = {};
    R.stats.forEach((k, i) => {
      s[k] = +clamp(q + (r() - 0.5) * (i ? 0.3 : 0.1), 0.03, 0.97).toFixed(3);
    }); // the main stat close to how good they are
    const p = {
      id: ++t.pid,
      n: this.name(r),
      role,
      s,
      pot: +clamp(q + 0.08 + r() * 0.3, 0.1, 0.99).toFixed(3),
      fat: 0,
      seat: -1,
      tr: 0,
      races: 0,
      tk: null,
    };
    p.wage = this.pay(role, this.ov(p));
    return p;
  },
  start(t) {
    t.pid = 0;
    t.staff = [
      this.roll(t, 'driver', STAFF.start[0]),
      this.roll(t, 'driver', STAFF.start[1]),
      this.roll(t, 'crew', 0.28),
      this.roll(t, 'eng', 0.28),
      this.roll(t, 'mgr', 0.25),
    ];
    t.staff[0].seat = 0;
    t.staff[1].seat = 1;
    this.market(t);
  },
  /* who can be hired: better as the team's name grows and the manager looks harder */
  market(t) {
    const r = CAREER.rng(t, 4),
      sc = this.best(t, 'mgr', 'scout'),
      base = clamp(0.24 + t.rep / 1500 + sc * 0.14, 0.1, 0.85),
      K = Object.keys(ROLE),
      out = [];
    for (let i = 0; i < STAFF.market; i++)
      out.push(
        this.roll(t, i < 2 ? 'driver' : K[1 + Math.floor(r() * 3)], clamp(base + (r() - 0.3) * 0.3, 0.05, 0.95))
      );
    t.market = out;
  },
  of(t, role) {
    return t.staff.filter(p => p.role === role);
  },
  best(t, role, k) {
    const A = this.of(t, role);
    return A.length ? Math.max(...A.map(p => p.s[k])) : NONE[k] || 0.1;
  },
  wages(t) {
    return t.staff.reduce((a, p) => a + p.wage, 0);
  },
  slots(t) {
    return 2 + (this.best(t, 'mgr', 'deals') >= 0.7 ? 1 : 0) + BASE.slots(t);
  },
  deals(t) {
    return 0.8 + 0.45 * this.best(t, 'mgr', 'deals') + BASE.deals(t);
  },
  logis(t) {
    return 1.15 - 0.35 * this.best(t, 'mgr', 'logis');
  },

  /* ---- a car's line-up for a race: its drivers, the freshest first; the crew and its engineer ---- */
  /* every car keeps a driver: a resting one is sat in if a car has none, else one from the other car if it has two — never `keep`, the one
     just moved, while there is another (the user, 2026-12-09: with two drivers the first, moved to car 2, was sat back in car 1 at once) */
  seats(t, keep = null) {
    const D = this.of(t, 'driver');
    for (const k of [0, 1])
      if (!D.some(p => p.seat === k)) {
        const ok = p => p.seat < 0 || (p.seat === 1 - k && D.filter(q => q.seat === 1 - k).length > 1),
          A = D.filter(ok).sort((a, b) => (b.seat < 0) - (a.seat < 0) || a.fat - b.fat),
          f = A.find(p => p !== keep) || A[0];
        if (f) f.seat = k;
      }
  },
  /* what a driver brings to a race: the pace less what tiredness takes off it there (SIM.pace) — who drives a car first, and who at all when it takes
     fewer than are in it (the user, 2026-12-10: the freshest went, the fastest sat out the sprints) */
  form(p) {
    return p.s.pace - p.fat * 0.15;
  },
  lineup(t, k) {
    this.seats(t);
    const D = this.of(t, 'driver')
        .filter(p => p.seat === k)
        .sort((a, b) => this.form(b) - this.form(a)),
      CR = this.crews(t),
      C = CR[0],
      E = this.of(t, 'eng'),
      e = E[k] || E[0],
      sk = (p, x) => (p ? p.s[x] : NONE[x]);
    const dv = D.map(p => ({
      id: p.id,
      n: p.n,
      pace: p.s.pace,
      cons: p.s.cons,
      rain: p.s.rain,
      night: p.s.night,
      stam: p.s.stam,
      fat: +p.fat.toFixed(3),
    }));
    return {
      rating: dv.length ? dv[0].pace : 0.1,
      dv,
      kit: GARAGE.kit(
        t,
        k,
        BASE.kit(t, {
          speed: sk(C, 'speed'),
          care: sk(C, 'care'),
          crews: (CR.length ? CR : [null]).map(p => ({
            speed: sk(p, 'speed'),
            care: sk(p, 'care'),
            fat: p ? +p.fat.toFixed(3) : 0,
          })),
          setup: sk(e, 'setup'),
          tyres: sk(e, 'tyres'),
          strat: sk(e, 'strat'),
        })
      ),
    };
  },
  /* the team's pit crews, the freshest first: who works a race, and its first shift */
  crews(t) {
    return this.of(t, 'crew')
      .slice()
      .sort((a, b) => a.fat - b.fat);
  },
  /* how good a car of the team is, all told: for the team manager's guesses and the races worked out without the screen */
  score(L) {
    const d = L.dv[0] || { pace: 0.1, cons: 0.1, fat: 0 };
    return (
      d.pace * 0.6 +
      d.cons * 0.1 +
      L.kit.setup * 0.1 +
      (L.kit.pace === undefined ? 0.5 : L.kit.pace) * 0.2 -
      d.fat * 0.15
    );
  },
  strength(t) {
    return (this.score(this.lineup(t, 0)) + this.score(this.lineup(t, 1))) / 2;
  },

  /* ---- what the player does ---- */
  /* the manager, the one role of one, is never left empty (the user fired the only manager): one hired there replaces the one there, who goes
     with a day's wage as when let go. Elsewhere a full role has no room; two drivers and one of every other role always stay */
  swap(t, p) {
    const A = this.of(t, p.role);
    return A.length >= ROLE[p.role].max && ROLE[p.role].max === 1 ? A[0] : null;
  },
  hireCost(t, p) {
    const o = this.swap(t, p);
    return p.wage * STAFF.sign + (o ? o.wage * STAFF.part : 0);
  },
  canHire(t, p) {
    return !!p && (this.of(t, p.role).length < ROLE[p.role].max || !!this.swap(t, p)) && t.money >= this.hireCost(t, p);
  },
  hire(t, i) {
    const p = t.market[i];
    if (!this.canHire(t, p)) return false;
    const o = this.swap(t, p);
    t.money -= this.hireCost(t, p);
    if (o) t.staff.splice(t.staff.indexOf(o), 1);
    t.market.splice(i, 1);
    t.staff.push(p);
    if (p.role === 'driver') p.seat = -1;
    this.seats(t);
    return true;
  },
  canFire(t, p) {
    return (
      !!p &&
      p.role !== 'mgr' &&
      this.of(t, p.role).length > (p.role === 'driver' ? 2 : 1) &&
      t.money >= p.wage * STAFF.part
    );
  }, // the manager is only ever replaced
  fire(t, id) {
    const p = t.staff.find(q => q.id === id);
    if (!this.canFire(t, p)) return false;
    t.money -= p.wage * STAFF.part;
    t.staff.splice(t.staff.indexOf(p), 1);
    this.seats(t);
    return true;
  },
  cost(p) {
    return Math.round((p.wage * STAFF.train.days) / 100) * 100;
  },
  /* what a training raises: the stat the player chose (tk), while it is short of the person's potential; else the weakest that is (the user: it was
     always the weakest — two trainings of a driver went to the night and the rain, and he was no faster) */
  target(p) {
    const K = ROLE[p.role].stats.filter(k => p.s[k] < p.pot - 0.005);
    return !K.length ? null : K.includes(p.tk) ? p.tk : K.reduce((a, b) => (p.s[b] < p.s[a] ? b : a));
  },
  aim(t, id, k) {
    const p = t.staff.find(q => q.id === id);
    if (p && ROLE[p.role].stats.includes(k)) p.tk = k;
  }, // one at the potential too: the button then says so (the user)
  capped: (p, k) => p.s[k] >= p.pot - 0.005,
  canTrain(t, p) {
    return p.tr <= 0 && t.money >= this.cost(p) && ROLE[p.role].stats.some(k => p.s[k] < p.pot - 0.005);
  },
  train(t, id) {
    const p = t.staff.find(q => q.id === id);
    if (!p || !this.canTrain(t, p)) return null;
    const r = CAREER.rng(t, 5),
      k = this.target(p);
    const B = BASE.train(t),
      g = Math.min(p.pot - p.s[k], lerp(STAFF.train.gain[0], STAFF.train.gain[1], r()) * B.gain);
    t.money -= this.cost(p);
    p.s[k] = +(p.s[k] + g).toFixed(3);
    p.tr = STAFF.train.cool;
    if (p.role === 'driver') p.fat = Math.min(1, p.fat + STAFF.train.tire * B.tire);
    p.wage = this.pay(p.role, this.ov(p));
    return { k, g };
  },
  /* a driver's button: car 1 → car 2 → resting → car 1; with only two drivers the two change cars (a car is never left without one) */
  seat(t, id) {
    const p = t.staff.find(q => q.id === id);
    if (!p || p.role !== 'driver') return;
    p.seat = p.seat === 0 ? 1 : p.seat === 1 && this.of(t, 'driver').length > 2 ? -1 : 0;
    this.seats(t, p);
  },

  /* ---- after a race of mins minutes: wages paid, fatigue, a little experience. Fatigue halves in STAFF.rest minutes, sooner with a better
     manager's logistics (it worked the other way round) and the motorhome: in the race for those who rest, then for all to the next one ---- */
  after(t, ev) {
    const m = ev.mins + 10,
      h = ev.mins / 60,
      H = BASE.rest(t),
      X = BASE.train(t),
      T = STAFF.rest / ((0.8 + 0.8 * this.best(t, 'mgr', 'logis')) * H.rest),
      rest = Math.exp((-m * Math.LN2) / T),
      gap = Math.exp((-(STAFF.gap[0] + STAFF.gap[1] * ev.mins) * Math.LN2) / T),
      wages = Math.round((this.wages(t) * m) / 1440);
    const n = ev.mins > 360 ? 3 : ev.mins > 120 ? 2 : 1,
      drove = new Set();
    for (const k of [0, 1])
      this.of(t, 'driver')
        .filter(p => p.seat === k)
        .sort((a, b) => this.form(b) - this.form(a))
        .slice(0, n)
        .forEach(p => drove.add(p.id)); // those of a car who drive (PEOPLE.lineup), the others rest
    const C = this.crews(t),
      worked = C.slice(0, n),
      cs = worked.length; // the pit crews in shifts as SIM.setup takes them; the hours shared
    for (const p of t.staff) {
      p.tr = Math.max(0, p.tr - 1);
      p.races++;
      const R = ROLE[p.role],
        on = p.role !== 'driver' || p.seat >= 0;
      if (p.role === 'driver') {
        const share = drove.has(p.id)
          ? h / Math.max(1, Math.min(this.of(t, 'driver').filter(q => q.seat === p.seat).length, n))
          : 0;
        p.fat = clamp(p.fat * rest + share * STAFF.drive * H.drive * (1.4 - p.s.stam), 0, 1) * gap;
      } // the race, then the days to the next
      else if (p.role === 'crew')
        p.fat = clamp(p.fat * rest + (worked.includes(p) ? h / cs : 0) * SHIFT.hour * H.drive, 0, 1) * gap;
      if (on)
        for (const k of R.stats)
          p.s[k] = +Math.min(
            Math.max(p.s[k], p.pot),
            p.s[k] + STAFF.xp * X.xp * Math.sqrt(h) * 0.5 * (p.s[k] < p.pot ? 1 : 0)
          ).toFixed(3);
    }
    t.money -= wages;
    this.market(t);
    return wages;
  },
  /* the team manager, when nobody else looks: rests a tired driver, fills an empty role, trains when the money is plenty */
  manage(t) {
    for (const k of [0, 1]) {
      const on = this.of(t, 'driver')
          .filter(p => p.seat === k)
          .sort((a, b) => b.fat - a.fat)[0],
        f = this.of(t, 'driver')
          .filter(p => p.seat < 0)
          .sort((a, b) => a.fat - b.fat)[0];
      if (on && f && on.fat > 0.55 && f.fat < on.fat - 0.25) {
        f.seat = k;
        on.seat = -1;
      }
    }
    const per = t.lic >= 3 ? 3 : t.lic >= 2 ? 2 : 1;
    for (const k of [0, 1])
      for (let n = 0; n < 3 && this.of(t, 'driver').filter(p => p.seat === k).length < per; n++) {
        const f = this.of(t, 'driver')
          .filter(p => p.seat < 0)
          .sort((a, b) => a.fat - b.fat)[0];
        if (!f) break;
        f.seat = k;
      } // a long race takes two or three in a car
    for (const role of ['crew', 'eng', 'mgr'])
      if (!this.of(t, role).length) {
        const i = t.market.findIndex(p => p.role === role && p.wage * (STAFF.sign + 3) < t.money);
        if (i >= 0) this.hire(t, i);
      }
    const need = t.lic >= 3 ? 6 : t.lic >= 2 ? 4 : 2; // drivers enough for the longest races the licence allows
    for (let i = 0; i < t.market.length; i++) {
      const p = t.market[i],
        A = this.of(t, p.role),
        worst = A.slice().sort((a, b) => this.ov(a) - this.ov(b))[0],
        more =
          p.role === 'driver'
            ? A.length < need
            : p.role === 'crew'
              ? A.length < per
              : !A.length /* a crew a shift: as many as a car has drivers */,
        better = worst && this.ov(p) > this.ov(worst) + 0.1;
      if ((more || better) && t.money > p.wage * 20) {
        if (!more && A.length >= ROLE[p.role].max && ROLE[p.role].max > 1) this.fire(t, worst.id);
        if (this.hire(t, i)) {
          // (a role of one: the hire replaces)
          i--;
          if (!more && worst && t.staff.includes(worst) && (p.role !== 'driver' || this.of(t, 'driver').length > need))
            this.fire(t, worst.id);
        }
      }
    }
    for (const p of t.staff) if (this.canTrain(t, p) && t.money > this.cost(p) * 25 && p.fat < 0.5) this.train(t, p.id);
  },
};
