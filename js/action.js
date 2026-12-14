'use strict';
/* ===== The race on the screen =====
   ACTION runs RACE (js/race.js) in its fixed steps and shows what is between two of them: where every car stands on the road, how it leans,
   what it throws up, what it has lost, its lights — and the safety car, the crews in the pits, the start lights.                        */
/* the race kept: saved every few seconds, worked out on the next start for the time the wallpaper was off.
   The career (js/career.js): the base (its own page: the test track, the buildings, the paddock's choices) → the event picked is saved
   with its track and the page starts again on it → the race → its result for HOME_T seconds → the paddock over the track: the next
   event straight away, or back to the base if the player wants (the page again).
   Time away: the race in progress to its end, then events worked out by ratings (CAREER.quick), the last one raced for real after a
   reload. ?seed ?t ?fresh: a free race on one track, again and again, nothing saved (?career=1: the career anyway; ?race=1: a new
   career starts with a race, not at the base). */
const HOME_T = 30; // seconds a race's result stays up before the paddock opens
const AWAY_MAX = 86400; // seconds of time away worked out at the most: a day (the user; it was three). The base's buildings go by the clock all the same
const GAME = {
  p: null,
  saveT: 15,
  away: 0,
  free: !QS.has('career') && (QS.has('seed') || QS.has('t') || QS.has('fresh')),
  team: null,
  event: null,
  offer: null,
  sum: null,
  log: null,
  waitT: 0,
  homeT: HOME_T,
  mode: 'race',
  catching: false,
  leaving: false,
  load() {
    if (QS.has('fresh') || QS.has('seed') || QS.has('t')) return null;
    try {
      SAVE.use(localStorage);
      const r = SAVE.load(Date.now(), SIM.valid);
      return r.state;
    } catch (e) {
      return null;
    }
  },
  /* what this start shows: the base, the saved race, the event picked, or a first start → { S, p (the track's parameters), ev, base } */
  boot() {
    const S = this.load();
    if (S) {
      Object.assign(this, {
        team: S.team,
        event: S.event,
        offer: S.offer || null,
        sum: S.sum || null,
        waitT: S.waitT === undefined ? this.T() : S.waitT,
        homeT: S.homeT === undefined ? HOME_T : S.homeT,
        mode: S.mode || 'race',
        p: S.track,
      });
      return { S, p: S.track, ev: this.mode === 'base' ? this.test() : S.event, base: this.mode === 'base' };
    }
    const seed = CFG.seed || 1 + Math.floor(Math.random() * 99999),
      p = TRACKGEN.roll(seed);
    if (BIOMES[CFG.biome]) p.biome = CFG.biome;
    if (QS.has('eight')) p.eight = QS.get('eight') !== '0';
    if (CFG.len) p.len = CFG.len;
    if (CFG.elev >= 0) p.elev = CFG.elev;
    if (CFG.cx >= 0) p.cx = CFG.cx;
    if (CFG.vary >= 0) p.vary = CFG.vary;
    this.p = p;
    const mins = parseFloat(QS.get('mins') || '30');
    if (this.free) return { p, ev: { seed, es: seed, n: CFG.cars, drivers: [CFG.rating, CFG.rating], mins } };
    if (!QS.has('race')) {
      Object.assign(this, this.fresh(seed));
      return { p: this.p, ev: this.test(), base: true };
    } // the game starts at the base
    const t = (this.team = CAREER.team(seed)),
      m = QS.has('mins') ? mins : 20;
    CAREER.pitches(t);
    this.event = {
      seed,
      es: seed,
      track: p,
      name: CAREER.name(seed, p.biome),
      mins: m,
      str: 0.2,
      n: QS.has('cars') ? CFG.cars : 22,
      purse: CAREER.purse(m, 0.2) * 0.6,
      fee: 0,
      club: true,
    };
    return { p, ev: this.event };
  },
  /* how long the paddock waits for the player; who decides when it has: the team manager does everything ('all'), only picks the
     next race ('race'), or nobody does and the paddock waits ('off') — Wallpaper Engine's properties, ?manager= ?wait= */
  T() {
    return clamp(CFG.wait || PADDOCK_T, 10, 3600);
  },
  /* at the base the team's two cars go round its test track */
  test() {
    const t = this.team;
    return { seed: t.home, es: t.home, n: 2, mins: 600, str: 0.3, test: true };
  },
  state() {
    const R = ACTION.R;
    return {
      v: SIM.v,
      at: Date.now(),
      mode: this.mode,
      track: this.p,
      cars: CFG.cars,
      rating: CFG.rating,
      next: ACTION.seed,
      team: this.team,
      event: this.event,
      offer: this.offer,
      sum: this.sum,
      waitT: this.waitT,
      homeT: this.homeT,
      race: R && this.mode === 'race' ? SIM.save(R) : null,
    };
  },
  save() {
    this.saveT = 15;
    if (this.free || this.leaving) return;
    try {
      if (!SAVE.store) SAVE.use(localStorage);
      SAVE.write(this.state(), Date.now());
    } catch (e) {
      /* no storage: the race lives as long as the page */
    }
  },
  /* S saved and the page started again on it, the frames shut over the picture first (js/wipe.js; say: what they show, else where S is).
     A free race (?seed …) or ?fresh would ignore the save: the page then starts at the plain address. */
  write(S, say) {
    this.leaving = true;
    try {
      if (!SAVE.store) SAVE.use(localStorage);
      SAVE.write(S, Date.now());
    } catch (e) {}
    const go = () => {
      if (this.free || QS.has('fresh')) location.replace(location.pathname);
      else location.reload();
    };
    if (!QS.has('noreload')) WIPE.close(S, go, say);
  },
  /* the career as a code, and a code from elsewhere (js/transfer.js): the present career kept as a snapshot, the new one written and the
     page started on it — from now: the time since it was exported is not worked out here, the game it came from had it */
  /* what a new career starts with, at its base: the first start and NEW CAREER alike */
  fresh(seed) {
    const t = CAREER.team(seed);
    CAREER.pitches(t);
    const b = BASE.track(t);
    if (BIOMES[CFG.biome]) b.biome = CFG.biome;
    return {
      team: t,
      event: null,
      offer: CAREER.offers(t),
      sum: null,
      log: null,
      waitT: this.T(),
      homeT: HOME_T,
      mode: 'base',
      p: b,
    };
  },
  /* start over (the user): the career now kept as a snapshot (`reset.…`), then the new one written into a slot, and only with both in the page
     loads on it; storage too full for either, nothing changes and it says so. (Taking the slots away did nothing: with none there SAVE.load
     brings back the newest snapshot — the very career just put aside; nor may a write that failed be passed over: the old one came back) */
  anew() {
    if (this.free || this.leaving) return;
    const now = Date.now();
    try {
      if (!SAVE.store) SAVE.use(localStorage);
    } catch (e) {}
    if (!SAVE.store) {
      SAVEIO.say('This browser keeps nothing here: there is no career to start over.');
      return;
    }
    const old = this.state(),
      F = this.fresh(1 + Math.floor(Math.random() * 99999)),
      id = 'reset.' + now;
    const S = Object.assign({}, old, {
      at: now,
      mode: 'base',
      track: F.p,
      next: F.team.seed,
      team: F.team,
      event: null,
      offer: F.offer,
      sum: null,
      waitT: F.waitT,
      homeT: HOME_T,
      race: null,
      log: null,
    });
    // each refusal says what it is (the review: one message for both); a new career that would not fit takes its snapshot away again, or they piled up
    const key = SAVE.P + 'snap.m.' + id;
    SAVE.snapshot('m', id, SAVE.envelope(old, now));
    if (!SAVE.read(key)) {
      SAVEIO.say('There is no room left to keep this career aside: nothing was changed.');
      return;
    }
    if (!SAVE.write(S, now, true)) {
      try {
        SAVE.store.removeItem(key);
      } catch (e) {}
      SAVEIO.say('There is no room left for a new career: nothing was changed.');
      return;
    }
    this.write(S, 'NEW CAREER');
  },
  exportCode() {
    return SAVE.exportCode(this.state());
  },
  importCode(code) {
    const r = SAVE.importCode(code, s => SIM.valid(s));
    if (!r.state || this.leaving) return r;
    const now = Date.now(),
      S = r.state;
    try {
      if (!SAVE.store) SAVE.use(localStorage);
      if (!this.free && this.team) SAVE.snapshot('m', 'import.' + now, SAVE.envelope(this.state(), now));
    } catch (e) {
      /* no backup to keep */
    }
    S.at = now;
    this.write(S, {
      lb: 'SAVE IMPORTED',
      to: S.team ? S.team.name : 'PIT WALL',
      mt: S.team
        ? LICENCE[S.team.lic].name + ' LICENCE · ' + S.team.races + (S.team.races === 1 ? ' RACE' : ' RACES')
        : '',
    });
    return r;
  },
  resume(S) {
    if (this.mode === 'base') {
      this.atBase((Date.now() - S.at) / 1000, S.log);
      return;
    }
    const R = ACTION.R;
    if (S.race) SIM.load(R, S.race);
    ACTION.seed = S.next || ACTION.seed;
    this.catchUp((Date.now() - S.at) / 1000, S.log);
    if (R.over && this.event && this.event.done && !this.leaving) {
      if (this.homeT > 0) HUD.finish(R);
      else PADDOCK.open();
    }
  },
  /* a race of the career is over: what it brought, what comes next; the result, then home */
  over(R) {
    if (this.free || ACTION.ev.test) {
      ACTION.restart();
      return;
    }
    if (this.event.done) return;
    const res = R.cars.filter(c => c.mine).map(c => ({ pos: c.pos, done: c.done }));
    this.sum = CAREER.fold(
      this.team,
      CAREER.settle(this.team, this.event, res),
      WORLD.score(
        this.team,
        R.cars.map(c => ({ tid: c.tid, pos: c.pos, done: c.done }))
      )
    );
    this.sum.rows = HUD.result(R).filter(r => r.pos <= 3 || r.mine);
    this.event.done = true;
    this.offer = CAREER.offers(this.team);
    this.waitT = this.T();
    this.homeT = HOME_T;
    if (!this.catching) {
      this.save();
      HUD.finish(R);
    }
  },
  /* after a race: the paddock over the track it was raced on */
  paddock() {
    this.homeT = 0;
    HUD.res = null;
    PADDOCK.tab = 'race';
    PADDOCK.open();
  },
  /* back to the base: saved, and the page starts again there */
  home(carry = 0, log = null) {
    if (this.leaving) return;
    this.mode = 'base';
    this.write(
      Object.assign(this.state(), {
        at: Date.now() - carry * 1000,
        mode: 'base',
        track: BASE.track(this.team),
        race: null,
        log,
      })
    );
  },
  /* a free race is open to a team in debt too: wages can take the funds below nothing */
  /* the next event: entered, saved with its track, and the page starts again. carry: seconds of it already gone (time away) */
  pick(i, carry = 0, log = null) {
    const ev = this.offer && this.offer[i];
    if (!ev || (ev.fee > 0 && ev.fee > this.team.money) || this.leaving) return false;
    CAREER.enter(this.team, ev);
    delete ev.T;
    ev.start = CFG.start === 'random' ? CAREER.start(ev) : CFG.start; // the start as the settings are now (when the race's page loads they may not be read yet)
    this.write(
      Object.assign(this.state(), {
        at: Date.now() - carry * 1000,
        mode: 'race',
        track: ev.track,
        event: ev,
        offer: null,
        sum: null,
        race: null,
        waitT: this.T(),
        homeT: HOME_T,
        log,
      })
    );
    return true;
  },
  /* s seconds the screen did not see: a minute or so step by step, more lap by lap; past the end of the race, home and event after event */
  catchUp(s, log) {
    if (this.mode === 'base') {
      this.atBase(s, log);
      return;
    }
    const R = ACTION.R;
    s = Math.min(s, AWAY_MAX);
    const races = log ? log.races.slice() : [],
      all = (log ? log.s : 0) + Math.max(0, s),
      was = R.cars.filter(c => c.mine).map(c => ({ i: c.i, pos: c.pos, lap: c.lap, stops: c.stops }));
    if (log && !this.free) SIM.age(R, Math.min(log.s, AWAY_MAX) - Math.max(0, s)); // a race the team manager began while nobody looked: its cars as dirty as the time away made them, less what this catching up runs
    /* the grid waits for the picture (the user, 2026-12-09: the splash went and the race had started): a race not started yet does not run on through
       a short gap — the wipe, the page loaded again, its shaders made; time away (90 s and more) does */
    if (R.flag === 'grid' && s < 90) s = 0;
    if (s > 1) {
      this.away += s;
      this.catching = true;
      const t0 = R.t;
      if (!R.over) {
        if (s < 90) for (let n = Math.round(s / RACE.dt); n > 0 && !R.over; n--) RACE.step(R);
        else SIM.ahead(R, s);
      }
      let r = s - (R.t - t0);
      if (R.over && this.free) ACTION.restart();
      else if (R.over) {
        const fresh = !this.event.done;
        this.over(R);
        if (fresh) races.push(this.line(this.event, this.sum));
        r -= this.homeT;
        if (r <= 0) this.homeT = -r;
        else {
          this.homeT = 0;
          r -= this.waitT;
          if (r <= 0) this.waitT = -r;
          else {
            this.catching = false;
            if (this.chain(r, races, all)) return;
            this.waitT = this.T();
          }
        }
      }
      this.catching = false;
      CAMS.shot = null;
      if (s >= 60) WEATHER.snap = true;
    }
    if (races.length) this.log = { s: all, races }; // the paddock says it too, when it is open
    if (typeof HUD !== 'undefined' && (s > 1 || races.length)) HUD.missed(all, was, ACTION.R, races);
  },
  /* the base, s seconds later: the paddock's clock ran on, perhaps the team manager picked and raced */
  atBase(s, log) {
    s = Math.min(Math.max(0, s), AWAY_MAX);
    this.log = log || null;
    BASE.tick(this.team, Date.now());
    if (s < 1) return;
    this.away += s;
    const races = log ? log.races.slice() : [],
      all = (log ? log.s : 0) + s,
      r = s - this.waitT;
    if (r <= 0) {
      this.waitT -= s;
      return;
    }
    if (!this.chain(r, races, all)) {
      this.waitT = this.T();
      this.log = { s: all, races };
    }
  },
  /* r seconds of events the screen did not see: picked, worked out, until one is under way → it is raced for real (true) */
  chain(r, races, all) {
    const t = this.team;
    if (CFG.manager === 'off') return false;
    for (let k = 0; r > 0 && k < 600; k++) {
      const now = Date.now() - r * 1000;
      BASE.tick(t, now);
      if (CFG.manager === 'all') CAREER.manage(t, now);
      else CAREER.sponsor(t);
      const ev = CAREER.pick(t, this.offer);
      if (r < ev.mins * 60 + 300) {
        this.pick(this.offer.indexOf(ev), r, { s: all, races });
        return true;
      }
      CAREER.enter(t, ev);
      const q = CAREER.quick(t, ev);
      races.push(this.line(ev, q.out));
      this.event = Object.assign(ev, { done: true });
      delete ev.T;
      this.sum = q.out;
      this.offer = CAREER.offers(t);
      r -= ev.mins * 60 + 300 + HOME_T + this.T();
    }
    BASE.tick(t, Date.now());
    return false;
  },
  line(ev, out) {
    return {
      name: ev.name,
      mins: ev.mins,
      n: ev.n,
      res: out.res,
      sum:
        out.prize +
        out.pay +
        out.bonus.reduce((a, b) => a + b.sum, 0) +
        (out.season || 0) -
        (ev.paid || 0) -
        (out.wages || 0),
      rep: out.rep,
    };
  },
  tick(dt) {
    if ((this.saveT -= dt) <= 0) this.save();
    if (!this.team || this.leaving) return;
    const k = BASE.tick(this.team, Date.now());
    if (k) {
      if (this.mode === 'base') HQV.sync();
      else HUD.say(ACTION.R, 'pw', HQ[k].label + ' level ' + BASE.lv(this.team, k) + ' is ready');
      this.save();
    }
    if (this.mode === 'race' && this.event && this.event.done && !PADDOCK.on && (this.homeT -= dt) <= 0) this.paddock();
  },
};
addEventListener('visibilitychange', () => {
  if (document.hidden && ACTION.R) GAME.save();
});
addEventListener('pagehide', () => {
  if (ACTION.R) GAME.save();
});
/* the gearbox seen (ACTION.gearbox; the user, 2026-12-09: the revs, the gear and the speed of the car followed): n gears, the top one at
   its limit a little over the circuit's fastest (as a team gears a car for a circuit), each below it q of the one above; revs as a share of the
   limit; idle; how long a change up and one down hold the gear */
