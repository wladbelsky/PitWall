'use strict';
/* ===== The circuit generator =====
   TRACKGEN.build({ seed, len, elev, cx, vary }) → a closed circuit as plain data. Four dials:
     len   length of a lap, km (2–10)
     elev  0..1 how much it climbs and falls (a few metres … some 150 m)
     cx    0..1 complexity: how many corners, and how many of them are tight. A simple track still has a hard braking
           zone and may have a chicane; a complex one still has its long straight.
     vary  0..1 how much the width changes: 0 the same all the way; 1 wide where cars can brake side by side, narrow where
           they must queue (rolled from the seed when left out)
   How: the outline of a cluster of honeycomb cells (a loop that folds in on itself and never crosses), its corners
   simplified → folds, chicanes, esses and kinks put into its edges → every corner rounded with a radius of its own →
   scaled to the length → the best of several. The heights come after (js/mapgen.js: the track lies on the land).
   Sides: `o` is metres to the RIGHT of the centre line; a positive curvature turns right; seen from above, x right, z down. */
const TRACK_DS = 2; // m between the samples of the centre line
const TG = {
  clear: 48, // m between two parts of the track that are not neighbours along it, centre to centre
  minR: 11, // m, the tightest corner
  width: [11.5, 14], // m; what `vary` may make of it: never under wmin (a street, elsewhere), never over wmax
  wmin: [8.4, 8.8],
  wmax: 19,
  wantCorners: cx => lerp(1.7, 4, cx), // a km
  wantSlow: cx => lerp(0.16, 0.46, cx), // the share of corners under SLOW_R
  line: [
    [12, 2000],
    [6, 800],
    [3, 300],
    [1, 80],
  ],
  omega: 1.25, // the racing line's solver: [samples a step, iterations] coarse to fine (the last at every sample: between nodes 6 m apart the line kept the road's own bend, and a tight chicane has a radius of 13 m); its over-relaxation
  tries: 260,
  good: 9,
  // the floodlights (the user): a level 0…1 rolled from the seed, lower the longer (a km over 2) and the twistier the track, so many of its
  // stretches lit; `seg` m a stretch; the names the race's card gives the level
  light: {
    base: 1.15,
    km: 0.09,
    cx: 0.35,
    spread: 0.5,
    seg: 80,
    names: [
      [0.9, 'Full'],
      [0.25, 'Partial'],
      [-1, 'Pits only'],
    ],
  },
};
const SLOW_R = 42;
/* the pits across, m from the track's edge: the wall, the pit lane's middle, where the garages begin; how deep they are; the paddock's far edge; m a garage is wide */
const PIT = { wall: 3.2, lane: 9.6, half: 3.7, front: 17.6, deep: 12, D: 52, box: 6 };

/* ---- the plan: a polygon ---- */
const HEX_DIR = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
];
function hexCluster(rng, K, spread) {
  const key = (q, r) => q + ',' + r,
    set = new Map([[key(0, 0), [0, 0]]]);
  while (set.size < K) {
    const cand = new Map();
    for (const [q, r] of set.values())
      for (const [a, b] of HEX_DIR) {
        const k = key(q + a, r + b);
        if (!set.has(k)) cand.set(k, [q + a, r + b]);
      }
    const list = [];
    let sum = 0;
    for (const [q, r] of cand.values()) {
      let runs = 0,
        n = 0;
      const on = HEX_DIR.map(([a, b]) => set.has(key(q + a, r + b)));
      for (let i = 0; i < 6; i++) {
        if (on[i]) n++;
        if (on[i] && !on[(i + 5) % 6]) runs++;
      }
      if (runs !== 1 || n > 4) continue; // keeps the cluster without holes and pinches
      const x = Math.sqrt(3) * (q + r / 2),
        y = 1.5 * r,
        w = Math.exp((n - 1) * lerp(1.1, -1.5, spread)) / (1 + 0.05 * (x * x + y * y));
      list.push([q, r, w]);
      sum += w;
    }
    if (!list.length) break;
    let t = rng() * sum,
      p = list[0];
    for (const c of list) {
      p = c;
      if ((t -= c[2]) <= 0) break;
    }
    set.set(key(p[0], p[1]), [p[0], p[1]]);
  }
  // its outline: the sides no other cell shares, chained
  const next = new Map(),
    pos = new Map(),
    ck = (x, y) => Math.round(x / (Math.sqrt(3) / 2)) + ',' + Math.round(y * 2);
  const corner = (q, r, i) => {
    const a = (60 * i - 30) * DEG,
      x = Math.sqrt(3) * (q + r / 2) + Math.cos(a),
      y = 1.5 * r + Math.sin(a),
      k = ck(x, y);
    if (!pos.has(k)) pos.set(k, [x, y]);
    return k;
  };
  for (const [q, r] of set.values())
    for (let i = 0; i < 6; i++)
      if (!set.has(key(q + HEX_DIR[i][0], r + HEX_DIR[i][1]))) next.set(corner(q, r, i), corner(q, r, i + 1));
  const first = next.keys().next().value,
    out = [];
  let k = first;
  do {
    out.push(pos.get(k).slice());
    k = next.get(k);
  } while (k !== first && out.length < 400);
  return out;
}
/* a closed polygon simplified (Ramer–Douglas–Peucker between its two farthest corners) */
function simplifyLoop(P, eps) {
  let a = 0,
    b = 1,
    best = 0;
  for (let i = 0; i < P.length; i++)
    for (let j = i + 1; j < P.length; j++) {
      const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]);
      if (d > best) {
        best = d;
        a = i;
        b = j;
      }
    }
  const rdp = Q => {
    const [x0, y0] = Q[0],
      [x1, y1] = Q[Q.length - 1],
      L = Math.hypot(x1 - x0, y1 - y0) || 1;
    let m = 0,
      mi = 0;
    for (let i = 1; i < Q.length - 1; i++) {
      const d = Math.abs((Q[i][0] - x0) * (y1 - y0) - (Q[i][1] - y0) * (x1 - x0)) / L;
      if (d > m) {
        m = d;
        mi = i;
      }
    }
    return m > eps
      ? rdp(Q.slice(0, mi + 1))
          .slice(0, -1)
          .concat(rdp(Q.slice(mi)))
      : [Q[0], Q[Q.length - 1]];
  };
  return rdp(P.slice(a, b + 1))
    .slice(0, -1)
    .concat(rdp(P.slice(b).concat(P.slice(0, a + 1))).slice(0, -1));
}
const segHit = (a, b, c, d) => {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};
function simplePoly(P) {
  const n = P.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++)
      if ((j + 1) % n !== i && segHit(P[i], P[(i + 1) % n], P[j], P[(j + 1) % n])) return false;
  return true;
}
/* ---- a figure of eight (the user, 2026-12-10: to be tried, kept if it comes out well, and rare) ---- */
const segX = (a, b, c, d) => {
  const r0 = b[0] - a[0],
    r1 = b[1] - a[1],
    s0 = d[0] - c[0],
    s1 = d[1] - c[1],
    den = r0 * s1 - r1 * s0;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s1 - (c[1] - a[1]) * s0) / den,
    u = ((c[0] - a[0]) * r1 - (c[1] - a[1]) * r0) / den;
  return t > 0 && t < 1 && u > 0 && u < 1 ? [t, u] : null;
};
/* every pair of a polygon's edges that cross: [i, j, where along i, where along j] */
function crossings(P) {
  const n = P.length,
    out = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if ((j + 1) % n === i) continue;
      const h = segX(P[i], P[(i + 1) % n], P[j], P[(j + 1) % n]);
      if (h) out.push([i, j, h[0], h[1]]);
    }
  return out;
}
/* the outline twisted into an eight: two of its edges across it (a→b … c→d) joined across instead (a→c, b→d), the way between them run
   backwards — the two new edges cross once, in their middle third, at 60–120°, and nothing else crosses; the two loops alike within 30/70, the
   new edges long. One of the few best, by the draw */
