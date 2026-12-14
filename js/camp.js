'use strict';
/* ===== The fans' campsites (the user, 2026-12-10): in a race of CAMP.MINS and more, on the fields beside the track (MAP.camps, js/venue.js
   `camping`). Pitches in rows, two back to back and a lane between their fronts, the first row facing the track: a car, a camper van (now and
   then its awning out) or a caravan at the back, tents before it (domes, tunnels, a cabin tent), a gazebo over a table (some with a string of
   bulbs), a flag on a pole, a fire in a ring of stones with people sat round it — lit at night: its flames, a glow (LIGHTS.glow), a warm pool on
   the ground (LIGHTS.map). Every model is made once and laid on the slope where it stands (`paste`): a site is one mesh near and a coarse one
   far (TERRAIN.veg), its people the stands' crowd, the flames one instanced mesh. ===== */
const CAMP = {
  MINS: 360,
  PAINT: [0xe8eaec, 0xe8eaec, 0xb4b8bc, 0x2a2d31, 0x6a7078, 0x8a1f24, 0x1f3f78, 0x3a5a4a, 0xc8b890, 0x2f6b9a],
  HOME: [0xf4f2ec, 0xf4f2ec, 0xece4d2, 0xdfe3e6, 0xe9e0c8],
  TENT: [0xff7a1a, 0x2f9be0, 0x7fb02a, 0xc8201c, 0xf0b21a, 0x3a6a5a, 0x6a4a8a, 0x8a9a5a, 0xd8d2c4, 0x2a5a9a],
  CLOTH: [0xf4f4f4, 0xf4f4f4, 0xd8342c, 0x2f6fd0, 0x2f9a4a, 0xf2c230, 0x30343a],
  FLAG: [0xd8342c, 0x1f4fa8, 0xf2c230, 0x2f9a4a, 0xf4f4f4, 0x16181c, 0xff7a1a, 0x7a3cc8],
  BULB: [0xff5a3c, 0xffd23f, 0x5ad16a, 0x4aa8ff, 0xfff0d0],
  fires: [],
  root: null,
  P: null,
  mat: null,
  N: new V3(),
  X: new V3(),
  Z: new V3(),
  build(scene) {
    this.fires = [];
    this.root = null;
    const L = MAP.camps || [];
    if (!L.length) return;
    const g = (this.root = new THREE.Group()),
      rng = mulberry32(MAP.s ^ 0xc4a7);
    scene.add(g);
    for (const C of L) this.site(g, C, rng, groundH, false);
    this.flames(g);
  },
  /* one site: its pitches, laid out in its frame (u along the track, v away from it, 0 the edge nearest the track) */
  site(root, C, rng, G, show) {
    const P = this.parts(),
      near = KIT.open(),
      far = KIT.open(),
      sit = [],
      stand = [],
      a0 = Math.atan2(C.uz, C.ux),
      pick = A => A[Math.floor(rng() * A.length)],
      at = (u, v) => [C.x + C.ux * u + C.vx * v, C.z + C.uz * u + C.vz * v];
    const put = (u, v, a, nm, fm, tint) => {
      const [x, z] = at(u, v);
      this.paste(near, P[nm], x, z, a, tint, G);
      if (fm) this.paste(far, P[fm], x, z, a, tint, G);
    };
    const man = (L, u, v, lx, lz) => {
      const [x, z] = at(u, v);
      L.push([x, z, Math.atan2(-lx, -lz), G(x, z)]);
    };
    for (let v = 5, row = 0; v < C.D - 4; v += row % 2 ? 14 : 10, row++) {
      const f = row % 2 ? 1 : -1,
        fx = C.vx * f,
        fz = C.vz * f,
        front = Math.atan2(fz, fx),
        side = Math.atan2(-fx, fz); // which way the pitch's front looks; a vehicle's right side to it
      for (let u = -C.L / 2 + 5.5; u < C.L / 2 - 5; u += 10.5) {
        if (rng() > C.full) continue;
        const ju = (rng() - 0.5) * 2,
          back = v - f * (3 + (rng() - 0.5) * 0.8),
          k = rng(),
          flip = rng() < 0.5 ? Math.PI : 0,
          tw = (rng() - 0.5) * 0.16;
        if (k < 0.42) put(u + ju, back, side + flip + tw, 'carN', 'carF', pick(this.PAINT));
        else if (k < 0.74) {
          put(u + ju, back, side + tw, 'van', 'vanF', pick(this.HOME));
          if (rng() < 0.4) put(u + ju, back, side + tw, 'awning', null, pick(this.CLOTH));
        } else put(u + ju, back, side + tw, 'caravan', 'caravanF', pick(this.HOME));
        const tent = (du, dv) => {
          const t = rng(),
            uu = u + du + (rng() - 0.5) * 0.8,
            vv = v + f * dv;
          if (t < 0.55) put(uu, vv, front + (rng() - 0.5) * 0.7, 'dome', 'domeF', pick(this.TENT));
          else if (t < 0.82) put(uu, vv, a0 + (rng() < 0.5 ? 0 : Math.PI), 'tunnel', 'tunnelF', pick(this.TENT));
          else put(uu, vv, front + (rng() - 0.5) * 0.3, 'cabin', 'cabinF', pick(this.TENT));
        };
        tent(-2.7, 1.5);
        const b = rng();
        if (b < 0.26) {
          // a gazebo over a table, people under it
          const uu = u + 2.6,
            vv = v + f * 1.6,
            a = front + (rng() - 0.5) * 0.3;
          put(uu, vv, a, 'gazebo', 'gazeboF', pick(this.CLOTH));
          put(uu, vv, a, 'legs');
          if (rng() < 0.45) put(uu, vv, a, 'bulbs', 'bulbs');
          for (let n = 1 + Math.floor(rng() * 3), i = 0; i < n; i++) {
            const e = (i / n + rng() * 0.2) * TAU;
            man(
              stand,
              uu + Math.cos(e) * 1.2,
              vv + Math.sin(e) * 1.2,
              -Math.cos(e) * C.ux - Math.sin(e) * C.vx,
              -Math.cos(e) * C.uz - Math.sin(e) * C.vz
            );
          }
        } else if (b < 0.66) {
          // a fire, people round it
          const uu = u + 2.5,
            vv = v + f * 2,
            [x, z] = at(uu, vv);
          put(uu, vv, rng() * TAU, 'ring');
          this.fires.push([x, G(x, z), z]);
          for (let n = 2 + Math.floor(rng() * 3), i = 0, e0 = rng() * TAU; i < n; i++) {
            const e = e0 + ((i + (rng() - 0.5) * 0.4) / n) * TAU,
              du = Math.cos(e),
              dv = Math.sin(e);
            man(sit, uu + du * 1.35, vv + dv * 1.35, -du * C.ux - dv * C.vx, -du * C.uz - dv * C.vz);
          }
        } else if (b < 0.86) tent(2.6, 1.5);
        if (rng() < 0.22) {
          const pu = u - 4.7,
            pv = v - f * 4.6,
            a = rng() * TAU,
            c = Math.floor(rng() * this.FLAG.length),
            d = (c + 1 + Math.floor(rng() * (this.FLAG.length - 1))) % this.FLAG.length;
          put(pu, pv, a, 'pole');
          put(pu, pv, a, 'flag', null, this.FLAG[c]);
          put(pu, pv, a, 'band', null, this.FLAG[d]);
        }
        if (rng() < 0.45) {
          const e = rng() * TAU;
          man(stand, u + (rng() - 0.5) * 2, v + f * (0.2 + rng()), Math.cos(e), Math.sin(e));
        }
      }
    }
    const c = new V3(
        C.x + (C.vx * C.D) / 2,
        G(C.x + (C.vx * C.D) / 2, C.z + (C.vz * C.D) / 2) + 1.5,
        C.z + (C.vz * C.D) / 2
      ),
      R = Math.hypot(C.L, C.D) / 2 + 6,
      lod = [near, far].map((b, i) => {
        if (!b.pos.length || (show && i)) return null;
        const m = new THREE.Mesh(KIT.geo(b), KIT.mat());
        m.castShadow = i === 0 && !CFG.low;
        m.receiveShadow = true;
        m.visible = !!show;
        root.add(m);
        return m;
      });
    if (!show) TERRAIN.veg.push({ c, r: R * 0.6, lod: [lod[0], lod[1], null], k: 2.4 }); // near within ~550 m, coarse to ~1500 (a 30° lens)
    this.crowd(root, sit, [STANDS.man(), STANDS.man2()], rng, show, 0.4);
    this.crowd(root, stand, [this.stander()], rng, show, 0.9);
  },
  /* a model made once (local: x forward, y up, z to its right) laid at x, z turned by a, on the slope there; its white taken to the tint */
  paste(b, T, x, z, a, tint, G, lift = 0.02) {
    const y = G(x, z) + lift,
      e = 1.6,
      N = this.N.set(G(x - e, z) - G(x + e, z), 2 * e, G(x, z - e) - G(x, z + e)).normalize(),
      X = this.X.set(Math.cos(a), 0, Math.sin(a));
    X.addScaledVector(N, -X.dot(N)).normalize();
    const Z = this.Z.crossVectors(X, N),
      k = tint === undefined ? null : KIT.c(tint),
      { pos, nor, col, kit } = T;
    for (let i = 0; i < pos.length; i += 3) {
      const u = pos[i],
        h = pos[i + 1],
        v = pos[i + 2],
        p = nor[i],
        q = nor[i + 1],
        r = nor[i + 2];
      b.pos.push(x + X.x * u + N.x * h + Z.x * v, y + X.y * u + N.y * h + Z.y * v, z + X.z * u + N.z * h + Z.z * v);
      b.nor.push(X.x * p + N.x * q + Z.x * r, X.y * p + N.y * q + Z.y * r, X.z * p + N.z * q + Z.z * r);
      if (k) b.col.push(col[i] * k[0], col[i + 1] * k[1], col[i + 2] * k[2]);
      else b.col.push(col[i], col[i + 1], col[i + 2]);
    }
    for (let i = 0; i < kit.length; i++) b.kit.push(kit[i]);
  },
  /* the people: sat round the fires (the stands' seated figure) and standing about, coloured as the crowd; not drawn far off */
  crowd(root, L, geo, rng, show, vk) {
    if (!L.length) return;
    const C = new THREE.Color(),
      hue = [],
      face = [];
    for (let i = 0; i < L.length; i++) {
      hue.push(...C.setHex(CLOTHES[Math.floor(rng() * CLOTHES.length)]).toArray());
      face.push(...C.setHex(SKIN[Math.floor(rng() * SKIN.length)]).toArray());
    }
    const H = new THREE.InstancedBufferAttribute(new Float32Array(hue), 3),
      F = new THREE.InstancedBufferAttribute(new Float32Array(face), 3),
      mat = this.mat || (this.mat = STANDS.manMat(true)),
      M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new V3(0, 1, 0),
      P = new V3(),
      S = new V3(),
      c = new V3();
    const lod = geo.map(g0 => {
      if (!g0) return null;
      const g = new THREE.BufferGeometry();
      for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]);
      g.setAttribute('hue', H);
      g.setAttribute('face', F);
      return new THREE.InstancedMesh(g, mat, L.length);
    });
    L.forEach(([x, z, a, y], i) => {
      const s = lerp(0.9, 1.08, rng());
      q.setFromAxisAngle(up, a);
      M.compose(P.set(x, y, z), q, S.set(s, s, s));
      for (const im of lod) if (im) im.setMatrixAt(i, M);
      c.add(P);
    });
    c.divideScalar(L.length);
    let R = 0;
    for (const [x, z] of L) R = Math.max(R, Math.hypot(x - c.x, z - c.z));
    R += 3;
    for (const im of lod)
      if (im) {
        im.boundingSphere = new THREE.Sphere(c, R);
        im.receiveShadow = true;
        im.visible = !!show && im === lod[0];
        root.add(im);
      }
    if (!show) TERRAIN.veg.push({ c, r: R * 0.6, lod: [...lod, null], k: vk });
  },
  stander() {
    if (this.sg) return this.sg;
    KIT.open();
    KIT.at = (u, h, v) => [u, h, v];
    STANDS.person(0, 0, 0, 0xffffff, 0xffffff, true);
    return (this.sg = KIT.geo());
  },
  /* the fires' flames: tongues crossed in pairs, shown as it gets dark (grown from nothing), flickering, bright enough to bloom. Instancing is
     done before positionNode, so the instances only move (loc: where a vertex is in the flame) and each fire's turn and size are the shader's */
  flames(root) {
    if (!this.fires.length) return;
    const pos = [];
    for (let j = 0; j < 5; j++) {
      const e = j * 1.26,
        cx = Math.cos(e) * (j ? 0.15 : 0),
        cz = Math.sin(e) * (j ? 0.15 : 0),
        h = j ? lerp(0.45, 0.75, (j * 0.37) % 1) : 0.95,
        w = j ? 0.2 : 0.3;
      for (const t of [e, e + Math.PI / 2]) {
        const dx = Math.cos(t) * w,
          dz = Math.sin(t) * w;
        pos.push(cx - dx, 0, cz - dz, cx + dx, 0, cz + dz, cx * 1.3, h, cz * 1.3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('loc', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const { vec3, sin, cos, attribute, positionLocal, hash, instanceIndex, smoothstep: ss, mix } = THREE.TSL,
      m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }),
      p = attribute('loc', 'vec3'),
      r = hash(instanceIndex),
      ph = r.mul(6.28),
      t = U.T,
      h = p.y.div(0.95).clamp(0, 1),
      on = ss(0.12, 0.45, U.lamp),
      k = r.mul(0.35).add(0.85).mul(on);
    const fl = sin(t.mul(13).add(ph).add(p.x.mul(9)))
        .mul(0.2)
        .add(sin(t.mul(7.3).add(ph.mul(3)).add(p.z.mul(7))).mul(0.15))
        .add(1),
      x = p.x.add(
        sin(t.mul(5).add(ph).add(p.y.mul(4)))
          .mul(0.07)
          .mul(h)
      ),
      c = cos(ph),
      s = sin(ph);
    m.positionNode = positionLocal
      .sub(p)
      .add(vec3(x.mul(c).sub(p.z.mul(s)), p.y.mul(fl), x.mul(s).add(p.z.mul(c))).mul(k));
    m.colorNode = mix(vec3(5, 3.1, 1.1), vec3(3, 0.65, 0.08), h);
    const im = (this.flame = new THREE.InstancedMesh(g, m, this.fires.length)),
      M = new THREE.Matrix4();
    this.fires.forEach((F, i) => im.setMatrixAt(i, M.makeTranslation(F[0], F[1] + 0.06, F[2])));
    im.computeBoundingSphere();
    root.add(im);
  },
  /* the models, each made once */
  parts() {
    if (this.P) return this.P;
    const K = KIT,
      P = {},
      of = g => ({
        pos: g.attributes.position.array,
        nor: g.attributes.normal.array,
        col: g.attributes.color.array,
        kit: g.attributes.kit.array,
      }),
      make = f => {
        K.open();
        K.at = (u, h, v) => [u, h, v];
        f(K);
        return K.b;
      };
    P.carN = of(FENCES.carGeo(true));
    P.carF = of(FENCES.carGeo(false));
    P.van = make(K => this.van(K, true));
    P.vanF = make(K => this.van(K, false));
    P.awning = make(K => this.awning(K));
    P.caravan = make(K => this.caravan(K, true));
    P.caravanF = make(K => this.caravan(K, false));
    P.dome = make(K => this.dome(K));
    P.tunnel = make(K => this.tunnel(K));
    P.cabin = make(K => this.cabin(K));
    P.domeF = make(K => this.peak(K, 1.45, 1.2, 1.25));
    P.tunnelF = make(K => this.peak(K, 2.2, 1.05, 1.15));
    P.cabinF = make(K => this.peak(K, 1.9, 1.5, 2.3));
    P.gazebo = make(K => this.gazebo(K));
    P.gazeboF = make(K => this.peak(K, 1.55, 1.55, 2.85));
    P.legs = make(K => this.legs(K));
    P.bulbs = make(K => this.bulbs(K));
    P.ring = make(K => this.ring(K));
    P.pole = make(K => this.pole(K));
    P.flag = make(K => this.flag(K, 0));
    P.band = make(K => this.flag(K, 1));
    return (this.P = P);
  },
  /* a side's outline drawn on both sides (z ±w) and the faces round it; glass: the segments of glass */
  shell(K, P, w, col, glass = []) {
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i],
        b = P[i + 1],
        g = glass.includes(i);
      K.face(
        [
          [a[0], a[1], -w],
          [a[0], a[1], w],
          [b[0], b[1], w],
          [b[0], b[1], -w],
        ],
        g ? 0x161c22 : col,
        g ? KIND.glass : 0
      );
    }
    const a = P[P.length - 1],
      b = P[0];
    K.face(
      [
        [a[0], a[1], -w],
        [a[0], a[1], w],
        [b[0], b[1], w],
        [b[0], b[1], -w],
      ],
      0x202326
    );
    for (const s of [-1, 1])
      K.face(
        P.map(p => [p[0], p[1], s * w]),
        col
      );
  },
  /* quads on a side (z = s · e): windows, a stripe, a door */
  pane(K, s, e, x0, x1, y0, y1, col, kind = 0) {
    K.face(
      [
        [x0, y0, s * e],
        [x1, y0, s * e],
        [x1, y1, s * e],
        [x0, y1, s * e],
      ],
      col,
      kind
    );
  },
  wheels(K, X, r, w) {
    for (const x of X)
      for (const s of [-1, 1]) K.rod([x, r, s * (w - 0.22)], [x, r, s * (w + 0.02)], r, r, 10, 0x141518, 0, true);
  },
  /* a camper van, 6 m: a high box, the cab's slope and windscreen, windows, a stripe, the door on its right */
  van(K, near) {
    const w = 1.05,
      W = 0xffffff,
      gl = 0x161c22;
    this.shell(
      K,
      [
        [-3, 0.4],
        [-3, 2.72],
        [1.55, 2.78],
        [2.15, 2.5],
        [2.78, 1.32],
        [3.02, 0.42],
      ],
      w,
      W,
      [3]
    );
    if (!near) return;
    for (const s of [-1, 1]) {
      K.face(
        [
          [1.95, 1.45, s * (w + 0.012)],
          [2.68, 1.45, s * (w + 0.012)],
          [2.22, 2.36, s * (w + 0.012)],
          [1.95, 2.36, s * (w + 0.012)],
        ],
        gl,
        KIND.glass
      );
      for (const [a, b] of [
        [-2.5, -1.4],
        [-0.9, 0.3],
      ])
        this.pane(K, s, w + 0.012, a, b, 1.5, 2.25, gl, KIND.glass);
      this.pane(K, s, w + 0.012, -3, 2.85, 0.95, 1.12, 0x7a8088);
    }
    this.pane(K, 1, w + 0.03, 0.75, 1.55, 0.48, 2.38, 0xcfd4d8);
    K.face(
      [
        [-3.012, 1.6, -0.7],
        [-3.012, 1.6, 0.7],
        [-3.012, 2.3, 0.7],
        [-3.012, 2.3, -0.7],
      ],
      gl,
      KIND.glass
    );
    for (const x of [3.05, -3.05]) K.box(x, 0.3, 0, 0.14, 0.3, 2.06, 0x2a2d31);
    K.box(-0.9, 2.76, 0, 0.9, 0.24, 0.8, 0xe2e4e6);
    this.wheels(K, [-1.95, 1.95], 0.37, w);
  },
  /* its awning, out from the right side over the door: the roller, the cloth, its valance, two legs */
  awning(K) {
    const w = 1.08,
      x0 = -2.7,
      x1 = 1.65,
      o = w + 2.35;
    K.box((x0 + x1) / 2, 2.5, w + 0.08, x1 - x0, 0.13, 0.15, 0xffffff, KIND.cloth);
    K.face(
      [
        [x0, 2.5, w + 0.15],
        [x1, 2.5, w + 0.15],
        [x1, 2.12, o],
        [x0, 2.12, o],
      ],
      0xffffff,
      KIND.cloth
    );
    K.face(
      [
        [x0, 2.12, o],
        [x1, 2.12, o],
        [x1, 1.94, o + 0.02],
        [x0, 1.94, o + 0.02],
      ],
      0xffffff,
      KIND.cloth
    );
    for (const x of [x0 + 0.1, x1 - 0.1]) K.rod([x, 0, o - 0.05], [x, 2.12, o - 0.05], 0.025, 0.025, 5, 0x9a9ea4);
  },
  /* a caravan, 5.3 m and its drawbar: rounded ends, the front window, side windows, a stripe, the door on its right, one axle */
  caravan(K, near) {
    const w = 1.12,
      W = 0xffffff,
      gl = 0x161c22;
    this.shell(
      K,
      [
        [-2.62, 0.42],
        [-2.74, 0.78],
        [-2.72, 2.22],
        [-2.46, 2.5],
        [2.12, 2.5],
        [2.44, 2.26],
        [2.56, 1.45],
        [2.64, 0.8],
        [2.52, 0.42],
      ],
      w,
      W,
      [5]
    );
    for (const s of [-1, 1]) K.beam([2.5, 0.42, s * 0.55], [3.55, 0.42, 0], 0.08, 0x2a2d31, 0);
    if (!near) return;
    for (const s of [-1, 1]) {
      for (const [a, b] of [
        [-2.2, -1.15],
        [0.85, 1.85],
      ])
        this.pane(K, s, w + 0.012, a, b, 1.5, 2.12, gl, KIND.glass);
      this.pane(K, s, w + 0.012, -2.68, 2.58, 0.95, 1.13, 0x8a8f96);
    }
    this.pane(K, 1, w + 0.03, -0.75, -0.05, 0.5, 2.2, 0xcfd4d8);
    K.box(0, 2.5, 0, 0.62, 0.08, 0.62, 0xdde3e8);
    for (const s of [-1, 1]) K.box(-2.76, 0.62, s * 0.8, 0.05, 0.14, 0.22, 0x9a1a14);
    K.rod([3.35, 0.42, 0], [3.35, 0.14, 0], 0.035, 0.035, 5, 0x2a2d31);
    K.rod([3.35, 0.08, -0.04], [3.35, 0.08, 0.04], 0.08, 0.08, 8, 0x141518, 0, true);
    this.wheels(K, [-0.15], 0.34, w);
  },
  /* a dome tent (3 m, its door ahead) */
  dome(K) {
    const n = 10,
      m = 4,
      P = (i, j) => {
        const a = ((i - 0.5) / n) * TAU,
          t = ((j / m) * Math.PI) / 2;
        return [Math.cos(a) * Math.cos(t) * 1.45, Math.sin(t) * 1.25, Math.sin(a) * Math.cos(t) * 1.2];
      };
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++)
        K.face(
          [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)],
          i === 0 && j < 2 ? 0x2c2c2c : 0xffffff,
          KIND.cloth
        );
  },
  /* a tunnel tent (4.5 m along): half-ellipses lower at the ends, the door at the front */
  tunnel(K) {
    const S = [
        [-2.25, 0.62, 0.72],
        [-1.5, 1.0, 1.12],
        [0.4, 1.08, 1.22],
        [1.5, 1.04, 1.18],
        [2.25, 0.7, 0.8],
      ],
      n = 8,
      at = (s, j, k = 1) => [s[0], s[2] * Math.sin((j / n) * Math.PI) * k, s[1] * Math.cos((j / n) * Math.PI) * k];
    for (let i = 0; i < S.length - 1; i++)
      for (let j = 0; j < n; j++)
        K.face(
          [at(S[i], j), at(S[i + 1], j), at(S[i + 1], j + 1), at(S[i], j + 1)],
          i === 1 || i === 2 ? 0xffffff : 0xd8d8d8,
          KIND.cloth
        );
    for (const [s, d] of [
      [S[0], 0],
      [S[4], 1],
    ]) {
      const R = [];
      for (let j = 0; j <= n; j++) R.push(at(s, j));
      K.face(R, 0xffffff, KIND.cloth);
      if (d) {
        const Q = [];
        for (let j = 0; j <= n; j++) {
          const q = at(s, j, 0.72);
          Q.push([q[0] + 0.012, q[1], q[2]]);
        }
        K.face(Q, 0x2c2c2c, KIND.cloth);
      }
    }
  },
  /* a cabin tent: walls, a pitched roof of a darker cloth, the door and a window */
  cabin(K) {
    K.box(0, 0, 0, 3.8, 1.7, 3, 0xffffff, KIND.cloth, 0, 'du');
    for (const s of [-1, 1])
      K.face(
        [
          [-1.9, 1.7, s * 1.5],
          [1.9, 1.7, s * 1.5],
          [1.9, 2.3, 0],
          [-1.9, 2.3, 0],
        ],
        0xa8a8a8,
        KIND.cloth
      );
    for (const x of [-1.9, 1.9])
      K.face(
        [
          [x, 1.7, -1.5],
          [x, 1.7, 1.5],
          [x, 2.3, 0],
        ],
        0xffffff,
        KIND.cloth
      );
    K.face(
      [
        [1.912, 0, -0.55],
        [1.912, 0, 0.55],
        [1.912, 1.6, 0.55],
        [1.912, 1.6, -0.55],
      ],
      0x2c2c2c,
      KIND.cloth
    );
    K.face(
      [
        [-0.6, 0.8, 1.512],
        [0.6, 0.8, 1.512],
        [0.6, 1.35, 1.512],
        [-0.6, 1.35, 1.512],
      ],
      0x3a3e44,
      KIND.cloth
    );
  },
  /* far off: a pyramid a × b at the base, h high */
  peak(K, a, b, h) {
    const B = [
      [-a, 0, -b],
      [a, 0, -b],
      [a, 0, b],
      [-a, 0, b],
    ];
    for (let i = 0; i < 4; i++) K.face([B[i], B[(i + 1) % 4], [0, h, 0]], 0xffffff, KIND.cloth);
  },
  /* a gazebo, 3 × 3 m: the canopy and its valance (its legs, the table and benches are `legs`, its bulbs `bulbs`) */
  gazebo(K) {
    const e = 1.55,
      C = [
        [-e, -e],
        [e, -e],
        [e, e],
        [-e, e],
      ];
    for (let i = 0; i < 4; i++) {
      const [a, b] = C[i],
        [c, d] = C[(i + 1) % 4];
      K.face(
        [
          [a, 2.25, b],
          [c, 2.25, d],
          [0, 2.85, 0],
        ],
        0xffffff,
        KIND.cloth
      );
      K.face(
        [
          [a, 2.05, b],
          [c, 2.05, d],
          [c, 2.25, d],
          [a, 2.25, b],
        ],
        0xffffff,
        KIND.cloth
      );
    }
  },
  legs(K) {
    for (const a of [-1.5, 1.5]) for (const b of [-1.5, 1.5]) K.rod([a, 0, b], [a, 2.05, b], 0.025, 0.025, 5, 0x8a8f96);
    K.box(0, 0.7, 0, 1.8, 0.04, 0.75, 0xe8e4da);
    for (const a of [-0.72, 0.72]) K.box(a, 0, 0, 0.04, 0.7, 0.6, 0x6a6e74);
    for (const s of [-1, 1]) K.box(0, 0, s * 0.72, 1.7, 0.42, 0.26, 0x7a5a3a);
  },
  /* a string of bulbs under the valance, all round */
  bulbs(K) {
    const e = 1.5,
      C = [
        [-e, -e],
        [e, -e],
        [e, e],
        [-e, e],
      ];
    let k = 0;
    for (let i = 0; i < 4; i++) {
      const [a, b] = C[i],
        [c, d] = C[(i + 1) % 4];
      for (let t = 0; t < 1; t += 0.13, k++) {
        const x = lerp(a, c, t),
          z = lerp(b, d, t),
          y = 1.98 - Math.sin(t * Math.PI) * 0.12;
        const hue = this.BULB[k % 5],
          r = 0.045;
        for (const [p, q] of [
          [
            [r, 0],
            [0, r],
          ],
          [
            [0, r],
            [-r, 0],
          ],
          [
            [-r, 0],
            [0, -r],
          ],
          [
            [0, -r],
            [r, 0],
          ],
        ])
          K.face(
            [
              [x + p[0], y, z + p[1]],
              [x + q[0], y, z + q[1]],
              [x, y - 0.1, z],
            ],
            hue,
            KIND.lamp
          );
      }
    }
  }, // a bulb: four faces
  /* a fire's ring: the ash, stones, logs across, embers among them (dim by day, glowing at night) */
  ring(K) {
    const A = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      A.push([Math.cos(a) * 0.5, 0.015, Math.sin(a) * 0.5]);
    }
    K.face(A, 0x2b2724);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU,
        x = Math.cos(a) * 0.6,
        z = Math.sin(a) * 0.6;
      K.turn(x, 0, z, a);
      K.box(0, 0, 0, 0.2, 0.15 + (i % 3) * 0.03, 0.26, 0x77726b);
    }
    K.at = (u, h, v) => [u, h, v];
    for (const [p, q] of [
      [
        [-0.4, 0.05, -0.12],
        [0.38, 0.14, 0.1],
      ],
      [
        [0.1, 0.05, -0.42],
        [-0.08, 0.16, 0.36],
      ],
      [
        [-0.3, 0.06, 0.3],
        [0.3, 0.12, -0.3],
      ],
    ])
      K.rod(p, q, 0.06, 0.055, 5, 0x4a3526);
    for (const [x, z] of [
      [0.05, 0.04],
      [-0.12, -0.06],
      [0.14, -0.1],
    ])
      K.box(x, 0.02, z, 0.12, 0.05, 0.1, 0x6a1c06, KIND.lamp);
  },
  pole(K) {
    K.rod([0, 0, 0], [0, 6.2, 0], 0.04, 0.03, 6, 0xcfd3d8);
    K.box(0, 6.2, 0, 0.09, 0.09, 0.09, 0xd8c070);
  },
  /* the flag on it, 1.5 × 1 m, in folds; band: the stripe across it from the foot of the pole to the top of its fly, on both sides */
  flag(K, band) {
    const X = [0.04, 0.42, 0.8, 1.18, 1.56],
      Zw = [0, 0.09, -0.04, 0.1, 0],
      y0 = 5.05,
      y1 = 6.05,
      yc = x => y0 + ((x - 0.04) / 1.52) * (y1 - y0);
    for (let i = 0; i < 4; i++) {
      const a = X[i],
        b = X[i + 1],
        za = Zw[i],
        zb = Zw[i + 1];
      if (!band) {
        K.face(
          [
            [a, y0, za],
            [b, y0, zb],
            [b, y1, zb],
            [a, y1, za],
          ],
          0xffffff,
          KIND.cloth
        );
        continue;
      }
      const l = Math.hypot(b - a, zb - za),
        nx = -(zb - za) / l,
        nz = (b - a) / l;
      for (const s of [-0.012, 0.012])
        K.face(
          [
            [a + nx * s, Math.max(y0, yc(a) - 0.15), za + nz * s],
            [b + nx * s, Math.max(y0, yc(b) - 0.15), zb + nz * s],
            [b + nx * s, Math.min(y1, yc(b) + 0.15), zb + nz * s],
            [a + nx * s, Math.min(y1, yc(a) + 0.15), za + nz * s],
          ],
          0xffffff,
          KIND.cloth
        );
    }
  },
  /* the showroom: a small site at the origin, lit as the hour is */
  show(g) {
    this.fires = [];
    this.site(
      g,
      { x: 0, z: -14, ux: 1, uz: 0, vx: 0, vz: 1, L: 44, D: 28, full: 1 },
      mulberry32(SSEED * 31 + 7),
      () => 0,
      true
    );
    this.flames(g);
  },
};
