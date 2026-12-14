'use strict';
/* ===== The team's career between races: money, reputation, licences, sponsors, the events offered =====
   Pure (no THREE, DOM, Date or Math.random): everything rolled from the team's own counter, so a save rolls the same offers again.
   A licence widens the pool of race lengths, never narrows it: the sprints stay. A cost or a sum is never a bare number where it is
   used: the tables below.                                                                                                           */
const LICENCE = [
  { name: 'D', mins: [20, 30, 45], rep: 0, fee: 0 },
  { name: 'C', mins: [60], rep: 60, fee: 30000 },
  { name: 'B', mins: [180], rep: 200, fee: 90000 },
  { name: 'A', mins: [360], rep: 500, fee: 240000 },
  { name: 'PRO', mins: [720], rep: 1100, fee: 600000 },
  { name: 'ELITE', mins: [1440], rep: 2400, fee: 1500000 },
];
const PURSE = {
  base: 18000,
  mins: 30,
  pow: 1,
  fee: 0.03,
  start: 0.012,
  share: [0.22, 0.16, 0.12, 0.1, 0.08, 0.07, 0.06, 0.05, 0.04, 0.03],
}; // a car's entry fee: fee × the purse; start: what a car that finishes gets, whatever its place
const REP = { car: 8, win: 6, podium: 3, cut: 0.75, loss: 0.5 }; // a car's place: +car first … nothing at `cut` of the field … −loss·car last, or out
const TEAM0 = { money: 60000, offers: 3 }; // the people: js/people.js
const SPONSOR = { per: 1500, rep: 14, len: 0.6, bonus: 0.8, goal: { both: 0.6, top: 1.3, win: 2.5 } }; // money a race, and how it grows with reputation; len: a race longer than PURSE.mins pays (its length / PURSE.mins)^len of it; the bonus: × what the races pay
/* the money by a race's length (the user, 2026-12-10: a 6-hour race cost a team of good drivers $39k — the wages are by the hour, the sponsors paid by the
   race and the purse grew as the length^0.85): the purse as long as the race, a sponsor's money ×(length / 30 min)^0.6 past 30 minutes, the sprints as
   they were — no length costs money now (60 days of the team manager: races that lost money 10–13 → none; licences on the same days) */
