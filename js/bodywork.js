'use strict';
/* ===== The bodies of the cars: shapes carved out of formulas =====
   Pure. A car points along +x, its middle between the axles at 0, y up, z to its right; metres. A body is a function that is negative
   inside: the height of hood, wings and deck, the width of the sides, a nose and a tail, a cabin on top, then what is cut out of it.
   BODY.mesh turns it into triangles of any size (dual contouring: smooth where it is smooth, sharp at the arches), each corner with
   its place on the paint's picture (LIV) and how far inside a window, a lamp, a grille and a panel it lies — so those edges are drawn
   to the millimetre by the shader. The shapes are our own: no real car's. A new body: a row in CARS_OF.                         */
const LIV = {
  S: 1024,
  L: 4.9,
  H: 1.3,
  W: 2.1,
  right: [0, 0, 1024, 230],
  left: [0, 232, 1024, 230],
  top: [0, 464, 1024, 338],
  front: [0, 818, 510, 204],
  rear: [514, 818, 510, 204],
}; // the paint's picture: five views of the car, px
const smax = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.max(a, b) + h * h * k * 0.25;
  },
  smin = (a, b, k) => -smax(-a, -b, k);
/* a smooth line through points [[x, y]…], x growing, that never overshoots them; a table, so it costs nothing to ask */
function curve(P) {
  const n = P.length,
    d = [],
    m = [];
  for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
  for (let i = 0; i < n; i++)
    m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
  const T = new Float64Array(561);
  for (let k = 0, i = 0; k < 561; k++) {
    const x = -2.8 + k * 0.01;
    while (i < n - 2 && x > P[i + 1][0]) i++;
    const h = P[i + 1][0] - P[i][0],
      t = clamp((x - P[i][0]) / h, 0, 1),
      a = t * t * t,
      b = t * t;
    T[k] =
      x <= P[0][0]
        ? P[0][1]
        : x >= P[n - 1][0]
          ? P[n - 1][1]
          : (2 * a - 3 * b + 1) * P[i][1] +
            (a - 2 * b + t) * h * m[i] +
            (3 * b - 2 * a) * P[i + 1][1] +
            (a - b) * h * m[i + 1];
  }
  return x => {
    const f = clamp((x + 2.8) * 100, 0, 559.999),
      i = f | 0;
    return T[i] + (T[i + 1] - T[i]) * (f - i);
  };
}
/* any function of one number, kept as a table from a to b */
function table(f, a, b) {
  const n = 400,
    T = new Float64Array(n + 2),
    k = n / (b - a);
  for (let i = 0; i < n + 2; i++) T[i] = f(a + i / k);
  return x => {
    const t = x <= a ? 0 : x >= b ? n : (x - a) * k,
      i = t | 0;
    return T[i] + (T[i + 1] - T[i]) * (t - i);
  };
}
const sdBox = (x, y, z, b) => {
  const c = b.c,
    s = b.s,
    r = b.r || 0.02,
    t = b.t || 0,
    X = x - c[0],
    Y0 = y - c[1],
    Z0 = z - c[2],
    ca = Math.cos(t),
    sa = Math.sin(t),
    X1 = X * ca + Y0 * sa,
    Y = Y0 * ca - X * sa,
    w = b.w || 0,
    cw = Math.cos(w),
    sw = Math.sin(w),
    Z = Z0 * cw - X1 * sw,
    X2 = X1 * cw + Z0 * sw + (b.b || 0) * Z * Z,
    q = b.q || 0,
    cq = Math.cos(q),
    sq = Math.sin(q),
    Yq = Y * cq + Z * sq,
    Zq = Z * cq - Y * sq,
    qx = Math.abs(X2) - s[0] + r,
    qy = Math.abs(Yq) - s[1] + r,
    qz = Math.abs(Zq) - s[2] + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}; // t leans it in the side view, w turns it seen from above, b bends it back towards its ends (b · z² m: a lamp along a curved nose), q turns it about its own x (a lamp leaning in on the face it is on)

