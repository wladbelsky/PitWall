'use strict';
/* ===== The race: how the cars drive =====
   Pure and deterministic: RACE.start(T, entries, { seed, mins }) → R, then RACE.step(R) every RACE.dt seconds. The screen only shows R.
   A car is somewhere along the lap (`p` m driven since the start line, `s` the place on the lap), `o` m right of the track's middle, at `v` m/s.
   Its mode: grid race pit free (sliding, spinning) back (finding its way to the track) out (stopped for good) gone (taken away).
   Normally it follows the racing line at the profile's speed, scaled by its driver; `D` is how far off the line it wants to be,
   `to` a place on the road it wants: that is how it attacks, yields and avoids. A car that slides is a free body in the world until it stands still.
   Flags: R.flag green | fcy (everybody slowly, the gaps stay) | sc (safety car) | in (it comes in at the end of this lap) | end (the race is over).
   R.ev: what happened, newest last: { t, k, a, b, s } — pass touch spin off hit part out pit fcy sc in green start end.                          */
const TIE_W = 8; // rad/s: how fast a car's tie to the line's movement follows what it should be (RACE.race)
const RACE = {
  dt: 0.04,
  GRIP: 32,
  PARTS: { front: 1, rear: 2, wing: 3, wheel: 4 }, // parts are the bits of `off` (CARS.PART); wheels 4 … 7: front right, front left, rear right, rear left
  REACH: 1, // m past the road's edge a part lying there is the marshals' (a local yellow, MARSH), so it is swept: each its own 60 s
  MK: 200, // notes of a car let go kept for its marks (R.mk: js/marks.js draws them again after a load or time away): ~10–13 hours of a race
  K: { slip: 1, spin: 0.55, hit: 0.5 }, // how often drivers make mistakes: ×1 a lively race
  rnd(R) {
    let s = (R.r = (R.r + 0x6d2b79f5) | 0),
      t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  },
  say(R, k, a, b, s) {
    R.ev.push({ t: R.t, k, a: a ? a.i : -1, b: b ? b.i : -1, s: s === undefined ? (a ? a.s : 0) : s });
    if (R.ev.length > 120) R.ev.shift();
  },
  /* what a race needs to know of a track, worked out once: speeds in the wet, the line's slope, how far the barriers are */
  prep(T) {
    if (T.race) return T.race;
    const { N, ds, line } = T,
      Q = (T.race = {
        vw: speedProfile(T, 0.68).v,
        slope: new Float64Array(N),
        bend: null,
        wall: [new Float32Array(N), new Float32Array(N)],
        corner: new Int16Array(N),
      }),
      P = T.pit;
    for (let i = 0; i < N; i++) Q.slope[i] = (line[(i + 1) % N] - line[(i + N - 1) % N]) / (2 * ds);
    T.ks = smoothLoop(T.k, 2.5);
    Q.bend = new Float64Array(N);
    for (let i = 0; i < N; i++) Q.bend[i] = (line[(i + 1) % N] - 2 * line[i] + line[(i + N - 1) % N]) / (ds * ds); // how the line moves across the road, how that changes
    for (let i = 0; i < N; i++)
      for (const sg of [-1, 1]) {
        const h = T.w[i] / 2,
          s = (i > N / 2 ? i - N : i) * ds;
        let o = h + 0.5;
        for (; o < h + 70; o += 0.5)
          if (MAP.sample(MAP.wallRoom, T.x[i] - T.tz[i] * o * sg, T.z[i] + T.tx[i] * o * sg) < -WALL_OUT) break;
        if (sg === P.side && s > P.s0 - 28 && s < P.s1 + 28) o = h + PIT.wall;
        if (MAP.deck(T, i))
          o =
            h +
            (sg > 0
              ? T.runR[i]
              : T.runL[
                  i
                ]); /* a figure of eight's bridge: its parapet (FENCES.flyover) — the land under it is the lower road's, so the room found a barrier 19–70 m off and a car slid off the bridge (the review, 2026-12-11) */
        Q.wall[sg > 0 ? 1 : 0][i] = o;
      }
    let b0 = 0;
    while (b0 < N - 1 && T.brk[b0] < 0.3) b0++;
    Q.brk0 = b0 * ds; // where the first braking after the line begins: the start's lanes have merged by then
    const C = T.corners;
    for (let i = 0; i < N; i++) {
      let b = 0,
        bd = 1e9;
      C.forEach((c, n) => {
        const d = (c.i0 + c.n - i + N) % N;
        if (d < bd) {
          bd = d;
          b = n;
        }
      });
      Q.corner[i] = b;
    }
    return Q; // the corner a car is in, or comes to next
  },
  start(T, list, opt = {}) {
    this.prep(T);
    const R = {
      T,
      t: 0,
      r: ((opt.seed || 1) * 7919) | 0,
      len: (opt.mins || 20) * 60,
      wet: opt.wet || 0,
      flag: 'grid',
      lights: 0,
      go: 0,
      rolling: opt.start === 'rolling' ? 1 : 0,
      deb: [],
      ev: [],
      cars: [],
      sc: null,
      over: false,
      win: -1,
      endT: 0,
      clearT: 0,
      test: !!opt.test,
    }; // test: the base's laps, no safety car out (nor seen)
    R.go = 9 + this.rnd(R) * 2.2;
    list.forEach((e, k) => {
      const nose = CARS_OF[e.type].nose,
        c = {
          i: k,
          type: e.type,
          rating: e.rating,
          mine: !!e.mine,
          no: e.no,
          team: e.team === undefined ? k >> 1 : e.team,
          tid: e.tid === undefined ? -1 : e.tid,
          mode: 'grid',
          p: -(6 + 8 * k + 1.15 + nose),
          o: ((k % 2) * 2 - 1) * 2.9,
          v: 0,
          u: 0,
          D: 0,
          to: null,
          a: 0,
          w: 0,
          st: 0,
          brk: 0,
          ax: 0,
          ay: 0,
          off: 0,
          hurt: 0,
          skid: 0,
          surf: 0,
          slow: 0,
          att: -1,
          attT: 0,
          itch: 0,
          side: 0,
          nerve: this.rnd(R),
          form: 0,
          err: null,
          seen: -1,
          pit: 0,
          hold: 0,
          stop: 0,
          lap: 0,
          pos: k + 1,
          cool: 0,
          wait: 0,
          done: false,
          gap: 0,
          best: 0,
          last: 0,
          lapT: 0,
        };
      c.gone = 0.25 + this.rnd(R) * 0.35 * (1.3 - e.rating);
      R.cars.push(c);
    });
    SIM.setup(R, list, opt); // crews, tyres, fuel, the sky
    const sc = (R.sc = Object.assign({}, R.cars[0], {
      i: R.cars.length,
      sc: true,
      type: 'muscle',
      rating: 0.5,
      mine: false,
      no: 0,
      mode: 'pit',
      p: T.pit.s1 + 16,
      o: 0,
      v: 0,
      hold: 1e9,
      pit: 1,
      out: false,
      on: 0,
      off: 8,
      call: null,
    }));
    R.all = [...R.cars, sc];
    if (R.rolling) this.roll(R);
    for (const c of R.all) {
      const s = this.fix(R, c);
      if (c.sc && c.mode === 'pit') c.o = this.lane(R, c, s);
      this.pose(R, c);
      c.px = c.x;
      c.pz = c.z;
      c.pa = c.a;
    }
    return R;
  },
  /* a rolling start (the user, 2026-12-05: standing, rolling or either, as a property): the field two by two behind the safety car, already on
     its way to the line at FORM m/s. The safety car goes into the pits at their entry; the leader brings them to the green (where `green`
     says), and from there it is the standing start's lanes again. The flag stays 'grid' till then: the HUD says FORMATION. */
  FORM: 26,
  ROW: 15,
  roll(R) {
    const T = R.T,
      p0 = Math.min(-650, T.pit.a0 - 380),
      S = R.sc;
    for (const c of R.cars) {
      c.mode = 'race';
      c.p = p0 - (c.i >> 1) * this.ROW;
      c.o = ((c.i % 2) * 2 - 1) * 2.6;
      c.v = this.FORM;
      c.launch = [c.o, 1e9, 1e9];
    }
    Object.assign(S, { mode: 'race', p: p0 + 45, o: 0, v: this.FORM, hold: 0, pit: 0, out: true });
    R.go = (this.green(R) - p0) / this.FORM; // when the green should come; put right when it does
  },
  green(R) {
    return Math.min(-40, Math.max(-170, R.T.pit.a0 + 40));
  },
  at(T, a, s) {
    const f = s / T.ds,
      i = Math.floor(f),
      n = T.N,
      u = f - i,
      j = ((i % n) + n) % n;
    return a[j] + (a[(j + 1) % n] - a[j]) * u;
  },
  fix(R, c) {
    const L = R.T.L;
    c.s = ((c.p % L) + L) % L;
    c.k = Math.min(R.T.N - 1, Math.floor(c.s / R.T.ds));
    return (c.ss = c.s > L / 2 ? c.s - L : c.s);
  }, // ss: before the line negative, as the pits are measured
  /* s o → the world; heading: the track's, and how the car's path leaves it */
  pose(R, c) {
    const T = R.T,
      i = c.k,
      j = (i + 1) % T.N,
      u = c.s / T.ds - i,
      tx = lerp(T.tx[i], T.tx[j], u),
      tz = lerp(T.tz[i], T.tz[j], u),
      u2 = u * u,
      u3 = u2 * u,
      A = 2 * u3 - 3 * u2 + 1,
      B = (u3 - 2 * u2 + u) * T.ds,
      D = (u3 - u2) * T.ds;
    c.x = A * T.x[i] + B * T.tx[i] + (1 - A) * T.x[j] + D * T.tx[j] - tz * c.o;
    c.z = A * T.z[i] + B * T.tz[i] + (1 - A) * T.z[j] + D * T.tz[j] + tx * c.o;
    c.a = Math.atan2(tz, tx) + (c.h || 0);
  },
  /* the world → s o, looked for near where the car was */
  find(R, c) {
    const T = R.T,
      N = T.N;
    let b = c.k,
      bd = 1e9;
    for (let q = -16; q <= 16; q++) {
      const j = (c.k + q + N) % N,
        d = (T.x[j] - c.x) ** 2 + (T.z[j] - c.z) ** 2;
      if (d < bd) {
        bd = d;
        b = j;
      }
    }
    const dx = c.x - T.x[b],
      dz = c.z - T.z[b],
      L = T.L,
      s = (((b * T.ds + dx * T.tx[b] + dz * T.tz[b]) % L) + L) % L;
    let g = s - c.s;
    if (g > L / 2) g -= L;
    if (g < -L / 2) g += L;
    c.p += g;
    this.fix(R, c);
    c.o = dz * T.tx[b] - dx * T.tz[b];
  },
  apart(T, a, b) {
    let g = b - a;
    if (g > T.L / 2) g -= T.L;
    if (g < -T.L / 2) g += T.L;
    return g;
  },

  step(R) {
    const dt = this.dt;
    R.t += dt;
    SIM.weather(R, dt);
    for (const c of R.all) {
      c.px = c.x;
      c.pz = c.z;
      c.pa = c.a;
      c.skid = Math.max(0, c.skid - dt * 2.5);
      if (c.cool > 0) c.cool -= dt;
    }
    this.flags(R, dt);
    for (const c of R.all) if (this[c.mode]) this[c.mode](R, c, dt);
    this.touch(R);
    this.bits(R, dt);
    this.order(R);
  },
  /* off the grid each car keeps its own lane for 60 m, then comes over to the line by where the first braking begins (the user: at once they
     went every way). launch: [o on the grid, from p, to p] */
  grid(R, c) {
    c.v = 0;
    if (R.t > R.go + c.gone) {
      this.join(R, c);
      c.launch = [c.o, c.p + 60, this.lanesEnd(R, c.p + 60, 200)];
    }
  },
  /* where the lanes end: `n` m after they begin, or at the first braking if that is further — but never far into it: with the first corner
     close to the line the lanes ran on to its apex, and the line there is at the inside kerb */
  lanesEnd(R, a, n) {
    const b = R.T.race.brk0;
    return Math.max(a + 60, Math.min(Math.max(a + n, b - 40), b + 30));
  },
  gone() {},
  out(R, c) {
    c.v = 0;
  },

  /* ---- on the track ---- */
  join(R, c, u = 0) {
    c.mode = 'race';
    c.eb = 0;
    c.D = c.o - this.at(R.T, R.T.line, c.s);
    c.u = u;
    c.itch = 0;
    c.al = 0;
    c.tie = undefined;
    c.tr = 0;
  },
  /* across the road. r: where the car should be, r1 r2 how that place itself moves (m/s, m/s²): it goes with it, and steers for it with no more than A m/s² — so its way has no corners in it. u: how fast it crosses */
  /* across the road: towards r, which itself moves at r1 and changes at r2. How fast a car may cross: 0.3 of its speed by itself, and as fast
     as what it follows does — the line through a tight chicane crosses the road at up to 40° (the user: held to 0.3 the cars fell a metre
     and more behind it, then jerked after it and over the kerb on to the grass) */
  /* (the step by the mean of the speed across before and after it: by the new one alone a car fell 7 cm a step behind a line that bends as
     in a tight chicane, a metre in all, and took another, sharper way through) */
  /* fr, g: how fast the road's frame turns under the car (rad/s) and the grip there. The way the car goes in the world turns no faster than
     GRIP m/s² across allows (the user: in a tight chicane cars turned 90° at once): a car that holds its place on the road — making for a
     place of its own, or kept off the line — went round on the road's own radius less its offset, 6 m at 100 km/h on the inside of a corner of
     13, 100 m/s² and more. Now it goes on straighter and the road moves under it, as a car would; the line itself needs at most ~28 */
  steer(c, dt, r, r1, r2, A, k = 2.1, fr, g = 1) {
    const m = Math.max(
      0.3 * c.v + 0.25,
      Math.min(Math.abs(r1) * 1.1 + 0.25, 0.8 * c.v),
      Math.min(Math.abs(c.u) - 14 * dt, 0.8 * c.v + 0.25),
      c.wait > 0 && c.v < 4 ? 0.9 : 0
    ); // (a limit that falls — the car leaves the line for a rival — takes the speed across down at 14 m/s², not at once; never more than the car's speed allows: one that stopped kept moving sideways)
    const u0 = c.u;
    c.u = clamp(c.u + (r2 + clamp(k * k * (r - c.o) + 2 * k * (r1 - c.u), -A, A)) * dt, -m, m);
    if (fr !== undefined && c.v > 5) {
      const v = c.v,
        O = (this.GRIP * g) / v,
        F = 1.12,
        f0 = Math.asin(clamp(u0 / v, -0.9, 0.9));
      c.u = clamp(c.u, v * Math.sin(clamp(f0 - (O + fr) * dt, -F, F)), v * Math.sin(clamp(f0 + (O - fr) * dt, -F, F)));
    } // (angles within asin 0.9 both: the bounds within 0.9 rad cut a car crossing fast to 0.78 of its speed in a step; and not at a crawl, where the angle means nothing — one stopped to go round a wreck could not stop moving sideways)
    c.o += ((u0 + c.u) / 2) * dt;
    c.h = lerp(c.h || 0, Math.asin(clamp(c.u / Math.max(c.v, 2.5), -0.9, 0.9)), 1 - Math.pow(0.5, dt / this.dt));
  },
  race(R, c, dt) {
    const T = R.T,
      Q = T.race,
      i = c.k,
      L = T.L,
      w = T.w[i] / 2,
      line = this.at(T, T.line, c.s),
      K = T.K[i],
      yellow = R.flag === 'sc' || R.flag === 'in' || R.flag === 'fcy',
      calm = yellow || R.flag === 'end' || R.flag === 'grid' || c.sc,
      vp = lerp(this.at(T, T.v, c.s), this.at(T, Q.vw, c.s), R.wet);
    // how fast: the profile, the driver, the day; off the line the corner is tighter
    c.form += ((this.rnd(R) - 0.5) * 0.006 - c.form * 0.02) * dt;
    const skill = SIM.pace(R, c) + clamp(c.form * 6, -0.004, 0.004) - c.hurt * 0.07 - Math.max(0, c.hurt - 0.45) * 0.5,
      dev = Math.abs(c.o - line);
    let vt = vp * skill * (1 - Math.min(0.13, (dev / (2 * w)) * Math.min(1, Math.abs(K) * 60) * 0.2)),
      vmax = 1e9;
    // who is near
    const KR = T.kroom,
      kl = KR ? KR[0][i] : 0,
      kr = KR ? KR[1][i] : 0;
    let lo = -w + 1.02 - kl,
      hi = w - 1.02 + kr,
      loU = 0,
      hiU = 0,
      front = null,
      fg = 1e9,
      beside = false,
      chase = null,
      cg = 1e9,
      wreck = null,
      wg = 140;
    for (const e of R.all) {
      if (e === c || e.mode === 'gone' || (e.mode === 'grid' && e.v === 0 && R.t > R.go + 8)) continue;
      let g = this.apart(T, c.s, e.s);
      if (g > 190 || g < -60) continue;
      const q = e.o - c.o,
        m = Math.abs(q);
      if (Math.abs(e.o) > w + 3.4) continue;
      if (
        g > 4 &&
        g < wg &&
        e.v < 9 &&
        Math.abs(e.o) < w + 1 &&
        (e.mode === 'out' || e.mode === 'free' || e.mode === 'back')
      ) {
        wg = g;
        wreck = e;
      }
      // loU, hiU: how fast what holds it on that side moves across (a car beside: its speed across; the road's edge: not at all)
      if (Math.abs(g) < 5.4) {
        if (m < 3.8 && (m > 1 || g > 0)) {
          beside = true;
          if (q > 0) {
            if (e.o - 2.5 < hi) {
              hi = e.o - 2.5;
              hiU = e.mode === 'race' ? e.u : 0;
            }
          } else if (e.o + 2.5 > lo) {
            lo = e.o + 2.5;
            loU = e.mode === 'race' ? e.u : 0;
          }
        }
        if (m < 2.15 && g > 0) vmax = Math.min(vmax, e.v - 1.2);
      } else if (g > 0) {
        if (e.mode !== 'race' && m >= 2.35 && m < 3.2 && g < 40) vmax = Math.min(vmax, 13);
        // a car ahead is in front if it is in this one's lane now, or will be when this one gets there (m2: where this one means to be at its
        // place, against where it is). The line goes from edge to edge before a corner and two cars on it converge as they brake: seen only
        // when already in one lane, the one behind came at 80 km/h more and could not stop (the user: crashes; half the damage of a race)
        let m2 =
          c.v > e.v - 1 && g < 2.2 * c.v + 20
            ? Math.abs((c.to !== null ? c.to : this.at(T, T.line, e.s) + c.D) - e.o)
            : 9;
        // or it goes for the gap it is already in, as a driver would: close (25 m), faster, off a corner, the place beside it on the road, and
        // its own movement across able to stop there (a car crossing the road with the line ran 3 m past the spot and over the kerb)
        if (
          m >= 2.35 &&
          m2 < 2.35 &&
          g < 25 &&
          c.att < 0 &&
          !calm &&
          !c.err &&
          e.mode === 'race' &&
          c.v > e.v + 2 &&
          Math.abs(K) < 0.004
        ) {
          const sd = Math.sign(c.o - e.o) || 1,
            spot = e.o + sd * 2.75,
            halt = c.o + (c.u * Math.abs(c.u)) / 15;
          if (Math.abs(spot) < w - 1.08 && Math.abs(halt) < w - 0.5) {
            c.att = e.i;
            c.side = sd;
            c.attT = 5;
            c.itch = 0;
            m2 = 9;
          }
        }
        // stopped behind a car that stands, and making for a place clear of it: it creeps on to get there (a car moves across only as it moves on)
        if (m < 2.35 || m2 < 2.35) {
          const r = g - 5.9 - e.v * 0.025 - (calm ? 3 + c.v * 0.22 : 0);
          let u = r > 0 ? Math.sqrt(e.v * e.v + 2 * (calm ? 4 : 8) * r) : Math.max(0, e.v + r * 1.6);
          if (e.v < 2 && c.to !== null && Math.abs(c.to - e.o) >= 2.35) u = Math.max(u, Math.min(3, (g - 4.8) * 2.5));
          vmax = Math.min(vmax, u);
          if (g < fg) {
            fg = g;
            front = e;
          }
        }
      } else if (-g < cg && m < 8) {
        cg = -g;
        chase = e;
      }
    }
    // the tow: less air to push behind another car on a straight
    const tow = front && fg < 50 && Math.abs(K) < 0.003 && c.v > 35 ? smoothstep(50, 12, fg) : 0;
    if (T.brk[i] < 0.1) vt *= 1 + tow * 0.028;
    else if (front && fg < 14 && Math.abs(K) > 0.004) vt *= 0.994; // and in a corner less grip
    this.plan(R, c, dt, { front, wreck, fg, beside, chase, cg, calm, line, w, K, vfree: vt });
    const P0 = T.pit,
      pits = (c.call || (c.sc && R.flag !== 'sc' && c.out)) && c.ss > P0.a0 - 260 && c.ss < P0.a0 + 8;
    if (pits) {
      c.to = P0.side * (this.at(T, T.w, c.s) / 2 - 4.1);
      vt = Math.min(vt, Math.sqrt(27 * 27 + 2 * 8 * Math.max(0, P0.a0 - c.ss)));
    } // into the pits
    if (c.err) vt *= this.slip(R, c, w);
    // a rolling start's formation: each in its row behind the pole, who leaves room under the corners' speed — one on the outside of a corner catches up
    if (R.flag === 'end' && c.done) vt *= 0.62;
    if (yellow && !c.sc)
      vt = R.flag === 'fcy' ? Math.min(vt * 0.8, 23) : Math.min(vt * (front && fg < 25 ? 0.74 : 0.97), 66);
    /* under the safety car slow in the queue, else on to it (the user, 2026-12-08: all went slow, nobody closed up — slow within 60 m of the car ahead, and a field 40–60 m apart all was); a full-course yellow: everybody slow where he is */ if (
      c.sc
    )
      vt = this.lead(R, c, vt);
    else if (R.flag === 'grid') {
      const h = R.cars[0],
        to = h.mode === 'race' ? h.p - (c.i >> 1) * this.ROW : c.p;
      vt = Math.min(vt, c === h ? Math.min(this.FORM, vp * 0.8) : this.FORM + clamp((to - c.p) * 0.6, -8, 7));
    }
    if (R.flag === 'in' && c === R.first && !R.sc.out) vt = Math.min(vt, 24);
    // speed; a car that holds a lane of its own goes round on that lane's radius
    if (Math.abs(c.o - line) > 1.2)
      for (const t of [0.15, 0.7, 1.3]) {
        const k = Math.abs(this.at(T, T.ks, c.s + c.v * t)),
          q = k / Math.max(0.35, 1 - this.at(T, T.ks, c.s + c.v * t) * c.o);
        if (q > 0.002)
          vt = Math.min(vt, Math.sqrt((17.5 * (1 - 0.28 * R.wet)) / q + 2 * 11 * c.v * Math.max(0, t - 0.15)));
      }
    const V = Math.max(c.v, 1),
      g = lerp(1, 0.72, R.wet),
      acc = Math.min(CAR.acc, CAR.pow / V) * (c.v < 12 ? g : 1) - CAR.drag * V * V * (1 - 0.45 * tow),
      brake = (CAR.brake + CAR.brakeAero * V * V) * 1.12 * g,
      tgt = Math.min(vt, vmax),
      v0 = c.v;
    c.v = tgt > c.v ? Math.min(tgt, c.v + Math.max(0.2, acc) * dt) : Math.max(tgt, c.v - brake * dt);
    c.v = Math.max(0, c.v);
    c.ax = (c.v - v0) / dt;
    c.brk = c.ax < -2.5 ? 1 : 0;
    // across the road: the racing line or what the plan says, as far as the cars beside leave room
    // `tie`: how much of the line's own movement across the road the car's place takes part in — all of it while there is room, none where
    // it is held (the road's edge, a rival beside), and in between it comes to the limit gently (over 0.6 m: KNEE each way, past where the
    // line itself ever lies), not into a wall
    const free = c.to === null ? line + c.D : c.to,
      w2 = Math.min(w, this.at(T, T.w, c.s + c.v * 0.5) / 2) - 0.98,
      KNEE = 0.3;
    let want = free,
      tie = 1,
      up = free > (lo + hi) / 2;
    if (!c.err) {
      if (-w2 - kl > lo) {
        lo = -w2 - kl;
        loU = 0;
      }
      if (w2 + kr < hi) {
        hi = w2 + kr;
        hiU = 0;
      }
      /* the road's edge holding it tighter than a car beside: it does not move across */ if (lo >= hi) {
        want = (lo + hi) / 2;
        tie = 0;
      } else {
        const h = Math.min(KNEE, (hi - lo) / 4),
          t = clamp(Math.max(free - hi, lo - free) / (2 * h) + 0.5, 0, 1);
        tie = 1 - t;
        if (t > 0)
          want = free > (lo + hi) / 2 ? hi - h + 2 * h * (t - (t * t) / 2) : lo + h - 2 * h * (t - (t * t) / 2);
      }
    }
    if (c.wait > 0) c.wait -= dt;
    // along the road: what of its speed is not spent across it, and on the inside of a corner the same metres are more of the lap (`al`: metres
    // of the lap a second — what the line's slope and bend are multiplied by; they were by the speed, short by half at the inside of a tight corner)
    // Along the road and across it, in two or three shorter steps where the road's frame itself turns fast under the car (deep on the inside
    // of a tight corner, or crossing the road steeply): in one step of 0.04 s the place came out 5 cm wrong, a jolt of 50 m/s².
    //  al   metres of the lap a second: what of the speed is not spent across the road, more of the lap on the inside of a corner (by the
    //       road's bend between its samples, not the nearest one's: that was a jump of 8 % in speed every 2 m)
    //  r1, r2   every car moves across the road as the line does, wherever it is beside it: the line's slope, and how that changes — its
    //       bend, the slope again by how `al` changes, and how the tie does. (Only a car alone on the line did: with a rival beside it in a
    //       chicane, where the line crosses the road at 40°, it was left to go on as it went, over the next apex and on to the grass — the
    //       user.) Not a car that makes for a place of its own (`c.to`: round a wreck, at a rival, out of a faster car's way, the lanes of
    //       a start): tied to the line as well those ran into one another, half as many spins again. The tie follows what it should be as a
    //       critically damped spring (TIE_W): a rival comes beside from one step to the next, and a tie held to a rate of change by a limit
    //       jolted the car as the limit took hold and let go (the user: cars jerking through a chicane). But towards the side that holds the car
    //       the line pulls it no more than the tie it should have, at once, and for the rest of it the car moves as what holds it does (the car
    //       beside: its speed across; the road's edge: none): the line went on pulling a car into the one beside it while the spring let go,
    //       and two side by side met a metre inside the 2.5 m kept between them (the user: crashes)
    const was = c.p,
      n =
        Math.abs(T.k[i] * c.o) > 0.25 || Math.abs(c.u) > 0.3 * c.v
          ? 3
          : Math.abs(T.k[i] * c.o) > 0.1 || Math.abs(c.u) > 0.15 * c.v
            ? 2
            : 1,
      h = dt / n,
      A = (beside ? 11 : 7.5) * g;
    let ln = line;
    for (let q = 0; q < n; q++) {
      const al =
          Math.sqrt(Math.max(c.v * c.v - c.u * c.u, 0.3 * c.v * c.v)) / Math.max(0.5, 1 - this.at(T, T.k, c.s) * c.o),
        al0 = c.al || al;
      c.al = al;
      c.p += al * h;
      this.fix(R, c);
      let r1 = 0,
        r2 = 0,
        tq = tie;
      if (c.to === null) {
        const sl = this.at(T, Q.slope, c.s),
          w = TIE_W;
        if (c.tie === undefined) {
          c.tie = tie;
          c.tr = 0;
        }
        c.tr += (w * w * (tie - c.tie) - 2 * w * c.tr) * h;
        c.tie = clamp(c.tie + c.tr * h, 0, 1);
        if (c.tie === 0 || c.tie === 1) c.tr = 0;
        tq = up === sl > 0 ? Math.min(c.tie, tie) : c.tie;
        r1 = sl * al * tq + (1 - tq) * (up ? hiU : loU);
        r2 = (this.at(T, Q.bend, c.s) * al * al + sl * clamp((al - al0) / h, -150, 150)) * tq + sl * al * c.tr;
        const l1 = this.at(T, T.line, c.s);
        want += (l1 - ln) * tq;
        ln = l1;
      } else {
        c.tie = 0;
        c.tr = 0;
      }
      this.steer(c, h, want, r1, r2, A, beside ? 2.8 : 2.1, this.at(T, T.k, c.s) * al, g);
    }
    this.lapped(R, c, was);
    if (c.mode !== 'race') return;
    c.st = lerp(c.st, clamp(T.K[c.k] * 2.8 + (c.v > 3 ? clamp(want - c.o, -1, 1) * 0.02 : 0), -0.5, 0.5), 0.35);
    c.ay = c.v * c.v * T.K[c.k];
    this.pose(R, c);
    this.head(R, c);
    c.surf = Math.abs(c.o) > w + 0.6 + (c.o > 0 ? kr : kl) ? 1 : 0;
    const P = T.pit;
    if (pits) {
      c.att = -1;
      if (c.ss > P.a0 - 2) {
        c.mode = 'pit';
        c.pit = 0;
        c.hold = c.sc ? 1e9 : c.call ? c.call.hold : 12;
        this.slot(R, c);
        if (!c.sc) this.say(R, 'pit', c);
      }
    }
  },
  /* where a racing car points (the user: in a chicane the cars jerked). Its heading is the road's at its place and its angle to the road,
     asin(u/v). Deep in a tight corner and crossing the road steeply the two run at 150°/s and more, against each other, and the car's
     itself is slow: smoothing the angle to the road (it was) put a step's lag on one of them, the drawn heading led the path by 0.2 s and
     jumped a step to the next. So the angle without lag, and the heading smoothed in the world (half a step's way, as the angle was): a
     touch from a rival still turns it softly. A car hardly moving turns no faster than on a radius of 3 m (one in a pile-up swung ±60°) */
  head(R, c) {
    const tg = c.a - (c.h || 0) + Math.asin(clamp(c.u / Math.max(c.v, 2.5), -0.9, 0.9)),
      y = (c.v / 3 + 0.15) * this.dt;
    c.a = c.hwT !== undefined && R.t - c.hwT < 1.5 * this.dt ? c.hw + clamp(angleWrap(tg - c.hw) * 0.5, -y, y) : tg;
    c.hw = c.a;
    c.hwT = R.t;
  },
  /* what the driver is up to: attack, yield, avoid, or just the line */
  plan(R, c, dt, q) {
    const T = R.T,
      { front: f, fg, calm, line, w } = q,
      S = T.L,
      C = T.corners[T.race.corner[c.k]];
    c.attT -= dt;
    // a mistake is over once the car has all but stopped: it lasted till the end of its corner, and a car stopped behind a wreck with one never
    // went round it — the field queued behind it for up to half a minute (the user, 2026-12-08, in a storm)
    if (c.err && c.v < 6) c.err = null;
    c.to = null;
    if (c.err) return;
    const mine = c.att >= 0 ? R.all[c.att] : null,
      go = to => {
        c.to = to;
        c.D = to - line;
      };
    const stop = q.wreck || (f && f.mode === 'race' && f.v < 5 && fg < 30 && R.t > R.go + 20 ? f : null);
    if (stop) {
      const sg = stop.o > 0 ? -1 : 1;
      go(clamp(stop.o + sg * 3.4, -w + 1.1, w - 1.1));
      c.wait = 1;
      return;
    } // round a car that stands in the road
    if (R.flag === 'grid' && c.launch) {
      go(c.launch[0]);
      return;
    } // a rolling start's formation: two by two
    if (c.launch) {
      const L0 = c.launch;
      if (calm || c.p >= L0[2] || R.t > R.go + 60) c.launch = null;
      else {
        go(lerp(L0[0], line, smoothstep(L0[1], L0[2], c.p)));
        return;
      }
    } // the start: its lane, then over to the line
    // an offset from the line (after a move, a mistake) fades as it did, and faster where the line itself crosses the road: through a tight
    // chicane the line goes from one edge to the other, and a car kept 4 m beside it was pressed to an edge or dragged across (the user:
    // the cars jerked; 15 % of the time in tight chicanes, 2 % before the line cut them)
    const fade = (Math.abs(this.at(T, T.race.slope, c.s)) * c.v) / 3;
    if (calm) {
      c.att = -1;
      c.itch = 0;
      c.D *= Math.exp(-dt * (0.9 + fade));
      return;
    }
    if (q.chase && q.cg < 26 && q.chase.p - c.p > S * 0.55 && q.chase.mode === 'race') {
      const sg = line > 0 ? -1 : 1;
      go(clamp(line + sg * 3, -w + 1.2, w - 1.2));
      c.itch = 0;
      c.att = -1;
      c.slow = 1;
      c.blue = R.t;
      return;
    } // blue flags (c.blue: the marshals show it, MARSH; not kept)
    if (mine) {
      const g = this.apart(T, c.s, mine.s),
        past = g < -7,
        lost = g > 24 || (c.attT < 0 && g > 3) || mine.mode !== 'race';
      if (past || lost) {
        c.att = -1;
        c.itch = past ? 0 : -2.5;
        return;
      }
      const room = w - 1.08,
        to = clamp(mine.o + c.side * 2.75, -room, room);
      if (Math.abs(to - mine.o) < 2.25 && Math.abs(g) > 6) {
        c.att = -1;
        c.itch = -1.5;
        return;
      }
      go(to);
      return;
    }
    c.D *= Math.exp(-dt * (0.8 + fade));
    if (!f || fg > 22 || f.mode !== 'race') {
      c.itch = Math.max(0, c.itch - dt * 0.3);
      return;
    }
    // stuck behind somebody: it itches, the more the faster one could go; then a move where there is room for one
    c.itch += dt * (0.18 + clamp(q.vfree - f.v, 0, 8) * 0.16 + (f.slow ? 2 : 0));
    if (c.itch < lerp(2.6, 0.7, c.nerve)) return;
    const to = this.ahead(T, c.k, C.i0),
      near = to * T.ds < 260 || (C.n * T.ds > 0 && to > T.N / 2);
    if (T.w[c.k] < 10.2 || Math.abs(q.K) > 0.012) return;
    if (!((near && C.pass > 0.3) || (q.vfree > f.v + 1.2 && Math.abs(q.K) < 0.004))) return;
    const inside = Math.sign(C.ang),
      room = w - 1.08,
      can = sg => Math.abs(clamp(f.o + sg * 2.75, -room, room) - f.o) > 2.35;
    const sg = can(inside) ? inside : can(-inside) && this.rnd(R) < 0.4 ? -inside : 0;
    if (!sg) return;
    c.att = f.i;
    c.side = sg;
    c.attT = 7 + this.rnd(R) * 5;
  },
  ahead: (T, i, j) => (((j - i) % T.N) + T.N) % T.N,
  /* mistakes: rolled once a corner, on the way in */
  slip(R, c, w) {
    const e = c.err,
      T = R.T,
      d = this.ahead(T, c.k, e.i1) * T.ds;
    if (d > T.L / 2 || R.t > e.t) {
      c.err = null;
      c.D = (c.o - this.at(T, T.line, c.s)) * 0.9;
      return 1;
    }
    if (e.k === 'off' || e.k === 'esc') {
      if (c.brk) c.skid = 0.8;
      return e.k === 'esc' ? 1.06 : 1.1;
    }
    if (e.k === 'lock') {
      if (c.brk) c.skid = 1;
      c.D = e.out * 2.4;
      return 0.97;
    }
    const i0 = this.ahead(T, e.ia, c.k) < T.N / 2;
    if (i0) c.to = e.out * e.far;
    return i0 ? 0.88 : 1.01; // brakes too late; locks up; runs wide after the apex
  },
  dare(R, c) {
    const T = R.T,
      n = T.race.corner[c.k],
      C = T.corners[n],
      d = this.ahead(T, c.k, C.i0) * T.ds;
    if (c.seen === n || d > 70 || c.mode !== 'race' || c.v < 14) return;
    c.seen = n;
    if (c.sc || R.flag !== 'green' || c.err) return;
    const hot = clamp((C.va - C.v) / 45, 0.15, 1),
      k =
        (1.5 - c.rating) *
        hot *
        (1 + R.wet * 1.6) *
        SIM.risk(R, c) *
        (c.att >= 0 ? 1.8 : 1) *
        (R.t - R.go < 40 ? 1.6 : 1),
      x = this.rnd(R),
      out = -Math.sign(C.ang),
      q = this.rnd(R);
    if (x < 0.0009 * k * this.K.hit) {
      c.err = { k: 'off', ia: C.i0, i1: (C.i0 + 8) % T.N, t: R.t + 20, out, q };
      return;
    } // arrives too fast: straight on
    if (x < 0.003 * k * this.K.spin) {
      c.err = { k: 'spin', ia: C.ia, i1: (C.ia + 4) % T.N, t: R.t + 20, out, q };
      return;
    }
    const E = T.escAt && T.escAt.get(n);
    if (E !== undefined && x < 0.009 * k * this.K.slip) {
      c.err = { k: 'esc', e: E, ia: C.i0, i1: (C.i0 + 8) % T.N, t: R.t + 20, out, q };
      return;
    } // a chicane with an escape road: brakes too late and goes straight on (the user, 2026-12-09)
    if (x < 0.028 * k * this.K.slip)
      c.err = {
        k: q < 0.4 ? 'lock' : 'wide',
        ia: C.ia,
        i1: (C.i0 + C.n + Math.round(70 / T.ds)) % T.N,
        t: R.t + 12,
        out,
        far: Math.min(T.w[C.ia] / 2 + 1 + q * 2.5, 9),
      };
  },
  lapped(R, c, was) {
    SIM.use(R, c, c.p - was, this.dt);
    if (SIM.crossed(R.T, was, c.p, R.T.pit.a0 - 300)) c.call = SIM.plan(R, c);
    this.dare(R, c);
    const e = c.err;
    if (e && e.k === 'esc' && this.ahead(R.T, R.T.esc[e.e].i0, c.k) < 6) {
      this.escape(R, c, e.e);
      return;
    }
    if (e && (e.k === 'spin' || e.k === 'off') && this.ahead(R.T, e.ia, c.k) < 12)
      this.loose(R, c, e.k === 'off' ? -e.out * 0.25 : -e.out * lerp(1.5, 3.2, e.q), e.k);
    const n = Math.floor(c.p / R.T.L),
      m = Math.floor(was / R.T.L);
    if (n > m && !c.sc) {
      c.lap = Math.max(c.lap, n);
      if (n > 1 && c.lapT != null) {
        c.last = R.t - c.lapT;
        if (!c.best || c.last < c.best) c.best = c.last;
      }
      c.lapT = R.t;
      if (R.flag === 'end' && !c.done) {
        c.done = true;
        c.endT = R.t;
      } else if (!c.done && R.t > R.go + R.len && (c === R.first || R.win >= 0)) {
        if (R.win < 0) {
          R.win = c.i;
          R.endT = R.t;
          R.flag = 'end';
          this.say(R, 'end', c);
        }
        c.done = true;
        c.endT = R.t;
      }
    }
  },

  /* ---- sliding: a free body in the world ---- */
  /* it loses its grip and goes on as it went; w: the spin it gets into, rad/s */
  /* a note of a car let go, for the marks it leaves: [its number, s, o, speed, its heading off the road's, its turning, 1 if gone off, 1 if made while away, the race's clock] */
  mark(R, s, o, v, h, w, off, away) {
    const M = R.mk || (R.mk = []),
      q = (x, k) => Math.round(x * k) / k + 0;
    R.mkN = (R.mkN || 0) + 1;
    M.push([R.mkN, q(s, 10), q(o, 10), q(v, 10), q(h, 100), q(w, 100), off, away, Math.round(R.t)]);
    /* + 0: no -0, which a save's JSON turns to 0 */ if (M.length > this.MK) M.shift();
  },
  loose(R, c, w, k) {
    this.pose(R, c);
    this.mark(R, c.s, c.o, c.v, angleWrap(c.a - Math.atan2(R.T.tz[c.k], R.T.tx[c.k])), w, k === 'off' ? 1 : 0, 0);
    c.vx = Math.cos(c.a) * c.v;
    c.vz = Math.sin(c.a) * c.v;
    c.w = 0;
    c.ws = w;
    c.wt = 0.6;
    c.mode = 'free';
    c.att = -1;
    c.err = null;
    c.D = 0;
    c.wait = 0;
    this.say(R, k, c);
  },
  /* makes a driver err at the next corner: spin off lock wide (for trying things out) */
  trip(R, c, k) {
    const T = R.T,
      C = T.corners[T.race.corner[c.k]],
      out = -Math.sign(C.ang);
    c.seen = T.race.corner[c.k];
    c.err = {
      k,
      ia: k === 'off' ? C.i0 : C.ia,
      i1: (C.i0 + C.n + 20) % T.N,
      t: R.t + 30,
      out,
      q: 0.6,
      far: Math.min(T.w[C.ia] / 2 + 2.5, 9),
    };
  },
  ground(T, c) {
    const i = c.k,
      h = T.w[i] / 2,
      e = Math.abs(c.o) - h,
      P = T.pit;
    if (e < 0.6 + (T.kerbW ? T.kerbW[c.o > 0 ? 1 : 0][i] : 0)) return 0;
    if (Math.sign(c.o) === P.side && c.ss > P.a0 && c.ss < P.a1 && e < TRACKGEN.pitOut(T, c.ss)) return 0;
    const trap = c.o > 0 ? T.trapR[i] : T.trapL[i],
      tar = c.o > 0 ? T.tarR[i] : T.tarL[i];
    return e < tar || (T.esc && T.esc.length && MAP.tar && MAP.sample(MAP.tar, c.x, c.z) > 0)
      ? 0
      : e < trap + 2 && trap > 3
        ? 2
        : 1;
  }, // 0 asphalt (an escape road's too), 1 grass, 2 gravel
  free(R, c, dt) {
    const T = R.T,
      C = Math.cos(c.a),
      S = Math.sin(c.a),
      G = (c.surf = this.ground(T, c)),
      wet = 1 - 0.22 * R.wet;
    let vf = c.vx * C + c.vz * S,
      vs = c.vz * C - c.vx * S; // along the car, across it
    // tyres: locked they brake it, sideways they hold it more; both together no more than they can
    const v0 = Math.hypot(vf, vs),
      mf = (G === 0 ? 7.2 : G === 1 ? 5.2 : 10 + v0 * 0.1) * wet,
      ms = (G === 0 ? 10.2 : G === 1 ? 7 : 11) * wet,
      af = clamp(vf * 9, -mf, mf),
      as = clamp(vs * 9, -ms, ms),
      q0 = Math.max(1, Math.hypot(af / mf, as / ms));
    vf -= (af / q0) * dt;
    vs -= (as / q0) * dt;
    c.vx = vf * C - vs * S;
    c.vz = vf * S + vs * C;
    const n = Math.hypot(vf, vs),
      sl = n > 0.5 ? Math.abs(vs) / n : 0;
    if (c.wt > 0) {
      c.wt -= dt;
      c.w += clamp(c.ws - c.w, -9 * dt, 9 * dt);
    } else c.w *= Math.exp(-dt * (G === 2 ? 1.5 : 0.3));
    if (n < 8) c.w *= Math.exp(-dt * (8 - n) * 0.5);
    if (G && n > 2) SIM.soil(R, c, 0, dt, n * dt);
    /* grass and gravel thrown over it */ c.x += c.vx * dt;
    c.z += c.vz * dt;
    c.a += c.w * dt;
    c.v = n;
    c.skid = G === 0 ? Math.min(1, 0.3 + sl) : 0;
    c.st *= 0.9;
    c.brk = 1;
    c.ax = c.ay = 0;
    this.find(R, c);
    // the barrier
    const sg = c.o > 0 ? 1 : 0,
      W = T.race.wall[sg],
      lim = W[c.k] - this.reach(T, c);
    if (Math.abs(c.o) > lim) {
      const i = c.k,
        N = T.N,
        sl2 = (W[(i + 2) % N] - W[(i + N - 2) % N]) / (4 * T.ds),
        q = sg ? 1 : -1;
      let nx = T.tz[i] * q + T.tx[i] * sl2,
        nz = -T.tx[i] * q + T.tz[i] * sl2;
      const l = Math.hypot(nx, nz);
      nx /= l;
      nz /= l; // towards the track
      const vn = -(c.vx * nx + c.vz * nz),
        over = Math.min(0.07, Math.abs(c.o) - lim);
      c.x += nx * over;
      c.z += nz * over;
      if (vn > 0) {
        const soft = (c.o > 0 ? Math.max(T.trapR[i], T.tarR[i]) : Math.max(T.trapL[i], T.tarL[i])) > 8,
          e = soft ? 1.12 : 1.28;
        c.vx += nx * vn * e;
        c.vz += nz * vn * e;
        c.vx *= 0.82;
        c.vz *= 0.82;
        if (vn > 1.5) {
          const ang = angleWrap(Math.atan2(-nz, -nx) - c.a),
            vt = Math.abs(c.vz * nx - c.vx * nz);
          c.wt = 0;
          c.w = clamp(c.w * 0.3 - Math.sin(ang * 2) * vn * 0.16, -5, 5);
          this.hit(R, c, vn * (soft ? 0.72 : 1) + vt * (soft ? 0.07 : 0.15) * smoothstep(1.5, 6, vn), ang);
        }
      } /* the blow: across the barrier, and along it as the car scrapes it (the user, 2026-12-10: a car slid 200 m and met the barrier at a slant, and drove on) */
      this.find(R, c);
    }
    if (n < 0.4) {
      c.v = c.vx = c.vz = c.w = 0;
      c.wait = (c.wait || 0) + dt;
      const dead = c.hurt >= 1 || c.off >> 4;
      if (c.wait > (dead ? 0.1 : 1.2 + c.nerve)) {
        c.wait = 0;
        if (dead || (c.hurt >= 0.6 && this.rnd(R) < 0.4 + (c.hurt - 0.6) * 1.5) || (G === 2 && this.rnd(R) < 0.4)) {
          c.mode = 'out';
          c.brk = 0;
          this.say(R, 'out', c);
          this.alarm(R, c);
        } else {
          c.mode = 'back';
          c.wait = 0;
        }
      }
    }
  },
  /* straight on at a chicane (the `esc` mistake): onto its escape road (TRACKGEN.escapes) from where the car is, braking, round the blocks, and
     at its end back as a car off the track comes back (`back`: a gap, then the track) */
  escape(R, c, g) {
    const E = R.T.esc[g],
      dx = E.x[1] - E.x[0],
      dz = E.z[1] - E.z[0],
      l = Math.hypot(dx, dz) || 1,
      rx = c.x - E.x[0],
      rz = c.z - E.z[0];
    Object.assign(c, {
      mode: 'esc',
      eg: g,
      eu: Math.max(0, (rx * dx + rz * dz) / l),
      eo: (rz * dx - rx * dz) / l,
      err: null,
      att: -1,
      D: 0,
      u: 0,
      wait: 0,
    });
    this.say(R, 'esc', c);
  },
  esc(R, c, dt) {
    const T = R.T,
      E = T.esc[c.eg],
      m = E.x.length,
      f = Math.min(c.eu / T.ds, m - 1.001),
      q = Math.floor(f),
      u = f - q,
      [X, hx] = this.cr(E.x, q, u),
      [Z, hz] = this.cr(E.z, q, u),
      [Q, dQ] = this.cr(E.q, q, u),
      l = Math.hypot(hx, hz) || 1,
      fade = Math.max(0, 1 - c.eu / 30);
    const ox = Q + c.eo * fade,
      dq = dQ / T.ds - c.eo * (fade > 0 ? 1 / 30 : 0),
      ub = E.bol.length ? E.bol[0][4] : 1e9;
    const vt = c.eu > ub - 50 && c.eu < ub + 45 ? 11 : c.eu < E.L - 30 ? 22 : 15,
      was = c.v;
    c.v = c.v > vt ? Math.max(vt, c.v - 9.5 * dt) : Math.min(vt, c.v + 3 * dt);
    c.brk = c.v < was - 0.01 ? 1 : 0;
    c.ax = (c.v - was) / dt;
    c.ay = 0;
    c.eu += c.v * dt;
    c.x = X - (hz / l) * ox;
    c.z = Z + (hx / l) * ox;
    c.a = Math.atan2(hz, hx) + Math.atan(dq);
    c.st = clamp(dq * 3, -0.5, 0.5);
    c.skid = c.brk && c.v > 22 ? 0.6 : 0;
    c.surf = 0;
    this.find(R, c);
    if (c.eu >= E.L - 0.5) {
      c.mode = 'back';
      c.wait = 0;
      c.eb = 1;
    }
  },
  /* a smooth way through samples A (Catmull-Rom) at q + u: [its value, its change per sample] — the escape road's way is a line of points every ds, and a
     heading from one pair to the next turned the car in jerks round its blocks (the user, 2026-12-11) */
  cr(A, q, u) {
    const n = A.length - 1,
      a = A[Math.max(0, q - 1)],
      b = A[q],
      c = A[Math.min(n, q + 1)],
      d = A[Math.min(n, q + 2)],
      u2 = u * u;
    return [
      0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (3 * b - a - 3 * c + d) * u2 * u),
      0.5 * (c - a + 2 * (2 * a - 5 * b + 4 * c - d) * u + 3 * (3 * b - a - 3 * c + d) * u2),
    ];
  },
  /* how far a car reaches across the track from its middle: it is longer than wide */
  reach(T, c) {
    const h = c.a - Math.atan2(T.tz[c.k], T.tx[c.k]);
    return 2.3 * Math.abs(Math.sin(h)) + 0.95 * Math.abs(Math.cos(h)) + 0.12;
  },
  /* a blow of vn m/s from the direction ang of the car's nose: what comes off */
  hit(R, c, vn, ang) {
    const f = Math.abs(ang) < 1.05,
      b = Math.abs(ang) > 2.1,
      lose = (bit, p) => {
        if (!((c.off >> bit) & 1) && this.rnd(R) < p) this.part(R, c, bit, vn);
      };
    this.say(R, 'hit', c);
    c.hurt = Math.min(1.2, c.hurt + Math.max(0, vn - 3) * 0.045 * ((c.kit && c.kit.soak) || 1));
    if (f) lose(1, vn / 13);
    if (b) {
      lose(2, vn / 13);
      lose(3, vn / 20);
    }
    if (!f && !b) lose(ang > 0 ? 1 : 2, vn / 40);
    if (vn > 13) {
      lose(3, vn / 50);
      const side = ang > 0 ? 0 : 1;
      lose(4 + (f ? 0 : b ? 2 : this.rnd(R) < 0.5 ? 0 : 2) + side, (vn - 11) / 14);
    }
    if (vn > 19) c.hurt = 1.2;
  },
  part(R, c, bit, vn) {
    c.off |= 1 << bit;
    const D = CARS_OF[c.type],
      at =
        bit === 1
          ? [D.nose - 0.3, 0.35, 0]
          : bit === 2
            ? [D.tail + 0.2, 0.45, 0]
            : bit === 3
              ? [D.tail + 0.2, 1.15, 0]
              : [bit < 6 ? D.xf : D.xr, 0.35, bit % 2 ? -0.85 : 0.85],
      C = Math.cos(c.a),
      S = Math.sin(c.a),
      r = () => this.rnd(R) - 0.5,
      v = c.mode === 'free' ? [c.vx, c.vz] : [C * c.v, S * c.v];
    R.deb.push({
      bit,
      car: c.i,
      x: c.x,
      z: c.z,
      h: 0,
      at,
      vx: v[0] * 0.75 + r() * 5,
      vz: v[1] * 0.75 + r() * 5,
      vh: 1.5 + vn * 0.16 + this.rnd(R) * 2,
      a: c.a,
      b: 0,
      w: r() * 9,
      wb: bit > 3 ? 0 : r() * 8,
      rest: false,
      k: c.k,
      o: c.o,
      t: R.t,
    });
    this.say(R, 'part', c);
    c.hurt = Math.min(1.2, c.hurt + [0, 0.12, 0.08, 0.3, 0.6][Math.min(4, bit)]);
  },
  /* what came off flies, bounces, rolls, lies until it is cleared */
  bits(R, dt) {
    for (const b of R.deb) {
      if (b.rest) continue;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.vh -= 9.8 * dt;
      b.h += b.vh * dt;
      b.a += b.w * dt;
      b.b += b.wb * dt;
      if (b.h < 0) {
        b.h = 0;
        b.vh *= -0.35;
        b.wb *= 0.5;
        b.w *= 0.8;
      }
      const v = Math.hypot(b.vx, b.vz),
        f = b.h > 0.02 ? 0 : b.bit > 3 ? 2 : 7,
        n = Math.max(0, v - f * dt);
      b.vx *= v ? n / v : 0;
      b.vz *= v ? n / v : 0;
      const q = { k: b.k, s: b.k * R.T.ds, p: b.k * R.T.ds, x: b.x, z: b.z };
      this.find(R, q);
      b.k = q.k;
      b.o = q.o;
      const W = R.T.race.wall[q.o > 0 ? 1 : 0][q.k] - 0.3;
      if (Math.abs(q.o) > W) {
        const s = Math.sign(q.o),
          nx = R.T.tz[q.k] * s,
          nz = -R.T.tx[q.k] * s,
          vn = -(b.vx * nx + b.vz * nz);
        b.x += nx * (Math.abs(q.o) - W);
        b.z += nz * (Math.abs(q.o) - W);
        if (vn > 0) {
          b.vx += nx * vn * 1.4;
          b.vz += nz * vn * 1.4;
        }
      }
      if (n < 0.3 && b.h < 0.03 && Math.abs(b.vh) < 0.6) {
        b.rest = true;
        b.h = 0;
        const e = Math.abs(b.o) - R.T.w[b.k] / 2;
        if (e < 0 && (b.bit > 3 || R.deb.filter(q => q.rest && Math.abs(q.o) < R.T.w[q.k] / 2).length > 3))
          this.alarm(R, null, b.k);
        if (e < this.REACH) b.clr = R.t + 60;
      }
    }
  },
  /* back to the track: turn round where one stands, drive to the edge, wait for a gap, join */
  /* back on the road from off it: a gap behind it waited for — off an escape road (`eb`, the way is asphalt and joins the road) a second's gap, creeping,
     3.5 s at the most (the user, 2026-12-09: the leader went down one and let ten cars by, waiting up to 25 s for a gap of 140 m) */
  back(R, c, dt) {
    const T = R.T,
      w = T.w[c.k] / 2,
      sg = Math.sign(c.o) || 1,
      on = Math.abs(c.o) < w - 0.6,
      i = (c.k + Math.round(16 / T.ds)) % T.N,
      to = on ? clamp(c.o, -w + 1.6, w - 1.6) : sg * (w - 1.7),
      tx = T.x[i] - T.tz[i] * to,
      tz = T.z[i] + T.tx[i] * to,
      err = angleWrap(Math.atan2(tz - c.z, tx - c.x) - c.a),
      G = (c.surf = this.ground(T, c));
    let busy = false;
    for (const e of R.all)
      if (e !== c && e.mode === 'race' && e.v > 4) {
        const g = this.apart(T, e.s, c.s);
        if (g > -6 && g < (on ? 12 + e.v : c.eb ? 15 + e.v * 0.8 : 45 + e.v * 1.6)) busy = true;
      }
    c.wait += dt;
    if (c.wait > (on ? 7 : c.eb ? 3.5 : 25)) busy = false;
    const gate = !on && Math.abs(c.o) < w + 2.6,
      v =
        busy && (gate || (on && Math.abs(err) > 0.5))
          ? c.eb
            ? 2.5
            : 0
          : Math.abs(err) > 1.2
            ? 2.2
            : G === 2
              ? 4
              : lerp(12, 5, clamp(Math.abs(err), 0, 1));
    c.v += clamp(v - c.v, -8 * dt, 3.2 * dt);
    const tr = Math.abs(err) > 1.2 ? 1.5 * Math.min(1, c.v / 1.5) : Math.min(1.4, c.v / 5.5);
    c.a += clamp(err * 2.2, -tr, tr) * dt;
    c.st = clamp(err, -0.5, 0.5);
    if (Math.abs(err) > 1.2 && c.v > 1 && G === 0) c.skid = 0.6;
    c.brk = 0;
    c.x += Math.cos(c.a) * c.v * dt;
    c.z += Math.sin(c.a) * c.v * dt;
    this.find(R, c);
    const lim = T.race.wall[c.o > 0 ? 1 : 0][c.k] - this.reach(T, c);
    if (Math.abs(c.o) > lim) {
      const q = sg * Math.min(0.05, Math.abs(c.o) - lim);
      c.x += T.tz[c.k] * q;
      c.z -= T.tx[c.k] * q;
      this.find(R, c);
    }
    const h = angleWrap(c.a - Math.atan2(T.tz[c.k], T.tx[c.k]));
    if (on && Math.abs(h) < 0.3) {
      c.h = h;
      this.join(R, c, Math.tan(h) * c.v);
      c.wait = 4;
    }
  },

  /* ---- cars that touch ---- */
  touch(R) {
    const T = R.T,
      A = R.all,
      n = A.length;
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const a = A[i],
          b = A[j];
        if (
          a.mode === 'gone' ||
          b.mode === 'gone' ||
          a.mode === 'pit' ||
          b.mode === 'pit' ||
          (a.mode === 'grid' && b.mode === 'grid')
        )
          continue;
        const g = this.apart(T, a.s, b.s);
        if (Math.abs(g) > 4.5) continue;
        const q = b.o - a.o;
        if (Math.abs(q) > 1.98) continue;
        const dx = b.x - a.x,
          dz = b.z - a.z;
        if (dx * dx + dz * dz > 22) continue;
        const loose = a.mode !== 'race' || b.mode !== 'race',
          rear = g > 0 ? a : b,
          lead = g > 0 ? b : a,
          dv = rear.v - lead.v,
          side = Math.abs(q) > 1.15;
        if (!loose) {
          const s = Math.sign(q) || 1;
          if (side) {
            const m = clamp(0.8 + (2 - Math.abs(q)) * 1.5 - (b.u - a.u) * s, 0, 1.1) / 2;
            a.u -= s * m;
            b.u += s * m;
          } else if (dv > 0) rear.v = Math.max(lead.v - 0.4, rear.v - 1.2);
        } else
          for (const c of [a, b]) {
            const o = c === a ? b : a,
              e = Math.hypot(dx, dz) || 1,
              m = Math.min(0.9, Math.max(0, 2.7 - e) * 1.4),
              s = c === a ? -m / e : m / e;
            if (c.mode === 'free') {
              c.vx += dx * s;
              c.vz += dz * s;
            } else if (c.mode === 'race') c.u += (Math.sign(c.o - o.o) || 1) * m; // they push each other apart
            if (c.mode === 'race' && c.v > o.v + 2) {
              const m = Math.min(1.6, (c.v - o.v) * 0.2);
              c.v -= m;
              if (o.mode === 'free') {
                o.vx += Math.cos(c.a) * m;
                o.vz += Math.sin(c.a) * m;
              }
            }
          }
        if (a.cool > 0 || b.cool > 0) continue;
        a.cool = b.cool = 2.5;
        const f = Math.abs(dv) + Math.abs(a.u - b.u) * 0.8;
        this.say(R, 'touch', rear, lead);
        if (f < 0.8) continue;
        const x = this.rnd(R);
        if (f > 1.6 && !side && x < 0.06 + f * 0.05) this.part(R, rear, 1, f);
        if (f > 1.6 && !side && this.rnd(R) < 0.04 + f * 0.04 && !((lead.off >> 2) & 1)) this.part(R, lead, 2, f);
        if (f > 1.6 && side && x < 0.05) this.part(R, x < 0.025 ? a : b, 1, f);
        const turn = Math.abs(T.K[lead.k]) > 0.004;
        if (!loose && lead.v > 9 && this.rnd(R) < (turn ? 0.07 : 0.025) * (1 + f * 0.25))
          this.loose(R, lead, (Math.sign(q) || 1) * lerp(1, 2.6, this.rnd(R)), 'spin');
        if (loose) {
          const V = c => (c.mode === 'free' ? [c.vx, c.vz] : [Math.cos(c.a) * c.v, Math.sin(c.a) * c.v]),
            va = V(a),
            vb = V(b),
            rv = Math.hypot(va[0] - vb[0], va[1] - vb[1]);
          if (rv > 8)
            for (const c of [a, b]) {
              const o = c === a ? b : a;
              this.hit(R, c, rv * 0.5, angleWrap(Math.atan2(o.z - c.z, o.x - c.x) - c.a));
              if (c.mode === 'race') this.loose(R, c, (this.rnd(R) - 0.5) * 4, 'spin');
            }
        } /* a car let go met by another: the blow by how fast they meet, every way (it was by their speeds along the road: one sliding across it hurt nobody), to both */
      }
  },

  /* ---- the pits ---- */
  /* where a car in the pit lane drives: the lane's middle, and to its own place before the garages — in from 11 m before it to 3 (so that it comes in
     beside one standing out in the lane, the paint's), out over the first 11 (the user: a chain of cars waiting for the teams ahead to finish. Teams' garages are 12–18 m apart, and in over 21 m, out over 22 a car
     drove through the place of the garage before or after its own: one standing there held it, and the next behind it, and so on) */
  lane(R, c, ss) {
    const T = R.T,
      P = T.pit,
      b = this.box(R, c),
      A = smoothstep(b - 11, b - 3, ss) * smoothstep(b + 11, b + 1, ss),
      to = this.parked(c) ? this.park(R, c)[1] : c.call && (c.call.show || c.call.shown) ? this.SHOW : 16;
    return (
      P.side *
      (this.at(T, T.w, ss) / 2 + (to === null ? TRACKGEN.pitLane(T, ss) : lerp(TRACKGEN.pitLane(T, ss), to, A)))
    );
  },
  /* after the flag the cars park as they come into the pit lane (slot: the order they came in): before the garages from the far end, then
     in the lane itself, one behind another — a car never passes one that stands (the garages are 6 m apart: two of a team will not fit
     before their own). [s, o from the track's edge, or null: the lane's middle] */
  park(R, c) {
    const P = R.T.pit,
      k = c.call.slot;
    if (k < P.n) return [P.s0 + (P.n - 1 - k + 0.5) * PIT.box, 16];
    return [Math.max(P.a0 + P.t + 6, P.a1 - P.t - 12 - (k - P.n) * 6.6), null];
  },
  parked: c => !!(c.call && c.call.park && c.call.slot >= 0),
  /* the paint at the base (PADDOCK.aside): the car stands before its garage, out in the lane so that a camera goes round it (CAMS); let go,
     it drives on from there (call.shown: not first over to the garages, sideways at a standstill). SHOW: m from the track's edge (the garages'
     fronts at PIT.front): its team mate still comes in and stops at its place beside it (16 m), the crew between them (the paint may stay open
     for hours: a car never let in ran dry). Put there from the box's place behind it, never a lap on (the lap would count undriven) */
  SHOW: 12.4,
  show(R, c, on) {
    if (!!(c.call && c.call.show) === !!on) return;
    if (!on) {
      if (c.pit === 3) c.pit = 2;
      c.call = { why: ['show'], tyre: null, fuel: 0, swap: false, slip: false, hold: 0, shown: true };
      return;
    }
    const T = R.T,
      b = this.box(R, c);
    c.call = { why: ['show'], tyre: null, fuel: 0, swap: false, slip: false, hold: 1e9, show: true };
    c.mode = 'pit';
    c.p = Math.floor(c.p / T.L) * T.L + b;
    this.fix(R, c);
    Object.assign(c, {
      pit: 3,
      v: 0,
      stop: 0,
      err: null,
      att: -1,
      wait: 0,
      vx: 0,
      vz: 0,
      w: 0,
      u: 0,
      D: 0,
      h: 0,
      st: 0,
      ax: 0,
      ay: 0,
      brk: 0,
    });
    c.o = this.lane(R, c, c.ss);
    this.pose(R, c);
    c.px = c.x;
    c.pz = c.z;
    c.pa = c.a;
  },
  /* …or brought there (ACTION.showcase: the other seat looked at, a new model), from `s` out of the picture: in the pit lane at its speed,
     or on the track before it (within 300 m: there the next stop would be planned over this one), called in as for a stop; it drives on to
     its place and stops there (pit 3, as `show` leaves it). Never a lap on, as `show` */
  bring(R, c, s) {
    const T = R.T;
    c.call = { why: ['show'], tyre: null, fuel: 0, swap: false, slip: false, hold: 1e9, show: true };
    c.p = Math.floor(c.p / T.L) * T.L + s;
    this.fix(R, c);
    Object.assign(c, {
      pit: 0,
      stop: 0,
      err: null,
      att: -1,
      wait: 0,
      vx: 0,
      vz: 0,
      w: 0,
      u: 0,
      D: 0,
      h: 0,
      st: 0,
      ax: 0,
      ay: 0,
      brk: 0,
    });
    if (s > T.pit.a0) {
      Object.assign(c, { mode: 'pit', v: 15 });
      c.o = this.lane(R, c, c.ss);
    } else {
      c.v = 36;
      c.o = this.at(T, T.line, c.s);
      this.join(R, c);
    }
    this.pose(R, c);
    c.px = c.x;
    c.pz = c.z;
    c.pa = c.a;
  },
  slot(R, c) {
    if (c.call && c.call.park && !(c.call.slot >= 0))
      c.call.slot = R.cars.filter(e => e !== c && this.parked(e)).length;
  },
  box(R, c) {
    const P = R.T.pit;
    if (this.parked(c)) return this.park(R, c)[0];
    return c.sc ? Math.min(P.s1 + 16, P.a1 - P.t - 4) : this.garage(R, c.team);
  },
  mine: R => R.cars.find(c => c.mine && c.mode !== 'out' && c.mode !== 'gone'), // the player's first car still in it: the one shown, the one the camera takes
  garage(R, k) {
    const P = R.T.pit;
    return P.s0 + (this.bay(P, k, Math.ceil(R.cars.length / 2)) + 0.5) * PIT.box;
  }, // team k's garage: s of its middle
  bay: (P, k, teams) => Math.floor(((k + 0.5) * P.n) / Math.max(13, teams)), // which garage of the row is team k's, of so many teams (PITS: those are never shut)
  pit(R, c, dt) {
    const T = R.T,
      P = T.pit,
      b = this.box(R, c),
      lim = 20;
    let vt = 46,
      vmax = 1e9;
    const ss = c.ss,
      inn = P.s0 - 24,
      out = P.s1 + 24;
    if (ss < inn) vt = Math.min(vt, Math.sqrt(lim * lim + 2 * 7 * (inn - ss)));
    else if (ss < out) vt = lim;
    if (ss < P.a0 + P.t) vt = Math.min(vt, 27);
    if (ss > P.a1 - P.t - 20) vt = Math.min(vt, 30);
    if (!c.pit) {
      const g = b - ss;
      if (g < 0.25) {
        c.v = 0;
        c.pit = c.call && (c.call.park || c.call.show) ? 3 : 1;
        c.stop = 0;
      } else vt = Math.min(vt, Math.sqrt(2 * (g < 24 ? 2.6 : 5) * g) + 0.15);
    }
    if (c.pit === 3) {
      c.v = 0;
      return;
    } // parked after the flag: a state of its own, not an endless stop (no jacks, no crew, no pit shot)
    if (c.pit === 1) {
      c.v = 0;
      c.stop += dt;
      if (c.sc) {
        if (!c.out) return;
      } else if (c.stop < c.hold) return;
      if (
        R.all.some(
          e =>
            e !== c &&
            e.mode === 'pit' &&
            e.v > 2 &&
            ss - e.ss > -3 &&
            ss - e.ss < 24 &&
            (e.pit === 2 || this.box(R, e) > ss + 2)
        )
      )
        return;
      /* it gives way to a car that will go by, not to one that stops before it */ c.pit = 2;
      if (!c.sc) SIM.serve(R, c);
    }
    // a car ahead is in the way if this one will be level with it when it gets there (its own way, `lane`): out of a garage it stood level with
    // the one in the next garage, and waited for it. One standing in its place stays there; one moving is in the way where it is or where it
    // goes (4 m on): a car coming out of its garage and one going into the next cross each other
    for (const e of R.all) {
      if (e === c || e.mode !== 'pit' || e.ss <= ss) continue;
      const pc = e.ss - 4.6 > ss ? this.lane(R, c, e.ss - 4.6) : c.o,
        still = e.v < 0.1 && (e.pit === 1 || e.pit === 3),
        pe = still ? e.o : this.lane(R, e, e.ss + 4);
      if (
        Math.abs(pc - e.o) < 2.6 ||
        (!still && (Math.abs(c.o - e.o) < 2.6 || Math.abs(pc - pe) < 2.6 || Math.abs(c.o - pe) < 2.6))
      ) {
        const g = e.ss - ss - 6.4;
        vmax = Math.min(vmax, g > 0 ? Math.sqrt(e.v * e.v + 2 * 5 * g) : 0);
      }
    }
    if (!c.pit && this.parked(c) && vmax < 0.3 && c.v < 0.2) {
      c.pit = 3;
      c.stop = 0;
    } // held in a queue past the places there are: it parks where it is
    const v0 = c.v,
      tgt = Math.min(vt, vmax),
      was = c.p;
    c.v = tgt > c.v ? Math.min(tgt, c.v + 4.5 * dt) : Math.max(tgt, c.v - 11 * dt);
    c.ax = (c.v - v0) / dt;
    c.brk = c.ax < -1.5 ? 1 : 0;
    c.p += c.v * dt;
    this.fix(R, c);
    const h0 = c.h || 0;
    const l0 = this.lane(R, c, c.ss - 2),
      l1 = this.lane(R, c, c.ss),
      l2 = this.lane(R, c, c.ss + 2);
    this.steer(c, dt, l1, ((l2 - l0) / 4) * c.v, ((l2 - 2 * l1 + l0) / 4) * c.v * c.v, 9, 3.2);
    c.ay = 0;
    c.surf = 0;
    c.st = clamp((c.h - h0) * 12, -0.4, 0.4);
    this.pose(R, c);
    this.lapped(R, c, was);
    if (c.ss > P.a1 && c.pit === 2) {
      this.join(R, c, c.u);
      c.wait = 5;
      if (c.sc) c.on = 1;
    }
  },

  /* ---- flags and the safety car ---- */
  /* in a rolling start's formation ('grid') no flag: the marshals clear what is left; so on the safety car's last lap ('in': nothing was done, and
     a car stopped then stayed under a local yellow for good). A part lying on the road or just past it (REACH) is swept 60 s after it came to rest,
     each its own (the user, 2026-12-11: a local yellow out over an empty stretch, seed 45959 — a nose 8 cm past the edge was the marshals' and
     nobody swept it: 259 s, until the next incident cleared it; and a car stopped far off put a part's sweep back by its own 80 s) */
  /* the clean-up takes its time (the user, 2026-12-11: a little slower — a 20-minute race loses by it, the longer ones will not notice; the recovery's
     scenes get time to be seen): a full-course yellow 45–70 s (32–50 before), the safety car's 60–90 (45–70), another incident under it 35 more (25),
     a car stopped far off fetched in 80 s (60), parts on the road swept in 60 (45); the base's yellow 60 (45), time away's 57 (45) */
  alarm(R, c, k) {
    if (R.flag !== 'green' && R.flag !== 'fcy') {
      if (R.flag === 'sc') R.clearT = Math.max(R.clearT, R.t + 35);
      else if (R.flag === 'grid' || R.flag === 'in') R.sweep = Math.max(R.sweep || 0, R.t + 40);
      return;
    }
    const T = R.T;
    if (c && Math.abs(c.o) > T.w[c.k] / 2 + 13) {
      R.sweep = Math.max(R.sweep || 0, R.t + 80);
      return;
    }
    /* stopped well off the road, hurt or not: fetched under the local yellow (with heavy blows ending more races, the yellows and safety cars were half as many again) */ if (
      c &&
      Math.abs(c.o) > T.w[c.k] / 2 + 1.5 &&
      this.rnd(R) < 0.75 &&
      R.flag === 'green'
    ) {
      R.flag = 'fcy';
      R.clearT = R.t + 45 + this.rnd(R) * 25;
      this.say(R, 'fcy', c);
      return;
    }
    if (R.test) {
      R.flag = 'fcy';
      R.clearT = R.t + 60;
      return;
    }
    /* the base's test laps have no safety car (the user: a third car there was strange) */ R.flag = 'sc';
    R.scT = R.t;
    R.clearT = R.t + 60 + this.rnd(R) * 30;
    R.sc.out = false;
    this.say(R, 'sc', c, null, c ? c.s : k * T.ds);
  },
  flags(R, dt) {
    const T = R.T,
      S = R.sc,
      P = T.pit;
    if (R.flag !== 'sc' && S.mode === 'pit') S.out = false; // in its box and not wanted: it stays (else under green it went in and straight out again)
    if (R.flag === 'grid' && R.rolling) {
      // the leader at the green, the safety car in: off they go, each in its lane first
      const f = R.first || R.cars[0];
      if (f.p < this.green(R) || (S.mode !== 'pit' && R.t < 120)) return;
      R.go = R.t;
      R.flag = 'green';
      for (const c of R.cars)
        if (c.mode === 'race') c.launch = [c.launch ? c.launch[0] : c.o, c.p + 40, this.lanesEnd(R, c.p + 40, 260)];
      this.say(R, 'start', f);
      return;
    }
    if (R.flag === 'grid') {
      R.lights = clamp(Math.floor(R.t - R.go + 7), 0, 5);
      if (R.t > R.go) {
        R.lights = 0;
        R.flag = 'green';
        this.say(R, 'start', R.cars[0]);
      }
      return;
    }
    const f = R.first;
    if (R.sweep && R.t > R.sweep) {
      this.clean(R);
      R.sweep = 0;
    }
    for (let i = R.deb.length; i--;) if (R.t > R.deb[i].clr) R.deb.splice(i, 1);
    if (R.flag === 'fcy' && R.t > R.clearT) {
      this.clean(R);
      R.flag = 'green';
      this.say(R, 'green', f);
    }
    if (R.flag === 'sc') {
      if (S.mode === 'pit' && S.pit === 1 && !S.out && f) {
        const g = this.apart(T, f.s, ((P.a1 % T.L) + T.L) % T.L);
        if ((g > 620 && g < 1250) || R.t - R.scT > T.lap * 2.2) S.out = true;
      } // it comes out in front of the leader
      if (R.t > R.clearT && S.mode === 'race' && f) {
        const b = this.next(R, S) || f,
          g = this.apart(T, b.s, S.s),
          e = P.a0 - S.ss;
        if (g > 0 && g < 70 && e > 280 && e < 800) {
          let n = 0,
            m = 0;
          for (const c of R.cars)
            if (c.mode === 'race') {
              n++;
              const q = this.apart(T, c.s, S.s);
              if (q > -5 && q < 860) m++;
            }
          if (m > n * 0.6 || R.t - R.scT > T.lap * 3) {
            this.clean(R);
            R.flag = 'in';
            this.say(R, 'in', S);
          }
        }
      }
    } else if (R.flag === 'in') {
      if (S.mode === 'pit') S.out = false;
      if (S.mode === 'pit' && f && f.ss > -70 && f.ss < 160) {
        R.flag = 'green';
        this.say(R, 'green', f);
      }
    } else if (R.flag === 'end' && this.flagged(R)) R.over = true;
  },
  clean(R) {
    for (const c of R.cars) if (c.mode === 'out') c.mode = 'gone';
    R.deb.length = 0;
  },
  /* how fast the safety car goes: slowly until the leader is behind it */
  /* the car right behind it: the safety car leads whoever that is (a car a lap down is no reason to wait for ever) */
  next(R, S) {
    let b = null,
      bg = 1e9;
    for (const c of R.cars)
      if (c.mode === 'race') {
        const g = this.apart(R.T, c.s, S.s);
        if (g > 0 && g < bg) {
          bg = g;
          b = c;
        }
      }
    return b;
  },
  lead(R, c, vt) {
    if (R.flag === 'grid') return Math.min(vt, this.FORM);
    const f = this.next(R, c) || R.first,
      g = f ? this.apart(R.T, f.s, c.s) : 0,
      caught = g > 0 && g < 45;
    return Math.min(
      vt * (caught ? 0.7 : 0.8),
      R.flag === 'in' ? 52 : caught ? 34 : g > 0 && g < R.T.L * 0.45 ? 24 : 34
    );
  },

  /* ---- who is where ---- */
  /* after the winner: has everybody still running taken the flag? Those who have not when a lap and a third have gone are
     classified where they are — a car on the road is never a retirement */
  flagged(R) {
    const d = R.t - R.endT,
      run = c => !c.done && c.mode !== 'out' && c.mode !== 'gone';
    if (d < 20 || (d < R.T.lap * 1.35 + 30 && R.cars.some(run))) return false;
    for (const c of R.cars)
      if (run(c)) {
        c.done = true;
        c.endT = R.t;
      }
    this.order(R);
    return true;
  },
  /* by laps: one that has taken the flag stands by the laps it has done, then by when it crossed the line — a car a lap down that
     follows the winner home is not second; one still on its way stands by how far it has come */
  order(R) {
    const A = R.rank || (R.rank = R.cars.slice()),
      live = c => c.mode !== 'gone' && c.mode !== 'out',
      key = c =>
        c.done ? c.lap + 1e-3 * (1 - Math.min(1, (c.endT - R.endT) / 1e4)) : c.p / R.T.L + (live(c) ? 0 : -1e4);
    for (let i = 1; i < A.length; i++)
      for (let j = i; j > 0 && key(A[j]) > key(A[j - 1]); j--) {
        const a = A[j];
        A[j] = A[j - 1];
        A[j - 1] = a;
        if (R.flag === 'green' && live(A[j]) && A[j].mode === 'race' && a.mode === 'race' && R.t > R.go + 12)
          this.say(R, 'pass', a, A[j]);
      }
    A.forEach((c, i) => {
      c.pos = i + 1;
      c.slow = 0;
    });
    R.first = live(A[0]) ? A[0] : null;
  },
};