const PADDOCK_T = 90; // seconds the paddock waits for the player before the team manager picks
const CAREER = {
  /* a team that has just begun */
  team(seed) {
    const t = {
      name: '',
      seed: seed | 0,
      roll: 0,
      money: TEAM0.money,
      rep: 0,
      lic: 0,
      slots: 2,
      sponsors: [],
      pitch: [],
      hist: [],
      races: 0,
      earned: 0,
      staff: [],
      market: [],
      pid: 0,
    };
    BASE.start(t);
    PEOPLE.start(t);
    GARAGE.start(t);
    WORLD.make(t);
    return t;
  },
  rng(t, k) {
    t.roll++;
    return mulberry32((t.seed * 7919 + t.roll * 104729 + k * 131) | 0);
  },
  mins(t) {
    const o = [];
    for (let i = 0; i <= t.lic; i++) o.push(...LICENCE[i].mins);
    return o;
  },
  purse(mins, str) {
    return Math.round((PURSE.base * (mins / PURSE.mins) ** PURSE.pow * (0.7 + 0.8 * str)) / 100) * 100;
  },

  /* a name for a circuit nobody has heard of */
  name(seed, biome) {
    const r = mulberry32(seed * 31 + 3),
      A = [
        'Val',
        'Kor',
        'Mar',
        'Bel',
        'Ost',
        'Ran',
        'Ser',
        'Tav',
        'Lun',
        'Dra',
        'Hal',
        'Cas',
        'Ner',
        'Tre',
        'Sel',
        'Vik',
        'Ald',
        'Bran',
        'Cor',
        'Mon',
      ],
      B = ['mo', 'ra', 've', 'li', 'sa', 'tor', 'den', 'ga', 'ri', 'no', 'vel', 'lan', 'ber', 'ste'],
      C = ['re', 'ne', 'gen', 'dal', 'ford', 'ton', 'bay', 'mont', 'stad', 'ria', 'ville', 'heim', 'vik', 'ro'];
    const p = x => x[Math.floor(r() * x.length)],
      w = p(A) + (r() < 0.55 ? p(B) : '') + p(C),
      S = {
        woods: 'Park',
        autumn: 'Park',
        alpine: 'Ring',
        north: 'Ring',
        desert: 'Raceway',
        med: 'Circuit',
        coast: 'Circuit',
        city: 'Street Circuit',
        riviera: 'Street Circuit',
        marina: 'Harbour Circuit',
      };
    return w.charAt(0).toUpperCase() + w.slice(1) + ' ' + (S[biome] || 'Circuit');
  },
  /* an event: a track, how long, how strong a field, what it pays. club: the cheap one that is always offered */
  event(t, club) {
    const r = this.rng(t, 1),
      ts = 1 + Math.floor(r() * 99998),
      track = TRACKGEN.roll(ts),
      M = club ? LICENCE[0].mins : this.mins(t),
      mins = club ? M[Math.floor(r() * 2)] : M[Math.floor((1 - r() ** 1.6) * M.length)];
    const str = club ? lerp(0.05, 0.3, r()) : clamp(0.2 + t.lic * 0.12 + (r() - 0.5) * 0.5, 0.05, 1),
      n = club ? 20 + 2 * Math.floor(r() * 3) : 22 + 2 * Math.floor(r() * 5),
      purse = this.purse(mins, str) * (club ? 0.6 : 1);
    return {
      seed: 1 + Math.floor(r() * 999999),
      es: 0,
      track,
      name: this.name(ts, track.biome),
      mins,
      str: +str.toFixed(2),
      n,
      purse,
      fee: club ? 0 : Math.round((purse * PURSE.fee * PEOPLE.logis(t) * BASE.fee(t)) / 100) * 200,
      club: !!club,
    };
  },
  offers(t) {
    const o = [this.event(t, true)],
      n = BASE.offers(t);
    while (o.length < n) o.push(this.event(t));
    return o;
  },
  /* the sky an event will have: the same roll SIM.setup makes */
  /* how an event starts when the player leaves it to the event: rolling more often the longer it is, rolled from its seed */
  start(ev) {
    return mulberry32((ev.seed | 0) * 613 + 59)() < (ev.mins >= 360 ? 0.8 : ev.mins >= 60 ? 0.6 : 0.45)
      ? 'rolling'
      : 'standing';
  },
  forecast(ev) {
    const R = { len: ev.mins * 60 };
    return SIM.sky(R, { wx: BIOMES[ev.track.biome].wx, seed: ev.seed }, mulberry32(ev.seed * 977 + 5)).plan.filter(
      p => p[0] < R.len
    );
  },
  field(str) {
    return str < 0.3 ? 'club field' : str < 0.6 ? 'national field' : str < 0.85 ? 'strong field' : 'the best there is';
  },
  /* the one the team manager takes when nobody picks: the best purse the team can pay for */
  pick(t, O) {
    // where the drivers would finish against that field, roughly, and what that pays an hour
    const d = PEOPLE.strength(t);
    let b = O[0],
      bv = -1e12;
    for (const e of O) {
      if (e.fee > 0 && e.fee > t.money) continue;
      const pos = Math.max(1, Math.round(e.n * clamp(0.5 + (lerp(0.2, 0.8, e.str) - d) * 1.6, 0.04, 1))),
        v = (this.paid(e, pos) * 2 - e.fee) / (e.mins + 10);
      if (v > bv) {
        bv = v;
        b = e;
      }
    }
    return b;
  },
  /* what the team manager does when nobody else does: fills the sponsors' slots, buys the next licence when it leaves money to race */
  manage(t, now) {
    PEOPLE.manage(t);
    t.slots = PEOPLE.slots(t);
    if (now) BASE.manage(t, now);
    GARAGE.manage(t);
    this.sponsor(t);
    const L = this.next(t);
    if (L && this.can(t) && t.money - L.fee >= 20000) this.upgrade(t);
  },
  /* what the series gave after the race was settled (js/rivals.js: reputation for finishing ahead of the rival, the season's prize and
     reputation at its end) counted in the race's own sums too — its result, the paddock, "while you were away" (the review of 2026-12-05) */
  fold(t, out, Q) {
    const rep = (Q.beat ? SEASON.rival : 0) + (Q.season ? Q.season.rep : 0),
      cash = Q.season ? Q.season.prize : 0,
      h = t.hist && t.hist[0];
    out.rep += rep;
    out.season = cash;
    out.series = Q;
    t.earned += cash;
    if (h) {
      h.rep += rep;
      h.sum += cash;
    }
    return out;
  },
  enter(t, ev) {
    t.money -= ev.fee;
    ev.paid = ev.fee;
    WORLD.keep(t, ev);
  },

  /* ---- after a race ---- */
  /* res: the player's cars, [{ pos, done }] of a field of n. → what it brought */
  settle(t, ev, res) {
    const out = {
        prize: 0,
        rep: 0,
        pay: 0,
        wages: 0,
        bonus: [],
        ended: [],
        best: Math.min(...res.map(c => (c.done ? c.pos : 99))),
        res: res.map(c => (c.done ? c.pos : 0)),
      },
      k = Math.sqrt(ev.mins / PURSE.mins) * (0.6 + ev.str);
    for (const c of res) {
      if (c.done) out.prize += this.paid(ev, c.pos);
      out.rep += Math.round(this.repOf(ev, c) * k);
    }
    GARAGE.names(t); // the name on the doors (the one that pays most) is paid for them
    for (const s of t.sponsors) {
      out.pay += this.pays(t, s, ev.mins);
      s.left--;
      if (!s.got && this.met(s.goal, res)) {
        s.have++;
        if (s.have >= s.goal.need) {
          s.got = true;
          out.bonus.push({ name: s.name, sum: s.bonus });
          out.rep += 3;
        }
      }
      if (s.left <= 0) out.ended.push(s.name);
    }
    t.sponsors = t.sponsors.filter(s => s.left > 0);
    out.wages = PEOPLE.after(t, ev);
    t.slots = PEOPLE.slots(t);
    const all = out.prize + out.pay + out.bonus.reduce((a, b) => a + b.sum, 0) - out.wages;
    t.money += all + out.wages;
    t.earned += all;
    const was = t.rep;
    t.rep = Math.max(0, t.rep + out.rep);
    out.rep = t.rep - was;
    t.races++;
    t.hist.unshift({ name: ev.name, mins: ev.mins, n: ev.n, res: out.res, sum: all - (ev.paid || 0), rep: out.rep });
    if (t.hist.length > 30) t.hist.length = 30;
    this.pitches(t);
    return out;
  },
  /* what a car's place does to the reputation (the user, 2026-12-08: it can be lost, never below nothing): from the first to `cut` of the field it
     gains, behind that it costs, the last (or a car out) −loss of a first's; a win, a podium more. Both cars at the back: the race costs reputation;
     one first and one last: less than the first alone */
  repOf(ev, c) {
    const f = c.done ? (c.pos - 1) / Math.max(1, ev.n - 1) : 1,
      v = f <= REP.cut ? 1 - f / REP.cut : (-REP.loss * (f - REP.cut)) / (1 - REP.cut);
    return v * REP.car + (c.done ? (c.pos === 1 ? REP.win : c.pos <= 3 ? REP.podium : 0) : 0);
  },
  signed: v => (v < 0 ? '−' : '+') + Math.abs(v), // a change of reputation as it is written: +12, −4 (`sign` signs a sponsor)
  /* what a sponsor pays for a race of that length; all of them (the paddock's cards) */
  pays(t, s, mins) {
    return Math.round(s.per * (s.name === t.main ? PAINT.main : 1) * Math.max(1, mins / PURSE.mins) ** SPONSOR.len);
  },
  sponsors(t, mins) {
    GARAGE.names(t);
    return t.sponsors.reduce((a, s) => a + this.pays(t, s, mins), 0);
  },
  paid(ev, pos) {
    return Math.round((ev.purse * ((PURSE.share[pos - 1] || 0) + PURSE.start)) / 10) * 10;
  },
  met(g, res) {
    const ok = res.filter(c => c.done);
    return g.k === 'top'
      ? ok.some(c => c.pos <= g.pos)
      : g.k === 'both'
        ? ok.length === res.length
        : g.k === 'win'
          ? ok.some(c => c.pos === 1)
          : false;
  },
  /* the results of a race the screen never showed (time away, more than the race in progress): by the drivers' ratings and luck */
  quick(t, ev) {
    /* each car weighed as the race weighs it (SIM.pace): the driver, less his tiredness, the engineer's setup and the car — a rival's car by its team
       (WORLD.carPace), or its rating where it has none (the user, 2026-12-10: the player's was a sum of its own, the driver at 0.6 and the car at 0.2, a
       rival's its driver alone: a good car counted for little, the rivals' not at all) */
    const L = [0, 1].map(k => PEOPLE.lineup(t, k)),
      r = mulberry32(ev.seed * 613 + 11),
      E = ENTRY.roll(
        ev.es || ev.seed,
        ev.n,
        L.map(l => PEOPLE.score(l)),
        ev.str,
        t.world ? WORLD.field(t, ev) : undefined
      ),
      dnf = 0.05 * (ev.mins / 60) ** 0.3,
      g = () => (r() + r() + r() - 1.5) * 0.2;
    const eff = e => {
      const l = e.mine ? L[e.slot] || L[0] : null,
        k = l ? l.kit : e.kit,
        d = l && l.dv[0];
      return (
        (l ? l.rating : e.rating) -
        (d ? d.fat * 0.15 : 0) +
        (k && k.setup !== undefined ? (k.setup - 0.5) * 0.06 : 0) +
        ((k && k.pace !== undefined ? k.pace : lerp(0.44, 0.6, e.rating)) - 0.5) * 0.5
      );
    };
    // ×0.6 against the luck: the race mixes more than its pace says (stops, mistakes); against SIM.ahead's own races (Brakk 400 and Virelle M, club and national fields) the mean place of ours within 0.5 of it but once (1.1), the old sum 0.6–1.0 off
    const sc = E.map((e, i) => ({ i, mine: e.mine, s: r() < dnf ? -9 : eff(e) * 0.6 + g() })).sort((a, b) => b.s - a.s),
      all = sc.map((c, k) => ({ tid: E[c.i].tid, mine: c.mine, pos: k + 1, done: c.s > -9 })),
      out = this.fold(
        t,
        this.settle(
          t,
          ev,
          all.filter(c => c.mine)
        ),
        WORLD.score(t, all)
      );
    return { ev, out };
  },

  /* ---- licences, sponsors ---- */
  next(t) {
    return LICENCE[t.lic + 1] || null;
  },
  can(t) {
    const L = this.next(t);
    return !!L && t.rep >= L.rep && t.money >= L.fee;
  },
  upgrade(t) {
    if (!this.can(t)) return false;
    const L = this.next(t);
    t.money -= L.fee;
    t.lic++;
    return true;
  },
  /* sponsors that would sign: a few races, money for each, a goal with a bonus */
  pitches(t) {
    const r = this.rng(t, 2),
      taken = new Set([...t.sponsors.map(s => s.name), ...SERIES.by.map(i => BRANDS[i].name)]),
      free = BRANDS.filter(b => !taken.has(b.name)),
      out = [];
    for (let k = 0; k < 2 && free.length; k++) {
      const b = free.splice(Math.floor(r() * free.length), 1)[0],
        lv = clamp(t.rep / 400, 0, 1),
        races = 3 + Math.floor(r() * 5),
        kind = r(),
        goal =
          kind < 0.4
            ? { k: 'top', pos: lv > 0.6 ? 3 : lv > 0.25 ? 5 : 10, need: 1 + Math.floor(r() * 2) }
            : kind < 0.75 || lv < 0.5
              ? { k: 'both', need: 2 + Math.floor(r() * 2) }
              : { k: 'win', need: 1 };
      const per = Math.round(((SPONSOR.per + t.rep * SPONSOR.rep) * (0.8 + r() * 0.4) * PEOPLE.deals(t)) / 100) * 100;
      out.push({
        name: b.name,
        what: b.what,
        races,
        per,
        goal,
        bonus: Math.round((per * races * SPONSOR.bonus * SPONSOR.goal[goal.k]) / 100) * 100,
      });
    }
    t.pitch = out;
  },
  /* the sponsors' slots filled from the offers, the best first: the team manager does it picking races only too (the user, 2026-12-08: they ran out and nobody signed) */
  sponsor(t) {
    while (t.sponsors.length < t.slots && t.pitch.length) {
      let b = 0,
        bv = -1;
      t.pitch.forEach((p, i) => {
        const v = p.per * p.races + p.bonus * (p.goal.k === 'win' ? 0.15 : 0.5);
        if (v > bv) {
          bv = v;
          b = i;
        }
      });
      if (!this.sign(t, b)) break;
    }
  },
  sign(t, i) {
    const p = t.pitch[i];
    if (!p || t.sponsors.length >= t.slots) return false;
    t.sponsors.push({
      name: p.name,
      what: p.what,
      left: p.races,
      races: p.races,
      per: p.per,
      goal: p.goal,
      bonus: p.bonus,
      have: 0,
      got: false,
    });
    t.pitch.splice(i, 1);
    return true;
  },
  goal(g) {
    return g.k === 'top'
      ? `a top ${g.pos} finish` + (g.need > 1 ? ` ×${g.need}` : '')
      : g.k === 'both'
        ? `both cars to the flag ×${g.need}`
        : 'a win';
  },
  when(s) {
    const m = Math.round(s / 60);
    return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
  },
  money(x) {
    const s = Math.abs(Math.round(x))
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (x < 0 ? '−$' : '$') + s;
  },
  len(m) {
    return m < 60 ? m + ' MIN' : m / 60 + (m === 60 ? ' HOUR' : ' HOURS');
  },
};
