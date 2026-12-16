'use strict';
/* ===== Water and houses =====
   WATER: the lakes and the sea of js/places.js — depth per vertex, ripples, the sky mirrored at a slant.
   TOWN: every house and tower (MAP.houses, blocks), merged by 600 m squares; walls and roofs know their own metres, so the shader
   puts in windows, doors, shops, tiles, by the kind of face (FACE). Houses by the track also get balconies, awnings, thicker eaves.
   What a city weighs (2026-12-16: 724 MB of houses on the card and as much again in memory, 624 of them balconies and awnings): a face is
   its corners once and indices, its normal in bytes, its colour in 16 bits, all in one set of buffers (`solid`); a balcony and an awning are one model each, drawn as
   instances of 44 bytes (`TRIM`, `trim`); and once the card has them all the page lets its own copy go (`free`). */
const WATER = {
  build(scene) {
    const list = MAP.lakes.map(L => this.lake(L));
    if (MAP.sea) list.push(this.ocean());
    if (!list.length) return;
    const mat = this.material();
    for (const g of list) {
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      scene.add(m);
    }
  },
  geo(pos, depth, idx) {
    const g = new THREE.BufferGeometry(),
      n = new Float32Array(pos.length);
    for (let i = 1; i < n.length; i += 3) n[i] = 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    g.setAttribute('depth', new THREE.Float32BufferAttribute(depth, 1));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  },
  lake(L) {
    const M = L.R.length,
      K = 12,
      pos = [L.x, L.y, L.z],
      dep = [L.y - groundH(L.x, L.z)],
      idx = [];
    for (let k = 1; k <= K; k++)
      for (let i = 0; i < M; i++) {
        const a = (i / M) * TAU,
          r = L.R[i] * 1.06 * Math.sqrt(k / K),
          x = L.x + Math.cos(a) * r,
          z = L.z + Math.sin(a) * r;
        pos.push(x, L.y, z);
        dep.push(L.y - groundH(x, z));
      }
    for (let i = 0; i < M; i++) {
      const j = (i + 1) % M;
      idx.push(0, 1 + j, 1 + i);
      for (let k = 0; k < K - 1; k++) {
        const a = 1 + k * M + i,
          b = 1 + k * M + j;
        idx.push(a, b, a + M, b, b + M, a + M);
      }
    }
    return this.geo(pos, dep, idx);
  },
  ocean() {
    // a fan of strips from the shore out to the horizon, finer by the land
    const S = MAP.sea,
      pos = [],
      dep = [],
      idx = [],
      T0 = [];
    for (let t = -S.w - 130, d = 16; t < 6800; t += d, d = t > 260 ? d * 1.25 : 16) T0.push(t);
    const N = 240,
      W = 6400;
    T0.forEach((t, j) => {
      for (let i = 0; i <= N; i++) {
        const u = (i / N) * 2 - 1,
          q = Math.sign(u) * Math.abs(u) ** 1.7 * W,
          o = t + S.at,
          x = S.c * o - S.s * q,
          z = S.s * o + S.c * q;
        pos.push(x, S.y, z);
        dep.push(clamp(S.y - TERRAIN.anyH(x, z), -5, 60));
      }
      if (j)
        for (let i = 0; i < N; i++) {
          const a = (j - 1) * (N + 1) + i,
            b = a + 1,
            c = a + N + 1;
          idx.push(a, b, c, b, c + 1, c);
        }
    });
    return this.geo(pos, dep, idx);
  },
  material() {
    const {
        Fn,
        attribute,
        texture,
        positionWorld,
        cameraPosition,
        vec3,
        float,
        mix,
        exp,
        normalize,
        reflect,
        dot,
        pow,
        smoothstep: ss,
        transformNormalToView,
        vec2,
        length,
      } = THREE.TSL,
      d = attribute('depth', 'float'),
      sea = MAP.B.sea,
      one = x => float(1).sub(x);
    const p = positionWorld.xz,
      nz = (k, v) => texture(TEX.noise, p.div(k).add(vec2(v, -v * 0.6).mul(U.T))).rb,
      far = one(ss(400, 3600, length(positionWorld.sub(cameraPosition)))),
      w = nz(61, 0.004)
        .add(nz(23, -0.011))
        .add(nz(sea ? 190 : 11, 0.006))
        .div(3)
        .sub(0.5)
        .mul(far.mul(0.8).add(0.2))
        .mul(sea ? 0.34 : 0.2)
        .mul(U.wind.mul(0.5).add(0.6)),
      N = normalize(vec3(w.x, 1, w.y));
    const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
    m.normalNode = transformNormalToView(N);
    m.roughnessNode = float(0.16);
    m.colorNode = Fn(() => {
      const deep = col3(sea ? 0x14506e : 0x1f4a52),
        low = col3(sea ? 0x3f9aa0 : 0x4a7064),
        c = mix(deep, low, exp(d.max(0).mul(sea ? -0.2 : -0.5))),
        f = texture(TEX.noise, p.div(17).add(U.T.mul(0.01))).r,
        foam = one(ss(0.1, sea ? 1.5 : 0.5, d.add(f.sub(0.5).mul(sea ? 1.6 : 0.5)))).mul(sea ? 0.8 : 0.25);
      return mix(c.mul(0.8), vec3(0.85), foam);
    })();
    m.emissiveNode = Fn(() => {
      const v = normalize(positionWorld.sub(cameraPosition)),
        r = reflect(v, N),
        fr = pow(one(dot(N, v).negate().clamp(0, 1)), 5)
          .mul(0.96)
          .add(0.03);
      return SKY.at(normalize(vec3(r.x, r.y.abs(), r.z)), false, 1.4)
        .mul(fr)
        .mul(ss(-0.1, 0.6, d))
        .add(
          MAP.city && sea
            ? vec3(1, 0.66, 0.34)
                .mul(pow(texture(TEX.noise, p.div(vec2(13, 13)).add(U.T.mul(0.012))).r, 9))
                .mul(exp(d.max(0).mul(-0.2)))
                .mul(U.lamp)
                .mul(2.4)
            : vec3(0)
        );
    })(); // by night the town's lights dance on it
    return m;
  },
};

const FACE = { old: 0, office: 1, glass: 2, crown: 3, home: 4, rail: 5, tile: 6, cloth: 7 },
  AWN = [0xa8322c, 0x2f5f8a, 0x2f6b4a, 0xd8a13c, 0xe8e0d0, 0x7a3a56],
  GLASS = [0x7fa4b8, 0x5c8296, 0x9ab0b4, 0x6f8a84, 0xa89a7c, 0x54708c],
  CROWNS = 5;
