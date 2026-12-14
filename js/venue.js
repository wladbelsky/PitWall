'use strict';
/* ===== What is built round the circuit: where everything stands =====
   Pure, adds to MAP (called from MAP.build before the woods, the villages and the city, which keep clear of it all through `room`).
   The pits lie along the start straight (T.pit, PIT: js/trackgen.js). Barriers follow the outline of the run-off, so they never
   cut through a track that comes close to itself. A stand, a screen…: x, z its front's middle; ux uz along it; vx vz away from the track. */
const WALL = { armco: 0, tyres: 1, block: 2, fence: 3 },
  WALL_DS = 3,
  WALL_OUT = 1.1; // kinds of barrier; m between its points; m it stands behind the run-off
const STAND = { tread: 0.82, rise: 0.44, front: 1.5, back: 2.2 };
Object.assign(MAP, {
  stands: [],
  walls: [],
  posts: [],
  spans: [],
  screens: [],
  marks: [],
  parks: [],
  svc: [],
  gates: [],
  wallRoom: null,
  venue(T, p) {
    const rng = mulberry32(p.seed ^ 0x57a4d);
    this.wallRoom = Float32Array.from(this.room);
    this.flyTake(T);
    this.stands = [];
    this.parks = [];
    this.pitPad(T);
    this.screens = [];
    this.spans = [];
    if (!p.base) this.seats(T, mulberry32(p.seed ^ 0x5ea75));
    this.trace(T);
    if (!p.base) this.bridges(T, rng);
    this.posted(T, rng);
    if (!p.base) this.boards(T, rng);
    else this.marks = [];
    this.arms(T);
    this.cams = [];
    if (!p.base) this.cameras(T);
    this.hq = [];
    if (p.base) this.plots(T, p); // the team's base: its buildings instead of stands
  },
  /* an eight's bridge and the ground under it taken (nothing stands there; the barriers, from the room before it, still run under it) */
  flyTake(T) {
    const X = T.cross;
    if (!X || X.up === undefined) return;
    const i = X.up,
      tx = T.tx[i],
      tz = T.tz[i],
      e = T.w[i] / 2 + 3;
    this.take(T.x[i] + tz * e, T.z[i] - tx * e, tx, tz, -tz, tx, 2 * X.half + 16, 2 * e, 0, false);
  },
  /* is sample i within m metres along the lap of an eight's crossing, on either way */
  xnear(T, i, m) {
    const X = T.cross;
    if (!X) return false;
    for (const c of X.i) {
      const d = Math.abs(i - c);
      if (Math.min(d, T.N - d) * T.ds < m) return true;
    }
    return false;
  },
  si: (T, s) => ((Math.round(s / T.ds) % T.N) + T.N) % T.N,
  run: (T, i, sg) => (sg > 0 ? T.runR[i] : T.runL[i]),
  /* m along the lap from the start line, the stretch before it negative */
  sAt: (T, i) => (i > T.N / 2 ? i - T.N : i) * T.ds,
  /* the land under the pits lies just below their asphalt */
  pitPad(T) {
    const P = T.pit,
      V = this.v,
      H = this.half,
      h = this.h;
    for (let k = 0; k < V * V; k++) {
      const n = this.near[k];
      if (n < 0) continue;
      const s = this.sAt(T, n);
      if (s < P.a0 - 12 || s > P.a1 + 12) continue;
      const dx = -H + (k % V) * MAP_CELL - T.x[n],
        dz = -H + ((k / V) | 0) * MAP_CELL - T.z[n],
        o = dz * T.tx[n] - dx * T.tz[n],
        d = o * P.side - T.w[n] / 2;
      if (d < 0.5) continue;
      const E = TRACKGEN.pitOut(T, s),
        w = smoothstep(E + 8, E + 2.5, d) * smoothstep(P.a0 - 12, P.a0 - 1, s) * smoothstep(P.a1 + 12, P.a1 + 1, s);
      h[k] = lerp(h[k], this.road(T, n, o) - BED - 0.22, w);
    }
  },

  /* ---- grandstands ---- */
  /* can a rectangle L along and D deep stand here? → the heights of the ground under it */
  clearFor(x, z, ux, uz, vx, vz, L, D, gap = 1.9, room = this.room) {
    let lo = 1e9,
      hi = -1e9,
      f = 0,
      m = 0;
    for (let u = -L / 2; u <= L / 2 + 0.01; u += L / Math.ceil(L / 6))
      for (let v = 0; v <= D + 0.01; v += D / Math.ceil(D / 5)) {
        const X = x + ux * u + vx * v,
          Z = z + uz * u + vz * v;
        if (
          Math.max(Math.abs(X), Math.abs(Z)) > this.half - 22 ||
          this.sample(room, X, Z) > -gap ||
          this.wet(X, Z, 0.9)
        )
          return null;
        const y = this.sample(this.h, X, Z);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
        if (v === 0) {
          f += y;
          m++;
        }
      }
    return { lo, hi, y: f / m };
  },
  /* the ground made level under it, and the place taken */
  take(x, z, ux, uz, vx, vz, L, D, y, level = true) {
    const V = this.v,
      H = this.half,
      R = Math.hypot(L / 2, D) + 18,
      ci = Math.round((x + H) / MAP_CELL),
      cj = Math.round((z + H) / MAP_CELL),
      e = Math.ceil(R / MAP_CELL);
    for (let j = Math.max(0, cj - e); j <= Math.min(V - 1, cj + e); j++)
      for (let i = Math.max(0, ci - e); i <= Math.min(V - 1, ci + e); i++) {
        const dx = -H + i * MAP_CELL - x,
          dz = -H + j * MAP_CELL - z,
          u = Math.abs(dx * ux + dz * uz) - L / 2,
          v = dx * vx + dz * vz,
          w = Math.max(-v, v - D),
          d = Math.hypot(Math.max(0, u), Math.max(0, w)),
          k = j * V + i;
        if (d > 16) continue;
        if (level) this.h[k] = lerp(this.h[k], y, smoothstep(14, 1.5, d) * smoothstep(-0.2, -3, this.wallRoom[k]));
        this.room[k] = Math.max(this.room[k], 2 - d);
      }
  },
  /* one block beside sample i, q m from its middle; it moves outwards until there is room. row: its neighbours do not push it (a row of blocks stands in line) */
  stand(T, i, sg, L, rows, o, q = 0, row = false) {
    const ux = T.tx[i],
      uz = T.tz[i],
      vx = -T.tz[i] * sg,
      vz = T.tx[i] * sg,
      D = rows * STAND.tread + STAND.back;
    q = Math.max(q, T.w[i] / 2 + this.run(T, i, sg) + 2.6);
    for (let t = 0; t < 16; t++, q += 1.6) {
      const x = T.x[i] + vx * q,
        z = T.z[i] + vz * q,
        g = this.clearFor(x, z, ux, uz, vx, vz, L, D, 1.9, row ? this.wallRoom : this.room);
      if (!g) continue;
      if (o === null) return q;
      if (g.hi - g.lo > 11 || Math.abs(g.y - T.y[i]) > 7) return null;
      const y = Math.max(g.y, T.y[i] - 2.5);
      this.take(x, z, ux, uz, vx, vz, L, D, y);
      const S = Object.assign({ x, z, ux, uz, vx, vz, L, rows, D, y, i, sg }, o);
      this.stands.push(S);
      return S;
    }
    return null;
  },
  seats(T, rng) {
    const P = T.pit,
      B = this.B,
      { ds } = T,
      big = lerp(0.35, 1, rng()),
      look = { roof: 1 + Math.floor(rng() * 3), hue: rng() }; // a venue's main stands are of one make
    // opposite the pits, block after block
    const rows = Math.round(lerp(12, 26, big)),
      L = lerp(38, 56, rng()),
      n = Math.round(lerp(2, 6, big)),
      mid = clamp(lerp(P.s0, P.s1, 0.62), -60, 20);
    const at = [];
    for (let k = 0; k < n; k++) {
      const s = mid + (k - (n - 1) / 2) * (L + 5);
      if (s > T.straight.i0 * ds + L * 0.3 && s < T.straight.i1 * ds - L * 0.3) at.push(this.si(T, s));
    }
    const q = Math.max(0, ...at.map(i => this.stand(T, i, -P.side, L, rows, null, 0, true) || 0));
    for (const i of at) this.stand(T, i, -P.side, L, rows, { main: true, ...look }, q, true);
    // and where there is something to see: hard braking, hairpins, the way out of a slow corner
    const want = Math.round(clamp((T.L / 1000) * lerp(0.7, 1.5, big) + 1, 3, 11)),
      C = T.corners
        .map(c => ({ c, q: (c.va - c.v) * (c.kind === 'hairpin' ? 1.5 : 1) * (1 + c.pass * 0.5) + rng() * 16 }))
        .filter(q => q.q > 14)
        .sort((a, b) => b.q - a.q);
    let got = 0;
    for (const { c } of C) {
      if (got >= want) break;
      const out = -Math.sign(c.ang),
        where = rng(),
        s =
          c.kind === 'hairpin' && where < 0.5
            ? c.ia * ds
            : where < 0.62
              ? c.i0 * ds - lerp(25, 60, rng())
              : (c.i0 + c.n) * ds + lerp(12, 40, rng()),
        r = Math.round(lerp(7, 18, rng() * lerp(0.6, 1, big))),
        l = lerp(24, 48, rng()),
        roof = rng() < 0.4 * big ? look.roof : 0,
        m = rng() < 0.45 * big ? 2 : 1;
      let ok = 0;
      for (let k = 0; k < m; k++)
        if (
          this.stand(T, this.si(T, s + (k - (m - 1) / 2) * (l + 9)), out, l, r, {
            main: false,
            roof,
            hue: roof ? look.hue : rng(),
          })
        )
          ok = 1;
      got += ok;
    }
    // big screens across the track from the stands
    this.screens = [];
    for (const S of this.stands) {
      if (this.screens.some(q => Math.hypot(q.x - S.x, q.z - S.z) < 150) || this.screens.length > 5) continue;
      const i = S.i,
        sg = -S.sg,
        vx = -T.tz[i] * sg,
        vz = T.tx[i] * sg,
        pit = sg === P.side && this.sAt(T, i) > P.a0 && this.sAt(T, i) < P.a1;
      if (pit) continue;
      for (let q = T.w[i] / 2 + this.run(T, i, sg) + 4, t = 0; t < 12; t++, q += 2.5) {
        const x = T.x[i] + vx * q,
          z = T.z[i] + vz * q,
          g = this.clearFor(x, z, T.tx[i], T.tz[i], vx, vz, 11, 4, 2.2);
        if (!g) continue;
        const a = Math.atan2(S.z - z, S.x - x);
        this.take(x, z, T.tx[i], T.tz[i], vx, vz, 11, 4, g.y, false);
        this.screens.push({ x, z, y: g.y, a, w: lerp(9, 13, rng()) });
        break;
      }
    }
  },

  /* ---- barriers: the outline of the run-off ---- */
  trace(T) {
    const V = this.v,
      H = this.half,
      R = this.wallRoom,
      L0 = -WALL_OUT,
      pos = new Map(),
      link = new Map(),
      P = T.pit,
      street = this.B.street;
    this.walls = [];
    const pt = id => {
        if (pos.has(id)) return;
        const k = id >> 1,
          e = id & 1 ? V : 1,
          t = (L0 - R[k]) / (R[k + e] - R[k]),
          i = k % V,
          j = (k / V) | 0;
        pos.set(id, id & 1 ? [i, j + t] : [i + t, j]);
        link.set(id, []);
      },
      join = (a, b) => {
        pt(a);
        pt(b);
        link.get(a).push(b);
        link.get(b).push(a);
      };
    for (let j = 0; j < V - 1; j++)
      for (let i = 0, k = j * V; i < V - 1; i++, k++) {
        const a = R[k] > L0,
          b = R[k + 1] > L0,
          c = R[k + V + 1] > L0,
          d = R[k + V] > L0;
        if (a === b && b === c && c === d) continue;
        const N = k * 2,
          E = (k + 1) * 2 + 1,
          S = (k + V) * 2,
          W = k * 2 + 1,
          x = [];
        if (a !== b) x.push(N);
        if (b !== c) x.push(E);
        if (c !== d) x.push(S);
        if (d !== a) x.push(W);
        if (x.length === 2) join(x[0], x[1]);
        else if ((R[k] + R[k + 1] + R[k + V] + R[k + V + 1]) / 4 > L0 === a) {
          join(N, E);
          join(S, W);
        } else {
          join(N, W);
          join(S, E);
        }
      }
    const seen = new Set();
    for (const first of pos.keys()) {
      if (seen.has(first)) continue;
      const L = [];
      let k = first,
        prev = -1;
      while (k !== undefined && !seen.has(k)) {
        seen.add(k);
        L.push(pos.get(k));
        const n = link.get(k),
          q = n.find(v => v !== prev && !seen.has(v));
        prev = k;
        k = q;
      }
      const pts = L.map(([i, j]) => [-H + i * MAP_CELL, -H + j * MAP_CELL]);
      let len = 0;
      for (let i = 0; i < pts.length; i++) {
        const b = pts[(i + 1) % pts.length];
        len += Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]);
      }
      if (len < 60) continue;
      const q = resampleLoop(pts, WALL_DS),
        n = q.N,
        W = {
          n,
          x: smoothLoop(q.x, 1.25),
          z: smoothLoop(q.z, 1.25),
          i: new Int32Array(n),
          sg: new Int8Array(n),
          kind: new Uint8Array(n),
          net: new Uint8Array(n),
          nx: new Float32Array(n),
          nz: new Float32Array(n),
        };
      for (let m = 0; m < n; m++) {
        // the nearest part of the track, the way to it, what kind of barrier belongs here
        const x = W.x[m],
          z = W.z[m],
          a = (m + n - 1) % n,
          b = (m + 1) % n;
        let i = this.near[this.vert(x, z)],
          bd = 1e9;
        if (i < 0) i = 0;
        for (let t = -14; t <= 14; t++) {
          const j = (i + t + T.N) % T.N,
            d = (T.x[j] - x) ** 2 + (T.z[j] - z) ** 2;
          if (d < bd) {
            bd = d;
            W.i[m] = j;
          }
        }
        i = W.i[m];
        const dx = x - T.x[i],
          dz = z - T.z[i],
          sg = dz * T.tx[i] - dx * T.tz[i] > 0 ? 1 : -1;
        W.sg[m] = sg;
        let nx = W.z[b] - W.z[a],
          nz = -(W.x[b] - W.x[a]);
        const l = Math.hypot(nx, nz) || 1,
          f = nx * dx + nz * dz > 0 ? -1 / l : 1 / l;
        W.nx[m] = nx * f;
        W.nz[m] = nz * f;
        const s = this.sAt(T, i),
          trap = sg > 0 ? Math.max(T.trapR[i], T.tarR[i]) : Math.max(T.trapL[i], T.tarL[i]),
          back = sg === P.side && s > P.a0 + P.t * 0.6 && s < P.a1 - P.t * 0.6;
        W.kind[m] = back ? WALL.fence : trap > 8 ? WALL.tyres : street ? WALL.block : WALL.armco;
        W.net[m] =
          !back &&
          (street ||
            this.stands.some(S => {
              const u = Math.abs((x - S.x) * S.ux + (z - S.z) * S.uz) - S.L / 2,
                v = (x - S.x) * S.vx + (z - S.z) * S.vz;
              return u < 14 && v < 3 && v > -34;
            }))
            ? 1
            : 0;
      }
      W.cut = new Uint8Array(n);
      const X = T.cross;
      if (X && X.up !== undefined)
        for (let m = 0; m < n; m++) {
          // an eight: the room ends at the bridge, and its outline closes across the upper road there — no barrier there (the bridge's parapets go on)
          const x = W.x[m],
            z = W.z[m];
          if (Math.hypot(x - X.x, z - X.z) > X.half + 40) continue;
          let bi = -1,
            bd = 1e9;
          for (let k = -Math.ceil((X.half + 20) / T.ds); k <= Math.ceil((X.half + 20) / T.ds); k++) {
            const i = (((X.up + k) % T.N) + T.N) % T.N,
              d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2;
            if (d < bd) {
              bd = d;
              bi = i;
            }
          }
          const o = (z - T.z[bi]) * T.tx[bi] - (x - T.x[bi]) * T.tz[bi],
            al = Math.abs((x - T.x[bi]) * T.tx[bi] + (z - T.z[bi]) * T.tz[bi]);
          if (Math.abs(o) < T.w[bi] / 2 + 1.2 && al < 4) W.cut[m] = 1;
        }
      for (const a of [W.kind, W.net]) {
        const c = Uint8Array.from(a);
        for (let m = 0; m < n; m++) {
          const N = {};
          for (let t = -4; t <= 4; t++) {
            const v = c[(m + t + n) % n];
            N[v] = (N[v] || 0) + 1;
          }
          a[m] = +Object.keys(N).sort((p, q) => N[q] - N[p])[0];
        }
      } // no scraps
      this.walls.push(W);
    }
  },
  /* ---- the service roads behind the barriers, and their gates (the user, 2026-12-10: the recovery, as scenes — the truck comes in by a gate) ----
     A way behind a barrier wherever there is room for it: MAP.lanes (the ground's shader draws it as a lane, the woods keep off it), 6.5–14 m
     behind, round what stands there (`room`: anything taken is 6 m off its middle), never on another barrier's road, gentle along and across;
     runs of 80 m and more (`W.road`: how far behind, −1 none). A gate in the armco where a road runs behind, by the widest run-off near, one in
     500 m of road, 390 m from the next at the least, nothing standing within 12 m (`W.gate`: 1, 2 its two panels; MAP.gates), a short way to it from the road. Never in a
     city (its streets, the road round the track) nor at the base. */
  service(T, p) {
    this.svc = [];
    this.gates = [];
    for (const W of this.walls) {
      W.road = null;
      W.gate = null;
    }
    if (p.base || this.B.city) return;
    const rng = mulberry32(p.seed ^ 0x5e7c),
      H = this.half,
      R = this.room,
      WR = this.wallRoom,
      own = new Map(),
      key = (x, z) => Math.floor(x / 8) * 8192 + Math.floor(z / 8);
    const ok = (x, z) =>
      Math.max(Math.abs(x), Math.abs(z)) < H - 30 &&
      this.sample(WR, x, z) <= -6 &&
      this.sample(R, x, z) <= -4.2 &&
      !this.wet(x, z, 0.6);
    const near = [...this.posts, ...this.marks, ...this.screens]
      .map(q => [q.x, q.z])
      .concat(
        this.cams.map(q => [q.x === undefined ? q.cx : q.x, q.z === undefined ? q.cz : q.z]),
        this.spans.flatMap(q => [q.a, q.b])
      );
    this.walls.forEach((W, w) => {
      const n = W.n,
        D = new Float32Array(n).fill(-1),
        E = new Float32Array(n),
        Y = new Float32Array(n),
        at = (m, d) => [W.x[m] - W.nx[m] * d, W.z[m] - W.nz[m] * d],
        q = m => ((m % n) + n) % n;
      for (let m = 0; m < n; m++)
        if (W.kind[m] !== WALL.fence && !W.cut[m])
          for (let d = 6.5; d <= 14; d += 0.75)
            if (ok(...at(m, d))) {
              D[m] = d;
              break;
            }
      // eased along the barrier: the furthest out over ±3 points, then their mean; what then fails, leans, climbs, or meets another barrier's road is none
      for (let m = 0; m < n; m++) {
        E[m] = -1;
        if (D[m] < 0) continue;
        for (let t = -3; t <= 3; t++) E[m] = Math.max(E[m], D[q(m + t)]);
      }
      for (let m = 0; m < n; m++) {
        if (E[m] < 0) {
          D[m] = -1;
          continue;
        }
        let a = 0,
          k = 0;
        for (let t = -3; t <= 3; t++)
          if (E[q(m + t)] >= 0) {
            a += E[q(m + t)];
            k++;
          }
        D[m] = a / k;
      }
      for (let m = 0; m < n; m++) {
        if (D[m] < 0) continue;
        const [x, z] = at(m, D[m]);
        Y[m] = this.sample(this.h, x, z);
        if (
          !ok(x, z) ||
          Math.abs(
            this.sample(this.h, x - W.nx[m] * 3, z - W.nz[m] * 3) -
              this.sample(this.h, x + W.nx[m] * 3, z + W.nz[m] * 3)
          ) > 1.5
        )
          D[m] = -1;
      }
      for (let m = 0; m < n; m++) {
        const b = q(m + 1);
        if (D[m] >= 0 && D[b] >= 0 && Math.abs(Y[b] - Y[m]) > 0.5) D[m] = D[b] = -1;
      }
      for (let m = 0; m < n; m++)
        if (D[m] >= 0) {
          const [x, z] = at(m, D[m]);
          for (let b = -1; b <= 1; b++)
            for (let a = -1; a <= 1; a++) {
              const o = own.get(key(x + a * 8, z + b * 8));
              if (o !== undefined && o !== w) D[m] = -1;
            }
        }
      // runs of it round the loop of the barrier
      const runs = [],
        s0 = D.findIndex(d => d < 0);
      if (s0 < 0) runs.push([0, n, true]);
      else
        for (let k = 1, a = -1; k <= n; k++) {
          const m = q(s0 + k);
          if (D[m] >= 0) {
            if (a < 0) a = k;
          } else if (a >= 0) {
            runs.push([q(s0 + a), k - a, false]);
            a = -1;
          }
        }
      const keep = new Float32Array(n).fill(-1),
        gate = new Uint8Array(n),
        G = [];
      for (const [m0, len, closed] of runs) {
        if (len < 27) continue;
        const pts = [],
          out = [];
        for (let j = 0; j < len; j++) {
          const m = q(m0 + j);
          keep[m] = D[m];
          const [x, z] = at(m, D[m]);
          own.set(key(x, z), w);
          if (j % 2 === 0 || j === len - 1) {
            pts.push([x, z]);
            out.push([-W.nx[m], -W.nz[m]]);
          }
        }
        if (closed) {
          pts.push(pts[0].slice());
          out.push(out[0].slice());
        }
        this.svc.push({ w, pts, out });
        // its gates: where the barrier is armco with no fence over it, nothing stands near and the way in is clear, by the run-off
        const C = [];
        for (let j = 4; j < len - 6; j++) {
          const g0 = q(m0 + j),
            g1 = q(g0 + 1),
            g2 = q(g0 + 2);
          if (W.kind[g0] !== WALL.armco || W.kind[g1] !== WALL.armco || W.net[g0] || W.net[g1]) continue;
          const x = W.x[g1],
            z = W.z[g1],
            [sx, sz] = at(g1, 3.2);
          if (near.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < 144) || this.sample(R, sx, sz) > -4.1) continue;
          C.push([this.run(T, W.i[g1], W.sg[g1]) + rng() * 6, j, g0, g1, g2]);
        }
        C.sort((a, b) => b[0] - a[0]);
        let left = Math.floor((len * 3) / 500);
        for (const [, j, g0, g1, g2] of C) {
          if (left <= 0) break;
          if (G.some(h => Math.min(Math.abs(h - g0), n - Math.abs(h - g0)) < 130)) continue;
          G.push(g0);
          left--;
          gate[g0] = 1;
          gate[g1] = 2;
          const L = Math.hypot(W.x[g2] - W.x[g0], W.z[g2] - W.z[g0]) || 1;
          this.gates.push({
            w,
            m: g0,
            x: W.x[g1],
            z: W.z[g1],
            y: this.sample(this.h, W.x[g1], W.z[g1]),
            ux: (W.x[g2] - W.x[g0]) / L,
            uz: (W.z[g2] - W.z[g0]) / L,
            nx: W.nx[g1],
            nz: W.nz[g1],
            i: W.i[g1],
            sg: W.sg[g1],
            s: this.sAt(T, W.i[g1]),
          });
          this.svc.push({ spur: true, pts: [at(g1, 3.2), at(g1, D[g1])] });
        }
      }
      W.road = keep;
      W.gate = gate;
    });
  },
  /* the point of a barrier nearest to sample i on one side: [x, z, nx, nz (towards the track)] */
  wallBy(T, i, sg) {
    let b = null,
      bd = 90 * 90;
    for (const W of this.walls)
      for (let m = 0; m < W.n; m++) {
        if (W.sg[m] !== sg) continue;
        const g = Math.abs(((W.i[m] - i + T.N * 1.5) % T.N) - T.N / 2);
        if (g > 9) continue;
        const d = (W.x[m] - T.x[i]) ** 2 + (W.z[m] - T.z[i]) ** 2 + g * g;
        if (d < bd) {
          bd = d;
          b = [W.x[m], W.z[m], W.nx[m], W.nz[m]];
        }
      }
    return b;
  },

  /* ---- over the track: footbridges and arches, where it is narrow between its barriers ---- */
  bridges(T, rng) {
    const { N, ds } = T,
      P = T.pit,
      cand = [];
    this.spans = [];
    for (let i = 0; i < N; i += 4) {
      const s = this.sAt(T, i);
      if ((s > P.a0 - 60 && s < P.a1 + 60) || this.xnear(T, i, 160)) continue;
      const l = T.w[i] / 2 + T.runL[i],
        r = T.w[i] / 2 + T.runR[i];
      let k = 0;
      for (let t = -8; t <= 8; t += 2) k = Math.max(k, Math.abs(T.k[(i + t + N) % N]));
      if (l + r > 46 || k > 1 / 160) continue;
      const L = this.wallBy(T, i, -1),
        R = this.wallBy(T, i, 1);
      if (!L || !R) continue;
      const w = Math.hypot(L[0] - R[0], L[1] - R[1]);
      if (w > 52 || w < 14) continue;
      cand.push([w / 30 + k * 60 + rng() * 0.9, i, L, R, w]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    const want = Math.round(clamp(T.L / 2400 + rng(), 1, 4));
    for (const [, i, L, R, w] of cand) {
      if (this.spans.length >= want) break;
      if (
        this.spans.some(q => {
          const g = Math.abs(((q.i - i + N * 1.5) % N) - N / 2) * ds;
          return g < 520;
        })
      )
        continue;
      const ends = [L, R].map(q => [q[0] - q[2] * 2.6, q[1] - q[3] * 2.6]);
      if (ends.some(([x, z]) => this.sample(this.room, x, z) > -2 || this.wet(x, z, 0.7))) continue;
      const foot = rng() < 0.6,
        yl = this.sample(this.h, ...ends[0]),
        yr = this.sample(this.h, ...ends[1]);
      if (Math.abs(yl - yr) > 4) continue;
      this.spans.push({ i, foot, a: ends[0], b: ends[1], yl, yr, y: Math.max(yl, yr, T.y[i]), r: rng() });
      for (const [x, z] of ends) this.take(x, z, T.tx[i], T.tz[i], -T.tz[i], T.tx[i], foot ? 9 : 3, 1, 0, false);
    }
  },
  /* marshals: before every corner, and never far apart; on the outside, behind the barrier */
  posted(T, rng) {
    const { N, ds } = T,
      P = T.pit,
      at = [];
    this.posts = [];
    for (const c of T.corners) at.push([c.i0 - Math.round(14 / ds), -Math.sign(c.ang), c.no]);
    for (let i = 0; i < N; i += Math.round(150 / ds)) at.push([i, rng() < 0.5 ? 1 : -1, 0]);
    for (const [i0, sg0, no] of at) {
      const i = (i0 + N) % N,
        s = this.sAt(T, i);
      if (this.posts.some(q => Math.abs(((q.i - i + N * 1.5) % N) - N / 2) * ds < (no ? 45 : 150))) continue;
      for (const sg of [sg0, -sg0]) {
        if (sg === P.side && s > P.a0 - 10 && s < P.a1 + 10) continue;
        const w = this.wallBy(T, i, sg);
        if (!w) continue;
        const x = w[0] - w[2] * 2.1,
          z = w[1] - w[3] * 2.1;
        if (this.sample(this.room, x, z) > -2.4 || this.wet(x, z, 0.6)) continue;
        this.posts.push({ i, no, x, z, a: Math.atan2(w[3], w[2]), y: this.sample(this.h, x, z) });
        break;
      }
    }
    /* what a post has (the user, 2026-12-08): 0 a shelter, its marshals and a light panel; 1 the shelter and marshals with flags only; 2 a light panel
       on a pole by the barrier and nobody. A circuit is more modern or older (more panels, or more flags), from a stream of its own */
    const r = mulberry32(T.seed ^ 0x5017),
      m = r();
    for (const q of this.posts) {
      const u = r();
      q.kind = u < 0.35 * m ? 2 : u < 0.35 * m + 0.35 * (1 - m) ? 1 : 0;
    }
  },
  /* a post's light panel's pole in its frame (u to the track, v across): beside the shelter, or alone 0.8 m behind the barrier */
  poleAt: p => (p.kind === 2 ? [1.3, 0] : [0.7, 1.75]),
  /* the light panels hung over the run-off from an arm, as the countdown boards are (the user, 2026-12-11: on the far posts the panel by the barrier
     was hard to see): the panel's middle where a hung board's would be — just past the kerb — 15 m from its pole at the most. L the arm from the pole,
     H its height over the post's ground (5.1 over the higher of it and the ground under the panel: over the catch fence); L 0, on its pole by the
     barrier as before, near a bridge over the track, an eight's crossing or a board hung within 4 m */
  arms(T) {
    const { N, ds } = T;
    for (const p of this.posts) {
      p.L = 0;
      p.H = 0;
      if (p.kind === 1) continue;
      const i = ((p.i % N) + N) % N,
        sg = (p.z - T.z[i]) * T.tx[i] - (p.x - T.x[i]) * T.tz[i] > 0 ? 1 : -1,
        at = q => [T.x[i] - T.tz[i] * sg * q, T.z[i] + T.tx[i] * sg * q],
        h = T.w[i] / 2;
      if (
        this.xnear(T, i, 30) ||
        this.spans.some(s => Math.min(Math.abs(s.i - i), N - Math.abs(s.i - i)) * ds < 9) ||
        this.marks.some(
          m =>
            m.hang &&
            m.sg === sg &&
            Math.abs((m.x - p.x) * T.tx[i] + (m.z - p.z) * T.tz[i]) < 4 &&
            Math.hypot(m.x - p.x, m.z - p.z) < 30
        )
      )
        continue;
      let w = h;
      while (w < h + 40 && this.sample(this.wallRoom, ...at(w)) > -WALL_OUT) w += 0.5;
      const qs = Math.max(h - 0.8, Math.min(h + (T.kerbW ? T.kerbW[sg > 0 ? 1 : 0][i] : 0) + 1, w - 1)),
        back = 2.1 - this.poleAt(p)[0];
      p.L = clamp(back + w - qs, back + 0.9, 15);
      const c = Math.cos(p.a),
        s = Math.sin(p.a),
        [pu, pv] = this.poleAt(p),
        g = this.sample(this.h, p.x + c * (pu + p.L) - s * pv, p.z + s * (pu + p.L) + c * pv);
      p.H = Math.max(p.y, g) + 5.1 - p.y;
    }
  },
  /* the broadcast's camera stands (the user, 2026-12-10): where the director's posts shoot from (CAMS.build takes them) — every ~150 m, on the outside of
     a bend (by the pits the far side), behind the barrier: a scaffold tower, its deck a man's height under the camera, or over a corner where the barrier is
     near a long crane whose boom hangs the camera over the road. The camera's height is the director's own draw (0xca35, as it always was);
     the kind and the place from a stream of their own. Where nothing can stand (a stand, a building, water, a post, a board, a bridge) the camera is in
     the air before the barrier as before. kind: 0 a tower, 2 a long crane over a corner (1, a small one, is not by the track), -1 none; cx cy cz the camera */
  cameras(T) {
    const { N, ds } = T,
      P = T.pit,
      st = Math.round(N / Math.round(T.L / 150)),
      r = mulberry32(T.seed ^ 0xca35),
      rc = mulberry32(T.seed ^ 0xca3e),
      rk = mulberry32(T.seed ^ 0xc4a2),
      cranes = rk() < 0.2 ? 0 : rk() < 0.5 ? 1 : 2; // long cranes on a circuit: none on one in five, one or two
    const busy = (x, z) =>
      this.sample(this.room, x, z) > -2.4 ||
      this.wet(x, z, 0.6) ||
      this.onEsc(T, x, z) ||
      this.posts.some(q => Math.hypot(q.x - x, q.z - z) < 9) ||
      this.marks.some(q => Math.hypot(q.x - x, q.z - z) < 5) ||
      this.screens.some(q => Math.hypot(q.x - x, q.z - z) < 12) ||
      this.cams.some(q => q.kind >= 0 && Math.hypot(q.x - x, q.z - z) < 12);
    for (let i = 0, n = 0; i < N - st / 2; i += st, n++) {
      let k = 0;
      for (let t = -8; t < 30; t++) k += T.k[(i + t + N) % N];
      const s = i > N / 2 ? (i - N) * ds : i * ds;
      let sg = Math.abs(k * ds) > 0.25 ? -Math.sign(k) : n % 2 ? 1 : -1;
      if (s > P.a0 - 50 && s < P.a1 + 50) sg = -P.side;
      const hy = lerp(2.6, 6.5, r() ** 1.5),
        u = rc(),
        w0 = this.wallBy(T, i, sg),
        h = T.w[i] / 2,
        wd = w0 ? Math.hypot(w0[0] - T.x[i], w0[1] - T.z[i]) : 1e9,
        o = sg * Math.min(wd - 0.5, h + 24);
      const q = { i, s: i * ds, sg, kind: -1, cx: T.x[i] - T.tz[i] * o, cz: T.z[i] + T.tx[i] * o, cy: 0 };
      q.cy = Math.max(this.sample(this.h, q.cx, q.cz), T.y[i] - 1) + hy;
      this.cams.push(q);
      if (!w0 || wd - h > 45) continue;
      const bend = T.corners.find(
        c0 => Math.abs(c0.ang) > 0.5 && Math.abs(((c0.ia - i + N * 1.5) % N) - N / 2) * ds < 45
      );
      if (
        bend &&
        u < 0.5 &&
        this.cams.filter(c => c.kind === 2).length < cranes &&
        this.crane(T, q, i, Math.sign(bend.ang), busy)
      )
        continue;
      for (const d of [0, 5, -5, 10, -10]) {
        const j = (i + d + N) % N,
          w = this.wallBy(T, j, sg);
        if (!w || this.spans.some(b => Math.abs(((b.i - j + N * 1.5) % N) - N / 2) * ds < 25)) continue;
        const [wx, wz, nx, nz] = w,
          run = Math.hypot(wx - T.x[j], wz - T.z[j]) - T.w[j] / 2,
          net = this.fenceAt(wx, wz);
        // no small crane by the track (the user, 2026-12-10: those stand in the pit lane, on the grid; by the track towers, over a corner the long one: `crane`)
        const b = 2.6,
          x = wx - nx * b,
          z = wz - nz * b,
          tx = -nz,
          tz = nx;
        if (
          [
            [0, 0],
            [0.9, 0.9],
            [0.9, -0.9],
            [-0.9, 0.9],
            [-0.9, -0.9],
          ].some(([a, c]) => busy(x + nx * a + tx * c, z + nz * a + tz * c))
        )
          continue;
        const g = this.sample(this.h, x, z);
        let cy = Math.max(g, T.y[j] - 1) + hy;
        if (net) cy = Math.max(cy, g + 5.3);
        Object.assign(q, { kind: 0, x, z, g, a: Math.atan2(nz, nx) });
        {
          const deck = Math.max(1, cy - 1.55 - g);
          Object.assign(q, { deck, canopy: rc() < 0.5, cx: x + nx * 0.3, cz: z + nz * 0.3, cy: g + deck + 1.55 });
        }
        this.take(wx - nx * 0.6, wz - nz * 0.6, tx, tz, -nx, -nz, 2.6, 3, g, false);
        break;
      }
    }
  },
  /* a long crane over a corner (the user, 2026-12-10: where the barrier is near enough; then: they were only on the seaside street circuits — the
     outside's run-off ~30 m, its inside's ~14 — so inside first, then outside, its boom 17–26 m as the place asks): the base 3–9 m behind the barrier,
     the camera over the road, over its middle where the boom reaches, else nearer the edge (a metre in at the least); in: the turn's side */
  crane(T, q, i, inside, busy) {
    const N = T.N,
      LP = 0.26,
      cl = Math.cos(LP);
    for (const side of [inside, -inside])
      for (const d of [0, 5, -5, 10, -10]) {
        const j = (i + d + N) % N,
          w = this.wallBy(T, j, side);
        if (!w || this.spans.some(b => Math.abs(((b.i - j + N * 1.5) % N) - N / 2) * T.ds < 25)) continue;
        const [wx, wz, nx, nz] = w,
          h = T.w[j] / 2,
          run = Math.hypot(wx - T.x[j], wz - T.z[j]) - h;
        const LL = clamp((run + h + 5) / cl, 17, 26),
          x = Math.min(h + 2, LL * cl - run - 3),
          bl = LL * cl - run - x;
        if (x < 1 || bl > 9) continue;
        const bx = wx - nx * bl,
          bz = wz - nz * bl,
          tx = -nz,
          tz = nx;
        if (
          [
            [0, 0],
            [0.9, 0.9],
            [0.9, -0.9],
            [-0.9, 0.9],
            [-0.9, -0.9],
            [1.5, 1.5],
            [1.5, -1.5],
            [-4.6, 0],
            [-4.6, 1.6],
            [-4.6, -1.6],
            [-2.5, 0],
          ].some(([a, c]) => busy(bx + nx * a + tx * c, bz + nz * a + tz * c))
        )
          continue;
        const g = this.sample(this.h, bx, bz);
        Object.assign(q, {
          kind: 2,
          sg: side,
          x: bx,
          z: bz,
          g,
          a: Math.atan2(nz, nx),
          hc: 5,
          p: LP,
          LL: +LL.toFixed(1),
          cx: bx + nx * LL * cl,
          cz: bz + nz * LL * cl,
          cy: g + 5 + LL * Math.sin(LP) - 0.5,
        });
        this.take(wx - nx * 0.6, wz - nz * 0.6, tx, tz, -nx, -nz, 5, bl + 5, g, false);
        return true;
      }
    return false;
  },
  /* within an escape road's asphalt (and a metre and a half by it) */
  onEsc(T, x, z) {
    for (const E of T.esc || [])
      for (let q = 0; q < E.x.length; q++) if (Math.hypot(E.x[q] - x, E.z[q] - z) < E.w / 2 + 1.5) return true;
    return false;
  },
  /* countdown boards before the braking zones */
  boards(T) {
    const { N, ds } = T,
      r = mulberry32(T.seed ^ 0xb0a7),
      st = (r() < 0.5 ? 1 : 0) | (Math.floor(r() * 3) << 1),
      rw = mulberry32(T.seed ^ 0x51a6),
      used = [];
    this.marks = [];
    for (const c of T.corners) {
      // st: the circuit's one kind of board (the user, 2026-12-09) — black or white; square, wide on posts, wide on the ground (KIT.MARK.at)
      if (c.va - c.v < 16) continue;
      const sg = -Math.sign(c.ang),
        u = rw();
      let b = 0;
      for (let k = 0; k < 260 / ds; k++) {
        const i = (c.ia - k + N) % N;
        if (T.brk[i] > 0.25) b = k;
      }
      const i0 = c.ia - b + Math.round(8 / ds); // where they brake
      // one set a braking zone: the corners after the first of a run of them find the same one (the user, 2026-12-10, seed 55480: four sets at one place,
      // a hung board over a standing one, two standing in each other)
      if (used.some(j => Math.abs(((((i0 - j) % N) + N + N / 2) % N) - N / 2) * ds < 20)) continue;
      used.push(i0);
      // on the straight before it only (the user, 2026-12-10: in a run of corners, one way above all, the boards came one after another, comically): a
      // board stands 25 m past the end of the corner before (over 24°: a kink does not count) or not at all, and a corner with fewer than two has none
      const fwd = (a, q) => (((q - a) % N) + N) % N,
        prev = T.corners
          .filter(o => o !== c && Math.abs(o.ang) > 0.42)
          .sort((p, o) => fwd(p.i1 % N, c.ia) - fwd(o.i1 % N, c.ia))[0],
        pe = prev ? prev.i1 % N : -1;
      const onStraight = i => pe < 0 || (fwd(pe, i) * ds >= 25 && fwd(pe, i) < fwd(pe, c.ia));
      if (
        [200, 150, 100, 50].filter(
          m => (m !== 200 || c.va >= 62) && onStraight((((i0 + Math.round((60 - m) / ds)) % N) + N) % N)
        ).length < 2
      )
        continue;
      // each board's place: where one would stand, the barrier (b), a fence on it, a stand behind it, where one would hang and on how long an arm
      const P = [];
      for (const m of [200, 150, 100, 50]) {
        const i = (((i0 + Math.round((60 - m) / ds)) % N) + N) % N;
        if ((m === 200 && c.va < 62) || !onStraight(i) || this.xnear(T, i, 45)) continue;
        const at = q => [T.x[i] - T.tz[i] * sg * q, T.z[i] + T.tx[i] * sg * q],
          h = T.w[i] / 2,
          run = this.run(T, i, sg),
          q0 = h + Math.min(4.6, run - 1);
        let w = h;
        while (w < h + 40 && this.sample(this.wallRoom, ...at(w)) > -WALL_OUT) w += 0.5;
        const qs = Math.max(h - 0.8, Math.min(h + (T.kerbW ? T.kerbW[sg > 0 ? 1 : 0][i] : 0) + 1, w - 1));
        P.push({
          m,
          i,
          at,
          h,
          run,
          q0,
          w,
          qs,
          L: w + 0.9 - qs,
          fence: this.fenceAt(...at(w)),
          stand: this.standBehind(...at(w + 0.9)),
          esc: this.onEsc(T, ...at(q0)),
        });
      }
      /* how this corner's boards are shown (the user, 2026-12-09; all of them may be on one circuit, the four of a corner alike): a fence on the barrier
         within 6 m of the road — on the fence, upright (VERT), or hung from a pole behind it, by a draw; on the fence if a stand is behind; a fence further
         off — hung (a stand behind: standing); no fence — standing, or hung by a draw, and hung where it is tight (run-off under 5.5 m: the street
         circuits' 3.7–5) or an escape road takes the place. A board that cannot be so: hung on an arm of 1.5–15 m, else on its fence, else standing */
      if (!P.length) continue;
      const fence = P.filter(p => p.fence).length * 2 > P.length,
        near = P.every(p => p.w - p.h <= 6),
        stand = P.some(p => p.stand),
        tight = P.some(p => p.run < 5.5 || p.esc);
      // decided for the corner, so its four stay alike (the user, 2026-12-10, seed 55480: three standing before a stand and one hung; three hung and one
      // standing whose arm would have been 16 m): hung only if every one of them can hang, on the fence only if every one has a fence
      const hangs = P.every(p => p.L >= 1.5 && p.L <= 15 && !p.stand),
        all = P.every(p => p.fence);
      let way = fence
        ? near
          ? stand || u < 0.5
            ? 'vert'
            : 'hang'
          : stand
            ? 'stand'
            : 'hang'
        : tight || u < 0.35
          ? 'hang'
          : 'stand';
      if (way === 'vert' && !all && hangs) way = 'hang';
      if (way === 'hang' && !hangs) way = fence && near && all ? 'vert' : 'stand';
      for (const p of P) {
        let w = way;
        if (w === 'vert' && !p.fence) w = 'hang';
        if (w === 'hang' && (p.L < 1.5 || p.L > 15 || p.stand)) w = p.fence && p.w - p.h <= 6 ? 'vert' : 'stand';
        let q = w === 'hang' ? p.qs : w === 'vert' ? p.w - 0.05 : p.q0;
        if (w === 'stand') for (let k = 0; k < 16 && this.onEsc(T, ...p.at(q)); k++) q += 1; // past an escape road, not on it (the user saw a board stand on one where it joins the track)
        const [x, z] = p.at(q);
        this.marks.push({
          m: p.m,
          x,
          z,
          a: Math.atan2(T.tz[p.i], T.tx[p.i]),
          hang: w === 'hang' ? p.L : 0,
          vert: w === 'vert',
          sg,
          st,
        });
      }
    }
  },
  /* a catch fence (or the fence behind the pits) on the barrier nearest a place on it */
  fenceAt(x, z) {
    let best = 9,
      f = false;
    for (const W of this.walls)
      for (let m = 0; m < W.n; m++) {
        const d = (W.x[m] - x) ** 2 + (W.z[m] - z) ** 2;
        if (d < best) {
          best = d;
          f = !!W.net[m] || W.kind[m] === WALL.fence;
        }
      }
    return f;
  },
  /* a grandstand there, or within 2.5 m before its front */
  standBehind(x, z) {
    return this.stands.some(S => {
      const dx = x - S.x,
        dz = z - S.z;
      return (
        Math.abs(dx * S.ux + dz * S.uz) - S.L / 2 < 1.5 && dx * S.vx + dz * S.vz > -2.5 && dx * S.vx + dz * S.vz < S.D
      );
    });
  },

  /* a big wheel in a fan zone (the user, 2026-12-10): behind one of the stands nearest the line, on level open ground clear of the woods, its face to the
     track (the axle along the stand's depth) — a landmark seen from far, lit at night. On about half the circuits (a stream of its own), never at the base.
     x z y: the foot of its middle; R the rim, h the hub, n gondolas */
  fair(T, p) {
    this.wheel = null;
    if (p.base || !this.stands.length) return;
    const r = mulberry32(p.seed ^ 0xf3e1);
    if (r() > 0.55) return;
    const near = this.stands.slice().sort((a, b) => Math.abs(this.sAt(T, a.i)) - Math.abs(this.sAt(T, b.i))),
      L = 36,
      D = 22;
    for (let t = 0; t < 400; t++) {
      const S = near[Math.floor(r() * Math.min(3, near.length))],
        q = S.D + lerp(25, 110, r()),
        u = (r() - 0.5) * 160,
        x = S.x + S.vx * q + S.ux * u,
        z = S.z + S.vz * q + S.uz * u,
        g = this.clearFor(x, z, S.ux, S.uz, S.vx, S.vz, L, D, 4);
      if (!g || g.hi - g.lo > 4) continue;
      let f = 0,
        n = 0;
      for (let a = -L / 2; a <= L / 2; a += 6)
        for (let b = 0; b <= D; b += 6) {
          f += this.sample(this.forest, x + S.ux * a + S.vx * b, z + S.uz * a + S.vz * b);
          n++;
        }
      if (f / n > 0.1) continue;
      this.take(x, z, S.ux, S.uz, S.vx, S.vz, L, D, g.y);
      this.wheel = {
        x: x + (S.vx * D) / 2,
        z: z + (S.vz * D) / 2,
        y: g.y,
        ux: S.ux,
        uz: S.uz,
        vx: S.vx,
        vz: S.vz,
        R: 24,
        h: 28.5,
        n: 24,
        hue: Math.floor(r() * 4),
      };
      return;
    }
  },
  /* the fans' campsites (the user, 2026-12-10): in a race of 6 h and more (o.camp), two to four fields along the lap 12–45 m past the run-off,
     their slope under 5 m, mostly out of the woods (a clearing now and then); never in a city nor at the base. A stream of their own */
  camping(T, p, o) {
    this.camps = [];
    if (!o.camp || this.B.city || p.base) return;
    const r = mulberry32(p.seed ^ 0xc3a9),
      want = 2 + Math.floor(r() * 3);
    for (let t = 0; t < 600 && this.camps.length < want; t++) {
      const i = Math.floor(r() * T.N),
        sg = r() < 0.5 ? -1 : 1,
        L = lerp(60, 120, r()),
        D = lerp(34, 56, r()),
        ux = T.tx[i],
        uz = T.tz[i],
        vx = -uz * sg,
        vz = ux * sg,
        q = T.w[i] / 2 + this.run(T, i, sg) + lerp(12, 45, r()),
        x = T.x[i] + vx * q,
        z = T.z[i] + vz * q,
        g = this.clearFor(x, z, ux, uz, vx, vz, L, D, 8);
      if (!g || g.hi - g.lo > 5) continue;
      let f = 0,
        n = 0;
      for (let a = -L / 2; a <= L / 2; a += 10)
        for (let b = 0; b <= D; b += 8) {
          f += this.sample(this.forest, x + ux * a + vx * b, z + uz * a + vz * b);
          n++;
        }
      if (f / n > 0.3) continue;
      this.take(x, z, ux, uz, vx, vz, L, D, 0, false);
      this.camps.push({ x, z, ux, uz, vx, vz, L, D, full: lerp(0.7, 0.95, r()) });
    }
  },
  /* where the visitors leave their cars and pitch their tents: level open ground not far from the stands (after the woods are known) */
  parking(T, p) {
    if (this.B.city || p.base) return;
    const rng = mulberry32(p.seed ^ 0xca25),
      want = 2 + Math.floor(rng() * 3),
      H = this.half;
    for (let t = 0; t < 700 && this.parks.length < want; t++) {
      const S = this.stands[Math.floor(rng() * this.stands.length)];
      if (!S) return;
      const L = lerp(56, 104, rng()),
        D = lerp(34, 64, rng()),
        q = S.D + lerp(22, 130, rng()),
        u = (rng() - 0.5) * 150,
        x = S.x + S.vx * q + S.ux * u,
        z = S.z + S.vz * q + S.uz * u,
        g = this.clearFor(x, z, S.ux, S.uz, S.vx, S.vz, L, D, 9);
      if (!g || g.hi - g.lo > 3.6) continue;
      let f = 0,
        n = 0;
      for (let a = -L / 2; a <= L / 2; a += 8)
        for (let b = 0; b <= D; b += 8) {
          f += this.sample(this.forest, x + S.ux * a + S.vx * b, z + S.uz * a + S.vz * b);
          n++;
        }
      if (f / n > 0.12) continue;
      this.take(x, z, S.ux, S.uz, S.vx, S.vz, L, D, 0, false);
      this.parks.push({
        x,
        z,
        ux: S.ux,
        uz: S.uz,
        vx: S.vx,
        vz: S.vz,
        L,
        D,
        camp: rng() < 0.35,
        full: lerp(0.55, 0.96, rng()),
      });
    }
  },
});
