'use strict';
/* ===== What else lies on the land: water, lanes, villages, fields =====
   Pure, as js/mapgen.js, whose MAP these add to. Nothing here touches the track: every place keeps clear of its run-off. */
const LANE_W = 2.7,
  PLACE_G = 32; // m: half a lane's width; the grid lanes are routed on
const FIELD = { w: 172, h: 236 }; // m: a field
Object.assign(MAP, {
  lakes: [],
  sea: null,
  lanes: [],
  towns: [],
  houses: new Float32Array(0),
  lane: null,
  farm: null,
  /* m to the track's centre line (from the coarse grid of MAP.build) */
  distAt(x, z) {
    const G = 32,
      n = this.gn,
      u = clamp((x + this.half) / G, 0, n - 1.001),
      w = clamp((z + this.half) / G, 0, n - 1.001),
      i = Math.floor(u),
      j = Math.floor(w),
      k = j * n + i,
      f = u - i,
      e = w - j,
      d = this.dist;
    return lerp(lerp(d[k], d[k + 1], f), lerp(d[k + n], d[k + n + 1], f), e);
  },
  /* the coast: how far out to sea a point is (m, wandering), and the land bent down to it; keep 0: the land may not change */
  offshore(x, z) {
    const S = this.sea;
    return (
      x * S.c +
      z * S.s -
      S.at +
      (gnoise(x / 430, z / 430, this.s + 30) * 78 + gnoise(x / 120, z / 120, this.s + 31) * 20) * S.wob
    );
  },
  shore(x, z, y, keep = 1) {
    if (!this.sea) return y;
    const t = this.offshore(x, z),
      S = this.sea;
    if (S.quay)
      return lerp(
        lerp(
          y,
          S.y + 2.3,
          smoothstep(
            -105 -
              Math.max(0, y - S.y - 12) *
                2.2 *
                smoothstep(this.half * 0.96, this.half * 1.25, Math.max(Math.abs(x), Math.abs(z))),
            -22,
            t
          ) * keep
        ),
        S.y - 4 - 16 * smoothstep(0, 320, t),
        smoothstep(-9, 6, t) * keep
      ); // a level waterfront and a wall
    const w = smoothstep(-this.sea.w, 30, t) * keep;
    return w > 0 ? lerp(y, this.sea.y - 3 - 22 * smoothstep(0, 500, t), w) : y;
  },
  /* before the track is laid: the sea on one side, lakes sunk into the land where there is room */
  /* m from the outer edge of the run-off nearest (x, z): a lake keeps its distance from a gravel trap too, not only from the road (the user's
     gentler chicanes put one 9 m from the run-off of a corner) */
  offRun(T, x, z) {
    let m = 1e9;
    for (let i = 0; i < T.N; i += 2)
      m = Math.min(m, Math.hypot(T.x[i] - x, T.z[i] - z) - T.w[i] / 2 - Math.max(T.runL[i], T.runR[i]));
    return m;
  }, // over all samples, never the nearest one's: a wide trap a little further on counts
  waters(T, p, B) {
    const rng = mulberry32(p.seed ^ 0x3a7e),
      H = this.half,
      V = this.v,
      h = this.h;
    this.lakes = [];
    this.sea = null;
    if (B.sea) {
      const ra = rng() * TAU,
        q = B.street,
        a = q ? this.seaA : ra,
        c = Math.cos(a),
        s = Math.sin(a);
      let m = -1e9,
        lo = 1e9;
      for (let i = 0; i < T.N; i += 4) {
        m = Math.max(m, T.x[i] * c + T.z[i] * s);
        lo = Math.min(lo, T.y[i]);
      }
      this.sea = {
        a,
        c,
        s,
        quay: q,
        wob: q ? 0.16 : 1,
        at: m + (q ? lerp(34, 46, rng()) : lerp(95, 150, rng())),
        y: lo - (q ? 2.5 : lerp(3, 12, rng() * p.elev + 0.1)),
        w: lerp(50, 130, rng()),
      };
      for (let j = 0, k = 0; j < V; j++)
        for (let i = 0; i < V; i++, k++) {
          const x = -H + i * MAP_CELL,
            z = -H + j * MAP_CELL;
          h[k] = this.shore(
            x,
            z,
            h[k],
            q ? smoothstep(12, 23, this.distAt(x, z)) : smoothstep(24, 84, this.distAt(x, z))
          );
        }
    }
    const want = Math.round(lerp(B.lakes[0], B.lakes[1], rng())); // a lake lies on the map whole
    for (let t = 0; t < 260 && this.lakes.length < want; t++) {
      const x = (rng() * 2 - 1) * (H - 70),
        z = (rng() * 2 - 1) * (H - 70),
        room = Math.min(this.distAt(x, z) - (B.city ? 30 : 46), this.offRun(T, x, z) - 24),
        r = Math.min(lerp(60, 260, rng()), room / 1.5, (H - Math.max(Math.abs(x), Math.abs(z)) - 12) / 1.55),
        tr = mulberry32(Math.floor(rng() * 1e9));
      if (
        r < (B.city ? 26 : 42) ||
        (B.city && !this.within(T, x, z)) ||
        (this.sea && this.offshore(x, z) > -this.sea.w - r - 60) ||
        this.lakes.some(q => Math.hypot(q.x - x, q.z - z) < (q.r + r) * 1.6)
      )
        continue;
      const M = 48,
        R = smoothLoop(
          Float64Array.from({ length: M }, () => r * lerp(0.05, 1.95, tr())),
          2.1
        ).map(q => clamp(q, r * 0.5, r * 1.5)),
        ring = [];
      for (let i = 0; i < M; i++)
        ring.push(this.sample(h, x + Math.cos((i / M) * TAU) * R[i] * 1.12, z + Math.sin((i / M) * TAU) * R[i] * 1.12));
      ring.sort((a, b) => a - b);
      if (ring[M - 1] - ring[0] > 7 + r * 0.16) continue;
      const L = { x, z, r, R, y: ring[4] - 0.6, deep: lerp(3, 7, rng()) };
      this.lakes.push(L);
      const e = Math.ceil((r * 2.3) / MAP_CELL),
        ci = Math.round((x + H) / MAP_CELL),
        cj = Math.round((z + H) / MAP_CELL);
      for (let j = Math.max(0, cj - e); j <= Math.min(V - 1, cj + e); j++)
        for (let i = Math.max(0, ci - e); i <= Math.min(V - 1, ci + e); i++) {
          const q = this.lakeQ(L, -H + i * MAP_CELL, -H + j * MAP_CELL),
            k = j * V + i;
          if (q > 1.5) continue;
          h[k] =
            q < 1
              ? Math.min(h[k], L.y - 0.2 - L.deep * smoothstep(1, 0.5, q))
              : lerp(L.y + Math.min(0.7, (q - 1) * 11), Math.max(h[k], L.y + 0.7), smoothstep(1, 1.5, q));
        }
    }
  },
  /* inside the loop of the track? */
  within(T, x, z) {
    let c = false;
    for (let i = 0, j = T.N - 6; i < T.N - 5; j = i, i += 6)
      if (T.z[i] > z !== T.z[j] > z && x < ((T.x[j] - T.x[i]) * (z - T.z[i])) / (T.z[j] - T.z[i]) + T.x[i]) c = !c;
    return c;
  },
  lakeQ(L, x, z) {
    const dx = x - L.x,
      dz = z - L.z,
      d = Math.hypot(dx, dz);
    if (d > L.r * 2.4) return 9;
    const M = L.R.length,
      f = ((Math.atan2(dz, dx) / TAU + 1) % 1) * M,
      i = Math.floor(f) % M;
    return d / lerp(L.R[i], L.R[(i + 1) % M], f - Math.floor(f));
  },
  /* is there water (or its very edge)? */
  wet(x, z, m = 0.5) {
    const g = this.sample(this.h, x, z);
    if (this.sea && g < this.sea.y + m && this.offshore(x, z) > -this.sea.w - 20) return true;
    for (const L of this.lakes) if (g < L.y + m && this.lakeQ(L, x, z) < 1.25) return true;
    return false;
  },

  /* lanes and villages. A coarse grid of what a lane may cross; villages on level open ground, joined to each other and to the world outside */
  settle(T, p, B) {
    const rng = mulberry32(p.seed ^ 0x70b2),
      H = this.half,
      G = PLACE_G,
      n = Math.floor((2 * H) / G),
      V = this.v,
      cost = new Float32Array(n * n),
      hc = new Float32Array(n * n),
      mid = k => -H + (k + 0.5) * G;
    this.lanes = [];
    this.towns = [];
    for (let j = 0, k = 0; j < n; j++)
      for (let i = 0; i < n; i++, k++) {
        const x = mid(i),
          z = mid(j);
        hc[k] = this.sample(this.h, x, z);
        let r = -60,
          w = false;
        for (const [a, b] of [
          [0, 0],
          [-13, -13],
          [13, -13],
          [-13, 13],
          [13, 13],
        ]) {
          r = Math.max(r, this.sample(this.room, x + a, z + b));
          w = w || this.wet(x + a, z + b, 0.4);
        }
        const g =
          Math.hypot(
            this.sample(this.h, x + 12, z) - this.sample(this.h, x - 12, z),
            this.sample(this.h, x, z + 12) - this.sample(this.h, x, z - 12)
          ) / 24;
        cost[k] = r > -15 || w ? -1 : 1 + g * g * 90 + this.sample(this.forest, x, z) * 0.5;
      }
    // what can be reached from outside (a lane does not cross the track)
    const out = new Uint8Array(n * n),
      st = [];
    for (let i = 0; i < n; i++)
      for (const k of [i, (n - 1) * n + i, i * n, i * n + n - 1])
        if (cost[k] > 0 && !out[k]) {
          out[k] = 1;
          st.push(k);
        }
    while (st.length) {
      const k = st.pop(),
        i = k % n,
        j = (k / n) | 0;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const u = i + a,
          w = j + b,
          q = w * n + u;
        if (u >= 0 && w >= 0 && u < n && w < n && cost[q] > 0 && !out[q]) {
          out[q] = 1;
          st.push(q);
        }
      }
    }
    const want = Math.round(lerp(B.towns[0], B.towns[1], rng())),
      cand = [];
    for (let t = 0; t < 420; t++) {
      const i = 2 + Math.floor(rng() * (n - 4)),
        j = 2 + Math.floor(rng() * (n - 4)),
        k = j * n + i;
      if (!out[k]) continue;
      let c = 0,
        bad = 0;
      for (let b = -2; b <= 2; b++)
        for (let a = -2; a <= 2; a++) {
          const q = cost[k + b * n + a];
          if (q < 0) bad++;
          else c += q;
        }
      if (bad > 5) continue;
      const D = this.distAt(mid(i), mid(j));
      cand.push([c / 25 + D / 520 + rng() * 0.6, i, j]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    for (const [, i, j] of cand) {
      if (this.towns.length >= want) break;
      const x = mid(i),
        z = mid(j),
        R = lerp(75, 135, rng());
      if (this.towns.some(t => Math.hypot(t.x - x, t.z - z) < 420)) continue;
      this.towns.push({ x, z, R, k: j * n + i });
    }
    // routes: from each place to the nearest lane there is; the first ones run out over the map's edge
    const net = new Uint8Array(n * n),
      ends = [];
    for (let t = 0; t < 60 && ends.length < 3; t++) {
      const s = Math.floor(rng() * 4),
        a = 1 + Math.floor(rng() * (n - 2)),
        k = s === 0 ? a : s === 1 ? (n - 1) * n + a : s === 2 ? a * n : a * n + n - 1;
      if (out[k] && !ends.some(q => Math.hypot((q % n) - (k % n), ((q / n) | 0) - ((k / n) | 0)) < n * 0.4))
        ends.push(k);
    }
    const go = from => {
      const D = new Float64Array(n * n).fill(1e18),
        P = new Int32Array(n * n).fill(-1),
        heap = [[0, from]];
      D[from] = 0;
      const push = e => {
        let i = heap.push(e) - 1;
        while (i) {
          const q = (i - 1) >> 1;
          if (heap[q][0] <= heap[i][0]) break;
          [heap[q], heap[i]] = [heap[i], heap[q]];
          i = q;
        }
      };
      const pop = () => {
        const r = heap[0],
          l = heap.pop();
        if (heap.length) {
          heap[0] = l;
          let i = 0;
          for (;;) {
            let c = 2 * i + 1;
            if (c >= heap.length) break;
            if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
            if (heap[i][0] <= heap[c][0]) break;
            [heap[c], heap[i]] = [heap[i], heap[c]];
            i = c;
          }
        }
        return r;
      };
      while (heap.length) {
        const [d, k] = pop();
        if (d > D[k]) continue;
        if (net[k]) {
          const w = [k];
          let q = k;
          while (P[q] >= 0) w.push((q = P[q]));
          return w;
        }
        const i = k % n,
          j = (k / n) | 0;
        for (let b = -1; b <= 1; b++)
          for (let a = -1; a <= 1; a++) {
            const u = i + a,
              w = j + b,
              q = w * n + u;
            if (
              (!a && !b) ||
              u < 0 ||
              w < 0 ||
              u >= n ||
              w >= n ||
              cost[q] < 0 ||
              (a && b && (cost[j * n + u] < 0 || cost[w * n + i] < 0))
            )
              continue;
            const l = Math.hypot(a, b),
              g = (hc[q] - hc[k]) / (G * l),
              e = d + l * (cost[q] + g * g * 160);
            if (e < D[q]) {
              D[q] = e;
              P[q] = k;
              push([e, q]);
            }
          }
      }
      return null;
    };
    const nodes = this.towns.map(t => t.k).concat(ends);
    if (nodes.length) net[nodes[0]] = 1;
    for (const k of nodes.slice(1)) {
      const w = net[k] ? null : go(k);
      if (!w) continue;
      for (const q of w) net[q] = 1;
      let L = w.map(q => [mid(q % n), mid((q / n) | 0)]);
      if (ends.includes(k)) {
        const e = L[L.length - 1],
          s = Math.max(Math.abs(e[0]), Math.abs(e[1]));
        L.push([(e[0] * H) / s, (e[1] * H) / s]);
      }
      this.lanes.push(this.bendy(L));
    }
    this.towns = this.towns.filter(t => net[t.k]);
    // a village's own streets, off its lane
    for (const t of this.towns) {
      const near = this.lanes.flatMap((L, l) =>
          L.map((q, i) => [q, L[Math.min(i + 1, L.length - 1)], l]).filter(
            ([q]) => Math.hypot(q[0] - t.x, q[1] - t.z) < t.R
          )
        ),
        m = 2 + Math.floor(rng() * 2);
      for (let k = 0; k < m && near.length; k++) {
        const [q, b] = near[Math.floor(rng() * near.length)],
          sg = k % 2 ? 1 : -1,
          a = Math.atan2(b[1] - q[1], b[0] - q[0]) + (sg * Math.PI) / 2 + (rng() - 0.5) * 0.5,
          L = [q.slice()],
          len = lerp(45, 95, rng());
        for (let s = 8; s < len; s += 8) {
          const x = q[0] + Math.cos(a) * s,
            z = q[1] + Math.sin(a) * s;
          if (Math.max(Math.abs(x), Math.abs(z)) > H - 20 || this.sample(this.room, x, z) > -13 || this.wet(x, z, 0.6))
            break;
          L.push([x, z]);
        }
        if (L.length > 4) this.lanes.push(L);
      }
    }
    this.links(go, out, cost, n, mid, net);
    this.laneMap();
    this.build_(rng, B);
  },
  /* the service roads (MAP.service) among the lanes, each run joined to their net as a village is: from a point of it near its middle straight out
     to the routing grid, over nothing taken nor wet, then by the grid; a run with no way out stays as it is */
  links(go, out, cost, n, mid, net) {
    const H = this.half,
      G = PLACE_G;
    for (const r of this.svc || []) {
      this.lanes.push(r.pts);
      if (r.spur) continue;
      const N = r.pts.length,
        order = [...Array(N).keys()]
          .sort((a, b) => Math.abs(a - N / 2) - Math.abs(b - N / 2))
          .filter((_, j) => j % 6 === 0);
      for (const k0 of order) {
        const [x, z] = r.pts[k0],
          [ox, oz] = r.out[k0];
        let k = -1,
          cx = 0,
          cz = 0;
        for (let t = 16; t <= 72 && k < 0; t += 8) {
          const i = Math.floor((x + ox * t + H) / G),
            j = Math.floor((z + oz * t + H) / G);
          if (i < 0 || j < 0 || i >= n || j >= n) break;
          const c = j * n + i;
          if (cost[c] > 0 && out[c]) {
            k = c;
            cx = mid(i);
            cz = mid(j);
          }
        }
        if (k < 0) continue;
        const l = Math.hypot(cx - x, cz - z);
        let clear = true;
        for (let s = 3; s < l && clear; s += 3) {
          const X = x + ((cx - x) * s) / l,
            Z = z + ((cz - z) * s) / l;
          if (this.sample(this.room, X, Z) > -4 || this.wet(X, Z, 0.6)) clear = false;
        }
        if (!clear) continue;
        const w = go(k);
        if (!w) continue;
        for (const c of w) net[c] = 1;
        const L = w.map(c => [mid(c % n), mid((c / n) | 0)]);
        L.push([x, z]);
        this.lanes.push(this.bendy(L));
        break;
      }
    }
  },
  /* m inside a lane's edge, for the ground's shader */
  laneMap() {
    const V = this.v,
      H = this.half,
      lane = (this.lane = new Float32Array(V * V).fill(-12)),
      rc = 4;
    for (const L of this.lanes)
      for (let i = 0; i < L.length - 1; i++) {
        const [ax, az] = L[i],
          [bx, bz] = L[i + 1],
          l2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1,
          i0 = Math.floor((Math.min(ax, bx) + H) / MAP_CELL) - rc,
          i1 = Math.ceil((Math.max(ax, bx) + H) / MAP_CELL) + rc,
          j0 = Math.floor((Math.min(az, bz) + H) / MAP_CELL) - rc,
          j1 = Math.ceil((Math.max(az, bz) + H) / MAP_CELL) + rc;
        for (let j = Math.max(0, j0); j <= Math.min(V - 1, j1); j++)
          for (let q = Math.max(0, i0); q <= Math.min(V - 1, i1); q++) {
            const x = -H + q * MAP_CELL,
              z = -H + j * MAP_CELL,
              t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2, 0, 1),
              d = LANE_W - Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)),
              k = j * V + q;
            if (d > lane[k]) lane[k] = d;
          }
      }
  },
  /* a route of grid cells made a lane: corners cut twice, points every 8 m or so */
  bendy(L) {
    for (let t = 0; t < 2; t++) {
      const o = [L[0]];
      for (let i = 0; i < L.length - 1; i++) {
        const a = L[i],
          b = L[i + 1];
        o.push([lerp(a[0], b[0], 0.25), lerp(a[1], b[1], 0.25)], [lerp(a[0], b[0], 0.75), lerp(a[1], b[1], 0.75)]);
      }
      o.push(L[L.length - 1]);
      L = o;
    }
    return L;
  },
  /* houses along the lanes of every village: x, z, turn, width, depth, height, a random number, kind (0 a house, 1 a tower) */
  build_(rng, B) {
    const out = [],
      at = new Map(),
      key = (x, z) => Math.floor(x / 24) + ',' + Math.floor(z / 24);
    this.built = at;
    const free = (x, z, r) => {
      for (let b = -2; b <= 2; b++)
        for (let a = -2; a <= 2; a++)
          for (const q of at.get(key(x + a * 24, z + b * 24)) || [])
            if (Math.hypot(q[0] - x, q[1] - z) < r + q[2]) return false;
      return true;
    };
    const put = (x, z, a, w, d, h, t) => {
      const r = Math.hypot(w, d) / 2;
      if (
        Math.max(Math.abs(x), Math.abs(z)) > this.half - 16 ||
        this.sample(this.room, x, z) > -r - 7 ||
        this.wet(x, z, 0.9) ||
        !free(x, z, r * 0.86 + 1)
      )
        return false;
      let hi = -1e9,
        lo = 1e9,
        l = -12;
      for (const [u, v] of [
        [0, 0],
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        const X = x + (Math.cos(a) * u * w - Math.sin(a) * v * d) / 2,
          Z = z + (Math.sin(a) * u * w + Math.cos(a) * v * d) / 2,
          y = this.sample(this.h, X, Z);
        hi = Math.max(hi, y);
        lo = Math.min(lo, y);
        l = Math.max(l, this.sample(this.lane, X, Z));
      }
      if (hi - lo > 3.2 || l > -1.2) return false;
      const k = key(x, z);
      if (!at.has(k)) at.set(k, []);
      at.get(k).push([x, z, r]);
      out.push(x, z, a, w, d, h, rng(), t);
      return true;
    };
    for (const t of this.towns) {
      let tower = 0;
      for (const L of this.lanes)
        for (let i = 0, s = 0; i < L.length - 1; i++) {
          const [ax, az] = L[i],
            [bx, bz] = L[i + 1],
            l = Math.hypot(bx - ax, bz - az),
            a = Math.atan2(bz - az, bx - ax);
          if (Math.hypot(ax - t.x, az - t.z) > t.R) continue;
          for (; s < l; s += 15)
            for (const sg of [1, -1]) {
              if (rng() < 0.3) continue;
              const w = lerp(8, 13.5, rng()),
                d = lerp(7, 9.5, rng()),
                h = lerp(3.1, 5.8, rng()),
                o = sg * (LANE_W + 3.2 + d / 2 + rng() * 5),
                x = ax + Math.cos(a) * s - Math.sin(a) * o,
                z = az + Math.sin(a) * s + Math.cos(a) * o;
              if (!tower && i > 0 && put(x, z, a, 9, 17, 6.5, 1)) {
                tower = 1;
                continue;
              }
              put(x, z, a + (rng() < 0.25 ? Math.PI / 2 : 0), w, d, h, 0);
            }
          s -= l;
        }
    }
    this.houses = Float32Array.from(out);
  },
  /* which fields lie where: the shader (js/terrain.js) works out the same grid from the same numbers */
  fieldAt(x, z) {
    const F = this.fld,
      u = (x * F.c + z * F.s) / FIELD.w,
      c = Math.floor(u),
      v = (z * F.c - x * F.s) / FIELD.h + ((((c * 0.618034) % 1) + 1) % 1),
      r = Math.floor(v),
      e = Math.min(u - c, 1 - u + c) * FIELD.w,
      f = Math.min(v - r, 1 - v + r) * FIELD.h;
    return { e: Math.min(e, f), col: e < f, c: e < f ? Math.round(u) : c, r: e < f ? r : Math.round(v) };
  },
  fields(p, B) {
    const V = this.v,
      H = this.half,
      rng = mulberry32(p.seed ^ 0xfa12e),
      a = rng() * TAU,
      f = (this.farm = new Float32Array(V * V));
    this.fld = { c: Math.cos(a), s: Math.sin(a) };
    const R = 3;
    for (let j = 0, k = 0; j < V; j++)
      for (let i = 0; i < V; i++, k++) {
        if (!B.farm || this.room[k] > -14) continue;
        const h = this.h,
          x = -H + i * MAP_CELL,
          z = -H + j * MAP_CELL,
          at = (u, w) => h[clamp(j + w, 0, V - 1) * V + clamp(i + u, 0, V - 1)],
          g = Math.hypot(at(R, 0) - at(-R, 0), at(0, R) - at(0, -R)) / (2 * R * MAP_CELL);
        let tw = 1;
        for (const t of this.towns)
          tw *= smoothstep(
            t.R * 0.62,
            t.R * 0.86,
            Math.hypot(x - t.x, z - t.z) + gnoise(x / 70, z / 70, this.s + 44) * 55
          );
        f[k] =
          tw *
          this.farmland(x, z, B) *
          smoothstep(0.2, 0.13, g) *
          smoothstep(0.3, 0.05, this.forest[k]) *
          smoothstep(-14, -22, this.room[k]) *
          (this.wet(x, z, 1.6) ? 0 : 1);
      }
  },
  farmland(x, z, B) {
    const t = 0.74 - B.farm * 0.42;
    return smoothstep(
      t,
      t + 0.05,
      vnoise(x / 520, z / 520, this.s + 40) * 0.75 + vnoise(x / 160, z / 160, this.s + 41) * 0.25
    );
  },
});