function twist(B, rng) {
  const n = B.length,
    E = (P, i) => Math.hypot(P[(i + 1) % P.length][0] - P[i][0], P[(i + 1) % P.length][1] - P[i][1]),
    cand = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if ((j + 1) % n === i || j - i < 2 || n - (j - i) < 2) continue;
      const P = B.slice(0, i + 1).concat(B.slice(i + 1, j + 1).reverse(), B.slice(j + 1)),
        X = crossings(P);
      if (X.length !== 1 || X[0][0] !== i || X[0][1] !== j) continue;
      const [, , t, u] = X[0];
      if (t < 0.3 || t > 0.7 || u < 0.3 || u > 0.7) continue;
      const a1 = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]),
        a2 = Math.atan2(P[(j + 1) % n][1] - P[j][1], P[(j + 1) % n][0] - P[j][0]),
        x = Math.abs(angleWrap(a1 - a2)),
        ang = Math.min(x, Math.PI - x);
      if (ang < 60 * DEG) continue;
      let all = 0,
        one = 0;
      for (let k = 0; k < n; k++) {
        const e = E(P, k);
        all += e;
        if (k > i && k < j) one += e;
      }
      const ei = E(P, i),
        ej = E(P, j),
        lobe = (one + t * ei + (1 - u) * ej) / all;
      if (lobe < 0.3 || lobe > 0.7 || Math.min(ei, ej) < all * 0.11) continue;
      cand.push([Math.abs(ang - Math.PI / 2) + Math.abs(lobe - 0.5) * 2 + Math.abs(t - 0.5) + Math.abs(u - 0.5), P]);
    }
  if (!cand.length) return null;
  cand.sort((a, b) => a[0] - b[0]);
  return cand[Math.floor(rng() * Math.min(3, cand.length))][1];
}
/* where a closed line of samples crosses itself: { i: [the two samples], x, z, ang (rad between the two ways, 0 … π/2) } — the first found */
function crossAt(T, step = 4) {
  const { x, z, N } = T,
    G = new Map(),
    cs = 30,
    c = v => Math.floor(v / cs) + 8192,
    P = k => [x[k % N], z[k % N]]; // the segments in a grid of 30 m: only those in one cell are tried
  for (let i = 0; i < N; i += step) {
    const j = (i + step) % N;
    for (let a = c(Math.min(x[i], x[j])); a <= c(Math.max(x[i], x[j])); a++)
      for (let b = c(Math.min(z[i], z[j])); b <= c(Math.max(z[i], z[j])); b++) {
        const k = a * 16384 + b;
        if (!G.has(k)) G.set(k, []);
        G.get(k).push(i);
      }
  }
  for (const L of G.values())
    for (let p = 0; p < L.length; p++)
      for (let q = p + 1; q < L.length; q++) {
        const i = Math.min(L[p], L[q]),
          j = Math.max(L[p], L[q]);
        if (j - i < 2 * step || N - (j - i) < 2 * step) continue;
        const h = segX(P(i), P(i + step), P(j), P(j + step));
        if (!h) continue;
        const a = Math.round(i + h[0] * step) % N,
          b = Math.round(j + h[1] * step) % N,
          d = Math.abs(T.tx[a] * T.tx[b] + T.tz[a] * T.tz[b]);
        return { i: [a, b], x: x[a], z: z[a], ang: Math.acos(Math.min(1, d)) };
      }
  return null;
}
/* the polygon of one try, in metres at `scale` m a cell. A vertex: [x, z, radius wanted (0: drawn by its angle), kind] */
function planPoly(base, scale, seed, cx, main, keep) {
  const rng = mulberry32(seed),
    n = base.length,
    P = base.map(p => [p[0] * scale, p[1] * scale]),
    out = [];
  const E = i => Math.hypot(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1]);
  const order = P.map((_, i) => i).sort((a, b) => E(b) - E(a)),
    chic = new Set();
  let folds = 0;
  const maxFolds = cx < 0.3 ? 0 : cx < 0.6 ? 1 : 2,
    pCh = lerp(0.62, 0.42, cx);
  for (const i of order)
    if (i !== main && E(i) > 430 && chic.size < 2 && rng() < pCh * (chic.size ? 0.35 : 1)) chic.add(i);
  for (let i = 0; i < n; i++) {
    const a = P[i],
      b = P[(i + 1) % n],
      L = E(i),
      tx = (b[0] - a[0]) / L,
      tz = (b[1] - a[1]) / L,
      rx = -tz,
      rz = tx;
    const at = (s, o, R, k) => out.push([a[0] + tx * s + rx * o, a[1] + tz * s + rz * o, R || 0, k || '']);
    at(0, 0, base[i][2] || 0);
    const r0 = rng(),
      r1 = rng(),
      r2 = rng(),
      r3 = rng(),
      r4 = rng(),
      sg = r4 < 0.5 ? -1 : 1; // the same draws whatever the branch: a change of scale keeps the character
    if (i === main || (keep && keep.has(i)))
      continue; /* the main straight, an eight's two crossing straights: as they are */
    if (chic.has(i)) {
      // a chicane: a quick left-right, the straight goes on beside itself — or a bus stop, back onto its line
      // two kinds (the user): a quick one, a step about the road's width, cut over the kerbs; and a tight one as at the old fast circuits — a
      // big step in a few metres, braked for hard (~230 km/h to ~90), cut from apex to apex but no way through. Which, from a draw already made
      // (the others stay as they were). Of the tight ones some are long, as at the oldest fast circuits (the user, 2026-12-09): two corners of
      // 72–83° 30–40 m apart, the straight going on 28–40 m beside itself — nothing to cut, braked down to ~70; never a bus stop
      const tight = (r3 * 7.13) % 1 < 0.5,
        long = tight && (r0 * 11.7) % 1 < 0.45,
        s = L * lerp(0.42, 0.72, r0),
        d = (long ? lerp(28, 40, r1) : tight ? lerp(17, 23, r1) : lerp(7, 13, r1)) * sg,
        l = long ? lerp(5, 10, r2) : tight ? lerp(7, 11, r2) : lerp(14, 26, r2),
        R = long ? lerp(12, 16, r3) : tight ? lerp(11, 13, r3) : lerp(12, 22, r3);
      if (long || r2 < 0.45 || L < 560) {
        at(s, 0, R, 'chicane');
        at(s + l, d, R, 'chicane');
        if (L - s - l > 90) at(s + l + 60, d * 0.97, 400);
      } else {
        const m = lerp(34, 60, r1);
        at(s, 0, R, 'chicane');
        at(s + l, d, R, 'chicane');
        at(s + l + m, d, R, 'chicane');
        at(s + 2 * l + m, 0, R, 'chicane');
      }
    } else if (L > 420 && folds < maxFolds && r0 < lerp(0.1, 0.6, cx)) {
      // a fold: off the edge, round a hairpin and back
      folds++;
      const g = lerp(120, 240, r1),
        D = Math.min(lerp(160, 330, r2), L * 0.6),
        s = L * lerp(0.34, 0.6, r3),
        sk = (((r4 * 7) % 1) - 0.5) * D * 1.1,
        tip = lerp(62, 105, r2); // leaning over, narrower at its tip
      at(s - g / 2, 0, lerp(30, 90, r1));
      at(s - tip / 2 + sk, D * sg, 0, 'hairpin');
      at(s + tip / 2 + sk, D * lerp(0.8, 1.12, r3) * sg, 0, 'hairpin');
      at(s + g / 2 + 18, 0, lerp(30, 110, r2));
    } else if (L > 250 && r0 < lerp(0.1, 0.5, cx)) {
      // esses: from side to side
      const m = clamp(Math.floor(L / lerp(120, 82, r1)) - 1, 2, 2 + Math.round(cx * 3)),
        st = Math.min((L * 0.8) / (m + 1), 120),
        s0 = (L - st * (m - 1)) / 2;
      for (let k = 0; k < m; k++)
        at(
          s0 + k * st,
          (k % 2 ? -1 : 1) * sg * lerp(0.13, 0.26, r2) * st,
          lerp(40, 105, r3) * (0.8 + 0.5 * ((r1 * 13 + k * 0.37) % 1)),
          'esses'
        );
    } else if (L > 170 && r0 > 0.3)
      at(L * lerp(0.36, 0.64, r1), sg * L * lerp(0.035, 0.11, r2), lerp(300, 1100, r3), 'kink'); // a bend taken flat: few straights are dead straight
  }
  return out;
}
/* every corner of the polygon gets its radius; null if one does not fit. → [{ p, R, t, th }] */
function roundPoly(P, seed, cx) {
  const rng = mulberry32(seed ^ 0x2f6e2b1),
    n = P.length,
    out = [],
    len = P.map((p, i) => Math.hypot(P[(i + 1) % n][0] - p[0], P[(i + 1) % n][1] - p[1]));
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n],
      p = P[i],
      b = P[(i + 1) % n],
      la = len[(i + n - 1) % n],
      lb = len[i];
    const th = angleWrap(Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0])),
      T = Math.abs(th),
      u = rng(),
      v = rng();
    if (T > 164 * DEG || la < 6 || lb < 6) return null;
    const pSlow = lerp(0.2, 0.46, cx),
      pMed = lerp(0.38, 0.36, cx);
    let R = p[2];
    if (!R)
      R =
        T < 24 * DEG
          ? lerp(160, 520, v)
          : u < pSlow
            ? lerp(14, 34, v)
            : u < pSlow + pMed
              ? lerp(40, 92, v)
              : lerp(100, 260, v);
    if (p[3] === 'hairpin') R = lerp(16, 40, v);
    if (T > 118 * DEG) R = Math.min(R, 46);
    const room = Math.min(la, lb) * 0.47,
      k = Math.tan(T / 2);
    if (R * k > room) R = room / k;
    if (R < TG.minR * 0.95 && T > 8 * DEG) return null;
    out.push({ x: p[0], z: p[1], R, th, t: R * k });
  }
  return out;
}
const roundLen = (P, C) => {
  let L = 0;
  for (let i = 0; i < P.length; i++) {
    const j = (i + 1) % P.length;
    L += Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]) - 2 * C[i].t + C[i].R * Math.abs(C[i].th);
  }
  return L;
};
/* the rounded polygon as points every `ds` m or so */
function roundPts(C, ds) {
  const out = [],
    n = C.length;
  for (let i = 0; i < n; i++) {
    const c = C[i],
      b = C[(i + 1) % n],
      a = C[(i + n - 1) % n];
    const ha = Math.atan2(c.z - a.z, c.x - a.x),
      hb = Math.atan2(b.z - c.z, b.x - c.x),
      T = Math.abs(c.th),
      m = Math.max(1, Math.ceil((c.R * T) / ds)),
      sg = Math.sign(c.th) || 1;
    const sx = c.x - Math.cos(ha) * c.t,
      sz = c.z - Math.sin(ha) * c.t,
      ox = sx - Math.sin(ha) * c.R * sg,
      oz = sz + Math.cos(ha) * c.R * sg; // the arc's centre: to the right for a right turn
    for (let k = 0; k <= m; k++) {
      const h = ha + (c.th * k) / m;
      out.push([ox + Math.sin(h) * c.R * sg, oz - Math.cos(h) * c.R * sg]);
    }
    const ex = c.x + Math.cos(hb) * c.t,
      ez = c.z + Math.sin(hb) * c.t,
      L = Math.hypot(b.x - c.x, b.z - c.z) - c.t - b.t,
      q = Math.floor(L / ds);
    for (let k = 1; k < q; k++) out.push([ex + (Math.cos(hb) * L * k) / q, ez + (Math.sin(hb) * L * k) / q]);
  }
  return out;
}
/* a closed line laid out again in n even steps */
function resampleLoop(P, ds) {
  const n = P.length,
    S = [0];
  for (let i = 0; i < n; i++) {
    const b = P[(i + 1) % n];
    S.push(S[i] + Math.hypot(b[0] - P[i][0], b[1] - P[i][1]));
  }
  const L = S[n],
    N = Math.round(L / ds),
    x = new Float64Array(N),
    z = new Float64Array(N);
  for (let i = 0, k = 0; i < N; i++) {
    const s = (L * i) / N;
    while (S[k + 1] < s) k++;
    const t = (s - S[k]) / (S[k + 1] - S[k] || 1),
      a = P[k],
      b = P[(k + 1) % n];
    x[i] = lerp(a[0], b[0], t);
    z[i] = lerp(a[1], b[1], t);
  }
  return { x, z, N, L, ds: L / N };
}
/* heading, normal and curvature of a closed line of even steps */
function measure(T) {
  const { x, z, N } = T;
  let L = 0;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    L += Math.hypot(x[j] - x[i], z[j] - z[i]);
  }
  T.L = L;
  T.ds = L / N;
  T.tx = new Float64Array(N);
  T.tz = new Float64Array(N);
  const k = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = (i + N - 1) % N,
      b = (i + 1) % N,
      dx = x[b] - x[a],
      dz = z[b] - z[a],
      l = Math.hypot(dx, dz);
    T.tx[i] = dx / l;
    T.tz[i] = dz / l;
  }
  for (let i = 0; i < N; i++) {
    const a = (i + N - 1) % N,
      b = (i + 1) % N;
    k[i] = Math.asin(clamp(T.tx[a] * T.tz[b] - T.tz[a] * T.tx[b], -1, 1)) / (2 * T.ds);
  }
  T.k = smoothLoop(k, 1.5);
  return T;
}
/* corners easing in and out: tight ones are smoothed a little, wide ones more */
function ease(T) {
  const { N, ds } = T,
    w = new Float64Array(N);
  for (let i = 0; i < N; i++) w[i] = smoothstep(1 / 45, 1 / 150, Math.abs(T.k[i]));
  let m = Float64Array.from(w);
  const r = Math.round(26 / ds);
  for (let i = 0; i < N; i++) for (let j = -r; j <= r; j += 2) m[i] = Math.min(m[i], w[(i + j + N) % N]); // a tight corner keeps its neighbourhood
  m = smoothLoop(m, 10 / ds);
  const xs = smoothLoop(T.x, 3.2 / ds),
    zs = smoothLoop(T.z, 3.2 / ds),
    xb = smoothLoop(T.x, 17 / ds),
    zb = smoothLoop(T.z, 17 / ds);
  for (let i = 0; i < N; i++) {
    T.x[i] = lerp(xs[i], xb[i], m[i]);
    T.z[i] = lerp(zs[i], zb[i], m[i]);
  }
  return T;
}
/* the nearest other part of the track for every sample (parts closer than `skip` m along it do not count) */
function clearance(T, skip = 150, step = 5) {
  const { x, z, N, ds } = T,
    out = new Float64Array(N).fill(1e9),
    sk = skip / ds,
    X = T.cross,
    w = 130 / ds,
    nr = (i, c) => {
      const d = Math.abs(i - c);
      return Math.min(d, N - d) < w;
    },
    ex = (i, j) => X && ((nr(i, X.i[0]) && nr(j, X.i[1])) || (nr(i, X.i[1]) && nr(j, X.i[0])));
  let min = 1e9; // an eight's two ways where they cross are not each other's neighbours
  for (let i = 0; i < N; i += step) {
    for (let j = i + step; j < N; j += step) {
      const a = j - i;
      if (Math.min(a, N - a) < sk || ex(i, j)) continue;
      const d = Math.hypot(x[i] - x[j], z[i] - z[j]);
      if (d < out[i]) out[i] = d;
      if (d < out[j]) out[j] = d;
      if (d < min) min = d;
    }
  }
  for (let i = 0; i < N; i++)
    if (i % step) {
      const a = i - (i % step),
        b = (a + step) % N < step && a + step >= N ? 0 : a + step;
      out[i] = Math.min(out[a], out[b]);
    }
  T.clear = out;
  return min;
}
/* the corners: stretches that keep turning one way. [{ i0, i1, ia (the tightest), R, ang (rad, + right) }] */
function findCorners(T) {
  const { N, ds, k } = T,
    K = 1 / 420,
    runs = [];
  let st = 0;
  while (st < N && Math.abs(k[st]) > K) st++;
  if (st === N) st = 0;
  for (let n = 0, cur = null; n <= N; n++) {
    const i = (st + n) % N,
      s = n < N && Math.abs(k[i]) > K ? Math.sign(k[i]) : 0;
    if (cur && s !== cur.sg) {
      runs.push(cur);
      cur = null;
    }
    if (s && !cur) cur = { i0: st + n, i1: st + n, sg: s, ang: 0, km: 0, ia: 0 };
    if (cur) {
      cur.i1 = st + n;
      cur.ang += k[i] * ds;
      if (Math.abs(k[i]) > cur.km) {
        cur.km = Math.abs(k[i]);
        cur.ia = st + n;
      }
    }
  }
  const out = [];
  for (const r of runs) {
    const p = out[out.length - 1];
    if (p && p.sg === r.sg && (r.i0 - p.i1) * ds < 24) {
      p.i1 = r.i1;
      p.ang += r.ang;
      if (r.km > p.km) {
        p.km = r.km;
        p.ia = r.ia;
      }
    } else out.push(r);
  }
  return out
    .filter(c => Math.abs(c.ang) > 13 * DEG)
    .map(c => ({ i0: c.i0 % N, i1: c.i1 % N, ia: c.ia % N, n: c.i1 - c.i0 + 1, R: 1 / c.km, ang: c.ang }));
}
/* ---- the racing line: the offset of least bending within the track, coarse to fine; room: [left, right] metres more where a kerb may be
   run over (`TRACKGEN.kerbRoom`) ---- */