const GEAR = { n: 6, q: 0.8, over: 1.03, idle: 0.16, up: 0.12, down: 0.2, cruise: 0.55 };
const ACTION = {
  R: null,
  acc: 0,
  u: 1,
  rate: 1,
  seed: 1,
  entries: null,
  men: [],
  begin(scene, T, ev) {
    this.ev = ev;
    this.seed = ev.seed;
    const L = ev.drivers ? null : [0, 1].map(k => PEOPLE.lineup(GAME.team, k));
    this.entries = ENTRY.roll(
      ev.es || ev.seed,
      ev.n,
      L ? L.map(l => l.rating) : ev.drivers,
      ev.str,
      L && GAME.team.world ? WORLD.field(GAME.team, ev) : undefined
    );
    if (L) {
      const t = GAME.team,
        P = GARAGE.livery(t);
      for (const e of this.entries)
        if (e.mine)
          Object.assign(e, {
            dv: L[e.slot].dv,
            kit: L[e.slot].kit,
            type: t.cars[e.slot].type,
            livery: P,
            rim: t.paint.rim,
            dark: t.paint.dark,
          });
    }
    const sc = { type: 'muscle', paint: 7, rim: 1, dark: 0, no: 'SC', sc: true };
    CARS.clean = !!this.ev.test;
    CARS.field(scene, [...this.entries, sc]);
    for (const v of CARS.list) this.lampAt(v.type);
    this.restart(T);
    if (GAME.mode === 'base' && !this.ev.drivers) PITS.lamp(this.R, scene);
    FX.build(scene, CFG.cars + 1);
    CREW.build(scene);
    MARSH.build(scene);
    this.bar(scene);
    this.lights(scene);
    if (QS.has('t')) for (let n = parseFloat(QS.get('t')) / RACE.dt; n > 0; n--) RACE.step(this.R);
    this.hue = this.entries.map(e => {
      const c = new THREE.Color();
      let b = 0,
        s = -1;
      (e.livery || LIVERY.roll(e.paint)).pal.slice(0, 3).forEach((h, i) => {
        const q = {};
        c.setHex(h).getHSL(q);
        const v = q.s * (0.4 + q.l) - i * 0.12;
        if (v > s) {
          s = v;
          b = h;
        }
      });
      return c.setHex(b).toArray();
    });
    this.hue.push([1, 0.5, 0.05]);
    this.pose(0);
  },
  restart(T = TRACK) {
    MARKS.clear();
    if (this.R && this.R.over && typeof HUD !== 'undefined') HUD.finish(this.R, GAME.catching);
    this.R = RACE.start(T, this.entries, {
      test: !!this.ev.test,
      seed: this.seed++,
      mins: this.ev.mins,
      start: this.ev.test ? 'standing' : this.ev.start || (CFG.start === 'random' ? CAREER.start(this.ev) : CFG.start),
      wx: MAP.B.wx,
      soil: MAP.B.soil,
      heat: MAP.B.heat,
      weather: QS.get('weather') || undefined,
      wet: QS.has('wet') ? parseFloat(QS.get('wet')) : undefined,
      dark: this.dark(this.ev.mins * 60),
    });
    if (this.R.test) SIM.home(this.R);
    this.acc = 0;
    this.pits = null;
  }, // the base: its safety car in its place from the start, never out
  step(dt) {
    const R = this.R;
    if (GAME.mode === 'base' && typeof PADDOCK !== 'undefined') {
      this.showcase(R, !!PADDOCK.aside);
      PITS.detail(R, !!PADDOCK.aside);
      PITS.light(!!PADDOCK.aside, U.lamp.value);
      CREW.glow.value = PADDOCK.aside ? 0.1 + 0.16 * U.lamp.value : 0;
    } // the paint: the car before its garage, its garage worked out and lit
    this.acc = Math.min(this.acc + dt * this.rate, 0.4);
    while (this.acc >= RACE.dt) {
      RACE.step(R);
      this.acc -= RACE.dt;
    }
    this.u = this.acc / RACE.dt;
    MOMENTS.scan(R, dt);
    if (R.over) GAME.over(R);
    GAME.tick(dt);
    if (typeof PADDOCK !== 'undefined') PADDOCK.update(dt);
    this.pose(dt);
    U.marks.value = 0.35 + 0.65 * clamp((R.t - R.go) / 7200, 0, 1);
    U.mkT.value = R.t;
    if (typeof BOARD !== 'undefined') BOARD.update(dt);
    if (typeof HUD !== 'undefined') HUD.update(dt);
  },
  /* how dark it will be, every ten minutes of a race starting now (the race itself knows no clock) */
  dark(len) {
    const t0 = getNow().getTime(),
      out = [];
    for (let s = 0; s <= len + 1800; s += 600)
      out.push(+smoothstep(3, -6, sunPosition(new Date(t0 + s * 1000), CFG.lat, CFG.lon).elev).toFixed(2));
    return out;
  },
  /* how high the surface is s along and o across; x z the same place in the world */
  high(T, s, o, x, z) {
    const i = MAP.si(T, s),
      f = s / T.ds,
      a = Math.floor(f),
      u = f - a,
      n = T.N,
      i0 = ((a % n) + n) % n,
      i1 = (i0 + 1) % n,
      y = lerp(MAP.road(T, i0, o), MAP.road(T, i1, o), u),
      e = Math.abs(o) - T.w[i] / 2,
      kw = T.kerbW ? T.kerbW[o > 0 ? 1 : 0][i] : 0;
    if (e < kw) return y + 0.03 + 0.05 * smoothstep(0, kw * 0.75, e);
    if (e < 0.3 + kw || (e < 2 && MAP.deck(T, i))) return y;
    const P = T.pit,
      ss = s > T.L / 2 ? s - T.L : s;
    if (Math.sign(o) === P.side && ss > P.a0 && ss < P.a1 && e < TRACKGEN.pitOut(T, ss)) return y + 0.014;
    return lerp(y, groundH(x, z), smoothstep(0.3 + kw, 1.5 + kw, e)); // (a wheel on a kerb stands on it: the cars run over them now)
  },
  /* where a point of the world lies on the track (out: s along, o across), from a guess s near it. A wheel's place is not the car's s plus its
     distance along the car: on the inside of a tight corner a metre of the car is two or three metres of the middle line (the user, 2026-12-08:
     a car over the inner kerb of a chicane on a drop of 12 % stood level, the road under it falling at 20°) */
  place(T, s, x, z, out) {
    const n = T.N,
      ds = T.ds;
    for (let it = 0; ; it++) {
      const f = s / ds,
        a = Math.floor(f),
        u = f - a,
        i0 = ((a % n) + n) % n,
        i1 = (i0 + 1) % n;
      let tx = lerp(T.tx[i0], T.tx[i1], u),
        tz = lerp(T.tz[i0], T.tz[i1], u);
      const m = Math.hypot(tx, tz) || 1;
      tx /= m;
      tz /= m;
      const dx = x - lerp(T.x[i0], T.x[i1], u),
        dz = z - lerp(T.z[i0], T.z[i1], u),
        al = dx * tx + dz * tz,
        o = dz * tx - dx * tz;
      if (it === 4 || Math.abs(al) < 0.005) {
        out[0] = s;
        out[1] = o;
        return out;
      }
      s += clamp(al / Math.max(0.25, 1 - lerp(T.k[i0], T.k[i1], u) * o), -8, 8);
    }
  },
  pose(dt) {
    const R = this.R,
      T = R.T,
      X = this._x || (this._x = new V3()),
      Y = this._y || (this._y = new V3()),
      Z = this._z || (this._z = new V3()),
      Q = this._q || (this._q = new THREE.Matrix4()),
      E = this._e || (this._e = new THREE.Euler()),
      P = [0, 0, 0, 0];
    R.all.forEach((c, n) => {
      const v = CARS.list[n],
        D = CARS_OF[c.type],
        x = lerp(c.px, c.x, this.u),
        z = lerp(c.pz, c.z, this.u),
        a = c.pa + angleWrap(c.a - c.pa) * this.u,
        i = c.k,
        tx = T.tx[i],
        tz = T.tz[i],
        dx = x - c.x,
        dz = z - c.z,
        s = c.s + dx * tx + dz * tz,
        o = c.o + dz * tx - dx * tz,
        h = a - Math.atan2(tz, tx),
        ch = Math.cos(h),
        sh = Math.sin(h),
        ca = Math.cos(a),
        sa = Math.sin(a);
      // the body a few degrees into a corner, as a car's that turns (its rear a little out): by the yaw rate seen, at the most 4° — the look only
      const yr = dt > 0 ? angleWrap(a - (v.a === undefined ? a : v.a)) / dt : 0;
      v.slip = lerp(v.slip || 0, c.mode === 'race' ? clamp(c.v * yr * 0.0045, -0.07, 0.07) : 0, Math.min(1, dt * 4));
      v.c = c;
      v.x = x;
      v.z = z;
      v.a = a;
      v.v = c.v;
      v.gone = c.mode === 'gone' || (c.sc && R.test);
      for (let k = 0; k < 4; k++) {
        const f = k < 2 ? D.xf : D.xr,
          w = k % 2 ? -0.82 : 0.82;
        const wx = x + ca * f - sa * w,
          wz = z + sa * f + ca * w,
          q = this.place(T, s + f * ch - w * sh, wx, wz, this._w || (this._w = [0, 0]));
        P[k] = this.high(T, q[0], q[1], wx, wz);
        const W =
          v.wp ||
          (v.wp = [
            [0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0],
          ]);
        W[k][0] = wx;
        W[k][1] = P[k];
        W[k][2] = wz;
        W[k][3] = q[0];
        W[k][4] = q[1];
      }
      if (c.off >> 4) for (let k = 0; k < 4; k++) if ((c.off >> (4 + k)) & 1) P[k] -= 0.2;
      const F = (P[0] + P[1]) / 2,
        B = (P[2] + P[3]) / 2,
        l = D.xf - D.xr,
        y = B + ((F - B) * -D.xr) / l,
        up = c.mode === 'pit' && c.pit === 1 && !c.sc && c.stop > 1 && c.stop < c.hold - 1 ? 0.09 : 0;
      v.lift = lerp(v.lift || 0, up, Math.min(1, dt * 7));
      v.y = y + v.lift;
      X.set(ca, (F - B) / l, sa).normalize();
      Z.set(-sa, (P[0] + P[2] - P[1] - P[3]) / 3.28, ca).normalize();
      Y.crossVectors(Z, X).normalize();
      Z.crossVectors(X, Y);
      v.m.makeBasis(X, Y, Z);
      if (v.slip) v.m.multiply((this._ry || (this._ry = new THREE.Matrix4())).makeRotationY(-v.slip));
      v.m.setPosition(x, v.y, z);
      // the body leans out of a corner, dives when it brakes
      v.roll = lerp(v.roll || 0, clamp(c.ay, -20, 20) * 0.0021, Math.min(1, dt * 6));
      v.dive = lerp(v.dive || 0, clamp(c.ax, -14, 6) * -0.0013, Math.min(1, dt * 6));
      const j = c.surf && c.v > 4 ? (Math.random() - 0.5) * 0.016 : 0;
      E.set(-v.roll + j, 0, -v.dive + j);
      v.b.multiplyMatrices(v.m, Q.makeRotationFromEuler(E));
      if (c.mode === 'out' || c.mode === 'gone') RECOV.hold(v); /* a car being recovered: where its scene has it */
      v.steer = lerp(v.steer, c.st * 1.15, Math.min(1, dt * 12));
      v.spin += c.mode === 'free' && c.brk ? 0 : (c.v / BODY.R) * dt;
      v.brake = c.brk;
      v.lights = 0;
      v.off = c.off;
      v.pull = up ? this.wheels(c) : null;
      // the discs heat as the car brakes (by the power it sheds, the front more) and cool in a few seconds: they glow at night (the user)
      const H = v.heat || (v.heat = [0, 0, 0, 0]),
        pw = c.brk && c.mode !== 'free' ? ((-Math.min(c.ax, 0) * c.v) / 1800) * dt : 0,
        cool = Math.exp(-dt / 3.2);
      for (let k = 0; k < 4; k++) H[k] = Math.min(1.4, H[k] * cool + pw * (k < 2 ? 1 : 0.62));
      this.gearbox(R, v, c, dt);
    });
    CARS.bits = R.deb;
    this.fx(dt);
    MARKS.update(R);
    this.lamps();
    CREW.update(dt);
    MARSH.update(dt);
    TVCAM.update(dt);
    WHEEL.update(dt);
    RECOV.update(R, dt);
    this.beacon();
    this.five.value = R.lights;
  },
  /* the gear and the revs (`v.gear` 0 neutral … GEAR.n, `v.rpm` 0 … 1 of the limit), for the eye only: up at the limiter, down while
     braking as soon as the gear below is under 90 % of its limit (a blip of the throttle; `v.down` for a pop from the pipes) or as the revs fall
     under 42 % without; off the line the clutch slips in first. Neutral in the box, the engine off parked or out; on the grid in first, held up
     while the lights come on */
  gearbox(R, v, c, dt) {
    const G = GEAR,
      T = R.T;
    if (!T.vtop) {
      let m = 0;
      for (let i = 0; i < T.v.length; i++) m = Math.max(m, T.v[i]);
      T.vtop = m * G.over;
    }
    const sp = g => T.vtop * G.q ** (G.n - g),
      k = r => Math.min(1, dt * r);
    v.down = false;
    if (
      c.mode === 'out' ||
      c.mode === 'gone' ||
      c.sc ||
      (c.mode === 'pit' && (c.pit === 1 || c.pit === 3) && c.v < 0.5)
    ) {
      v.gear = 0;
      v.gt = 0;
      v.rpm = lerp(v.rpm || 0, c.mode === 'pit' && c.pit === 1 ? G.idle : 0, k(5));
      return;
    }
    if (c.mode === 'grid' && c.v < 0.5) {
      v.gear = 1;
      v.rpm = lerp(v.rpm || 0, R.lights ? 0.6 + 0.06 * Math.sin(R.t * 11) : G.idle + 0.04, k(8));
      return;
    }
    /* cruising (the user's run, 2026-12-09: under a full-course yellow a car went on in first at 87 % of its revs for 40 s): under a yellow, in the
       pit lane, after the flag or held up well under the corner's speed, up a gear as soon as it keeps 55 % of the revs */
    const cr = (v.cruise =
      R.flag === 'fcy' ||
      R.flag === 'sc' ||
      R.flag === 'in' ||
      R.flag === 'grid' ||
      c.mode === 'pit' ||
      c.done ||
      (c.ax < 0.5 && c.v < R.T.v[c.k] * 0.8));
    let g = v.gear || 1;
    if ((v.gt = (v.gt || 0) - dt) <= 0) {
      if (g < G.n && c.ax > -0.5 && (c.v > sp(g) * 0.985 || (cr && c.v > sp(g + 1) * G.cruise))) {
        g++;
        v.gt = G.up;
      } else if (g > 1 && (c.brk ? c.v < sp(g - 1) * 0.9 : c.v < sp(g) * 0.42)) {
        g--;
        v.gt = G.down;
        v.blip = 0.12;
        v.down = c.brk;
      }
    }
    v.gear = g;
    let r = Math.max(G.idle, c.v / sp(g));
    if (g === 1 && c.ax > 0.5) r = Math.max(r, 0.7);
    if (v.blip > 0) {
      v.blip -= dt;
      r += 0.1;
    }
    if (r > 0.99) r = 0.97 + 0.03 * Math.sin(R.t * 70); // the limiter
    v.rpm = lerp(v.rpm || 0, Math.min(r, 1), k(v.gt > 0 ? 30 : 16));
  },
  /* the wheels are off while they are changed: each only once its gun is down at it (CREW keeps the time; they came off by the stop's clock, before
     the crew had come: the user) */
  wheels(c) {
    const A = CREW.S.get(c.team);
    return A && A.car === c && A.w ? A.w.map(x => smoothstep(CREW.GUN, CREW.GUN + CREW.PULL, x) * 0.62) : null;
  },
  fx(dt) {
    const R = this.R,
      far = CFG.cam === 'over',
      C = camera.position,
      wet = R.wet;
    CARS.list.forEach((v, n) => {
      const c = v.c;
      if (v.gone || far || (v.x - C.x) ** 2 + (v.z - C.z) ** 2 > 420 * 420) return;
      const ca = Math.cos(v.a + (v.slip || 0)),
        sa = Math.sin(v.a + (v.slip || 0)),
        at = (f, w, k, g, y = 0.15, a = 1) =>
          FX.add(k, v.x + ca * f - sa * w, v.y + y, v.z + sa * f + ca * w, ca * c.v * g, 0, sa * c.v * g, a),
        go = r => Math.random() < r * dt;
      if (c.skid > 0.15)
        for (const w of [-0.8, 0.8])
          if (go(26 * c.skid))
            at(c.mode === 'free' || Math.random() < 0.4 ? -1.3 : 1.3, w, 'smoke', 0.25, 0.1, (1 - wet * 0.7) * c.skid);
      if (c.surf && c.v > 4)
        for (const w of [-0.8, 0.8])
          if (go(22)) at(-1.4, w, c.surf === 2 ? 'dust' : 'grass', 0.35, 0.1, (1 - wet * 0.8) * Math.min(1, c.v / 14));
      if (wet > 0.12 && c.v > 12 && !c.surf) {
        for (let i = 0; i < 2; i++)
          if (go(30 * Math.min(1, c.v / 45)))
            at(-2.3, (Math.random() - 0.5) * 1.5, 'spray', 0.55, 0.3, wet * Math.min(1, c.v / 40));
      }
      if ((c.off >> 4 || c.hurt > 0.8) && c.v > 5 && !c.surf && go(60))
        at(c.off & 48 ? 1.3 : -1.3, c.off & 80 ? 0.8 : -0.8, 'spark', 0.6, 0.06);
      // a lift off the throttle into a braking, and the shifts down through it (`gearbox`), pop flames from the pipes (the user); not with the rear bumper gone
      if (c.mode === 'race' && !c.sc && !(c.off & 4) && c.v > 18) {
        if ((v.ax0 === undefined ? 0 : v.ax0) > -1 && c.ax < -2.5 && c.v > 30) {
          if (Math.random() < 0.75) v.pops = (v.pops || 0) + 1 + Math.floor(Math.random() * 3);
        } else if (v.down && Math.random() < 0.45) v.pops = (v.pops || 0) + 1;
      }
      v.ax0 = c.ax;
      if (v.pops > 0 && (v.popT = (v.popT || 0) - dt) <= 0) {
        v.pops--;
        v.popT = 0.06 + Math.random() * 0.16;
        this.pop(v);
      }
    });
    for (const e of R.ev)
      if (!e.seen) {
        e.seen = true;
        if ((e.k === 'hit' || e.k === 'part' || e.k === 'touch') && !far) {
          const v = CARS.list[e.a];
          if (v && v.y !== undefined)
            for (let i = 0; i < (e.k === 'hit' ? 26 : 9); i++)
              FX.add(
                i % 3 ? 'spark' : e.k === 'hit' ? 'dust' : 'spark',
                v.x + (Math.random() - 0.5) * 2,
                v.y + 0.4,
                v.z + (Math.random() - 0.5) * 2,
                Math.cos(v.a) * v.v * 0.4,
                1.5,
                Math.sin(v.a) * v.v * 0.4
              );
        }
      }
    FX.update(dt);
  },
  /* a pop from both pipes: a few hot puffs trailing back, gone in a tenth of a second */
  /* the paint at the base (PADDOCK.aside): the car of the seat looked at (PADDOCK.car) stands before its garage (RACE.show). The other seat
     asked for (the user, 2026-12-08: the second car seen, the two may differ) or a new model bought (the page not loaded again): the one there
     drives off down the pit lane and the other comes in from behind, out of the picture, and stops in its place (RACE.bring); the camera
     keeps to the place meanwhile (CAMS.stage). A car is moved, or made its seat's new model, only where the camera does not see it */
  showcase(R, on) {
    const t = GAME.team,
      seat = c => this.entries[c.i].slot,
      stale = c => !!t.cars[seat(c)] && c.type !== t.cars[seat(c)].type,
      want = on ? this.shown(R) : null;
    for (const c of R.cars) {
      if (!c.mine || c.mode === 'out' || c.mode === 'gone') continue;
      const sh = !!(c.call && c.call.show);
      if (sh && (c !== want || stale(c))) {
        const p = c.pit;
        RACE.show(R, c, false);
        if (!p) c.hold = 0;
      } else if (!sh && stale(c) && this.hid(c)) this.retype(c);
    } // (one on its way in goes straight on)
    if (!on) {
      CAMS.stage = null;
      return;
    }
    if (!want || (want.call && want.call.show) || stale(want)) return; // in its place or on its way to it; or still to be made its new model, out of sight
    if (!CAMS.stage) {
      RACE.show(R, want, true);
      return;
    } // the paint opened (or no camera keeps to it): in its place at once
    if (this.hid(want)) RACE.bring(R, want, this.offstage(R, want));
    else if (want.mode === 'pit' && want.pit === 1) want.hold = Math.min(want.hold, want.stop + 0.5); // stopped at its garage: it goes, to come round
  },
  /* the player's car the camera takes: at the base while the paint is open, the seat looked at; else the first still running */
  shown(R) {
    if (GAME.mode === 'base' && typeof PADDOCK !== 'undefined' && PADDOCK.aside) {
      const M = R.cars.filter(c => c.mine && c.mode !== 'out' && c.mode !== 'gone');
      return M.find(c => this.entries[c.i].slot === PADDOCK.car) || M[0] || null;
    }
    return RACE.mine(R);
  },
  /* a car of the player's made the model its seat has now: its look, its body's numbers, its kit; new, so clean and whole */
  retype(c) {
    const e = this.entries[c.i],
      t = GAME.team,
      k = e.slot,
      type = t.cars[k].type,
      kit = PEOPLE.lineup(t, k).kit;
    if (c.kit && c.kit.crews && kit.crews) kit.crews = kit.crews.slice(0, c.kit.crews.length);
    e.type = c.type = type;
    e.kit = c.kit = kit;
    Object.assign(c, { off: 0, hurt: 0, dirt: SIM.clean() });
    CARS.retype(c.i, type);
    this.lampAt(type);
  },
  /* whether the camera sees a point (a sphere r about it), nearer than 160 m; and a car */
  sees(q, r = 2.8) {
    if (typeof camera === 'undefined' || !camera) return false;
    const F = this._F || (this._F = new THREE.Frustum()),
      M = this._M || (this._M = new THREE.Matrix4()),
      S = this._S || (this._S = new THREE.Sphere());
    F.setFromProjectionMatrix(
      M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      camera.coordinateSystem
    );
    S.center.copy(q);
    S.radius = r;
    return q.distanceTo(camera.position) < 160 && F.intersectsSphere(S);
  },
  hid(c) {
    const v = CARS.list[c.i],
      q = this._h || (this._h = new V3());
    return !v || !this.sees(q.set(v.x, v.y + 0.6, v.z));
  },
  /* where a car is brought from: in the pit lane 70 or 110 m before its garage, else on the track 120, 180 or 240 m before the lane — the
     first the camera does not see (looking down the lane it sees all of it), else the farthest */
  offstage(R, c) {
    const T = R.T,
      P = T.pit,
      b = RACE.box(R, c),
      q = this._o || (this._o = new V3()),
      at = (s, o) => {
        const k = MAP.si(T, s);
        return q.set(T.x[k] - T.tz[k] * o, T.y[k] + 0.6, T.z[k] + T.tx[k] * o);
      };
    let s = b;
    for (const d of [70, 110]) {
      s = b - d;
      if (s > P.a0 + P.t + 2 && !this.sees(at(s, P.side * (T.w[MAP.si(T, s)] / 2 + TRACKGEN.pitLane(T, s))))) return s;
    }
    for (const d of [120, 180, 240]) {
      s = P.a0 - d;
      if (!this.sees(at(s, RACE.at(T, T.line, ((s % T.L) + T.L) % T.L)))) return s;
    }
    return s;
  },
  pop(v) {
    const P = this.pipeAt(v.type),
      q = this._pp || (this._pp = new V3()),
      ca = Math.cos(v.a),
      sa = Math.sin(v.a),
      u = v.c.v - 5;
    for (const s of [1, -1]) {
      q.set(P[0], P[1], P[2] * s).applyMatrix4(v.b);
      for (let i = 0; i < 4; i++)
        FX.add('flame', q.x - ca * i * 0.07, q.y, q.z - sa * i * 0.07, ca * u, 0, sa * u, 1 - i * 0.2);
    }
  },
  /* where a body's pipes end (CARS.tail: two, at the body's tail, `pipe` off the middle); once a type */
  pipeAt(t) {
    const L = this._pipe || (this._pipe = {});
    if (L[t]) return L[t];
    const D = CARS.type(t).D;
    return (L[t] = [CARS.tailAt(D, 0.36, 0) - 0.1, 0.37, D.pipe || 0.2]);
  },
  /* every car's lamps from afar, what they light; the dots of the whole-track view */
  /* Where a body's lamps are seen (x ahead, y up, z to the side; mirrored): the middle of the body's surface where it lies inside its lamp
     boxes (js/bodywork.js head, rear) — found by going in from ahead (behind) until the body is met. A box's own middle will not do: the
     boxes are turned and cut by the nose, and a glow put there hung in the air beside it. Once a body (ACTION.begin asks for the field's). */
  lampAt(t) {
    const L = this._lamp || (this._lamp = {});
    if (L[t]) return L[t];
    const D = BODY.make(CARS_OF[t]),
      F = D.f;
    const spot = (B, dir) => {
      let sx = 0,
        sy = 0,
        sz = 0,
        n = 0;
      for (const b of B || []) {
        const ey = b.s[1] + b.s[0] * Math.abs(Math.sin(b.t || 0)) + 0.05,
          ez = b.s[2] + b.s[0] * Math.abs(Math.sin(b.w || 0)) + 0.05;
        for (let j = -4; j <= 4; j++)
          for (let k = -4; k <= 4; k++) {
            const y = b.c[1] + (j * ey) / 4,
              z = b.c[2] + (k * ez) / 4;
            if (z < 0.05) continue;
            let x = dir * 2.9,
              i = 0;
            while (i++ < 80 && F(x, y, z) > 0) x -= dir * 0.02;
            if (i > 80) continue;
            let a = x + dir * 0.02,
              c = x;
            for (let m = 0; m < 6; m++) {
              const h = (a + c) / 2;
              if (F(h, y, z) > 0) a = h;
              else c = h;
            }
            if (sdBox(c, y, z, b) <= 0.005) {
              sx += c;
              sy += y;
              sz += z;
              n++;
            }
          }
      }
      return n ? [sx / n + dir * 0.05, sy / n, sz / n] : null;
    };
    return (L[t] = { f: spot(D.head, 1) || [2.2, 0.62, 0.7], r: spot(D.rear, -1) || [-2.2, 0.72, 0.6] });
  },
  /* The lamps' glow: two at the front, two at the back, each where its lamp is (the user: seen from ahead the light came out of the
     middle of the nose — it was one glow there); the headlights grow towards a camera they face. */
  lamps() {
    const G = FX.G,
      M = FX.M,
      over = CFG.cam === 'over',
      on = U.lamp.value,
      c = camera.position;
    let g = 0,
      m = 0;
    for (const v of CARS.list) {
      v.on = v.gone || (v.c && v.c.mode === 'pit' && v.c.pit === 3) ? 0 : 1;
    } // parked after the race: lights out
    G.s.visible = on > 0.01;
    if (on > 0.01) {
      for (const v of CARS.list) {
        const ca = Math.cos(v.a + (v.slip || 0)),
          sa = Math.sin(v.a + (v.slip || 0)),
          P0 = this.lampAt(v.type);
        for (const f of [1, -1]) {
          const P = f > 0 ? P0.f : P0.r;
          for (const e of [1, -1]) {
            const q = (this._lp || (this._lp = new V3())).set(P[0], P[1], P[2] * e).applyMatrix4(v.b),
              x = q.x,
              y = q.y,
              z = q.z,
              dx = c.x - x,
              dz = c.z - z,
              d = Math.hypot(dx, dz, c.y - y) || 1,
              k = Math.max(0, ((dx * ca + dz * sa) * f) / d),
              i = g++ * 4,
              o = Math.min(0.3, d * 0.5) / d; // o: a little towards the camera, or the body round the lamp hides half its glow
            G.A.array.set([x + dx * o, y + (c.y - y) * o, z + dz * o, f > 0 ? 1.25 + k * 1.05 : 0.8], i);
            G.B.array.set(f > 0 ? [1, 0.96, 0.86] : [1, 0.06, 0.03], i);
            G.B.array[i + 3] = !v.on ? 0 : on * (f > 0 ? 0.05 + k ** 3 * 0.7 : k * (v.brake ? 0.9 : 0.35));
          }
        }
      }
      G.A.needsUpdate = G.B.needsUpdate = true;
    }
    M.s.visible = over;
    if (over) {
      for (let n = CARS.list.length - 1; n >= 0; n--) {
        const v = CARS.list[n],
          h = this.hue[n],
          i = m++ * 4,
          hide = v.gone || (v.c.sc && v.c.mode === 'pit');
        M.A.array.set([v.x, v.y + 1, v.z, v.c.mine ? 21 : 13], i);
        M.B.array.set([h[0], h[1], h[2], hide ? 0 : v.c.mine ? 2.4 : 1.02], i);
      }
      M.A.needsUpdate = M.B.needsUpdate = true;
    }
  },
  beams() {
    const T = TRACK,
      o = CFG.cam === 'over',
      t = VIEW.tgt;
    BEAMS.draw(
      CARS.list.filter(v => v.y !== undefined),
      o ? 0 : t.x,
      t.y,
      o ? 0 : t.z,
      o ? MAP.half : 260
    );
  },

  /* ---- the safety car's lights ---- */
  bar(scene) {
    const g = new THREE.BoxGeometry(0.26, 0.09, 1.1),
      { vec3, positionGeometry: p, sin, step, float, mix } = THREE.TSL,
      m = new THREE.MeshStandardNodeMaterial({ roughness: 0.3 });
    this.flash = THREE.TSL.uniform(0);
    const k = step(0, sin(U.T.mul(17)).mul(p.z.sign())).mul(this.flash);
    m.colorNode = vec3(0.5, 0.2, 0.02);
    m.emissiveNode = vec3(5, 2, 0.15).mul(k).mul(step(0.12, p.z.abs()));
    const me = (this.top = new THREE.Mesh(g, m));
    me.matrixAutoUpdate = false;
    me.frustumCulled = false;
    me.castShadow = true;
    scene.add(me);
  },
  beacon() {
    const v = CARS.list[CARS.list.length - 1],
      R = this.R;
    this.top.visible = !v.gone;
    this.top.matrix.copy(v.b).multiply((this._t || (this._t = new THREE.Matrix4())).makeTranslation(-0.3, 1.31, 0));
    this.flash.value = R.sc.out || (R.sc.mode === 'race' && R.flag === 'sc') ? 1 : 0;
  },
  /* the five red lights over the start: one after another, then all out */
  lights(scene) {
    const { attribute, uniform, step, vec3, mix } = THREE.TSL,
      pos = [],
      k = [],
      [dx, dz] = PITS.back;
    this.five = uniform(0);
    for (const [x, y, z, n] of PITS.go)
      for (let i = 0; i < 12; i++)
        for (const a of [null, i, i + 1]) {
          const c = a === null ? 0 : Math.cos((a / 12) * TAU) * 0.155,
            s = a === null ? 0 : Math.sin((a / 12) * TAU) * 0.155;
          pos.push(x + dx * 0.04 - dz * c, y + s, z + dz * 0.04 + dx * c);
          k.push(n);
        }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('k', new THREE.Float32BufferAttribute(k, 1));
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
    m.colorNode = mix(vec3(0.05, 0.004, 0.003), vec3(5, 0.14, 0.08), step(attribute('k', 'float').add(0.5), this.five));
    scene.add(new THREE.Mesh(g, m));
  },
};
