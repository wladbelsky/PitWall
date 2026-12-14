'use strict';
/* ===== What lines the track: barriers, fences, boards, marshals' posts, bridges, screens; the visitors' cars and tents =====
   Where: js/venue.js. Barriers are drawn in stretches of 40 panels, in full near the camera and as a plain strip further off. */
const FENCES = {
  build(scene, T) {
    const g = new THREE.Group(),
      rng = mulberry32(T.seed ^ 0xfe2ce),
      look = KERB_LOOKS[Math.floor(mulberry32(T.seed ^ 0x3b)() * KERB_LOOKS.length)];
    scene.add(g);
    for (const W of MAP.walls) this.wall(g, W, look, rng);
    this.flyover(g, T);
    KIT.open();
    for (const p of MAP.posts) this.post(p);
    for (const m of MAP.marks) this.mark(m);
    for (const e of T.esc || []) for (const b of e.bol) this.block(b);
    KIT.mesh(g);
    KIT.open();
    for (const s of MAP.spans) s.foot ? this.bridge(s, T, rng) : this.arch(s, T, rng);
    for (const s of MAP.screens) this.screen(s, rng);
    KIT.mesh(g);
    this.parks(g, rng);
  },
  /* a block across an escape road (TRACKGEN.escapes), from its edge to past its middle, red and white: three of them gone round in turn */
  block(b) {
    const K = KIT,
      [x, z, a] = b,
      y = groundH(x, z);
    K.turn(x, y - 0.05, z, a);
    for (let i = 0; i < 4; i++) K.box(0, 0, (i - 1.5) * 0.85, 1.3, 1.15, 0.84, i % 2 ? 0xf1efe8 : 0xd3271e);
  },
  wall(root, W, look, rng) {
    const n = W.n,
      Y = Float32Array.from({ length: n }, (_, m) => groundH(W.x[m], W.z[m])),
      ad = new Int8Array(n).fill(-1);
    W.y = Y;
    for (let m = 4; m < n - 4;) {
      const run = 2 * (3 + Math.floor(rng() * 9)),
        b = Math.floor(rng() * BRANDS.length),
        one = rng() < 0.45,
        p = W.kind[m] === WALL.fence ? 0 : W.net[m] ? 0.85 : 0.42;
      if (rng() < p)
        for (let k = 0; k < run && m + k < n - 3; k += 2)
          if (W.kind[m + k] !== WALL.tyres && W.kind[m + k + 1] !== WALL.tyres)
            ad[m + k] = one ? b : (b + k * 3) % BRANDS.length;
      m += run + 2 * Math.floor(rng() * 8);
    }
    const q = m => ((m % n) + n) % n;
    if (W.gate) for (let m = 0; m < n; m++) if (W.gate[m]) for (let t = -1; t <= 1; t++) ad[q(m + t)] = -1;
    KIT.at = (u, h, v) => {
      const i = q(Math.floor(u)),
        j = q(i + 1),
        t = u - Math.floor(u);
      return [
        lerp(W.x[i], W.x[j], t) + lerp(W.nx[i], W.nx[j], t) * v,
        lerp(Y[i], Y[j], t) + h,
        lerp(W.z[i], W.z[j], t) + lerp(W.nz[i], W.nz[j], t) * v,
      ];
    };
    const at = KIT.at,
      K = KIT,
      steel = 0xb4babd;
    for (let s = 0; s < n; s += 40) {
      const e = Math.min(n, s + 40);
      K.open();
      K.at = at;
      for (let m = s; m < e; m++) {
        const k = W.kind[m],
          d = WALL_DS;
        if (W.cut && W.cut[m]) continue;
        if (W.gate && W.gate[m]) {
          if (W.gate[m] === 1)
            for (const u of [m, m + 2]) {
              K.beam([u, -0.4, -0.1], [u, 1.32, -0.1], 0.17, 0x9aa0a4);
              K.beam([u, 1.06, -0.1], [u, 1.33, -0.1], 0.18, 0xc8302a);
            }
          continue;
        } /* a gate (MAP.service): its two posts; the panels are RECOV's, they open */
        if (k === WALL.armco || k === WALL.tyres) {
          for (const h of [0.22, 0.54, 0.86]) {
            K.face(
              [
                [m, h, 0],
                [m + 1, h, 0],
                [m + 1, h + 0.14, 0.09],
                [m, h + 0.14, 0.09],
              ],
              steel,
              KIND.steel
            );
            K.face(
              [
                [m, h + 0.14, 0.09],
                [m + 1, h + 0.14, 0.09],
                [m + 1, h + 0.28, 0],
                [m, h + 0.28, 0],
              ],
              steel,
              KIND.steel
            );
          }
          K.beam([m, -0.4, -0.06], [m, 1.2, -0.06], 0.12, 0x8c9296);
        }
        if (k === WALL.tyres)
          for (let j = 0; j < 5; j++) {
            const a = m + j / 5,
              b = m + (j + 0.5) / 5,
              c = m + (j + 1) / 5,
              v = [0.86, 1.02],
              col = look[(m >> 1) % 2];
            for (const [p, r, x, y] of [
              [a, b, v[0], v[1]],
              [b, c, v[1], v[0]],
            ]) {
              K.face(
                [
                  [p, -0.2, x],
                  [r, -0.2, y],
                  [r, 0.62, y],
                  [p, 0.62, x],
                ],
                0x1b1c1f,
                KIND.tyre
              );
              K.face(
                [
                  [p, 0.62, x],
                  [r, 0.62, y],
                  [r, 1.1, y],
                  [p, 1.1, x],
                ],
                col,
                KIND.tyre
              );
            }
            if (!j)
              K.face(
                [
                  [m, 1.1, 0.1],
                  [m + 1, 1.1, 0.1],
                  [m + 1, 1.1, 0.95],
                  [m, 1.1, 0.95],
                ],
                0x1b1c1f,
                KIND.tyre
              );
          }
        if (k === WALL.block) {
          const P = [
              [0.3, -0.5],
              [0.3, 0.09],
              [0.13, 0.36],
              [0.07, 1.05],
              [-0.1, 1.05],
              [-0.1, -0.5],
            ],
            c = (m >> 1) % 2 ? 0xdad8d2 : 0xcfcdc6;
          for (let j = 0; j < 5; j++)
            K.face(
              [
                [m, P[j][1], P[j][0]],
                [m + 1, P[j][1], P[j][0]],
                [m + 1, P[j + 1][1], P[j + 1][0]],
                [m, P[j + 1][1], P[j + 1][0]],
              ],
              j === 3 ? look[(m >> 1) % 2] : c,
              KIND.concrete
            );
        }
        if (W.net[m] && m % 2 === 0) {
          K.beam([m, 0, -0.3], [m, 3.3, -0.3], 0.09, 0x7c8488);
          K.beam([m, 3.3, -0.3], [m, 3.95, 0.15], 0.08, 0x7c8488);
        }
        if (k === WALL.fence) K.beam([m, -0.3, 0], [m, 2.2, 0], 0.06, 0x8c9296);
        if (ad[m] >= 0 && m + 2 <= e) this.board(m, k === WALL.block ? 0.17 : 0.12, ad[m], W);
      }
      const near = K.mesh(root);
      K.open();
      for (let m = s; m < e; m += 2) {
        if ((W.gate && (W.gate[m] || W.gate[q(m + 1)])) || (W.cut && W.cut[m])) continue;
        const k = W.kind[m],
          b = Math.min(e, m + 2),
          c = k === WALL.tyres ? 0x4a4040 : k === WALL.block ? 0xd0cec8 : k === WALL.fence ? null : steel;
        if (c !== null)
          K.face(
            [
              [m, 0, 0.2],
              [b, 0, 0.2],
              [b, 1.1, 0.05],
              [m, 1.1, 0.05],
            ],
            ad[m] >= 0 ? BRANDS[ad[m]].bg : c
          );
      }
      const far = K.mesh(root, { shadow: false });
      if (near) K.lod(near, far, 3.2, 0.5);
      K.open();
      for (let m = s; m < e; m++) {
        if (W.cut && W.cut[m]) continue;
        if (W.net[m]) {
          const f = [
              [0, 1.05, -0.3],
              [1, 1.05, -0.3],
              [1, 3.3, -0.3],
              [0, 3.3, -0.3],
            ].map(p => [p[0] + m, p[1], p[2]]),
            c = [
              [0, 3.3, -0.3],
              [1, 3.3, -0.3],
              [1, 3.95, 0.15],
              [0, 3.95, 0.15],
            ].map(p => [p[0] + m, p[1], p[2]]);
          K.face(f, 0xffffff);
          K.face(c, 0xffffff);
        } else if (W.kind[m] === WALL.fence)
          K.face(
            [
              [m, 0, 0],
              [m + 1, 0, 0],
              [m + 1, 2.2, 0],
              [m, 2.2, 0],
            ],
            0xffffff
          );
      }
      const net = K.mesh(root, { mat: K.net(), shadow: false });
      if (net) K.lod(net, null, 2.4, 2.4);
    }
  },
  /* an eight's bridge (MAP.overpass): a deck of concrete under the road from end to end, 1.6 m deep; its edges a parapet (a wall with a rail on
     it) where the race's barrier is (the run-off 1.3 m: the shoulders' top concrete); at each end an abutment into the embankment, its face down
     to the ground the other road runs on */
  flyover(root, T) {
    const X = T.cross;
    if (!X || X.up === undefined) return;
    const K = KIT,
      { N, ds } = T,
      m = Math.ceil(X.half / ds),
      C = 0xc2beb5,
      D = 0xa9a59c,
      at = k => (((X.up + k) % N) + N) % N;
    const P = (i, o, dy) => [
      T.x[i] - T.tz[i] * o,
      MAP.road(T, i, clamp(o, -T.w[i] / 2, T.w[i] / 2)) + dy,
      T.z[i] + T.tx[i] * o,
    ];
    K.open();
    K.at = (u, h, v) => [u, h, v];
    for (let k = -m; k < m; k++) {
      const i = at(k),
        j = at(k + 1);
      for (const sg of [-1, 1]) {
        const ri = T.w[i] / 2 + (sg > 0 ? T.runR[i] : T.runL[i]),
          rj = T.w[j] / 2 + (sg > 0 ? T.runR[j] : T.runL[j]),
          hi = T.w[i] / 2,
          hj = T.w[j] / 2,
          f = (A, c, k2 = KIND.concrete) => K.face(sg > 0 ? A : A.slice().reverse(), c, k2);
        f([P(i, sg * hi, -0.03), P(j, sg * hj, -0.03), P(j, sg * rj, -0.03), P(i, sg * ri, -0.03)], C); // the shoulder
        f([P(i, sg * ri, -0.03), P(j, sg * rj, -0.03), P(j, sg * rj, 1.05), P(i, sg * ri, 1.05)], C); // the parapet's inner face
        f([P(i, sg * ri, 1.05), P(j, sg * rj, 1.05), P(j, sg * (rj + 0.32), 1.05), P(i, sg * (ri + 0.32), 1.05)], C); // its top
        f(
          [
            P(i, sg * (ri + 0.32), 1.05),
            P(j, sg * (rj + 0.32), 1.05),
            P(j, sg * (rj + 0.32), -1.6),
            P(i, sg * (ri + 0.32), -1.6),
          ],
          D
        ); // the deck's side, outside
        K.beam(P(i, sg * (ri + 0.16), 1.32), P(j, sg * (rj + 0.16), 1.32), 0.07, 0x9aa0a4);
        if (k % 2 === 0) K.beam(P(i, sg * (ri + 0.16), 1.05), P(i, sg * (ri + 0.16), 1.32), 0.05, 0x9aa0a4);
      }
      const ri = T.w[i] / 2 + T.runR[i] + 0.32,
        li = T.w[i] / 2 + T.runL[i] + 0.32,
        rj = T.w[j] / 2 + T.runR[j] + 0.32,
        lj = T.w[j] / 2 + T.runL[j] + 0.32;
      K.face([P(i, ri, -1.6), P(j, rj, -1.6), P(j, -lj, -1.6), P(i, -li, -1.6)], D); // under it
    }
    // the underpass's walls (the user, 2026-12-10: the earth was seen under the bridge): on both sides of the lower road, half a metre behind its
    // barrier, up to the deck under it and as high as the embankment behind them past its edges; none where the land is under a metre
    const lo = X.lo,
      Lw = Math.ceil((T.w[X.up] / 2 + 1.6 + 8) / Math.max(0.6, Math.sin(X.ang)) / ds),
      ui = Math.ceil((X.half + 4) / ds),
      W = [];
    const deckAt = (x, z) => {
      let bi = -1,
        bd = 1e9;
      for (let k = -ui; k <= ui; k++) {
        const i = at(k),
          d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2;
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
      const o = (z - T.z[bi]) * T.tx[bi] - (x - T.x[bi]) * T.tz[bi];
      return Math.abs(o) < T.w[bi] / 2 + Math.max(T.runL[bi], T.runR[bi]) + 0.4
        ? MAP.road(T, bi, clamp(o, -T.w[bi] / 2, T.w[bi] / 2)) - 1.62
        : null;
    };
    for (const sg of [-1, 1]) {
      const row = [];
      for (let k = -Lw; k <= Lw; k++) {
        const j = (((lo + k) % N) + N) % N,
          o = sg * (T.w[j] / 2 + (sg > 0 ? T.runR[j] : T.runL[j]) + WALL_OUT + 0.5),
          x = T.x[j] - T.tz[j] * o,
          z = T.z[j] + T.tx[j] * o,
          nx = -T.tz[j] * sg,
          nz = T.tx[j] * sg,
          foot = groundH(x - nx * 0.4, z - nz * 0.4) - 0.4,
          dk = deckAt(x, z),
          top = dk !== null ? dk : groundH(x + nx * 2.5, z + nz * 2.5) + 0.3;
        row.push([x, z, nx, nz, foot, Math.max(top, foot), dk !== null]);
      }
      W.push(row);
    }
    for (const row of W)
      for (let k = 0; k < row.length - 1; k++) {
        const a = row[k],
          b = row[k + 1];
        if (a[5] - a[4] < 1.4 && b[5] - b[4] < 1.4 && !a[6] && !b[6]) continue;
        const t = 0.4,
          F = (p, h, o) => [p[0] + p[2] * o, h, p[1] + p[3] * o];
        K.face([F(a, a[4], 0), F(b, b[4], 0), F(b, b[5], 0), F(a, a[5], 0)], 0xb3afa6, KIND.concrete);
        K.face([F(a, a[5], 0), F(b, b[5], 0), F(b, b[5], t), F(a, a[5], t)], 0xa29e95, KIND.concrete);
        K.face([F(b, b[4], t), F(a, a[4], t), F(a, a[5], t), F(b, b[5], t)], 0xa29e95, KIND.concrete);
      }
    for (const e of [-1, 1]) {
      // the abutments: 4 m under the deck's end, 6 m into the embankment, down into the ground
      const i = at(e * m),
        tx = T.tx[i] * e,
        tz = T.tz[i] * e,
        hw = T.w[i] / 2 + Math.max(T.runL[i], T.runR[i]) + 0.5;
      let top = 1e9;
      for (let u = -4; u <= 6; u += T.ds) {
        const j = at(e * m + Math.round(u / T.ds) * e);
        top = Math.min(top, MAP.road(T, j, -T.w[j] / 2), MAP.road(T, j, T.w[j] / 2));
      }
      top -= 0.1;
      let lo = top; // its top under the road all along it (flat at the end's height it stood through the road climbing to the bridge)
      for (const u of [-4, 0, 6])
        for (const v of [-hw, 0, hw]) lo = Math.min(lo, groundH(T.x[i] + tx * u - tz * v, T.z[i] + tz * u + tx * v));
      K.frame(T.x[i], 0, T.z[i], tx, tz, -tz, tx);
      K.box(1, lo - 1.5, 0, 10, top - lo + 1.5, 2 * hw + 0.6, D, KIND.concrete);
      K.at = (u, h, v) => [u, h, v];
    }
    K.mesh(root);
  },
  /* a company's board over two panels of a barrier, read from the track */
  board(m, v, cell, W) {
    const K = KIT,
      A = K.at(m, 0, v),
      B = K.at(m + 2, 0, v),
      nx = W.nx[m],
      nz = W.nz[m],
      right = (B[0] - A[0]) * nz - (B[2] - A[2]) * nx > 0,
      [u0, v0, u1, v1] = KIT.board(cell).map((q, k) => q + (k < 2 ? 0.002 : -0.002)),
      U = t => lerp(u0, u1, right ? t : 1 - t),
      h = 0.28,
      t = 0.78;
    for (const k of [0, 1]) {
      const P = [
          [m + k, h, v],
          [m + k + 1, h, v],
          [m + k + 1, h + t, v],
          [m + k, h + t, v],
        ],
        Q = [
          [U(k / 2), v0],
          [U((k + 1) / 2), v0],
          [U((k + 1) / 2), v1],
          [U(k / 2), v1],
        ];
      if (!right) {
        P.reverse();
        Q.reverse();
      }
      K.face(P, 0xffffff, KIND.sign, Q);
    }
  },
  /* a marshals' post (MAP.posts, its kind): 0 a platform with a roof, the corner's number, its light panel on a pole; 1 the same without the
     panel (flags only); 2 the panel alone on a pole by the barrier, the number under it. u looks at the track (the marshals, the panel's light: MARSH).
     The panel hangs over the run-off from an arm (MAP.arms; the user, 2026-12-11: on the far posts it was hard to see by the barrier), its two faces
     along the track; with no arm (L 0) a box on its pole facing the track as before. The showroom's: an arm of 4.5 m */
  arm: p => (p.L === undefined ? [4.5, 5.1] : [p.L, p.H]),
  /* where the panel's light is (MARSH.lamps): u, v, its middle's height, hung */
  lampAt(p) {
    const [pu, pv] = MAP.poleAt(p),
      [L, H] = this.arm(p);
    return L ? [pu + L, pv, H - 1.45, true] : [pu + 0.11, pv, 2.8, false];
  },
  post(p) {
    const K = KIT;
    K.turn(p.x, p.y, p.z, p.a);
    const o = 0xff7a1a,
      h = 0.95,
      d = [Math.cos(p.a), Math.sin(p.a)],
      [pu, pv] = MAP.poleAt(p);
    if (p.kind !== 2) {
      K.box(0, h, 0, 2, 0.12, 2.6, 0x9a9ea2);
      for (const [u, v] of [
        [-0.95, -1.2],
        [0.95, -1.2],
        [-0.95, 1.2],
        [0.95, 1.2],
      ])
        K.beam([u, -0.6, v], [u, h + 2.35, v], 0.09, 0xd8dcde);
      K.box(0, h + 2.35, 0, 2.5, 0.12, 3.1, o);
      K.box(0.95, h + 0.12, 0, 0.06, 0.95, 2.5, o);
      K.box(-0.2, h + 0.12, -1.25, 1.5, 0.95, 0.05, 0xe4e6e8);
      K.box(-0.2, h + 0.12, 1.25, 1.5, 0.95, 0.05, 0xe4e6e8);
      if (p.no) K.poster([0.99, h + 0.16, -0.43], [0.99, h + 0.16, 0.43], 0.86, d, K.MARK.no(Math.min(30, p.no)), true);
      for (let k = 0; k < 3; k++)
        K.rod([-0.5 + k * 0.28, h + 0.12, -0.9], [-0.5 + k * 0.28, h + 0.62, -0.9], 0.09, 0.09, 7, 0xc8201c, 0, true);
    } else if (p.no)
      K.poster(
        [pu + 0.11, 1.35, pv - 0.36],
        [pu + 0.11, 1.35, pv + 0.36],
        0.72,
        d,
        K.MARK.no(Math.min(30, p.no)),
        true
      );
    if (p.kind === 1) return;
    const [L, H] = this.arm(p),
      D = 0x17191d;
    if (!L) {
      K.beam([pu, -0.4, pv], [pu, 3.2, pv], 0.1, 0x2a2d31);
      K.box(pu, 2.3, pv, 0.18, 1, 1, D);
      return;
    }
    // the arm as a hung board's: a pole, two chords and their diagonals out over the barrier; the panel's frame under its end on two hangers
    const c = 0x8e969b,
      B = H - 0.55,
      e = pu + L,
      f = e + 0.6,
      n = Math.max(2, Math.round((f - pu) / 1.1)),
      top = B - 0.32,
      bot = top - 1.16;
    K.beam([pu, -0.4, pv], [pu, H + 0.3, pv], 0.13, c);
    for (const y of [H, B]) K.beam([pu, y, pv], [f, y, pv], 0.06, c);
    for (let k = 0; k < n; k++)
      K.beam([lerp(pu, f, k / n), k % 2 ? H : B, pv], [lerp(pu, f, (k + 1) / n), k % 2 ? B : H, pv], 0.04, c);
    for (const du of [-0.48, 0.48]) K.beam([e + du, B, pv], [e + du, top, pv], 0.035, c);
    K.box(e, top - 0.08, pv, 1.16, 0.08, 0.12, D);
    K.box(e, bot, pv, 1.16, 0.08, 0.12, D);
    for (const du of [-0.54, 0.54]) K.box(e + du, bot, pv, 0.08, 1.16, 0.12, D);
  },
  mark(m) {
    // the circuit's kind of board (VENUE.boards `st`): black or white; square, wide on two posts, or wide standing on the ground — a block 0.4 m deep on a plinth
    const K = KIT,
      y = groundH(m.x, m.z),
      st = m.st || 0,
      wide = !!(st & 6),
      W = wide ? 1.6 : 1,
      Hb = wide ? 0.8 : 1,
      col = st & 1 ? 0xe6e8ea : 0x17191d,
      cell = K.MARK.at(m.m, st),
      span = wide ? 2 : true;
    K.turn(m.x, y, m.z, m.a);
    const d = [-Math.cos(m.a), -Math.sin(m.a)];
    /* upright on the fence (the user, 2026-12-09, a street circuit's: the digits one over another, a red edge): on the barrier's line, half over the run-off,
       its back on the catch fence 0.3 m behind, above the wall */
    if (m.vert) {
      const s = m.sg || 1,
        yb = 1.3,
        n = String(m.m).length,
        t = n * 0.53,
        top = yb + 0.06 + (1.63 + t) / 2;
      K.beam([0.06, 1.0, 0.3 * s], [0.06, 3.2, 0.3 * s], 0.07, 0x7c8488);
      K.box(0.06, yb, 0, 0.08, 1.75, 0.62, 0xc8241c);
      K.box(0.03, yb + 0.06, 0, 0.05, 1.63, 0.5, st & 1 ? 0xf0f2f4 : 0x17191d);
      [...String(m.m)].forEach((ch, k) =>
        K.poster(
          [0, top - (k + 1) * 0.53, -0.25],
          [0, top - (k + 1) * 0.53, 0.25],
          0.53,
          d,
          K.MARK.digit(+ch, st & 1),
          true,
          0.16
        )
      );
      return;
    } // each digit its cell's middle 68 %, end to end
    if (!m.hang && st >> 1 === 2) {
      K.box(0.22, -0.3, 0, 0.62, 0.45, W + 0.2, 0x6d7378);
      K.box(0.22, 0.1, 0, 0.4, Hb + 0.12, W + 0.04, col);
      K.poster([0, 0.17, -W / 2], [0, 0.17, W / 2], Hb, d, cell, span);
      return;
    }
    if (!m.hang) {
      for (const z of wide ? [-0.55, 0.55] : [0]) K.beam([0.06, -0.3, z], [0.06, 0.7, z], 0.1, 0x9aa2a6);
      K.box(0.06, 0.6, 0, 0.08, Hb + 0.04, W + 0.04, col);
      K.poster([0, 0.62, -W / 2], [0, 0.62, W / 2], Hb, d, cell, span);
      return;
    }
    /* hung from a pole behind the barrier (VENUE.boards): an arm of two chords and their diagonals over the catch fence (3.95 m), the board under its end */
    const s = m.sg || 1,
      L = m.hang * s,
      H = 5.1,
      B = H - 0.55,
      g = groundH(m.x - Math.sin(m.a) * L, m.z + Math.cos(m.a) * L) - y,
      c = 0x8e969b,
      e = -(W / 2 - 0.05) * s,
      n = Math.max(2, Math.round(Math.abs(L - e) / 1.1)),
      b0 = B - 0.32 - Hb - 0.04;
    K.beam([0.06, g - 0.3, L], [0.06, H + 0.3, L], 0.13, c);
    K.beam([0.06, H, L], [0.06, H, e], 0.06, c);
    K.beam([0.06, B, L], [0.06, B, e], 0.06, c);
    for (let k = 0; k < n; k++)
      K.beam([0.06, k % 2 ? H : B, lerp(L, e, k / n)], [0.06, k % 2 ? B : H, lerp(L, e, (k + 1) / n)], 0.04, c);
    for (const z of [-W / 2 + 0.1, W / 2 - 0.1]) K.beam([0.06, B, z], [0.06, B - 0.32, z], 0.035, c);
    K.box(0.06, b0, 0, 0.08, Hb + 0.04, W + 0.04, col);
    K.poster([0, b0 + 0.02, -W / 2], [0, b0 + 0.02, W / 2], Hb, d, cell, span);
  },
  /* a frame from one end of a span to the other: u across the track, v the way the race runs */
  over(s, T) {
    const [ax, az] = s.a,
      [bx, bz] = s.b,
      L = Math.hypot(bx - ax, bz - az),
      ux = (bx - ax) / L,
      uz = (bz - az) / L;
    let vx = -uz,
      vz = ux;
    if (vx * T.tx[s.i] + vz * T.tz[s.i] < 0) {
      vx = -vx;
      vz = -vz;
    }
    KIT.frame(ax, s.y, az, ux, uz, vx, vz);
    return { L, fwd: [vx, vz], back: [-vx, -vz] };
  },
  bridge(s, T, rng) {
    const K = KIT,
      { L, fwd, back } = this.over(s, T),
      H = 5.9,
      w = 3,
      c = rng() < 0.5 ? 0xd8dcde : SEATS_HUE[Math.floor(rng() * 8)],
      n = Math.max(3, Math.round(L / 3)),
      st = L / n;
    K.box(L / 2, H, 0, L + 2, 0.35, w, 0xb9bec2);
    for (const v of [-w / 2, w / 2]) {
      K.beam([-1, H + 1.5, v], [L + 1, H + 1.5, v], 0.16, c);
      K.beam([-1, H + 0.3, v], [L + 1, H + 0.3, v], 0.16, c);
      for (let i = 0; i < n; i++)
        K.beam([i * st, H + (i % 2 ? 1.5 : 0.3), v], [(i + 1) * st, H + (i % 2 ? 0.3 : 1.5), v], 0.1, c);
    }
    const m = Math.max(1, Math.floor(L / 12)),
      bw = Math.min(11, L / m - 0.6),
      b = Math.floor(s.r * BRANDS.length);
    for (const [d, v] of [
      [fwd, w / 2 + 0.12],
      [back, -w / 2 - 0.12],
    ])
      for (let k = 0; k < m; k++) {
        const u = L / 2 + (k - (m - 1) / 2) * (bw + 0.5);
        K.poster([u - bw / 2, H + 0.1, v], [u + bw / 2, H + 0.1, v], bw / 8, d, (b + k) % BRANDS.length);
      }
    for (const [u, g, out] of [
      [0, s.yl - s.y, -1],
      [L, s.yr - s.y, 1],
    ]) {
      // the stairs: two flights in a frame of bars
      for (const v of [-w / 2, w / 2, w / 2 + 4.4])
        for (const x of [0, out * 1.6]) K.beam([u + x, g - 0.5, v], [u + x, H + (v > w ? -2 : 1.5), v], 0.16, c);
      const h = (H - g) / 2;
      for (const [v0, v1, y0, y1, x] of [
        [w / 2 + 4, w / 2, g, g + h, 0.4],
        [w / 2, w / 2 + 4, g + h, H, 1.2],
      ]) {
        for (let k = 0; k < 8; k++) {
          const p = k / 8,
            v = lerp(v0, v1, p),
            y = lerp(y0, y1, p + 0.125);
          K.box(u + out * x, y - 0.06, v + (v1 - v0) / 16, 0.8, 0.06, 0.5, 0xa4aaae);
        }
        K.beam([u + out * (x - 0.4), y0 + 1, v0], [u + out * (x - 0.4), y1 + 1, v1], 0.06, c);
        K.beam([u + out * (x - 0.4), y0, v0], [u + out * (x - 0.4), y1, v1], 0.12, c);
      }
      K.box(u + out * 0.8, g + h - 0.1, w / 2 - 0.3, 1.8, 0.1, 1.2, 0xa4aaae);
      K.box(u + out * 0.8, H, 0, 2, 0.35, w, 0xb9bec2);
    }
  },
  /* a bow over the track that carries one name */
  arch(s, T, rng) {
    const K = KIT,
      { L, fwd, back } = this.over(s, T),
      n = 18,
      R = L / 2,
      H = Math.min(11, 5 + L * 0.16),
      b = Math.floor(s.r * BRANDS.length),
      c = BRANDS[b].bg,
      d = 0.75,
      P = i => {
        const a = Math.PI * (1 - i / n);
        return [R + Math.cos(a) * R, Math.sin(a) ** 0.72 * H - 0.6, 0];
      };
    for (let i = 0; i < n; i++) K.rod(P(i), P(i + 1), d, d, 12, i % 4 === 1 ? BRANDS[b].fg : c, KIND.cloth);
    const w = Math.min(L * 0.62, 18),
      y = H - 0.6 - d - w / 8 - 0.15;
    K.box(R, y - 0.05, 0, w + 0.2, w / 8 + 0.1, 0.22, 0x2a2d31);
    K.poster([R - w / 2, y, 0.13], [R + w / 2, y, 0.13], w / 8, fwd, b);
    K.poster([R - w / 2, y, -0.13], [R + w / 2, y, -0.13], w / 8, back, b);
    for (const u of [-w / 2 + 0.6, w / 2 - 0.6]) K.beam([R + u, y + w / 8, 0], [R + u, H + 0.3 - d, 0], 0.08, 0x2a2d31);
  },
  /* a big screen on legs */
  screen(s, rng) {
    const K = KIT;
    K.turn(s.x, s.y, s.z, s.a);
    const w = s.w,
      h = w * 0.56,
      b = 3.4,
      d = [Math.cos(s.a), Math.sin(s.a)];
    K.box(-0.4, b, 0, 0.7, h + 0.5, w + 0.5, 0x17191d);
    K.screen2(0, b + 0.25, w, h, d, rng());
    for (const v of [-w / 2 + 0.8, 0, w / 2 - 0.8]) {
      K.beam([-0.5, -0.6, v], [-0.5, b, v], 0.26, 0xb4babd);
      K.beam([-3.2, -0.4, v], [-0.7, b + h * 0.6, v], 0.2, 0xb4babd);
    }
  },

  /* ---- the visitors' cars and tents ---- */
  carGeo(near) {
    KIT.open();
    KIT.at = (u, h, v) => [u, h, v];
    const K = KIT,
      w = 0.88,
      paint = 0xffffff,
      gl = 0x10151b,
      P = [
        [-2.15, 0.35],
        [-2.1, 0.82],
        [-1.3, 0.95],
        [-0.75, 1.42],
        [0.55, 1.44],
        [1.2, 0.98],
        [2.05, 0.78],
        [2.15, 0.4],
      ];
    for (let i = 0; i < 7; i++) {
      const a = P[i],
        b = P[i + 1],
        g = i === 2 || i === 4,
        x = i > 2 && i < 5 ? 0.13 : 0;
      const wa = a[1] > 1.2 ? w - 0.14 : w,
        wb = b[1] > 1.2 ? w - 0.14 : w;
      K.face(
        [
          [a[0], a[1], -wa],
          [a[0], a[1], wa],
          [b[0], b[1], wb],
          [b[0], b[1], -wb],
        ],
        g ? gl : paint
      );
    }
    for (const s of [-1, 1]) {
      K.face(
        [
          [-2.15, 0.35, s * w],
          [-2.1, 0.82, s * w],
          [-1.3, 0.95, s * w],
          [1.2, 0.98, s * w],
          [2.05, 0.78, s * w],
          [2.15, 0.4, s * w],
        ],
        paint
      );
      K.face(
        [
          [-1.3, 0.95, s * w],
          [-0.75, 1.42, s * (w - 0.14)],
          [0.55, 1.44, s * (w - 0.14)],
          [1.2, 0.98, s * w],
        ],
        gl
      );
      if (near)
        for (const x of [-1.35, 1.35])
          K.rod([x, 0.33, s * (w - 0.2)], [x, 0.33, s * (w + 0.01)], 0.33, 0.33, 10, 0x141518, 0, true);
      else
        K.face(
          [
            [-1.7, 0, s * (w - 0.02)],
            [1.7, 0, s * (w - 0.02)],
            [1.7, 0.36, s * (w - 0.02)],
            [-1.7, 0.36, s * (w - 0.02)],
          ],
          0x141518
        );
    }
    return K.geo();
  },
  tentGeo() {
    KIT.open();
    KIT.at = (u, h, v) => [u, h, v];
    const n = 8,
      m = 3,
      P = (i, j) => {
        const a = (i / n) * TAU,
          t = ((j / m) * Math.PI) / 2;
        return [Math.cos(a) * Math.cos(t) * 1.5, Math.sin(t) * 1.25, Math.sin(a) * Math.cos(t) * 1.2];
      };
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++)
        KIT.face([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], i === 0 && j < 2 ? 0x333333 : 0xffffff);
    return KIT.geo();
  },
  parks(root, rng) {
    if (!MAP.parks.length) return;
    const car = [this.carGeo(true), this.carGeo(false)],
      tent = this.tentGeo(),
      mat = new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      PAINT = [
        0xe8eaec, 0xe8eaec, 0xb4b8bc, 0x2a2d31, 0x2a2d31, 0x6a7078, 0x8a1f24, 0x1f3f78, 0x3a5a4a, 0xc8b890, 0x2f6b9a,
      ],
      TENT = [0xff7a1a, 0x2f9be0, 0x7fb02a, 0xc8201c, 0xf0b21a, 0x3a6a5a, 0x6a4a8a],
      C = new THREE.Color(),
      M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      P = new V3(),
      Z = new V3(),
      up = new V3(0, 1, 0),
      X = new V3(),
      N = new V3(),
      F = new V3();
    for (const p of MAP.parks) {
      const A = [],
        B = [],
        put = (u, v, a, t) =>
          (t ? B : A).push([p.x + p.ux * u + p.vx * v, p.z + p.uz * u + p.vz * v, Math.atan2(p.uz, p.ux) + a]);
      if (p.camp) {
        for (let v = 4; v < p.D - 3; v += 8)
          for (let u = -p.L / 2 + 4; u < p.L / 2 - 3; u += 7.5) {
            if (rng() > p.full) continue;
            put(u + rng() * 2, v + rng() * 2.4, rng() * TAU, true);
            if (rng() < 0.5) put(u + 3.6, v + 1 + rng(), rng() < 0.5 ? 0 : Math.PI / 2, false);
          }
      } else
        for (let v = 3, r = 0; v < p.D - 2; v += r++ % 2 ? 11.5 : 5.2)
          for (let u = -p.L / 2 + 1.4; u < p.L / 2 - 1; u += 2.6)
            if (rng() < p.full)
              put(u, v + rng() * 0.5, Math.PI / 2 + (rng() < 0.5 ? Math.PI : 0) + (rng() - 0.5) * 0.06, false);
      const c = new V3(p.x + (p.vx * p.D) / 2, groundH(p.x, p.z), p.z + (p.vz * p.D) / 2),
        R = Math.hypot(p.L, p.D) / 2 + 4,
        sp = new THREE.Sphere(c, R),
        fleet = (geo, L, hues, k) => {
          if (!L.length) return;
          const col = L.map(() => C.setHex(hues[Math.floor(rng() * hues.length)]).clone()),
            lod = geo.map(g => {
              const im = new THREE.InstancedMesh(g, mat, L.length);
              L.forEach(([x, z, a], i) => {
                const y = groundH(x, z);
                N.set(
                  groundH(x - 1.5, z) - groundH(x + 1.5, z),
                  3,
                  groundH(x, z - 1.5) - groundH(x, z + 1.5)
                ).normalize();
                X.set(Math.cos(a), 0, Math.sin(a));
                X.addScaledVector(N, -X.dot(N)).normalize();
                F.crossVectors(X, N);
                M.makeBasis(X, N, F);
                M.setPosition(x, y, z);
                im.setMatrixAt(i, M);
                im.setColorAt(i, col[i]);
              });
              im.boundingSphere = sp;
              im.castShadow = im.receiveShadow = true;
              im.visible = false;
              root.add(im);
              return im;
            });
          TERRAIN.veg.push({ c, r: R * 0.6, lod, k });
        };
      fleet(car, A, PAINT, 0.6);
      fleet([tent], B, TENT, 1);
    }
  },
};
KIT.screen2 = function (u, t, w, h, dir, r) {
  let A = this.at(u, t, -w / 2),
    B = this.at(u, t, w / 2);
  const keep = this.at;
  if ((B[0] - A[0]) * dir[1] - (B[2] - A[2]) * dir[0] < 0) [A, B] = [B, A];
  this.at = (x, y, z) => [x, y, z];
  this.face(
    [A, B, [B[0], B[1] + h, B[2]], [A[0], A[1] + h, A[2]]],
    0,
    KIND.screen,
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    r
  );
  this.at = keep;
};
