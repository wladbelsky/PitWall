'use strict';
/* ===== A city round the circuit =====
   Pure, adds to MAP. The track runs through a park; everything outside the loop is streets and blocks, on past the map's
   edge. The street grid is a formula (`CITY.grid`), a little bent, laid along the main straight; the ground's shader works
   out the same one (js/terrain.js), so streets are sharp and reach the horizon. Low old blocks by the track, towers round
   a centre that stands behind it. A building: [x, z, turn, width, depth, height, a random number, kind (CITY_KIND)].    */
const CITY = { W: 98, H: 70, st: 5.2, av: 8.6, walk: 3.2, ring: 7, bend: 24, l1: 310, l2: 370, reach: 1250 }; // m: a block; half a street, half an avenue (every fourth); a pavement; the road round the track; how far streets wander; how far past the map it goes
const CITY_KIND = { roofed: 0, flat: 1, office: 2, glass: 3, round: 4, mast: 5, villa: 6, church: 7 };
Object.assign(MAP, {
  city: null,
  cd: null,
  blocks: new Float32Array(0),
  farBlocks: new Float32Array(0),
  /* world → metres on the street grid, and back */
  toGrid(x, z) {
    const C = this.city,
      X = x + CITY.bend * Math.sin(z / CITY.l1 + C.a),
      Z = z + CITY.bend * Math.sin(x / CITY.l2 + C.b);
    return [X * C.c + Z * C.s, Z * C.c - X * C.s];
  },
  fromGrid(p, q) {
    const C = this.city,
      X = p * C.c - q * C.s,
      Z = p * C.s + q * C.c;
    let x = X,
      z = Z;
    for (let i = 0; i < 6; i++) {
      const nx = X - CITY.bend * Math.sin(z / CITY.l1 + C.a);
      z = Z - CITY.bend * Math.sin(x / CITY.l2 + C.b);
      x = nx;
    }
    return [x, z];
  },
  wide: i => (((i % 4) + 4) % 4 === 0 ? CITY.av : CITY.st),
  /* m inside a street's edge (negative: off it): the grid's, which ends at the road round the track, and that road (`cd`) */
  street(x, z) {
    const [p, q] = this.toGrid(x, z),
      i = Math.round(p / CITY.W),
      j = Math.round(q / CITY.H),
      g = Math.max(this.wide(i) - Math.abs(p - i * CITY.W), CITY.st - Math.abs(q - j * CITY.H));
    if (!this.cd) return g;
    const c = this.sample(this.cd, x, z),
      W = CITY.walk;
    return Math.max(c > W + CITY.ring ? g : -99, Math.min(c - W, W + CITY.ring - c));
  },
  /* signed metres from where `f` crosses `iso` (inside +, ±99 at the most): the crossings found between neighbouring cells to a fraction of one, the
     nearest carried over the grid in four passes (vector propagation) — exact enough for lines drawn along it */
  sdf(f, iso) {
    const V = this.v,
      N = V * V,
      C = MAP_CELL,
      H = this.half,
      px = new Float32Array(N),
      pz = new Float32Array(N),
      d = new Float32Array(N).fill(1e9);
    const seed = (k, x, z) => {
      const e = Math.hypot(x - (-H + (k % V) * C), z - (-H + ((k / V) | 0) * C));
      if (e < d[k]) {
        d[k] = e;
        px[k] = x;
        pz[k] = z;
      }
    };
    for (let j = 0; j < V; j++)
      for (let i = 0; i < V; i++) {
        const k = j * V + i,
          a = f[k] - iso;
        if (i + 1 < V) {
          const b = f[k + 1] - iso;
          if (a < 0 !== b < 0) {
            const t = a / (a - b),
              x = -H + (i + t) * C,
              z = -H + j * C;
            seed(k, x, z);
            seed(k + 1, x, z);
          }
        }
        if (j + 1 < V) {
          const b = f[k + V] - iso;
          if (a < 0 !== b < 0) {
            const t = a / (a - b),
              x = -H + i * C,
              z = -H + (j + t) * C;
            seed(k, x, z);
            seed(k + V, x, z);
          }
        }
      }
    const pass = (j0, dj, i0, di, nb) => {
      for (let j = j0; j >= 0 && j < V; j += dj)
        for (let i = i0; i >= 0 && i < V; i += di) {
          const k = j * V + i,
            X = -H + i * C,
            Z = -H + j * C;
          for (const [a, b] of nb) {
            const u = i + a,
              w = j + b;
            if (u < 0 || w < 0 || u >= V || w >= V) continue;
            const q = w * V + u;
            if (d[q] > 120) continue;
            const e = Math.hypot(px[q] - X, pz[q] - Z);
            if (e < d[k]) {
              d[k] = e;
              px[k] = px[q];
              pz[k] = pz[q];
            }
          }
        }
    };
    pass(0, 1, 0, 1, [
      [-1, 0],
      [-1, -1],
      [0, -1],
      [1, -1],
    ]);
    pass(V - 1, -1, V - 1, -1, [
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
    ]);
    pass(0, 1, V - 1, -1, [
      [1, 0],
      [1, -1],
      [0, -1],
      [-1, -1],
    ]);
    pass(V - 1, -1, 0, 1, [
      [-1, 0],
      [-1, 1],
      [0, 1],
      [1, 1],
    ]);
    for (let k = 0; k < N; k++) d[k] = (f[k] >= iso ? 1 : -1) * Math.min(d[k], 99);
    return d;
  },
  /* how high the centre is: 0 the outskirts … 1 the towers */
  core(x, z) {
    const C = this.city;
    return Math.max(
      Math.exp(-(((x - C.x) ** 2 + (z - C.z) ** 2) / C.r ** 2)),
      0.62 * Math.exp(-(((x - C.x2) ** 2 + (z - C.z2) ** 2) / (C.r * 0.62) ** 2))
    );
  },
  urban(x, z) {
    return smoothstep(
      this.half + CITY.reach + 160,
      this.half + CITY.reach - 160,
      Math.hypot(x, z) * 0.86 + gnoise(x / 400, z / 400, this.s + 50) * 260
    );
  },
  plan(T, p) {
    const rng = mulberry32(p.seed ^ 0xc17e),
      V = this.v,
      H = this.half,
      M = V * V,
      B = this.B,
      t = Math.atan2(T.tz[0], T.tx[0]),
      d0 = rng() * TAU,
      d = this.sea ? this.sea.a + Math.PI + (d0 / TAU - 0.5) * 0.9 : d0,
      e = d + lerp(0.7, 1.3, rng()) * (rng() < 0.5 ? -1 : 1);
    // the centre stands well off the track, the camera looks at it over the circuit
    const far = a => {
        let m = 0;
        for (let i = 0; i < T.N; i += 8) m = Math.max(m, T.x[i] * Math.cos(a) + T.z[i] * Math.sin(a));
        return m;
      },
      D = far(d) + lerp(330, 430, rng()),
      E = far(e) + lerp(260, 420, rng());
    this.city = {
      t,
      c: Math.cos(t),
      s: Math.sin(t),
      a: rng() * TAU,
      b: rng() * TAU,
      dir: d,
      x: Math.cos(d) * D,
      z: Math.sin(d) * D,
      x2: Math.cos(e) * E,
      z2: Math.sin(e) * E,
      r: lerp(330, 430, rng()),
    };
    if (this.sea && this.sea.quay) {
      const S = this.sea,
        k = (rng() < 0.5 ? -1 : 1) * lerp(0.5, 0.66, rng()) * H,
        t = S.at - 120;
      this.city.x2 = S.c * t - S.s * k;
      this.city.z2 = S.s * t + S.c * k;
    } // the second lot of towers stands on the waterfront
    // what lies outside the loop (the run-off all round is the wall), and how far from it
    const out = (this.out = new Uint8Array(M)),
      st = [0];
    out[0] = 1;
    while (st.length) {
      const k = st.pop(),
        i = k % V,
        j = (k / V) | 0;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const u = i + a,
          w = j + b,
          q = w * V + u;
        if (u >= 0 && w >= 0 && u < V && w < V && !out[q] && this.room[q] < -3) {
          out[q] = 1;
          st.push(q);
        }
      }
    }
    // no city inside the track (the user: it looks strange), nor in a pocket the track goes most of the way round: that is park
    const cov = this.embrace(T);
    for (let j = 0, k = 0; j < V; j++)
      for (let i = 0; i < V; i++, k++) if (out[k] && cov(-H + i * MAP_CELL, -H + j * MAP_CELL) > 0.7) out[k] = 0;
    const f = (this.farm = new Float32Array(M)),
      gap = B.street ? 6 : 15;
    for (let j = 0, k = 0; j < V; j++)
      for (let i = 0; i < V; i++, k++) {
        f[k] =
          out[k] && !this.wet(-H + i * MAP_CELL, -H + j * MAP_CELL, 1)
            ? clamp(0.5 + (-this.room[k] - gap) / (gap * 0.8), 0, 1) *
              (this.sea ? smoothstep(-19, -27, this.offshore(-H + i * MAP_CELL, -H + j * MAP_CELL)) : 1)
            : 0;
        this.forest[k] *= 1 - f[k];
      }
    /* the road round the track (the user, 2026-12-07: the streets ended cut off at the park, nowhere): metres into the city from its edge — a pavement,
       7 m of road, a pavement, and the grid's streets end at it, T-junctions; the houses keep past it. The ground's shader draws it (TERRAIN, `cd` in its
       mask), the lamps light it (`street`) */
    // its edge made smooth: the mask blurred over ~12 m, then what juts out or stands apart under 40 m across taken off, and dents under 24 m filled (it
    // bulged round every stand and car park, and left islands of road on the waterfront)
    const fb = Float32Array.from(f);
    for (let n = 0; n < 2; n++)
      for (const [st, len, cnt] of [
        [1, V, V],
        [V, 1, V],
      ])
        for (let a = 0; a < cnt; a++) {
          const o = a * len,
            row = new Float32Array(V);
          for (let b = 0; b < V; b++) row[b] = fb[o + b * st];
          for (let b = 0; b < V; b++) {
            let sum = 0,
              m = 0;
            for (let e = -2; e <= 2; e++) {
              const u = b + e;
              if (u >= 0 && u < V) {
                sum += row[u];
                m++;
              }
            }
            fb[o + b * st] = sum / m;
          }
        }
    let cd = this.sdf(fb, 0.5);
    cd = this.sdf(cd, 20);
    for (let k = 0; k < M; k++) cd[k] += 20;
    cd = this.sdf(cd, -12);
    for (let k = 0; k < M; k++) cd[k] -= 12;
    this.cd = cd;
    this.lanes = [];
    this.towns = [];
    this.houses = new Float32Array(0);
    this.built = new Map();
    this.fld = { c: 1, s: 0 };
    this.paths(rng);
    this.laneMap();
    this.harbour(T, rng);
    if (B.street && this.sea)
      for (let j = 0, k = 0; j < V; j++)
        for (let i = 0; i < V; i++, k++)
          this.lane[k] = Math.max(this.lane[k], Math.min(8, this.offshore(-H + i * MAP_CELL, -H + j * MAP_CELL) + 27)); // the waterfront is paved
    const near = [],
      past = [],
      R = H + CITY.reach,
      n = Math.ceil((R * 1.9) / CITY.H);
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) {
        const [x, z] = this.fromGrid((i + 0.5) * CITY.W, (j + 0.5) * CITY.H),
          m = Math.max(Math.abs(x), Math.abs(z));
        if (m > R * 1.3) continue;
        if (m < H - 70) this.block(near, i, j, rng);
        else if (m > H + 30 && this.urban(x, z) > 0.5 && this.buildable(x, z)) this.block(past, i, j, rng, true);
        else rng();
      }
    this.blocks = Float32Array.from(near);
    this.farBlocks = Float32Array.from(past);
  },
  /* past the map: dry land, and not a mountain's side */
  buildable(x, z) {
    const y = (a, b) => this.shore(a, b, this.natural(a, b) + this.knolls(a, b)),
      h = y(x, z);
    return (
      !(this.sea && h < this.sea.y + 2) &&
      h < this.lowY + 125 &&
      Math.hypot(y(x + 30, z) - h, y(x, z + 30) - h) / 30 < 0.36
    );
  },
  /* how much of the way round a place the track goes: 1 inside the loop, about a half beside a straight */
  embrace(T) {
    const G = 32,
      n = Math.ceil((2 * this.half) / G) + 1,
      g = new Float32Array(n * n),
      B = 48,
      st = 5,
      N = T.N;
    for (let j = 0, k = 0; j < n; j++)
      for (let i = 0; i < n; i++, k++) {
        const x = -this.half + i * G,
          z = -this.half + j * G,
          on = new Uint8Array(B);
        let p = -1,
          c = 0;
        for (let s = 0; s <= N + st; s += st) {
          const q = s % N,
            b = Math.floor((Math.atan2(T.z[q] - z, T.x[q] - x) / TAU + 0.5) * B) % B;
          if (p >= 0) {
            const d = ((b - p + B * 1.5) % B) - B / 2,
              m = Math.abs(d),
              w = Math.sign(d);
            for (let e = 0; e <= m; e++) on[(p + w * e + B) % B] = 1;
          }
          p = b;
        }
        for (const v of on) c += v;
        g[k] = c / B;
      }
    return (x, z) => {
      const u = clamp((x + this.half) / G, 0, n - 1.001),
        w = clamp((z + this.half) / G, 0, n - 1.001),
        i = Math.floor(u),
        j = Math.floor(w),
        k = j * n + i;
      return lerp(lerp(g[k], g[k + 1], u - i), lerp(g[k + n], g[k + n + 1], u - i), w - j);
    };
  },
  /* a square left green */
  green: (i, j) => (((i * 0.7548777 + j * 0.5698403) % 1) + 1) % 1 < 0.065,
  /* one block: towers, offices, or houses shoulder to shoulder round a yard */
  block(out, i, j, rng, far) {
    if (this.green(i, j)) return;
    const p0 = i * CITY.W + this.wide(i) + CITY.walk,
      p1 = (i + 1) * CITY.W - this.wide(i + 1) - CITY.walk,
      q0 = j * CITY.H + CITY.st + CITY.walk,
      q1 = (j + 1) * CITY.H - CITY.st - CITY.walk,
      w = p1 - p0,
      d = q1 - q0,
      pm = (p0 + p1) / 2,
      qm = (q0 + q1) / 2,
      [cx, cz] = this.fromGrid(pm, qm),
      core = this.core(cx, cz) * Math.min(1, this.B.tall * 1.45),
      K = CITY_KIND,
      r = rng();
    const put = (p, q, bw, bd, h, kind, turn = 0) => {
      const [x, z] = this.fromGrid(p, q),
        [ax, az] = this.fromGrid(p + 4, q),
        a = Math.atan2(az - z, ax - x) + turn;
      if (!far) {
        let hi = -1e9,
          lo = 1e9;
        for (const [u, v] of [
          [0, 0],
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ]) {
          const X = x + (Math.cos(a) * u * bw - Math.sin(a) * v * bd) / 2,
            Z = z + (Math.sin(a) * u * bw + Math.cos(a) * v * bd) / 2;
          if (
            Math.max(Math.abs(X), Math.abs(Z)) > this.half - 6 ||
            this.sample(this.cd, X, Z) < 2 * CITY.walk + CITY.ring + 1 ||
            this.wet(X, Z, 1.2)
          )
            return;
          const y = this.sample(this.h, X, Z);
          hi = Math.max(hi, y);
          lo = Math.min(lo, y);
        }
        if (hi - lo > 8) return;
        h = Math.min(h, Math.max(7, 4 + (this.distAt(x, z) - 22) * 0.5));
        if (h < 9 && kind > 1) kind = K.flat; // nothing tall enough to hide the track
      }
      out.push(x, z, a, bw, bd, h, rng(), kind);
    };
    if (core > 0.3 && r < 0.35 + core) {
      // the centre: a low base, one or two towers on it
      put(pm, qm, w, d, lerp(7, 15, rng()), K.office);
      const two = rng() < 0.55,
        top = lerp(30, 168 * this.B.tall, core ** 1.5);
      for (const s of two ? [-1, 1] : [0]) {
        const h = top * lerp(0.5, 1.12, rng()),
          k = rng(),
          kind = k < 0.5 ? K.glass : k < 0.78 ? K.office : K.round,
          a = lerp(19, 30, rng()),
          b = kind === K.round ? a : lerp(19, Math.min(34, d), rng());
        put(pm + s * w * 0.26, qm, a, b, h, kind);
        if (h > 70 && kind !== K.round)
          put(pm + s * w * 0.26, qm, a * 0.68, b * 0.68, h * lerp(1.1, 1.22, rng()), kind);
        if (h > 130) put(pm + s * w * 0.26, qm, 1.6, 1.6, h * 1.42, K.mast);
      }
    } else if (core > 0.12 && r > 0.45) {
      const m = 2 + Math.floor(rng() * 2);
      for (let k = 0; k < m; k++)
        put(
          p0 + ((k + 0.5) * w) / m,
          qm,
          w / m - 9,
          d * lerp(0.8, 1, rng()),
          lerp(16, 34 + core * 60, rng()),
          rng() < 0.4 ? K.office : K.flat
        );
    } else if (rng() > this.B.old) {
      // a new quarter: hotels in slabs and bows, villas with gardens between them
      if (rng() < 0.4) {
        for (let a = 0; a < 4; a++)
          for (const s of [-1, 1])
            put(
              p0 + ((a + 0.5) * w) / 4,
              qm + s * d * 0.29,
              lerp(12, 16.5, rng()),
              lerp(10, 14, rng()),
              lerp(5, 10, rng()),
              rng() < 0.5 ? K.villa : K.flat
            );
      } else {
        const h = lerp(15, 44, rng()),
          g = rng();
        put(pm, q0 + 8, w * lerp(0.7, 1, rng()), 13, h, g < 0.3 ? K.glass : g < 0.62 ? K.office : K.flat);
        if (rng() < 0.3) put(p1 - 12, q1 - 12, 21, 21, h * 1.25, K.round);
        if (rng() < 0.6) put(rng() < 0.5 ? p0 + 8 : p1 - 8, qm + 6, 13, d - 22, h * lerp(0.6, 1, rng()), K.flat);
      }
    } else if (r > 0.83) {
      // houses on their own, gardens round them
      const m = 4;
      for (let a = 0; a < m; a++)
        for (const s of [-1, 1])
          if (rng() < 0.9)
            put(
              p0 + ((a + lerp(0.42, 0.58, rng())) * w) / m,
              qm + s * d * 0.26,
              lerp(8.5, 13, rng()),
              lerp(8, 11, rng()),
              lerp(4.5, 8.5, rng()),
              K.villa,
              rng() < 0.4 ? Math.PI / 2 : 0
            );
    } else if (r > 0.805) put(pm, qm, 15, 34, lerp(10, 14, rng()), K.church, rng() < 0.5 ? Math.PI / 2 : 0);
    else if (far) {
      const h = lerp(9, 20, rng()),
        m = 2 + Math.floor(rng() * 2);
      for (const q of [q0 + 6.5, q1 - 6.5])
        for (let k = 0; k < m; k++)
          if (rng() < 0.93)
            put(p0 + ((k + 0.5) * w) / m, q, w / m, 13, h * lerp(0.7, 1.3, rng()), rng() < 0.7 ? K.roofed : K.flat);
      if (rng() < 0.06) put(pm, qm, 17, 17, lerp(30, 62, rng()), rng() < 0.5 ? K.flat : K.office);
    } else {
      // old blocks: lots side by side along both streets, closed at the ends
      const h0 = lerp(10, 19, rng()),
        dp = lerp(11.5, 14, rng());
      for (const s of [-1, 1])
        for (let p = p0; p < p1 - 5;) {
          let l = lerp(12, 23, rng());
          if (p1 - p - l < 10) l = p1 - p;
          put(
            p + l / 2,
            s < 0 ? q0 + dp / 2 : q1 - dp / 2,
            l,
            dp,
            h0 + Math.round(lerp(-1.4, 1.6, rng())) * 3,
            rng() < 0.84 ? K.roofed : K.flat
          );
          p += l;
        }
      for (const s of [-1, 1]) {
        const l = d - 2 * dp;
        if (l > 9 && rng() < 0.85)
          put(
            s < 0 ? p0 + dp / 2 : p1 - dp / 2,
            qm,
            l,
            dp,
            h0 + Math.round(lerp(-1, 1, rng())) * 3,
            K.roofed,
            Math.PI / 2
          );
      }
    }
  },
  /* a harbour before the quay nearest the track: pontoons with boats on both sides, the big ones along the wall, an arm of rock round it.
     piers: [x, z, turn, length]; boats: [x, z, turn, length, kind (0 sail, 1 motor, 2 a great yacht), a random number] */
  harbour(T, rng) {
    this.piers = [];
    this.boats = [];
    this.mole = [];
    const S = this.sea;
    if (!S || !S.quay) return;
    let m = -1e9,
      b = 0;
    for (let i = 0; i < T.N; i += 2) {
      const d = T.x[i] * S.c + T.z[i] * S.s;
      if (d > m) {
        m = d;
        b = i;
      }
    }
    const q0 = T.z[b] * S.c - T.x[b] * S.s,
      at = (t, q) => [S.c * (t + S.at) - S.s * q, S.s * (t + S.at) + S.c * q],
      deep = q => {
        for (let t = -45; t < 90; t += 2) if (this.sample(this.h, ...at(t, q)) < S.y - 1.2) return t;
        return null;
      },
      out = S.a,
      W = 5 + Math.floor(rng() * 3);
    for (let k = -W; k <= W; k++) {
      const q = q0 + k * 43,
        t0 = deep(q);
      if (t0 === null) continue;
      const L = lerp(74, 132, rng()) * (1 - (0.3 * Math.abs(k)) / W);
      this.piers.push([...at(t0 + L / 2, q), out, L]);
      for (const s of [-1, 1])
        for (let t = t0 + 9; t < t0 + L - 3;) {
          const big = rng(),
            l = big < 0.5 ? lerp(8, 12, rng()) : lerp(11, 17, rng()),
            w = l * 0.34 + 1.3;
          if (rng() < 0.9)
            this.boats.push([
              ...at(t + w / 2, q + s * (l / 2 + 2.1)),
              out + (s * Math.PI) / 2,
              l,
              big < 0.5 ? 0 : 1,
              rng(),
            ]);
          t += w;
        }
      if (Math.abs(k) < W && rng() < 0.62) {
        const l = lerp(24, 36, rng());
        this.boats.push([...at(t0 + 5.6, q + 21.5), out + Math.PI / 2, l * 0.95, 2, rng()]);
      } // along the wall, between two pontoons
    }
    for (const s of [-1, 1]) {
      const A = [];
      for (let u = 0; u <= 1.001; u += 0.05)
        A.push(
          at(
            lerp(2, 205, Math.sin((u * Math.PI) / 2)),
            q0 + s * lerp((W + 1.4) * 43, 34, 1 - Math.cos((u * Math.PI) / 2))
          )
        );
      this.mole.push(A);
    }
    for (let k = 0; k < 16; k++) {
      const sail = rng() < 0.45;
      this.boats.push([
        ...at(lerp(250, 360, rng()), q0 + (rng() - 0.5) * 900),
        rng() * TAU,
        sail ? lerp(12, 24, rng()) : lerp(26, 62, rng() ** 1.6),
        sail ? 0 : 2,
        rng(),
      ]);
    } // at anchor outside
  },
  /* walks through the park inside the loop */
  paths(rng) {
    const H = this.half,
      P = [],
      ok = (x, z) => !this.out[this.vert(x, z)] && this.sample(this.room, x, z) < -7 && !this.wet(x, z, 0.6);
    for (let t = 0; t < 1500 && P.length < 26; t++) {
      const x = (rng() * 2 - 1) * H,
        z = (rng() * 2 - 1) * H;
      if (ok(x, z) && !P.some(q => Math.hypot(q[0] - x, q[1] - z) < 95)) P.push([x, z]);
    }
    // joined to their neighbours, no two walks crossing, none leaving a place side by side with another
    const E = [],
      used = P.map(() => []),
      all = [];
    P.forEach((a, i) =>
      P.forEach((b, k) => {
        if (k > i) all.push([Math.hypot(a[0] - b[0], a[1] - b[1]), i, k]);
      })
    );
    all.sort((x, y) => x[0] - y[0]);
    for (const [l, i, k] of all) {
      const a = P[i],
        b = P[k],
        t = Math.atan2(b[1] - a[1], b[0] - a[0]),
        near = (u, v) => u.some(q => Math.abs(angleWrap(q - v)) < 0.85);
      if (
        l > 420 ||
        used[i].length > 3 ||
        used[k].length > 3 ||
        near(used[i], t) ||
        near(used[k], t + Math.PI) ||
        E.some(e => segHit(a, b, e[0], e[1]))
      )
        continue;
      const bow = (rng() - 0.5) * l * 0.42,
        nx = -(b[1] - a[1]) / l,
        nz = (b[0] - a[0]) / l,
        L = [];
      let good = true;
      for (let s = 0, n = Math.ceil(l / 9); s <= n; s++) {
        const u = s / n,
          o = Math.sin(u * Math.PI) * bow + Math.sin(u * TAU) * l * 0.05,
          q = [lerp(a[0], b[0], u) + nx * o, lerp(a[1], b[1], u) + nz * o];
        if (!ok(q[0], q[1])) {
          good = false;
          break;
        }
        L.push(q);
      }
      if (!good) continue;
      this.lanes.push(L);
      E.push([a, b]);
      used[i].push(t);
      used[k].push(t + Math.PI);
    }
  },
  vert(x, z) {
    const V = this.v;
    return (
      clamp(Math.round((z + this.half) / MAP_CELL), 0, V - 1) * V +
      clamp(Math.round((x + this.half) / MAP_CELL), 0, V - 1)
    );
  },
  /* does a tree stand here? along the pavements, in the yards' corners, thick in the green squares */
  cityTree(x, z, a) {
    const [p, q] = this.toGrid(x, z),
      i = Math.floor(p / CITY.W),
      j = Math.floor(q / CITY.H),
      s = this.street(x, z);
    if (this.green(i, j)) return s < -3.5 && a < 0.5;
    return s < -0.9 && s > -CITY.walk + 0.4
      ? a < 0.75
      : (this.cd ? this.sample(this.cd, x, z) > 2 * CITY.walk + CITY.ring + 2 : this.sample(this.farm, x, z) > 0.6) &&
          a < 0.1 &&
          s < -CITY.walk - 14;
  },
});
