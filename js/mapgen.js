'use strict';
/* ===== The land under a circuit =====
   Hills of noise, scaled so that the lap climbs as much as the dial `elev` asks; the track's height follows them, eased
   and held to a grade a road can have; then the land gives way to the track: first softly and from far (no walls of
   earth), then a level bed for the road, its run-off and the paddock. Pure data, as js/trackgen.js.                    */
const MAP_CELL = 4,
  CHUNK_CELLS = 64,
  CHUNK_M = MAP_CELL * CHUNK_CELLS;
const BED = 0.12; // m the ground lies under the asphalt
const MAP = {
  half: 0,
  n: 0,
  v: 0,
  h: null,
  forest: null,
  conifer: null,
  dry: null,
  edge: null,
  trap: null,
  tar: null,
  trees: null,
  near: null,
  /* hills, about −1..1; `lam` m across */
  unit(x, z) {
    const s = this.s,
      l = this.lam,
      d = this.tilt ? (x * this.tc + z * this.ts) / this.ext : 0,
      t = this.tilt ? (-this.tilt * d) / (1 + 0.45 * Math.abs(d)) : 0;
    x += this.ox;
    z += this.oz;
    const wx = x + gnoise(x / (l * 0.6), z / (l * 0.6), s + 9) * l * 0.16,
      wz = z + gnoise(x / (l * 0.6), z / (l * 0.6), s + 10) * l * 0.16;
    return (
      gnoise(wx / l, wz / l, s) * 0.76 +
      gnoise((wx / l) * 2.3, (wz / l) * 2.3, s + 1) * 0.2 +
      gnoise((x / l) * 5.3, (z / l) * 5.3, s + 2) * 0.05 +
      t
    );
  },
  /* the land as it was before the track; past the map it rises into the hills of the horizon */
  natural(x, z) {
    const r = Math.max(Math.abs(x), Math.abs(z)) / this.half,
      far = smoothstep(0.85, this.B.rise, r);
    let y = this.A * this.unit(x, z) + gnoise(x / 46, z / 46, this.s + 3) * 0.35;
    if (far > 0) {
      // round hills or sharp ranges (ridge), in steps where the rock lies flat (mesa)
      const K = this.B.ridge,
        a = Math.abs(gnoise(x / 1500, z / 1500, this.s + 4)),
        b = gnoise(x / 620, z / 620, this.s + 5),
        r =
          (1 - Math.min(1, a * 1.7)) ** 2 * 0.95 +
          (1 - Math.min(1, Math.abs(b) * 1.9)) ** 2 * 0.42 +
          gnoise(x / 260, z / 260, this.s + 12) * 0.16 +
          gnoise(x / 105, z / 105, this.s + 13) * 0.05 * K;
      y += this.steps(far * this.hills * lerp(0.35 + 1.3 * a + b * 0.3, 0.12 + r, K));
    }
    return y;
  },
  /* the smaller hills the track keeps clear of: rounded knolls and sharper ridges */
  steps(y) {
    const t = this.B.mesa;
    if (!t) return y;
    const q = y / t,
      i = Math.floor(q);
    return lerp(y, (i + smoothstep(0.62, 0.95, q - i)) * t, 0.85);
  },
  knolls(x, z) {
    const a = gnoise(x / 330, z / 330, this.s + 6),
      b = 1 - Math.abs(gnoise(x / 520 + 3.3, z / 520, this.s + 7)) * 2;
    return this.rough * (a * 0.75 + Math.max(0, b) ** 2 * 0.85 + gnoise(x / 120, z / 120, this.s + 8) * 0.16);
  },
  /* the track's heights: the land along it, eased, no steeper than `g` */
  profile(Y, ds, g) {
    const N = Y.length,
      st = Math.max(1, Math.round(10 / ds)),
      n = Math.floor(N / st);
    let q = new Float64Array(n);
    const S = smoothLoop(Y, 46 / ds);
    for (let i = 0; i < n; i++) q[i] = S[Math.round((i * N) / n) % N];
    const m = (g * ds * N) / n;
    for (let it = 0; it < 3000; it++) {
      let any = false;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n,
          d = q[j] - q[i],
          e = Math.abs(d) - m;
        if (e > 1e-4) {
          const k = Math.sign(d) * e * 0.5;
          q[i] += k;
          q[j] -= k;
          any = true;
        }
      }
      if (!any) break;
    }
    const out = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const f = (i * n) / N,
        a = Math.floor(f) % n;
      out[i] = lerp(q[a], q[(a + 1) % n], f - Math.floor(f));
    }
    return smoothLoop(out, 24 / ds);
  },
  range: a => {
    let lo = 1e9,
      hi = -1e9;
    for (const v of a) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    return hi - lo;
  },
  /* where in the noise the track lies, how high the hills are, the track's heights and banking */
  seat(T, p) {
    const rng = mulberry32(p.seed ^ 0x1a2d),
      { N, ds } = T,
      ext = Math.max(T.hx, T.hz),
      B = (this.B = BIOMES[p.biome || 'woods']),
      el = lerp(B.lift[0], B.lift[1], p.elev),
      sa = mulberry32(p.seed ^ 0x5ea)() * TAU;
    this.tilt = B.tilt;
    this.seaA = sa;
    this.tc = Math.cos(sa);
    this.ts = Math.sin(sa);
    this.ext = ext;
    this.s = Math.floor(rng() * 9000) + 11;
    this.lam = clamp(ext * lerp(1.05, 1.75, rng()), 520, 2300);
    this.half = (Math.ceil((ext + 380) / (CHUNK_M / 2)) * CHUNK_M) / 2;
    this.n = (2 * this.half) / MAP_CELL;
    this.v = this.n + 1;
    const want = lerp(4, 112, el ** 1.2) * clamp(Math.sqrt(T.L / 4600), 0.7, 1.4),
      g = lerp(0.022, 0.125, el);
    let best = -1e9,
      bo = [0, 0],
      br = 1;
    for (let c = 0; c < 18; c++) {
      this.ox = rng() * 40000 - 20000;
      this.oz = rng() * 40000 - 20000;
      const U = [],
        m = 160;
      for (let k = 0; k < m; k++) {
        const i = Math.floor((k * N) / m);
        U.push(this.unit(T.x[i], T.z[i]));
      }
      const S = smoothLoop(U, 38 / (T.L / m)),
        r = this.range(S);
      let up = 0,
        st = 0,
        ns = 0;
      for (let k = 0; k < m; k++) up += Math.abs(S[(k + 1) % m] - S[k]);
      for (let s = T.straight.i0; s < T.straight.i1; s += 10) {
        const i = ((s % N) + N) % N,
          k = Math.floor((i / N) * m);
        st += (Math.abs(S[(k + 1) % m] - S[k]) * m) / T.L;
        ns++;
      }
      const q = ((2 * r) / up) * 1.3 + Math.min(r, 1) * 0.8 - (st / ns / (r / T.L)) * 0.09;
      if (q > best) {
        best = q;
        bo = [this.ox, this.oz];
        br = r;
      }
    }
    [this.ox, this.oz] = bo;
    const raw = new Float64Array(N);
    // the hills as high as the dial asks, but no higher than the road can follow without one ramp after another
    for (let i = 0; i < N; i++) raw[i] = this.unit(T.x[i], T.z[i]);
    const U = smoothLoop(raw, 46 / ds),
      q = Array.from(U, (u, i) => Math.abs(U[(i + 1) % N] - u) / ds).sort((a, b) => a - b),
      top = Math.min(want / br, g / q[Math.floor(N * 0.93)]);
    this.A = top;
    for (let it = 0; it < 5; it++) {
      for (let i = 0; i < N; i++) raw[i] = this.A * this.unit(T.x[i], T.z[i]);
      T.y = this.profile(raw, ds, g);
      const r = this.range(T.y),
        k = want / r;
      if (Math.abs(k - 1) < 0.04) break;
      this.A = clamp(this.A * k, 0.5, top * 1.12);
    }
    this.lowY = Array.from(T.y).sort((a, b) => a - b)[Math.floor(N * 0.2)];
    this.rough = lerp(1.2, 34, el ** 1.1) * B.rough;
    this.hills = (lerp(40, 260, el) + (B.ridge > 0.9 ? 60 : 0)) * lerp(0.8, 1.25, rng()) * B.hills;
    const b = new Float64Array(N),
      bk = lerp(0.6, 1.2, rng());
    for (let i = 0; i < N; i++) b[i] = clamp(T.k[i] * 5.2 * bk, -0.085, 0.085) + (T.steep ? T.steep[i] : 0);
    T.bank = smoothLoop(b, 14 / ds); // the road leans into its corners: the inside edge lower
    if (T.cross) this.overpass(T);
  },
  /* an eight (TRACKGEN.twist): where its two ways cross the higher goes over on a bridge, the other under it. Their heights pulled 7.4 m apart
     there — the upper raised, the lower let down, each by a raised cosine long enough to keep what it adds to the grade under 4.5 % —; the
     bridge (`half`, m each way along the upper road) as long as the lower road and 4 m of run-off and 9 m of land each side of it ask at that
     angle, its run-off a parapet's and no gravel; the lower one walled in 4 m off its edges for a while each way (`hl`); neither leans */
  overpass(T) {
    const X = T.cross,
      { N, ds } = T,
      [a, b] = X.i,
      up = T.y[a] >= T.y[b] ? a : b,
      lo = up === a ? b : a,
      need = 7.4 - (T.y[up] - T.y[lo]),
      at = (c, k) => (((c + k) % N) + N) % N;
    const bump = (c, A) => {
      const W = Math.max(130, (Math.abs(A) * Math.PI) / 2 / 0.045),
        m = Math.ceil(W / ds);
      for (let k = -m; k <= m; k++)
        T.y[at(c, k)] += A * 0.5 * (1 + Math.cos(Math.PI * Math.min(1, Math.abs(k * ds) / W)));
    };
    if (need > 0) {
      bump(up, need * 0.6);
      bump(lo, -need * 0.4);
    }
    const sn = Math.max(0.6, Math.sin(X.ang)),
      half = (T.w[lo] / 2 + 4 + 9) / sn + 2,
      hl = (T.w[up] / 2 + 3) / sn + 22;
    Object.assign(X, { up, lo, half, hl });
    const calm = (c, len, run) => {
      const m = Math.ceil((len + 30) / ds);
      for (let k = -m; k <= m; k++) {
        const i = at(c, k),
          f = smoothstep(len + 30, len, Math.abs(k * ds));
        for (const R of [T.runL, T.runR]) R[i] = lerp(R[i], Math.min(R[i], run), f);
        for (const R of [T.trapL, T.trapR, T.tarL, T.tarR]) R[i] = lerp(R[i], -5, f);
        T.bank[i] *= 1 - f;
      }
    };
    calm(up, half, 1.3);
    calm(lo, hl, 4);
  },
  /* under an eight's bridge the land is the lower road's out to 4.5 m behind its walls (a cell of 4 m) (FENCES.flyover: half a metre behind its barrier), so
     the embankment rises behind them, never before them (the user, 2026-12-10: earth was seen under the bridge) */
  underpass(T) {
    const X = T.cross;
    if (!X || X.lo === undefined) return;
    const { N, ds } = T,
      V = this.v,
      H = this.half,
      Lw = Math.ceil(((T.w[X.up] / 2 + 1.6 + 8) / Math.max(0.6, Math.sin(X.ang)) + 6) / ds);
    for (let k = -Lw; k <= Lw; k++) {
      const i = (((X.lo + k) % N) + N) % N,
        out = T.w[i] / 2 + Math.max(T.runL[i], T.runR[i]) + WALL_OUT + 5,
        ci = Math.round((T.x[i] + H) / MAP_CELL),
        cj = Math.round((T.z[i] + H) / MAP_CELL),
        rc = Math.ceil(out / MAP_CELL) + 1;
      for (let j = Math.max(0, cj - rc); j <= Math.min(V - 1, cj + rc); j++)
        for (let q = Math.max(0, ci - rc); q <= Math.min(V - 1, ci + rc); q++) {
          const dx = -H + q * MAP_CELL - T.x[i],
            dz = -H + j * MAP_CELL - T.z[i],
            o = dz * T.tx[i] - dx * T.tz[i];
          if (Math.abs(dx * T.tx[i] + dz * T.tz[i]) > ds || Math.abs(o) > out) continue;
          const y = this.road(T, i, clamp(o, -T.w[i] / 2, T.w[i] / 2)) - BED - 0.05,
            c = j * V + q;
          this.h[c] = Math.min(this.h[c], y);
        }
    }
  },
  /* is sample i on an eight's bridge (the land is not shaped by it: under it lies the other road) */
  deck(T, i, more = 0) {
    const X = T.cross;
    if (!X || X.up === undefined) return false;
    const d = Math.abs(i - X.up);
    return Math.min(d, T.N - d) * T.ds < X.half + more;
  },
  /* the height of the asphalt o m to the right of sample i */
  road: (T, i, o) => {
    const r = T.w[i] / 2 + 2 + (T.steep ? Math.abs(T.steep[i]) * 25 : 0);
    return T.y[i] - T.bank[i] * clamp(o, -r, r) - Math.abs(o) * 0.006;
  }, // past a steeply banked corner's edge the land goes on in its plane (its paint lies flat on it: a crease beside the edge showed through as teeth)
  /* o: what the event adds to the land — camp: the fans' campsites of a long race */
  build(T, p, o = {}) {
    this.seed = p.seed;
    this.seat(T, p);
    const V = this.v,
      M = V * V,
      { N, ds } = T,
      H = this.half,
      h = (this.h = new Float32Array(M));
    // the soft part: how far the track's heights are from the land's, spread wide on a coarse grid
    const G = 32,
      gn = (this.gn = Math.ceil((2 * H) / G) + 2),
      off = new Float32Array(gn * gn),
      dist = (this.dist = new Float32Array(gn * gn)),
      st = Math.max(1, Math.round(18 / ds)),
      P = [];
    for (let i = 0; i < N; i += st) P.push([T.x[i], T.z[i], T.y[i] - this.natural(T.x[i], T.z[i])]);
    for (let j = 0, k = 0; j < gn; j++)
      for (let i = 0; i < gn; i++, k++) {
        const x = -H + i * G,
          z = -H + j * G;
        let a = 0,
          b = 0,
          dm = 1e9;
        for (const q of P) {
          const d = (q[0] - x) ** 2 + (q[1] - z) ** 2,
            w = 1 / ((d + 500) * (d + 500));
          a += q[2] * w;
          b += w;
          if (d < dm) dm = d;
        }
        dist[k] = Math.sqrt(dm);
        off[k] = (a / b) * smoothstep(420, 70, dist[k]);
      }
    for (let j = 0, k = 0; j < V; j++)
      for (let i = 0; i < V; i++, k++) {
        const x = -H + i * MAP_CELL,
          z = -H + j * MAP_CELL,
          gx = (i * MAP_CELL) / G,
          gz = (j * MAP_CELL) / G,
          a = Math.floor(gx),
          b = Math.floor(gz),
          u = gx - a,
          w = gz - b,
          q = b * gn + a;
        const D = lerp(lerp(dist[q], dist[q + 1], u), lerp(dist[q + gn], dist[q + gn + 1], u), w);
        h[k] =
          this.natural(x, z) +
          lerp(lerp(off[q], off[q + 1], u), lerp(off[q + gn], off[q + gn + 1], u), w) +
          this.knolls(x, z) * smoothstep(22, 210, D);
      }
    this.waters(T, p, this.B);
    // what the track asks of the land beside it. Right by the road: its nearest sample, exactly; further out the mean of all
    // samples about, the near ones counting most — so there is no step where another part of the track becomes the nearest
    const R = 96,
      rc = Math.ceil(R / MAP_CELL),
      d1 = new Float32Array(M).fill(1e9),
      n1 = new Int32Array(M).fill(-1),
      sy = new Float64Array(M),
      sw = new Float64Array(M),
      SLAB = 8;
    let room = new Float32Array(M).fill(-60),
      gO = new Float32Array(M).fill(-12),
      tO = new Float32Array(M).fill(-12); // run-off, gravel and asphalt: a union of slabs across the track, one a sample
    for (let i = 0; i < N; i++) {
      if (this.deck(T, i)) continue; /* an eight's bridge: the land under it is the other road's */
      const X = T.x[i],
        Z = T.z[i],
        tx = T.tx[i],
        tz = T.tz[i],
        hw = T.w[i] / 2,
        bk = T.bank[i],
        Y = T.y[i],
        ci = Math.round((X + H) / MAP_CELL),
        cj = Math.round((Z + H) / MAP_CELL);
      for (let j = Math.max(0, cj - rc); j <= Math.min(V - 1, cj + rc); j++)
        for (let q = Math.max(0, ci - rc); q <= Math.min(V - 1, ci + rc); q++) {
          const k = j * V + q,
            dx = -H + q * MAP_CELL - X,
            dz = -H + j * MAP_CELL - Z,
            d = dx * dx + dz * dz;
          if (d > R * R) continue;
          const o = dz * tx - dx * tz,
            w = 1 / ((d + 30) * (d + 30) * (d + 30)),
            rb = hw + 2 + (T.steep ? Math.abs(T.steep[i]) * 25 : 0);
          sw[k] += w;
          sy[k] += w * (Y - bk * clamp(o, -rb, rb));
          if (d < d1[k]) {
            d1[k] = d;
            n1[k] = i;
          }
          if (Math.abs(dx * tx + dz * tz) < SLAB) {
            const e = hw - Math.abs(o),
              r = o > 0;
            room[k] = Math.max(room[k], e + (r ? T.runR[i] : T.runL[i]));
            gO[k] = Math.max(gO[k], e + (r ? T.trapR[i] : T.trapL[i]));
            tO[k] = Math.max(tO[k], e + (r ? T.tarR[i] : T.tarL[i]));
          }
        }
    }
    // the escape roads (TRACKGEN.escapes): asphalt, no gravel over it, room for the barrier 6 m beyond its edges, nothing standing on it
    // and run-off between it and the track, so no barrier stands between them (the user)
    for (const e of T.esc || []) {
      const hw = e.w / 2,
        rc2 = Math.ceil((hw + 12) / MAP_CELL),
        span = (e.i1 - e.i0 + N) % N;
      for (let q = 0; q < e.x.length; q++) {
        const ci = Math.round((e.x[q] + H) / MAP_CELL),
          cj = Math.round((e.z[q] + H) / MAP_CELL);
        let nb = e.i0,
          nd = 1e9;
        for (let k = -20; k <= span + 20; k++) {
          const i = (e.i0 + k + N) % N,
            d = (T.x[i] - e.x[q]) ** 2 + (T.z[i] - e.z[q]) ** 2;
          if (d < nd) {
            nd = d;
            nb = i;
          }
        }
        const L = Math.sqrt(nd);
        for (let t = 0; t <= L; t += MAP_CELL / 2) {
          const x = e.x[q] + ((T.x[nb] - e.x[q]) * t) / (L || 1),
            z = e.z[q] + ((T.z[nb] - e.z[q]) * t) / (L || 1),
            ii = Math.round((x + H) / MAP_CELL),
            jj = Math.round((z + H) / MAP_CELL);
          for (let j = Math.max(0, jj - 1); j <= Math.min(V - 1, jj + 1); j++)
            for (let i = Math.max(0, ii - 1); i <= Math.min(V - 1, ii + 1); i++) {
              const k = j * V + i;
              room[k] = Math.max(room[k], 4 - Math.hypot(-H + i * MAP_CELL - x, -H + j * MAP_CELL - z));
            }
        }
        for (let j = Math.max(0, cj - rc2); j <= Math.min(V - 1, cj + rc2); j++)
          for (let i = Math.max(0, ci - rc2); i <= Math.min(V - 1, ci + rc2); i++) {
            const k = j * V + i,
              ed = hw - Math.hypot(-H + i * MAP_CELL - e.x[q], -H + j * MAP_CELL - e.z[q]);
            room[k] = Math.max(room[k], ed + 6);
            tO[k] = Math.max(tO[k], ed - 0.5);
            if (ed > -2.5) gO[k] = Math.min(gO[k], -12);
          }
      }
    }
    room = this.soften(room, 2);
    gO = this.soften(gO, 1);
    tO = this.soften(tO, 2);
    this.room = room;
    this.near = n1;
    const E = (this.edge = new Float32Array(M).fill(60)),
      trap = (this.trap = new Float32Array(M).fill(-6)),
      tar = (this.tar = new Float32Array(M).fill(-6));
    for (let j = 0, k = 0; j < V; j++)
      for (let i = 0; i < V; i++, k++) {
        const n = n1[k];
        if (n < 0) continue;
        const dx = -H + i * MAP_CELL - T.x[n],
          dz = -H + j * MAP_CELL - T.z[n],
          o = dz * T.tx[n] - dx * T.tz[n],
          al = dx * T.tx[n] + dz * T.tz[n],
          m = (n + (al > 0 ? 1 : N - 1)) % N,
          e = Math.max(Math.abs(o), Math.hypot(dx, dz) - ds) - T.w[n] / 2;
        const bq = T.steep ? Math.abs(T.steep[n]) : 0,
          y =
            lerp(
              lerp(this.road(T, n, o), this.road(T, m, o), clamp(Math.abs(al) / ds, 0, 1)),
              sy[k] / sw[k] - 0.05,
              smoothstep(2 + 28 * bq, 16 + 55 * bq, e)
            ) - BED,
          fall = clamp(Math.abs(h[k] - y) * 2.8, 12, 52);
        // (beside a steeply banked corner the land keeps the road's edge further out, then goes to its own height over longer: on a steep fall at
        // its edge the run-off's paint, laid on it, showed the ground's creases through it as teeth)
        h[k] = lerp(h[k], y, e < 2.5 ? 1 : smoothstep(-fall, 0, room[k]));
        E[k] = Math.min(60, e);
        trap[k] = Math.max(-6, Math.min(e - 4.5, gO[k] + 2.6));
        tar[k] = Math.max(-6, Math.min(e + 2, gO[k] > tO[k] ? -6 : tO[k]));
      }
    this.underpass(T);
    this.venue(T, p);
    this.relief();
    this.masks(p);
    this.fair(T, p);
    this.camping(T, p, o);
    this.parking(T, p);
    this.service(T, p);
    this.city = null;
    this.cd = null;
    this.piers = this.boats = this.mole = [];
    this.blocks = this.farBlocks = new Float32Array(0);
    if (this.B.city) this.plan(T, p);
    else {
      this.settle(T, p, this.B);
      this.clearings();
      this.fields(p, this.B);
    }
    this.plant(p);
  },
  /* a field's corners rounded: n passes of a 3 × 3 mean */
  soften(a, n) {
    const V = this.v;
    for (; n > 0; n--) {
      const b = Float32Array.from(a);
      for (let j = 1; j < V - 1; j++)
        for (let i = 1, k = j * V + 1; i < V - 1; i++, k++)
          b[k] =
            (a[k] * 2 +
              a[k - 1] +
              a[k + 1] +
              a[k - V] +
              a[k + V] +
              (a[k - V - 1] + a[k - V + 1] + a[k + V - 1] + a[k + V + 1]) * 0.5) /
            8;
      a = b;
    }
    return a;
  },
  /* hollow (0) … ridge (1): how high a place lies against what is round it, 60 m and 180 m about */
  relief() {
    const V = this.v,
      h = this.h,
      r = (this.rise = new Float32Array(V * V)),
      st = 4,
      n = Math.ceil(V / st) + 1,
      c = new Float32Array(n * n),
      at = (i, j) => h[clamp(j, 0, V - 1) * V + clamp(i, 0, V - 1)];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        let s = 0;
        for (const R of [15, 45]) {
          let a = 0;
          for (let q = 0; q < 8; q++)
            a += at(i * st + Math.round(Math.cos((q / 8) * TAU) * R), j * st + Math.round(Math.sin((q / 8) * TAU) * R));
          s += (at(i * st, j * st) - a / 8) / R;
        }
        c[j * n + i] = s;
      }
    for (let j = 0, k = 0; j < V; j++)
      for (let i = 0; i < V; i++, k++) {
        const a = Math.floor(i / st),
          b = Math.floor(j / st),
          u = i / st - a,
          w = j / st - b,
          q = b * n + a;
        r[k] = clamp(0.5 + 3.2 * lerp(lerp(c[q], c[q + 1], u), lerp(c[q + n], c[q + n + 1], u), w), 0, 1);
      }
  },
  wood(x, z) {
    const s = this.s,
      wx = x + (vnoise(x / 170, z / 170, s + 20) - 0.5) * 90,
      wz = z + (vnoise(x / 170, z / 170, s + 21) - 0.5) * 90;
    return (
      vnoise(wx / 310, wz / 310, s + 22) * 0.58 +
      vnoise(wx / 120, wz / 120, s + 23) * 0.3 +
      vnoise(x / 42, z / 42, s + 24) * 0.12
    );
  },
  woodAt(x, z) {
    return smoothstep(this.ft - 0.014, this.ft + 0.02, this.wood(x, z));
  },
  /* woods, which trees, dry grass */
  masks(p) {
    const V = this.v,
      M = V * V,
      H = this.half,
      s = this.s,
      B = this.B,
      rng = mulberry32(p.seed ^ 0x7ee5),
      f = (this.forest = new Float32Array(M)),
      c = (this.conifer = new Float32Array(M)),
      d = (this.dry = new Float32Array(M)),
      share = (this.share = lerp(B.share[0], B.share[1], rng())),
      up = (this.up = lerp(B.up[0], B.up[1], rng()));
    for (let j = 0, k = 0; j < V; j++)
      for (let i = 0; i < V; i++, k++) {
        const x = -H + i * MAP_CELL,
          z = -H + j * MAP_CELL;
        f[k] = this.wood(x, z);
        c[k] = vnoise(x / 260, z / 260, s + 25) * 0.75 + vnoise(x / 60, z / 60, s + 27) * 0.25;
        d[k] = vnoise(x / 230, z / 230, s + 26);
      }
    const q = [];
    for (let k = 0; k < M; k += 41) q.push(f[k]);
    q.sort((a, b) => a - b);
    const t = (this.ft = q[Math.floor(q.length * (1 - share))]); // the threshold that gives this map its share of woods
    for (let k = 0; k < M; k++) {
      f[k] = smoothstep(t - 0.014, t + 0.02, f[k]);
      c[k] = smoothstep(up - 0.05, up + 0.05, c[k]);
      d[k] = smoothstep(0.48, 0.76, d[k]);
    }
  },
  /* no woods where a village stands */
  clearings() {
    const V = this.v,
      H = this.half;
    for (const t of this.towns) {
      const R = t.R * 1.15,
        e = Math.ceil(R / MAP_CELL),
        ci = Math.round((t.x + H) / MAP_CELL),
        cj = Math.round((t.z + H) / MAP_CELL);
      for (let j = Math.max(0, cj - e); j <= Math.min(V - 1, cj + e); j++)
        for (let i = Math.max(0, ci - e); i <= Math.min(V - 1, ci + e); i++)
          this.forest[j * V + i] *= smoothstep(
            R * 0.72,
            R,
            Math.hypot(-H + i * MAP_CELL - t.x, -H + j * MAP_CELL - t.z)
          );
    }
  },
  /* where the trees stand: x, z, kind (the biome's veg: 0 main, 1 second, 2 bush, 3 lone), size 0..1, turn 0..1 */
  plant(p) {
    const H = this.half,
      B = this.B,
      rng = mulberry32(p.seed ^ 0x7ee6),
      f = this.forest,
      c = this.conifer,
      SP = clamp(Math.sqrt((4 * H * H * Math.max(0.12, this.share)) / 66000), 6, 9.5),
      out = [];
    for (let z = -H + SP / 2; z < H; z += SP)
      for (let x = -H + SP / 2; x < H; x += SP) {
        const px = x + (rng() - 0.5) * SP * 0.95,
          pz = z + (rng() - 0.5) * SP * 0.95,
          a = rng(),
          b = rng(),
          e = rng(),
          g = rng(),
          F = this.sample(f, px, pz),
          D = this.sample(this.edge, px, pz);
        if (D < 12 || this.sample(this.room, px, pz) > -8) continue; // nothing grows on the track, its run-off or the paddock, nor where the floodlights stand
        if (this.sea && this.sea.quay) {
          const t = this.offshore(px, pz);
          if (t > -24) {
            if (t < -12 && a < 0.05) out.push(px, pz, 3, e, g);
            continue;
          }
        } // palms on the waterfront
        if (this.wet(px, pz) || this.sample(this.lane, px, pz) > -2.4) continue;
        const hs = this.built.get(Math.floor(px / 24) + ',' + Math.floor(pz / 24));
        if (hs && hs.some(q => Math.hypot(q[0] - px, q[1] - pz) < q[2] + 2.5)) continue;
        if (this.city && (this.cd ? this.sample(this.cd, px, pz) > -1.5 : this.sample(this.farm, px, pz) > 0.3)) {
          if (this.cityTree(px, pz, a)) out.push(px, pz, b < 0.85 ? 0 : 1, e * 0.45, g);
          continue;
        } // the city's (by its edge as drawn: the road round the track keeps its trees on its pavements)
        if (this.sample(this.farm, px, pz) > 0.4) {
          // fields: only hedges and a few trees along the edges of some
          const q = this.fieldAt(px, pz);
          if (
            q.e < SP * 0.5 &&
            (q.col ? (((q.c * 0.37) % 1) + 1) % 1 > 0.42 : (((q.r * 0.53 + q.c * 0.29) % 1) + 1) % 1 > 0.55) &&
            a < 0.82
          )
            out.push(px, pz, b < 0.8 ? 2 : b < 0.93 ? 0 : 3, e, g);
          continue;
        }
        const con = this.sample(c, px, pz);
        let kind;
        if (a < F * 0.93) kind = con > 0.5 ? (b < 0.9 ? 1 : 0) : b < 0.07 ? 1 : 0;
        else if (F > 0.04 && F < 0.9 && a < 0.2 + F * 0.5) kind = 2;
        else if (a > 1 - B.lone) kind = b < 0.5 ? 2 : 3;
        else continue;
        out.push(px, pz, kind, e, g);
      }
    this.trees = Float32Array.from(out);
  },
  sample(a, x, z) {
    const V = this.v,
      gx = clamp((x + this.half) / MAP_CELL, 0, this.n - 1e-3),
      gz = clamp((z + this.half) / MAP_CELL, 0, this.n - 1e-3),
      i = Math.floor(gx),
      j = Math.floor(gz),
      u = gx - i,
      w = gz - j,
      k = j * V + i;
    return lerp(lerp(a[k], a[k + 1], u), lerp(a[k + V], a[k + V + 1], u), w);
  },
};
/* the ground's height: exactly the mesh's triangles (each quad split along b-c: a b / c d), so nothing floats or sinks */
function groundH(x, z) {
  const V = MAP.v,
    H = MAP.h,
    gx = clamp((x + MAP.half) / MAP_CELL, 0, MAP.n - 1e-3),
    gz = clamp((z + MAP.half) / MAP_CELL, 0, MAP.n - 1e-3),
    i = Math.floor(gx),
    j = Math.floor(gz),
    u = gx - i,
    v = gz - j,
    k = j * V + i;
  const a = H[k],
    b = H[k + 1],
    c = H[k + V],
    d = H[k + V + 1];
  return u + v < 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
}
