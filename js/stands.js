'use strict';
/* ===== Grandstands and their crowd =====
   Where they stand: MAP.stands (js/venue.js). u runs along the front, v away from the track. roof: 0 none — rows on scaffolding;
   1 a roof held out by trusses, 2 a row of tents, 3 a wing that rises from the ground behind. The crowd is drawn on the seats
   by the shader (KIND.seat); near the camera every one of them is there in person, and now and then they jump.             */
const SEATS_HUE = [0x1f5fb8, 0xc8201c, 0x1d7a48, 0xf0b21a, 0x6a7078, 0x2f9be0, 0xff7a1a, 0x7a1f3c],
  CLOTHES = [
    0xe8e6e0, 0xc8201c, 0x1f3f78, 0x17191d, 0xf0b21a, 0x6a7078, 0x2f9be0, 0x8a3a2a, 0x3a5a3a, 0xd8c8a8, 0xff7a1a,
    0x52606c,
  ],
  SKIN = [0xe8b896, 0xd8a078, 0xb07850, 0x7a4e34, 0xf0c8a8];
const STANDS = {
  build(scene) {
    const g = new THREE.Group();
    scene.add(g);
    if (!MAP.stands.length) return;
    const mat = this.manMat();
    MAP.stands.forEach((S, n) => {
      const rng = mulberry32(MAP.seed * 31 + n);
      KIT.open();
      KIT.frame(S.x, S.y, S.z, S.ux, S.uz, S.vx, S.vz);
      S.fill = lerp(0.62, 0.93, rng());
      this.stand(S, rng);
      KIT.mesh(g);
      this.crowd(g, S, rng, mat);
    });
  },
  stand(S, rng) {
    const K = KIT,
      L = S.L,
      n = S.rows,
      { tread: t, rise: r, front: f } = STAND,
      v0 = 1.5,
      D = v0 + n * t,
      top = f + (n - 1) * r,
      a = -L / 2,
      b = L / 2,
      hue = SEATS_HUE[Math.floor(S.hue * 8)],
      dir = [-S.vx, -S.vz],
      mast = 0xd8dcde;
    for (let k = 0; k < n; k++) {
      const v = v0 + k * t,
        h = f + k * r,
        c = K.c(hue).map(x => x * (((k / 4) | 0) % 2 ? 0.82 : 1)),
        U = k * 1 + 0.02;
      K.face(
        [
          [a, h, v],
          [b, h, v],
          [b, h, v + t],
          [a, h, v + t],
        ],
        c,
        KIND.seat,
        [
          [0, U],
          [L, U],
          [L, U + 0.5],
          [0, U + 0.5],
        ],
        S.fill
      );
      if (k)
        K.face(
          [
            [a, h - r, v],
            [b, h - r, v],
            [b, h, v],
            [a, h, v],
          ],
          c,
          KIND.seat,
          [
            [0, U - 0.5],
            [L, U - 0.5],
            [L, U - 0.02],
            [0, U - 0.02],
          ],
          S.fill
        );
    }
    K.face(
      [
        [a, f + 0.95, v0 - 0.1],
        [b, f + 0.95, v0 - 0.1],
        [b, f + 1, v0 - 0.1],
        [a, f + 1, v0 - 0.1],
      ],
      mast
    );
    for (let u = a; u <= b + 0.01; u += L / Math.ceil(L / 4))
      K.beam([u, f, v0 - 0.1], [u, f + 1, v0 - 0.1], 0.05, mast);
    const m = Math.max(1, Math.floor(L / 12.4)),
      w = Math.min(11.8, L / m - 0.5),
      c0 = Math.floor(rng() * BRANDS.length);
    for (let k = 0; k < m; k++) {
      const u = (k - (m - 1) / 2) * (w + 0.4);
      K.poster(
        [u - w / 2, 0.06, v0 - 0.16],
        [u + w / 2, 0.06, v0 - 0.16],
        w / 8.2,
        dir,
        (c0 + k * (rng() < 0.4 ? 0 : 5)) % BRANDS.length
      );
    }
    if (!S.roof) {
      this.scaffold(S, a, b, v0, D, top, mast);
      return;
    }
    const wall = 0xd4d2cb;
    K.face(
      [
        [a, -3, v0 - 0.12],
        [b, -3, v0 - 0.12],
        [b, f, v0 - 0.12],
        [a, f, v0 - 0.12],
      ],
      wall,
      KIND.concrete
    );
    for (const u of [a, b]) {
      K.face(
        [
          [u, -3, v0 - 0.12],
          [u, -3, D],
          [u, top + 1.1, D],
          [u, f + 0.6, v0 - 0.12],
        ],
        wall,
        KIND.concrete
      );
      K.face(
        [
          [u + Math.sign(u) * 0.06, top * 0.2, D - 0.5],
          [u + Math.sign(u) * 0.06, top * 0.2, lerp(v0, D, 0.45)],
          [u + Math.sign(u) * 0.06, lerp(f, top, 0.35), lerp(v0, D, 0.5)],
          [u + Math.sign(u) * 0.06, top * 0.86, D - 0.5],
        ],
        hue
      );
    }
    this.back(S, a, b, D, top, wall, hue);
    const bays = Math.max(3, Math.round(L / 8.5)),
      bw = L / bays,
      H = top + 3.4;
    if (S.roof === 1) {
      // trusses held out from behind
      const q = v0 - 1.2,
        A = [H + 0.2, D + 0.6],
        B = [H + 2.1, q];
      for (let k = 0; k <= bays; k++) {
        const u = a + k * bw;
        K.beam([u, top, D + 0.2], [u, A[0], A[1]], 0.32, mast);
        K.beam([u, A[0] - 0.2, A[1]], [u, B[0] - 0.2, B[1]], 0.26, mast);
        K.beam([u, top + 0.6, D + 0.1], [u, lerp(A[0], B[0], 0.55) - 0.3, lerp(A[1], B[1], 0.55)], 0.18, mast);
      }
      K.face(
        [
          [a - 0.6, A[0], A[1]],
          [b + 0.6, A[0], A[1]],
          [b + 0.6, B[0], B[1]],
          [a - 0.6, B[0], B[1]],
        ],
        0xe8eaec,
        KIND.rib,
        [
          [0, 0],
          [L, 0],
          [L, D],
          [0, D],
        ]
      );
      K.face(
        [
          [a - 0.6, B[0] - 0.7, B[1]],
          [b + 0.6, B[0] - 0.7, B[1]],
          [b + 0.6, B[0], B[1]],
          [a - 0.6, B[0], B[1]],
        ],
        hue
      );
      for (let u = a + 2; u < b; u += 14) this.flag(u, B[0], q + 0.3, rng);
    } else if (S.roof === 2)
      for (let k = 0; k < bays; k++) {
        // tents
        const x = a + k * bw,
          y = x + bw,
          p = v0 - 1,
          q = D + 1,
          c = [x + bw / 2, H + 4.6, (p + q) / 2],
          P = [
            [x, H, p],
            [y, H, p],
            [y, H, q],
            [x, H, q],
          ];
        for (let j = 0; j < 4; j++) {
          const s = P[j],
            e = P[(j + 1) % 4],
            i = [0, 1, 2].map(z => lerp((s[z] + e[z]) / 2, c[z], 0.42) - (z === 1 ? 0.75 : 0)),
            l = [0, 1, 2].map(z => lerp(s[z], c[z], 0.42) - (z === 1 ? 0.9 : 0)),
            g = [0, 1, 2].map(z => lerp(e[z], c[z], 0.42) - (z === 1 ? 0.9 : 0));
          K.face([s, e, g, l], 0xf2f3f4, KIND.cloth);
          K.face([l, g, c], 0xf2f3f4, KIND.cloth);
        }
        K.rod([c[0], H + 4.4, c[2]], [c[0], H + 5.6, c[2]], 0.07, 0.03, 5, mast);
        for (const [u, v] of [
          [x, p],
          [x, q],
        ])
          K.rod([u, v === p ? -1 : top - 0.5, v], [u, H, v], 0.14, 0.14, 8, mast);
        if (k === bays - 1)
          for (const v of [p, q]) K.rod([y, v === p ? -1 : top - 0.5, v], [y, H, v], 0.14, 0.14, 8, mast);
      }
    else {
      // a wing from the ground over the last rows
      const C = [
        [D + 1.2, -1],
        [D + 2.5, top * 0.45],
        [D + 2.4, top + 1.4],
        [D + 0.9, top + 3.9],
        [lerp(D, v0, 0.4), top + 5.5],
        [v0 + 0.2, top + 6],
      ];
      for (let j = 1; j < C.length; j++) {
        const p = C[j - 1],
          q = C[j];
        if (j > 1)
          K.face(
            [
              [a - 0.5, p[1], p[0]],
              [b + 0.5, p[1], p[0]],
              [b + 0.5, q[1], q[0]],
              [a - 0.5, q[1], q[0]],
            ],
            j < 3 ? hue : 0xe8eaec,
            KIND.rib,
            [
              [0, 0],
              [L, 0],
              [L, 4],
              [0, 4],
            ]
          );
        for (let k = 0; k <= bays; k++) {
          const u = a + k * bw;
          K.beam([u, p[1] - 0.25, p[0] - (j < 4 ? 0.3 : 0)], [u, q[1] - 0.25, q[0] - (j < 3 ? 0.3 : 0)], 0.28, mast);
        }
      }
      for (let u = a + 3; u < b - 13; u += 17)
        K.poster(
          [u, top * 0.62, D + 2.56],
          [u + 13, top * 0.62, D + 2.56],
          1.6,
          [S.vx, S.vz],
          Math.floor(S.hue * 97 + u + 99) % BRANDS.length
        );
    }
  },
  flag(u, h, v, rng) {
    KIT.rod([u, h - 0.3, v], [u, h + 4.2, v], 0.05, 0.03, 5, 0xe4e6e8);
    const c = SEATS_HUE[Math.floor(rng() * 8)],
      w = [0, 0.25, -0.1, 0.2];
    for (let i = 0; i < 3; i++)
      KIT.face(
        [
          [u + i * 0.75, h + 2.8 - i * 0.06, v + w[i]],
          [u + (i + 1) * 0.75, h + 2.8 - (i + 1) * 0.06, v + w[i + 1]],
          [u + (i + 1) * 0.75, h + 4.1 - (i + 1) * 0.06, v + w[i + 1]],
          [u + i * 0.75, h + 4.1 - i * 0.06, v + w[i]],
        ],
        i === 1 ? 0xf4f6f8 : c,
        KIND.cloth
      );
  },
  /* behind a permanent stand: doors and kiosks below, cladding above */
  back(S, a, b, D, top, wall, hue) {
    const K = KIT,
      L = b - a,
      h = Math.min(3.4, top * 0.6);
    K.face(
      [
        [a, -3, D],
        [b, -3, D],
        [b, h, D],
        [a, h, D],
      ],
      wall,
      KIND.concrete
    );
    K.face(
      [
        [a, h, D + 0.25],
        [b, h, D + 0.25],
        [b, top + 1.1, D + 0.25],
        [a, top + 1.1, D + 0.25],
      ],
      0xc4c8cb,
      KIND.rib,
      [
        [0, 0],
        [L, 0],
        [L, 4],
        [0, 4],
      ]
    );
    for (let u = a + 3; u < b - 12; u += 16)
      K.poster(
        [u, lerp(h, top, 0.35), D + 0.3],
        [u + 12, lerp(h, top, 0.35), D + 0.3],
        1.5,
        [S.vx, S.vz],
        Math.floor(S.hue * 97 + u + 99) % BRANDS.length
      );
    K.face(
      [
        [a, top + 0.2, D + 0.3],
        [b, top + 0.2, D + 0.3],
        [b, top + 1.1, D + 0.3],
        [a, top + 1.1, D + 0.3],
      ],
      hue
    );
    for (let u = a + 3; u < b - 4; u += 7)
      K.face(
        [
          [u, 0.1, D + 0.04],
          [u + 4, 0.1, D + 0.04],
          [u + 4, h - 0.5, D + 0.04],
          [u, h - 0.5, D + 0.04],
        ],
        0xd8dcde,
        KIND.glass,
        null,
        0.5
      );
  },
  /* a stand put up for the season */
  scaffold(S, a, b, v0, D, top, col) {
    const K = KIT,
      n = Math.ceil((b - a) / 3),
      m = Math.max(2, Math.ceil((D - v0) / 2.6)),
      w = (b - a) / n,
      d = (D - v0) / m,
      hi = j => lerp(STAND.front, top, j / m) - 0.12;
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= m; j++) K.beam([a + i * w, -2.5, v0 + j * d], [a + i * w, hi(j), v0 + j * d], 0.07, col);
      if (i % 2 === 0)
        for (let j = 1; j <= m; j++)
          K.beam([a + i * w, 0.1, v0 + j * d], [a + i * w, hi(j - 1), v0 + (j - 1) * d], 0.05, col);
      if (i < n) {
        K.beam([a + i * w, i % 2 ? 0.1 : hi(m), D], [a + (i + 1) * w, i % 2 ? hi(m) : 0.1, D], 0.05, col);
        K.beam([a + i * w, top + 1.05, D], [a + (i + 1) * w, top + 1.05, D], 0.06, col);
      }
      K.beam([a + i * w, hi(m), D], [a + i * w, top + 1.05, D], 0.06, col);
    }
    for (const u of [a, b]) K.beam([u, STAND.front + 1, v0], [u, top + 1.05, D], 0.06, col);
    K.face(
      [
        [a, top - 0.1, D + 0.03],
        [b, top - 0.1, D + 0.03],
        [b, top + 1, D + 0.03],
        [a, top + 1, D + 0.03],
      ],
      SEATS_HUE[Math.floor(S.hue * 8)],
      KIND.cloth
    );
  },

  /* ---- people ---- */
  /* a person in the frame last set, looking along -v; up: standing. Rounded, smooth: about 90 faces */
  person(u, h, v, coat, skin, up, legs = 0x2a2f3a, head = true) {
    const K = KIT,
      hip = up ? 0.86 : 0.14,
      C = KIND.cloth,
      S = KIND.room,
      n = 6;
    for (const s of [-0.095, 0.095])
      if (up) K.rod([u + s, h, v], [u + s, h + hip, v], 0.07, 0.095, 4, legs);
      else K.rod([u + s, h + hip, v + 0.08], [u + s, h + hip + 0.02, v - 0.34], 0.1, 0.075, 4, legs);
    const t = h + hip;
    K.rod([u, t - 0.04, v + 0.02], [u, t + 0.32, v], 0.165, 0.2, n, coat, C);
    K.rod([u, t + 0.32, v], [u, t + 0.5, v], 0.2, 0.1, n, coat, C);
    for (const s of [-1, 1])
      K.rod([u + s * 0.2, t + 0.42, v], [u + s * 0.24, t + 0.12, v - (up ? 0.06 : 0.2)], 0.062, 0.048, 4, coat, C);
    if (!head) return;
    const g = new THREE.IcosahedronGeometry(1, 1),
      p = g.attributes.position,
      b = K.b,
      c = K.c(skin);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        q = K.at(u + x * 0.105, t + 0.63 + y * 0.135, v + z * 0.115),
        o = K.at(u, t + 0.63, v),
        l = Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]);
      b.pos.push(...q);
      b.nor.push((q[0] - o[0]) / l, (q[1] - o[1]) / l, (q[2] - o[2]) / l);
      b.col.push(...(y > 0.25 || z > 0.45 ? c.map(k => k * 0.16) : c));
      b.kit.push(0, 0, S, 0);
    }
    g.dispose();
  },
  man() {
    if (this.g) return this.g;
    KIT.open();
    KIT.at = (u, h, v) => [u, h, v];
    this.person(0, 0, 0, 0xffffff, 0xffffff, false);
    return (this.g = KIT.geo());
  },
  man2() {
    if (this.g2) return this.g2;
    KIT.open();
    KIT.at = (u, h, v) => [u, h, v];
    const K = KIT,
      A = [
        [-0.2, 0.12],
        [0.2, 0.12],
        [0.2, -0.12],
        [-0.2, -0.12],
      ];
    for (let i = 0; i < 4; i++) {
      const p = A[i],
        q = A[(i + 1) % 4];
      K.face(
        [
          [p[0], 0.1, p[1]],
          [q[0], 0.1, q[1]],
          [q[0] * 1.1, 0.58, q[1]],
          [p[0] * 1.1, 0.58, p[1]],
        ],
        0xffffff,
        KIND.cloth
      );
    }
    const T = [0, 0.96, 0];
    for (let i = 0; i < 4; i++) {
      const p = A[i],
        q = A[(i + 1) % 4];
      K.face([[p[0] * 0.55, 0.6, p[1] * 0.8], [q[0] * 0.55, 0.6, q[1] * 0.8], T], 0xffffff, KIND.room);
    }
    return (this.g2 = KIT.geo());
  },
  /* still: no one jumps (the campsites' people) */
  manMat(still) {
    const {
        attribute,
        vec3,
        float,
        step,
        mix,
        sin,
        positionLocal,
        texture,
        smoothstep: ss,
        hash,
        instanceIndex,
      } = THREE.TSL,
      K = attribute('kit', 'vec4'),
      m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }),
      coat = step(KIND.cloth - 0.5, K.z).mul(step(K.z, KIND.cloth + 0.5)),
      skin = step(KIND.room - 0.5, K.z);
    m.colorNode = attribute('color', 'vec3')
      .mul(mix(vec3(1), attribute('hue', 'vec3'), coat))
      .mul(mix(vec3(1), attribute('face', 'vec3'), skin));
    const p = positionLocal,
      joy = ss(0.6, 0.72, texture(TEX.noise, p.xz.div(260).add(U.T.mul(0.011))).g);
    if (!still)
      m.positionNode = p.add(
        vec3(
          0,
          sin(U.T.mul(7).add(hash(instanceIndex).mul(6.28)))
            .max(0)
            .mul(joy)
            .mul(0.26),
          0
        )
      );
    return m; // here and there they are on their feet
  },
  crowd(root, S, rng, mat) {
    const n = S.rows,
      { tread: t, rise: r, front: f } = STAND,
      at = [],
      C = new THREE.Color(),
      hue = [],
      face = [];
    for (let k = 0; k < n; k++)
      for (let i = 0; i * 0.54 < S.L; i++) {
        const u = (i + 0.5) * 0.54;
        if (Math.abs(((u / 11) % 1) - 0.5) * 11 < 0.75 || rng() > S.fill) continue;
        at.push([u - S.L / 2, f + k * r, 1.5 + (k + 0.42) * t]);
        hue.push(...C.setHex(CLOTHES[Math.floor(rng() * CLOTHES.length)]).toArray());
        face.push(...C.setHex(SKIN[Math.floor(rng() * SKIN.length)]).toArray());
      }
    if (!at.length) return;
    const H = new THREE.InstancedBufferAttribute(new Float32Array(hue), 3),
      F = new THREE.InstancedBufferAttribute(new Float32Array(face), 3),
      lod = [this.man(), this.man2()].map(g0 => {
        const g = new THREE.BufferGeometry();
        for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]);
        g.setAttribute('hue', H);
        g.setAttribute('face', F);
        return new THREE.InstancedMesh(g, mat, at.length);
      });
    const M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new V3(0, 1, 0),
      a = Math.atan2(S.vx, S.vz),
      P = new V3(),
      Z = new V3();
    at.forEach(([u, h, v], i) => {
      const s = lerp(0.88, 1.1, rng());
      q.setFromAxisAngle(up, a + (rng() - 0.5) * 0.5);
      M.compose(
        P.set(S.x + S.ux * u + S.vx * v, S.y + h, S.z + S.uz * u + S.vz * v),
        q,
        Z.set(s, s * lerp(0.95, 1.35, rng() ** 4), s)
      );
      for (const im of lod) im.setMatrixAt(i, M);
    });
    const c = new V3(S.x + (S.vx * S.D) / 2, S.y + 4, S.z + (S.vz * S.D) / 2),
      R = Math.hypot(S.L, S.D) / 2 + 3;
    for (const im of lod) {
      im.boundingSphere = new THREE.Sphere(c, R);
      im.receiveShadow = true;
      im.visible = false;
      root.add(im);
    }
    TERRAIN.veg.push({ c, r: R * 0.6, lod: [...lod, null], k: 0.4 });
  },
};
