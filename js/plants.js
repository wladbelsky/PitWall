'use strict';
/* ===== Plants: every species in three or four grains of detail (near: cards of leaves; clumps; a ball; far: a few faces) =====
   A crowned tree is a crown of radius 1 stretched to w × h, `up` m of extra trunk under it (before the tree's own size).
   Attribute `leaf`: 1 foliage (textured), 0.5 foliage with no holes in it, 0 plain, -1 bark (its colour is its own, not the crown's). A new species: a row in PLANTS.                           */
const PLANTS = {
  oak: { w: 1, h: 1, up: 0, size: [3.0, 5.6] },
  birch: { w: 0.62, h: 1.2, up: 0.45, bark: [0.55, 0.55, 0.51], size: [2.7, 4.3] },
  olive: { w: 1.05, h: 0.74, up: -0.15, size: [1.9, 3.1] },
  umbrella: { w: 1.3, h: 0.4, up: 1.9, size: [2.6, 3.7], tint: 'alt' },
  cypress: { w: 0.3, h: 1.9, up: -0.1, size: [2.2, 3.4], tint: 'alt' },
  bush: { w: 1, h: 0.8, bush: true, size: [0.9, 1.9] },
  shrub: { w: 1.1, h: 0.62, bush: true, size: [0.6, 1.3] },
  fir: { kind: 'fir', size: [1.7, 3.3], tint: 'alt' },
  palm: { kind: 'palm', size: [2.2, 3.4], tint: 'alt' },
  cactus: { kind: 'cactus', size: [1.3, 2.6] },
};
const PLANT = {
  made: {},
  /* { geo: [near, middle, far], mat: [name, name, name], size, tint } */
  get(name) {
    if (this.made[name]) return this.made[name];
    const S = PLANTS[name],
      k = S.kind;
    const [geo, mat] =
      k === 'fir'
        ? [
            [this.firCards(), this.fir(6, 3), this.fir(4, 2)],
            ['branch', 'flat', 'flat'],
          ]
        : k === 'palm'
          ? [
              [this.palm(20, true), this.palm(11, false), this.palm(6, false)],
              ['frond', 'flat', 'flat'],
            ]
          : k === 'cactus'
            ? [
                [this.cactus(8), this.cactus(5), this.cactus(3)],
                ['plain', 'plain', 'plain'],
              ]
            : [
                [this.cards(S), this.crown(S, 1), this.crown(S, 0.5), this.crown(S, 0)],
                ['card', 'leaf', 'plain', 'plain'],
              ];
    return (this.made[name] = { geo, mat, size: S.size, tint: S.tint || null });
  },
  /* ---- a geometry being put together ---- */
  open() {
    return { pos: [], nor: [], col: [], leaf: [], uv: [] };
  },
  close(b) {
    const g = new THREE.BufferGeometry();
    for (const [k, a, n] of [
      ['position', b.pos, 3],
      ['normal', b.nor, 3],
      ['color', b.col, 3],
      ['leaf', b.leaf, 1],
      ['uv', b.uv, 2],
    ])
      g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    return g;
  },
  v(b, p, n, k, leaf, u = 0, w = 0) {
    b.pos.push(...p);
    b.nor.push(...n);
    b.col.push(...(k.length ? k : [k, k, k]));
    b.leaf.push(leaf);
    b.uv.push(u, w);
  },
  tube(b, x0, y0, z0, x1, y1, z1, r0, r1, sides, k, leaf = -1) {
    // a length of trunk between two points
    const d = new V3(x1 - x0, y1 - y0, z1 - z0).normalize(),
      u = new V3().crossVectors(d, Math.abs(d.y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0)).normalize(),
      w = new V3().crossVectors(d, u),
      at = (i, t) => {
        const a = (i / sides) * TAU,
          n = [
            u.x * Math.cos(a) + w.x * Math.sin(a),
            u.y * Math.cos(a) + w.y * Math.sin(a),
            u.z * Math.cos(a) + w.z * Math.sin(a),
          ],
          r = t ? r1 : r0;
        return [[(t ? x1 : x0) + n[0] * r, (t ? y1 : y0) + n[1] * r, (t ? z1 : z0) + n[2] * r], n];
      };
    for (let i = 0; i < sides; i++)
      for (const [a, t] of [
        [i, 0],
        [i, 1],
        [i + 1, 0],
        [i + 1, 0],
        [i, 1],
        [i + 1, 1],
      ]) {
        const [p, n] = at(a, t);
        this.v(b, p, n, k, leaf);
      }
  },
  quad(b, o, u, w, n, k0, k1) {
    for (const [a, t] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 0],
      [1, 1],
      [-1, 1],
    ])
      this.v(
        b,
        [o.x + u.x * a + w.x * t, o.y + u.y * a + w.y * t, o.z + u.z * a + w.z * t],
        [n.x, n.y, n.z],
        lerp(k0, k1, t),
        1,
        (a + 1) / 2,
        t
      );
  },
  mid: S => (S.bush ? 0.45 * S.h : 0.25 + S.h + S.up), // the height of the crown's middle
  /* balls of leaves; each one's normals lean to the whole crown's round */
  blob(b, S, det, c, R, amp, bend, leaf, dim = 1) {
    const g = new THREE.IcosahedronGeometry(1, det),
      p = g.attributes.position,
      cy = this.mid(S),
      P = [],
      Q = [],
      n = new V3(),
      r = new V3();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        w = (1 + gnoise(x * 1.7 + c[0] * 3 + y, z * 1.7 + y * 2.3 + c[2] * 3 + 5, 7) * amp) * R,
        X = c[0] + x * w,
        Y = c[1] + y * w,
        Z = c[2] + z * w;
      P.push([X, Y, Z]);
      r.set(X, Y, Z).normalize();
      n.set(x, y, z).lerp(r, bend).normalize();
      n.set(n.x / S.w, n.y / S.h, n.z / S.w).normalize();
      const d = clamp(Math.hypot(X, Y, Z), 0, 1.05) / 1.05;
      Q.push([[n.x, n.y, n.z], lerp(0.5, 1.12, clamp((Y + 0.85) / 1.7, 0, 1)) * lerp(0.6, 1, d * d) * dim]);
    }
    for (let t = 0; t < p.count; t += 3) {
      const [a, e, f] = [P[t], P[t + 1], P[t + 2]],
        ny = (e[2] - a[2]) * (f[0] - a[0]) - (e[0] - a[0]) * (f[2] - a[2]);
      if (ny < 0 && (a[1] + e[1] + f[1]) / 3 < -0.62) continue;
      const m = [0, 1, 2].map(i => (a[i] + e[i] + f[i]) / 3),
        u = new V3(e[0] - a[0], e[1] - a[1], e[2] - a[2]).normalize(),
        w = new V3(...m).normalize().cross(u).normalize();
      for (let i = t; i < t + 3; i++) {
        const q = r.set(P[i][0] - m[0], P[i][1] - m[1], P[i][2] - m[2]);
        this.v(
          b,
          [P[i][0] * S.w, P[i][1] * S.h + cy, P[i][2] * S.w],
          Q[i][0],
          Q[i][1],
          leaf,
          0.5 + q.dot(u) * 0.8,
          0.5 + q.dot(w) * 0.8
        );
      }
    } // what looks down from the crown's underside is never seen
    g.dispose();
  },
  trunk(b, S, sides) {
    if (!S.bush)
      this.tube(b, 0, 0, 0, 0, this.mid(S) - S.h * 0.3, 0, 0.1, 0.055, sides, S.bark || [0.125, 0.092, 0.064]);
  },
  crown(S, det) {
    const b = this.open();
    if (det < 1) {
      this.blob(b, S, det ? 1 : 0, [0, 0, 0], 1.04, det ? 0.24 : 0.1, 0, 1);
      if (S.up > 1) this.trunk(b, S, 3);
    } // a crown high up would float
    else {
      const rng = mulberry32(310 + Math.round(S.w * 100)),
        m = S.w < 0.5 ? 3 : 5;
      for (let i = 0; i < m; i++) {
        const a = (i / (m - 1)) * TAU + rng(),
          top = i === m - 1;
        this.blob(
          b,
          S,
          0,
          S.w < 0.5
            ? [0, lerp(-0.5, 0.5, i / (m - 1)), 0]
            : top
              ? [0, 0.42, 0]
              : [Math.cos(a) * 0.42, lerp(-0.2, 0.12, rng()), Math.sin(a) * 0.42],
          top ? 0.62 : lerp(0.56, 0.7, rng()),
          0.3,
          0.6,
          1
        );
      }
      this.trunk(b, S, 3);
    }
    return this.close(b);
  },
  /* near: a dark core and cards of leaves all over it, lit as one round crown */
  cards(S) {
    const b = this.open(),
      rng = mulberry32(71 + Math.round(S.w * 100)),
      n = new V3(),
      c = new V3(),
      U1 = new V3(),
      V1 = new V3(),
      cy = this.mid(S),
      sz = clamp(Math.sqrt(Math.min(S.w, S.h * 1.2)), 0.45, 1.15),
      m = S.bush ? 34 : Math.round(62 * clamp(S.h / S.w, 0.8, 1.5));
    this.blob(b, S, 1, [0, 0, 0], 0.76, 0.2, 0.3, 0.5, 0.8);
    this.trunk(b, S, 6);
    for (let i = 0; i < m; i++) {
      // spread evenly over the ball, pushed in and out
      const y = 1 - (1.78 * (i + 0.5)) / m,
        a = i * 2.39996 + rng() * 0.5,
        r = Math.sqrt(1 - y * y),
        D = lerp(0.72, 0.98, rng()),
        lump =
          1 +
          gnoise(Math.cos(a) * r * 1.5 + 4.2, Math.sin(a) * r * 1.5 + y * 1.3, 8) *
            (S.w < 0.5 ? 0.15 : S.h < 0.6 && !S.bush ? 0.2 : 0.28),
        s = lerp(0.36, 0.52, rng()) * sz * (S.bush ? 1.15 : 1),
        roll = rng() * TAU;
      n.set(Math.cos(a) * r, y, Math.sin(a) * r);
      c.set(n.x * D * lump * S.w, n.y * D * 0.95 * lump * S.h + cy, n.z * D * lump * S.w);
      U1.set(rng() - 0.5, rng() - 0.5, rng() - 0.5)
        .addScaledVector(n, 1.1)
        .normalize();
      V1.crossVectors(U1, Math.abs(U1.y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0)).normalize();
      const W = new V3().crossVectors(U1, V1),
        A = V1.clone()
          .multiplyScalar(Math.cos(roll) * s)
          .addScaledVector(W, Math.sin(roll) * s),
        B = W.multiplyScalar(Math.cos(roll) * s * 2).addScaledVector(V1, -Math.sin(roll) * s * 2);
      c.addScaledVector(B, -0.5);
      const k = lerp(0.55, 1.12, clamp(y * 0.5 + 0.55, 0, 1)) * lerp(0.75, 1.05, (D - 0.72) / 0.26);
      this.quad(b, c, A, B, U1.set(n.x / S.w, (n.y / S.h) * 0.9 + 0.25, n.z / S.w).normalize(), k, k);
    }
    return this.close(b);
  },
  /* a fir: skirts of branches, jagged at the rim, darker inside; near: branches on cards, drooping */
  fir(sides, tiers) {
    const b = this.open(),
      rng = mulberry32(40 + sides),
      n = new V3(),
      put = (p, k) => {
        n.set(p[0], 0.55 * Math.hypot(p[0], p[2]) + 0.12, p[2]).normalize();
        this.v(b, p, [n.x, n.y, n.z], k, 1);
      };
    for (let t = 0; t < tiers; t++) {
      const u = t / tiers,
        y0 = lerp(0.55, 3.0, u),
        R = lerp(1.06, 0.4, u),
        h = lerp(1.75, 1.2, u) * (tiers < 3 ? 1.5 : 1),
        a0 = rng() * TAU,
        m = sides * 2,
        ring = [];
      for (let i = 0; i < m; i++) {
        const a = a0 + (i / m) * TAU,
          r = R * (i % 2 ? 0.74 : 1) * lerp(0.9, 1.1, rng());
        ring.push([Math.cos(a) * r, y0 - (i % 2 ? -0.08 : 0.16), Math.sin(a) * r]);
      }
      for (let i = 0; i < m; i++) {
        put([0, y0 + h, 0], 0.74);
        put(ring[(i + 1) % m], i % 2 ? 1.1 : 0.82);
        put(ring[i], i % 2 ? 0.82 : 1.1);
      }
    }
    if (sides > 4) this.tube(b, 0, 0, 0, 0, 0.9, 0, 0.12, 0.08, 4, [0.085, 0.066, 0.05]);
    return this.close(b);
  },
  firCards() {
    const b = this.open(),
      rng = mulberry32(70),
      n = new V3(),
      tiers = 13;
    for (let t = 0; t < tiers; t++) {
      const u = t / (tiers - 1),
        y = lerp(0.62, 3.8, u ** 0.9),
        R = lerp(1.12, 0.36, u ** 0.85),
        m = Math.round(lerp(8, 5, u)),
        a0 = rng() * TAU;
      for (let i = 0; i < m; i++) {
        const a = a0 + (i / m) * TAU + (rng() - 0.5) * 0.3,
          r = R * lerp(0.85, 1.12, rng());
        n.set(Math.cos(a), 0.75, Math.sin(a)).normalize();
        this.quad(
          b,
          new V3(0, y + r * 0.2, 0),
          new V3(-Math.sin(a), (rng() - 0.5) * 0.9, Math.cos(a)).normalize().multiplyScalar(r * 0.56),
          new V3(Math.cos(a) * r, -r * lerp(0.34, 0.55, rng()) * (1 + u * 0.7), Math.sin(a) * r),
          n,
          0.5,
          1.15
        );
      }
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      this.quad(
        b,
        new V3(0, 3.3, 0),
        new V3(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2),
        new V3(0, 1.05, 0),
        n.set(0, 1, 0),
        0.8,
        1.1
      );
    }
    this.tube(b, 0, 0, 0, 0, 2.9, 0, 0.11, 0.035, 6, [0.085, 0.066, 0.05]);
    return this.close(b);
  },
  /* a palm: a leaning, ringed trunk; fronds that rise, arch over and hang, folded along the rib */
  palm(m, card) {
    const b = this.open(),
      rng = mulberry32(90),
      K = card ? 7 : 2,
      bend = t => [0.42 * t * t, 3.1 * t, 0.1 * t],
      k = [0.2, 0.145, 0.095],
      top = new V3(...bend(1)),
      n = new V3();
    for (let i = 0; i < K; i++) {
      const p = bend(i / K),
        q = bend((i + 1) / K),
        r = t => lerp(0.115, 0.07, t) * (t === 0 ? 1.35 : 1);
      this.tube(
        b,
        ...p,
        ...q,
        r(i / K) * (card ? 1.1 : 1),
        r((i + 1) / K) * 0.94,
        card ? 8 : 3,
        i % 2 ? k : k.map(v => v * 0.82)
      );
    }
    if (card) this.tube(b, top.x - 0.02, 2.82, top.z, top.x, 3.16, top.z, 0.085, 0.13, 8, [0.17, 0.11, 0.05]);
    for (let i = 0; i < m; i++) {
      const a = i * 2.39996 + rng() * 0.3,
        L = lerp(1.05, 1.3, rng()),
        e0 = lerp(1.25, -0.25, (i + 0.5) / m),
        c = Math.cos(a),
        s = Math.sin(a),
        S = card ? 5 : 2,
        w = card ? 0.27 : m > 6 ? 0.2 : 0.34,
        rib = [[top.x, top.y, top.z]];
      for (let j = 0; j < S; j++) {
        const t = (j + 0.5) / S,
          e = e0 - t * (1.25 + Math.max(0, e0) * 0.55),
          l = L / S,
          q = rib[j];
        rib.push([q[0] + c * Math.cos(e) * l, q[1] + Math.sin(e) * l, q[2] + s * Math.cos(e) * l]);
      }
      n.set(c * 0.55, 1, s * 0.55).normalize();
      const kt = lerp(1.15, 0.72, i / m),
        edge = (j, g) => {
          const t = j / S,
            q = rib[j],
            d = card ? w : w * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.12));
          return [q[0] - s * g * d, q[1] - d * 0.42, q[2] + c * g * d];
        };
      for (let j = 0; j < S; j++)
        for (const g of [1, -1]) {
          const u = (g + 1) / 2,
            q = [
              [rib[j], 0.5, j / S],
              [edge(j, g), u, j / S],
              [edge(j + 1, g), u, (j + 1) / S],
              [rib[j + 1], 0.5, (j + 1) / S],
            ];
          for (const v of [0, 1, 2, 0, 2, 3])
            this.v(
              b,
              q[v][0],
              [n.x - s * g * 0.25, n.y, n.z + c * g * 0.25],
              kt * lerp(0.75, 1.08, q[v][2]),
              1,
              q[v][1],
              q[v][2]
            );
        }
    }
    return this.close(b);
  },
  cactus(sides) {
    const b = this.open(),
      k = 1;
    this.tube(b, 0, 0, 0, 0, 2.3, 0, 0.17, 0.15, sides, k, 0);
    this.tube(b, 0, 2.3, 0, 0, 2.45, 0, 0.15, 0.03, sides, k, 0);
    if (sides > 3)
      for (const [s, y, h] of [
        [1, 1.05, 0.95],
        [-1, 1.35, 0.6],
      ]) {
        this.tube(b, 0, y, 0, s * 0.5, y + 0.08, 0.06, 0.1, 0.11, sides, k, 0);
        this.tube(b, s * 0.5, y, 0.06, s * 0.5, y + h, 0.06, 0.12, 0.09, sides, k, 0);
      }
    return this.close(b);
  },
  /* ---- their materials, shared by all ---- */
  mats: null,
  materials() {
    if (this.mats) return this.mats;
    const {
        texture,
        positionWorld,
        normalWorld,
        attribute,
        vec3,
        vec4,
        float,
        mix,
        abs,
        Fn,
        sin,
        positionLocal,
        positionGeometry,
        uv,
        normalView,
        faceDirection,
        positionView,
        smoothstep: ss,
        step,
        varyingProperty,
      } = THREE.TSL,
      at = attribute('leaf', 'float'),
      lf = at.max(0),
      own = c => mix(c, vec3(1).div(varyingProperty('vec3', 'vInstanceColor').max(0.004)), step(at, -0.5)); // bark: the crown's colour taken off again
    const sway = () => {
      const a = U.T.mul(1.3).add(positionLocal.x.mul(0.11)).add(positionLocal.z.mul(0.07)),
        k = positionGeometry.y.max(0).mul(U.wind.mul(0.035));
      return positionLocal.add(vec3(sin(a).mul(k), 0, sin(a.mul(0.83).add(1)).mul(k)));
    };
    const leafAt = k =>
      Fn(() => {
        const w = abs(normalWorld).pow(3).toVar();
        w.divAssign(w.x.add(w.y).add(w.z));
        const p = positionWorld.mul(k);
        return texture(TEX.leaf, p.zy)
          .mul(w.x)
          .add(texture(TEX.leaf, p.xz).mul(w.y))
          .add(texture(TEX.leaf, p.xy).mul(w.z));
      })();
    const M = o => new THREE.MeshLambertNodeMaterial(Object.assign({ vertexColors: true }, o)),
      leaf = M(),
      flat = M({ side: THREE.DoubleSide }),
      plain = M();
    const l = leafAt(0.15),
      v = l.r.mul(0.6).add(l.g.mul(0.4));
    leaf.colorNode = own(
      mix(
        vec3(1),
        vec3(mix(float(0.2), float(1.5), v)).mul(mix(vec3(1.08, 0.97, 0.86), vec3(0.92, 1.04, 1.04), l.b)),
        lf
      )
    );
    flat.colorNode = plain.colorNode = own(vec3(1));
    leaf.positionNode = sway();
    flat.positionNode = sway();
    const card = t => {
      const m = M({ side: THREE.DoubleSide, alphaTest: 0.42 }),
        x = texture(t, uv()),
        fn = positionView.dFdx().cross(positionView.dFdy()).normalize(),
        face = ss(0.08, 0.3, abs(fn.dot(positionView.normalize())));
      m.colorNode = vec4(
        own(mix(vec3(1), vec3(x.r.mul(1.35).add(0.12)), step(0.25, lf))),
        mix(float(1), x.a.mul(face), step(0.75, lf))
      );
      m.normalNode = normalView.mul(faceDirection);
      m.positionNode = sway();
      return m;
    }; // a card is lit by the crown's round whichever side of it is seen, and gone when seen edge-on
    return (this.mats = { leaf, flat, plain, card: card(TEX.card), branch: card(TEX.branch), frond: card(TEX.frond) });
  },
};