const BODY = {
  R: 0.352,
  ARCH: 0.386,
  Y0: 0.352, // a wheel, its arch, its middle's height
  /* a description → its functions */
  make(D) {
    if (D.f) return D;
    const fl = D.hard,
      top = curve(D.top),
      half = curve(D.half),
      roof = curve(D.roof),
      cab = curve(D.cab),
      { xf, xr, nose, tail } = D,
      [cf, cr, cz] = D.wing,
      A = this.ARCH,
      Y0 = this.Y0,
      k = D.soft || 0.17,
      sc = D.waist;
    const g = (x, s) => Math.exp((-x * x) / (s * s)),
      fin = fl && curve(D.fender),
      crown = table(x => (fl ? Math.max(0, fin(x) - top(x)) : cf * g(x - xf, 0.56) + cr * g(x - xr, 0.62)), -2.8, 2.8),
      ridge = table(z => (fl ? smoothstep(cz, cz + D.ridge, z) : g(Math.max(0, cz - z), D.ridge || 0.24)), 0, 1.2),
      drop = table(z => 0.05 * z ** 4, 0, 1.2),
      vee = table(z => (D.vee || 0) * g(z, 0.34), 0, 1.2),
      deep = table(x => smoothstep(0.5, 1.3, x), -2.8, 2.8),
      Y = (D.Y = (x, z) => top(x) + crown(x) * ridge(z) - drop(z) - vee(z) * deep(x));
    const tuck = table(
        y =>
          fl
            ? 0.3 * Math.max(0, y - 0.6, 0.34 - y)
            : 0.06 * smoothstep(0.3, 0.08, y) + (D.lean || 0.13) * smoothstep(0.45, 1, y),
        0,
        1.4
      ),
      scoop = table(y => sc * (fl ? clamp(1 - Math.abs(y - 0.4) / 0.24, 0, 1) : g(y - 0.43, 0.17)), 0, 1.4),
      mid = table(
        x =>
          fl
            ? clamp((x - xr - 0.45) / 0.5, 0, 1) * clamp((xf - 0.45 - x) / 0.9, 0, 1)
            : smoothstep(xr + 0.35, xr + 0.75, x) * smoothstep(xf - 0.3, xf - 0.7, x),
        -2.8,
        2.8
      ),
      W = (x, y) => half(x) - tuck(y) - scoop(y) * mid(x);
    const bow = table(z => D.bow * z ** (D.point || 2.5), 0, 1.2),
      [uy, uk] = D.under || [0.2, 0.35],
      round = table(z => D.round * z ** 3, 0, 1.2),
      N = (z, y) => nose - bow(Math.abs(z)) - D.rake * Math.max(0, y - 0.3) - uk * Math.max(0, uy - y),
      T = (z, y) => tail + round(Math.abs(z)) + 0.42 * Math.max(0, 0.42 - y) + (D.kamm || 0.1) * Math.max(0, y - 0.55),
      low = table(x => 0.085 + 0.2 * smoothstep(xr - 0.1, tail, x), -2.8, 2.8);
    D.N = N;
    const foot = table(x => 0.7 - 0.22 * smoothstep(0.95, 1.1, x), -2.8, 2.8),
      xm = D.mid,
      Yc = (x, z) => roof(x + z * z * 0.42 * clamp((x - xm) * 2.5, -1, 1)) - 0.075 * z * z,
      Wc = (x, y) => cab(x) - (y - 0.85) * D.tumble,
      cuts = D.cuts || [],
      adds = D.adds || [];
    D.f = (x, y, z) => {
      z = Math.abs(z);
      let a = smax(y - Y(x, z), z - W(x, y), k);
      a = smax(a, smax(x - N(z, y), T(z, y) - x, 0.01), D.tip || 0.13);
      a = smax(a, low(x) - y, 0.05);
      a = smin(
        a,
        Math.max(
          smax(y - Yc(x, z), z - Wc(x, y), D.crease || 0.13),
          foot(x) - y,
          x - D.roof[D.roof.length - 1][0],
          D.roof[0][0] - x
        ),
        D.fillet || 0.035
      );
      for (const b of adds) a = smin(a, sdBox(x, y, z, b), b.k || 0.06);
      if (!fl)
        for (const w of [xf, xr]) {
          const r = Math.hypot(x - w, y - Y0) - A - 0.072;
          if (r < 0.1) a = smin(a, smax(Math.max(r, 0.12 - y), Math.max(z - half(x) + 0.03, 0.6 - z), 0.06), 0.09);
        } // a blister round every arch: it is never thin
      for (const w of [xf, xr]) a = Math.max(a, Math.min(A - Math.hypot(x - w, y - Y0), z - 0.655));
      for (const b of cuts) a = smax(a, -sdBox(x, y, z, b), b.k || 0.015);
      return a;
    };
    // the glass, in the side view: everything above the waist and below the roof's rim as far back as the last pillar; `back` a window behind it
    // what is cut out is dark inside, 2 cm past its edge too (the user, 2026-12-10: the back of the Sagivar's and the Virelle's side intakes took the
    // paint — a cut turned back (w) reached past its dark box, drawn unturned)
    const line = (p, q, y) => lerp(p[0], q[0], (y - p[1]) / (q[1] - p[1])),
      top0 = D.rim,
      lamp = L => (x, y, z) => {
        let d = -1;
        for (const b of L) d = Math.max(d, -sdBox(x, y, z, b));
        return d;
      },
      li = lamp([...(D.head || []), ...(D.rear || [])]),
      gr = lamp([...(D.dark || []), ...(D.cuts || []).map(b => Object.assign({}, b, { s: b.s.map(v => v + 0.02) }))]),
      P = D.panel;
    D.mask = (x, y, z) => {
      z = Math.abs(z);
      const c = line(...D.pc, y),
        rim = top0 - y,
        side = Math.min(x - c - 0.06, rim),
        back = D.back ? Math.min(c - 0.07 - x, rim - 0.02, x - D.back, 0.62 - z) : -1,
        glass = Math.min(
          y - Y(x, z) - 0.022,
          Math.max(side, back),
          Math.max(0.5 - z, D.pa[0][0] + 0.05 - x),
          Wc(x, y) + 0.05 - z,
          Yc(x, z) + 0.03 - y
        );
      const dark = Math.max(gr(x, y, z), 0.15 - y);
      const door = Math.min(
          P.door[0] + (y - 0.5) * 0.12 - x,
          x - P.door[1] - (y - 0.5) * 0.22,
          y - 0.2,
          z - 0.55,
          0.06 + (Y(x, z) - y) * 4
        ),
        hood = Math.min(P.hood[0] - x, x - P.hood[1], 0.7 - z - Math.max(0, x - xf) * 0.22),
        lid = P.lid ? Math.min(P.lid[0] - x, x - P.lid[1], 0.66 - z) : -1,
        fuel = 0.07 - Math.hypot(x - P.fuel[0], y - P.fuel[1]) - (z < 0.5 ? 1 : 0);
      return [glass, li(x, y, z), dark, Math.max(door, hood, lid, fuel)];
    };
    /* which part a place belongs to: 1 the front bumper, 2 the rear one, 0 the shell */
    D.part = (x, y) =>
      x > xf + 0.3 && y < Y(x, 0.4) - 0.04 && (x > P.hood[0] - 0.02 || y < 0.58)
        ? 1
        : x < xr - 0.34 && y < top(tail + 0.1) - 0.1
          ? 2
          : 0;
    return D;
  },
  /* triangles about h m across → the shell, the front bumper, the rear one, each { pos, nor, uv, mask (glass, lamp, dark, panel), idx } */
  mesh(D, h) {
    this.make(D);
    const F = D.f,
      x0 = -2.6,
      y0 = 0.01,
      nx = Math.ceil(5.2 / h),
      ny = Math.ceil(1.36 / h),
      nz = Math.ceil(1.12 / h) + 1,
      X = nx + 1,
      Y = ny + 1,
      Z = nz + 1,
      id = (i, j, k) => (k * Y + j) * X + i,
      V = new Float32Array(X * Y * Z),
      px = i => x0 + i * h,
      py = j => y0 + j * h,
      pz = k => (k - 0.5) * h;
    for (let k = 0, q = 0; k < Z; k++)
      for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++, q++) V[q] = F(px(i), py(j), pz(k));
    const e = 0.003,
      grad = (x, y, z) => {
        const a = F(x + e, y, z) - F(x - e, y, z),
          b = F(x, y + e, z) - F(x, y - e, z),
          c = F(x, y, z + e) - F(x, y, z - e),
          l = Math.hypot(a, b, c) || 1;
        return [a / l, b / l, c / l];
      };
    // where the grid's edges cross the surface
    const E = [new Int32Array(V.length).fill(-1), new Int32Array(V.length).fill(-1), new Int32Array(V.length).fill(-1)],
      C = [],
      st = [1, X, X * Y];
    for (let k = 0, q = 0; k < Z; k++)
      for (let j = 0; j < Y; j++)
        for (let i = 0; i < X; i++, q++)
          for (let d = 0; d < 3; d++) {
            if ([i === nx, j === ny, k === nz][d]) continue;
            const a = V[q],
              b = V[q + st[d]];
            if (a < 0 === b < 0) continue;
            const p = [px(i), py(j), pz(k)];
            let t0 = 0,
              t1 = 1,
              f0 = a,
              f1 = b,
              t = a / (a - b);
            for (let s = 0; s < 2; s++) {
              const r = p.slice();
              r[d] += t * h;
              const f = F(...r);
              if (f < 0 === f0 < 0) {
                t0 = t;
                f0 = f;
              } else {
                t1 = t;
                f1 = f;
              }
              t = t0 + ((t1 - t0) * f0) / (f0 - f1 || 1e-9);
            }
            p[d] += t * h;
            E[d][q] = C.length;
            C.push([p, grad(...p)]);
          }
    // one corner in every cell the surface passes: where the planes through its crossings meet
    const at = new Int32Array(nx * ny * nz).fill(-1),
      P = [],
      G = [],
      sharp = [],
      cid = (i, j, k) => (k * ny + j) * nx + i,
      EC = [
        [0, 0, 0, 0],
        [0, 0, 1, 0],
        [0, 0, 0, 1],
        [0, 0, 1, 1],
        [1, 0, 0, 0],
        [1, 1, 0, 0],
        [1, 0, 0, 1],
        [1, 1, 0, 1],
        [2, 0, 0, 0],
        [2, 1, 0, 0],
        [2, 0, 1, 0],
        [2, 1, 1, 0],
      ];
    for (let k = 0; k < nz; k++)
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const L = [];
          for (const [d, a, b, c] of EC) {
            const q = E[d][id(i + a, j + b, k + c)];
            if (q >= 0) L.push(C[q]);
          }
          if (!L.length) continue;
          const m = [0, 0, 0],
            n = [0, 0, 0];
          for (const [p, g] of L)
            for (let d = 0; d < 3; d++) {
              m[d] += p[d] / L.length;
              n[d] += g[d] / L.length;
            }
          const l = (D.hard ? 0.012 : 0.06) * L.length;
          let a = l,
            b = 0,
            c = 0,
            d = l,
            f = 0,
            g = l,
            r = 0,
            s = 0,
            t = 0;
          for (const [p, u] of L) {
            const w = u[0] * (p[0] - m[0]) + u[1] * (p[1] - m[1]) + u[2] * (p[2] - m[2]);
            a += u[0] * u[0];
            b += u[0] * u[1];
            c += u[0] * u[2];
            d += u[1] * u[1];
            f += u[1] * u[2];
            g += u[2] * u[2];
            r += u[0] * w;
            s += u[1] * w;
            t += u[2] * w;
          }
          const D0 = a * (d * g - f * f) - b * (b * g - f * c) + c * (b * f - d * c),
            v = [
              m[0] + (r * (d * g - f * f) - b * (s * g - f * t) + c * (s * f - d * t)) / D0,
              m[1] + (a * (s * g - f * t) - r * (b * g - f * c) + c * (b * t - s * c)) / D0,
              m[2] + (a * (d * t - s * f) - b * (b * t - s * c) + r * (b * f - d * c)) / D0,
            ],
            o = [px(i), py(j), pz(k)];
          for (let q = 0; q < 3; q++) v[q] = clamp(v[q], o[q] - h * 0.05, o[q] + h * 1.05);
          if (!k) v[2] = 0;
          const N = k
            ? grad(...v)
            : (() => {
                const q = grad(v[0], v[1], 0.002);
                q[2] = 0;
                return q;
              })();
          let w = 1;
          for (const [, u] of L) w = Math.min(w, u[0] * n[0] + u[1] * n[1] + u[2] * n[2]);
          at[cid(i, j, k)] = P.length;
          P.push(v);
          G.push(N);
          sharp.push(w < (D.hard || 0.8));
        }
    // a quad round every crossed edge, then its mirror image
    const parts = [[], [], []],
      tri = (a, b, c) => {
        const p = [P[a], P[b], P[c]],
          m = [0, 1, 2].map(d => (p[0][d] + p[1][d] + p[2][d]) / 3),
          u = [0, 1, 2].map(d => p[1][d] - p[0][d]),
          w = [0, 1, 2].map(d => p[2][d] - p[0][d]),
          n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
          l = Math.hypot(...n);
        if (l < 1e-10) return;
        const f = n.map(v => v / l),
          near = i => {
            const g = grad(...[0, 1, 2].map(d => lerp(p[i][d], m[d], D.hard ? 1 : 0.4)));
            return D.hard && g[0] * f[0] + g[1] * f[1] + g[2] * f[2] < 0.97 ? f : g;
          };
        parts[D.part(m[0], m[1], m[2])].push([[a, b, c], [a, b, c].map((q, i) => (sharp[q] ? near(i) : G[q])), f, m]);
      };
    for (let k = 1; k < Z; k++)
      for (let j = 1; j < Y; j++)
        for (let i = 1; i < X; i++)
          for (let d = 0; d < 3; d++) {
            const q = id(i, j, k);
            if (E[d][q] < 0) continue;
            const s =
              d === 0
                ? [
                    [0, -1, -1],
                    [0, 0, -1],
                    [0, 0, 0],
                    [0, -1, 0],
                  ]
                : d === 1
                  ? [
                      [-1, 0, -1],
                      [-1, 0, 0],
                      [0, 0, 0],
                      [0, 0, -1],
                    ]
                  : [
                      [-1, -1, 0],
                      [0, -1, 0],
                      [0, 0, 0],
                      [-1, 0, 0],
                    ];
            const c = s.map(o => at[cid(i + o[0], j + o[1], k + o[2])]);
            if (c.some(v => v === undefined || v < 0)) continue;
            if (V[q] >= 0) c.reverse();
            const D2 = (a, b) => (P[a][0] - P[b][0]) ** 2 + (P[a][1] - P[b][1]) ** 2 + (P[a][2] - P[b][2]) ** 2;
            const off = (a, b) =>
              Math.abs(F((P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2, (P[a][2] + P[b][2]) / 2));
            if (D.hard ? off(c[0], c[2]) <= off(c[1], c[3]) : D2(c[0], c[2]) <= D2(c[1], c[3])) {
              tri(c[0], c[1], c[2]);
              tri(c[0], c[2], c[3]);
            } else {
              tri(c[0], c[1], c[3]);
              tri(c[1], c[2], c[3]);
            }
          }
    // corners that are alike are one; the inside of a wheel's arch is dark to its very edge
    const K = P.map(p => D.mask(p[0], p[1], p[2])),
      VW = { front: 0, rear: 1, top: 2, right: 3, left: 4 },
      A = this.ARCH,
      Y0 = this.Y0;
    return parts.map(list => {
      const o = { pos: [], nor: [], uv: [], mask: [], idx: [] },
        seen = new Int32Array(P.length * 20).fill(-1);
      for (const sg of [1, -1])
        for (const [q, g, f, m] of list) {
          const R = f[2] < -0.05 && f[1] > 0.3 ? 'top' : this.view(f[0], f[1], f[2] * sg),
            well = [D.xf, D.xr].some(w => {
              const x = m[0] - w,
                y = m[1] - Y0,
                r = Math.hypot(x, y);
              return r < A + 0.012 && m[2] > 0.6 && (f[0] * x + f[1] * y < -0.35 * r || (f[2] > 0.8 && m[2] < 0.7));
            })
              ? 1
              : 0;
          for (const i of sg > 0 ? [0, 1, 2] : [0, 2, 1]) {
            const v = q[i],
              key = v * 20 + VW[R] * 4 + (sg > 0 ? 2 : 0) + well;
            if (!sharp[v] && seen[key] >= 0) {
              o.idx.push(seen[key]);
              continue;
            }
            const p = P[v],
              z = p[2] * sg,
              k = K[v];
            if (!sharp[v]) seen[key] = o.pos.length / 3;
            o.idx.push(o.pos.length / 3);
            o.pos.push(p[0], p[1], z);
            o.nor.push(g[i][0], g[i][1], g[i][2] * sg);
            o.uv.push(...this.paint(R, p[0], p[1], z));
            if (well) o.mask.push(-1, -1, 1, -1);
            else o.mask.push(k[0], k[1], k[2], k[3]);
          }
        }
      return o;
    });
  },
  /* which of the paint's views a face is seen in, and a place's spot on the picture (0…1, v down) */
  view: (x, y, z) => (Math.abs(x) > 0.74 ? (x > 0 ? 'front' : 'rear') : y > 0.6 ? 'top' : z > 0 ? 'right' : 'left'),
  paint(R, x, y, z) {
    const [a, b, w, h] = LIV[R],
      u =
        R === 'left'
          ? 0.5 - x / LIV.L
          : R === 'front'
            ? 0.5 - z / LIV.W
            : R === 'rear'
              ? 0.5 + z / LIV.W
              : 0.5 + x / LIV.L,
      v = R === 'top' ? 0.5 + z / LIV.W : 1 - y / (R === 'front' || R === 'rear' ? 1 : LIV.H);
    return [(a + clamp(u, 0.002, 0.998) * w) / LIV.S, (b + clamp(v, 0.004, 0.996) * h) / LIV.S];
  },
};