/* The bending is the line's own curvature: how its unit tangent turns, a step to the next (each step its own length, `h`). Plain second
   differences of the points (as it was) also counted how the points crowd together on the inside of a corner, where every step along the
   middle is a shorter one beside it: that cost kept the line off the inside of every tight corner, and in a chicane in the middle of the
   road, two sharp turns where one could cut from apex to apex (the user, twice). */
function racingLine(T, margin = 1.35, room = null) {
  const { N } = T;
  let o = null,
    M = 0;
  // how far the line may go, each side: never past what is allowed, and without the step where a kerb's room begins (the least within 8 m,
  // then evened out over as much: the line lies along this at an apex and took its shape, a notch before every kerb)
  const soft = side => {
      const r = 4,
        a = new Float64Array(N),
        b = new Float64Array(N);
      for (let i = 0; i < N; i++) {
        let m = 1e9;
        for (let j = -r; j <= r; j++) {
          const k = (i + j + N) % N;
          m = Math.min(m, T.w[k] / 2 - margin + (room ? room[side][k] : 0));
        }
        a[i] = m;
      }
      for (let p = 0; p < 2; p++) {
        for (let i = 0; i < N; i++) {
          let q = 0;
          for (let j = -r / 2; j <= r / 2; j++) q += a[(i + j + N) % N];
          b[i] = q / (r + 1);
        }
        a.set(b);
      }
      return a;
    },
    LO = soft(0),
    HI = soft(1);
  for (const [st, its] of TG.line) {
    const n = Math.floor(N / st),
      q = new Float64Array(n),
      ix = new Int32Array(n),
      lim = new Float64Array(n),
      lo = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      ix[i] = Math.round((i * N) / n) % N;
      lim[i] = HI[ix[i]];
      lo[i] = -LO[ix[i]];
      q[i] = o
        ? (() => {
            const f = (i * M) / n,
              a = Math.floor(f) % M;
            return lerp(o[a], o[(a + 1) % M], f - Math.floor(f));
          })()
        : 0;
    }
    const X = new Float64Array(n),
      Z = new Float64Array(n),
      rx = new Float64Array(n),
      rz = new Float64Array(n),
      h = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      rx[i] = -T.tz[ix[i]];
      rz[i] = T.tx[ix[i]];
      X[i] = T.x[ix[i]] + rx[i] * q[i];
      Z[i] = T.z[ix[i]] + rz[i] * q[i];
    }
    const seg = j => {
      const k = (j + 1) % n;
      h[j] = Math.max(1e-3, Math.hypot(X[k] - X[j], Z[k] - Z[j]));
    };
    for (let i = 0; i < n; i++) seg(i);
    for (let it = 0; it < its; it++)
      for (let i = 0; i < n; i++) {
        // the three turns of the tangent that point i is part of (at b, i, c), each weighed by the length it stands for (∫κ² ds); the point that
        // makes them least, its neighbours and the steps' lengths held; then along the normal only, inside the road
        const a = (i + n - 2) % n,
          b = (i + n - 1) % n,
          c = (i + 1) % n,
          d = (i + 2) % n,
          hA = h[a],
          hB = h[b],
          hC = h[i],
          hD = h[c];
        const wa = 2 / (hA + hB),
          wb = 2 / (hB + hC),
          wc = 2 / (hC + hD),
          ka = 1 / hB,
          kb = 1 / hC + 1 / hB,
          kc = 1 / hC,
          sw = wa * ka * ka + wb * kb * kb + wc * kc * kc;
        const sx =
          wa * ka * (-X[b] / hB - (X[b] - X[a]) / hA) -
          wb * kb * (X[c] / hC + X[b] / hB) +
          wc * kc * ((X[d] - X[c]) / hD - X[c] / hC);
        const sz =
          wa * ka * (-Z[b] / hB - (Z[b] - Z[a]) / hA) -
          wb * kb * (Z[c] / hC + Z[b] / hB) +
          wc * kc * ((Z[d] - Z[c]) / hD - Z[c] / hC);
        const gx = -sx / sw - X[i],
          gz = -sz / sw - Z[i];
        const v = clamp(q[i] + (gx * rx[i] + gz * rz[i]) * TG.omega, lo[i], lim[i]);
        q[i] = v;
        X[i] = T.x[ix[i]] + rx[i] * v;
        Z[i] = T.z[ix[i]] + rz[i] * v;
        seg(b);
        seg(i);
      }
    o = q;
    M = n;
  }
  const full = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const f = (i * M) / N,
      a = Math.floor(f) % M;
    full[i] = lerp(o[a], o[(a + 1) % M], f - Math.floor(f));
  }
  return smoothLoop(full, 1);
}
/* how fast a GT car goes round: grip with a little downforce, power, brakes; two laps so the ends meet */
const CAR = {
  grip: 14.4,
  aero: 0.0017,
  gripMax: 21,
  pow: 272,
  drag: 0.0006,
  acc: 5.8,
  brake: 13,
  brakeAero: 0.0014,
  vmax: 77,
};
/* The line's bend is measured where it is: from a sample to the next, hardly smoothed. Over 6 m each way and smoothed over 5 more, the short
   tight arcs of a line cut from apex to apex were not seen: a chicane was "taken" at 96 km/h on a radius of 17 m, 41 m/s² across (the user:
   the cars jerked through it and ran on to the grass). */
