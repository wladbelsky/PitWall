'use strict';
/* ===== Who watches the race: the cameras =====
   tv   the broadcast (the user): cameras on posts round the track that turn with a car, a helicopter, the grid, the pits. It looks for
        what is worth seeing — a fight, a car about to spin (the race knows before it shows), the player's own — and cuts there.
   heli the helicopter alone, from car to car as the broadcast would choose them, the nearer the likelier — flown from one to the next, never cut
        (the user, 2026-12-09: the calm camera, not the broadcast's that keeps jumping).
   CFG.follow 'mine': both look at the player's cars only (any other while neither is running).
   car  behind the player's car: a camera of its own (the user: not one of the broadcast's), and the paint at the base.
   The whole track (over) and the two for looking about (fly, at) are in js/main.js. */
const CAMS = {
  CRANE: [70, 0.4], // the shot of a car under a long crane: s apart at the least, the chance at a cut that finds one
  posts: [],
  shot: null,
  from: null,
  story: null,
  moT: -1,
  want: 0,
  moCut: -99,
  aim: new V3(),
  off: new V3(),
  fov: 30,
  near: 1,
  sh: 400,
  far: 60,
  long: 0.5,
  rng: Math.random,
  last: -1,
  hot: 0,
  turn: 0,
  stage: null, // stage: the place before the garage the paint is looked at in (ACTION.showcase)
  /* the paint at the base: the arrows turn the camera round the car an eighth at a time */
  spin(d) {
    this.turn += (d * Math.PI) / 4;
  },
  R: 7.6,
  /* a lens is chosen for a wide screen: on one held upright the same shot shows nearly as much from side to side (a wider lens: what
     the shot is about stays as wide in the picture), not a sliver of it (the user's telephone) */
  wide(f) {
    const a = camera.aspect;
    return a >= 1.3
      ? f
      : Math.max(f, Math.min(72, (2 * Math.atan(Math.tan((f / 2) * DEG) * Math.min(2.2, (1.3 / a) ** 0.7))) / DEG));
  },
  build(T) {
    // the camera stands (MAP.cams, the user, 2026-12-10): a post is a tower's camera or a crane's (TVCAM moves it with the boom); else the old place in the air
    if (MAP.cams && MAP.cams.length) {
      this.posts = MAP.cams.map(c => ({ i: c.i, s: c.s, x: c.cx, y: c.cy, z: c.cz, stand: c.kind >= 0 ? c : null }));
      return;
    }
    const { N, ds } = T,
      Q = T.race,
      P = T.pit,
      st = Math.round(N / Math.round(T.L / 150)),
      r = mulberry32(T.seed ^ 0xca35);
    this.posts = [];
    for (let i = 0, n = 0; i < N - st / 2; i += st, n++) {
      let k = 0;
      for (let t = -8; t < 30; t++) k += T.k[(i + t + N) % N];
      const s = i > N / 2 ? (i - N) * ds : i * ds;
      let sg = Math.abs(k * ds) > 0.25 ? -Math.sign(k) : n % 2 ? 1 : -1;
      if (s > P.a0 - 50 && s < P.a1 + 50) sg = -P.side;
      const h = T.w[i] / 2,
        o = sg * Math.min(Q.wall[sg > 0 ? 1 : 0][i] - 0.5, h + 24),
        x = T.x[i] - T.tz[i] * o,
        z = T.z[i] + T.tx[i] * o;
      this.posts.push({ i, s: i * ds, x, z, y: Math.max(groundH(x, z), T.y[i] - 1) + lerp(2.6, 6.5, r() ** 1.5) });
    }
  },
  /* nothing of the land between two points, no barrier (the view runs along the road), no screen */
  // a stand's camera is behind the barrier and over it: its first metres are not the barrier's
  /* can post a see a place over the barriers (a camera high on its stand looks over them): the land, the trees' crowns, the buildings between (LABELS.hidden) */
  sees(a, x, y, z) {
    return !LABELS.hidden(x, y, z, a);
  },
  /* a tree within 45 m of post a in the frame w m wide at P (its crown as wide as a big tree's: the labels' occluders are the crowns' cores) */
  leafy(a, P, w) {
    const dx = P.x - a.x,
      dz = P.z - a.z,
      D = Math.hypot(dx, dz) || 1,
      ux = dx / D,
      uz = dz / D,
      t = MAP.trees;
    for (let k = 0; k < t.length; k += 5) {
      const x = t[k] - a.x,
        z = t[k + 1] - a.z;
      if (x * x + z * z > 2025) continue;
      const al = x * ux + z * uz;
      if (al < 1) continue;
      if (Math.abs(x * uz - z * ux) < (al * w) / 2 / D + 1.5 + 3 * t[k + 3]) return true;
    }
    return false;
  },
  /* how many of seven places across a frame w m wide at P (its height and a metre over the land) post a cannot see */
  fan(a, P, w) {
    const dx = P.x - a.x,
      dz = P.z - a.z,
      l = Math.hypot(dx, dz) || 1,
      rx = -dz / l,
      rz = dx / l;
    let n = 0;
    for (let k = -3; k <= 3; k++) {
      const x = P.x + (rx * k * w) / 7,
        z = P.z + (rz * k * w) / 7;
      if (!this.sees(a, x, P.y, z) || !this.sees(a, x, groundH(x, z) + 1, z)) n++;
    }
    return n;
  },
  clear(a, x, y, z) {
    const D = Math.hypot(x - a.x, z - a.z),
      n = Math.ceil(D / 3),
      near = a.stand ? 5 : 0;
    for (let k = 1; k < n; k++) {
      const t = k / n,
        X = lerp(a.x, x, t),
        Z = lerp(a.z, z, t);
      if (groundH(X, Z) > lerp(a.y, y, t) - 0.3 || (t * D > near && MAP.sample(MAP.wallRoom, X, Z) < -1.12))
        return false;
    }
    const ux = (x - a.x) / D,
      uz = (z - a.z) / D;
    return !MAP.screens.some(q => {
      const dx = q.x - a.x,
        dz = q.z - a.z,
        f = dx * ux + dz * uz;
      return f > -3 && f < D && Math.abs(dz * ux - dx * uz) < q.w / 2 + 2;
    });
  },
  /* what a car is worth looking at; the helicopter's shot is a story by itself (~25 s: a story of 16–30 s outlived it, and it came back to the same car
     shot after shot), so there the car just followed counts less, always */
  worth(v, n) {
    const c = v.c,
      R = ACTION.R;
    if (v.gone || c.mode === 'gone' || (c.sc && !this.scSeen(R, c)) || (this.only && !c.mine)) return -9;
    if (c.mode === 'out') return RECOV.worth(v, R, this.rng());
    /* a car out: its recovery's scene, once each (RECOV) */ const T = this.story,
      heli = CFG.cam === 'heli',
      on = T && R.t < T.until && !heli;
    let q =
      this.rng() * 1.3 +
      (26 - c.pos) * 0.035 +
      (c.mine ? 1.3 : 0) +
      (c.sc ? 1.2 : 0) +
      (on && T.i === c.i ? 3 : !on && n === this.last ? (heli ? -1.5 : -1) : 0) +
      (MOMENTS.hot(R).get(c.i) || 0) * 1.2;
    if ((c.err && c.err.k === 'spin') || c.mode === 'free') q += 7;
    if (c.mode === 'esc' || (c.err && c.err.k === 'esc')) q += 4;
    if (c.err) q += 1;
    if (c.att >= 0) q += 2;
    if (c.mode === 'pit') q += c.pit === 1 && c.stop < c.hold - 5 ? (c.mine ? 3 : 0.8) : -3;
    const S = this.shot;
    if (CFG.cam === 'heli' && S && S.v && S.v !== v) q -= Math.hypot(v.x - S.v.x, v.z - S.v.z) / 500; // the helicopter flies to the next car: one near is likelier
    if (c.mode === 'race' && R.t > R.go + 5)
      for (const e of R.cars)
        if (e !== c && e.mode === 'race') {
          const g = RACE.apart(R.T, c.s, e.s);
          if (g > 0 && g < 24) {
            q += 1.4 - g * 0.03;
            break;
          }
        }
    return q;
  },
  /* the safety car is looked at only on its way: sent out of its box and moving, or on the road with the field close behind it — not standing in
     its box nor going round alone for the leader (the user, 2026-12-08: twenty seconds of a still picture) */
  scSeen(R, c) {
    if (R.flag !== 'sc') return false;
    if (c.mode === 'pit') return !!c.out && c.v > 2;
    const f = RACE.next(R, c);
    return !!f && RACE.apart(R.T, f.s, c.s) < 120;
  },
  /* only the player's cars, when that is asked for and one of them is running */
  mine() {
    return CFG.follow === 'mine' && CARS.list.some(v => v.c && v.c.mine && !v.gone && v.c.mode !== 'out');
  },
  cut() {
    const R = ACTION.R,
      L = R.T.L,
      A = CARS.list,
      heli = CFG.cam === 'heli';
    this.only = this.mine();
    let b = -1,
      bq = -99;
    A.forEach((v, n) => {
      const q = this.worth(v, n);
      if (q > bq) {
        bq = q;
        b = n;
      }
    });
    const v = A[b],
      c = v.c,
      was = this.shot && this.shot.k,
      rec = c.mode === 'out' ? RECOV.took(v, R) : null;
    this.last = b;
    if (!rec && (!this.story || this.story.i !== c.i || R.t >= this.story.until))
      this.story = { i: c.i, until: R.t + 16 + this.rng() * 14 }; // the director keeps to a car, or a fight, 16–30 s over several shots (the user, 2026-12-09: it jumped from car to car every few seconds — 34 cars in five minutes)
    const hover = T => ({
      k: 'heli',
      v,
      T,
      age: 0,
      a: this.rng() * TAU,
      w: (this.rng() - 0.5) * 0.12,
      r: lerp(26, 62, this.rng()),
      high: lerp(9, 30, this.rng()),
      f: lerp(12, 21, this.rng()),
    });
    if (heli) {
      // the helicopter alone: longer, from car to car
      /* flown there, not cut: the shot before goes on being flown while the camera passes from its place to the new one's, longer the further
         (2.5 s, 9 at the most); a passage broken by another starts from where the camera is */
      const o = this.shot,
        F = this.from;
      this.shot = hover(14 + this.rng() * 12);
      if (!o || !o.run || o.k !== 'heli' || !o.C) {
        this.from = null;
        return;
      }
      const d = Math.hypot(v.x - o.v.x, v.z - o.v.z),
        P = camera.position;
      this.from =
        F && F.u < 1
          ? {
              P: P.clone(),
              A: this.aim.clone(),
              tg: VIEW.tgt.clone(),
              f: 2 * P.distanceTo(VIEW.tgt) * Math.tan((this.fov / 2) * DEG),
            }
          : { S: o };
      Object.assign(this.from, { u: 0, T: clamp(2.5 + d / 180, 2.5, 9), lift: Math.min(d * 0.3, 350), d });
      this.shot.T += this.from.T;
      return;
    }
    if (rec) {
      // a recovery's scene: from a post 12–90 m off it, from the truck's or the crane's side (not end on: the truck hid the car; none so, the helicopter), framing the car and it, RECOV.SHOT 2–5 s
      const V = RECOV.view(rec);
      let post = null,
        best = -9;
      for (const p of this.posts) {
        let g = p.s - c.s;
        if (g < -L / 2) g += L;
        if (g > L / 2) g -= L;
        if (Math.abs(g) > 90 || Math.abs(g) < 12) continue;
        const d = Math.hypot(V.x - p.x, V.z - p.z) || 1,
          end = Math.abs(((V.x - p.x) * V.ux + (V.z - p.z) * V.uz) / d),
          q = this.rng() * 0.4 - Math.abs(Math.abs(g) - 55) / 55 - 1.5 * end;
        if (end < 0.8 && q > best && this.clear(p, V.x, V.y + 0.5, V.z)) {
          best = q;
          post = p;
        }
      }
      this.shot = Object.assign(
        post
          ? { k: 'post', v, post, T: lerp(RECOV.SHOT[0], RECOV.SHOT[1], this.rng()), age: 0, rec: V }
          : hover(lerp(RECOV.SHOT[0], RECOV.SHOT[1], this.rng())),
        { rc: true }
      );
      return;
    }
    if (!R.rolling && (R.flag === 'grid' || R.t < R.go + 1)) {
      this.shot = { k: 'grid', v: this.only ? v : A[0], T: R.go + 2.6 - R.t, age: 0 };
      return;
    }
    if (c.mode === 'pit' && c.pit === 1) {
      this.shot = { k: 'pit', v, T: 16, age: 0 };
      return;
    }
    // now and then a car about to pass under a long crane, from a post near it, the crane in the picture (the user, 2026-12-10: from its own
    // camera the crane is never seen): a frame 34 m wide held on its boom, the car comes in and passes under it; 70 s apart at the least
    if (CFG.cam === 'tv' && c.mode === 'race' && R.t > (this.craneT || 0) && this.rng() < this.CRANE[1])
      for (const q of this.posts) {
        const C = q.stand;
        if (!C || C.kind !== 2) continue;
        let g = q.s - c.s;
        if (g < -L / 2) g += L;
        if (g > L / 2) g -= L;
        if (g < 40 || g > 160 + c.v * 1.5) continue;
        const cr = new V3(lerp(q.x, C.x, 0.35), lerp(q.y, C.g + 5, 0.35) - 2.5, lerp(q.z, C.z, 0.35)),
          yr = groundH(q.x, q.z) + 1;
        let pv = null,
          bq = -9; // aimed at the boom a third of the way back from its camera: its tip over the road, the road under it
        for (const p of this.posts) {
          if (p === q) continue;
          const d = Math.hypot(p.x - cr.x, p.z - cr.z);
          if (
            d < 25 ||
            d > 220 ||
            !this.sees(p, q.x, q.y, q.z) ||
            !this.sees(p, q.x, yr, q.z) ||
            !this.sees(p, cr.x, cr.y, cr.z) ||
            !this.sees(p, C.x, C.g + 5, C.z) ||
            this.fan(p, cr, 34) > 1 ||
            this.leafy(p, cr, 34)
          )
            continue;
          /* its tip, the road under it, where the picture aims, its column's top; the frame across (a tree by the camera filled half of it) */ const sc =
            this.rng() * 0.3 - Math.abs(d - 80) / 80;
          if (sc > bq) {
            bq = sc;
            pv = p;
          }
        }
        if (pv) {
          this.craneT = R.t + this.CRANE[0];
          this.shot = { k: 'post', v, post: pv, T: clamp(g / Math.max(c.v, 20) + 3.5, 5, 12), age: 0, cr, crane: C };
          return;
        } /* the crane follows that car (TVCAM) */
      }
    const busy = c.mode === 'free' || (c.err && c.err.k === 'spin'),
      from = busy ? 15 : 60,
      to = 130 + c.v * 2.2;
    let post = null,
      best = -9;
    for (const p of this.posts) {
      let g = p.s - c.s;
      if (g < -L / 2) g += L;
      if (g > L / 2) g -= L;
      if (g < from || g > to || (this.shot && this.shot.post === p)) continue;
      const q = g / to + this.rng() * 0.5;
      if (q > best && this.clear(p, v.x, v.y + 1, v.z)) {
        best = q;
        post = p;
      }
    }
    if (post && (busy || was === 'heli' || this.rng() < 0.66)) this.shot = { k: 'post', v, post, T: 22, age: 0 };
    else this.shot = hover(10 + this.rng() * 7);
  },
  /* is it time for another picture? */
  over(S, dt) {
    const R = ACTION.R,
      c = S.v.c;
    S.age += dt;
    if (S.age > S.T || S.k === 'own' || S.v.gone) return true;
    if (c.sc && S.age > 1 && !this.scSeen(R, c)) return true;
    /* a car stopped out with no scene of it yet: the wreck alone 2.5 s, no more (a post's shot of it held on to its end, 22 s, and a scene is put
       in place only out of the picture); under a yellow a recovery's scene that may be shown takes the broadcast 5 s into a shot (RECOV.ready) */
    if (c.mode === 'out' && RECOV.waiting(S.v) && (!this.from || this.from.u >= 1) && (S.wr = (S.wr || 0) + dt) > 2.5)
      return true; /* the helicopter's: once it is there */
    if (
      CFG.cam === 'tv' &&
      S.age > 5 &&
      !S.rc &&
      !S.cr &&
      !(S.k === 'pit' && c.mine) &&
      R.t - this.moCut > 8 &&
      RECOV.ready(R, this.only)
    )
      return true; /* not our stop, a car under a crane, a moment's shot */
    if (S.k === 'post' && S.age > 0.8 && !S.cr) {
      S.lost = this.clear(S.post, S.v.x, S.v.y + 0.9, S.v.z) ? 0 : (S.lost || 0) + dt;
      if (S.lost > 0.3) return true;
    } // it has gone out of sight
    if (S.k === 'post' && S.age > 3 && !S.cr) {
      const g = RACE.apart(R.T, S.post.s, c.s);
      if ((g > 95 && c.mode !== 'free') || (c.mode === 'back' && S.age > 8)) return true;
    }
    if (S.k === 'pit' && (c.mode !== 'pit' || (c.pit === 2 && S.age > 3 && c.ss > RACE.box(R, c) + 18))) return true;
    if (S.age > 2.5 && S.v.c.mode !== 'free')
      for (const v of CARS.list)
        if (
          v !== S.v &&
          v.c &&
          (!this.only || v.c.mine) &&
          ((v.c.err && v.c.err.k === 'spin') || (v.c.mode === 'free' && v.c.v > 12)) &&
          R.t > this.hot &&
          (CFG.cam !== 'heli' || Math.hypot(v.x - S.v.x, v.z - S.v.z) < 600)
        ) {
          this.hot = R.t + 15;
          return true;
        }
    /* a moment said on the radio about other cars (the user, 2026-12-09: the log said a fight for a place and the picture showed other cars): the
       broadcast goes there 1.5 s into a shot (MOMENTS.hot weighs the cut); the helicopter takes it at its next one */
    const L = R.mo && R.mo.list,
      m = L && L[L.length - 1];
    if (m && m.t > this.moT) {
      this.moT = m.t;
      if (m.cars.length && !m.cars.includes(c.i) && (!this.only || m.cars.some(i => R.cars[i].mine))) this.want = R.t;
    }
    if (this.want && CFG.cam === 'tv' && S.age > 1.5 && R.t - this.want < 8) {
      this.want = 0;
      this.story = null;
      this.moCut = R.t;
      return true;
    }
    return this.mine() !== !!this.only; // "only your cars" asked for, or one of them back on the road
  },
  /* a shot's following of its car: its height eased, how fast the car turns, the heading behind a spring — the sharper the car turns the softer, so a
     chicane's flicks are smoothed out and the camera starts and stops turning gently (the user, 2026-12-08: it swung with every one); held within
     ~0.6 rad of the car's. True the first time */
  track(S, dt) {
    const N = !S.run,
      v = S.v,
      c = v.c,
      k = r => (N ? 1 : 1 - Math.exp(-dt * r));
    S.run = true;
    S.y = N ? v.y : lerp(S.y, v.y, k(7));
    if (!N && dt > 0) S.yr = lerp(S.yr || 0, Math.abs(angleWrap(v.a - (S.pa === undefined ? v.a : S.pa))) / dt, k(4));
    S.pa = v.a;
    const eh = angleWrap(v.a - S.h),
      nw = clamp((1.3 - camera.aspect) / 0.7, 0, 1),
      hw =
        c.mode === 'free'
          ? 0.7
          : lerp(3.4, lerp(1.5, 3, nw), smoothstep(0.08, 0.45, S.yr || 0)) +
            lerp(4, 6, nw) * smoothstep(0.35 * (1 - 0.6 * nw), 0.7 * (1 - 0.6 * nw), Math.abs(eh));
    // in steps of 0.05 s at the most, the whole frame's time (the review, 2026-12-10: one step of 0.05 s a frame left a telephone's camera at 4 fps five times slow)
    if (N) {
      S.h = v.a;
      S.hv = 0;
    } else
      for (let t = dt, h; t > 1e-6; t -= h) {
        h = Math.min(t, 0.05);
        S.hv = (S.hv || 0) + (hw * hw * angleWrap(v.a - S.h) - 2 * hw * (S.hv || 0)) * h;
        S.h += S.hv * h;
      }
    return N;
  },
  /* the helicopter's place (`C`), where it looks (`A`, the car `tg`) and its lens (`fv`) for a shot — each shot keeps its own, so two can be flown
     at once: the passage from one car to the next. By the pits it keeps behind the car on the track's side of the lane, 0.2–0.8 rad off its way
     (the user, 2026-12-09: it looked at a car in its stop over the garages' roofs, the car hidden; it was ±0.12 rad either side) */
  hpose(S, dt, N) {
    const T = ACTION.R.T,
      v = S.v,
      c = v.c,
      k = r => (N ? 1 : 1 - Math.exp(-dt * r)),
      P = T.pit,
      pits = c.ss > P.a0 - 60 && c.ss < P.a1 + 40,
      j = (c.k + 1) % T.N,
      u = c.s / T.ds - c.k,
      ta = Math.atan2(lerp(T.tz[c.k], T.tz[j], u), lerp(T.tx[c.k], T.tx[j], u));
    S.a += S.w * dt;
    S.q = N ? ta : S.q + angleWrap(ta - S.q) * k(0.8);
    const a = S.q + Math.PI + (pits ? P.side * (0.5 + 0.3 * Math.sin(S.a)) : 1.3 * Math.sin(S.a)),
      x = v.x + Math.cos(a) * S.r,
      z = v.z + Math.sin(a) * S.r;
    const tg = S.tg || (S.tg = new V3()),
      Q = S.Q || (S.Q = new V3()),
      O = S.O || (S.O = new V3()),
      C = S.C || (S.C = new V3()),
      A = S.A || (S.A = new V3());
    tg.set(v.x, S.y + 0.7, v.z);
    const y =
      Math.max(
        S.y + S.high,
        groundH(x, z) + lerp(8, 27, smoothstep(6, -3, MAP.sample(MAP.wallRoom, x, z))),
        pits ? S.y + 12 : 0
      ) - tg.y;
    Q.set(
      N ? x - tg.x : lerp(Q.x, x - tg.x, k(1.6)),
      N ? y : lerp(Q.y, y, k(0.9)),
      N ? z - tg.z : lerp(Q.z, z - tg.z, k(1.6))
    );
    C.copy(tg).add(Q);
    const m = c.mode === 'race' ? 5 : 0;
    O.set(
      N ? Math.cos(S.h) * m : lerp(O.x, Math.cos(S.h) * m, k(3)),
      0,
      N ? Math.sin(S.h) * m : lerp(O.z, Math.sin(S.h) * m, k(3))
    );
    A.copy(tg).add(O);
    S.fv = clamp((2 * Math.atan(S.f / 2 / C.distanceTo(tg))) / DEG, 12, 40);
  },
  /* A camera holds on to its car itself; only how far beside it it looks, and how far from it it flies, changes softly. (Easing the place it looks at
     instead lags behind by speed × time: at every blow, and with every uneven frame, the car then jumps about in the picture.) */
  update(dt) {
    const R = ACTION.R,
      T = R.T,
      cam = camera,
      t = VIEW.tgt,
      p = cam.position;
    let S = this.shot;
    if (R !== this.Rwas) {
      this.Rwas = R;
      this.moT = -1;
      this.want = 0;
      this.moCut = -99;
      this.story = null;
      this.hot = 0;
      this.craneT = 0;
    } // a new race on the same page (a free race again, the base's test): its clock starts again (the review: moments under the last race's time took no camera)
    if (CFG.cam === 'car') {
      const m = ACTION.shown(R),
        v = m ? CARS.list[m.i] : CARS.list[0];
      if (!S || S.k !== 'own') this.shot = { k: 'own', v, age: 0 };
      else if (S.v !== v) {
        if (this.stage) S.v = v;
        else this.shot = { k: 'own', v, age: 0 };
      }
    } else if (!S || this.over(S, dt)) this.cut(); // the paint's other car: the camera stays where it is (this.stage)
    S = this.shot;
    const v = S.v,
      c = v.c,
      N = this.track(S, dt),
      k = r => (N ? 1 : 1 - Math.exp(-dt * r)),
      O = this.off,
      heli = CFG.cam === 'heli';
    t.set(v.x, S.y + 0.7, v.z);
    let fov = 34,
      near = 1;
    // the paint's place, taken from the car the first time it stands there (RACE.show): kept while one car leaves it and the other comes in
    if (
      S.k === 'own' &&
      !this.stage &&
      GAME.mode === 'base' &&
      typeof PADDOCK !== 'undefined' &&
      PADDOCK.aside &&
      c.call &&
      c.call.show &&
      c.pit === 3
    )
      this.stage = { x: v.x, y: v.y, z: v.z, a: v.a, k: c.k, o: c.o };
    const paint = S.k === 'own' && !!this.stage;
    const ahead = m => {
      O.x = lerp(O.x, Math.cos(S.h) * m, k(3));
      O.y = 0;
      O.z = lerp(O.z, Math.sin(S.h) * m, k(3));
      this.aim.copy(t).add(O);
    };
    if (S.k === 'post') {
      p.set(S.post.x, S.post.y, S.post.z);
      if (S.rec) t.set(S.rec.x, S.rec.y, S.rec.z);
      if (S.cr) t.lerp(S.cr, 0.7);
      ahead(c.mode === 'race' && !S.cr ? 1.6 : 0);
      const d = p.distanceTo(t);
      fov = clamp(
        (2 * Math.atan((S.rec ? S.rec.w : S.cr ? 34 : lerp(8, 13, smoothstep(40, 200, d))) / 2 / Math.max(d, 4))) / DEG,
        4.5,
        46
      );
      near = 0.8;
    } else if (S.k === 'heli') {
      this.hpose(S, dt, N);
      const F = this.from;
      p.copy(S.C);
      this.aim.copy(S.A);
      t.copy(S.tg);
      fov = S.fv;
      near = 2;
      if (F && F.u < 1 && heli) {
        // the passage from the car before: both shots flown, the camera between them on a smootherstep, raised and widened midway
        F.u = Math.min(1, F.u + dt / F.T);
        const u = F.u,
          e = u * u * u * (u * (6 * u - 15) + 10),
          b = Math.sin(Math.PI * e);
        if (F.S) {
          this.track(F.S, dt);
          this.hpose(F.S, dt, false);
        }
        const P0 = F.S ? F.S.C : F.P,
          A0 = F.S ? F.S.A : F.A,
          t0 = F.S ? F.S.tg : F.tg,
          f0 = F.S ? F.S.f : F.f;
        p.lerpVectors(P0, S.C, e);
        p.y = Math.max(p.y + b * F.lift, groundH(p.x, p.z) + 10);
        this.aim.lerpVectors(A0, S.A, e);
        t.lerpVectors(t0, S.tg, e);
        fov = clamp(
          (2 * Math.atan((lerp(f0, S.f, e) + b * Math.min(F.d, 600) * 0.35) / 2 / p.distanceTo(t))) / DEG,
          12,
          40 + 10 * b
        );
      } else this.from = null;
    } else if (S.k === 'grid') {
      const u = Math.min(1, S.age / Math.max(S.T, 1));
      pt(lerp(1.5, 3.4, u), lerp(-2.5, 1.5, u), lerp(1.1, 5.4, u), p);
      pt(-42, 0, 1.2, this.aim);
      fov = lerp(46, 34, u);
      near = 0.6;
    } else if (S.k === 'pit') {
      const b = RACE.box(R, c);
      pt(b + 8, T.pit.side * (T.w[MAP.si(T, b)] / 2 + 5.8), 2.7, p);
      this.aim.copy(t);
      fov = 33;
      near = 0.4;
    } else if (paint) {
      // the paint at the base: round the car before its garage (RACE.show), a front three-quarter first, from the lane; round its place, whichever car stands there
      const st = this.stage,
        gx = -T.tz[st.k] * T.pit.side,
        gz = T.tx[st.k] * T.pit.side,
        side = th => Math.cos(st.a + Math.PI + th) * gx + Math.sin(st.a + Math.PI + th) * gz;
      if (S.tw === undefined) {
        this.turn = side(0.75 * Math.PI) < 0 ? 0.75 * Math.PI : -0.75 * Math.PI;
        S.tw = this.turn;
      }
      S.tw += (this.turn - S.tw) * k(3.5);
      const a = st.a + Math.PI + S.tw,
        ca = Math.cos(a),
        sa = Math.sin(a),
        q = ca * gx + sa * gz,
        room = PIT.front - 0.8 - (Math.abs(st.o) - T.w[st.k] / 2),
        r = q > 0 ? Math.min(this.R, room / q) : this.R; // towards the garages only as far as their doors
      t.set(st.x, st.y + 0.7, st.z);
      p.set(st.x + ca * r, st.y + 1.35 + (this.R - r) * 0.3, st.z + sa * r);
      this.aim.set(st.x, st.y + 0.5, st.z);
      near = 0.3;
      const part = VIEW.shift === 2 ? 0.8 : VIEW.shift ? 0.4 : 0.6;
      fov = clamp((2 * Math.atan(2.5 / r / part / cam.aspect)) / DEG, 18, 80); // the car across that part of the picture the panel leaves free (main.js: VIEW.shift)
    }
    /* behind the car, tilted with it up and down a slope (the user, 2026-12-08: down a drop of 12 % it looked level at the horizon, the road falling out of the picture and the camera a metre over the kerb behind) */
    else {
      const e = v.m.elements,
        g = clamp(e[1] / Math.max(0.3, Math.hypot(e[0], e[2])), -0.35, 0.35);
      S.g = N || S.g === undefined ? g : lerp(S.g, g, k(4));
      p.set(v.x - Math.cos(S.h) * 6.6, S.y + 2.15 - S.g * 6.6, v.z - Math.sin(S.h) * 6.6);
      p.y = Math.max(p.y, groundH(p.x, p.z) + 0.8);
      this.aim.set(v.x + Math.cos(S.h) * 7, S.y + 0.9 + S.g * 7, v.z + Math.sin(S.h) * 7);
      fov = 52;
      near = 0.4;
    }
    this.fov = N ? fov : lerp(this.fov, fov, k(4));
    cam.fov = paint ? this.fov : this.wide(this.fov);
    cam.lookAt(this.aim);
    this.near = near;
    this.sh = Math.ceil((p.distanceTo(t) + 160) / 120) * 120;
    this.far = S.k === 'own' ? (paint ? p.distanceTo(this.aim) : 110) : S.k === 'grid' ? 120 : p.distanceTo(t);
    this.long =
      S.k === 'grid' || S.k === 'own' ? 0.1 : S.k === 'pit' ? 0.5 : lerp(0.22, 1, smoothstep(32, 8, this.fov));
  },
};
