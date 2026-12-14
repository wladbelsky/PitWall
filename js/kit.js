'use strict';
/* ===== The kit everything trackside is built from =====
   One writer of geometry and one material: what a face is made of is its kind (KIND), drawn in the shader from its own metres.
     KIT.open(); KIT.frame(…); KIT.box(…) …; KIT.mesh(scene)
   A place is (u along, h up, v across) in the frame last set; `KIT.at` may be any function, so a building can follow a bend.   */
const KIND = {
  plain: 0,
  concrete: 1,
  glass: 2,
  sign: 3,
  screen: 4,
  tyre: 5,
  seat: 6,
  rib: 7,
  lamp: 8,
  cloth: 9,
  room: 10,
  steel: 11,
};
const KIT = {
  b: null,
  at: null,
  hex: new Map(),
  list: [],
  open() {
    this.b = { pos: [], nor: [], col: [], kit: [] };
    return this.b;
  },
  frame(x, y, z, ux, uz, vx, vz) {
    this.at = (u, h, v) => [x + ux * u + vx * v, y + h, z + uz * u + vz * v];
  },
  turn(x, y, z, a) {
    const c = Math.cos(a),
      s = Math.sin(a);
    this.frame(x, y, z, c, s, -s, c);
  },
  c(h) {
    if (typeof h !== 'number') return h;
    let q = this.hex.get(h);
    if (!q) this.hex.set(h, (q = new THREE.Color(h).toArray()));
    return q;
  },
  /* a flat polygon; `uv` [[u, v]…] its own metres (else measured along its first edge) */
  face(P, col, kind = 0, uv = null, r = 0) {
    const { pos, nor, col: cc, kit } = this.b,
      Q = P.map(p => this.at(p[0], p[1], p[2])),
      a = Q[0],
      b = Q[1],
      c = Q[2],
      k = this.c(col);
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
      ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
      nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    if (!uv) {
      const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1,
        x = [(b[0] - a[0]) / w, (b[1] - a[1]) / w, (b[2] - a[2]) / w],
        y = [ny * x[2] - nz * x[1], nz * x[0] - nx * x[2], nx * x[1] - ny * x[0]];
      uv = Q.map(q => [
        (q[0] - a[0]) * x[0] + (q[1] - a[1]) * x[1] + (q[2] - a[2]) * x[2],
        Math.abs((q[0] - a[0]) * y[0] + (q[1] - a[1]) * y[1] + (q[2] - a[2]) * y[2]),
      ]);
    }
    for (let i = 1; i < P.length - 1; i++)
      for (const j of [0, i, i + 1]) {
        pos.push(Q[j][0], Q[j][1], Q[j][2]);
        nor.push(nx, ny, nz);
        cc.push(k[0], k[1], k[2]);
        kit.push(uv[j][0], uv[j][1], kind, r);
      }
  },
  /* a box on its base's middle */
  box(u, h, v, w, t, d, col, kind = 0, r = 0, skip = '') {
    const a = u - w / 2,
      b = u + w / 2,
      e = v - d / 2,
      f = v + d / 2,
      y = h + t,
      F = (P, k) => {
        if (!skip.includes(k)) this.face(P, col, kind, null, r);
      };
    F(
      [
        [a, h, f],
        [b, h, f],
        [b, y, f],
        [a, y, f],
      ],
      'f'
    );
    F(
      [
        [b, h, e],
        [a, h, e],
        [a, y, e],
        [b, y, e],
      ],
      'b'
    );
    F(
      [
        [b, h, f],
        [b, h, e],
        [b, y, e],
        [b, y, f],
      ],
      'r'
    );
    F(
      [
        [a, h, e],
        [a, h, f],
        [a, y, f],
        [a, y, e],
      ],
      'l'
    );
    F(
      [
        [a, y, f],
        [b, y, f],
        [b, y, e],
        [a, y, e],
      ],
      't'
    );
    if (skip.includes('u')) return;
    F(
      [
        [a, h, e],
        [b, h, e],
        [b, h, f],
        [a, h, f],
      ],
      'd'
    );
  },
  /* a round bar, smooth */
  rod(p, q, r0, r1, n, col, kind = 0, cap = false) {
    const A = this.at(...p),
      B = this.at(...q),
      d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
      l = Math.hypot(...d) || 1;
    d.forEach((x, i) => {
      d[i] = x / l;
    });
    const s = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0],
      u = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]],
      m = Math.hypot(...u);
    u.forEach((x, i) => {
      u[i] = x / m;
    });
    const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]],
      k = this.c(col),
      { pos, nor, col: cc, kit } = this.b;
    const put = (i, t) => {
      const a = (i / n) * TAU,
        c = Math.cos(a),
        z = Math.sin(a),
        N = [0, 1, 2].map(j => u[j] * c + w[j] * z),
        R = t ? r1 : r0,
        O = t ? B : A;
      pos.push(O[0] + N[0] * R, O[1] + N[1] * R, O[2] + N[2] * R);
      nor.push(...N);
      cc.push(...k);
      kit.push((i / n) * TAU * r0, t * l, kind, 0);
    };
    for (let i = 0; i < n; i++)
      for (const [a, t] of [
        [i, 0],
        [i + 1, 0],
        [i + 1, 1],
        [i, 0],
        [i + 1, 1],
        [i, 1],
      ])
        put(a, t);
    if (cap)
      for (const [O, R, g] of [
        [B, r1, 1],
        [A, r0, -1],
      ])
        for (let i = 0; i < n; i++)
          for (const e of [null, i, i + 1]) {
            const a = ((e || 0) / n) * TAU,
              c = e === null ? 0 : Math.cos(a) * R,
              z = e === null ? 0 : Math.sin(a) * R;
            pos.push(O[0] + u[0] * c + w[0] * z, O[1] + u[1] * c + w[1] * z, O[2] + u[2] * c + w[2] * z);
            nor.push(d[0] * g, d[1] * g, d[2] * g);
            cc.push(...k);
            kit.push(c, z, kind, 0);
          }
  },
  /* a square bar between two places */
  beam(p, q, t, col, kind = KIND.steel) {
    const A = this.at(...p),
      B = this.at(...q),
      d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
      l = Math.hypot(...d) || 1,
      x = d.map(v => v / l),
      s = Math.abs(x[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
    let u = [x[1] * s[2] - x[2] * s[1], x[2] * s[0] - x[0] * s[2], x[0] * s[1] - x[1] * s[0]];
    const m = Math.hypot(...u);
    u = u.map(v => ((v / m) * t) / 2);
    const w = [x[1] * u[2] - x[2] * u[1], x[2] * u[0] - x[0] * u[2], x[0] * u[1] - x[1] * u[0]],
      keep = this.at,
      P = (O, a, b) => [O[0] + u[0] * a + w[0] * b, O[1] + u[1] * a + w[1] * b, O[2] + u[2] * a + w[2] * b];
    this.at = (a, b, c) => [a, b, c];
    for (const [a, b, c, e] of [
      [-1, -1, 1, -1],
      [1, -1, 1, 1],
      [1, 1, -1, 1],
      [-1, 1, -1, -1],
    ])
      this.face([P(A, a, b), P(B, a, b), P(B, c, e), P(A, c, e)], col, kind);
    this.at = keep;
  },
  /* a truss: four chords and the zigzag between them; from p to q, w wide and t tall, along which v is across */
  truss(p, q, w, t, step, d, col) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]),
      n = Math.max(2, Math.round(L / step)),
      P = (i, h, s) => [lerp(p[0], q[0], i / n), lerp(p[1], q[1], i / n) + h, lerp(p[2], q[2], i / n) + (s * w) / 2];
    const along = Math.abs(q[0] - p[0]) >= Math.abs(q[2] - p[2]),
      X = (i, h, s) =>
        along
          ? P(i, h, s)
          : [lerp(p[0], q[0], i / n) + (s * w) / 2, lerp(p[1], q[1], i / n) + h, lerp(p[2], q[2], i / n)];
    for (const s of [-1, 1]) for (const h of [0, t]) this.beam(X(0, h, s), X(n, h, s), d, col);
    for (let i = 0; i < n; i++) {
      for (const s of [-1, 1]) this.beam(X(i, i % 2 ? t : 0, s), X(i + 1, i % 2 ? 0 : t, s), d * 0.6, col);
      this.beam(X(i, t, -1), X(i, t, 1), d * 0.6, col);
    }
  },
  /* a company's board, or one of the small signs (KIT.MARK); P: bottom left, bottom right, top right, top left as it is read */
  // crop: a share of a small cell left out each side (a digit drawn bigger)
  sign(P, cell, small, crop = 0) {
    const w = small === 2 ? 2 : 1,
      R = this.row(cell),
      [a, b, c, d] = small
        ? [(cell % 16) / 16, this.cellV(cell)[0], ((cell % 16) + w) / 16, this.cellV(cell)[1]]
        : this.board(cell),
      e = 0.002 + crop / 16;
    this.face(P, 0xffffff, KIND.sign, [
      [a + e, b + e],
      [c - e, b + e],
      [c - e, d - e],
      [a + e, d - e],
    ]);
  },
  // a small cell's row in the atlas (of 16): 0–63 the last four rows, 64–127 the four over them (the pit lane's signs; the boards end at row 8)
  row: k => (k < 64 ? 12 + (k >> 4) : 8 + ((k - 64) >> 4)),
  MARK: {
    pitPlate: 64,
    pitEnd: 66,
    pitDisc: 68,
    pitDiscEnd: 69,
    no: n => n - 1,
    200: 32,
    150: 33,
    100: 34,
    50: 35,
    right: 36,
    left: 37,
    check: 38,
    P: 39,
    SC: 40,
    // a countdown board of a circuit's kind (st: 1 white with black digits; st >> 1 the shape — 0 square, 1 wide on posts, 2 wide on the ground — a wide
    // one two cells, 2 : 1): black square 32–35, white square 41–44, black wide 48–55, white wide 56–63
    at: (m, st) => {
      const i = [200, 150, 100, 50].indexOf(m);
      return st & 6 ? 48 + (st & 1) * 8 + 2 * i : st & 1 ? 41 + i : 32 + i;
    },
    // one digit of an upright board on a fence (FENCES.mark `vert`): black on white 1–9 the posts' numbers and 30 the nought; white on black 31 45 46 47 (0 1 2 5)
    digit: (d, white) => (white ? (d ? d - 1 : 30) : { 0: 31, 1: 45, 2: 46, 5: 47 }[d]),
  },
  /* the geometry put together → a mesh (or just the geometry) */
  geo(b = this.b) {
    const g = new THREE.BufferGeometry();
    for (const [n, a, m] of [
      ['position', b.pos, 3],
      ['normal', b.nor, 3],
      ['color', b.col, 3],
      ['kit', b.kit, 4],
    ])
      g.setAttribute(n, new THREE.Float32BufferAttribute(a, m));
    g.computeBoundingSphere();
    return g;
  },
  mesh(root, o = {}) {
    if (!this.b.pos.length) return null;
    const m = new THREE.Mesh(this.geo(), o.mat || this.mat());
    m.castShadow = o.shadow !== false;
    m.receiveShadow = true;
    root.add(m);
    return m;
  },
  /* near it is drawn in full, further off as `far`, then not at all. px: pixels a metre takes where one gives way to the next */
  lod(near, far, a, b) {
    const s = (near || far).geometry.boundingSphere;
    this.list.push({ c: s.center, r: s.radius, near, far, a, b });
  },
  see(cam, k) {
    for (const q of this.list) {
      const px = k / Math.max(1, q.c.distanceTo(cam) - q.r);
      if (q.near) q.near.visible = px > q.a;
      if (q.far) q.far.visible = px <= q.a && px > q.b;
    }
  },

  /* ---- the boards, all on one picture: the companies three a row (8 : 1, up to 54), then 64 small signs ---- */
  /* the picture is 2048 × AH: the companies' boards on top, three a row, 24 rows (72 companies: the user, 2026-12-10, two of every trade); under them the
     small cells of 128 px (signs, digits), 16 a row, their rows 8 … 15 (KIT.row) */
  AH: 3072,
  board(i) {
    const u = (i % 3) / 3,
      y = (Math.floor(i / 3) * 2048) / 24;
    return [u, 1 - (y + 2048 / 24) / this.AH, u + 1 / 3, 1 - y / this.AH];
  }, // a company's board on the picture: u0 v0 u1 v1
  cellY(k) {
    return 2048 + (this.row(k) - 8) * 128;
  }, // a small cell's top in pixels; its v bottom and top:
  cellV(k) {
    const y = this.cellY(k);
    return [1 - (y + 128) / this.AH, 1 - y / this.AH];
  },
  atlas() {
    if (this.tex) return this.tex;
    const S = 2048,
      c = document.createElement('canvas'),
      g = c.getContext('2d'),
      css = LOGO.css;
    c.width = S;
    c.height = this.AH;
    const F = LOGO.FACE;
    BRANDS.forEach((b, i) => {
      const w = S / 3,
        h = S / 24,
        x = (i % 3) * w,
        y = Math.floor(i / 3) * h;
      g.fillStyle = css(b.bg);
      g.fillRect(x, y, w, h);
      g.save();
      g.translate(x + w / 2, y + h / 2);
      LOGO.draw(g, i, w * 0.86, h * 0.74);
      g.restore();
    });
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const cell = (k, f) => {
        g.save();
        g.translate((k % 16) * 128, this.cellY(k));
        f();
        g.restore();
      },
      text = (t, bg, fg, s) => {
        g.fillStyle = bg;
        g.fillRect(0, 0, 128, 128);
        g.fillStyle = fg;
        g.font = F[0].replace('%', s);
        g.fillText(t, 64, 70);
      };
    for (let n = 1; n <= 30; n++) cell(n - 1, () => text(n, '#f4f6f8', '#14161a', n > 9 ? 76 : 92));
    for (const [n, s] of [
      [200, 54],
      [150, 54],
      [100, 54],
      [50, 72],
    ])
      cell(this.MARK[n], () => text(n, '#14161a', '#f4f6f8', s));
    cell(30, () => text(0, '#f4f6f8', '#14161a', 92));
    for (const d of [0, 1, 2, 5]) cell(this.MARK.digit(d, false), () => text(d, '#14161a', '#f4f6f8', 92)); // the upright boards' digits
    const rim = (w, c) => {
      g.strokeStyle = c;
      g.lineWidth = 6;
      g.strokeRect(5, 5, w - 10, 118);
    }; // the white countdown boards edged in black; the wide ones two cells
    [200, 150, 100, 50].forEach((n, i) => {
      cell(this.MARK.at(n, 1), () => {
        text(n, '#f4f6f8', '#14161a', n === 50 ? 72 : 54);
        rim(128, '#14161a');
      });
      for (const st of [2, 3])
        cell(this.MARK.at(n, st), () => {
          const [bg, fg] = st & 1 ? ['#f4f6f8', '#14161a'] : ['#14161a', '#f4f6f8'];
          g.fillStyle = bg;
          g.fillRect(0, 0, 256, 128);
          g.fillStyle = fg;
          g.font = F[0].replace('%', 92);
          g.fillText(n, 128, 72);
          if (st & 1) rim(256, fg);
        });
    });
    for (const [k, d] of [
      [36, 1],
      [37, -1],
    ])
      cell(k, () => {
        g.fillStyle = '#c8201c';
        g.fillRect(0, 0, 128, 128);
        g.strokeStyle = '#fff';
        g.lineWidth = 26;
        g.beginPath();
        for (const o of [-26, 26]) {
          g.moveTo(64 - d * 22 + o, 10);
          g.lineTo(64 + d * 22 + o, 64);
          g.lineTo(64 - d * 22 + o, 118);
        }
        g.stroke();
      });
    cell(38, () => {
      for (let i = 0; i < 64; i++) {
        g.fillStyle = (i + (i >> 3)) % 2 ? '#14161a' : '#f4f6f8';
        g.fillRect((i % 8) * 16, (i >> 3) * 16, 16, 16);
      }
    });
    cell(39, () => text('P', '#1f5fb8', '#fff', 92));
    cell(40, () => {
      text('SC', '#f4f6f8', '#14161a', 74);
      g.strokeStyle = '#14161a';
      g.lineWidth = 7;
      g.strokeRect(8, 8, 112, 112);
    }); // the safety car's board (MARSH)
    // the pit lane's speed limit (PITS.signs): a round sign (60 in a red ring; its end, grey with three bars) and a plate of two cells, the sign and its words
    const disc = (x, end) => {
      g.fillStyle = end ? '#f4f6f8' : '#c8201c';
      g.beginPath();
      g.arc(x, 64, 60, 0, TAU);
      g.fill();
      g.fillStyle = '#f4f6f8';
      g.beginPath();
      g.arc(x, 64, end ? 56 : 45, 0, TAU);
      g.fill();
      if (end) {
        g.strokeStyle = '#a4a9ae';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(x, 64, 56, 0, TAU);
        g.stroke();
      }
      g.fillStyle = end ? '#9ba0a6' : '#14161a';
      g.font = F[0].replace('%', 58);
      g.fillText('60', x, 70);
      if (end) {
        g.strokeStyle = '#2a2d31';
        g.lineWidth = 7;
        for (const o of [-16, 0, 16]) {
          g.beginPath();
          g.moveTo(x - 34 + o, 98 + o * 0);
          g.lineTo(x + 34 + o, 30);
          g.stroke();
        }
      }
    };
    cell(this.MARK.pitDisc, () => {
      g.fillStyle = '#f4f6f8';
      g.fillRect(0, 0, 128, 128);
      disc(64, false);
    });
    cell(this.MARK.pitDiscEnd, () => {
      g.fillStyle = '#f4f6f8';
      g.fillRect(0, 0, 128, 128);
      disc(64, true);
    });
    for (const [k, end] of [
      [this.MARK.pitPlate, false],
      [this.MARK.pitEnd, true],
    ])
      cell(k, () => {
        g.fillStyle = '#f4f6f8';
        g.fillRect(0, 0, 256, 128);
        g.strokeStyle = '#14161a';
        g.lineWidth = 6;
        g.strokeRect(4, 4, 248, 120);
        g.save();
        g.translate(64, 64);
        g.scale(0.82, 0.82);
        g.translate(-64, -64);
        disc(64, end);
        g.restore();
        g.fillStyle = '#14161a';
        g.font = F[0].replace('%', 40);
        if (end) g.fillText('END', 186, 68);
        else {
          g.fillText('PIT', 186, 46);
          g.fillText('LANE', 186, 92);
        }
      });
    const t = (this.tex = new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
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
        fwidth,
        clamp: cl,
        texture,
        sin,
        normalWorld,
        positionWorld,
        cameraPosition,
        normalize,
        reflect,
        dot,
        pow,
        max,
        faceDirection,
      } = THREE.TSL,
      one = x => float(1).sub(x),
      E = (d, f) => cl(d.div(f).add(0.5), 0, 1),
      m = (this.m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide })),
      tex = this.atlas();
    const K = attribute('kit', 'vec4'),
      base = attribute('color', 'vec3'),
      u = K.x,
      v = K.y,
      kd = floor(K.z.add(0.5)),
      r = K.w,
      is = n => step(n - 0.5, kd).mul(step(kd, n + 0.5)),
      fu = fwidth(u).max(1e-4),
      fv = fwidth(v).max(1e-4),
      fp = max(fu, fv),
      near = one(ss(0.03, 0.12, fp)),
      mid = one(ss(0.12, 0.5, fp)),
      glass = is(KIND.glass),
      screen = is(KIND.screen),
      hash = (a, b) => fract(sin(a.mul(12.99).add(b.mul(78.2))).mul(4375.5));
    const pane = E(
        abs(fract(u.div(1.5)).sub(0.5))
          .mul(-1.5)
          .add(0.7),
        fu
      ).mul(
        E(
          abs(fract(v.div(3.2)).sub(0.5))
            .mul(-3.2)
            .add(1.5),
          fv
        )
      ),
      gl = mix(float(0.85), pane, mid).mul(glass),
      sg = texture(tex, vec2(u, v));
    // a crowd on its seats: one in r of them taken, each in a colour of its own; stairs every 11 m
    const seat = is(KIND.seat),
      cell = floor(u.div(0.54)),
      row = floor(v),
      id = hash(cell, row),
      stairs = step(abs(fract(u.div(11)).sub(0.5)).mul(11), 0.6),
      here = step(id, r).mul(one(stairs)),
      far = ss(0.25, 0.9, fp),
      who = fract(id.mul(91.7)),
      hue = mix(
        mix(
          mix(
            mix(vec3(0.7, 0.68, 0.64), vec3(0.5, 0.07, 0.05), step(0.3, who)),
            vec3(0.06, 0.14, 0.4),
            step(0.46, who)
          ),
          vec3(0.6, 0.4, 0.06),
          step(0.62, who)
        ),
        vec3(0.06, 0.065, 0.075),
        step(0.74, who)
      ),
      man = E(
        abs(fract(u.div(0.54)).sub(0.5))
          .mul(-0.54)
          .add(0.23),
        fu
      ),
      face = step(0.72, fract(v.add(0.5))).mul(one(far));
    m.colorNode = Fn(() => {
      const n = texture(TEX.noise, vec2(u, v).div(6).add(r.mul(7))),
        c = base.mul(n.r.mul(0.14).add(0.93)).toVar(),
        con = is(KIND.concrete);
      c.mulAssign(
        mix(
          float(1),
          n.g
            .mul(0.35)
            .add(0.78)
            .mul(one(aaLine(fract(u.div(3)).sub(0.5).mul(3), 0.03).mul(0.4))),
          con
        )
      );
      c.mulAssign(
        mix(
          float(1),
          mix(
            float(0.92),
            sin(u.mul(TAU / 0.25))
              .mul(0.16)
              .add(0.92),
            mid
          ),
          is(KIND.rib)
        )
      );
      c.assign(mix(c, vec3(0.028, 0.038, 0.05), gl));
      c.assign(mix(c, mix(vec3(0.05), sg.rgb, step(0, faceDirection)), is(KIND.sign))); // its back is plain
      c.assign(mix(c, vec3(0.012), screen));
      const tyre = abs(fract(u.div(0.62)).sub(0.5)).mul(2),
        ring = abs(fract(v.div(0.24)).sub(0.5)).mul(2);
      c.mulAssign(
        mix(float(1), mix(float(0.7), one(pow(tyre, 4).mul(0.8)).mul(one(pow(ring, 5).mul(0.65))), mid), is(KIND.tyre))
      );
      c.assign(
        mix(
          c,
          mix(
            mix(
              c.mul(
                step(abs(fract(u.div(0.54)).sub(0.5)), 0.42)
                  .mul(0.3)
                  .add(0.75)
              ),
              vec3(0.4),
              stairs
            ),
            mix(hue, vec3(0.42, 0.24, 0.16), face),
            here.mul(mix(man, float(0.88), far))
          ),
          seat
        )
      );
      return c.mul(mix(float(1), float(0.78), U.wet.mul(one(is(KIND.sign).max(screen)))));
    })();
    m.emissiveNode = Fn(() => {
      const V = normalize(positionWorld.sub(cameraPosition)),
        R = reflect(V, normalWorld),
        e = SKY.at(normalize(vec3(R.x, R.y.abs().add(0.04), R.z)), false, 1.2)
          .mul(
            pow(one(abs(dot(V, normalWorld))), 3)
              .mul(0.6)
              .add(0.14)
          )
          .mul(gl)
          .toVar();
      e.addAssign(
        vec3(1, 0.7, 0.38)
          .mul(gl)
          .mul(U.lamp)
          .mul(
            mix(
              step(0.4, hash(floor(u.div(1.5)), floor(v.div(3.2)).add(floor(r.mul(31).add(0.5))))),
              float(0.6),
              one(mid)
            )
          )
          .mul(texture(TEX.noise, vec2(u, v).div(13)).g.mul(0.9).add(0.2))
          .mul(0.36)
      );
      e.addAssign(base.mul(is(KIND.lamp)).mul(mix(float(0.5), float(3), U.lamp)));
      e.addAssign(base.mul(is(KIND.room)).mul(mix(float(0.42), float(0.36), U.lamp)));
      e.addAssign(sg.rgb.mul(is(KIND.sign)).mul(step(0, faceDirection)).mul(U.lamp).mul(0.16));
      e.addAssign(base.mul(is(KIND.cloth)).mul(U.hs).mul(0.12));
      // a screen: the order of the race in rows, or a company's board, by turns
      const t = floor(U.T.div(7).add(r.mul(9))),
        q = v.mul(11),
        ro = floor(q),
        h = hash(ro, t),
        bar = step(0.2, fract(q)).mul(step(fract(q), 0.78)),
        words = step(0.16, u)
          .mul(step(u, h.mul(0.3).add(0.36)))
          .add(step(0.74, u).mul(step(u, 0.92))),
        tag = step(0.05, u).mul(step(u, 0.11)),
        list = mix(vec3(0.03, 0.05, 0.09), mix(vec3(0.9), vec3(1, 0.75, 0.1), step(0.94, h)), bar.mul(words)).add(
          vec3(fract(h.mul(7.3)), fract(h.mul(3.1)), fract(h.mul(5.7)))
            .mul(bar)
            .mul(tag)
        ),
        k = floor(hash(t, r.mul(3)).mul(24)),
        ad = texture(
          tex,
          vec2(
            u
              .mul(0.496)
              .add(0.002)
              .add(fract(k.mul(0.5))),
            one(
              floor(k.mul(0.5))
                .add(one(v.sub(0.36).div(0.28).clamp(0.02, 0.98)))
                .div(16)
            )
          )
        ).rgb;
      e.addAssign(
        mix(list, ad, step(0.55, hash(t, r)))
          .mul(screen)
          .mul(mix(float(1.15), float(0.75), U.night))
      );
      return e;
    })();
    return m;
  },
  /* chain-link: seen through, more so far away */
  net() {
    if (this.nm) return this.nm;
    const { attribute, float, vec2, fract, abs, smoothstep: ss, fwidth, texture, max } = THREE.TSL,
      K = attribute('kit', 'vec4'),
      m = (this.nm = new THREE.MeshLambertNodeMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })),
      a = K.x.add(K.y).div(0.09),
      b = K.x.sub(K.y).div(0.09),
      l = x => float(1).sub(ss(0.1, 0.24, abs(fract(x).sub(0.5)))),
      f = fwidth(K.x).max(fwidth(K.y));
    m.colorNode = col3(0x9aa2a6);
    m.opacityNode = THREE.TSL.mix(max(l(a), l(b)).mul(0.85), float(0.2), ss(0.012, 0.045, f));
    return m;
  },
};
