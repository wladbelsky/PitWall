'use strict';
/* ===== The cars drawn =====
   A body (js/bodywork.js) and what is bolted to it: splitter, canards, skirts, diffuser, rear wing, mirrors, wheels. A car is
   five things that can come apart — shell, front bumper, rear bumper, wing, wheels — each an instanced mesh a type and a grain of
   detail, all of one material. Every face has its kind (CK) and its place on the paint's picture.                              */
const TYRE_Z = { S: 1, M: 2, H: 3, W: 4 }; // a wheel's compound as the shader reads it (the stripe on its side): made once, not a frame
const CK = { body: 0, flat: 1, carbon: 2, rubber: 3, rim: 4, disc: 5, steel: 6, lamp: 7, in: 8 };
const CARS = {
  b: null,
  made: {},
  list: [],
  pools: [],
  _v: new THREE.Matrix4(),
  PART: ['shell', 'front', 'rear', 'wing', 'wheel'],
  open() {
    this.b = { pos: [], nor: [], bit: [], mask: [], idx: [] };
    return this.b;
  },
  put(p, n, u, v, kind, tone = 1) {
    const b = this.b;
    b.idx.push(b.pos.length / 3);
    b.pos.push(p[0], p[1], p[2]);
    b.nor.push(n[0], n[1], n[2]);
    b.bit.push(u, v, kind, tone);
    b.mask.push(-1, -1, -1, -1);
  },
  /* a flat polygon, its corners counted so that it faces outwards (DoubleSide forgives) */
  face(P, kind, tone = 1, uv) {
    const [a, b, c] = P,
      u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
      l = Math.hypot(...n) || 1,
      m = n.map(q => q / l);
    for (let i = 1; i < P.length - 1; i++)
      for (const j of [0, i, i + 1]) this.put(P[j], m, uv ? uv[j][0] : 0.1, uv ? uv[j][1] : 0.79, kind, tone);
  },
  box(x, y, z, w, h, d, kind, tone) {
    const a = x - w / 2,
      b = x + w / 2,
      c = y - h / 2,
      e = y + h / 2,
      f = z - d / 2,
      g = z + d / 2;
    for (const P of [
      [
        [a, c, g],
        [b, c, g],
        [b, e, g],
        [a, e, g],
      ],
      [
        [b, c, f],
        [a, c, f],
        [a, e, f],
        [b, e, f],
      ],
      [
        [b, c, g],
        [b, c, f],
        [b, e, f],
        [b, e, g],
      ],
      [
        [a, c, f],
        [a, c, g],
        [a, e, g],
        [a, e, f],
      ],
      [
        [a, e, g],
        [b, e, g],
        [b, e, f],
        [a, e, f],
      ],
      [
        [a, c, f],
        [b, c, f],
        [b, c, g],
        [a, c, g],
      ],
    ])
      this.face(P, kind, tone);
  },
  /* an outline [[a, b]…] given thickness: at(a, b, s) its place, s −1 and 1 the two faces */
  slab(P, at, kind, tone = 1) {
    const t = THREE.ShapeUtils.triangulateShape(
      P.map(p => new THREE.Vector2(p[0], p[1])),
      []
    );
    for (const s of [1, -1])
      for (const f of t)
        this.face(
          (s > 0 ? f : [...f].reverse()).map(i => at(P[i][0], P[i][1], s)),
          kind,
          tone
        );
    for (let i = 0; i < P.length; i++) {
      const p = P[i],
        q = P[(i + 1) % P.length];
      this.face([at(...p, 1), at(...p, -1), at(...q, -1), at(...q, 1)], kind, tone);
    }
  },
  /* a smooth sheet f(i, j) over n × m points, normals from its neighbours */
  sheet(n, m, f, kind, tone = 1, uv) {
    const G = [];
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const a = f(i + 0.01, j),
          b = f(i - 0.01, j),
          c = f(i, j + 0.01),
          d = f(i, j - 0.01),
          u = [0, 1, 2].map(k => a[k] - b[k]),
          w = [0, 1, 2].map(k => c[k] - d[k]),
          q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
          l = Math.hypot(...q) || 1;
        G.push([f(i, j), q.map(k => k / l), uv ? uv(i / n, j / m) : [0.1, 0.79]]);
      }
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i,
          b = a + 1,
          c = a + n + 1,
          d = c + 1;
        for (const k of [a, b, c, b, d, c]) this.put(G[k][0], G[k][1], G[k][2][0], G[k][2][1], kind, tone);
      }
  },
  rod(a, b, r, n, kind, tone = 1, r1 = r) {
    const d = new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
      u = new V3().crossVectors(d, Math.abs(d.y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0)).normalize(),
      w = new V3().crossVectors(d, u);
    this.sheet(
      n,
      1,
      (i, j) => {
        const t = (i / n) * TAU,
          c = Math.cos(t),
          s = Math.sin(t),
          q = lerp(r, r1, j);
        return [0, 1, 2].map(k => lerp(a[k], b[k], j) + (u.getComponent(k) * c + w.getComponent(k) * s) * q);
      },
      kind,
      tone
    );
  },
  /* where the body's side is at x y (z of its skin) */
  skin(D, x, y) {
    let a = 0.3,
      b = 1.2;
    for (let i = 0; i < 16; i++) {
      const m = (a + b) / 2;
      if (D.f(x, y, m) < 0) a = m;
      else b = m;
    }
    return a;
  },
  roofAt(D, x, z) {
    let a = 0.3,
      b = 1.5;
    for (let i = 0; i < 16; i++) {
      const m = (a + b) / 2;
      if (D.f(x, m, z) < 0) a = m;
      else b = m;
    }
    return a;
  },
  noseAt(D, y, z) {
    let a = 1.2,
      b = 2.7;
    for (let i = 0; i < 16; i++) {
      const m = (a + b) / 2;
      if (D.f(m, y, z) < 0) a = m;
      else b = m;
    }
    return a;
  },
  tailAt(D, y, z) {
    let a = -2.7,
      b = -1.2;
    for (let i = 0; i < 16; i++) {
      const m = (a + b) / 2;
      if (D.f(m, y, z) < 0) b = m;
      else a = m;
    }
    return b;
  },

  /* ---- what is bolted on ---- */
  nose(D, q) {
    const n = q > 1 ? 18 : 8,
      e = [],
      Z = 0.98;
    for (let i = 0; i <= n; i++) {
      const z = lerp(-Z, Z, i / n);
      e.push([D.N(z, 0.2) + lerp(0.1, 0.03, (z / Z) ** 4), z]);
    }
    const P = [...e, [D.xf + 0.44, Z], [D.xf + 0.44, -Z]];
    this.slab(P, (x, z, s) => [x, 0.072 + s * 0.011, z], CK.carbon);
    if (q < 1) return; // the splitter
    for (const s of [-1, 1]) {
      const x0 = D.xf + 0.48,
        x1 = e[0][0] + 0.02;
      this.slab(
        [
          [x0, 0.08],
          [x1, 0.08],
          [x1 - 0.04, 0.15],
          [x0 + 0.05, 0.16],
        ],
        (x, y, t) => [x, y, s * (Z + t * 0.006)],
        CK.carbon
      );
      if (q > 1)
        for (const [x, y, l] of [
          [D.xf + 0.62, 0.33, 0.34],
          [D.xf + 0.56, 0.48, 0.26],
        ]) {
          if (y + 0.1 > D.Y(x + l / 2, 0.8)) continue;
          const a = this.skin(D, x - l / 2, y - 0.04) - 0.02,
            b = this.skin(D, x + l / 2 - 0.02, y + 0.06) - 0.02;
          this.face(
            [
              [x - l / 2, y + 0.07, s * a],
              [x + l / 2, y - 0.03, s * b],
              [x + l / 2 - 0.06, y - 0.02, s * (b + 0.07)],
              [x - l / 2, y + 0.09, s * (a + 0.09)],
            ],
            CK.carbon
          );
          this.face(
            [
              [x + l / 2 - 0.06, y - 0.03, s * (b + 0.07)],
              [x - l / 2, y + 0.05, s * (a + 0.09)],
              [x - l / 2, y + 0.13, s * (a + 0.09)],
              [x + l / 2 - 0.06, y - 0.005, s * (b + 0.07)],
            ],
            CK.carbon
          );
        }
    }
    if (q > 1) {
      this.rod(
        [this.noseAt(D, 0.22, 0.5), 0.22, 0.5],
        [this.noseAt(D, 0.22, 0.5) + 0.06, 0.22, 0.5],
        0.012,
        6,
        CK.flat,
        1
      );
    }
  },
  middle(D, q) {
    for (const s of [-1, 1]) {
      const P = [],
        Q = [],
        n = q > 1 ? 10 : 4;
      for (let i = 0; i <= n; i++) {
        const x = lerp(D.xr + 0.44, D.xf - 0.44, i / n),
          z = this.skin(D, x, 0.2);
        P.push([x, z + 0.065]);
        Q.push([x, z - 0.12]);
      }
      this.slab([...P, ...Q.reverse()], (x, z, t) => [x, 0.075 + t * 0.011, s * z], CK.carbon);
      if (!q) continue;
      const mx = D.pa[0][0] - 0.16,
        my = this.roofAt(D, mx, 0.86) + 0.0,
        z = this.skin(D, mx, my - 0.04);
      this.slab(
        [
          [mx - 0.02, my - 0.04],
          [mx + 0.05, my - 0.04],
          [mx + 0.06, my + 0.1],
          [mx + 0.01, my + 0.1],
        ],
        (x, y, t) => [x, y, s * (lerp(z - 0.06, z + 0.03, clamp((y - my + 0.04) / 0.14, 0, 1)) + t * 0.01)],
        CK.carbon
      );
      this.sheet(
        q > 1 ? 10 : 6,
        q > 1 ? 6 : 4,
        (i, j) => {
          const a = (i / (q > 1 ? 10 : 6)) * TAU,
            b = (j / (q > 1 ? 6 : 4)) * Math.PI;
          const k = Math.cos(b);
          return [
            mx + 0.04 + (k > 0 ? k * 0.075 : k * 0.03),
            my + 0.115 + Math.sin(b) * Math.sin(a) * 0.05,
            s * (z + 0.045 + Math.sin(b) * Math.cos(a) * 0.092),
          ];
        },
        CK.carbon
      );
    }
    if (q > 1) {
      const x = D.rim ? D.pa[1][0] - 0.5 : 0;
      this.slab(
        [
          [x, 0],
          [x + 0.16, 0],
          [x + 0.06, 0.05],
          [x, 0.05],
        ],
        (a, y, s) => [a, this.roofAt(D, x, 0) - 0.005 + y, s * 0.008],
        CK.carbon
      );
    } // a fin on the roof
    this.box(-0.1, 0.3, 0, D.xf - D.xr + 0.5, 0.42, 1.06, CK.in); // the dark inside, seen when something is missing
  },
  tail(D, q) {
    const x1 = this.tailAt(D, 0.36, 0);
    if (q) {
      for (let k = -2; k <= 2; k++)
        this.slab(
          [
            [D.xr - 0.36, 0.08],
            [x1 + 0.05, 0.19],
            [x1 + 0.05, 0.28],
            [D.xr - 0.36, 0.11],
          ],
          (x, y, s) => [x, y, k * 0.27 + s * 0.005],
          CK.carbon
        );
      for (const s of [-1, 1])
        this.rod(
          [x1 + 0.12, 0.36, s * (D.pipe || 0.2)],
          [x1 - 0.05, 0.37, s * (D.pipe || 0.2)],
          0.055,
          q > 1 ? 14 : 8,
          CK.steel,
          0.5
        );
    }
    this.slab(
      [
        [D.xr - 0.4, -0.78],
        [x1 + 0.02, -0.74],
        [x1 + 0.02, 0.74],
        [D.xr - 0.4, 0.78],
      ],
      (x, z, s) => [x, lerp(0.085, 0.27, smoothstep(D.xr - 0.4, x1, x) + 0) + s * 0.006, z],
      CK.carbon
    );
  },
  wing(D, q) {
    const W = Object.assign({ x: D.tail + 0.1, y: 1.2, span: 0.94, chord: 0.31, legs: 0.34 }, D.aero),
      n = q > 1 ? 14 : 6,
      m = q > 1 ? 10 : 2,
      A = i => {
        const t = (i / n) * TAU,
          c = Math.cos(t),
          s = Math.sin(t),
          x = c * 0.5;
        return [x * W.chord, (s * 0.075 * (0.55 + 0.45 * c) - 0.1 * (0.25 - x * x)) * W.chord * 1.6];
      },
      at = (i, j) => {
        const [a, b] = A(i),
          z = ((j / m) * 2 - 1) * W.span,
          t = -0.16,
          dip = Math.abs(z) < 0.45 ? 0 : 0.02;
        return [
          W.x + a * Math.cos(t) - b * Math.sin(t) - 0.04 * (z / W.span) ** 2,
          W.y - dip - a * Math.sin(-t) * -1 * -1 + b * Math.cos(t),
          z,
        ];
      };
    this.sheet(n, m, at, CK.flat, 1, () => [0.37, 0.79]);
    if (!q) return;
    for (const s of [-1, 1]) {
      const z = s * W.span,
        x0 = W.x - W.chord * 0.62,
        x1 = W.x + W.chord * 0.66;
      this.slab(
        [
          [x0, W.y - 0.1],
          [x0 + 0.08, W.y - 0.15],
          [x1 - 0.06, W.y - 0.15],
          [x1, W.y - 0.04],
          [x1 - 0.08, W.y + 0.055],
          [x0, W.y + 0.08],
        ],
        (x, y, t) => [x, y, z + t * 0.006],
        CK.flat,
        1
      ); // end plates
      const b = this.roofAt(D, W.x + 0.32, W.legs) - 0.03,
        P = [
          [W.x + 0.36, b],
          [W.x + 0.2, b],
          [W.x + 0.13, W.y - 0.02],
          [W.x + 0.1, W.y + 0.06],
          [W.x - 0.02, W.y + 0.055],
          [W.x - 0.03, W.y + 0.02],
          [W.x + 0.04, W.y + 0.02],
          [W.x + 0.04, W.y + 0.085],
          [W.x + 0.17, W.y + 0.1],
          [W.x + 0.23, W.y - 0.02],
        ];
      this.slab(
        [
          [W.x + 0.38, b],
          [W.x + 0.18, b],
          [W.x + 0.2, W.y - 0.05],
          [W.x + 0.12, W.y + 0.045],
          [W.x - 0.02, W.y + 0.03],
          [W.x - 0.02, W.y + 0.075],
          [W.x + 0.15, W.y + 0.1],
          [W.x + 0.27, W.y - 0.02],
        ],
        (x, y, t) => [x, y, s * W.legs + t * 0.009],
        CK.carbon
      ); // held from above
    }
  },
  /* a wheel round z, its outer side at +z: tyre, rim, disc; spokes in a style */
  wheel(q, style) {
    const R = BODY.R,
      w = 0.155,
      n = [12, 20, 36][q],
      T = [
        [0.232, w - 0.012],
        [0.25, w + 0.004],
        [0.3, w + 0.008],
        [0.335, w - 0.004],
        [R - 0.004, w - 0.022],
        [R, w - 0.045],
        [R, 0],
        [R, -w + 0.045],
        [0.335, -w + 0.004],
        [0.26, -w],
      ],
      m = T.length - 1,
      f = P => (i, j) => {
        const a = (-i / n) * TAU,
          k = clamp(Math.floor(j), 0, P.length - 2),
          t = j - k,
          r = lerp(P[k][0], P[k + 1][0], t),
          z = lerp(P[k][1], P[k + 1][1], t);
        return [Math.cos(a) * r, Math.sin(a) * r, z];
      },
      S = P => {
        for (let k = 0; k < P.length - 1; k++)
          for (let i = 0; i < n; i++) {
            const g = (u, v) => f(P)(u, v),
              q4 = [g(i, k), g(i + 1, k), g(i + 1, k + 1), g(i, k + 1)],
              nor = (u, v) => {
                const a = (-u / n) * TAU,
                  d = [
                    P[Math.min(v + 1, P.length - 1)][0] - P[Math.max(v - 1, 0)][0],
                    P[Math.min(v + 1, P.length - 1)][1] - P[Math.max(v - 1, 0)][1],
                  ],
                  l = Math.hypot(...d) || 1;
                return [(Math.cos(a) * -d[1]) / l, (Math.sin(a) * -d[1]) / l, d[0] / l];
              };
            for (const [u, v, p] of [
              [i, k, 0],
              [i + 1, k, 1],
              [i + 1, k + 1, 2],
              [i, k, 0],
              [i + 1, k + 1, 2],
              [i, k + 1, 3],
            ])
              this.put(q4[p], nor(u, v), u / n, P[v][0], P.kind, P.tone || 1);
          }
      };
    T.kind = CK.rubber;
    S(T);
    const L = [
      [0.236, w - 0.01],
      [0.222, w - 0.014],
      [0.214, w - 0.05],
      [0.21, -0.06],
    ];
    L.kind = CK.rim;
    S(L);
    this.slab(
      Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * 0.2, Math.sin((i / n) * TAU) * 0.2]),
      (x, y, s) => [x, y, -0.035 + s * 0.016],
      CK.disc,
      q ? 1 : 0.35
    ); // the far grain has no spokes: the whole disc shows, so it glows less
    if (!q) return;
    const N = [5, 10, 7, 6, 5][style],
      tw = [0.1, 0.055, 0.07, 0.08, 0.12][style];
    for (let k = 0; k < N; k++)
      for (const y of style === 4 || style === 2 ? [-1, 1] : [0]) {
        const a = (k / N) * TAU,
          c = Math.cos(a),
          s = Math.sin(a),
          b = tw / (y ? 2.3 : 2),
          P = [
            [0.04, -b * 0.8, 0.07],
            [0.04, b * 0.8, 0.07],
            [0.222, y * tw * 0.75 + b * 0.62, w - 0.028],
            [0.222, y * tw * 0.75 - b * 0.62, w - 0.028],
          ],
          G = (p, d) => [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2] - d];
        this.face(
          P.map(p => G(p, 0)),
          CK.rim
        );
        for (let i = 0; i < 4; i += 1) {
          const u = P[i],
            v = P[(i + 1) % 4];
          if (i === 0 || i === 2) continue;
          this.face([G(u, 0), G(u, 0.035), G(v, 0.035), G(v, 0)], CK.rim, 0.5);
        }
      }
    this.rod([0, 0, 0.02], [0, 0, w - 0.05], 0.05, 10, CK.rim, 0.8);
    this.slab(
      Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * TAU) * 0.035, Math.sin((i / 10) * TAU) * 0.035]),
      (x, y, s) => [x, y, w - 0.05 + s * 0.012],
      CK.flat,
      1
    );
  },
  geo() {
    const b = this.b,
      g = new THREE.BufferGeometry();
    for (const [n, k] of [
      ['pos', 3],
      ['nor', 3],
      ['bit', 4],
      ['mask', 4],
    ])
      g.setAttribute(n === 'pos' ? 'position' : n === 'nor' ? 'normal' : n, new THREE.Float32BufferAttribute(b[n], k));
    const v = b.pos.length / 3,
      P = new Float32Array(v * 4);
    if (this._pan) for (let i = 0; i < v; i++) P.set(this._pan, i * 4);
    g.setAttribute('pan', new THREE.Float32BufferAttribute(P, 4));
    g.setIndex(b.idx);
    return g;
  },
  /* the position's panel (the user: as on the cars of the long races; then: behind the windscreen, in its top corner on the passenger's side —
     the right, the driver sits on the left): 0.29 × 0.15 m laid on the glass, its height along the glass's slope (the user: on the chisel's flat
     screen, measured upright, it was drawn long); x, y, z of its middle in the car's metres and w the sine of the glass's rake there, [0, 0, 0, 0] none. Once a type. */
  panelAt(D) {
    const on = (x, y, z) => D.mask(x, y - 0.004, z)[0] > 0.006,
      up = (x, z, h) => {
        for (let k = 0; k < 150; k++, x -= 0.01) {
          const y = this.roofAt(D, x, z);
          if (y > h && on(x, y, z)) return [x, y];
        }
        return null;
      };
    for (const z of [0.3, 0.26, 0.2, 0.12]) {
      const b = up(D.xf, z, 0);
      if (!b) continue;
      let t = b;
      for (let x = b[0]; x > b[0] - 1.5; x -= 0.01) {
        const y = this.roofAt(D, x, z);
        if (!on(x, y, z)) break;
        t = [x, y];
      } // the glass's foot, then its top
      /* its middle 10 cm down the glass from the top, along the glass; its corners 7.5 cm up and down the slope from there */
      let [x, y] = t,
        s = 0;
      while (s < 0.1 && x < b[0]) {
        const y1 = this.roofAt(D, x + 0.005, z);
        s += Math.hypot(0.005, y1 - y);
        x += 0.005;
        y = y1;
      }
      const k = (this.roofAt(D, x - 0.03, z) - this.roofAt(D, x + 0.03, z)) / 0.06,
        w = k / Math.hypot(1, k),
        h = 0.075 * w;
      const c = up(b[0], z, y - 0.002),
        ok =
          c &&
          w > 0.05 &&
          [
            [-0.145, -h],
            [0.145, -h],
            [-0.145, h],
            [0.145, h],
          ].every(([dz, dy]) => {
            const q = up(b[0], z + dz, y + dy);
            return q && q[0] > t[0] - 0.05;
          });
      if (ok) return [x, y, z, w];
    }
    return [0, 0, 0, 0];
  },
  /* a type's parts in three grains: [shell, front, rear, wing] each [far, middle, near] */
  type(name) {
    if (this.made[name]) return this.made[name];
    const D = BODY.make(CARS_OF[name]),
      out = [[], [], [], []];
    this._pan = this.panelAt(D);
    for (const [q, h] of [
      [0, 0.17],
      [1, 0.09],
      [2, 0.048],
    ]) {
      const B = BODY.mesh(D, h),
        add = [() => this.middle(D, q), () => this.nose(D, q), () => this.tail(D, q), () => this.wing(D, q)];
      for (let k = 0; k < 4; k++) {
        const b = this.open(),
          p = B[k];
        if (p) {
          b.pos = p.pos;
          b.nor = p.nor;
          b.mask = p.mask;
          b.idx = p.idx;
          for (let i = 0; i < p.uv.length; i += 2)
            b.bit.push(p.uv[i], p.uv[i + 1], CK.body, (D.badge || 0).hood || 1.45);
        }
        add[k]();
        out[k][q] = this.geo();
      }
    }
    const pan = this._pan;
    this._pan = null;
    return (this.made[name] = { D, parts: out, pan });
  },
  rims: {},
  rim(s) {
    return (
      this.rims[s] ||
      (this.rims[s] = [0, 1, 2].map(q => {
        this.open();
        this.wheel(q, s);
        return this.geo();
      }))
    );
  },
  mat() {
    if (this.m) return this.m;
    const {
        attribute,
        Fn,
        vec2,
        vec3,
        vec4,
        float,
        mix,
        floor,
        fract,
        abs,
        step,
        smoothstep: ss,
        texture,
        sin,
        normalWorld,
        positionWorld,
        positionGeometry,
        normalGeometry,
        cameraPosition,
        normalize,
        reflect,
        dot,
        pow,
        max,
        min,
        length,
        faceDirection,
        fwidth,
        cos,
        cross,
        uniform,
      } = THREE.TSL,
      one = x => float(1).sub(x),
      m = (this.m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, metalness: 0 }));
    const B = attribute('bit', 'vec4'),
      M = attribute('mask', 'vec4'),
      C = attribute('car', 'vec4'),
      kd = floor(B.z.add(0.5)),
      is = n => step(n - 0.5, kd).mul(step(kd, n + 0.5)),
      body = is(CK.body),
      p = positionGeometry,
      lay = floor(C.x.add(0.5)),
      front = step(0, p.x),
      back = step(faceDirection, 0);
    // the paint's view by the pixel, not by the face (the user, 2026-12-10: triangles and breaks on the Sagivar's bumper, its flames broken at the
    // bonnet): a face took one of the five views whole, so where the surface turned past a view's bound the faces took one and the other in turn.
    // Now each pixel its view by the normal as it bends over the faces, the same bounds as the faces' (BODY.view; a face turned in and up: the
    // top's), and a narrow blend between two; the place on each view as BODY.paint puts it
    const nn = normalize(normalGeometry),
      inw = ss(-0.03, -0.09, nn.z.mul(p.z.sign())).mul(ss(0.26, 0.34, nn.y)),
      wF = ss(0.68, 0.8, abs(nn.x)).mul(one(inw)),
      wT = one(wF).mul(max(ss(0.54, 0.66, nn.y), inw)),
      wS = one(wF).sub(wT).max(0);
    const onV = (r, u, v) =>
        vec2(
          u.clamp(0.002, 0.998).mul(r[2]).add(r[0]).div(LIV.S),
          v.clamp(0.004, 0.996).mul(r[3]).add(r[1]).div(LIV.S)
        ),
      yE = one(p.y),
      yS = one(p.y.div(LIV.H)),
      zW = p.z.div(LIV.W),
      xL = p.x.div(LIV.L);
    const uvE = mix(onV(LIV.rear, zW.add(0.5), yE), onV(LIV.front, float(0.5).sub(zW), yE), step(0, nn.x)),
      uvS = mix(
        onV(LIV.left, float(0.5).sub(xL), yS),
        onV(LIV.right, xL.add(0.5), yS),
        step(0, nn.z.add(p.z.clamp(-1, 1).mul(0.15)))
      ),
      uvT = onV(LIV.top, xL.add(0.5), zW.add(0.5));
    const tex = uv => texture(LIVERY.tex, uv).depth(lay.toInt()),
      paint0 = CFG.low
        ? tex(mix(mix(uvS, uvT, step(wS, wT)), uvE, step(max(wT, wS), wF)))
        : tex(uvE)
            .mul(wF)
            .add(tex(uvT).mul(wT))
            .add(
              tex(uvS).mul(wS)
            ); /* the low preset: the one view that weighs most, one read and not three (the review, 2026-12-11) */
    // the number plates (LIVERY.board) on the doors and the hood: their place on the paint's picture, x to the right and y down on the plate, −½ … ½
    const S = LIV.S,
      q = B.xy.mul(S),
      left = step(231, q.y),
      above = step(463, q.y),
      E = 0.46,
      H = 0.38,
      door = vec2(
        q.x
          .sub(
            left
              .mul(-2)
              .add(1)
              .mul((0.02 * S) / LIV.L)
              .add(S / 2)
          )
          .div((E * S) / LIV.L),
        q.y
          .sub(left.mul(LIV.left[1]))
          .sub((1 - 0.5 / LIV.H) * LIV.right[3])
          .div((E * LIV.right[3]) / LIV.H)
      ),
      hood = vec2(
        q.y
          .sub(LIV.top[1])
          .div(LIV.top[3])
          .sub(0.5)
          .mul(-LIV.W / H),
        q.x.div(S).sub(0.5).mul(LIV.L).sub(B.w).div(H)
      );
    const at = mix(door, hood, above),
      plate = aaEdge(float(0.5).sub(max(abs(at.x), abs(at.y))))
        .mul(body)
        .mul(step(q.y, 803)),
      no = texture(LIVERY.nums, at.add(0.5)).depth(lay.toInt()),
      skin = mix(paint0, vec4(no.rgb, 1), plate.mul(no.a));
    // the position's panel: dark, behind the windscreen (a type's place, `pan`), read from ahead (x to the right is −z): three characters of 5 × 7
    // amber dots, what CARS.tags holds for the car (its place, then its driver's surname, in turn); the font is CARS.FONT
    // Y up the glass's slope (pan.w its sine), so the dots keep round on a raked screen
    const pan = attribute('pan', 'vec4'),
      X = pan.z.sub(p.z),
      Y = p.y
        .sub(pan.y)
        .mul(pan.w)
        .sub(p.x.sub(pan.x).mul(float(1).sub(pan.w.mul(pan.w)).max(0).sqrt())),
      board = aaEdge(min(float(0.146).sub(abs(X)), float(0.077).sub(abs(Y))))
        .mul(step(0.15, normalGeometry.x))
        .mul(step(abs(p.x.sub(pan.x)), 0.6))
        .mul(body)
        .mul(step(0.1, pan.y));
    const tag = texture(this.tagTex(), vec2(lay.add(0.5).div(64), 0.5)),
      gx = X.div(0.0154).add(9),
      gy = float(4.5).sub(Y.div(0.0154)),
      cell = floor(gx.div(6)),
      cx = floor(gx).sub(cell.mul(6)),
      ry = floor(gy).sub(1),
      code = floor(
        mix(mix(tag.r, tag.g, step(0.5, cell)), tag.b, step(1.5, cell))
          .mul(255)
          .add(0.5)
      );
    const bit = texture(this.font(), vec2(code.mul(5).add(cx).add(0.5).div(185), ry.add(0.5).div(7))).r,
      spot = float(0.36)
        .sub(vec2(fract(gx), fract(gy)).sub(0.5).length())
        .div(fwidth(gx).max(0.0001))
        .add(0.5)
        .clamp(0, 1),
      ledOn = step(0.5, tag.a)
        .mul(board)
        .mul(step(0, gx))
        .mul(step(gx, 18))
        .mul(step(cx, 4.5))
        .mul(step(0, ry))
        .mul(step(ry, 6.5))
        .mul(spot);
    const glass = aaEdge(M.x).mul(body),
      lamp = aaEdge(M.y).mul(body).mul(one(glass)),
      dark = aaEdge(M.z).mul(body).mul(one(lamp)),
      gap = aaLine(M.w, 0.007).mul(body).mul(one(glass)).mul(one(lamp)).mul(one(dark)),
      trim = aaEdge(M.x.add(0.016)).mul(body).mul(one(glass)),
      near = one(ss(0.004, 0.02, fwidth(p.y).add(fwidth(p.z)))),
      rubber = is(CK.rubber),
      rim = is(CK.rim),
      carbon = max(is(CK.carbon), dark),
      paint = max(body.mul(one(glass)).mul(one(lamp)).mul(one(dark)), is(CK.flat));
    const weave = sin(p.x.add(p.y).add(p.z).mul(300))
        .mul(sin(p.x.sub(p.z).sub(p.y).mul(300)))
        .mul(0.35)
        .mul(near),
      hex = ss(
        0.25,
        0.45,
        abs(fract(p.z.mul(26)).sub(0.5)).add(abs(fract(p.y.mul(30).add(floor(p.z.mul(26)).mul(0.5))).sub(0.5)))
      ).mul(near);
    // the dirt (SIM.soil, CARS.dirtTex): its part's texel — a body part's number is the instance's w, the wheels the last row. Grime and dust as
    // spray off the wheels: streaks drawn out along the car and rising to its back, more of them the dirtier, fewer as they rise, none from the
    // waist up nor on what faces the sky (the user, 2026-12-08: in round patches, as much on the bonnet as below), fainter as they rise; on the
    // tail higher. A streak shows where the noise is over what the dirt leaves (`spray`). Above them, the bonnet and the roof, only flecks (the
    // user: small, dots); flies on what faces ahead (specks near, a tint far)
    const wk = max(rubber, rim, is(CK.disc)),
      dirt = texture(
        this.dirtTex(),
        vec2(
          lay.add(0.5).div(64),
          mix(floor(C.w.add(0.5)), float(4), wk)
            .add(0.5)
            .div(5)
        )
      ),
      nG = normalGeometry,
      onBody = body.mul(one(wk));
    const fx = abs(nG.x),
      su = mix(p.x, p.z, fx),
      sy = p.y.add(p.x.mul(0.16)),
      fan = texture(TEX.noise, vec2(su.mul(0.05).add(p.z.mul(0.031)), sy.mul(mix(float(0.6), float(0.25), fx))))
        .r.mul(mix(float(0.62), float(0.2), fx))
        .add(
          texture(TEX.noise, vec2(su.mul(0.21), sy.mul(0.9).add(p.z.mul(0.13)))).a.mul(mix(float(0.38), float(0.8), fx))
        ); // ahead and behind, in blots more than streaks (streaks there cut teeth)
    const rise = ss(0.78, 0.1, p.y),
      tail = ss(-0.3, -0.75, nG.x).mul(ss(1.0, 0.2, p.y)),
      up = ss(0.85, 0.4, nG.y),
      see = one(glass.mul(0.85))
        .mul(one(plate.mul(0.5)))
        .mul(up)
        .mul(onBody); // the glass is wiped, the plates read
    const spray = (a, w) => {
        const t = float(1.05).sub(a.mul(1.1));
        return ss(t.sub(w), t.add(w), fan);
      },
      gR = max(rise, tail.mul(0.9)),
      dR = ss(0.7, 0.05, p.y).max(tail.mul(0.7));
    const grimeC = spray(gR.mul(dirt.r), fx.mul(0.1).add(0.09)).mul(gR.mul(0.4).add(0.52)).mul(see),
      dustC = spray(dR.mul(dirt.g), 0.2).mul(dR.mul(0.3).add(0.32)).mul(see);
    const fleck = texture(TEX.noise, vec2(p.x.add(p.y.mul(0.6)), p.z.add(p.y.mul(0.4))).mul(0.55)).b,
      soil = max(dirt.r, dirt.g),
      dotsC = mix(soil.mul(0.03), ss(0.955, 0.965, fleck.add(soil.mul(0.05))).mul(0.75), near)
        .mul(one(rise.mul(up)))
        .mul(one(glass.mul(0.85)))
        .mul(one(plate.mul(0.5)))
        .mul(onBody);
    const ahead = ss(0.3, 0.7, nG.x)
        .mul(ss(-0.2, 0.8, p.x))
        .mul(onBody),
      speck = ss(0.93, 0.95, texture(TEX.noise, vec2(p.z.add(p.x.mul(0.3)), p.y).mul(0.33)).b.add(dirt.b.mul(0.24))),
      fliesC = ahead.mul(dirt.b).mul(mix(float(0.22), speck.div(dirt.b.max(0.05)).min(1).mul(0.9), near));
    const wheelC = dirt.r.mul(wk),
      cover = max(grimeC, dustC.mul(0.9), fliesC.mul(0.5), dotsC.mul(0.6));
    // pearl (paint.gloss 0.6, PAINT.FINISH): the hue turns (towards blue: red to rose, yellow to green, blue to violet) as the surface turns away, milky there
    const Vw = normalize(cameraPosition.sub(positionWorld)),
      edge = one(abs(dot(Vw, normalWorld))),
      pearl = ss(0.45, 0.53, skin.a)
        .mul(ss(0.75, 0.67, skin.a))
        .mul(paint)
        .mul(one(plate)),
      turn = edge.mul(edge).mul(edge).mul(-0.9),
      axis = vec3(0.57735);
    m.colorNode = Fn(() => {
      const c = skin.rgb.toVar();
      c.mulAssign(one(gap.mul(0.82)));
      c.assign(mix(c, vec3(0.012), trim));
      c.assign(mix(c, vec3(0.022).mul(weave.add(1)).add(hex.mul(dark).mul(0.03)), carbon));
      c.assign(mix(c, vec3(0.012, 0.015, 0.018), glass));
      c.assign(
        mix(
          c,
          mix(
            vec3(0.16, 0.008, 0.006),
            mix(
              vec3(0.035, 0.04, 0.045),
              vec3(0.3, 0.32, 0.34),
              ss(0.014, 0.0, M.y)
                .mul(0.6)
                .add(
                  ss(0.02, 0.026, M.y)
                    .mul(ss(0.5, 0.3, abs(fract(p.z.abs().mul(11)).sub(0.5)).mul(2)))
                    .mul(0.5)
                )
            ),
            front
          ),
          lamp
        )
      );
      const ring = step(0.287, B.y)
        .mul(step(B.y, 0.303))
        .mul(step(0.3, fract(B.x.mul(2).add(0.1))));
      const tk = floor(C.z.add(0.5)),
        tc = mix(
          mix(
            mix(vec3(0.72, 0.5, 0.06), vec3(0.78, 0.06, 0.04), step(0.5, tk).mul(step(tk, 1.5))),
            vec3(0.8, 0.8, 0.78),
            step(2.5, tk).mul(step(tk, 3.5))
          ),
          vec3(0.08, 0.32, 0.85),
          step(3.5, tk)
        );
      c.assign(mix(c, mix(vec3(0.022), tc, ring.mul(0.9)), rubber));
      /* the stripe the compound's colour: S red, M yellow, H white, W blue (the HUD's) */ c.assign(
        mix(
          c,
          mix(
            mix(mix(vec3(0.34, 0.35, 0.37), vec3(0.045), step(0.5, C.w)), vec3(0.42, 0.25, 0.07), step(1.5, C.w)),
            vec3(0.75),
            step(2.5, C.w)
          ).mul(B.w),
          rim
        )
      );
      c.assign(mix(c, vec3(0.16, 0.15, 0.15), is(CK.disc)));
      c.assign(mix(c, vec3(0.25).mul(B.w), is(CK.steel)));
      c.assign(mix(c, vec3(0.008), is(CK.in)));
      const g = c.max(0).sqrt(),
        pg = g
          .mul(cos(turn))
          .add(cross(axis, g).mul(sin(turn)))
          .add(axis.mul(dot(axis, g)).mul(one(cos(turn))))
          .max(0),
        pc = pg.mul(pg).mul(edge.mul(0.22).add(1)).add(edge.mul(edge).mul(0.035));
      /* turned as the eye sees it (in linear light a red's blue of 0.02 doubled read pink) */ c.assign(
        mix(c, pc, pearl)
      );
      c.assign(mix(c, this.dustU, dustC));
      c.assign(mix(c, vec3(0.045, 0.04, 0.034), grimeC));
      c.assign(mix(c, mix(this.dustU, vec3(0.05, 0.044, 0.036), 0.45), dotsC));
      c.assign(mix(c, vec3(0.13, 0.11, 0.05), fliesC));
      c.assign(mix(c, vec3(0.07, 0.058, 0.045), wheelC.mul(rim).mul(0.85)));
      c.assign(mix(c, vec3(0.06, 0.055, 0.05), wheelC.mul(rubber).mul(0.55)));
      c.assign(mix(c, vec3(0.05, 0.045, 0.04), wheelC.mul(is(CK.disc)).mul(0.7)));
      c.assign(mix(c, vec3(0.008), board));
      return mix(c, vec3(0.006), back.mul(body));
    })();
    const gloss = max(paint.mul(max(skin.a, pearl)), glass, lamp).mul(one(cover.mul(0.85)));
    m.roughnessNode = mix(mix(float(0.62), float(0.28), gloss), float(0.95), rubber);
    m.metalnessNode = rim.mul(0.5);
    m.emissiveNode = Fn(() => {
      const V = normalize(positionWorld.sub(cameraPosition)),
        N = normalWorld,
        R = reflect(V, N),
        F = pow(one(abs(dot(V, N))), 5),
        e = SKY.at(normalize(vec3(R.x, R.y.abs().add(0.02), R.z)), false, 1.3)
          .mul(F.mul(0.85).add(0.045))
          .mul(max(gloss, carbon.mul(0.25), rim.mul(0.5)))
          .mul(one(back))
          .toVar();
      e.addAssign(skin.rgb.mul(0.0));
      // lamps: a bright outline and a row of points inside it; behind, red, brighter when braking
      const d = M.y,
        on = max(C.y, U.lamp),
        line = ss(0.003, 0.006, d).mul(ss(0.014, 0.01, d)),
        core = ss(0.02, 0.026, d).mul(ss(0.5, 0.3, abs(fract(p.z.abs().mul(11)).sub(0.5)).mul(2)));
      e.addAssign(
        mix(
          vec3(1.6, 0.05, 0.03).mul(on.mul(0.7).add(0.1).add(C.z.mul(2.6))),
          vec3(1.5, 1.6, 1.75).mul(line.mul(on).mul(1.6).add(core.mul(on).mul(3.4)).add(line.mul(0.1))),
          front
        )
          .mul(lamp)
          .mul(one(cover.mul(0.5)))
      );
      // the number on the plates glows after dark, its digits alone (the user: not the plate's white, not its sponsors — lit from behind the
      // whole plate did not look right): a dark stroke of the plate's middle band (LIVERY.board: the series' band above, the sponsors below)
      const digit = ss(0.3, 0.06, max(no.r, max(no.g, no.b)))
        .mul(ss(-0.26, -0.24, at.y))
        .mul(ss(0.31, 0.29, at.y));
      e.addAssign(vec3(1.5, 1.42, 1.25).mul(digit).mul(plate).mul(no.a).mul(U.lamp).mul(one(back)));
      // the position's digits (amber; the segments not lit just show), and a disc hot from braking — red, then orange; bright enough to bloom
      e.addAssign(vec3(3.4, 1.25, 0.08).mul(bit.add(0.012)).mul(ledOn).mul(one(back)));
      const heat = C.y.min(1.4);
      e.addAssign(
        mix(vec3(0.55, 0.012, 0), vec3(4.8, 1.0, 0.06), ss(0.45, 1.25, heat))
          .mul(ss(0.1, 0.55, heat))
          .mul(is(CK.disc))
          .mul(B.w)
          .mul(U.lamp.mul(0.55).add(0.45))
      );
      return e;
    })();
    return m;
  },

  /* the panel's font: 5 × 7 dots, a row a byte (the leftmost dot 16), top first — A…Z, 0…9; a character's code: 0 none, 1…26 a letter, 27…36 a digit */
  FONT: '0e11111f111111 1e11111e11111e 0e11101010110e 1e11111111111e 1f10101e10101f 1f10101e101010 0e11101711110f 1111111f111111 0e04040404040e 0702020202120c 11121418141211 1010101010101f 111b1515111111 11111915131111 0e11111111110e 1e11111e101010 0e11111115120d 1e11111e141211 0f10100e01011e 1f040404040404 1111111111110e 11111111110a04 1111111515150a 11110a040a1111 1111110a040404 1f01020408101f 0e11111111110e 040c040404040e 0e11010204081f 1f02040201110e 02060a121f0202 1f101e0101110e 0608101e11110e 1f010204080808 0e11110e11110e 0e11110f01020c'.split(
    ' '
  ),
  code: ch => (ch >= 'A' && ch <= 'Z' ? ch.charCodeAt(0) - 64 : ch >= '0' && ch <= '9' ? ch.charCodeAt(0) - 21 : 0),
  font() {
    if (this._font) return this._font;
    const d = new Uint8Array(185 * 7 * 4);
    this.FONT.forEach((g, i) => {
      for (let r = 0; r < 7; r++) {
        const b = parseInt(g.substr(r * 2, 2), 16);
        for (let c = 0; c < 5; c++) if ((b >> (4 - c)) & 1) d[(r * 185 + (i + 1) * 5 + c) * 4] = 255;
      }
    });
    const t = (this._font = new THREE.DataTexture(d, 185, 7));
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.needsUpdate = true;
    return t;
  },
  /* what each car's panel shows: three codes and whether it is lit, a texel a car (its layer, CARS.list's i) */
  tagTex() {
    if (this._tags) return this._tags;
    const t = (this._tags = new THREE.DataTexture(new Uint8Array(64 * 4), 64, 1));
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.needsUpdate = true;
    return t;
  },
  // what the car's panel shows, written only when it changes (the review, 2026-12-10: the string and its codes were made anew every frame for every car)
  tag(i, s) {
    if (i >= 64) return;
    const L = this.tagWas || (this.tagWas = []);
    if (L[i] === s) return;
    L[i] = s;
    const t = this.tagTex(),
      d = t.image.data,
      k = i * 4,
      a = s ? [...(s + '   ').slice(0, 3)].map(this.code).concat(255) : [0, 0, 0, 0];
    if (a.every((v, j) => d[k + j] === v)) return;
    d.set(a, k);
    t.needsUpdate = true;
  },
  TAG_T: 4,
  /* the dirt of each car's parts (SIM.soil: shell, front, rear, wing, the wheels; each grime, dust, flies): a texel a part, a column a car */
  dirtTex() {
    if (this._dirt) return this._dirt;
    const t = (this._dirt = new THREE.DataTexture(new Uint8Array(64 * 5 * 4), 64, 5));
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.needsUpdate = true;
    return t;
  },
  soil(i, P) {
    if (i >= 64) return;
    const t = this.dirtTex(),
      d = t.image.data;
    let ch = false;
    for (let k = 0; k < 5; k++)
      for (let j = 0; j < 3; j++) {
        const v = P ? Math.round(clamp(P[k][j], 0, 1) * 255) : 0,
          o = (k * 64 + i) * 4 + j;
        if (d[o] !== v) {
          d[o] = v;
          ch = true;
        }
      }
    if (ch) t.needsUpdate = true;
  },
  dustU: THREE.TSL.uniform(new THREE.Color(0x8a7656)), // the land's dust (CARS.field)
  clean: false, // the base and the paint: every car clean (ACTION.begin)
  /* the first three letters of the surname of who drives it now, as the order shows them (HUD.sur), A…Z only */
  who(r) {
    const n = typeof HUD !== 'undefined' && HUD.sur ? HUD.sur(r) : '';
    return n
      .normalize('NFD')
      .replace(/[^A-Z]/g, '')
      .slice(0, 3);
  }, // s the place, then as long the driver's name (the user)

  /* ---- a field of cars ---- */
  /* puts a field (ENTRY.roll) into the scene: every car gets `m` its place (a Matrix4), `steer`, `spin`, `lights`, `brake`, `off` (bits: the parts it has lost, CARS.PART; wheels from bit 4) */
  /* the team's cars in its paint as it is now (only where the field is small: the base) */
  /* car i another model (bought at the base: ACTION.retype, the page not loaded again): its pools made if the field had none of it, the liveries drawn again for its shape */
  retype(i, type) {
    const v = this.list[i];
    if (!v || v.type === type) return;
    if (!this.T[type]) this.T[type] = this.type(type).parts.map(p => p.map(g => this.pool(g, 4)));
    v.type = type;
    if (this.paint[i]) this.paint[i].type = type;
    LIVERY.remake(this.paint);
  },
  repaint() {
    const t = GAME.team;
    if (!t || !this.paint || this.paint.length > 4) return false;
    this.paint.forEach((L, i) => {
      if (this.list[i].mine) Object.assign(L, GARAGE.livery(t));
    });
    LIVERY.remake(this.paint);
    return true;
  },
  LAYER: 3, // the cars' layer: the camera sees it, the far shadow cascades do not (CARSH in js/main.js draws their shadows)
  field(scene, list) {
    if (typeof MAP !== 'undefined' && MAP.B)
      this.dustU.value.set(MAP.B.pal.soil).lerp(new THREE.Color(MAP.B.pal.gravel), 0.55);
    LIVERY.make(
      (this.paint = list.map(c =>
        Object.assign(
          c.livery ? Object.assign({}, c.livery) : LIVERY.roll(c.paint),
          { no: c.no, type: c.type },
          c.sc ? LIVERY.SAFETY : null
        )
      ))
    );
    const mat = this.mat(),
      pool = (g, n) => {
        const o = new THREE.BufferGeometry();
        for (const k in g.attributes) o.setAttribute(k, g.attributes[k]);
        o.setIndex(g.index);
        const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
        a.setUsage(THREE.DynamicDrawUsage);
        o.setAttribute('car', a);
        const im = new THREE.InstancedMesh(o, mat, n);
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.castShadow = im.receiveShadow = true;
        im.layers.set(this.LAYER);
        im.frustumCulled = false;
        im.count = 0;
        im.visible = false;
        scene.add(im);
        this.pools.push(im);
        return im;
      };
    this.pool = pool;
    this.list = list.map((c, i) =>
      Object.assign(
        { i, m: new THREE.Matrix4(), b: new THREE.Matrix4(), steer: 0, spin: 0, lights: 0, brake: 0, off: 0 },
        c
      )
    );
    const T = {},
      W = {};
    for (const c of this.list) {
      T[c.type] = (T[c.type] || 0) + 1;
      W[c.rim] = (W[c.rim] || 0) + 4;
    }
    for (const k in T) T[k] = this.type(k).parts.map(p => p.map(g => pool(g, T[k] + 4)));
    for (const k in W) W[k] = this.rim(+k).map(g => pool(g, W[k] + 6));
    this.T = T;
    this.W = W;
    this.shade(scene);
  },
  /* a soft shadow on the road under each car (the user: they looked flat, at night above all): by day it adds to the sun's, at night it is
     the only one. A dark quad in the car's own frame (v.m: on the road, as the road leans), 0.8 m longer and 0.7 m wider than the body each way:
     full under the body, fading out from its edge (the dark part all under the car showed nothing) */
  shade(scene) {
    const { uv, vec3, smoothstep: ss, uniform } = THREE.TSL,
      q = uv().sub(0.5).abs().mul(2),
      m = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      });
    this.shadeK = uniform(0.5);
    m.colorNode = vec3(0);
    m.opacityNode = ss(0.7, 1, q.x)
      .oneMinus()
      .mul(ss(0.55, 1, q.y).oneMinus())
      .pow(0.8)
      .mul(this.shadeK); // (in the fog like the cars: far off it goes with them)
    const im = (this.sh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      m,
      this.list.length
    ));
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false;
    im.count = 0;
    im.renderOrder = -1;
    scene.add(im);
  },
  /* every frame: each car in the grain its size on the screen asks for; k: pixels a metre takes 1 m away */
  update(cam, k) {
    const A = this._a || (this._a = new THREE.Matrix4()),
      R = this._r || (this._r = new THREE.Matrix4()),
      E = this._e || (this._e = new THREE.Euler(0, 0, 0, 'YZX'));
    for (const p of this.pools) p.count = 0;
    const put = (p, m, c, z = c.brake, y = 0, w = c.dark) => {
      const i = p.count++;
      m.toArray(p.instanceMatrix.array, i * 16);
      const a = p.geometry.attributes.car.array;
      a[i * 4] = c.i;
      a[i * 4 + 1] = y;
      a[i * 4 + 2] = z;
      a[i * 4 + 3] = w;
    }; // y: a body's lamps, a wheel's heat; w: a wheel's rim colour, a body part's number (its dirt)
    const tz = c => TYRE_Z[c && c.c && c.c.tyre] || 2; // a wheel's z: its tyres' compound, the stripe on its side (the user: red for softs…); a body's z: its brake lamps
    const F = this._f || (this._f = new THREE.Frustum()),
      S = this._s || (this._s = new THREE.Sphere()),
      P = this._p || (this._p = new V3());
    F.setFromProjectionMatrix(
      this._v.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      camera.coordinateSystem
    );
    const now = U.T.value;
    for (const c of this.list) {
      const r = c.c,
        on = c.on && r && !r.sc && r.pos && !c.gone;
      let s = null;
      if (on) {
        const ph = Math.floor((now + c.i * 0.37) / this.TAG_T) % 2,
          key = ph ? (r.dr || 0) * 1e5 + r.i * 100 + r.pos : r.pos;
        if (c.tk !== key || c.tp !== ph) {
          c.tk = key;
          c.tp = ph;
          c.ts = (ph ? this.who(r) : '') || String(r.pos).padStart(3, '0');
        }
        s = c.ts;
      } else c.tk = -1;
      this.tag(c.i, s);
      this.soil(c.i, r && !this.clean ? r.dirt : null); // the panel: its place, then its driver's name, in turn
      if (c.gone) continue;
      const e = c.m.elements,
        px = F.intersectsSphere(S.set(P.set(e[12], e[13] + 0.6, e[14]), 2.7))
          ? k / Math.max(1, Math.hypot(e[12] - cam.x, e[13] - cam.y, e[14] - cam.z))
          : 1,
        q = px > 48 ? 2 : px > 13 ? 1 : 0,
        D = CARS_OF[c.type];
      for (let j = 0; j < 4; j++) if (!((c.off >> j) & 1)) put(this.T[c.type][j][q], c.b, c, c.brake, c.lights, j);
      for (let w = 0; w < 4; w++) {
        if ((c.off >> (4 + w)) & 1) continue;
        const f = w < 2,
          s = w % 2 ? -1 : 1;
        E.set(0, (s > 0 ? 0 : Math.PI) + (f ? -c.steer : 0), -c.spin * s);
        R.makeRotationFromEuler(E);
        R.setPosition(f ? D.xf : D.xr, BODY.Y0, s * (0.845 + (c.pull ? c.pull[w] : 0)));
        put(this.W[c.rim][q], A.multiplyMatrices(c.m, R), c, tz(c), c.heat ? c.heat[w] : 0);
      }
    }
    for (const b of this.bits || []) {
      // what has come off lies about: turned round its own middle
      const c = this.list[b.car],
        D = CARS_OF[c.type],
        px = k / Math.max(1, Math.hypot(b.x - cam.x, b.z - cam.z)),
        q = px > 48 ? 2 : px > 13 ? 1 : 0,
        w = b.bit > 3,
        y = b.k === undefined ? 0 : groundH(b.x, b.z),
        e = Math.abs(b.o) < TRACK.w[b.k] / 2 ? MAP.road(TRACK, b.k, b.o) : y,
        flat = b.rest || b.h < 0.05,
        pool = w ? this.W[c.rim][q] : this.T[c.type][b.bit][q];
      if (pool.count >= pool.instanceMatrix.count) continue;
      E.set(w ? (flat ? Math.PI / 2 : 0) : 0, -b.a, w ? 0 : b.b * (b.rest ? 0 : 1));
      R.makeRotationFromEuler(E);
      A.makeTranslation(
        ...(w ? [0, 0, flat ? -0.12 : 0] : b.at.map((v, i) => (i === 1 && b.rest ? -(b.bit === 3 ? 1.05 : 0.12) : -v)))
      );
      R.setPosition(b.x, e + b.h + (w ? (flat ? 0.16 : 0.33) : b.rest ? 0.02 : 0.25), b.z);
      put(pool, A.premultiply(R), c, w ? tz(c) : 0, 0, w ? c.dark : b.bit);
    }
    for (const p of this.pools) {
      p.visible = p.count > 0;
      if (p.visible) p.instanceMatrix.needsUpdate = p.geometry.attributes.car.needsUpdate = true;
    }
    const sh = this.sh;
    if (sh) {
      // the shadows: 3 cm over the road (a car up on its jacks: still on the road), darker at night
      const M = this._sm || (this._sm = new THREE.Matrix4()),
        Q = this._sq || (this._sq = new THREE.Matrix4());
      let n = 0;
      for (const c of this.list) {
        if (c.gone || c.x === undefined) continue;
        const D = CARS_OF[c.type];
        Q.makeScale(D.nose - D.tail + 1.6, 1, 3.4).setPosition((D.nose + D.tail) / 2, 0.03 - (c.lift || 0), 0);
        M.multiplyMatrices(c.m, Q).toArray(sh.instanceMatrix.array, n++ * 16);
      }
      sh.count = n;
      sh.visible = n > 0;
      if (n) sh.instanceMatrix.needsUpdate = true;
      this.shadeK.value = lerp(0.85, 0.95, U.lamp.value);
    }
  },
};
