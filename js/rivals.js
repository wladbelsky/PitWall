'use strict';
/* ===== The other teams: who they are, the series' table, the season =====
   Pure. The world belongs to the save (t.world): eighteen teams, each with a name, a paint (a seed for LIVERY.roll: the same livery
   every time they are met), a model, a strength 0 … 1 and a character that shows in how its cars race. An event's field is drawn from
   them by how strong the event is. Every event gives points to the first ten cars; after ROUNDS events the season ends, pays by the
   table and starts again, the teams a little stronger or weaker than they were. The rival: the team next above the player in the table.
   Names are made of syllables: no team that exists.                                                                             */
const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const SEASON = {
  rounds: 10,
  purse: 150000,
  share: [0.3, 0.2, 0.14, 0.1, 0.07, 0.05, 0.04, 0.03, 0.02, 0.02],
  rep: [40, 26, 18, 12, 8, 6, 4, 3, 2, 1],
  rival: 2,
}; // rival: reputation for a race finished ahead of the rival
/* what a team's character adds to its drivers (pace cons rain night stam) and its kit (speed care setup tyres strat); bet: how it gambles on the
   weather (SIM.plan: +1 slicks first and out on them in the rain, −1 wets sooner and longer; the user, 2026-12-08) */
const STYLE = {
  bold: { say: 'bold: attacks, gambles, errs', cons: -0.2, pace: 0.02, bet: 1 },
  steady: { say: 'steady: seldom errs, plays safe', cons: 0.22, pace: -0.01, bet: -1 },
  rain: { say: 'at home in the wet', rain: 0.32 },
  night: { say: 'quick after dark', night: 0.3 },
  endure: { say: 'built for long races', stam: 0.25, tyres: 0.22, bet: -0.5 },
  canny: { say: 'canny on the pit wall', strat: 0.3, speed: 0.2, care: 0.2 },
  quick: { say: 'fast over one lap', pace: 0.035, tyres: -0.15, bet: 0.5 },
};
const WORLD = {
  word(r) {
    const A = [
        'Kas',
        'Van',
        'Or',
        'Hal',
        'Bran',
        'Tes',
        'Lin',
        'Mor',
        'Del',
        'Ras',
        'Ful',
        'Zan',
        'Wex',
        'Cor',
        'Abr',
        'Nev',
        'Ost',
        'Quin',
        'Ved',
        'Tal',
      ],
      B = [
        'tel',
        'drell',
        'vik',
        'den',
        'nock',
        'saro',
        'dqvar',
        'ven',
        'mar',
        'kor',
        'ton',
        'dari',
        'ley',
        'vane',
        'ix',
        'ara',
        'berg',
        'low',
      ],
      p = x => x[Math.floor(r() * x.length)];
    return p(A) + p(B);
  },
  title(r) {
    const w = this.word(r),
      k = r();
    return k < 0.22
      ? 'Team ' + w
      : w +
          ' ' +
          ['Racing', 'Motorsport', 'GT', 'Competition', 'Autosport', 'Engineering', 'Racing', 'Motorsport'][
            Math.floor(r() * 8)
          ];
  },
  /* the world of a new career */
  make(t) {
    const r = mulberry32(t.seed * 2221 + 71),
      K = Object.keys(MODEL),
      S = Object.keys(STYLE),
      teams = [],
      names = new Set();
    if (!t.name) t.name = this.title(mulberry32(t.seed * 919 + 5));
    for (let i = 1; i <= 18; i++) {
      let name = this.title(r);
      while (names.has(name) || name === t.name) name = this.title(r);
      names.add(name);
      const str = +lerp(0.06, 0.96, (i - 1 + r() * 0.9) / 18).toFixed(3);
      teams.push({
        id: i,
        name,
        tag: this.tag(name),
        paint: Math.floor(r() * 1e6),
        type: this.car(str, r),
        rim: Math.floor(r() * 5),
        dark: Math.floor(r() * 4),
        str,
        style: S[Math.floor(r() * S.length)],
        wins: 0,
      });
    }
    t.world = { teams, pts: {}, round: 0, season: 1, champs: [], last: null };
  },
  tag(name) {
    return name
      .replace(/^Team /, '')
      .slice(0, 3)
      .toUpperCase();
  },
  /* a stronger team drives a faster model, mostly */
  /* a rival team's car, by its strength (the user, 2026-12-10: the player's first car, Brakk 400 at 0.30, was slower than every rival's — 0.44 at the
     least, even a club team's in a Brakk's body): a club team's (under 0.3) 0.30–0.42, a national one's 0.42–0.54, stronger as before, to 0.6 */
  carPace: s =>
    s < 0.3
      ? lerp(0.3, 0.42, s / 0.3)
      : s < 0.6
        ? lerp(0.42, lerp(0.44, 0.6, 0.6), (s - 0.3) / 0.3)
        : lerp(0.44, 0.6, s),
  car(str, r) {
    const K = Object.keys(MODEL).sort((a, b) => MODEL[a].pace - MODEL[b].pace);
    return K[clamp(Math.floor(str * K.length + (r() - 0.5) * 2.4), 0, K.length - 1)];
  },
  team(t, id) {
    return id ? t.world.teams.find(q => q.id === id) : { id: 0, name: t.name, tag: this.tag(t.name), mine: true };
  },

  /* ---- an event's field: the rivals that come to it, the nearer its strength the likelier ---- */
  /* An event entered keeps its field as it was then (ev.field: id, model, strength — WORLD.keep, CAREER.enter): a race loaded again after
     the season's end (the teams a little changed, some in other cars) is the race that was run (the review of 2026-12-05). */
  field(t, ev) {
    const n = Math.ceil(ev.n / 2) - 1,
      W = t.world;
    if (n <= 0 || !W) return [];
    if (ev.field)
      return ev.field
        .map(f => {
          const q = W.teams.find(x => x.id === f.id);
          return q && Object.assign({}, q, { type: f.type, str: f.str });
        })
        .filter(Boolean);
    const r = mulberry32(ev.seed * 389 + 17),
      aim = lerp(0.12, 0.88, ev.str === undefined ? 0.5 : ev.str);
    return W.teams
      .map(q => ({ q, d: Math.abs(q.str - aim) + r() * 0.3 }))
      .sort((a, b) => a.d - b.d)
      .slice(0, n)
      .map(x => x.q)
      .sort((a, b) => a.str - b.str);
  },
  keep(t, ev) {
    if (t.world && !ev.field) ev.field = this.field(t, ev).map(q => ({ id: q.id, type: q.type, str: q.str }));
  },
  /* a team's two cars as ENTRY wants them: drivers and kit by its strength and its character */
  cars(q, r) {
    const Y = STYLE[q.style] || {},
      v = (base, k) => +clamp(base + (Y[k] || 0) + (r() - 0.5) * 0.1, 0.02, 0.98).toFixed(3),
      out = [];
    for (let k = 0; k < 2; k++) {
      const b = clamp(q.str + (r() - 0.5) * 0.1 + (Y.pace || 0), 0.02, 0.97),
        dv = [0, 1, 2].map(j => ({
          n: PEOPLE.name(mulberry32(q.paint * 7 + k * 101 + j * 13 + 1)),
          pace: +clamp(b - j * 0.02 + (j ? (r() - 0.5) * 0.06 : 0), 0.02, 0.97).toFixed(3),
          cons: v(q.str, 'cons'),
          rain: v(q.str, 'rain'),
          night: v(q.str, 'night'),
          stam: v(q.str, 'stam'),
          fat: 0,
        })); // names from a stream of their own: the same drivers every race, the rest of the roll as it was
      out.push({
        type: q.type,
        paint: q.paint,
        rim: q.rim,
        dark: q.dark,
        mine: false,
        slot: -1,
        tid: q.id,
        rating: dv[0].pace,
        dv,
        kit: {
          speed: v(q.str, 'speed'),
          care: v(q.str, 'care'),
          setup: v(q.str, 'setup'),
          tyres: v(q.str, 'tyres'),
          strat: v(q.str, 'strat'),
          pace: +this.carPace(q.str).toFixed(3),
          bet: Y.bet || 0,
        },
      });
    }
    return out;
  },

  /* ---- the table ---- */
  /* res: every car of an event, [{ tid, pos, done }] (the player's cars: tid 0). → what it did to the table */
  score(t, res) {
    const W = t.world,
      out = { pts: 0, beat: false, rival: null, season: null };
    if (!W) return out;
    const R = this.rival(t);
    out.rival = R ? R.name : null;
    for (const c of res)
      if (c.done && c.pos <= POINTS.length) {
        W.pts[c.tid] = (W.pts[c.tid] || 0) + POINTS[c.pos - 1];
        if (!c.tid) out.pts += POINTS[c.pos - 1];
        if (c.pos === 1 && c.tid) this.team(t, c.tid).wins++;
      }
    const best = id => Math.min(99, ...res.filter(c => c.tid === id && c.done).map(c => c.pos));
    if (R && best(R.id) < 99 && best(0) < best(R.id)) {
      out.beat = true;
      t.rep += SEASON.rival;
    }
    W.round++;
    if (W.round >= SEASON.rounds) out.season = this.close(t);
    return out;
  },
  /* by points; level on points, the stronger first — the player's team by its drivers (PEOPLE.strength), not as nothing: it no longer
     heads every team without points (the review of 2026-12-05: P1 with 0 points, the weakest team its rival, prize money for nothing) */
  table(t) {
    const W = t.world,
      me = PEOPLE.strength(t),
      str = q => (q.mine ? me : q.str);
    return [{ id: 0, name: t.name, tag: this.tag(t.name), mine: true }, ...W.teams]
      .map(q => ({ q, pts: W.pts[q.id] || 0 }))
      .sort((a, b) => b.pts - a.pts || str(b.q) - str(a.q))
      .map((x, i) => Object.assign(x, { pos: i + 1 }));
  },
  /* what the season pays for a place in the table */
  prize(t, pos) {
    return Math.round((SEASON.purse * (SEASON.share[pos - 1] || 0) * (1 + t.lic * 0.5)) / 100) * 100;
  },
  place(t) {
    return this.table(t).find(x => x.q.mine).pos;
  },
  /* the team next above in the table; at the top, the one next below */
  rival(t) {
    const T = this.table(t),
      i = T.findIndex(x => x.q.mine);
    return (T[i - 1] || T[i + 1] || {}).q || null;
  },
  /* the season is over: paid by the table, and a new one — nobody is as strong as last year */
  close(t) {
    const W = t.world,
      T = this.table(t),
      me = T.find(x => x.q.mine),
      r = CAREER.rng(t, 7),
      prize = this.prize(t, me.pos),
      rep = SEASON.rep[me.pos - 1] || 0;
    t.money += prize;
    t.rep += rep;
    W.champs.unshift({ season: W.season, name: T[0].q.name, mine: !!T[0].q.mine, place: me.pos, pts: me.pts });
    if (W.champs.length > 8) W.champs.length = 8;
    for (const q of W.teams) {
      q.str = +clamp(q.str + (r() - 0.5) * 0.12 + (0.5 - q.str) * 0.04, 0.04, 0.97).toFixed(3);
      if (r() < 0.3) q.type = this.car(q.str, r);
    }
    W.last = { season: W.season, place: me.pos, prize, rep, champ: T[0].q.name };
    W.pts = {};
    W.round = 0;
    W.season++;
    return W.last;
  },
};