const TOWN = {
  build(scene) {
    const B = MAP.B,
      K = CITY_KIND,
      C = new THREE.Color(),
      pick = (a, k) => C.setHex(a[Math.floor(k * a.length) % a.length]).toArray(),
      cells = new Map(),
      fine = this.material(true),
      mat = this.material(false);
    this.tops = [];
    this.cells = [];
    this.own = [];
    const open = (x, z, S = 600, e = '') => {
      const k = Math.floor(x / S) + ',' + Math.floor(z / S) + e;
      if (!cells.has(k)) cells.set(k, { e, pos: [], nor: [], col: [], win: [], idx: [], bal: [], awn: [] });
      return cells.get(k);
    };
    const each = (H, f) => {
      for (let i = 0; i < H.length; i += 8) {
        const [x, z, a, w, d, h, k, t] = H.subarray(i, i + 8);
        let lo = 1e9,
          hi = -1e9;
        const c = Math.cos(a),
          s = Math.sin(a),
          at = (u, v) => [x + c * u - s * v, z + s * u + c * v];
        for (const [u, v] of [
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ]) {
          const y = TERRAIN.anyH(...at((u * w) / 2, (v * d) / 2));
          lo = Math.min(lo, y);
          hi = Math.max(hi, y);
        }
        f(
          {
            b: open(x, z),
            more: () => open(x, z, 200, 'x'),
            at,
            c,
            s,
            y: hi,
            sink: hi - lo + 0.5,
            wall: pick(B.walls, k),
            roof: pick(B.roofs, (k * 7.3) % 1),
            k,
            n: 0,
            kind: FACE.home,
            rich: MAP.sample(MAP.room, x, z) > -80 && Math.max(Math.abs(x), Math.abs(z)) < MAP.half,
          },
          w,
          d,
          h,
          t,
          x,
          z
        );
      }
    };
    each(MAP.houses, (O, w, d, h, t) => {
      if (t === 1) {
        this.house(O, 0, 0, w, d, h, B.style === 'flat' ? 'flat' : 'gable');
        this.house(O, 0, -d / 2 - 1.6, 4.6, 4.6, h * 2.1, B.style === 'flat' ? 'flat' : 'spire');
      } else this.house(O, 0, 0, w, d, h, B.style);
    });
    const tower = far => (O, w, d, h, t, x, z) => {
      const j = 0.9 + ((O.k * 37.1) % 1) * 0.2;
      O.wall = O.wall.map(v => v * j);
      if (t === K.roofed) {
        O.kind = FACE.old;
        this.house(O, 0, 0, w, d, h, far ? 'lot' : 'old');
        if (O.rich) this.front(O, w, d, h);
        return;
      }
      if (t === K.villa) {
        this.house(O, 0, 0, w, d, h, 'villa');
        if (O.k > 0.4) this.house(O, w * 0.3, d * 0.62, w * 0.5, d * 0.5, Math.max(3.2, h * 0.55), 'flat');
        return;
      }
      if (t === K.church) {
        O.wall = pick([0xece4d2, 0xd8c8a8, 0xb8705a], O.k);
        this.house(O, 0, 4, w, d - 9, h, 'gable');
        this.house(O, 0, -d / 2 + 3.5, 6.5, 6.5, h * 2, 'spire');
        return;
      }
      if (t === K.mast) {
        this.prism(O, 0, 0, w / 2, 0.25, 0, h, 4, [0.6, 0.62, 0.64]);
        this.tops.push([x, O.y + h, z]);
        return;
      }
      if (t >= K.glass) O.wall = pick(GLASS, O.k);
      O.kind = t === K.flat ? FACE.old : t === K.office ? FACE.office : FACE.glass;
      if (O.rich && t === K.flat) this.front(O, w, d, h);
      if (t === K.round) this.prism(O, 0, 0, w / 2, w / 2, -O.sink, h, far ? 8 : 14, O.wall, true);
      else this.house(O, 0, 0, w, d, h, far ? 'bare' : 'flat');
      if (h > 55 && O.k > 0.35) {
        O.kind = FACE.crown;
        const e = 0.25;
        for (const [p, q] of t === K.round
          ? []
          : [
              [
                [-1, 1],
                [1, 1],
              ],
              [
                [1, 1],
                [1, -1],
              ],
              [
                [1, -1],
                [-1, -1],
              ],
              [
                [-1, -1],
                [-1, 1],
              ],
            ])
          this.face(
            O,
            [
              [p[0] * (w / 2 + e), h - 2.2, p[1] * (d / 2 + e)],
              [q[0] * (w / 2 + e), h - 2.2, q[1] * (d / 2 + e)],
              [q[0] * (w / 2 + e), h + 0.4, q[1] * (d / 2 + e)],
              [p[0] * (w / 2 + e), h + 0.4, p[1] * (d / 2 + e)],
            ],
            [0.5, 0.52, 0.55],
            true
          );
      }
      if (h > 95) this.tops.push([x, O.y + h + 1, z]);
    };
    each(MAP.blocks, tower(false));
    each(MAP.farBlocks, tower(true));
    const add = (g, near, far) => {
      const mk = t => {
        const m = new THREE.Mesh(g, t);
        m.castShadow = m.receiveShadow = true;
        scene.add(m);
        return m;
      };
      this.own.push(g);
      this.cells.push({
        c: g.boundingSphere.center,
        r: g.boundingSphere.radius,
        near: mk(near),
        far: far ? mk(far) : null,
      });
    };
    const all = [...cells.values()],
      S = all.filter(b => b.idx.length);
    this.solid(S).forEach((g, i) => add(g, fine, S[i].e ? null : mat));
    for (const b of all) for (const k of ['bal', 'awn']) if (b[k].length) add(this.trim(k, b[k]), this.trimMat());
  },
  /* the squares' faces as the card takes them: one set of buffers for all, each square a run of its indices — a buffer costs the card 64 KB
     however small it is (measured: 4000 of 256 bytes, 245 MB), and a set a square were two thousand of them */
  solid(list) {
    let n = 0,
      m = 0;
    for (const b of list) {
      n += b.pos.length / 3;
      m += b.idx.length;
    }
    const pos = new Float32Array(n * 3),
      win = new Float32Array(n * 4),
      nor = new Int8Array(n * 4),
      col = new Uint16Array(n * 4),
      idx = new Uint32Array(m),
      A = {
        position: new THREE.BufferAttribute(pos, 3),
        normal: new THREE.BufferAttribute(nor, 4, true),
        color: new THREE.BufferAttribute(col, 4, true),
        win: new THREE.BufferAttribute(win, 4),
      },
      index = new THREE.BufferAttribute(idx, 1),
      p = new V3();
    let v = 0,
      f = 0;
    return list.map(b => {
      const k = b.pos.length / 3,
        g = new THREE.BufferGeometry(),
        box = new THREE.Box3();
      pos.set(b.pos, v * 3);
      win.set(b.win, v * 4);
      for (let i = 0; i < k; i++)
        for (let j = 0; j < 3; j++) {
          nor[(v + i) * 4 + j] = Math.round(b.nor[i * 3 + j] * 127);
          col[(v + i) * 4 + j] = Math.round(clamp(b.col[i * 3 + j], 0, 1) * 65535);
        }
      for (let i = 0; i < b.idx.length; i++) idx[f + i] = v + b.idx[i];
      for (const n in A) g.setAttribute(n, A[n]);
      g.setIndex(index);
      g.setDrawRange(f, b.idx.length);
      for (let i = 0; i < k; i++) box.expandByPoint(p.fromArray(b.pos, i * 3));
      const c = box.getCenter(new V3());
      let r = 0;
      for (let i = 0; i < k; i++) r = Math.max(r, p.fromArray(b.pos, i * 3).distanceToSquared(c));
      g.boundingSphere = new THREE.Sphere(c, Math.sqrt(r));
      v += k;
      f += b.idx.length;
      return g;
    });
  },
  own: [],
  /* the page's copy of the houses let go once the card has it (they never change): as large as the card's. Called after the warm-up has drawn
     everything; what it has not drawn (a shader that failed) keeps its own */
  free() {
    const K = renderer.backend;
    for (const g of this.own)
      for (const q of [...Object.values(g.attributes), g.index]) {
        const a = q.isInterleavedBufferAttribute ? q.data : q,
          d = K.has(a) && K.get(a);
        if (d && (d.buffer || d.bufferGPU)) a.array = new a.array.constructor(0);
      }
    this.own = [];
  },
  cells: [],
  /* k: pixels a metre takes 1 m away. Far squares have the plain shader and no balconies */
  lod(cam, k) {
    for (const q of this.cells) {
      const near = k / Math.max(1, q.c.distanceTo(cam) - q.r) > (q.far ? 3 : 4.5);
      q.near.visible = near;
      if (q.far) q.far.visible = !near;
    }
  },
  /* a polygon of the house's own frame: u along it, y up, v across. `win`: the metres a wall's windows or a roof's tiles are laid out by
     (stretched a little, so that whole windows fit; y -50 and less: not a wall), a random number, the kind of face + 8 × the wall's height in 1/8 m */
  bay: O =>
    O.kind === FACE.office || O.kind === FACE.glass
      ? 1.7
      : (MAP.city ? ((Math.floor(O.k * 997 + 0.5) / 997) * 31.7) % 1 : 0.5) * 1.5 + 2.25,
  face(O, P, col, wall) {
    const { b, at } = O,
      Q = this.q,
      N = P.length;
    let hi = -1e9;
    for (let i = 0; i < N; i++) {
      const q = at(P[i][0], P[i][2]);
      Q[i * 3] = q[0];
      Q[i * 3 + 1] = O.y + P[i][1];
      Q[i * 3 + 2] = q[1];
      if (P[i][1] > hi) hi = P[i][1];
    }
    const px = Q[3] - Q[0],
      py = Q[4] - Q[1],
      pz = Q[5] - Q[2],
      rx = Q[6] - Q[0],
      ry = Q[7] - Q[1],
      rz = Q[8] - Q[2];
    let nx = py * rz - pz * ry,
      ny = pz * rx - px * rz,
      nz = px * ry - py * rx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const tile = !wall && col === O.roof;
    let w = 1,
      k = 0,
      o = 0,
      kind = 0,
      ux = 0,
      uy = 0,
      uz = 0;
    if (wall || tile) {
      w = Math.sqrt(px * px + py * py + pz * pz) || 1;
      ux = px / w;
      uy = py / w;
      uz = pz / w;
    }
    if (wall) {
      kind = O.kind + 8 * Math.round(hi * 8);
      if (O.kind === FACE.rail || O.kind === FACE.cloth) k = 1;
      else {
        const c = this.bay(O);
        k = (Math.max(1, Math.round(w / c)) * c) / w;
        o = 8 * c * O.n++;
      }
    } else if (tile) {
      k = 1;
      o = 60;
      kind = FACE.tile;
    }
    const vx = ny * uz - nz * uy,
      vy = nz * ux - nx * uz,
      vz = nx * uy - ny * ux;
    const v0 = b.pos.length / 3;
    for (let j = 0; j < N; j++) {
      const e = j * 3,
        x = Q[e] - Q[0],
        y = Q[e + 1] - Q[1],
        z = Q[e + 2] - Q[2];
      b.pos.push(Q[e], Q[e + 1], Q[e + 2]);
      b.nor.push(nx, ny, nz);
      b.col.push(col[0], col[1], col[2]);
      b.win.push(
        (x * ux + y * uy + z * uz) * k + o,
        wall ? P[j][1] : tile ? -50 - Math.abs(x * vx + y * vy + z * vz) : -50,
        O.k,
        kind
      );
    }
    for (let i = 1; i < N - 1; i++) b.idx.push(v0, v0 + i, v0 + i + 1);
  },
  q: new Float64Array(96),
  /* what a front by the track has more: balconies, awnings over the shops — each a place for a model of TRIM */
  front(O, w, d, h) {
    const c = this.bay(O),
      G = 3.9,
      own2 = ((Math.floor(O.k * 997 + 0.5) / 997) * 91.3) % 1,
      fl = Math.max(1, Math.round((h - 0.35 - G) / (own2 * 0.55 + 2.68))),
      H = (h - 0.35 - G) / fl,
      r = (O.k * 57.3) % 1,
      cloth = new THREE.Color().setHex(AWN[Math.floor((O.k * 211) % AWN.length)]).toArray(),
      wall = O.wall.map(x => x * 0.92);
    if (H < 1.9) return;
    const b = O.more();
    for (const [L, D, p, q] of [
      [w, d, 1, 0],
      [w, d, -1, 0],
      [d, w, 0, -1],
      [d, w, 0, 1],
    ]) {
      // the four walls: (p, q) the way along each in the house's frame, (-q, p) outwards
      const n = Math.max(1, Math.round(L / c)),
        B = L / n,
        a = Math.atan2(O.s * p + O.c * q, O.c * p - O.s * q);
      for (let i = 0; i < n; i++) {
        const u = -L / 2 + (i + 0.5) * B,
          at = O.at(u * p - (D / 2) * q, u * q + (D / 2) * p),
          put = (list, y, col, iron) => list.push(at[0], O.y + y, at[1], a, O.k, B * 0.44, y, iron, ...col);
        if (r < 0.75 && (i * 7 + Math.floor(O.k * 90)) % 3 < 2) put(b.awn, 0, cloth, 0);
        if (r > 0.22)
          for (let j = 0; j < fl; j++) {
            if (r < 0.6 ? (i + j) % 2 : i % 2 === 0 && n > 2) continue;
            put(b.bal, G + j * H + 0.12, wall, r < 0.5 ? 0 : 1);
          }
      }
    }
  },
  /* ---- the models: corners (u half-widths along the wall, y, v outwards), what is drawn on them (`bit`: the metres along as u's share and v's,
     the height, the part: 0 the slab, 1 its underside, 2 a railing, 3 cloth) ---- */
  TRIM: (() => {
    const A = [-1, 1],
      t = 0.95,
      rail = (P, u, v) => [P, 2, u, v];
    return {
      bal: [
        [
          [
            [-1, 0, t],
            [1, 0, t],
            [1, 0, 0],
            [-1, 0, 0],
          ],
          0,
        ],
        [
          [
            [1, -0.16, t],
            [-1, -0.16, t],
            [-1, -0.16, 0],
            [1, -0.16, 0],
          ],
          1,
        ],
        [
          [
            [-1, -0.16, t],
            [1, -0.16, t],
            [1, 0, t],
            [-1, 0, t],
          ],
          0,
        ],
        ...A.map(s => [
          [
            [s, -0.16, t],
            [s, -0.16, 0],
            [s, 0, 0],
            [s, 0, t],
          ],
          0,
        ]),
        rail(
          [
            [-1, 0, t],
            [1, 0, t],
            [1, 0.95, t],
            [-1, 0.95, t],
          ],
          1,
          0
        ),
        ...A.map(s =>
          rail(
            [
              [s, 0, 0],
              [s, 0, t],
              [s, 0.95, t],
              [s, 0.95, 0],
            ],
            0,
            1
          )
        ),
      ],
      awn: [
        [
          [
            [-1, 2.75, 1.3],
            [1, 2.75, 1.3],
            [1, 3.35, 0.02],
            [-1, 3.35, 0.02],
          ],
          3,
          1,
          0,
        ],
        [
          [
            [-1, 2.5, 1.3],
            [1, 2.5, 1.3],
            [1, 2.75, 1.3],
            [-1, 2.75, 1.3],
          ],
          3,
          1,
          0,
        ],
      ],
    };
  })(),
  trimGeo(k) {
    const pos = [],
      nor = [],
      bit = [],
      idx = [],
      a = new V3(),
      b = new V3();
    for (const [P, part, u, v] of this.TRIM[k]) {
      const i = pos.length / 3;
      a.set(...P[1]).sub(b.set(...P[0]));
      a.cross(b.set(...P[2]).sub(new V3(...P[0]))).normalize();
      for (const p of P) {
        pos.push(...p);
        nor.push(a.x, a.y, a.z);
        bit.push(u ? p[0] + 1 : 0, v ? p[2] : 0, p[1], part);
      }
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    return {
      position: new THREE.Float32BufferAttribute(pos, 3),
      normal: new THREE.Float32BufferAttribute(nor, 3),
      bit: new THREE.Float32BufferAttribute(bit, 4),
      index: new THREE.BufferAttribute(new Uint16Array(idx), 1),
    };
  },
  /* a square's balconies or awnings: eleven numbers each (`front`) → the model with three instanced attributes out of one buffer */
  trim(k, L) {
    const M = this.made[k] || (this.made[k] = this.trimGeo(k)),
      g = new THREE.InstancedBufferGeometry(),
      D = new THREE.InstancedInterleavedBuffer(new Float32Array(L), 11),
      box = new THREE.Box3(),
      p = new V3();
    for (let i = 0; i < L.length; i += 11) box.expandByPoint(p.fromArray(L, i));
    for (const a of ['position', 'normal', 'bit']) g.setAttribute(a, M[a]);
    g.setIndex(M.index);
    g.setAttribute('at', new THREE.InterleavedBufferAttribute(D, 4, 0));
    g.setAttribute('how', new THREE.InterleavedBufferAttribute(D, 4, 4));
    g.setAttribute('tone', new THREE.InterleavedBufferAttribute(D, 3, 8));
    g.instanceCount = D.count;
    g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    g.boundingSphere.radius += 4;
    return g;
  },
  made: {},
  /* the edge of a roof that hangs over: a board along the eaves */
  board(O, a, b, e, f, y, all) {
    if (!O.rich) return;
    const own = O.b,
      c = [0.5, 0.47, 0.42],
      t = y - 0.2;
    O.b = O.more();
    for (const [p, q] of [
      [
        [a, f],
        [b, f],
      ],
      [
        [b, e],
        [a, e],
      ],
      ...(all
        ? [
            [
              [b, f],
              [b, e],
            ],
            [
              [a, e],
              [a, f],
            ],
          ]
        : []),
    ])
      this.face(
        O,
        [
          [p[0], t, p[1]],
          [q[0], t, q[1]],
          [q[0], y, q[1]],
          [p[0], y, p[1]],
        ],
        c
      );
    if (all)
      this.face(
        O,
        [
          [a, t, e],
          [b, t, e],
          [b, t, f],
          [a, t, f],
        ],
        c.map(x => x * 0.6)
      );
    O.b = own;
  },
  prism(O, u, v, r0, r1, y0, y1, n, col, wall) {
    const at = (i, r) => [u + Math.cos((i / n) * TAU) * r, v + Math.sin((i / n) * TAU) * r];
    for (let i = 0; i < n; i++) {
      const [a, b] = at(i, r0),
        [c, d] = at(i + 1, r0),
        [e, f] = at(i, r1),
        [g, h] = at(i + 1, r1);
      this.face(
        O,
        [
          [c, y0, d],
          [a, y0, b],
          [e, y1, f],
          [g, y1, h],
        ],
        col,
        wall
      );
    }
    this.face(
      O,
      Array.from({ length: n }, (_, i) => {
        const [a, b] = at(n - i, r1);
        return [a, y1, b];
      }),
      col.map(x => x * 0.7)
    );
  },
  house(O, u0, v0, w, d, h, style) {
    const a = u0 - w / 2,
      b = u0 + w / 2,
      e = v0 - d / 2,
      f = v0 + d / 2,
      lo = -O.sink,
      W = O.wall,
      R = O.roof;
    this.face(
      O,
      [
        [a, lo, f],
        [b, lo, f],
        [b, h, f],
        [a, h, f],
      ],
      W,
      true
    );
    this.face(
      O,
      [
        [b, lo, e],
        [a, lo, e],
        [a, h, e],
        [b, h, e],
      ],
      W,
      true
    );
    this.face(
      O,
      [
        [b, lo, f],
        [b, lo, e],
        [b, h, e],
        [b, h, f],
      ],
      W,
      true
    );
    this.face(
      O,
      [
        [a, lo, e],
        [a, lo, f],
        [a, h, f],
        [a, h, e],
      ],
      W,
      true
    );
    if (style === 'flat' || style === 'bare') {
      // plant on the roof
      const g = 0.34 + O.k * 0.16;
      this.face(
        O,
        [
          [a, h, f],
          [b, h, f],
          [b, h, e],
          [a, h, e],
        ],
        [g, g, g * 0.98]
      );
      if (h > 8 && style === 'flat') {
        const p = Math.min(w, d) * 0.22;
        this.box(
          O,
          u0 + w * 0.14,
          h,
          v0 - d * 0.1,
          p * 1.3,
          2.6,
          p,
          W.map(x => x * 0.75)
        );
        this.box(O, u0 - w * 0.24, h, v0 + d * 0.16, p * 0.7, 1.4, p * 0.8, [0.62, 0.63, 0.64]);
      }
      return;
    }
    if (style === 'spire') {
      const t = h + w * 1.7,
        g = 0.25;
      for (const [p, q] of [
        [
          [a - g, f + g],
          [b + g, f + g],
        ],
        [
          [b + g, f + g],
          [b + g, e - g],
        ],
        [
          [b + g, e - g],
          [a - g, e - g],
        ],
        [
          [a - g, e - g],
          [a - g, f + g],
        ],
      ])
        this.face(
          O,
          [
            [p[0], h, p[1]],
            [q[0], h, q[1]],
            [u0, t, v0],
          ],
          R
        );
      return;
    }
    // old houses and villas, each with a roof of its own
    if (style === 'old' || style === 'villa') {
      const r = (O.k * 13.7) % 1,
        vl = style === 'villa',
        kind = vl
          ? r < 0.4
            ? 'hip'
            : r < 0.62
              ? 'along'
              : r < 0.8
                ? 'across'
                : 'deck'
          : r < 0.3
            ? 'along'
            : r < 0.46
              ? 'hip'
              : r < 0.64
                ? 'mansard'
                : r < 0.76
                  ? 'across'
                  : r < 0.9
                    ? 'dormer'
                    : 'deck',
        g = vl ? 0.5 : 0.3,
        A = a - g,
        Z = b + g,
        E = e - g,
        F = f + g,
        y = h - 0.12;
      if (kind === 'hip') {
        this.board(O, A, Z, E, F, y, true);
        const t = h + Math.min(w * 0.3, d * 0.3, 4.6),
          s = Math.max(0, (w - d) / 2) + 0.01,
          q = Math.max(0, (d - w) / 2);
        this.face(
          O,
          [
            [A, y, F],
            [Z, y, F],
            [u0 + s, t, v0 + q],
            [u0 - s, t, v0 + q],
          ],
          R
        );
        this.face(
          O,
          [
            [Z, y, E],
            [A, y, E],
            [u0 - s, t, v0 - q],
            [u0 + s, t, v0 - q],
          ],
          R
        );
        this.face(
          O,
          [
            [Z, y, F],
            [Z, y, E],
            [u0 + s, t, v0 - q],
            [u0 + s, t, v0 + q],
          ],
          R
        );
        this.face(
          O,
          [
            [A, y, E],
            [A, y, F],
            [u0 - s, t, v0 + q],
            [u0 - s, t, v0 - q],
          ],
          R
        );
      } else if (kind === 'across') {
        const t = h + Math.min(w * 0.34, 4.8);
        this.face(
          O,
          [
            [Z, y, F],
            [Z, y, E],
            [u0, t, E],
            [u0, t, F],
          ],
          R
        );
        this.face(
          O,
          [
            [A, y, E],
            [A, y, F],
            [u0, t, F],
            [u0, t, E],
          ],
          R
        );
        this.face(
          O,
          [
            [a, h, f],
            [b, h, f],
            [u0, t - 0.1, f],
          ],
          W
        );
        this.face(
          O,
          [
            [b, h, e],
            [a, h, e],
            [u0, t - 0.1, e],
          ],
          W
        );
      } else if (kind === 'mansard') {
        const t = h + 2.9,
          i = 1.1,
          o = [
            [a, f],
            [b, f],
            [b, e],
            [a, e],
          ],
          n = [
            [a + i, f - i],
            [b - i, f - i],
            [b - i, e + i],
            [a + i, e + i],
          ];
        for (let k = 0; k < 4; k++) {
          const m = (k + 1) % 4;
          this.face(
            O,
            [
              [o[k][0], h, o[k][1]],
              [o[m][0], h, o[m][1]],
              [n[m][0], t, n[m][1]],
              [n[k][0], t, n[k][1]],
            ],
            R
          );
        }
        this.face(
          O,
          n.map(q => [q[0], t, q[1]]),
          R.map(x => x * 0.8)
        );
        for (let k = 0, m = Math.max(1, Math.round(w / 5)); k < m; k++)
          for (const s of [f - 0.75, e + 0.75]) this.box(O, a + ((k + 0.5) * w) / m, h + 0.4, s, 1.3, 1.7, 1.2, W);
      } else if (kind === 'deck') {
        const c = vl ? W : [0.72, 0.64, 0.54];
        this.face(
          O,
          [
            [a, h, f],
            [b, h, f],
            [b, h, e],
            [a, h, e],
          ],
          c
        );
        this.box(O, u0 - w * 0.2, h, v0, w * 0.34, 2.4, d * 0.5, W);
        if (O.k > 0.3) this.box(O, u0 + w * 0.22, h, v0 - d * 0.2, w * 0.26, 0.7, d * 0.2, [0.2, 0.34, 0.14]);
      } else {
        this.board(O, A, Z, E, F, y);
        const t = h + Math.min(d * lerp(0.26, 0.42, O.k), 5.4),
          m = v0;
        this.face(
          O,
          [
            [A, y, F],
            [Z, y, F],
            [Z, t, m],
            [A, t, m],
          ],
          R
        );
        this.face(
          O,
          [
            [Z, y, E],
            [A, y, E],
            [A, t, m],
            [Z, t, m],
          ],
          R
        );
        this.face(
          O,
          [
            [b, h, f],
            [b, h, e],
            [b, t - 0.1, m],
          ],
          W
        );
        this.face(
          O,
          [
            [a, h, e],
            [a, h, f],
            [a, t - 0.1, m],
          ],
          W
        );
        if (kind === 'dormer')
          for (let k = 0, n = Math.max(1, Math.round(w / 6)); k < n; k++)
            for (const s of [1, -1]) this.box(O, a + ((k + 0.5) * w) / n, h + 0.7, m + s * d * 0.3, 1.8, 1.7, 2.4, W);
      }
      if (kind !== 'deck' && (O.k * 5.3) % 1 < 0.6)
        this.box(O, u0 + w * 0.3, h + 1, v0 + d * 0.12, 0.8, Math.min(w, d) * 0.3 + 0.8, 0.8, [0.32, 0.2, 0.16]);
      return;
    }
    const lot = style === 'lot',
      ch = style === 'chalet',
      t = h + d * (lot ? 0.3 : ch ? 0.36 : 0.46),
      g = lot ? 0 : ch ? 1.1 : 0.45,
      v = lot ? 0.35 : g,
      y = h - v * (ch ? 0.72 : 0.92),
      m = v0; // a gable: the ridge along u, the eaves hanging over
    if (!lot) this.board(O, a - g, b + g, e - v, f + v, y);
    this.face(
      O,
      [
        [a - g, y, f + v],
        [b + g, y, f + v],
        [b + g, t, m],
        [a - g, t, m],
      ],
      R
    );
    this.face(
      O,
      [
        [b + g, y, e - v],
        [a - g, y, e - v],
        [a - g, t, m],
        [b + g, t, m],
      ],
      R
    );
    this.face(
      O,
      [
        [b, h, f],
        [b, h, e],
        [b, t - 0.1, m],
      ],
      W
    );
    this.face(
      O,
      [
        [a, h, e],
        [a, h, f],
        [a, t - 0.1, m],
      ],
      W
    );
    if (!lot) this.box(O, u0 + w * 0.22, t - 0.9, m + d * 0.1, 0.7, 1.6, 0.7, [0.22, 0.13, 0.1]);
  },
  box(O, u, y, v, w, h, d, col) {
    const a = u - w / 2,
      b = u + w / 2,
      e = v - d / 2,
      f = v + d / 2,
      t = y + h;
    for (const P of [
      [
        [a, y, f],
        [b, y, f],
        [b, t, f],
        [a, t, f],
      ],
      [
        [b, y, e],
        [a, y, e],
        [a, t, e],
        [b, t, e],
      ],
      [
        [b, y, f],
        [b, y, e],
        [b, t, e],
        [b, t, f],
      ],
      [
        [a, y, e],
        [a, y, f],
        [a, t, f],
        [a, t, e],
      ],
      [
        [a, t, f],
        [b, t, f],
        [b, t, e],
        [a, t, e],
      ],
    ])
      this.face(O, P, col);
  },
  /* the balconies' and awnings' material: the model turned to its wall and drawn out to its width, then the houses' colours for these parts
     (`material`: the slab, the railing's bars, the striped cloth) and nothing of their windows */
  trimMat() {
    if (this.tm) return this.tm;
    const {
        attribute,
        Fn,
        vec2,
        vec3,
        float,
        mix,
        floor,
        fract,
        abs,
        step,
        smoothstep: ss,
        fwidth,
        clamp: cl,
        texture,
        positionWorld,
        positionGeometry,
        normalGeometry,
        normalLocal,
      } = THREE.TSL,
      E = (d, f) => cl(d.div(f).add(0.5), 0, 1),
      m = (this.tm = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide })),
      P = attribute('at', 'vec4'),
      Q = attribute('how', 'vec4'),
      tone = attribute('tone', 'vec3'),
      bit = attribute('bit', 'vec4');
    m.positionNode = Fn(() => {
      const c = P.w.cos(),
        s = P.w.sin(),
        turn = v => vec3(c.mul(v.x).sub(s.mul(v.z)), v.y, s.mul(v.x).add(c.mul(v.z)));
      normalLocal.assign(turn(normalGeometry));
      return P.xyz.add(turn(positionGeometry.mul(vec3(Q.y, 1, 1))));
    })();
    const X = bit.x.mul(Q.y).add(bit.y),
      Y = Q.z.add(bit.z),
      k = floor(Q.x.mul(997).add(0.5)).div(997),
      part = floor(bit.w.add(0.5)),
      under = step(0.5, part).mul(step(part, 1.5)),
      rail = step(1.5, part).mul(step(part, 2.5)),
      cloth = step(2.5, part),
      own2 = MAP.city ? fract(k.mul(91.3)) : float(0.4),
      iron = mix(vec3(0.05, 0.055, 0.06), vec3(0.62, 0.6, 0.55), step(0.5, Q.w));
    m.colorNode = Fn(() => {
      const fx = fwidth(X).max(1e-4),
        fy = fwidth(Y).max(1e-4),
        slab = texture(TEX.noise, positionWorld.xz.div(7)).r,
        weave = texture(TEX.noise, vec2(X, Y).div(8).add(k.mul(7))).r,
        c = tone
          .mul(mix(float(1), float(0.7), under))
          .mul(mix(slab, weave, cloth).mul(0.22).add(0.88))
          .toVar(),
        bar = mix(
          E(
            abs(fract(X.div(0.14)).sub(0.5))
              .mul(0.14)
              .sub(0.035),
            fx
          ),
          float(0.5),
          ss(0.03, 0.1, fx)
        ).mul(E(float(0.95 - 0.08).sub(bit.z), fy));
      c.assign(mix(c, mix(iron, vec3(0.13, 0.12, 0.11), bar.mul(0.8)), rail));
      c.assign(
        mix(
          c,
          vec3(0.7, 0.68, 0.62),
          cloth.mul(mix(step(0.5, fract(X.div(0.62))), float(0.5), ss(0.2, 0.6, fx))).mul(step(0.35, own2))
        )
      );
      return c.mul(mix(float(1), float(0.78), U.wet));
    })();
    return m;
  },
  material(fine) {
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
        fwidth,
        clamp: cl,
        texture,
        positionWorld,
        sin,
        normalWorld,
        cameraPosition,
        normalize,
        reflect,
        dot,
        pow,
        mod,
        round,
      } = THREE.TSL,
      one = x => float(1).sub(x),
      E = (d, f) => cl(d.div(f).add(0.5), 0, 1),
      m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide });
    const W = attribute('win', 'vec4'),
      base = attribute('color', 'vec3'),
      X = W.x,
      Y = W.y,
      k = floor(W.z.mul(997).add(0.5)).div(997),
      kw = floor(W.w.add(0.5)),
      kd = mod(kw, 8),
      top = floor(kw.div(8)).div(8),
      real = step(-40, Y),
      is = n => step(n - 0.5, kd).mul(step(kd, n + 0.5)),
      old = is(FACE.old).mul(real),
      band = is(FACE.office),
      glass = is(FACE.glass),
      crown = is(FACE.crown),
      home = is(FACE.home).mul(real),
      sheer = band.add(glass),
      own = MAP.city ? fract(k.mul(31.7)) : float(0.5),
      own2 = MAP.city ? fract(k.mul(91.3)) : float(0.4);
    // storeys and bays fitted to the wall: G where the first row of windows begins, cw × ch a window's field, px py metres from its middle
    const G = mix(mix(float(3.9), float(0.3), home), float(0), sheer),
      room = top.sub(0.35).sub(G),
      n = round(room.div(mix(own2.mul(0.55).add(2.68), float(3.6), sheer))).max(1),
      ch = room.div(n).max(0.01),
      cw = mix(own.mul(1.5).add(2.25), float(1.7), sheer),
      x = X.div(cw),
      y = Y.sub(G).div(ch),
      fx = fwidth(X).max(1e-4),
      fy = fwidth(Y).max(1e-4),
      far = fx.div(cw).add(fy.div(ch)),
      soft = ss(0.35, 1, far),
      fp = fx.max(fy),
      near = one(ss(0.03, 0.12, fp)),
      mid = one(ss(0.12, 0.45, fp));
    const px = abs(fract(x).sub(0.5).mul(cw)),
      py = fract(y).sub(0.5).mul(ch),
      wall = step(0, y).mul(step(y, n)).mul(step(1.9, ch)),
      id = fract(sin(floor(x).mul(12.99).add(floor(y).mul(78.2)).add(k.mul(431))).mul(4375.5)),
      hw = own2.mul(0.13).add(0.14).mul(cw),
      hh = own.mul(0.09).add(0.22).mul(ch),
      in1 = (v, a) => one(ss(a - 0.04, a, abs(fract(v).sub(0.5))));
    const door = home.mul(step(y, 1)).mul(step(0.72, id)),
      dH = float(2.15).sub(Y),
      ax = hw.sub(px),
      ay = hh.sub(abs(py)),
      open = mix(E(ax, fx).mul(E(ay, fy)), hw.mul(hh).mul(4).div(cw.mul(ch)), soft)
        .mul(wall)
        .mul(old.add(home))
        .mul(one(door))
        .toVar(),
      leaf = E(float(0.52).sub(px), fx).mul(E(dH, fy)).mul(door).mul(one(soft)).toVar();
    const strip = mix(in1(x, 0.46).mul(in1(y, 0.29)), float(0.52), soft),
      curtain = mix(in1(x, 0.47).mul(in1(y, 0.45)), float(0.84), soft),
      sheet = mix(strip, curtain, glass).mul(sheer).mul(wall).toVar(); // offices: bands; towers: glass all over
    const bw = mix(cw, float(5.1), sheer),
      bx = abs(fract(X.div(bw)).sub(0.5)).mul(bw),
      shops = MAP.city ? old.add(sheer).mul(step(4.6, top)) : float(0),
      shop = mix(
        E(bw.mul(0.41).sub(bx), fx)
          .mul(E(Y.sub(0.45), fy))
          .mul(E(float(3).sub(Y), fy)),
        step(0.5, Y).mul(step(Y, 3)).mul(0.8),
        soft
      ).mul(shops),
      bay = fract(floor(X.div(bw)).mul(0.618).add(k));
    const tint = fract(k.mul(17.3)),
      neon = mix(mix(vec3(0.35, 0.65, 1), vec3(1, 0.35, 0.65), step(0.4, tint)), vec3(1, 0.75, 0.35), step(0.65, tint)),
      sign = E(Y.sub(3.12), fy)
        .mul(E(float(3.6).sub(Y), fy))
        .mul(E(bw.mul(0.41).sub(bx), fx))
        .mul(shops)
        .mul(step(0.45, bay))
        .mul(mid);
    const mull = E(float(0.035).sub(px), fx).max(E(float(0.025).sub(abs(py.sub(hh.mul(0.36)))), fy)),
      frame = open
        .mul(one(E(ax.sub(0.07), fx).mul(E(ay.sub(0.07), fy))).max(mull))
        .max(
          shop.mul(
            one(
              E(bw.mul(0.41).sub(0.09).sub(bx), fx)
                .mul(E(float(2.9).sub(Y), fy))
                .mul(E(Y.sub(0.55), fy))
            ).max(E(float(0.04).sub(bx), fx))
          )
        )
        .mul(near);
    if (fine)
      m.colorNode = Fn(() => {
        const P = texture(TEX.noise, positionWorld.xz.div(7)).r,
          Q = texture(TEX.noise, vec2(X, Y).div(8).add(k.mul(7))),
          c = base.mul(mix(P, Q.r, real).mul(0.22).add(0.88)).toVar(),
          plain = old.add(home),
          eave = top.sub(Y);
        c.mulAssign(mix(float(1), ss(-0.6, 1.8, Y).mul(0.2).add(0.8).mul(Q.b.mul(0.12).add(0.94)), plain)); // grime from the pavement up
        c.mulAssign(
          mix(float(1), mix(float(1.16), float(0.74), step(0.3, eave)), E(float(0.6).sub(eave), fy).mul(plain).mul(mid))
        );
        c.mulAssign(
          mix(
            float(1),
            float(1.14),
            E(float(0.11).sub(abs(Y.sub(3.78))), fy)
              .mul(old)
              .mul(shops)
              .mul(mid)
          )
        ); // a cornice and its shadow; a course over the shops
        const wood = mix(
            mix(vec3(0.06, 0.15, 0.1), vec3(0.08, 0.15, 0.27), step(0.35, own)),
            vec3(0.2, 0.07, 0.035),
            step(0.7, own)
          ),
          paint = mix(vec3(0.72, 0.71, 0.67), vec3(0.1, 0.07, 0.05), step(0.74, fract(k.mul(71.3)))),
          on = wall.mul(plain).mul(one(door));
        const out = E(hw.add(0.14).sub(px), fx)
          .mul(E(hh.add(0.14).sub(abs(py)), fy))
          .mul(on)
          .mul(mid);
        c.assign(mix(c, mix(base.mul(1.2), vec3(0.7, 0.68, 0.62), 0.45), out.mul(step(0.4, own2)).mul(0.8))); // a surround
        const shut = E(hw.mul(2).min(cw.mul(0.48)).sub(px), fx)
          .mul(one(E(ax, fx)))
          .mul(E(ay, fy))
          .mul(on)
          .mul(one(soft))
          .mul(MAP.city ? step(0.5, own2) : step(0.4, fract(k.mul(43.1))));
        c.assign(
          mix(
            c,
            wood.mul(
              mix(
                float(1),
                step(0.35, fract(Y.div(0.11)))
                  .mul(0.4)
                  .add(0.72),
                near
              )
            ),
            shut
          )
        );
        const sill = E(hw.add(0.13).sub(px), fx).mul(on).mul(near),
          sy = py.add(hh);
        c.assign(mix(c, vec3(0.62, 0.6, 0.55), sill.mul(E(float(0.05).sub(abs(sy.add(0.05))), fy))));
        c.mulAssign(one(sill.mul(E(float(0.05).sub(abs(sy.add(0.15))), fy)).mul(0.4)));
        c.assign(
          mix(
            c,
            vec3(0.03, 0.042, 0.055).mul(one(E(float(0.16).sub(ay), fy).mul(step(0, py)).mul(near).mul(0.6))),
            open.max(shop).mul(0.94)
          )
        );
        c.assign(mix(c, paint, frame));
        c.assign(
          mix(
            c,
            wood.mul(
              one(
                E(float(0.02).sub(abs(px.sub(0.2))), fx)
                  .mul(near)
                  .mul(0.5)
              )
            ),
            leaf
          )
        );
        c.assign(mix(c, mix(neon.mul(0.22), vec3(0.5, 0.46, 0.38), step(0.75, bay)), sign));
        c.mulAssign(mix(vec3(1), mix(vec3(0.16, 0.19, 0.23), vec3(0.34, 0.4, 0.45), glass), sheet.mul(0.85)));
        // railings; tiles in their rows; striped cloth
        const bar = mix(
          E(
            abs(fract(X.div(0.14)).sub(0.5))
              .mul(0.14)
              .sub(0.035),
            fx
          ),
          float(0.5),
          ss(0.03, 0.1, fx)
        ).mul(E(top.sub(0.08).sub(Y), fy));
        c.assign(mix(c, mix(base, vec3(0.13, 0.12, 0.11), bar.mul(0.8)), is(FACE.rail).mul(real)));
        const ti = is(FACE.tile).mul(one(real)),
          up = Y.negate().sub(50),
          row = floor(up.div(0.36)),
          col = X.div(0.26).add(mod(row, 2).mul(0.5)),
          tn = one(ss(0.05, 0.2, fp)),
          t1 = fract(up.div(0.36))
            .mul(0.5)
            .add(0.62)
            .mul(abs(fract(col).sub(0.5)).mul(-0.55).add(1.12)),
          t2 = fract(sin(row.mul(12.99).add(floor(col).mul(78.2))).mul(4375.5))
            .mul(0.3)
            .add(0.86);
        c.mulAssign(
          mix(
            float(1),
            mix(float(1), t1.mul(t2), tn).mul(
              texture(TEX.noise, vec2(X, up).div(11).add(k.mul(5)))
                .r.mul(0.5)
                .add(0.74)
            ),
            ti
          )
        );
        c.assign(
          mix(
            c,
            vec3(0.7, 0.68, 0.62),
            is(FACE.cloth)
              .mul(real)
              .mul(mix(step(0.5, fract(X.div(0.62))), float(0.5), ss(0.2, 0.6, fx)))
              .mul(step(0.35, own2))
          )
        );
        return c.mul(mix(float(1), float(0.78), U.wet));
      })();
    else
      m.colorNode = Fn(() =>
        base
          .mul(texture(TEX.noise, positionWorld.xz.div(7)).r.mul(0.2).add(0.86))
          .mul(
            mix(vec3(1), mix(vec3(0.2, 0.23, 0.27), vec3(0.34, 0.4, 0.45), glass), open.max(sheet).max(shop).mul(0.85))
          )
          .mul(mix(float(1), float(0.78), U.wet))
      )();
    m.emissiveNode = Fn(() => {
      const warm = mix(vec3(1, 0.56, 0.2), vec3(0.95, 0.82, 0.6), id),
        hit = open.max(sheet),
        on = mix(step(mix(float(0.5), float(0.62), sheer), id), float(0.3), soft).mul(
          fract(k.mul(53.7)).pow(2).mul(1.25).add(0.22)
        ),
        dim = fine
          ? one(frame.mul(0.9)).mul(
              mix(
                float(1),
                texture(TEX.noise, vec2(X, Y).div(2.3).add(k))
                  .r.mul(0.75)
                  .add(0.12)
                  .mul(ss(1.1, -1.1, py.div(hh)).mul(0.5).add(0.55)),
                mid
              )
            )
          : float(1); // a room, not a lamp: brighter low down, things standing about
      const e = warm
        .mul(hit)
        .mul(on)
        .mul(mix(float(MAP.city ? 0.85 : 2.2), float(0.36), sheer))
        .add(mix(vec3(1, 0.8, 0.5), neon, step(0.7, bay)).mul(fine ? shop.mul(0.5).add(sign.mul(0.7)) : shop.mul(0.6)))
        .mul(U.night)
        .mul(dim)
        .add(neon.mul(crown).mul(U.lamp).mul(2.6))
        .toVar();
      const v = normalize(positionWorld.sub(cameraPosition)),
        r = reflect(v, normalWorld);
      e.addAssign(
        (fine
          ? SKY.at(normalize(vec3(r.x, r.y.abs().add(0.04), r.z)), false, 1.2)
          : mix(mix(U.hor, U.zen, 0.4).mul(U.skyK), U.hs.mul(0.55), U.over)
        )
          .mul(
            pow(one(abs(dot(v, normalWorld))), 3)
              .mul(0.55)
              .add(0.17)
          )
          .mul(hit.max(shop))
          .mul(glass.add(band.mul(0.35)).add(old.add(home).mul(0.6)))
          .mul(dim)
      ); // glass holds the sky
      return e;
    })();
    return m;
  },
};