const CARS_OF = {
  /* the engine in front, a long hood, the cabin far back */
  tourer: {
    xf: 1.36,
    xr: -1.34,
    nose: 2.36,
    tail: -2.3,
    bow: 0.36,
    rake: 0.42,
    round: 0.2,
    wing: [0.1, 0.08, 0.76],
    waist: 0.07,
    tumble: 0.52,
    mid: -0.35,
    top: [
      [-2.4, 0.9],
      [-2.2, 0.94],
      [-1.7, 0.92],
      [-1.2, 0.9],
      [0.5, 0.88],
      [1, 0.84],
      [1.5, 0.77],
      [1.9, 0.69],
      [2.2, 0.59],
      [2.4, 0.5],
    ],
    half: [
      [-2.4, 0.95],
      [-1.9, 1],
      [-1.34, 1.015],
      [-0.8, 0.975],
      [0.5, 0.96],
      [1, 0.98],
      [1.36, 1],
      [1.8, 0.98],
      [2.4, 0.93],
    ],
    roof: [
      [-2.1, 0.7],
      [-1.75, 0.9],
      [-1.2, 1.07],
      [-0.7, 1.185],
      [-0.3, 1.22],
      [0, 1.2],
      [0.3, 1.1],
      [0.75, 0.88],
      [1, 0.7],
    ],
    cab: [
      [-2, 0.5],
      [-1.2, 0.66],
      [-0.4, 0.74],
      [0.6, 0.76],
    ],
    rim: 1.165,
    pa: [
      [0.56, 0.9],
      [-0.02, 1.18],
    ],
    pc: [
      [-1.45, 0.9],
      [-0.85, 1.14],
    ],
    back: -1.75,
    panel: { door: [0.42, -0.72], hood: [2.02, 0.72], lid: [-1.7, -2.18], fuel: [-1.2, 0.8] },
    head: [{ c: [1.98, 0.6, 0.72], s: [0.3, 0.065, 0.13], r: 0.05, t: -0.35, w: 0.45 }],
    rear: [{ c: [-2.25, 0.74, 0.62], s: [0.2, 0.035, 0.28], r: 0.03 }],
    dark: [
      { c: [2.35, 0.32, 0], s: [0.35, 0.13, 0.5], r: 0.06 },
      { c: [2.2, 0.3, 0.78], s: [0.3, 0.09, 0.12], r: 0.05 },
      { c: [-2.3, 0.42, 0], s: [0.3, 0.14, 0.72], r: 0.05 },
    ],
    cuts: [
      { c: [2.42, 0.32, 0], s: [0.2, 0.11, 0.46], r: 0.05, k: 0.02 },
      { c: [0.92, 0.52, 0.99], s: [0.12, 0.1, 0.05], r: 0.03, t: 0.3 },
    ],
  },
  /* the engine behind the seats: a short wedge of a nose, the cabin forward */
  wedge: {
    xf: 1.3,
    xr: -1.33,
    nose: 2.26,
    tail: -2.2,
    bow: 0.4,
    rake: 0.62,
    round: 0.16,
    wing: [0.2, 0.08, 0.76],
    waist: 0.1,
    tumble: 0.6,
    mid: 0.05,
    vee: 0.04,
    top: [
      [-2.4, 0.9],
      [-2.1, 0.93],
      [-1.6, 0.93],
      [-1, 0.91],
      [0.4, 0.86],
      [0.9, 0.76],
      [1.3, 0.67],
      [1.7, 0.58],
      [2, 0.5],
      [2.3, 0.42],
    ],
    half: [
      [-2.4, 0.96],
      [-1.8, 1.01],
      [-1.33, 1.02],
      [-0.8, 0.99],
      [0.2, 0.94],
      [0.8, 0.96],
      [1.3, 0.995],
      [1.7, 0.97],
      [2.3, 0.9],
    ],
    roof: [
      [-2, 0.7],
      [-1.6, 0.9],
      [-1, 1.03],
      [-0.5, 1.12],
      [0, 1.16],
      [0.25, 1.14],
      [0.6, 1.01],
      [1.05, 0.77],
      [1.3, 0.6],
    ],
    cab: [
      [-2, 0.4],
      [-1.2, 0.56],
      [-0.3, 0.7],
      [0.5, 0.75],
    ],
    rim: 1.105,
    pa: [
      [0.82, 0.84],
      [0.2, 1.12],
    ],
    pc: [
      [-0.85, 0.9],
      [-0.5, 1.09],
    ],
    panel: { door: [0.7, -0.38], hood: [1.92, 1.0], lid: [-0.95, -2.05], fuel: [0.95, 0.72] },
    head: [{ c: [1.82, 0.58, 0.74], s: [0.28, 0.05, 0.12], r: 0.04, t: -0.42, w: 0.5 }],
    rear: [{ c: [-2.15, 0.72, 0.5], s: [0.2, 0.028, 0.42], r: 0.02 }],
    dark: [
      { c: [2.2, 0.3, 0.55], s: [0.35, 0.11, 0.3], r: 0.06, w: 0.2 },
      { c: [-2.2, 0.5, 0], s: [0.3, 0.2, 0.7], r: 0.05 },
      { c: [-0.62, 0.6, 0.98], s: [0.24, 0.16, 0.14], r: 0.05, t: 0.25 },
      { c: [-1.3, 1, 0], s: [0.45, 0.1, 0.34], r: 0.05 },
    ],
    cuts: [
      { c: [2.28, 0.3, 0.55], s: [0.2, 0.09, 0.27], r: 0.05, w: 0.25 },
      { c: [-0.7, 0.6, 1.02], s: [0.22, 0.13, 0.12], r: 0.05, t: 0.25, w: 0.28, k: 0.03 },
    ],
    badge: { hood: 1.5, name: 1.86, nose: 0.42, tail: 0.64, side: [0, -2, 0.01] },
  },
  /* the engine behind the rear axle: an upright screen, one line from the roof to the tail, wide hips */
  fastback: {
    xf: 1.28,
    xr: -1.26,
    nose: 2.2,
    tail: -2.2,
    bow: 0.44,
    rake: 0.55,
    round: 0.2,
    wing: [0.17, 0.17, 0.78],
    ridge: 0.22,
    waist: 0.06,
    tumble: 0.5,
    mid: 0.1,
    soft: 0.14,
    kamm: 0.3,
    top: [
      [-2.4, 0.7],
      [-2.1, 0.78],
      [-1.7, 0.82],
      [-1.2, 0.84],
      [0.4, 0.85],
      [0.9, 0.8],
      [1.3, 0.7],
      [1.7, 0.61],
      [2, 0.54],
      [2.3, 0.46],
    ],
    half: [
      [-2.4, 0.93],
      [-1.8, 1.02],
      [-1.26, 1.035],
      [-0.7, 0.97],
      [0.3, 0.93],
      [0.85, 0.955],
      [1.28, 0.99],
      [1.7, 0.96],
      [2.3, 0.88],
    ],
    roof: [
      [-2.15, 0.72],
      [-1.8, 0.84],
      [-1.3, 0.99],
      [-0.7, 1.14],
      [-0.1, 1.23],
      [0.25, 1.22],
      [0.5, 1.13],
      [0.95, 0.83],
      [1.15, 0.65],
    ],
    cab: [
      [-2.1, 0.5],
      [-1.4, 0.6],
      [-0.5, 0.71],
      [0.6, 0.74],
    ],
    rim: 1.17,
    pa: [
      [0.78, 0.88],
      [0.34, 1.18],
    ],
    pc: [
      [-1.15, 0.9],
      [-0.55, 1.14],
    ],
    back: -1.5,
    panel: { door: [0.6, -0.5], hood: [1.95, 0.98], lid: [-1.55, -2.08], fuel: [0.9, 0.74] },
    head: [{ c: [1.8, 0.66, 0.7], s: [0.3, 0.045, 0.2], r: 0.04, t: -0.5, w: 0.5 }],
    rear: [{ c: [-2.15, 0.68, 0], s: [0.25, 0.022, 0.86], r: 0.02 }],
    dark: [
      { c: [2.2, 0.28, 0], s: [0.35, 0.09, 0.4], r: 0.05 },
      { c: [2.1, 0.3, 0.7], s: [0.35, 0.11, 0.17], r: 0.05, w: 0.35 },
      { c: [-2.2, 0.36, 0], s: [0.3, 0.12, 0.6], r: 0.04 },
      { c: [-2.15, 0.48, 0.82], s: [0.3, 0.08, 0.1], r: 0.03 },
      { c: [-1.78, 0.9, 0], s: [0.16, 0.16, 0.45], r: 0.04 },
    ],
    cuts: [
      { c: [2.28, 0.28, 0], s: [0.2, 0.07, 0.37], r: 0.04 },
      { c: [-0.72, 0.66, 1.0], s: [0.14, 0.07, 0.08], r: 0.03, t: 0.3, w: 0.3, k: 0.03 },
    ],
    aero: { y: 1.22, legs: 0.4 },
    pipe: 0.09,
    badge: { nose: 0.43, tail: 0.56, hood: 1.34, name: 1.74, side: [0, -2, 0.01] },
  },
  /* a big front-engined coupe with square shoulders */
  muscle: {
    xf: 1.38,
    xr: -1.36,
    nose: 2.36,
    tail: -2.34,
    bow: 0.22,
    rake: 0.16,
    round: 0.1,
    wing: [0.04, 0.05, 0.78],
    ridge: 0.3,
    waist: 0.045,
    tumble: 0.5,
    mid: -0.3,
    soft: 0.1,
    lean: 0.09,
    kamm: 0.04,
    top: [
      [-2.4, 0.99],
      [-2.1, 1],
      [-1.5, 0.97],
      [-1, 0.95],
      [0.6, 0.93],
      [1.1, 0.9],
      [1.6, 0.86],
      [2, 0.81],
      [2.2, 0.75],
      [2.4, 0.66],
    ],
    half: [
      [-2.4, 0.985],
      [-1.9, 1.01],
      [-1.36, 1.025],
      [-0.85, 0.985],
      [0.6, 0.975],
      [1, 1],
      [1.38, 1.02],
      [1.9, 1],
      [2.4, 0.96],
    ],
    roof: [
      [-1.95, 0.75],
      [-1.6, 0.95],
      [-1.1, 1.14],
      [-0.65, 1.245],
      [-0.2, 1.27],
      [0.1, 1.24],
      [0.4, 1.11],
      [0.75, 0.92],
      [0.95, 0.75],
    ],
    cab: [
      [-2, 0.56],
      [-1.2, 0.68],
      [-0.4, 0.75],
      [0.6, 0.78],
    ],
    rim: 1.215,
    pa: [
      [0.6, 0.96],
      [0.08, 1.23],
    ],
    pc: [
      [-1.12, 0.95],
      [-0.8, 1.2],
    ],
    back: -1.6,
    panel: { door: [0.5, -0.66], hood: [2.1, 0.72], lid: [-1.62, -2.2], fuel: [-1.1, 0.84] },
    head: [{ c: [2.2, 0.66, 0.74], s: [0.3, 0.04, 0.19], r: 0.03, w: 0.15 }],
    rear: [
      { c: [-2.3, 0.8, 0.8], s: [0.2, 0.05, 0.05], r: 0.02 },
      { c: [-2.3, 0.8, 0.66], s: [0.2, 0.05, 0.05], r: 0.02 },
      { c: [-2.3, 0.8, 0.52], s: [0.2, 0.05, 0.05], r: 0.02 },
    ],
    dark: [
      { c: [2.36, 0.62, 0], s: [0.3, 0.075, 0.52], r: 0.03 },
      { c: [2.3, 0.3, 0], s: [0.35, 0.11, 0.62], r: 0.04 },
      { c: [1.2, 0.94, 0.3], s: [0.2, 0.12, 0.11], r: 0.02 },
      { c: [-2.34, 0.36, 0], s: [0.3, 0.12, 0.76], r: 0.04 },
    ],
    cuts: [
      { c: [2.45, 0.62, 0], s: [0.2, 0.055, 0.49], r: 0.03 },
      { c: [2.42, 0.3, 0], s: [0.2, 0.09, 0.58], r: 0.04 },
      { c: [0.94, 0.6, 1.04], s: [0.09, 0.12, 0.07], r: 0.02, t: 0.15 },
    ],
    adds: [{ c: [1.25, 0.86, 0], s: [0.55, 0.06, 0.3], r: 0.05, t: -0.06, k: 0.09 }],
    aero: { y: 1.28, legs: 0.5, x: -2.2 },
    pipe: 0.5,
    badge: { nose: 0.46, tail: 0.62, hood: 1.55, name: 1.98 },
  },
  /* low and long, a narrow cabin between two high rear wings, deep channels along its sides */
  arrow: {
    xf: 1.34,
    xr: -1.36,
    nose: 2.36,
    tail: -2.28,
    bow: 0.46,
    rake: 0.8,
    round: 0.1,
    wing: [0.19, 0.12, 0.8],
    ridge: 0.3,
    waist: 0.08,
    tumble: 0.66,
    mid: 0.1,
    vee: 0.03,
    soft: 0.1,
    lean: 0.1,
    top: [
      [-2.4, 0.84],
      [-2.1, 0.87],
      [-1.6, 0.87],
      [-1, 0.85],
      [0.4, 0.8],
      [0.9, 0.73],
      [1.34, 0.64],
      [1.7, 0.55],
      [2, 0.47],
      [2.4, 0.37],
    ],
    half: [
      [-2.4, 0.98],
      [-1.8, 1.02],
      [-1.36, 1.03],
      [-0.8, 1.0],
      [0.2, 0.95],
      [0.85, 0.97],
      [1.34, 1.005],
      [1.8, 0.98],
      [2.4, 0.92],
    ],
    roof: [
      [-2.1, 0.7],
      [-1.7, 0.86],
      [-1.1, 1.0],
      [-0.5, 1.1],
      [0.05, 1.135],
      [0.3, 1.11],
      [0.7, 0.97],
      [1.15, 0.73],
      [1.4, 0.56],
    ],
    cab: [
      [-2, 0.2],
      [-1.2, 0.4],
      [-0.4, 0.63],
      [0.5, 0.71],
    ],
    rim: 1.08,
    pa: [
      [0.86, 0.82],
      [0.24, 1.09],
    ],
    pc: [
      [-1.0, 0.9],
      [-0.6, 1.08],
    ],
    panel: { door: [0.72, -0.4], hood: [1.96, 1.1], lid: [-1.2, -2.1], fuel: [0.98, 0.7] },
    head: [{ c: [1.84, 0.55, 0.73], s: [0.1, 0.2, 0.075], r: 0.035, t: 0.48, w: 0.4, q: 0.5 }],
    rear: [{ c: [-2.2, 0.7, 0], s: [0.25, 0.016, 0.9], r: 0.012 }],
    dark: [
      { c: [2.25, 0.25, 0.52], s: [0.4, 0.1, 0.34], r: 0.05, w: 0.3 },
      { c: [-2.28, 0.46, 0], s: [0.3, 0.18, 0.78], r: 0.03 },
      { c: [-0.72, 0.58, 1.02], s: [0.22, 0.15, 0.17], r: 0.05, t: 0.22 },
    ],
    cuts: [
      { c: [2.32, 0.25, 0.52], s: [0.22, 0.07, 0.28], r: 0.04, w: 0.35 },
      { c: [-0.8, 0.58, 1.06], s: [0.2, 0.12, 0.14], r: 0.05, t: 0.22, w: 0.3, k: 0.04 },
    ],
    aero: { y: 1.16, span: 0.97, x: -2.22, legs: 0.3 },
    badge: { hood: 1.58, name: 1.93, nose: 0.39, tail: -2, side: [0, -2, 0.01] },
  },
  /* a short saloon-based coupe in wide boxed wings */
  box: {
    xf: 1.32,
    xr: -1.3,
    nose: 2.2,
    tail: -2.2,
    bow: 0.18,
    rake: 0.2,
    round: 0.08,
    wing: [0, 0, 0.8],
    ridge: 0.3,
    waist: 0.13,
    tumble: 0.46,
    mid: -0.15,
    soft: 0.085,
    lean: 0.06,
    kamm: 0.06,
    top: [
      [-2.4, 0.98],
      [-2, 1],
      [-1.4, 0.97],
      [0.6, 0.93],
      [1.1, 0.89],
      [1.6, 0.84],
      [2, 0.77],
      [2.3, 0.7],
    ],
    half: [
      [-2.4, 0.96],
      [-1.95, 1.0],
      [-1.75, 1.03],
      [-0.92, 1.03],
      [-0.56, 0.935],
      [0.54, 0.935],
      [0.9, 1.02],
      [1.75, 1.02],
      [2, 0.98],
      [2.4, 0.92],
    ],
    roof: [
      [-1.95, 0.75],
      [-1.65, 0.95],
      [-1.2, 1.17],
      [-0.7, 1.29],
      [-0.2, 1.31],
      [0.15, 1.28],
      [0.45, 1.14],
      [0.85, 0.91],
      [1, 0.75],
    ],
    cab: [
      [-2, 0.6],
      [-1.2, 0.69],
      [-0.4, 0.74],
      [0.6, 0.76],
    ],
    rim: 1.25,
    pa: [
      [0.7, 0.96],
      [0.12, 1.27],
    ],
    pc: [
      [-1.2, 0.96],
      [-0.95, 1.22],
    ],
    back: -1.65,
    panel: { door: [0.58, -0.6], hood: [2.0, 0.8], lid: [-1.66, -2.12], fuel: [-1.15, 0.86] },
    head: [{ c: [2.05, 0.66, 0.66], s: [0.3, 0.055, 0.2], r: 0.035, w: 0.12 }],
    rear: [{ c: [-2.15, 0.78, 0.7], s: [0.2, 0.045, 0.2], r: 0.02 }],
    dark: [
      { c: [2.2, 0.6, 0], s: [0.3, 0.09, 0.32], r: 0.04 },
      { c: [2.15, 0.3, 0], s: [0.35, 0.12, 0.74], r: 0.04 },
      { c: [1.3, 0.92, 0], s: [0.24, 0.12, 0.34], r: 0.03 },
      { c: [-2.2, 0.36, 0], s: [0.3, 0.12, 0.74], r: 0.04 },
      { c: [0.86, 0.5, 1.02], s: [0.06, 0.22, 0.12], r: 0.02 },
    ],
    cuts: [{ c: [2.3, 0.3, 0], s: [0.2, 0.1, 0.7], r: 0.04 }],
    aero: { y: 1.32, legs: 0.42, x: -2.06 },
    pipe: 0.42,
    badge: { nose: 0.465, tail: 0.6, hood: 1.74, side: [-1.3, 0.87, 0.08] },
  },
  /* a chisel (asked for by the user): one line from a sharp prow over the screen to the tail, the wings level with the hood, hard edges */
  chisel: {
    xf: 1.32,
    xr: -1.34,
    nose: 2.47,
    tail: -2.2,
    bow: 0.46,
    point: 1.3,
    rake: 0.2,
    under: [0.52, 0.45],
    round: 0.12,
    wing: [0, 0, 0.25],
    ridge: 0.45,
    waist: 0.07,
    tumble: 0.62,
    mid: 0.05,
    kamm: 0.22,
    soft: 0.006,
    tip: 0.006,
    crease: 0.1,
    fillet: 0.006,
    hard: 0.85,
    top: [
      [-2.4, 0.93],
      [-1.9, 0.95],
      [-0.9, 0.9],
      [0.4, 0.855],
      [0.95, 0.82],
      [1.4, 0.75],
      [1.9, 0.6],
      [2.5, 0.37],
    ],
    fender: [
      [-2.4, 0.95],
      [-1.8, 0.99],
      [-1.2, 0.99],
      [-0.5, 0.9],
      [0.4, 0.855],
      [1.0, 0.84],
      [1.42, 0.815],
      [1.9, 0.635],
      [2.5, 0.37],
    ],
    half: [
      [-2.4, 0.97],
      [-1.8, 1.03],
      [-1.1, 1.035],
      [-0.5, 0.95],
      [0.5, 0.94],
      [1.0, 0.985],
      [1.6, 0.99],
      [2.5, 0.9],
    ],
    roof: [
      [-2.0, 0.7],
      [-1.72, 0.89],
      [-1, 1.03],
      [-0.4, 1.12],
      [0, 1.15],
      [0.25, 1.12],
      [0.6, 1.0],
      [1.02, 0.81],
      [1.3, 0.66],
    ],
    cab: [
      [-2, 0.4],
      [-1.2, 0.55],
      [-0.3, 0.68],
      [0.5, 0.74],
    ],
    rim: 1.1,
    pa: [
      [0.84, 0.87],
      [0.16, 1.1],
    ],
    pc: [
      [-0.98, 0.92],
      [-0.56, 1.07],
    ],
    panel: { door: [0.74, -0.4], hood: [2.08, 1.06], lid: [-1.0, -2.08], fuel: [0.95, 0.7] },
    head: [{ c: [1.95, 0.66, 0.72], s: [0.2, 0.14, 0.05], r: 0.004, w: -0.5 }],
    rear: [{ c: [-2.14, 0.77, 0.56], s: [0.25, 0.034, 0.34], r: 0.004 }],
    dark: [
      { c: [2.3, 0.2, 0], s: [0.5, 0.115, 0.88], r: 0.01 },
      { c: [1.5, 0.72, 0.4], s: [0.2, 0.14, 0.075], r: 0.01, w: -0.3 },
      { c: [-2.2, 0.46, 0], s: [0.3, 0.2, 0.84], r: 0.01 },
      { c: [-0.75, 0.5, 1.0], s: [0.13, 0.23, 0.22], r: 0.01, t: 0.3 },
      { c: [-1.4, 1.0, 0], s: [0.46, 0.12, 0.34], r: 0.01 },
    ],
    cuts: [
      { c: [2.42, 0.235, 0], s: [0.2, 0.06, 0.4], r: 0.01 },
      { c: [2.2, 0.235, 0.68], s: [0.2, 0.06, 0.17], r: 0.01, w: 0.35 },
      { c: [-0.77, 0.5, 1.07], s: [0.11, 0.2, 0.12], r: 0.01, t: 0.3, w: 0.3, k: 0.01 },
    ],
    aero: { y: 1.2, span: 0.96, x: -2.14, legs: 0.36 },
    pipe: 0.1,
    badge: { hood: 1.4, name: 1.84, nose: -2, tail: 0.9, side: [-1.36, 0.86, 0.085] },
  },
  /* the engine behind the seats, a GT of the long races (the user, 2026-12-10: in the spirit of his reference, our own lines): a low wide cabin
     forward, a short nose, a long flat deck; behind the door an upright blade down to the sill, an intake behind it; wide hips, a flat tail all grille */
  blade: {
    xf: 1.32,
    xr: -1.35,
    nose: 2.24,
    tail: -2.25,
    bow: 0.3,
    rake: 0.4,
    round: 0.08,
    wing: [0.12, 0.13, 0.8],
    ridge: 0.28,
    waist: 0.09,
    tumble: 0.5,
    mid: 0.0,
    soft: 0.11,
    lean: 0.09,
    kamm: 0.4,
    top: [
      [-2.4, 0.92],
      [-2.1, 0.95],
      [-1.6, 0.94],
      [-1, 0.91],
      [0.4, 0.87],
      [0.9, 0.79],
      [1.3, 0.71],
      [1.7, 0.63],
      [2, 0.57],
      [2.3, 0.5],
    ],
    half: [
      [-2.4, 0.97],
      [-1.8, 1.035],
      [-1.35, 1.045],
      [-0.8, 0.99],
      [0.2, 0.955],
      [0.8, 0.975],
      [1.32, 1.005],
      [1.7, 0.98],
      [2.3, 0.92],
    ],
    roof: [
      [-2.05, 0.8],
      [-1.6, 0.93],
      [-1.0, 1.05],
      [-0.45, 1.16],
      [0.0, 1.2],
      [0.3, 1.18],
      [0.62, 1.07],
      [1.0, 0.86],
      [1.28, 0.68],
    ],
    cab: [
      [-2, 0.42],
      [-1.2, 0.56],
      [-0.3, 0.71],
      [0.5, 0.76],
    ],
    rim: 1.15,
    pa: [
      [0.8, 0.88],
      [0.25, 1.17],
    ],
    pc: [
      [-0.72, 0.92],
      [-0.46, 1.14],
    ],
    panel: { door: [0.7, -0.22], hood: [1.95, 1.0], lid: [-1.05, -2.1], fuel: [0.95, 0.74] },
    head: [{ c: [1.995, 0.542, 0.68], s: [0.1, 0.04, 0.18], r: 0.02, w: 0.42, b: 0.6 }],
    rear: [{ c: [-2.2, 0.83, 0.6], s: [0.25, 0.03, 0.32], r: 0.015 }],
    dark: [
      { c: [2.24, 0.36, 0], s: [0.35, 0.19, 0.42], r: 0.06 },
      { c: [2.15, 0.3, 0.76], s: [0.3, 0.1, 0.14], r: 0.04, w: 0.3 },
      { c: [-2.24, 0.52, 0], s: [0.3, 0.2, 0.8], r: 0.03 },
      { c: [-0.58, 0.55, 1.0], s: [0.2, 0.18, 0.17], r: 0.04, t: 0.18 },
      { c: [-1.45, 1.0, 0], s: [0.5, 0.08, 0.32], r: 0.03 },
      { c: [-0.3, 0.52, 1.06], s: [0.08, 0.34, 0.05], r: 0.02 },
    ],
    cuts: [
      { c: [2.32, 0.36, 0], s: [0.2, 0.16, 0.39], r: 0.05 },
      { c: [-0.62, 0.55, 1.05], s: [0.2, 0.15, 0.13], r: 0.04, t: 0.18, w: 0.28, k: 0.03 },
    ],
    adds: [{ c: [-0.3, 0.52, 0.965], s: [0.06, 0.32, 0.07], r: 0.02, k: 0.03 }],
    aero: { y: 1.27, span: 0.96, x: -2.16, legs: 0.36 },
    pipe: 0.12,
    badge: { hood: 1.5, name: 1.84, nose: 0.48, tail: 0.68, side: [0, -2, 0.01] },
  },
};