function speedProfile(T, G = 1) {
  // G: less grip in the rain
  const { N, ds, line } = T,
    X = new Float64Array(N),
    Z = new Float64Array(N),
    v = new Float64Array(N),
    thr = new Float64Array(N),
    brk = new Float64Array(N),
    seg = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    X[i] = T.x[i] - T.tz[i] * line[i];
    Z[i] = T.z[i] + T.tx[i] * line[i];
  }
  const K = new Float64Array(N),
    st = 1;
  for (let i = 0; i < N; i++) {
    const a = (i + N - st) % N,
      b = (i + st) % N,
      ax = X[i] - X[a],
      az = Z[i] - Z[a],
      bx = X[b] - X[i],
      bz = Z[b] - Z[i];
    K[i] = Math.atan2(ax * bz - az * bx, ax * bx + az * bz) / ((Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2);
    seg[i] = Math.hypot(X[(i + 1) % N] - X[i], Z[(i + 1) % N] - Z[i]);
  }
  const Ks = smoothLoop(K, 1);
  for (let i = 0; i < N; i++) {
    const k = Math.abs(Ks[i]),
      d = k - CAR.aero,
      bk = T.steep ? Math.abs(T.steep[i]) * 12.7 : 0;
    v[i] = Math.min(
      CAR.vmax,
      Math.sqrt(G * Math.min(d > 1e-5 ? (CAR.grip + bk) / d : 1e6, (CAR.gripMax + bk) / Math.max(k, 1e-5)))
    );
  } // a banked corner (`steep`) holds the car with 1.3 g tan θ more
  const top = Float64Array.from(v);
  for (let n = 2 * N; n > 0; n--) {
    const i = n % N,
      j = (i + 1) % N;
    v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * seg[i] * G * (CAR.brake + CAR.brakeAero * v[j] * v[j])));
  }
  for (let n = 0; n < 2 * N; n++) {
    const i = n % N,
      j = (i + 1) % N,
      a = Math.min(CAR.acc, CAR.pow / v[i]) - CAR.drag * v[i] * v[i];
    v[j] = Math.min(v[j], Math.sqrt(Math.max(1, v[i] * v[i] + 2 * seg[i] * Math.max(a, -1))));
  }
  let t = 0,
    full = 0;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N,
      a = (v[j] * v[j] - v[i] * v[i]) / (2 * seg[i]);
    t += seg[i] / Math.max(1, (v[i] + v[j]) / 2);
    thr[i] = (a > -0.6 && v[i] < top[i] * 0.985) || v[i] > CAR.vmax * 0.97 ? 1 : 0;
    brk[i] = clamp(-a / 12, 0, 1);
    full += thr[i];
  }
  return { v, K: Ks, brk: smoothLoop(brk, 4), lap: t, full: full / N };
}

