'use strict';
/* ===== Moments: what in a race is worth a second look =====
   Pure: reads the race (R), keeps its notes on it (R.mo, not saved), changes nothing of it. A moment: { t, until, k, text, cars: [indices],
   score }. The HUD says it, the director looks at its cars while it lasts (MOMENTS.hot).
   lead   the lead changes hands on the road          duel   two cars nose to tail a quarter of a minute, for the podium or with the player's (not more than one in 40 s)
   rain   the track gets wet with the field on slicks  podium  one of the player's cars comes into the first three
   photo  first and second at the flag less than a second apart                                                                
   bet    a team's gamble on the weather, and whether it paid (bets)                                                                   */
const MOMENTS = {
  scan(R, dt) {
    const M = R.mo || (R.mo = { list: [], lead: -1, near: new Map(), wet: R.wet, top: new Map(), t: 0, fin: false });
    if ((M.t += dt) < 0.5) return;
    const el = M.t;
    M.t = 0;
    if (R.flag === 'grid') return;
    const A = R.rank || R.cars,
      f = R.first,
      green = R.flag === 'green',
      say = (k, text, cars, w, score, bet) => {
        M.list.push({ t: R.t, until: R.t + w, k, text, cars, score, bet });
        if (M.list.length > 30) M.list.shift();
      },
      pick = W => W[Math.floor(R.t * 7.3) % W.length]; // a line in one of its ways (the user: always the same); the race's own clock picks, so it stays pure
    if (f && green && R.t > R.go + 25 && M.lead >= 0 && M.lead !== f.i) {
      const o = R.all[M.lead];
      if (!o.done && o.mode === 'race')
        say(
          'lead',
          f.mine && o.mine
            ? pick([
                `#${f.no} takes the lead from its team mate #${o.no}`,
                `#${f.no} passes team mate #${o.no} for the lead`,
              ])
            : pick([
                `#${f.no} takes the lead from #${o.no}`,
                `New leader: #${f.no}, past #${o.no}`,
                `#${f.no} goes into the lead ahead of #${o.no}`,
              ]),
          [f.i, o.i],
          10,
          8
        );
    }
    if (f) M.lead = f.i;
    for (let i = 1; i < A.length; i++) {
      const a = A[i - 1],
        b = A[i],
        key = a.i * 64 + b.i,
        ok =
          green &&
          a.mode === 'race' &&
          b.mode === 'race' &&
          !a.done &&
          !b.done &&
          (i <= 3 || a.mine || b.mine) &&
          a.p - b.p > 0 &&
          a.p - b.p < Math.max(8, b.v * 0.45);
      let q = M.near.get(key);
      if (!ok) {
        if (q) M.near.delete(key);
        continue;
      }
      if (!q) M.near.set(key, (q = { t: 0, said: -1e9 }));
      q.t += el;
      if (q.t > 14 && R.t - q.said > 240 && R.t - (M.duel || -1e9) > 40) {
        q.said = M.duel = R.t;
        const W =
          a.mine && b.mine
            ? [
                `Team mates nose to tail: #${a.no} and #${b.no} for P${a.pos}`,
                `Team mates fight for P${a.pos}: #${a.no} ahead of #${b.no}`,
              ]
            : [
                `#${b.no} is all over #${a.no} for P${a.pos}`,
                `Nose to tail for P${a.pos}: #${a.no} and #${b.no}`,
                `#${a.no} cannot shake off #${b.no} — P${a.pos} at stake`,
              ];
        say(
          'duel',
          i === 1 && !(a.mine && b.mine)
            ? pick([
                `The fight for the lead: #${a.no} and #${b.no}`,
                `#${b.no} hunts the leader, #${a.no}`,
                `Up front, #${a.no} and #${b.no} are wheel to wheel`,
              ])
            : pick(W),
          [a.i, b.i],
          12,
          i === 1 ? 7 : a.mine || b.mine ? 6 : 4
        );
      }
    }
    if (M.wet < 0.22 && R.wet >= 0.22) {
      const on = R.cars.filter(c => c.mode === 'race');
      if (on.filter(c => c.tyre !== 'W').length > on.length / 2)
        say(
          'rain',
          pick([
            'The track is wet and the field is on slicks',
            'Wet track, slick tyres — who blinks first?',
            'Rain, and nearly everybody on slicks',
          ]),
          on.filter(c => c.mine).map(c => c.i),
          14,
          6
        );
    }
    M.wet = R.wet;
    // a slow stop (the user: a tired crew errs, and it is a moment): a car of the player's or of the first six, held in its box by a sticking wheel nut
    const S = M.slip || (M.slip = new Map());
    for (const c of R.cars)
      if (
        c.mode === 'pit' &&
        c.pit === 1 &&
        c.call &&
        c.call.slip &&
        c.stop > 2 &&
        (c.mine || c.pos <= 6) &&
        S.get(c.i) !== c.stops
      ) {
        S.set(c.i, c.stops);
        say(
          'slow',
          pick([
            `A slow stop for #${c.no}: a wheel nut sticks`,
            `Trouble in the pits for #${c.no} — held on the jacks`,
            `#${c.no} loses time in the box, P${c.pos} at risk`,
          ]),
          [c.i],
          10,
          c.mine ? 7 : 6
        );
      }
    for (const c of R.cars)
      if (c.mine) {
        const was = M.top.get(c.i);
        if (was > 3 && c.pos <= 3 && green && c.mode === 'race')
          say(
            'podium',
            pick([
              `#${c.no} is up to P${c.pos}`,
              `#${c.no} into the podium places, P${c.pos}`,
              `P${c.pos} for #${c.no} — on the podium now`,
            ]),
            [c.i],
            10,
            7
          );
        M.top.set(c.i, c.pos);
      }
    this.bets(R, M, say, pick);
    if (R.flag === 'end' && !M.fin) {
      const D = A.filter(c => c.done);
      if (D.length >= 2) {
        M.fin = true;
        const g = D[1].endT - D[0].endT;
        if (D[1].lap === D[0].lap && g < 1)
          say(
            'photo',
            pick([
              `A finish by ${g.toFixed(2)} s: #${D[0].no} from #${D[1].no}`,
              `Photo finish! #${D[0].no} beats #${D[1].no} by ${g.toFixed(2)} s`,
              `#${D[0].no} holds off #${D[1].no} by ${g.toFixed(2)} s`,
            ]),
            [D[0].i, D[1].i],
            15,
            9
          );
      }
    }
  },
  /* The teams' gambles on the weather (the user, 2026-12-08; SIM.plan by the kit's `bet`, STYLE): a car on other tyres than most of the field — by
     what it has called for, so its place is taken before the stop (said once it is in its box) — when its character made it so: slicks first on a drying track, slicks kept
     as the rain comes, wets kept as it dries, wets early. Weighed once it has been on the field's tyres again a lap and the field has made its
     stops (how many are on wets the same as a lap before: weighed while the rest were still to stop, every early one "lost"), or ten laps on,
     against its place a lap before it went its own way (before the field's stops, which put a car that stays out up the order for a while): two
     places won, it paid; two lost, it did not; nothing said between. Off the road on slicks in the wet: it did not, at once. One line a kind
     and an outcome, three cars named at most. */
  BET: {
    go: {
      slicks: [
        'Slicks for {n} on a wet track: a gamble',
        '{n}: first on slicks, the track still wet',
        'A gamble: slicks going on for {n} already',
      ],
      stay: [
        'No wets for {n}: out on slicks in the rain',
        'A gamble: {n} on slicks as the rain comes',
        '{n}: still on slicks in the rain',
      ],
      wets: ['{n}: still on wets as the track dries', 'The safe call: wets kept for {n}', '{n}: rain tyres kept on'],
      early: ['Wets already for {n}: the safe call', '{n}: first on rain tyres', 'Rain tyres going on early for {n}'],
    },
    paid: {
      slicks: [
        'Slicks first paid off for {n}: up to {p}',
        '{n} gambled on slicks and won — {p} now',
        'The early switch to slicks pays: {n} up to {p}',
      ],
      stay: [
        '{n} stayed out on slicks and it paid: {p}',
        'The rain passes — {n} never stopped for wets, up to {p}',
        '{n} sat out the rain on slicks: up to {p}',
      ],
      wets: [
        '{n} kept the wets and it paid: up to {p}',
        'Patience pays for {n} on wets: {p}',
        'The safe call pays for {n}: up to {p}',
      ],
      early: [
        'Wets early paid off for {n}: up to {p}',
        '{n} first on wets, and it paid — {p}',
        'The early wets pay: {n} up to {p}',
      ],
    },
    lost: {
      slicks: [
        'Slicks too soon for {n}: down to {p}',
        'The gamble on slicks does not pay for {n} — {p}',
        'The early slicks cost {n}: {p} now',
      ],
      stay: [
        'Staying out on slicks cost {n}: down to {p}',
        '{n} waited too long for wets — {p} now',
        'The gamble on slicks in the rain fails for {n}: {p}',
      ],
      wets: [
        '{n} kept the wets too long: down to {p}',
        'Too long on wets for {n} — {p} now',
        'The safe call costs {n}: down to {p}',
      ],
      early: [
        'Wets too early for {n}: down to {p}',
        '{n} went to wets too soon — {p} now',
        'The early wets cost {n}: down to {p}',
      ],
    },
    off: [
      '{n} off the road on slicks in the wet — the gamble fails',
      'Slicks in the wet: {n} off the road',
      'Off on slicks: the gamble does not pay for {n}',
    ],
  },
  bets(R, M, say, pick) {
    const lap = R.T.lap,
      B = M.bet || (M.bet = new Map()),
      H = M.hist || (M.hist = []),
      on = R.cars.filter(c => !c.sc && !c.done && c.mode !== 'out' && c.mode !== 'gone');
    if (on.length < 6) return;
    const W = c => ((c.call && c.call.tyre) || c.tyre) === 'W',
      share = on.filter(W).length / on.length,
      rains = R.w.rain > 0.05,
      done = [],
      go = [];
    if (!H.length || R.t - H[H.length - 1].t >= 4) {
      H.push({ t: R.t, pos: R.cars.map(c => c.pos), share });
      while (H.length > 2 && H[1].t < R.t - lap * 2.5) H.shift();
    }
    const ago = () => {
        let h = H[0];
        for (const q of H) if (q.t <= R.t - lap) h = q;
        return h;
      },
      was = i => ago().pos[i],
      still = R.t - H[0].t > lap && Math.abs(ago().share - share) < 0.06;
    for (const c of R.cars) {
      const b = SIM.bet(R, c);
      let g = B.get(c.i);
      if (!g || g.over) {
        if (!b || (g && R.t - g.over < lap * 3) || c.sc || c.done || !on.includes(c)) continue;
        const w = W(c),
          k =
            b > 0 && !w && share >= 0.6
              ? rains
                ? 'stay'
                : 'slicks'
              : b < 0 && w && share <= 0.4
                ? rains
                  ? 'early'
                  : 'wets'
                : null;
        if (!k) continue;
        B.set(
          c.i,
          (g = { k, t: R.t, pos: was(c.i), back: 0, over: 0, stops: c.stops, said: k === 'stay' || k === 'wets' })
        );
        if (g.said) go.push([c, g]);
        continue;
      }
      // a gamble made by a stop is said as it is made, the car in its box (the user, 2026-12-09: said at the call it only echoed the pit wall's
      // "box this lap"); one made by staying out as the field goes in
      if (!g.said && ((c.mode === 'pit' && c.pit === 1) || c.stops > g.stops)) {
        g.said = true;
        go.push([c, g]);
      }
      const dry = !W(c),
        with_ = dry ? share <= 0.4 : share >= 0.6;
      if (c.mode === 'out' || c.mode === 'gone') {
        g.over = R.t;
        continue;
      } // a retirement: race control says it
      if (dry && c.mode === 'free' && R.w.wet > 0.25 && (g.k === 'slicks' || g.k === 'stay')) {
        g.over = R.t;
        done.push([c, g, 'off']);
        continue;
      }
      g.back = with_ ? g.back || R.t : 0;
      if ((g.back && R.t - g.back > lap * 1.1 && still && c.mode === 'race') || R.t - g.t > lap * 10 || c.done) {
        g.over = R.t;
        const d = g.pos - c.pos;
        if (d >= 2 || (d >= 1 && c.pos <= 3)) done.push([c, g, 'paid']);
        else if (d <= -2) done.push([c, g, 'lost']);
      }
    }
    // one line for the cars of a kind and an outcome, the best placed first, the player's apart (the pit wall speaks to them): said for the first
    // twelve, a swing of four places or the player's; the start of one in the first fifteen or the player's, a kind once in 90 s
    const group = (L, f) => {
      const G = new Map();
      for (const x of L) {
        const key = x[1].k + '|' + (x[2] || '') + (x[0].mine ? '|m' : '');
        if (!G.has(key)) G.set(key, []);
        G.get(key).push(x);
      }
      for (const X of G.values()) {
        X.sort((a, b) => a[0].pos - b[0].pos);
        f(X);
      }
    };
    const n = X => {
        const N = X.slice(0, 3).map(x => '#' + x[0].no);
        return N.length > 1 ? N.slice(0, -1).join(', ') + ' and ' + N[N.length - 1] : N[0];
      },
      fill = (L, X) =>
        pick(L)
          .replace('{n}', n(X))
          .replace('{p}', 'P' + X[0][0].pos);
    group(go, X => {
      const k = X[0][1].k,
        me = X[0][0].mine,
        key = 'bet' + k + (me ? 'm' : '');
      if ((!me && X[0][0].pos > 15) || R.t - (M[key] || -1e9) < 90) return;
      M[key] = R.t;
      say(
        'bet',
        fill(this.BET.go[k], X),
        X.slice(0, 3).map(x => x[0].i),
        10,
        me ? 6 : 5,
        k
      );
    });
    group(done, X => {
      const o = X[0][2];
      X = X.filter(x => o === 'off' || x[0].mine || x[0].pos <= 12 || Math.abs(x[1].pos - x[0].pos) >= 4);
      if (!X.length) return;
      say(
        o === 'paid' ? 'betWon' : 'betLost',
        fill(o === 'off' ? this.BET.off : this.BET[o][X[0][1].k], X),
        X.slice(0, 3).map(x => x[0].i),
        12,
        o === 'off' ? 7 : 6,
        X[0][1].k
      );
    });
  },
  /* the cars of the moments that last: index → how much they are worth */
  hot(R) {
    const S = new Map(),
      M = R.mo;
    if (M)
      for (const m of M.list) if (m.until > R.t) for (const i of m.cars) S.set(i, Math.max(S.get(i) || 0, m.score));
    return S;
  },
};
