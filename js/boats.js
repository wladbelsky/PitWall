'use strict';
/* ===== The harbour drawn: the quay, pontoons, boats at their berths, the mole with its lights, a few boats under way =====
   Where everything lies: MAP.harbour (js/city.js). YARD builds the boats: 1 long, the bow towards +x, the waterline at y 0, from
   smooth patches, in four grains of detail. BOATS puts them out.                                                           */
/* linear colour; whose paint (1 the hull's, 2 the cloth's, 0 its own); gloss; glow by night */
const YARD_MAT = {
  hull: [0.86, 0.86, 0.84, 1, 0.5, 0],
  gel: [0.8, 0.8, 0.78, 0, 0.35, 0],
  boot: [0.03, 0.04, 0.07, 0, 0.3, 0],
  glass: [0.022, 0.03, 0.042, 0, 1, 1],
  teak: [0.4, 0.25, 0.13, 0, 0.05, 0],
  deck: [0.6, 0.59, 0.55, 0, 0.05, 0],
  cloth: [0.9, 0.9, 0.9, 2, 0, 0],
  metal: [0.55, 0.57, 0.6, 0, 0.7, 0],
  pad: [0.62, 0.55, 0.44, 0, 0, 0],
  dark: [0.03, 0.033, 0.04, 0, 0.3, 0],
  pool: [0.08, 0.5, 0.6, 0, 0.8, 0],
};
const YARD = {
  b: null,
  q: 2,
  tiny: false, // tiny: a few pixels long
  run: (n, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)),
  pick(far, mid, near) {
    return [far, mid, near][this.q];
  },
  put(p, n, m) {
    const b = this.b,
      k = YARD_MAT[m];
    b.pos.push(p[0], p[1], p[2]);
    b.nor.push(n[0], n[1], n[2]);
    b.col.push(k[0], k[1], k[2]);
    b.kit.push(k[3], k[4], k[5]);
  },
  /* a smooth sheet: f(u, v) its points at the values U × V, mat(i, j) the material of a field (null: a hole), out(p) which way is out */
  patch(f, U, V, mat, out) {
    const e = 1e-3,
      G = V.map(v =>
        U.map(u => {
          const p = f(u, v),
            a = f(u + e, v),
            b = f(u - e, v),
            c = f(u, v + e),
            d = f(u, v - e),
            x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
            y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]],
            o = out(p);
          let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]],
            l = Math.hypot(...n);
          if (l < 1e-12) {
            n = o;
            l = Math.hypot(...o) || 1;
          }
          if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) l = -l;
          return [p, n.map(k => k / l)];
        })
      );
    for (let j = 0; j < V.length - 1; j++)
      for (let i = 0; i < U.length - 1; i++) {
        const m = typeof mat === 'string' ? mat : mat(i, j);
        if (m) this.quad(G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i], m);
      }
  },
  /* [point, normal] ×4; wound to agree with the normals */
  quad(a, b, c, d, m) {
    for (const [p, q, r] of [
      [a, b, c],
      [a, c, d],
    ]) {
      const u = p[0].map((v, i) => q[0][i] - v),
        w = p[0].map((v, i) => r[0][i] - v),
        n = p[1],
        s =
          (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2];
      for (const t of s < 0 ? [p, r, q] : [p, q, r]) this.put(t[0], t[1], m);
    }
  },
  flat(a, b, c, d, n, m) {
    this.quad([a, n], [b, n], [c, n], [d, n], m);
  },
  rod(a, b, r, m, r1 = r, k = this.pick(3, 3, 5)) {
    const g = new THREE.CylinderGeometry(r1, r, 1, k, 1, true),
      d = new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      l = d.length();
    this.add(
      g,
      m,
      new THREE.Matrix4().compose(
        new V3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2),
        new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.divideScalar(l)),
        new V3(1, l, 1)
      )
    );
  },
  add(g, m, M) {
    const t = g.applyMatrix4(M).toNonIndexed(),
      p = t.attributes.position,
      n = t.attributes.normal;
    for (let i = 0; i < p.count; i++) this.put([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], m);
    g.dispose();
    t.dispose();
  },
  at: (x, y, z, sx = 1, sy = sx, sz = sx, rz = 0) =>
    new THREE.Matrix4().compose(
      new V3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), rz),
      new V3(sx, sy, sz)
    ),
  box(x, y, z, w, h, d, m, rz = 0) {
    this.add(new THREE.BoxGeometry(w, h, d), m, this.at(x, y, z, 1, 1, 1, rz));
  },
  ball(x, y, z, r, m, h = r, d = r, cut = Math.PI) {
    const n = this.pick(5, 6, 10);
    this.add(new THREE.SphereGeometry(1, n, Math.ceil(n * 0.6), 0, TAU, 0, cut), m, this.at(x, y, z, r, h, d));
  },

  /* ---- the hull. t 0 the stern … 1 the bow; s 0 below the water … 1 the rail ----
     b half the beam; ws how wide the stern is; f the freeboard; sh how much the bow rises; rk how far the stem leans out */
  beam: (H, t) =>
    H.b *
    (t < 0.42
      ? lerp(H.ws, 1, Math.sin(((clamp(t, 0, 1) / 0.42) * Math.PI) / 2))
      : Math.max(0, 1 - ((clamp(t, 0, 1) - 0.42) / 0.58) ** 2.5) ** 0.85),
  top: (H, t) => H.f * (1 + H.sh * clamp(t, 0, 1) ** 2),
  skin(H, t, s, g, off = 0) {
    const B = this.beam(H, t),
      W = B * lerp(0.9, 0.45, smoothstep(0.4, 1, t));
    return [
      -0.5 + t * (1 - H.rk * Math.max(0, 1 - s) ** 1.3),
      lerp(-0.02, this.top(H, t), s),
      g * (lerp(W, B, clamp(s, 0, 1) ** 1.3) + off),
    ];
  },
  hull(H, well) {
    const U = this.run(this.tiny ? 4 : this.pick(6, 9, 16)).map(t => 1 - (1 - t) ** 1.25),
      V = this.pick(this.tiny ? [0, 1] : [0, 0.3, 1], [0, 0.3, 0.65, 1], [0, 0.27, 0.31, 0.55, 0.8, 1]),
      row = j => (j === 0 && !this.tiny ? 'boot' : this.q === 2 && j === 1 ? 'cloth' : 'hull');
    for (const g of [1, -1])
      this.patch(
        (t, s) => this.skin(H, t, s, g),
        U,
        V,
        (i, j) => row(j),
        () => [0.05, 0, g]
      );
    this.patch(
      (u, s) => {
        const p = this.skin(H, 0, s, 1);
        return [p[0], p[1], p[2] * u];
      },
      [-1, 1],
      V,
      (i, j) => row(j),
      () => [-1, 0, 0]
    );
    // the deck lies a little below the rail; the well is left open in it
    const d = 0.1 * H.f,
      T = [
        ...U.filter(t => !well || (Math.abs(t - 0.5 - well.x0) > 0.015 && Math.abs(t - 0.5 - well.x1) > 0.015)),
        ...(well ? [well.x0 + 0.5, well.x1 + 0.5] : []),
      ].sort((a, b) => a - b),
      up = [0, 1, 0],
      R = T.map(t => {
        const B = this.beam(H, t),
          i = Math.max(0, B - 0.006),
          y = this.top(H, t);
        return { x: t - 0.5, y, B, i, c: Math.min(well ? well.z : 0, i * 0.8) };
      });
    for (let k = 0; k < R.length - 1; k++) {
      const a = R[k],
        b = R[k + 1],
        open = well && a.x > well.x0 - 1e-6 && b.x < well.x1 + 1e-6,
        m = H.deck || 'deck';
      for (const g of [1, -1]) {
        if (this.q) {
          this.flat(
            [a.x, a.y, g * a.B],
            [b.x, b.y, g * b.B],
            [b.x, b.y, g * b.i],
            [a.x, a.y, g * a.i],
            up,
            H.cap || 'gel'
          );
          this.flat(
            [a.x, a.y, g * a.i],
            [b.x, b.y, g * b.i],
            [b.x, b.y - d, g * b.i],
            [a.x, a.y - d, g * a.i],
            [0, 0, -g],
            'gel'
          );
        }
        this.flat(
          [a.x, a.y - d, g * a.i],
          [b.x, b.y - d, g * b.i],
          [b.x, b.y - d, g * b.c],
          [a.x, a.y - d, g * a.c],
          up,
          m
        );
      }
      if (!open && well)
        this.flat([a.x, a.y - d, a.c], [b.x, b.y - d, b.c], [b.x, b.y - d, -b.c], [a.x, a.y - d, -a.c], up, m);
    }
    if (well) {
      const { x0: p, x1: q, z, y } = well,
        t = this.top(H, 0.2);
      this.flat([p, y, z], [q, y, z], [q, y, -z], [p, y, -z], up, 'teak');
      for (const g of [1, -1]) this.flat([p, y, g * z], [q, y, g * z], [q, t, g * z], [p, t, g * z], [0, 0, -g], 'gel');
      this.flat([p, y, z], [p, y, -z], [p, t, -z], [p, t, z], [1, 0, 0], 'gel');
      this.flat([q, y, z], [q, y, -z], [q, t, -z], [q, t, z], [-1, 0, 0], 'gel');
    }
  },
  /* windows let into the side */
  port(H, t0, t1, s0, s1) {
    if (!this.tiny)
      for (const g of [1, -1])
        this.patch(
          (t, s) => this.skin(H, t, s, g, 0.0016),
          this.run(this.pick(1, 2, 3), t0, t1),
          [s0, s1],
          'glass',
          () => [0, 0, g]
        );
  },
  /* a rail round the deck: stanchions and two wires */
  rail(H, t0, t1, n, h, r) {
    if (this.q < 2) return;
    for (const g of [1, -1]) {
      let o = null;
      for (let i = 0; i <= n; i++) {
        const t = lerp(t0, t1, i / n),
          p = this.skin(H, t, 1, g, -0.004),
          c = [p[0], p[1] + h, p[2]];
        this.rod(p, c, r, 'metal', r, 3);
        if (o) {
          this.rod(o, c, r, 'metal', r, 3);
          this.rod([o[0], o[1] - h / 2, o[2]], [c[0], c[1] - h / 2, c[2]], r * 0.6, 'metal', r * 0.6, 3);
        }
        o = c;
      }
    }
  },
  fenders(H, list, r) {
    if (this.q === 2)
      for (const g of [1, -1])
        for (const t of list) {
          const p = this.skin(H, t, 0.62, g, r);
          this.add(new THREE.CapsuleGeometry(r, r * 2.6, 2, 6), 'cloth', this.at(...p));
        }
  },

  /* ---- what stands on the deck: rounded in plan, leaning in as it rises ----
     x0 x1 its ends, w half its width, y h; rf rb how far the front and the back lean; tp how much it narrows; nf how round the front is */
  ring(o, a, h, e = 0) {
    const c = Math.cos(a),
      s = Math.sin(a),
      k = c > 0 ? o.nf || 0.62 : 0.36,
      m = lerp(o.x0, o.x1, 0.45),
      p = v => Math.sign(v) * Math.abs(v) ** k;
    return [
      m + (c > 0 ? o.x1 - (o.rf || 0) * h - m + e : m - o.x0 - (o.rb || 0) * h + e) * p(c),
      o.y + o.h * h,
      (o.w * (1 - (o.tp || 0) * h) + e) * p(s),
    ];
  },
  angles() {
    const K = this.tiny ? 6 : this.pick(10, 16, 28);
    return this.run(K, 0, TAU).map(a => a + 1e-4);
  },
  house(o) {
    const A = this.angles(),
      V = o.glass ? [0, o.glass[0], o.glass[1], 1] : [0, 1],
      m = lerp(o.x0, o.x1, 0.45),
      side = (i, a = (A[i] + A[i + 1]) / 2) => !o.side || Math.abs(Math.sin(a)) > 0.45;
    this.patch(
      (a, h) => this.ring(o, a, h),
      A,
      V,
      (i, j) => (j === 1 && side(i) ? 'glass' : o.m || 'gel'),
      p => [p[0] - m, 0, p[2]]
    );
    if (!o.open)
      this.slab(
        Object.assign({}, o, {
          x0: o.x0 + (o.rb || 0) - 0.003,
          x1: o.x1 - (o.rf || 0) + 0.004,
          w: o.w * (1 - (o.tp || 0)) + 0.003,
          y: o.y + o.h,
          h: o.th || 0.006,
          rf: 0,
          rb: 0,
          tp: 0,
          m: o.roof || 'gel',
        })
      );
  },
  slab(o) {
    const A = this.angles(),
      m = [lerp(o.x0, o.x1, 0.45), 0, 0],
      M = o.m || 'gel';
    if (!this.tiny)
      this.patch(
        (a, h) => this.ring(o, a, h),
        A,
        [0, 1],
        M,
        p => [p[0] - m[0], 0, p[2]]
      );
    for (let i = 0; i < A.length - 1; i++) {
      const p = this.ring(o, A[i], 1),
        q = this.ring(o, A[i + 1], 1),
        c = [m[0], o.y + o.h * 1.5, 0];
      this.quad([c, [0, 1, 0]], [p, [0, 1, 0]], [q, [0, 1, 0]], [c, [0, 1, 0]], M);
      if (this.q) {
        const d = v => [v[0], o.y, v[2]];
        this.quad([d(c), [0, -1, 0]], [d(p), [0, -1, 0]], [d(q), [0, -1, 0]], [d(c), [0, -1, 0]], M);
      }
    }
  },
  /* a low wall round the back of a deck, with its rail */
  wall(o, h, r) {
    if (this.tiny) return;
    const f = (a, v) => {
        const p = this.ring(o, a, 0, -0.002);
        return [p[0], o.y + h * v, p[2]];
      },
      A = this.run(this.pick(6, 10, 18), 1.25, TAU - 1.25);
    this.patch(f, A, [0, 1], 'gel', p => [p[0] - o.x1, 0, p[2]]);
    if (this.q === 2)
      for (let i = 0; i < A.length - 1; i++) this.rod(f(A[i], 1.35), f(A[i + 1], 1.35), r, 'metal', r, 3);
  },

  sail() {
    const H = { b: 0.152, ws: 0.8, f: 0.08, sh: 0.3, rk: 0.06 },
      near = this.q === 2;
    this.hull(H, { x0: -0.43, x1: -0.18, z: 0.07, y: 0.03 });
    this.port(H, 0.5, 0.62, 0.62, 0.76);
    this.house({
      x0: -0.18,
      x1: 0.26,
      w: 0.085,
      y: 0.072,
      h: 0.042,
      rf: 0.13,
      rb: 0.005,
      tp: 0.2,
      nf: 0.8,
      glass: [0.36, 0.74],
      side: true,
    });
    this.ball(-0.165, 0.108, 0, 0.055, 'cloth', 0.046, 0.074, Math.PI / 2);
    const r = this.pick(0.008, 0.007, 0.0055),
      mx = 0.06,
      top = 1.24;
    this.rod([mx, 0.08, 0], [mx - 0.012, top, 0], r, 'metal', r * 0.7);
    this.rod([mx, 0.185, 0], [-0.35, 0.18, 0], r * 0.8, 'metal');
    this.rod([mx - 0.006, 0.203, 0], [-0.33, 0.194, 0], 0.016, 'cloth', 0.008, this.pick(3, 5, 8));
    if (this.q) this.rod([0.478, 0.12, 0], [mx + 0.01, top * 0.94, 0], 0.005, 'cloth', 0.003);
    if (near) {
      for (const g of [1, -1]) {
        this.box(-0.305, 0.05, g * 0.054, 0.24, 0.018, 0.03, 'teak');
        const s1 = [mx - 0.02, 0.56, g * 0.085],
          s2 = [mx - 0.022, 0.88, g * 0.06],
          c = this.skin(H, 0.53, 1, g, -0.008);
        this.rod([mx, 0.56, 0], s1, 0.003, 'metal');
        this.rod([mx, 0.88, 0], s2, 0.0025, 'metal');
        this.rod(c, s1, 0.0011, 'metal', 0.0011, 3);
        this.rod(s1, s2, 0.0011, 'metal', 0.0011, 3);
        this.rod(s2, [mx, top * 0.98, 0], 0.0011, 'metal', 0.0011, 3);
        this.add(
          new THREE.TorusGeometry(0.03, 0.002, 3, 12).rotateY(Math.PI / 2),
          'metal',
          this.at(-0.37, 0.085, g * 0.032)
        );
      }
      this.rod([-0.49, 0.08, 0], [mx - 0.01, top, 0], 0.0011, 'metal', 0.0011, 3);
      for (const x of [0.03, 0.13]) this.box(x, 0.121, 0, 0.045, 0.006, 0.045, 'glass');
      this.rail(H, 0.03, 0.985, 9, 0.05, 0.0013);
      this.fenders(H, [0.25, 0.45, 0.62], 0.011);
    }
  },
  cruiser() {
    const H = { b: 0.163, ws: 0.93, f: 0.088, sh: 0.5, rk: 0.15 };
    this.hull(H, { x0: -0.46, x1: -0.27, z: 0.115, y: 0.042 });
    this.port(H, 0.42, 0.56, 0.62, 0.78);
    this.port(H, 0.58, 0.68, 0.64, 0.78);
    this.slab({ x0: -0.572, x1: -0.47, w: 0.138, y: 0.016, h: 0.01, nf: 0.3, m: 'teak' });
    this.house({
      x0: -0.28,
      x1: 0.27,
      w: 0.122,
      y: 0.085,
      h: 0.076,
      rf: 0.25,
      rb: 0.01,
      tp: 0.17,
      nf: 0.72,
      glass: [0.36, 0.86],
    });
    const T = { x0: -0.43, x1: 0.03, w: 0.11, y: 0.163, h: 0.009, nf: 0.6 };
    this.slab(T);
    const F = { x0: -0.3, x1: 0.01, w: 0.085, y: 0.172, h: 0.026, rf: 0.02, tp: -0.05, open: true, nf: 0.6 };
    this.house(F);
    this.patch(
      (a, h) => {
        const p = this.ring(F, a, 1 + h * 0.8);
        return [p[0] - h * 0.03, p[1], p[2]];
      },
      this.run(this.pick(4, 6, 10), -1.15, 1.15),
      [0, 1],
      'glass',
      p => [p[0] + 0.3, 0, p[2]]
    );
    if (this.q) {
      this.box(-0.23, 0.186, 0, 0.05, 0.02, 0.14, 'pad');
      this.box(-0.1, 0.188, 0.03, 0.035, 0.024, 0.05, 'pad');
      this.box(-0.45, 0.07, 0, 0.026, 0.04, 0.2, 'pad');
      this.slab({ x0: 0.27, x1: 0.385, w: 0.056, y: 0.104, h: 0.014, m: 'pad' });
      for (const g of [1, -1]) {
        this.rod([-0.41, 0.085, g * 0.112], [-0.395, 0.165, g * 0.1], 0.005, 'gel');
        this.rod([-0.31, 0.172, g * 0.084], [-0.345, 0.25, g * 0.062], 0.007, 'gel');
      }
      this.box(-0.345, 0.25, 0, 0.034, 0.009, 0.136, 'gel');
      this.ball(-0.345, 0.265, 0, 0.02, 'gel', 0.015);
      this.rod([-0.345, 0.25, 0.05], [-0.37, 0.37, 0.05], 0.0016, 'metal');
    }
    this.rail(H, 0.42, 0.985, 7, 0.042, 0.0014);
    this.fenders(H, [0.16, 0.36, 0.55], 0.013);
  },
  yacht() {
    const H = { b: 0.094, ws: 0.9, f: 0.07, sh: 0.62, rk: 0.13, deck: 'teak' },
      q = this.q;
    this.hull(H, null);
    for (const [a, b] of [
      [0.2, 0.29],
      [0.31, 0.4],
      [0.42, 0.51],
      [0.53, 0.62],
      [0.64, 0.7],
    ])
      this.port(H, a, b, 0.58, 0.74);
    this.slab({ x0: -0.556, x1: -0.48, w: 0.08, y: 0.01, h: 0.007, nf: 0.3, m: 'teak' });
    this.box(-0.501, 0.036, 0, 0.004, 0.03, 0.09, 'glass');
    const D = [
      // each deck: its saloon, and the roof that shades the terrace behind it
      [
        {
          x0: -0.31,
          x1: 0.235,
          w: 0.079,
          y: 0.064,
          h: 0.05,
          rf: 0.075,
          rb: 0.01,
          tp: 0.05,
          nf: 0.75,
          glass: [0.3, 0.86],
        },
        { x0: -0.425, x1: 0.185, w: 0.086, y: 0.114, h: 0.007, nf: 0.75 },
      ],
      [
        {
          x0: -0.24,
          x1: 0.13,
          w: 0.067,
          y: 0.121,
          h: 0.046,
          rf: 0.085,
          rb: 0.01,
          tp: 0.08,
          nf: 0.75,
          glass: [0.3, 0.88],
        },
        { x0: -0.345, x1: 0.07, w: 0.073, y: 0.167, h: 0.006, nf: 0.75 },
      ],
      [
        {
          x0: -0.13,
          x1: 0.02,
          w: 0.045,
          y: 0.173,
          h: 0.036,
          rf: 0.07,
          rb: 0.01,
          tp: 0.12,
          nf: 0.75,
          glass: [0.3, 0.88],
        },
        { x0: -0.23, x1: -0.02, w: 0.052, y: 0.209, h: 0.005, nf: 0.75 },
      ],
    ];
    D.forEach(([a, b], i) => {
      this.house(a);
      this.slab(b);
      if (i < 2) {
        this.wall(b.x0 && Object.assign({}, b, { y: b.y + b.h }), 0.011, 0.0008);
        this.slab(
          Object.assign({}, b, {
            x0: b.x0 + 0.006,
            x1: D[i + 1][0].x0 + 0.02,
            w: b.w - 0.006,
            y: b.y + b.h,
            h: 0.0008,
            nf: 0.36,
            m: 'teak',
          })
        );
      }
      if (q)
        for (const g of [1, -1])
          this.rod([b.x0 + 0.022, a.y, g * (b.w - 0.012)], [b.x0 + 0.03, b.y, g * (b.w - 0.012)], 0.0025, 'gel');
    });
    this.wall({ x0: -0.492, x1: 0, w: 0.083, y: this.top(H, 0) - 0.004, h: 0, nf: 0.6 }, 0.012, 0.0008);
    this.rod([-0.14, 0.212, 0], [-0.155, 0.275, 0], 0.011, 'gel', 0.005, this.pick(4, 5, 8));
    if (!q) return;
    this.box(-0.15, 0.25, 0, 0.012, 0.004, 0.06, 'gel');
    for (const g of [1, -1]) this.ball(-0.15, 0.261, g * 0.026, 0.0095, 'gel');
    this.ball(-0.085, 0.222, 0, 0.011, 'gel');
    this.rod([-0.155, 0.275, 0], [-0.16, 0.33, 0], 0.0012, 'metal');
    this.add(new THREE.CylinderGeometry(0.019, 0.019, 0.009, this.pick(8, 10, 16)), 'gel', this.at(-0.285, 0.177, 0));
    this.add(
      new THREE.CylinderGeometry(0.0155, 0.0155, 0.0095, this.pick(8, 10, 16)),
      'pool',
      this.at(-0.285, 0.1775, 0)
    );
    for (const [x, y, z, w, d] of [
      [-0.375, 0.076, 0.03, 0.05, 0.016],
      [-0.375, 0.076, -0.03, 0.05, 0.016],
      [-0.335, 0.13, 0, 0.02, 0.06],
      [-0.375, 0.128, 0.028, 0.03, 0.013],
      [-0.375, 0.128, -0.028, 0.03, 0.013],
    ])
      this.box(x, y, z, w, 0.009, d, 'pad');
    this.slab({ x0: 0.25, x1: 0.315, w: 0.034, y: 0.083, h: 0.008, m: 'pad' });
    this.rail(H, 0.66, 0.985, 8, 0.02, 0.0008);
  },
  made: {},
  /* [near, middle, far, farthest] */
  get(kind) {
    return (
      this.made[kind] ||
      (this.made[kind] = [2, 1, 0, -1].map(q => {
        const b = (this.b = { pos: [], nor: [], col: [], kit: [] });
        this.q = Math.max(0, q);
        this.tiny = q < 0;
        [this.sail, this.cruiser, this.yacht][kind].call(this);
        const g = new THREE.BufferGeometry();
        for (const [n, a] of [
          ['position', b.pos],
          ['normal', b.nor],
          ['color', b.col],
          ['kit', b.kit],
        ])
          g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
        return g;
      }))
    );
  },
  material() {
    const {
        attribute,
        vec3,
        float,
        mix,
        step,
        positionLocal,
        sin,
        positionWorld,
        positionGeometry,
        cameraPosition,
        normalWorld,
        normalize,
        reflect,
        dot,
        pow,
        abs,
        fract,
        floor,
        Fn,
      } = THREE.TSL,
      kit = attribute('kit', 'vec3'),
      one = x => float(1).sub(x),
      cloth = step(1.5, kit.x),
      hull = step(0.5, kit.x).mul(one(cloth)),
      glass = step(0.9, kit.y),
      m = new THREE.MeshStandardNodeMaterial({ metalness: 0, side: THREE.DoubleSide });
    m.positionNode = positionLocal.add(
      vec3(0, sin(U.T.mul(0.9).add(positionLocal.x.mul(0.13)).add(positionLocal.z.mul(0.09))).mul(U.wind.mul(0.12)), 0)
    );
    m.roughnessNode = mix(float(0.75), float(0.22), kit.y);
    const seam = one(aaLine(fract(positionGeometry.x.mul(17)).sub(0.5), 0.05).mul(glass));
    m.colorNode = attribute('color', 'vec3')
      .mul(mix(vec3(1), attribute('hue', 'vec3'), hull))
      .mul(mix(vec3(1), attribute('rag', 'vec3'), cloth))
      .mul(seam.mul(0.7).add(0.3));
    m.emissiveNode = Fn(() => {
      const v = normalize(positionWorld.sub(cameraPosition)),
        r = reflect(v, normalWorld);
      return SKY.at(normalize(vec3(r.x, r.y.abs().add(0.05), r.z)), false, 1.2)
        .mul(
          pow(one(abs(dot(v, normalWorld))), 4)
            .mul(0.5)
            .add(glass.mul(0.12))
            .add(0.015)
        )
        .mul(kit.y)
        .mul(seam)
        .add(
          vec3(1, 0.66, 0.32)
            .mul(kit.z)
            .mul(seam)
            .mul(U.lamp)
            .mul(
              step(
                0.45,
                fract(
                  sin(
                    floor(positionGeometry.x.mul(17).add(0.5))
                      .mul(12.99)
                      .add(attribute('rag', 'vec3').g.mul(431))
                      .add(attribute('hue', 'vec3').r.mul(77))
                  ).mul(4375.5)
                )
              )
            )
            .mul(0.27)
        );
    })();
    return m;
  },
};