const TRACKGEN = {
  /* the dials a seed rolls by itself (a race calendar's random track) */
  vary(seed) {
    const r = mulberry32(seed ^ 0x3a1e);
    return r() < 0.25 ? 0 : +lerp(0.4, 1, r()).toFixed(2);
  }, // one circuit in four keeps one width
  roll(seed) {
    const r = mulberry32(seed ^ 0x5eed),
      o = {
        seed,
        biome: BIOME_KEYS[Math.floor(mulberry32(seed ^ 0xb10e)() * BIOME_KEYS.length)],
        len: +(r() < 0.1 ? lerp(7, 10, r()) : lerp(2.2, 6.8, (r() + r()) / 2)).toFixed(2),
        elev: +(r() ** 1.2).toFixed(2),
        cx: +r().toFixed(2),
        vary: this.vary(seed),
      };
    o.eight = !BIOMES[o.biome].street && mulberry32(seed ^ 0x8e1f)() < 0.05;
    return o;
  }, // one circuit in twenty but the street ones an eight (a stream of its own: every other seed as it was)
  /* the plan of one try, or null */
  attempt(seed, len, cx, eight) {
    const rng = mulberry32(seed),
      L = len * 1000,
      lf = clamp((len - 2) / 6, 0, 1.3);
    const K = Math.max(2, Math.round(lerp(2.4, 6.2, cx) * lerp(0.62, 1.4, lf) + rng() * 2)),
      spread = clamp(lerp(0.1, 0.85, cx) + (rng() - 0.5) * 0.4, 0, 1);
    const jit = rng() * 0.12 + 0.2;
    let B = hexCluster(rng, K, spread).map(p => [p[0] + (rng() - 0.5) * 2 * jit, p[1] + (rng() - 0.5) * 2 * jit]);
    B = simplifyLoop(B, lerp(0.6, 0.42, cx) * lerp(0.85, 1.2, rng()));
    const sx = lerp(1, 1.75, rng() ** 1.4),
      rot = rng() * TAU,
      c = Math.cos(rot),
      s = Math.sin(rot),
      mir = rng() < 0.3 ? -1 : 1;
    B = B.map(([x, y]) => {
      x *= sx * mir;
      return [x * c - y * s, x * s + y * c];
    });
    if (mir < 0) B.reverse(); // seven circuits in ten run clockwise… the outline does, and a mirrored one stays so
    if (rng() < 0.3) B.reverse();
    if (B.length < 4 || !simplePoly(B)) return null;
    if (eight && !(B = twist(B, rng))) return null;
    B = this.sweep(B, rng, lerp(0.72, 0.42, cx));
    let keep = null;
    if (eight) {
      const X = crossings(B);
      if (X.length !== 1) return null;
      keep = new Set([X[0][0], X[0][1]]);
    } // an eight's crossing straights keep their features out
    const n = B.length,
      E = B.map((p, i) => Math.hypot(B[(i + 1) % n][0] - p[0], B[(i + 1) % n][1] - p[1])),
      main = E.indexOf(Math.max(...E.map((e, i) => (keep && keep.has(i) ? 0 : e)))),
      per = E.reduce((a, b) => a + b, 0);
    // the scale that gives the length (the features are in metres, so it is found by steps)
    const sub = (seed ^ 0x9e3779b9) >>> 0;
    let k = L / per,
      P,
      C;
    for (let it = 0; it < 14; it++) {
      P = planPoly(B, k, sub, cx, main, keep);
      C = roundPoly(P, sub, cx);
      if (!C) {
        k *= 1.03;
        continue;
      }
      const r = L / roundLen(P, C);
      if (Math.abs(r - 1) < 0.004) break;
      k *= lerp(1, r, 0.8);
    }
    if (!C || (eight ? crossings(P).length !== 1 : !simplePoly(P))) return null;
    const fit = L / roundLen(P, C);
    if (Math.abs(fit - 1) > 0.06) return null;
    let T = resampleLoop(roundPts(C, TRACK_DS), TRACK_DS);
    measure(T);
    ease(T);
    const f = L / measure(T).L;
    let cxm = 0,
      czm = 0,
      x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (let i = 0; i < T.N; i++) {
      x0 = Math.min(x0, T.x[i]);
      x1 = Math.max(x1, T.x[i]);
      z0 = Math.min(z0, T.z[i]);
      z1 = Math.max(z1, T.z[i]);
    }
    cxm = (x0 + x1) / 2;
    czm = (z0 + z1) / 2;
    const pts = [];
    for (let i = 0; i < T.N; i++) pts.push([(T.x[i] - cxm) * f, (T.z[i] - czm) * f]);
    T = measure(resampleLoop(pts, TRACK_DS));
    T.hx = ((x1 - x0) / 2) * f;
    T.hz = ((z1 - z0) / 2) * f;
    let km = 0;
    for (let i = 0; i < T.N; i++) km = Math.max(km, Math.abs(T.k[i]));
    if (km > 1 / TG.minR) return null;
    if (eight && !this.eightOk(T)) return null;
    if (clearance(T) < TG.clear) return null;
    T.minR = 1 / km;
    T.corners = findCorners(T);
    return T;
  },
  /* some corners become long sweeps: the corner cut off, two wider ones in its place (a double apex, a carousel, a tightening bend) */
  sweep(B, rng, p) {
    const n = B.length,
      E = B.map((q, i) => Math.hypot(B[(i + 1) % n][0] - q[0], B[(i + 1) % n][1] - q[1])),
      m = E.indexOf(Math.max(...E)),
      out = [];
    for (let i = 0; i < n; i++) {
      const a = B[(i + n - 1) % n],
        q = B[i],
        b = B[(i + 1) % n],
        T = Math.abs(angleWrap(Math.atan2(b[1] - q[1], b[0] - q[0]) - Math.atan2(q[1] - a[1], q[0] - a[0]))),
        u = rng(),
        f = lerp(0.14, 0.4, rng()),
        g = lerp(0.14, 0.4, rng()),
        v = rng(),
        w = rng();
      if (u > p || T < 48 * DEG) {
        out.push(q);
        continue;
      }
      const fa = (i + n - 1) % n === m ? f * 0.35 : f,
        fb = i === m ? g * 0.35 : g;
      out.push(
        [lerp(q[0], a[0], fa), lerp(q[1], a[1], fa), lerp(55, 260, v * v)],
        [lerp(q[0], b[0], fb), lerp(q[1], b[1], fb), lerp(55, 260, w * w)]
      );
    }
    return out;
  },
  /* how near a plan comes to what its complexity asks for (the less the better) */
  score(T, len, cx) {
    const n = T.corners.length / len,
      slow = T.corners.filter(c => c.R < SLOW_R).length / Math.max(1, T.corners.length);
    let st = 0,
      run = 0;
    for (let i = 0; i < 2 * T.N; i++) {
      run = Math.abs(T.k[i % T.N]) < 1 / 700 ? run + T.ds : 0;
      if (run > st) st = run;
    }
    T.straight = Math.min(st, T.L);
    const want = clamp(T.L * 0.13, 380, 1050),
      hard = T.corners.some(c => c.R < SLOW_R && Math.abs(c.ang) > 50 * DEG) ? 0 : 1.2;
    return (
      Math.abs(n - TG.wantCorners(cx)) / 0.8 +
      Math.abs(slow - TG.wantSlow(cx)) * 3 +
      Math.max(0, want - st) / 200 +
      Math.max(0, st - 1250) / 260 +
      hard +
      Math.max(0, Math.max(T.hx, T.hz) / Math.sqrt(T.L * 130) - 1.25) * 2
    );
  },
  /* an eight's crossing, on the circuit as it came out: once, at 55° and more, on straight road for 110 m every way (the start keeps
     250 m off it: `away`) */
  eightOk(T) {
    const X = (T.cross = crossAt(T)),
      { N, ds } = T;
    if (!X || X.ang < 55 * DEG) return false;
    for (const c of X.i)
      for (let k = -Math.round(110 / ds); k <= Math.round(110 / ds); k++)
        if (Math.abs(T.k[(c + k + N) % N]) > 1 / 350) return false;
    return true;
  },
  /* the plan: the best of the first good ones (an eight that does not come out in 400 tries is a plain circuit) */
  plan(seed, len, cx, eight) {
    const G = this.planner(seed, len, cx, eight);
    for (;;) {
      const r = G.next();
      if (r.done) return r.value;
    }
  },
  /* the plan's tries one by one, a yield after each: the paddock lays an eight's out over frames (up to 400 tries, ~0.3 s: the review, 2026-12-11) */
  *planner(seed, len, cx, eight) {
    let best = null,
      bs = 1e9,
      good = 0;
    for (let t = 0; t < (eight ? 400 : TG.tries * 4) && (good < TG.good || !best); t++) {
      const s = (Math.imul(seed + 1, 2654435761) + Math.imul(t, 40503)) >>> 0,
        T = this.attempt(s, len, cx, eight);
      yield;
      if (!T) continue;
      const q = this.score(T, len, cx);
      good++;
      if (q < bs) {
        bs = q;
        best = T;
      }
      if (t > TG.tries && best) break;
    }
    if (!best && eight) return yield* this.planner(seed, len, cx, false);
    if (!best) throw new Error(`no track for seed ${seed}`);
    best.score = bs;
    return best;
  },
  /* the start line on the longest straight; sample 0 is the line */
  /* the samples a start may use: all, but 250 m each way of an eight's crossing (its pits never reach it) */
  away(T) {
    const { N, ds } = T,
      f = new Uint8Array(N).fill(1),
      m = Math.round(250 / ds);
    if (T.cross) for (const c of T.cross.i) for (let k = -m; k <= m; k++) f[(((c + k) % N) + N) % N] = 0;
    return Array.from(f);
  },
  start(T) {
    const { N, ds } = T,
      S = smoothLoop(T.k, 3),
      A = this.away(T);
    let best = 0,
      end = 0,
      run = 0;
    for (let n = 0; n < 2 * N; n++) {
      run = Math.abs(S[n % N]) < 1 / 650 && A[n % N] ? run + 1 : 0;
      if (run > best && run <= N) {
        best = run;
        end = n;
      }
    }
    const L = best * ds,
      back = clamp(L * 0.58, Math.min(L * 0.5, 200), Math.max(L * 0.5, L - 170)),
      z = Math.round(end - best + back / ds);
    const i0 = ((z % N) + N) % N;
    for (const k of ['x', 'z', 'tx', 'tz', 'k', 'clear']) {
      const a = T[k],
        b = new Float64Array(N);
      for (let i = 0; i < N; i++) b[i] = a[(i + i0) % N];
      T[k] = b;
    }
    if (T.cross) T.cross.i = T.cross.i.map(i => (((i - i0) % N) + N) % N);
    T.straight = { i0: -Math.round(back / ds), i1: Math.round((L - back) / ds), L };
    T.corners = findCorners(T).sort((a, b) => a.ia - b.ia);
  },
  /* widths, the racing line, the speeds, the kerbs, the run-off: everything that follows from the plan */
  dress(T, seed, street, vary) {
    const rng = mulberry32(seed ^ 0x7a11),
      { N, ds } = T;
    this.banking(T, mulberry32(seed ^ 0xba4c), street);
    T.w = this.widths(T, seed, lerp(TG.width[0], TG.width[1], rng()), street, vary);
    T.line = racingLine(T);
    Object.assign(T, speedProfile(T));
    const speeds = () =>
      T.corners.forEach((c, n) => {
        c.no = n + 1;
        c.v = T.v[c.ia];
        c.s = c.ia * ds;
        let va = 0;
        for (let k = 0; k < 130 / ds; k++) va = Math.max(va, T.v[(c.i0 - k + N) % N]);
        c.va = va;
        c.kind =
          c.R < 24 && Math.abs(c.ang) > 100 * DEG ? 'hairpin' : c.R < SLOW_R ? 'slow' : c.R < 110 ? 'medium' : 'fast';
      });
    speeds();
    // the kerbs lie where the line came to the edge; then the line again with two wheels over them, as drivers cut a chicane (the user: they
    // took each of its corners), and the speeds again. The kerbs stay where they were laid, the land and the rest are not touched
    this.kerbs(T, rng);
    [T.kroom, T.kerbW] = this.kerbRoom(T);
    T.line = racingLine(T, 1.35, T.kroom);
    Object.assign(T, speedProfile(T));
    speeds();
    this.runoff(T, rng, street);
    this.pits(T);
    this.passing(T);
    this.escapes(T, mulberry32(seed ^ 0xe5c4));
    T.runL = smoothLoop(T.runL, 12 / ds);
    T.runR = smoothLoop(T.runR, 12 / ds);
  },
  /* steep banking on a corner or two, as on the old fast circuits (the user, 2026-12-09): on two circuits in five (one in ten with two) a fast or
     medium corner of 50° and more, not a chicane's nor near the pits, leans in at 8–20° from 50 m before it to 50 m after; the road rises to its
     outside (MAP adds it to the gentle lean every corner has), and it is taken faster (speedProfile: 1.3 g tan θ more across). → T.steep, tan θ
     a sample, signed as the corner turns; none on a street circuit */
  banking(T, rng, street) {
    const { N, ds, corners: C } = T,
      st = (T.steep = new Float64Array(N)),
      at = i => ((Math.round(i) % N) + N) % N,
      P = this.pitSpan(T),
      a = rng(),
      b = rng(),
      c = rng(),
      d = rng();
    if (street || a > 0.3) return; // three circuits in ten (the user, 2026-12-10: two in five came up too often)
    const chic = (j, n) =>
      [C[(j + n - 1) % n], C[(j + 1) % n]].some(
        o =>
          o !== C[j] &&
          Math.sign(o.ang) !== Math.sign(C[j].ang) &&
          Math.abs(((((o.ia - C[j].ia) % N) + N + N / 2) % N) - N / 2) * ds < 60
      );
    const can = C.filter((q, j) => {
      const s0 = q.i0 * ds,
        ss = s0 > T.L / 2 ? s0 - T.L : s0;
      return (
        q.R > 55 &&
        q.R < 320 &&
        Math.abs(q.ang) > 50 * DEG &&
        !chic(j, C.length) &&
        !(ss > P.s0 - 200 && ss < P.s1 + 150)
      );
    }).sort((p, q) => Math.abs(q.ang) * q.R - Math.abs(p.ang) * p.R);
    const pick = [can[Math.floor(b * Math.min(3, can.length))]];
    if (can.length > 1 && c < 0.25) pick.push(can.find(q => q !== pick[0]));
    pick.filter(Boolean).forEach((q, k) => {
      const t = Math.tan(lerp(8, 20, (d * 7.31 + k * 0.37) % 1) * DEG) * Math.sign(q.ang),
        r = 50 / ds;
      for (let i = -r; i <= q.n + r; i++) {
        const f = smoothstep(-r, 0, i) * smoothstep(q.n + r, q.n, i),
          j = at(q.i0 + i);
        if (Math.abs(t * f) > Math.abs(st[j])) st[j] = t * f;
      }
    });
  },
  /* escape roads (the user, 2026-12-09, as at the old fast circuits): past the first corner of a long chicane the straight goes on as
     an asphalt road 8 m wide, and comes back into the track 110 m after the chicane — wherever nothing else of the track is near and the way
     back is no tighter than 45 m. Half of them have blocks across them, in turn from each side, to be gone round. A car that misses its
     braking there takes it (RACE.esc). → T.esc [{ c its corner, i0 where it leaves the track, i1 where it comes back, side (of the track,
     coming back), x z every ds, q the way's offset across them (round the blocks), L, w, bol [[x, z, heading, side, u along it]] }], T.escAt corner → one */
  escapes(T, rng) {
    const { N, ds, corners: C } = T,
      n = C.length,
      at = i => ((Math.round(i) % N) + N) % N,
      P = T.pit,
      out = [],
      w = 8;
    for (let j = 0; j < n; j++) {
      const a = C[j],
        b = C[(j + 1) % n],
        gap = at(b.ia - a.ia) * ds,
        u0 = rng(),
        u1 = rng(); // two draws a corner, whatever it is: one more chicane moves no other
      if (
        gap < 28 ||
        gap > 60 ||
        Math.sign(a.ang) === Math.sign(b.ang) ||
        Math.min(a.R, b.R) > 18 ||
        Math.min(Math.abs(a.ang), Math.abs(b.ang)) < 66 * DEG
      )
        continue; // the long ones only (the user: past a tight one it looked one too many — its run-off is enough)
      const iA = at(a.i0 - 6 / ds),
        sA = iA * ds,
        ss = sA > T.L / 2 ? sA - T.L : sA;
      if (ss > P.a0 - 80 && ss < P.a1 + 80) continue;
      const Ax = T.x[iA],
        Az = T.z[iA],
        dx = T.tx[iA],
        dz = T.tz[iA],
        iB = at(b.i0 + b.n),
        uEnd = (T.x[iB] - Ax) * dx + (T.z[iB] - Az) * dz + 30,
        iM = at(iB + 110 / ds);
      const nx = -T.tz[iM],
        nz = T.tx[iM],
        Sx = Ax + dx * uEnd,
        Sz = Az + dz * uEnd,
        ol = (Sx - T.x[iM]) * nx + (Sz - T.z[iM]) * nz,
        side = Math.sign(ol) || 1;
      if (Math.abs(ol) < T.w[iM] / 2 + w / 2 + 3) continue; // a step too small for a road beside the track
      const off = T.w[iM] / 2 + 2.5,
        Mx = T.x[iM] + nx * side * off,
        Mz = T.z[iM] + nz * side * off,
        D = Math.hypot(Mx - Sx, Mz - Sz),
        X = [],
        Z = [];
      for (let u = 0; u < uEnd; u += ds) {
        X.push(Ax + dx * u);
        Z.push(Az + dz * u);
      }
      const H = t => {
        const t2 = t * t,
          t3 = t2 * t,
          h0 = 2 * t3 - 3 * t2 + 1,
          h1 = t3 - 2 * t2 + t,
          h2 = -2 * t3 + 3 * t2,
          h3 = t3 - t2;
        return [
          h0 * Sx + h1 * dx * D + h2 * Mx + h3 * T.tx[iM] * D,
          h0 * Sz + h1 * dz * D + h2 * Mz + h3 * T.tz[iM] * D,
        ];
      };
      let px = Sx,
        pz = Sz,
        acc = 0;
      for (let k = 1; k <= 1000; k++) {
        const [x, z] = H(k / 1000);
        acc += Math.hypot(x - px, z - pz);
        px = x;
        pz = z;
        if (acc >= ds || k === 1000) {
          X.push(x);
          Z.push(z);
          acc = 0;
        }
      }
      const m = X.length;
      let ok = true; // m: the way the race drives, to 2.5 m past the edge (then it comes back as a car off the road does)
      for (let q = 1; q < m - 1 && ok; q++) {
        const h1 = Math.atan2(Z[q] - Z[q - 1], X[q] - X[q - 1]),
          h2 = Math.atan2(Z[q + 1] - Z[q], X[q + 1] - X[q]);
        if (Math.abs(angleWrap(h2 - h1)) / ds > 1 / 45) ok = false;
      }
      // off the track but where it leaves and comes back, and far from every other part of it
      for (let q = 0; q < m && ok; q++)
        for (let i = 0; i < N; i += 2) {
          const d = Math.hypot(T.x[i] - X[q], T.z[i] - Z[q]),
            mine = at(i - iA) <= at(iM - iA) + 30 / ds || at(iA - i) < 30 / ds;
          if (mine ? q > 40 / ds && q < m - 25 / ds && d < T.w[i] / 2 + w / 2 + 1 : d < T.w[i] / 2 + w / 2 + 16) {
            ok = false;
            break;
          }
        }
      if (!ok) continue;
      /* drawn on into the track over 50 m, its far edge under the track's by the end (the user, 2026-12-09, seed 11882 city: it ended 2.5 m off the
         edge running beside it, cut square — a gap where it should join; where it leaves, from the middle of the road, it was a wedge already) */
      const K = Math.round(50 / ds);
      for (let k = 1; k <= K; k++) {
        const i = at(iM + k),
          o = lerp(off, T.w[i] / 2 - w / 2 - 0.5, smoothstep(0, 1, k / K));
        X.push(T.x[i] - T.tz[i] * side * o);
        Z.push(T.z[i] + T.tx[i] * side * o);
      }
      // blocks across it, in turn from each side: the way goes round them
      const Q = new Float32Array(X.length),
        bol = [];
      if (u0 < 0.5) {
        const uB = uEnd * lerp(0.42, 0.58, u1);
        for (let k = 0; k < 3; k++) {
          const ub = uB + k * 15,
            sb = k % 2 ? 1 : -1,
            qi = ub / ds,
            e = w / 2 - 1.7;
          bol.push([Ax + dx * ub - dz * sb * e, Az + dz * ub + dx * sb * e, Math.atan2(dz, dx), sb, ub]);
          for (let q = 0; q < Q.length; q++) Q[q] -= sb * 2.1 * Math.exp(-((((q - qi) * ds) / 7) ** 2));
        }
      }
      out.push({
        c: j,
        i0: iA,
        i1: at(iM + K),
        side,
        x: Float32Array.from(X),
        z: Float32Array.from(Z),
        q: Q,
        L: (m - 1) * ds,
        w,
        bol,
      }); // L: the race's way
    }
    T.esc = out;
    T.escAt = new Map(out.map((e, k) => [e.c, k]));
  },
  /* how wide the road is at every sample. Wide: from the end of a straight through the braking zone into a slow corner. Narrow: corners that follow one
     another, and whole stretches at random. Along the garages it does not change */
  widths(T, seed, W, street, vary) {
    const { N, ds, k, corners: C } = T,
      n = C.length,
      rng = mulberry32(seed ^ 0x31d7),
      up = new Float64Array(N),
      down = new Float64Array(N),
      w = new Float64Array(N),
      lim = new Float64Array(N),
      P = this.pitSpan(T),
      lo = TG.wmin[street ? 0 : 1],
      at = i => ((Math.round(i) % N) + N) % N;
    if (street) W -= 1.1 * vary;
    // a chicane's corners (one turning the other way within 60 m) are never widened as a slow corner after a straight is (the user, 2026-12-09: a
    // tight one, 17–23 m across in a few metres, on 15–17 m of road looked as if it could be cut straight through, and the cars braked and swung
    // in it; on its own width it is the sharp jink it is braked for — the speed through it is the same, ~95 km/h)
    const chic = j =>
      [C[(j + n - 1) % n], C[(j + 1) % n]].some(
        o =>
          o !== C[j] &&
          Math.sign(o.ang) !== Math.sign(C[j].ang) &&
          Math.abs(((((o.ia - C[j].ia) % N) + N + N / 2) % N) - N / 2) * ds < 60
      );
    C.forEach((c, j) => {
      const b = C[(j + n - 1) % n];
      let S = at(c.i0 - b.i0 - b.n) * ds;
      if (S > T.L * 0.8) S = 0;
      const q = smoothstep(110, 360, S) * smoothstep(105, 36, c.R) * smoothstep(28 * DEG, 70 * DEG, Math.abs(c.ang)),
        u = rng(),
        v = rng();
      if (q > 0.2 && u < 0.88 && !chic(j)) {
        const a = -Math.min(S * 0.75, lerp(120, 220, v)) / ds,
          e = c.n * 0.6,
          t = 70 / ds,
          A = lerp(3, 7.8, q * lerp(0.65, 1, v));
        for (let i = a; i < e + t; i++)
          up[at(c.i0 + i)] = Math.max(up[at(c.i0 + i)], A * smoothstep(a, a * 0.45, i) * smoothstep(e + t, e, i));
      } else if (S < 100 || u < 0.3) {
        const A = lerp(0.8, 2.9, v),
          t = 45 / ds;
        for (let i = -t; i < c.n + t; i++)
          down[at(c.i0 + i)] = Math.max(down[at(c.i0 + i)], A * smoothstep(-t, 0, i) * smoothstep(c.n + t, c.n, i));
      }
    });
    for (let i = 0; i < N; i++) {
      const s = i > N / 2 ? i - N : i,
        a = (i / N) * TAU,
        r = T.L / 620 / TAU,
        z = vnoise(40 + Math.cos(a) * r, 40 + Math.sin(a) * r, seed & 1023) - 0.5;
      w[i] = clamp(
        W +
          (s > T.straight.i0 && s < T.straight.i1 ? 2 : 0) +
          z * lerp(1.2, 4.4, vary) +
          vary * (up[i] - (up[i] ? Math.max(0, 1 - up[i]) : 1) * down[i]),
        lo,
        TG.wmax
      );
      lim[i] = 1e9;
      for (let j = -5; j <= 5; j++) lim[i] = Math.min(lim[i], 2 * (1 / Math.max(1e-4, Math.abs(k[at(i + j)])) - 4.6));
      w[i] = Math.min(w[i], lim[i]); // the inside of a hairpin must not fold
    }
    const o = smoothLoop(w, 22 / ds);
    for (let i = 0; i < N; i++) {
      const s = (i > N / 2 ? i - N : i) * ds;
      o[i] = Math.min(
        lerp(o[i], W + 2, smoothstep(P.s0 - 100, P.s0 - 42, s) * smoothstep(P.s1 + 100, P.s1 + 42, s)),
        lim[i] + 1.4
      );
    }
    return o;
  },
  /* where a race can be passed in: [{ c the corner, i0 … i1 from where they draw level to its apex, q 0..1 how good a place it is }] */
  passing(T) {
    const { N, ds } = T;
    T.spots = [];
    for (const c of T.corners) {
      const i = (((c.i0 - Math.round(25 / ds)) % N) + N) % N;
      c.pass = smoothstep(10, 38, c.va - c.v) * smoothstep(9.8, 16, T.w[i]);
      if (c.pass > 0.42)
        T.spots.push({ c: c.no, i0: (((c.i0 - Math.round(150 / ds)) % N) + N) % N, i1: c.ia, q: c.pass });
    }
  },
  /* where along the start straight the pits lie */
  pitSpan(T) {
    const { ds } = T,
      a0 = -Math.min(-T.straight.i0 * ds - 6, 330),
      a1 = Math.min(T.straight.i1 * ds - 6, 260),
      t = Math.min(72, (a1 - a0) * 0.22),
      n = clamp(Math.floor((a1 - a0 - 2 * t - 14) / PIT.box), 12, 30),
      h = (n * PIT.box) / 2,
      c = clamp(-30, a0 + t + 7 + h, Math.max(a0 + t + 7 + h, a1 - t - 7 - h));
    return { a0, a1, t, n, s0: c - h, s1: c + h };
  },
  /* the pits: inside the circuit, along the start straight. s: m from the line (before it negative). a0…a1 the pit lane, its ends `t` long; s0…s1 the n garages */
  pits(T) {
    const { N, ds } = T,
      side = T.corners.reduce((a, c) => a + c.ang, 0) > 0 ? 1 : -1,
      S = this.pitSpan(T),
      { a0, a1 } = S;
    let D = PIT.D;
    for (let s = a0; s < a1; s += 6) {
      const i = ((Math.round(s / ds) % N) + N) % N;
      D = Math.min(D, Math.max(30, T.clear[i] - T.w[i] - 18));
    }
    T.pit = { side, ...S, D };
    const R = side > 0 ? [T.runR, T.trapR, T.tarR] : [T.runL, T.trapL, T.tarL];
    for (let s = a0 - 14; s < a1 + 14; s += ds) {
      const i = ((Math.round(s / ds) % N) + N) % N;
      R[0][i] = Math.max(R[0][i], this.pitOut(T, clamp(s, a0, a1)) + 2.5);
      if (s > a0 - 8 && s < a1 + 8) R[1][i] = R[2][i] = 0;
    }
  },
  /* the pit lane's middle, and the outer edge of the pits' asphalt: m from the track's edge */
  pitIn: (T, s) => {
    const P = T.pit;
    return smoothstep(P.a0, P.a0 + P.t, s) * smoothstep(P.a1, P.a1 - P.t, s);
  },
  pitLane(T, s) {
    return lerp(-PIT.half - 0.4, PIT.lane, this.pitIn(T, s));
  },
  pitOut(T, s) {
    const P = T.pit,
      f = smoothstep(P.s0 - 34, P.s0 - 9, s) * smoothstep(P.s1 + 34, P.s1 + 9, s);
    return Math.max(
      lerp(this.pitLane(T, s) + PIT.half + 1.6 * smoothstep(0, 34, Math.min(s - P.a0, P.a1 - s)), P.D, f),
      0.1
    );
  },
  /* how far past the edge a car's middle may go over a kerb, each side ([left, right]): 0.85 of the kerb, eased in and out over 8 m — the inner
     wheels on it, the outer ones on the track */
  /* only where a driver would put the wheels there: round a corner's apex on the inside, and after it on the outside, the way out (the user:
     along the whole of a long bend the line rode the kerb, as on a rail). → [T.kroom, T.kerbW]: that room, and the kerb's own width
     everywhere it lies (a car pushed onto it mid-bend is on a kerb, not on the grass) */
  kerbRoom(T) {
    const { N, ds } = T,
      K = [new Float32Array(N), new Float32Array(N)],
      e = 4,
      M = [new Float32Array(N), new Float32Array(N)];
    for (const c of T.corners) {
      const ins = c.ang > 0 ? 1 : 0,
        a = Math.round(Math.max(10, c.n * ds * 0.25) / ds),
        x = Math.round((c.n * ds * 0.5 + 25) / ds);
      for (let k = -a; k <= a; k++) M[ins][(c.ia + k + N) % N] = 1;
      for (let k = Math.round(c.n * 0.15); k <= x; k++) M[1 - ins][(c.ia + k + N) % N] = 1;
    }
    for (const m of [0, 1]) M[m] = smoothLoop(M[m], 3);
    // W: the kerb as it lies, all of it (a wheel stands on it, a car on it is not off: RACE.ground, ACTION.high); K: as far as the line goes
    const W = [new Float32Array(N), new Float32Array(N)];
    for (const k of T.kerbs) {
      const s = k.side > 0 ? 1 : 0;
      for (let j = 0; j <= k.n; j++) {
        const i = (k.i0 + j) % N,
          q = k.wide * smoothstep(0, e, j) * smoothstep(0, e, k.n - j);
        W[s][i] = Math.max(W[s][i], q);
        K[s][i] = Math.max(K[s][i], q * 0.85 * Math.min(1, M[s][i]));
      }
    }
    return [K, W];
  },
  /* kerbs lie where the cars put their wheels: where the racing line comes to the edge of the track at a corner */
  kerbs(T, rng) {
    const { N, ds } = T,
      near = new Uint8Array(N);
    T.kerbs = [];
    for (const c of T.corners) {
      if (c.R > 330) continue;
      const a = c.i0 - Math.round(45 / ds),
        n = c.n + Math.round(130 / ds);
      for (let k = 0; k < n; k++) near[(a + k + N) % N] = 1;
    }
    for (const side of [1, -1]) {
      const on = i => near[i] && T.line[i] * side > T.w[i] / 2 - 2.0;
      let st = 0;
      while (st < N && on(st)) st++;
      for (let n = 0, a = -1; n <= N; n++) {
        const i = (st + n) % N,
          q = n < N && on(i);
        if (q && a < 0) a = n;
        if (!q && a >= 0) {
          const l = (n - a) * ds;
          if (l > 5) T.kerbs.push({ a: st + a, b: st + n, side });
          a = -1;
        }
      }
    }
    // every corner worth the name has one at its apex, whatever the line does there
    for (const c of T.corners)
      if (c.R < 130 && Math.abs(c.ang) > 22 * DEG) {
        const m = Math.max(5 / ds, Math.min(c.n * 0.36, 26 / ds));
        T.kerbs.push({ a: Math.round(c.ia - m), b: Math.round(c.ia + m), side: Math.sign(c.ang) });
      }
    // a little longer than the contact; two that nearly meet are one
    for (const k of T.kerbs) {
      const e = Math.round(lerp(7, 13, rng()) / ds);
      k.a -= e;
      k.b += e;
    }
    T.kerbs.sort((p, q) => p.side - q.side || p.a - q.a);
    T.kerbs = T.kerbs
      .filter((k, i, A) => {
        const p = A[i - 1];
        if (p && p.side === k.side && k.a - p.b < 14 / ds) {
          k.a = p.a;
          k.b = Math.max(k.b, p.b);
          p.gone = true;
        }
        return true;
      })
      .filter(k => !k.gone);
    for (const k of T.kerbs) {
      const m = Math.round((k.a + k.b) / 2 + N) % N,
        inner = T.k[m] * k.side > 0;
      k.i0 = ((k.a % N) + N) % N;
      k.n = Math.min(k.b - k.a, N - 1);
      k.inner = inner;
      k.wide = inner ? lerp(1.3, 1.9, rng()) : lerp(1.6, 2.6, rng());
      delete k.a;
      delete k.b;
      delete k.gone;
    }
  },
  /* room beside the track (m from its edge): wide outside the corners that are braked for; gravel or asphalt in it */
  runoff(T, rng, street) {
    const { N, ds } = T;
    T.runL = new Float64Array(N);
    T.runR = new Float64Array(N);
    T.trapL = new Float64Array(N);
    T.trapR = new Float64Array(N);
    T.tarL = new Float64Array(N);
    T.tarR = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const b = street ? 3.2 : 9,
        v = street ? 1.6 : 5;
      T.runL[i] = b + vnoise((i * ds) / 260, 1.5, 7) * v;
      T.runR[i] = b + vnoise((i * ds) / 260, 8.5, 9) * v;
    }
    for (const c of T.corners) {
      const drop = c.va - c.v,
        need = clamp(drop * 0.75 + (c.R < 150 ? 8 : 0), 0, 40) * (street ? 0.5 : 1);
      if (need < 13) continue;
      const R = c.ang > 0 ? T.runL : T.runR,
        tar = rng() < (street ? 1 : 0.3),
        G = tar ? (c.ang > 0 ? T.tarL : T.tarR) : c.ang > 0 ? T.trapL : T.trapR; // outside of the corner
      const a = Math.round(-28 / ds),
        b = c.n + Math.round(lerp(40, 75, rng()) / ds),
        n = b - a;
      for (let k = 0; k <= n; k++) {
        const i = (c.i0 + a + k + N) % N,
          f = smoothstep(0, 0.38, k / n) * smoothstep(1, 0.45, k / n),
          lim = Math.max(8, (T.clear[i] - T.w[i]) / 2 - 2),
          r = Math.min((street ? 4 : 10) + need * f, lim);
        R[i] = Math.max(R[i], r);
        G[i] = Math.max(G[i], Math.min(need * f, r - 5));
      }
    }
    // inside a bend there is only so much room before the other side of it
    for (let i = 0; i < N; i++) {
      const r = Math.abs(T.k[i]) > 1 / 130 ? Math.max(5, 0.62 / Math.abs(T.k[i]) - T.w[i] / 2) : 99,
        A = T.k[i] > 0 ? [T.runR, T.trapR, T.tarR] : [T.runL, T.trapL, T.tarL];
      A[0][i] = Math.min(A[0][i], r);
      A[1][i] = Math.min(A[1][i], r - 4);
      A[2][i] = Math.min(A[2][i], r - 4);
    }
    for (const k of ['trapL', 'trapR', 'tarL', 'tarR']) {
      const a = smoothLoop(T[k], 7 / ds);
      for (let i = 0; i < N; i++) a[i] = a[i] < 5 ? a[i] * 2 - 5 : a[i];
      T[k] = a;
    } // a strip too thin to stop anything is none
  },
  /* the circuit's outline alone, its start line at sample 0 and its corners — no widths, line or speeds (the paddock's small maps) */
  outline(p) {
    const J = this.outlineJob(p);
    let T = null;
    while (!(T = J.run(1e9)));
    return T;
  },
  /* the outline in pieces: run(ms) works on for so long and gives the track once it is done (null till then) */
  outlineJob(p) {
    const G = this.planner(p.seed, p.len, p.cx, !!p.eight && !p.base && !(p.biome && BIOMES[p.biome].street));
    return {
      run: ms => {
        const t0 = Date.now();
        for (;;) {
          const r = G.next();
          if (r.done) {
            this.start(r.value);
            return r.value;
          }
          if (Date.now() - t0 > ms) return null;
        }
      },
    };
  },
  build(p) {
    const T = this.outline(p),
      vary = p.vary === undefined ? this.vary(p.seed) : p.vary;
    this.dress(T, p.seed, !!(p.biome && BIOMES[p.biome].street), vary);
    T.seed = p.seed;
    T.params = { seed: p.seed, len: p.len, elev: p.elev, cx: p.cx, vary };
    T.light = this.lit(p);
    this.lights(T);
    return T;
  },
  /* how much of a track is floodlit (TG.light), from its dials alone: the race's card says it before the track is built */
  lit(p) {
    const L = TG.light,
      r = mulberry32((p.seed | 0) ^ 0x11f7)();
    return +clamp(
      L.base - L.km * ((p.len || 3) - 2) - L.cx * (p.cx === undefined ? 0.5 : p.cx) + (r - 0.5) * L.spread,
      0,
      1
    ).toFixed(2);
  },
  litName: k => TG.light.names.find(n => k >= n[0])[1],
  /* the stretches lit (T.lit, a sample each; T.litShare of the lap): the pits and the line always, then those with the hardest braking and the
     tightest bends, the straights last — as many as the level asks. What the card's name says is what there is: Full, all of it; Pits only,
     nothing else (a level of 0.2 lit some braking too, and 0.9 left a stretch dark) */
  lights(T) {
    const { N, ds } = T,
      P = T.pit,
      seg = Math.max(1, Math.round(TG.light.seg / ds)),
      n = Math.ceil(N / seg),
      score = new Float64Array(n),
      on = new Uint8Array(n);
    for (let k = 0; k < n; k++)
      for (let i = k * seg; i < Math.min(N, (k + 1) * seg); i++)
        score[k] = Math.max(score[k], T.brk[i] + Math.abs(T.k[i]) * 30);
    for (let s = P.a0 - 60; s < P.a1 + 60; s += ds) score[Math.floor((((Math.round(s / ds) % N) + N) % N) / seg)] = 99;
    const N2 = TG.light.names,
      q = T.light >= N2[0][0] ? n : T.light < N2[1][0] ? 0 : Math.round(n * T.light);
    [...score.keys()]
      .sort((a, b) => score[b] - score[a])
      .forEach((k, j) => {
        if (j < q || score[k] >= 99) on[k] = 1;
      });
    T.lit = new Uint8Array(N);
    let m = 0;
    for (let i = 0; i < N; i++) m += T.lit[i] = on[Math.floor(i / seg)];
    T.litShare = m / N;
  },
  stats(T) {
    const s = {
      km: T.L / 1000,
      corners: T.corners.length,
      slow: T.corners.filter(c => c.R < SLOW_R).length,
      minR: 1 / T.k.reduce((a, k) => Math.max(a, Math.abs(k)), 0),
      straight: T.straight.L,
      full: T.full,
      lap: T.lap,
      vmax: T.v.reduce((a, b) => Math.max(a, b), 0) * 3.6,
      wide: [T.w.reduce((a, b) => Math.min(a, b)), T.w.reduce((a, b) => Math.max(a, b))],
      spots: T.spots.length,
    };
    if (T.y) {
      let lo = 1e9,
        hi = -1e9,
        up = 0,
        g = 0;
      for (let i = 0; i < T.N; i++) {
        const d = T.y[(i + 1) % T.N] - T.y[i];
        lo = Math.min(lo, T.y[i]);
        hi = Math.max(hi, T.y[i]);
        up += Math.max(0, d);
        g = Math.max(g, Math.abs(d) / T.ds);
      }
      Object.assign(s, { drop: hi - lo, climb: up, grade: g });
    }
    return s;
  },
};