const BOATS = {
  lamps: [],
  sail: [],
  wake: null,
  PAINT: [
    0xffffff, 0xffffff, 0xffffff, 0xffffff, 0xffffff, 0xf2ead8, 0xdfe6ea, 0x24344f, 0x24344f, 0x3d444c, 0x9fb4c0,
    0x5c2328, 0x27473c, 0x2f6f86,
  ],
  RAGS: [0x1f3358, 0x1f3358, 0x2c5c9a, 0x7a2530, 0xc9b58c, 0x8a9096, 0x24463a, 0x2b2d31, 0x2f8a94],
  build(scene) {
    if (!MAP.boats.length) return;
    const S = MAP.sea,
      mat = YARD.material(),
      rng = mulberry32(MAP.seed ^ 0xb0a7),
      M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new V3(0, 1, 0),
      P = new V3(),
      Z = new V3(),
      C = new THREE.Color(),
      put = (im, i, x, z, a, l) =>
        im.setMatrixAt(i, M.compose(P.set(x, S.y, z), q.setFromAxisAngle(up, -a), Z.setScalar(l))),
      any = a => C.setHex(a[Math.floor(rng() * a.length)]).toArray();
    // a fleet of one kind and grain, each boat painted its own way
    const fleet = (g0, n, hue, rag) => {
        const g = new THREE.BufferGeometry();
        for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]);
        g.setAttribute('hue', new THREE.InstancedBufferAttribute(hue, 3));
        g.setAttribute('rag', new THREE.InstancedBufferAttribute(rag, 3));
        const im = new THREE.InstancedMesh(g, mat, n);
        im.castShadow = im.receiveShadow = true;
        scene.add(im);
        return im;
      },
      paints = n => [this.PAINT, this.RAGS].map(a => new Float32Array(Array.from({ length: n }, () => any(a)).flat()));
    const cells = new Map(),
      R = 90;
    for (const b of MAP.boats) {
      const k = Math.floor(b[0] / R) + ',' + Math.floor(b[1] / R) + ',' + b[4];
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(b);
      if (b[4] === 2) this.lamps.push([b[0], S.y + b[3] * 0.27, b[1]]);
    }
    for (const L of cells.values()) {
      const [hue, rag] = paints(L.length),
        c = new V3(L.reduce((s, b) => s + b[0], 0) / L.length, S.y + 5, L.reduce((s, b) => s + b[1], 0) / L.length),
        r = Math.max(...L.map(b => Math.hypot(b[0] - c.x, b[1] - c.z) + b[3] * 1.3)),
        sp = new THREE.Sphere(c, r);
      const lod = YARD.get(L[0][4]).map((g, j) => {
        const im = fleet(g, L.length, hue, rag);
        im.castShadow = j < 2;
        L.forEach((b, i) => put(im, i, b[0], b[1], b[2], b[3]));
        im.boundingSphere = sp;
        im.visible = false;
        return im;
      });
      TERRAIN.veg.push({ c, r: r * 0.7, lod, k: L[0][4] === 2 ? 0.9 : 0.45 });
    }
    const way = (this.sail = []);
    for (let i = 0; i < 9; i++)
      way.push({
        kind: i % 3,
        l: lerp(9, 17, rng()) * (i % 3 === 2 ? 2.2 : 1),
        r: lerp(90, 330, rng()),
        t: lerp(390, 620, rng()),
        o: (rng() - 0.5) * 700,
        p: rng() * TAU,
        w: (rng() < 0.5 ? -1 : 1) * lerp(0.6, 1, rng()),
      });
    for (const k of [0, 1, 2]) {
      const W = way.filter(b => b.kind === k),
        im = fleet(YARD.get(k)[1], W.length, ...paints(W.length));
      W.forEach((b, i) => {
        b.im = im;
        b.i = i;
      });
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    this.put = put;
    this.wakes(scene);
    this.docks(scene);
    this.mole(scene);
    this.quay(scene);
    this.update(0);
  },
  /* foam behind those under way */
  wakes(scene) {
    const g = new THREE.PlaneGeometry(1, 1, 8, 1);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = 0.5 - p.getX(i);
      p.setXYZ(i, -0.3 - u * 3.4, 0.004, p.getZ(i) * (0.16 + u * 0.7));
    }
    const { uv, texture, positionWorld, vec3, smoothstep: ss, abs } = THREE.TSL,
      m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      v = uv();
    m.colorNode = U.hs.mul(0.5).add(U.sun.mul(0.12));
    m.opacityNode = ss(0, 0.9, v.x)
      .mul(ss(0.5, 0.34, abs(v.y.sub(0.5))))
      .mul(texture(TEX.noise, positionWorld.xz.div(19)).r.mul(0.9))
      .mul(0.6);
    this.wake = new THREE.InstancedMesh(g, m, this.sail.length);
    this.wake.frustumCulled = false;
    this.wake.renderOrder = 3;
    scene.add(this.wake);
  },
  update(dt) {
    if (!this.sail.length) return;
    const S = MAP.sea;
    this.sail.forEach((b, i) => {
      b.p += (dt * b.w * 7) / b.r;
      const t = S.at + b.t + Math.cos(b.p) * b.r * 0.4,
        q = b.o + Math.sin(b.p) * b.r,
        vt = -Math.sin(b.p) * 0.4 * b.w,
        vq = Math.cos(b.p) * b.w,
        x = S.c * t - S.s * q,
        z = S.s * t + S.c * q,
        a = Math.atan2(S.s * vt + S.c * vq, S.c * vt - S.s * vq);
      this.put(b.im, b.i, x, z, a, b.l);
      this.put(this.wake, i, x, z, a, b.l);
      b.im.instanceMatrix.needsUpdate = true;
    });
    this.wake.instanceMatrix.needsUpdate = true;
  },
  many(scene, g, m, list, f) {
    const im = new THREE.InstancedMesh(g, m, list.length),
      M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new V3(0, 1, 0),
      P = new V3(),
      Z = new V3();
    list.forEach((p, i) => {
      const [x, y, z, a, sx, sy, sz] = f(p);
      im.setMatrixAt(i, M.compose(P.set(x, y, z), q.setFromAxisAngle(up, -a), Z.set(sx, sy, sz)));
    });
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    scene.add(im);
    return im;
  },
  /* pontoons: planks on floats, piles that hold them, a lamp every 18 m */
  docks(scene) {
    const S = MAP.sea,
      L = c => new THREE.MeshLambertNodeMaterial({ color: c }),
      deck = L(0xffffff),
      piles = [],
      posts = [],
      { positionWorld: w, normalWorld, texture, float, fract, floor, vec2, step, mix } = THREE.TSL,
      u = w.x.mul(S.c).add(w.z.mul(S.s)),
      one = x => float(1).sub(x);
    deck.colorNode = mix(
      col3(0x5a5f62),
      col3(0xb29a78)
        .mul(
          texture(TEX.noise, vec2(floor(u.div(0.22)).mul(0.37), 0.5))
            .r.mul(0.5)
            .add(0.72)
        )
        .mul(one(aaLine(fract(u.div(0.22)).sub(0.5).mul(0.22), 0.02).mul(0.55))),
      step(0.5, normalWorld.y)
    );
    for (const [x, z, a, l] of MAP.piers) {
      const c = Math.cos(a),
        s = Math.sin(a),
        at = (t, o) => [x + c * t - s * o, z + s * t + c * o];
      for (let t = -l / 2 + 4; t < l / 2; t += 18) {
        const p = at(t, 0.9);
        posts.push(p);
        this.lamps.push([p[0], S.y + 3.5, p[1]]);
      }
      for (let t = -l / 2 + 8, k = 0; t <= l / 2; t += 13, k++) piles.push(at(t, k % 2 ? 1.6 : -1.6));
    }
    this.many(scene, new THREE.BoxGeometry(1, 0.7, 2.6), deck, MAP.piers, ([x, z, a, l]) => [
      x,
      S.y + 0.45,
      z,
      a,
      l,
      1,
      1,
    ]);
    this.many(scene, new THREE.CylinderGeometry(0.2, 0.2, 1, 8), L(0x6e6258), piles, p => [
      p[0],
      S.y + 0.6,
      p[1],
      0,
      1,
      4.4,
      1,
    ]);
    this.many(scene, new THREE.CylinderGeometry(0.22, 0.24, 0.25, 8), L(0xe8e8e4), piles, p => [
      p[0],
      S.y + 2.9,
      p[1],
      0,
      1,
      1,
      1,
    ]);
    this.many(scene, new THREE.CylinderGeometry(0.045, 0.06, 1, 6), L(0xc8ccd0), posts, p => [
      p[0],
      S.y + 2.1,
      p[1],
      0,
      1,
      2.8,
      1,
    ]);
  },
  /* the quay: the waterfront carried out level to a wall of stone, with a kerb and bollards */
  quay(scene) {
    const S = MAP.sea,
      H = MAP.half,
      E = -1.4,
      top = S.y + 2.36,
      pos = [],
      idx = [],
      wall = [],
      wi = [],
      boll = [],
      at = (t, q) => {
        let l = t;
        for (let i = 0; i < 5; i++) l = t - (MAP.offshore(S.c * (l + S.at) - S.s * q, S.s * (l + S.at) + S.c * q) - l);
        return [S.c * (l + S.at) - S.s * q, S.s * (l + S.at) + S.c * q];
      };
    let n = 0;
    for (let q = -H * 1.5; q < H * 1.5; q += 5) {
      const row = [-11, -8, -5.5, -3.5, E].map(t => at(t, q));
      if (row.some(p => Math.max(Math.abs(p[0]), Math.abs(p[1])) > H - 6)) {
        n = 0;
        continue;
      }
      const e = row[4],
        h = row.map((p, i) => Math.max(top, groundH(p[0], p[1]) + 0.05) - (i ? 0 : 0.16)),
        k = pos.length / 3,
        w = wall.length / 3;
      row.forEach((p, i) => pos.push(p[0], h[i], p[1]));
      const out = (o, y) => wall.push(e[0] + S.c * o, y, e[1] + S.s * o);
      out(-0.75, h[4] - 0.1);
      out(-0.75, h[4] + 0.16);
      out(0.12, h[4] + 0.16);
      out(0.12, h[4] - 0.3);
      out(0, h[4] - 0.3);
      out(0, S.y - 5);
      if (n) {
        for (let i = 0; i < 4; i++) {
          const a = k - 5 + i;
          idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6);
        }
        for (let i = 0; i < 5; i++) {
          const a = w - 6 + i;
          wi.push(a, a + 6, a + 1, a + 1, a + 6, a + 7);
        }
      }
      if (++n % 3 === 0) boll.push([e[0] - S.c * 1.3, h[4], e[1] - S.s * 1.3]);
    }
    const mesh = (p, i, mat, flat) => {
      let g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setIndex(i);
      if (flat) g = g.toNonIndexed();
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = m.castShadow = true;
      scene.add(m);
    };
    const { texture, positionWorld: w, vec2, float, fract, floor, normalWorld, step, mix } = THREE.TSL,
      one = x => float(1).sub(x),
      m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }),
      u = w.z.mul(S.c).sub(w.x.mul(S.s)),
      r = floor(w.y.sub(S.y).div(0.62)),
      v = u.div(1.5).add(r.mul(0.5));
    m.colorNode = col3(MAP.B.pal.rock).mul(
      mix(
        texture(TEX.noise, vec2(u, w.y).div(6))
          .r.mul(0.35)
          .add(0.62)
          .mul(
            texture(TEX.noise, vec2(floor(v).mul(0.13), r.mul(0.21)))
              .r.mul(0.5)
              .add(0.72)
          )
          .mul(
            one(
              aaLine(fract(v).sub(0.5).mul(1.5), 0.04)
                .max(aaLine(fract(w.y.sub(S.y).div(0.62)).sub(0.5).mul(0.62), 0.04))
                .mul(0.4)
            )
          )
          .mul(THREE.TSL.smoothstep(-0.2, 0.9, w.y.sub(S.y)).mul(0.55).add(0.45)),
        one(aaLine(fract(u.div(2.5)).sub(0.5).mul(2.5), 0.03).mul(0.4)).mul(1.08),
        step(0.5, normalWorld.y)
      )
    );
    if (idx.length) {
      mesh(pos, idx, TERRAIN.mat);
      mesh(wall, wi, m, true);
      this.many(
        scene,
        new THREE.CylinderGeometry(0.26, 0.2, 0.7, 10),
        new THREE.MeshLambertNodeMaterial({ color: 0x4a5056 }),
        boll,
        p => [p[0], p[1] + 0.35, p[2], 0, 1, 1, 1]
      );
    }
  },
  /* two arms of rock, a light at the end of each */
  mole(scene) {
    const S = MAP.sea,
      { texture, positionWorld, vec2 } = THREE.TSL,
      mat = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }),
      w = positionWorld;
    mat.colorNode = col3(MAP.B.pal.rock).mul(
      texture(TEX.noise, vec2(w.x.add(w.y), w.z.sub(w.y)).div(9))
        .r.mul(0.9)
        .add(0.45)
    );
    this.ends = [];
    for (const A of MAP.mole) {
      const pos = [],
        idx = [],
        n = A.length;
      A.forEach((p, i) => {
        const a = A[Math.max(0, i - 1)],
          b = A[Math.min(n - 1, i + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]),
          nx = -(b[1] - a[1]) / l,
          nz = (b[0] - a[0]) / l;
        for (const [o, y] of [
          [-12, -6],
          [-4, 2.6],
          [4, 2.6],
          [12, -6],
        ]) {
          const j = (hash2(i, o, 5) - 0.5) * 1.6;
          pos.push(p[0] + nx * (o + j), S.y + y + j * 0.5, p[1] + nz * (o + j));
        }
        if (i)
          for (let c = 0; c < 3; c++) {
            const u = (i - 1) * 4 + c;
            idx.push(u, u + 1, u + 4, u + 1, u + 5, u + 4);
          }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      const f = g.toNonIndexed();
      f.computeVertexNormals();
      const m = new THREE.Mesh(f, mat);
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
      const e = A[n - 1];
      this.ends.push([e[0], S.y + 2.4, e[1]]);
    }
    this.ends.forEach((e, i) => {
      // a tower, its gallery and lantern
      const c = col3(i ? 0x2f8a52 : 0xc0392b),
        { positionGeometry, step, fract, mix } = THREE.TSL,
        t = new THREE.MeshLambertNodeMaterial(),
        tip = new THREE.MeshLambertNodeMaterial();
      t.colorNode = mix(col3(0xf2efe8), c, step(0.5, fract(positionGeometry.y.div(4.4))));
      tip.colorNode = c;
      const part = (r0, r1, h, y, m, n = 18) => {
        const g = new THREE.CylinderGeometry(r1, r0, h, n);
        g.translate(0, y + h / 2, 0);
        const o = new THREE.Mesh(g, m);
        o.position.set(...e);
        o.castShadow = o.receiveShadow = true;
        scene.add(o);
      };
      part(2.6, 2.4, 0.8, 0, t);
      part(1.7, 1.1, 8.8, 0.8, t);
      part(1.7, 1.7, 0.25, 9.6, tip);
      part(0.75, 0.75, 1.5, 9.85, t, 10);
      part(1.05, 0.1, 0.9, 11.35, tip);
      e[1] += 11;
    });
  },
};
