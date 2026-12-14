'use strict';
/* ===== The base drawn: the grounds, the buildings at their levels =====
   Built with KIT on the one level site MAP.plots found (js/base.js, SITE): the way in from the paddock, the gate, the avenue and the street
   with their kerbs, pavements and markings, the car park off the avenue, lawns, trees, hedges, lamps, the fence; every building on its
   plot, its front to the street (a bare plot has its sign, one going up its scaffolding and a crane).
   Seen mostly from above, so the roofs are worked: parapets, roof lights, plant, solar panels, the team's stripe.
   Drawn again when a level is reached or a project begins. Site frame: u along the track, v away from it, h up from the site's level.
   A building's frame: u along its front, v into it (0 the front), h up. The site is level: nothing here can sink into the land.   */
const HQV = {
  g: null,
  scene: null,
  key: '',
  C: {
    wall: 0xe6e8ea,
    wall2: 0xcdd1d6,
    dark: 0x2b3037,
    roof: 0x5d646c,
    roofL: 0xb1b5ba,
    metal: 0x8d959e,
    glass: 0x1c2733,
    tar: 0x46474b,
    pave: 0xb9b5ab,
    pave2: 0xcfcabd,
    kerb: 0xd6d3ca,
    line: 0xeeeeea,
    green: 0x3b6a31,
    sun: 0x15284c,
  },
  build(scene) {
    this.scene = scene;
    this.draw();
  },
  /* drawn again only when something changed */
  sync() {
    const t = GAME.team,
      k = JSON.stringify([t.hq, t.build && [t.build.k, t.build.lv]]);
    if (k !== this.key) this.draw();
  },
  /* the flags before the offices: the paint's colours, three bands each (the user: they were black and white) — a group of their own, built again
     when repainted (PADDOCK.garage), not the whole base with them */
  flags() {
    const t = GAME.team,
      S = MAP.site;
    if (!t || !S || !this.scene) return;
    const pal = t.paint ? t.paint.pal : [t.col || 0xd0312a, this.C.line, this.C.dark],
      k = pal.join();
    if (this.fg && this.flagK === k) return;
    this.flagK = k;
    if (this.fg) {
      this.fg.traverse(o => {
        if (o.geometry) o.geometry.dispose();
      });
      this.scene.remove(this.fg);
    }
    const ou = SITE.rows.b.offices,
      st = SITE.street;
    KIT.open();
    this.site();
    for (let i = 0; i < 3; i++) {
      const u = ou + 11 + i * 2.6,
        a = pal[i % 3],
        b = pal[(i + 1) % 3];
      KIT.box(u + 1, 8.3, st + 7.4, 2, 0.43, 0.03, a, KIND.cloth);
      KIT.box(u + 1, 8.73, st + 7.4, 2, 0.44, 0.03, b, KIND.cloth);
      KIT.box(u + 1, 9.17, st + 7.4, 2, 0.43, 0.03, a, KIND.cloth);
    }
    const g = (this.fg = new THREE.Group());
    KIT.mesh(g);
    this.scene.add(g);
  },
  draw() {
    const t = GAME.team,
      S = MAP.site;
    if (!t || !S) return;
    this.key = JSON.stringify([t.hq, t.build && [t.build.k, t.build.lv]]);
    const col = t.col || 0xd0312a;
    if (this.g) {
      this.g.traverse(o => {
        if (o.geometry) o.geometry.dispose();
      });
      this.scene.remove(this.g);
    }
    const g = (this.g = new THREE.Group());
    this.scene.add(g);
    KIT.open();
    this.r = mulberry32(t.seed * 31 + 7);
    this.grounds(col);
    for (const P of MAP.hq) {
      KIT.frame(P.x, P.y, P.z, P.ux, P.uz, P.vx, P.vz);
      const lv = BASE.lv(t, P.k),
        up = t.build && t.build.k === P.k ? t.build.lv : 0;
      KIT.box(0, -0.42, P.D / 2 - 2.6, P.L + 3, 0.5, P.D + 7.2, 0xa9a69e, KIND.concrete); // its apron, out to the pavement
      if (lv) this[P.k](P, lv, col);
      else if (!up) this.plot(P, col);
      if (up) this.scaffold(P, up);
    }
    KIT.mesh(g);
    KIT.open();
    this.fence(true);
    KIT.mesh(g, { mat: KIT.net(), shadow: false });
    this.flagK = null;
    this.flags();
  },
  site() {
    const S = MAP.site;
    KIT.frame(S.x, S.y, S.z, S.ux, S.uz, S.vx, S.vz);
  },
  /* a flat piece of ground, its top `top` above the site */
  slab(u0, v0, u1, v1, c, top = 0.1, kind = 0) {
    KIT.box((u0 + u1) / 2, top - 0.5, (v0 + v1) / 2, Math.abs(u1 - u0), 0.5, Math.abs(v1 - v0), c, kind);
  },
  quad(P, c, k = 0) {
    KIT.face(P, c, k);
    KIT.face(P.slice().reverse(), c, k);
  },

  /* a car in the car park (the user: more detail), on its asphalt (`g`: its top, 0.1 up — the wheels sank into it): nose to the hedge (f: +1 or −1 along v), parked in by its driver. Four kinds — a saloon, a
     hatchback, a tall one, a van — of a body, a cabin of glass with pillars and a roof, wheels, lamps both ends, bumpers, mirrors */
  car(u, v, f, c, kind) {
    const K = KIT,
      C = this.C,
      g = 0.1,
      L = [4.5, 4.0, 4.6, 4.9][kind],
      H = [0.72, 0.74, 0.9, 1.05][kind],
      top = g + [1.42, 1.46, 1.68, 1.98][kind],
      hw = kind > 1 ? 0.92 : 0.88,
      y0 = g + (kind > 1 ? 0.36 : 0.28),
      n = v + (f * L) / 2,
      t = v - (f * L) / 2;
    // the cabin: from where the windscreen starts to where the back glass ends, along v (a van's runs nearly to its back)
    const cf = [0.36, 0.3, 0.32, 0.28][kind],
      cb = [0.2, 0.06, 0.06, 0.04][kind],
      cn = v + f * (L / 2 - L * cf),
      ct = t + f * L * cb,
      sl = kind === 3 ? 0.3 : 0.55,
      rn = cn - f * sl,
      rt = ct + f * (kind === 1 || kind === 3 ? 0.08 : 0.42),
      yb = y0 + H,
      glass = C.glass;
    K.box(u, y0, v, hw * 2, H, L, c, 0, 0.05);
    K.box(u, y0 - 0.06, n - f * 0.06, hw * 2 + 0.04, 0.26, 0.16, 0x1d1e21);
    K.box(u, y0 - 0.06, t + f * 0.06, hw * 2 + 0.04, 0.26, 0.16, 0x1d1e21); // body, bumpers
    for (const s of [-1, 1]) {
      K.face(
        [
          [u + s * hw * 0.98, yb, cn],
          [u + s * hw * 0.98, yb, ct],
          [u + s * (hw - 0.12), top, rt],
          [u + s * (hw - 0.12), top, rn],
        ],
        glass,
        KIND.glass
      );
    } // the side glass
    K.face(
      [
        [u - hw * 0.98, yb, cn],
        [u + hw * 0.98, yb, cn],
        [u + hw - 0.12, top, rn],
        [u - hw + 0.12, top, rn],
      ],
      glass,
      KIND.glass
    );
    K.face(
      [
        [u + hw * 0.98, yb, ct],
        [u - hw * 0.98, yb, ct],
        [u - hw + 0.12, top, rt],
        [u + hw - 0.12, top, rt],
      ],
      glass,
      KIND.glass
    ); // front, back glass
    K.face(
      [
        [u - hw + 0.12, top, rn],
        [u + hw - 0.12, top, rn],
        [u + hw - 0.12, top, rt],
        [u - hw + 0.12, top, rt],
      ],
      c
    ); // the roof
    for (const s of [-1, 1])
      for (const z of [cn, (rn + rt) / 2, ct])
        K.beam(
          [u + s * hw * 0.99, yb, z],
          [u + s * (hw - 0.115), top, z + (z === cn ? -f * sl : z === ct ? f * (rt - ct) * f : 0)],
          0.05,
          z === (rn + rt) / 2 ? 0x1d1e21 : c
        ); // pillars
    for (const s of [-1, 1])
      for (const z of [n - f * L * 0.2, t + f * L * 0.18])
        K.rod(
          [u + s * (hw + 0.04), g + 0.34, z],
          [u + s * (hw - 0.2), g + 0.34, z],
          0.34,
          0.34,
          10,
          0x18191b,
          KIND.tyre,
          true
        ); // wheels
    for (const s of [-1, 1]) {
      K.box(u + s * (hw - 0.3), y0 + H - 0.24, n + f * 0.02, 0.38, 0.13, 0.03, 0xf2efe2, KIND.lamp);
      K.box(u + s * (hw - 0.26), y0 + H - 0.26, t - f * 0.02, 0.32, 0.12, 0.03, 0xb81c1c, KIND.lamp);
      K.box(u + s * (hw + 0.07), yb + 0.08, cn - f * 0.12, 0.14, 0.1, 0.06, c);
    } // lamps, mirrors
    K.box(u, y0 + 0.22, n + f * 0.02, hw * 0.9, 0.18, 0.03, 0x222327); // the grille
  },
  /* ---- the grounds ---- */
  grounds(col) {
    const S = MAP.site,
      C = this.C,
      A = SITE.gate,
      st = SITE.street,
      hw = S.W / 2,
      D = S.D,
      K = SITE.park,
      r = this.r;
    this.site();
    // lawn all over, mown in stripes: whatever grew here before, the grounds are the team's
    const lawn = MAP.B.pal.mown;
    for (let k = 0, n = Math.round(D / 7); k < n; k++)
      this.slab(
        -hw + 0.6,
        0.6 + (k * (D - 1.2)) / n,
        hw - 0.6,
        0.6 + ((k + 1) * (D - 1.2)) / n,
        lawn,
        0.035 + (k % 2) * 0.002,
        k % 2 ? KIND.concrete : 0
      );
    // the street across, from the avenue in from the gate to a place to turn at the far end: a T where they meet (the user: the street went on past
    // the avenue and into the fence, nowhere); the pavement of the avenue's outer side turns the corner and runs on along the street
    this.slab(A - 3.5, st - 3.5, hw - 14, st + 3.5, C.tar);
    this.slab(A - 3.5, 0, A + 3.5, st, C.tar);
    KIT.rod([hw - 16, -0.4, st], [hw - 16, 0.1, st], 9, 9, 28, C.tar, 0, true);
    KIT.rod([hw - 16, 0.1, st], [hw - 16, 0.22, st], 3, 3, 16, C.green, 0, true);
    for (const s of [-1, 1]) {
      const a = st + s * 3.5,
        b = st + s * 5.6;
      if (s < 0) this.slab(A + 3.5, a, hw - 26, b, C.pave, 0.17);
      else this.slab(A - 5.4, a, hw - 26, b, C.pave, 0.17);
      this.slab(s < 0 ? A + 3.5 : A - 3.5, a, hw - 26, a + s * 0.22, C.kerb, 0.2);
    }
    for (const s of [-1, 1]) {
      const top = s < 0 ? st + 3.5 : st - 5.6;
      this.slab(A + s * 3.5, 6, A + s * 5.4, s < 0 ? st + 5.6 : top, C.pave, 0.17);
      this.slab(A + s * 3.5, 6, A + s * 3.72, top, C.kerb, 0.2);
    }
    for (let u = A + 6; u < hw - 28; u += 7) this.slab(u, st - 0.08, u + 3, st + 0.08, C.line, 0.106);
    /* from past the avenue: the street's line began where the street did before, and a dash was left in the junction and on the lawn (the user) */ for (
      let v = 8;
      v < st - 8;
      v += 7
    )
      this.slab(A - 0.08, v, A + 0.08, v + 3, C.line, 0.106);
    this.slab(A - 3.3, st - 4.6, A - 0.1, st - 4.2, C.line, 0.106);
    // the car park, off the avenue: its way in, bays on both sides of an aisle, a hedge round it
    const u0 = K.u - K.L / 2,
      u1 = K.u + K.L / 2,
      v0 = K.v,
      v1 = K.v + K.D,
      vm = (v0 + v1) / 2;
    this.slab(u0, v0, u1, v1, C.tar);
    this.slab(A + 3.5, vm - 3.2, u0, vm + 3.2, C.tar);
    this.slab(A + 3.5, vm - 3.2, A + 3.72, vm + 3.2, C.tar, 0.21);
    const n = Math.floor(K.L / 2.7),
      paint = [0xf2f2f0, 0x1b1c1f, 0x9aa1a9, 0x7a1b1b, 0x1d3a6b, 0x4a5a3a, 0xc8b89a, 0xd8d8d4];
    for (let i = 0; i <= n; i++)
      for (const [a, b] of [
        [v0 + 0.4, v0 + 5.4],
        [v1 - 5.4, v1 - 0.4],
      ])
        this.slab(u0 + (i * K.L) / n - 0.06, a, u0 + (i * K.L) / n + 0.06, b, C.line, 0.106);
    for (let i = 0; i < n; i++)
      for (const row of [0, 1]) {
        if (r() < 0.3) continue;
        const u = u0 + ((i + 0.5) * K.L) / n,
          v = row ? v1 - 2.9 : v0 + 2.9,
          c = paint[Math.floor(r() * paint.length)];
        this.car(u, v, row ? 1 : -1, c, Math.floor(r() * 4));
      }
    for (const [a, b, c, d] of [
      [u0 - 1, v0 - 1, u1 + 1, v0 - 0.3],
      [u0 - 1, v1 + 0.3, u1 + 1, v1 + 1],
      [u1 + 0.3, v0 - 1, u1 + 1, v1 + 1],
    ])
      KIT.box((a + c) / 2, 0, (b + d) / 2, c - a, 1, d - b, C.green);
    // in front of the offices: a square of pale stone, the flags, the team's board, benches
    const ou = SITE.rows.b.offices;
    this.slab(ou - 19, st + 5.6, ou + 19, SITE.back - 0.2, C.pave2, 0.15, KIND.concrete);
    for (let k = 0; k < 6; k++) this.slab(ou - 2.7 + k * 0.9, st - 3.3, ou - 2.2 + k * 0.9, st + 3.3, C.line, 0.106);
    for (let i = 0; i < 3; i++) {
      const u = ou + 11 + i * 2.6;
      KIT.beam([u, 0, st + 7.4], [u, 10, st + 7.4], 0.07, 0xdfe3e7);
      KIT.box(u + 0.04, 9.6, st + 7.4, 0.08, 0.05, 0.05, 0xdfe3e7);
    } // the poles; their flags: `flags`
    KIT.box(ou - 13, 0.15, st + 7, 5, 1.6, 0.5, C.dark);
    KIT.box(ou - 13, 0.5, st + 6.72, 4.4, 0.9, 0.06, col);
    for (const u of [ou - 5, ou + 5]) {
      KIT.box(u, 0.15, st + 7.6, 2.2, 0.45, 0.6, 0x8a6b4a);
      KIT.box(u, 0.15, st + 9.2, 2.4, 0.6, 2.4, C.kerb);
      this.bush(u, st + 9.2, 2.6);
    }
    // trees: a row inside the fence all round, the street planted where no door opens on it
    for (let u = -hw + 9; u < hw - 6; u += 11) {
      this.fir(u, D - 5.5);
      if (Math.abs(u - A) > 13) this.fir(u, 4.6);
    }
    for (let v = 16; v < D - 12; v += 11) {
      this.fir(-hw + 5.5, v);
      if (Math.abs(v - st) > 15) this.fir(hw - 5.5, v);
    }
    const busy = (u, row) =>
      Math.abs(u - A) < 9 ||
      MAP.hq.some(P => {
        const su = (P.x - S.x) * S.ux + (P.z - S.z) * S.uz,
          f = P.vx * S.vx + P.vz * S.vz > 0 ? 1 : -1;
        return f === row && Math.abs(u - su) < P.L / 2 + 4;
      }) ||
      (row > 0 && Math.abs(u - ou) < 22);
    for (let u = -hw + 14; u < hw - 30; u += 9)
      for (const row of [-1, 1])
        if (!busy(u, row) && !(row < 0 && u > u0 - 4 && u < u1 + 4 && false)) this.plane(u, st + row * 8.6);
    for (let u = -hw + 18, k = 0; u < hw - 30; u += 26, k++) {
      const s = k % 2 ? 1 : -1;
      if (Math.abs(u - A) < 6) continue;
      this.lamp(u, st + s * 4.6, -s);
    }
    for (let v = 14; v < st - 10; v += 22) this.lamp(A + 4.5, v, 0, -1);
    this.gate(col);
    this.fence(false);
    this.wayIn();
  },
  fir(u, v) {
    const h = 6.5 + this.r() * 3;
    KIT.rod([u, 0, v], [u, 1.7, v], 0.22, 0.18, 6, 0x4a3a2a);
    KIT.rod([u, 1.2, v], [u, h, v], 1.35 + this.r() * 0.4, 0.05, 8, this.r() < 0.5 ? 0x2c5529 : 0x38662f, 0, true);
  },
  /* a trimmed street tree: a ball on a stem */
  plane(u, v) {
    const h = 2.3 + this.r() * 0.5,
      c = this.r() < 0.5 ? 0x4f7d3a : 0x5c8a40;
    KIT.rod([u, 0, v], [u, h + 0.6, v], 0.16, 0.13, 6, 0x5a4632);
    KIT.rod([u, h, v], [u, h + 1.5, v], 0.5, 1.75, 9, c, 0, true);
    KIT.rod([u, h + 1.5, v], [u, h + 3.3, v], 1.75, 0.35, 9, c, 0, true);
  },
  bush(u, v, h) {
    KIT.rod([u, 0.6, v], [u, 0.6 + h * 0.5, v], 0.5, 1.0, 8, this.C.green, 0, true);
    KIT.rod([u, 0.6 + h * 0.5, v], [u, 0.6 + h, v], 1.0, 0.2, 8, this.C.green, 0, true);
  },
  /* a street lamp at u v, its arm reaching dv (or du) over the road */
  lamp(u, v, dv, du = 0) {
    const C = this.C;
    KIT.beam([u, 0, v], [u, 6.2, v], 0.09, C.metal);
    KIT.beam([u, 6.2, v], [u + du * 1.6, 6.4, v + dv * 1.6], 0.06, C.metal);
    KIT.box(u + du * 1.6, 6.26, v + dv * 1.6, 0.6, 0.16, 0.6, 0xfff2d0, KIND.lamp);
  },
  gate(col) {
    const C = this.C,
      A = SITE.gate;
    for (const s of [-1, 1]) {
      KIT.box(A + s * 5.6, 0, 1.2, 1, 3.3, 1, C.wall2, KIND.concrete);
      KIT.box(A + s * 5.6, 3.3, 1.2, 1.25, 0.2, 1.25, C.dark);
    }
    KIT.box(A + 4.5, 0, 2.4, 0.4, 1.2, 0.4, C.line);
    for (let i = 0; i < 9; i++) KIT.box(A + 4.2 - i * 0.95 - 0.47, 1, 2.4, 0.95, 0.14, 0.14, i % 2 ? C.line : col); // the barrier
    KIT.box(A + 8.4, 0, 4.4, 3, 2.7, 3, C.wall, KIND.concrete);
    KIT.box(A + 8.4, 1, 2.86, 2.5, 1.1, 0.06, C.glass, KIND.glass);
    KIT.box(A + 6.86, 1, 4.4, 0.06, 1.1, 2.4, C.glass, KIND.glass);
    KIT.box(A + 8.4, 2.7, 4.2, 3.8, 0.2, 4, C.dark); // the gatehouse
    KIT.box(A - 11, 0, -0.6, 6, 0.5, 0.8, C.wall2, KIND.concrete);
    KIT.box(A - 11, 0.5, -0.6, 5.4, 1.7, 0.4, C.dark);
    KIT.box(A - 11, 0.9, -0.83, 4.6, 0.9, 0.05, col); // the name by the road
  },
  /* the fence all round, a gap at the gate. net: the mesh between the posts (a material of its own) */
  fence(net) {
    const S = MAP.site,
      hw = S.W / 2 - 1.2,
      D = S.D - 1.2,
      A = SITE.gate,
      C = this.C;
    this.site();
    for (const [a, b] of [
      [
        [-hw, 1.2],
        [hw, 1.2],
      ],
      [
        [hw, 1.2],
        [hw, D],
      ],
      [
        [hw, D],
        [-hw, D],
      ],
      [
        [-hw, D],
        [-hw, 1.2],
      ],
    ]) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.round(L / 3),
        at = k => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      for (let k = 0; k < n; k++) {
        const p = at(k),
          q = at(k + 1);
        if (a[1] === 1.2 && b[1] === 1.2 && Math.abs((p[0] + q[0]) / 2 - A) < 6) continue;
        if (net)
          this.quad(
            [
              [p[0], 0.1, p[1]],
              [q[0], 0.1, q[1]],
              [q[0], 2.4, q[1]],
              [p[0], 2.4, p[1]],
            ],
            0xffffff
          );
        else {
          KIT.beam([p[0], 0, p[1]], [p[0], 2.5, p[1]], 0.05, C.metal);
          KIT.beam([p[0], 2.42, p[1]], [q[0], 2.42, q[1]], 0.03, C.metal);
        }
      }
    }
  },
  /* the road from the gate to the paddock, outside the fence: it follows the land, which MAP.plots made level under it */
  wayIn() {
    const S = MAP.site,
      C = this.C,
      A = SITE.gate,
      L = S.road || 0;
    if (L < 2) {
      this.site();
      return;
    }
    KIT.at = (a, b, c) => [a, b, c];
    const P = (u, v, e) => {
        const x = S.x + S.ux * u + S.vx * v,
          z = S.z + S.uz * u + S.vz * v;
        return [x, e, z];
      },
      n = Math.ceil(L / 2),
      Y = [];
    for (let i = 0; i <= n; i++) {
      const v = (-i * L) / n,
        c = P(A, v, 0);
      let y = -1e9;
      for (const o of [-3.5, 0, 3.5]) {
        const q = P(A + o, v, 0);
        y = Math.max(y, groundH(q[0], q[2]));
      }
      Y.push(i ? y + 0.12 : S.y + 0.1);
    }
    for (let i = 0; i < n; i++) {
      const a = (-i * L) / n,
        b = (-(i + 1) * L) / n;
      this.quad([P(A - 3.5, a, Y[i]), P(A + 3.5, a, Y[i]), P(A + 3.5, b, Y[i + 1]), P(A - 3.5, b, Y[i + 1])], C.tar);
      for (const s of [-3.5, 3.5])
        this.quad(
          [P(A + s, a, Y[i]), P(A + s, b, Y[i + 1]), P(A + s, b, Y[i + 1] - 0.9), P(A + s, a, Y[i] - 0.9)],
          C.tar
        );
      for (const s of [-3.2, 3.2])
        this.quad(
          [
            P(A + s - 0.08, a, Y[i] + 0.012),
            P(A + s + 0.08, a, Y[i] + 0.012),
            P(A + s + 0.08, b, Y[i + 1] + 0.012),
            P(A + s - 0.08, b, Y[i + 1] + 0.012),
          ],
          C.line
        );
    }
    this.site();
  },

  /* ---- a plot, a building going up ---- */
  part: [0, 0.55, 0.77, 1],
  sz(P, lv) {
    return [P.L * this.part[lv], P.D * this.part[lv]];
  },
  plot(P, col) {
    const u = -P.L / 2 + 3,
      C = this.C;
    KIT.box(0, 0.08, P.D / 2, P.L - 2, 0.03, P.D - 2, 0x8b8578);
    for (const s of [0, 1.6]) KIT.box(u + s, 0, 1, 0.14, 2.4, 0.14, C.metal, KIND.steel);
    KIT.box(u + 0.8, 1.3, 0.92, 2.6, 1.3, 0.08, col);
    KIT.box(u + 0.8, 1.5, 0.86, 2.1, 0.2, 0.02, C.line);
    for (const [a, b] of [
      [-1, 0],
      [1, 0],
      [-1, 1],
      [1, 1],
    ])
      KIT.box(a * (P.L / 2 - 0.6), 0, 0.6 + b * (P.D - 1.2), 0.3, 0.6, 0.3, 0xef7b22);
  },
  scaffold(P, lv) {
    const [w, d] = this.sz(P, lv),
      H = P.k === 'offices' ? lv * 7 : P.k === 'tunnel' ? 8 : 9,
      col = 0xb9bcc0,
      n = Math.max(2, Math.round(w / 6)),
      m = Math.max(2, Math.round(d / 6));
    for (let i = 0; i <= n; i++)
      for (const v of [0.4, d]) KIT.beam([-w / 2 + (i * w) / n, 0, v], [-w / 2 + (i * w) / n, H, v], 0.12, col);
    for (let j = 0; j <= m; j++)
      for (const u of [-w / 2, w / 2])
        KIT.beam([u, 0, 0.4 + (j * (d - 0.4)) / m], [u, H, 0.4 + (j * (d - 0.4)) / m], 0.12, col);
    for (let y = 2; y <= H; y += 2) {
      for (const v of [0.4, d]) KIT.beam([-w / 2, y, v], [w / 2, y, v], 0.1, col);
      for (const u of [-w / 2, w / 2]) KIT.beam([u, y, 0.4], [u, y, d], 0.1, col);
    }
    KIT.box(0, 0, d / 2 + 0.2, w * 0.9, Math.min(3, H * 0.3), d * 0.88, 0xbdb7aa, KIND.concrete);
    const cu = w / 2 - 4,
      cv = d + 3,
      ch = H + 14;
    KIT.truss([cu, 0, cv], [cu, ch, cv], 1.6, 1.6, 2.5, 0.14, 0xf2c21a);
    KIT.truss([cu - 24, ch, cv], [cu + 7, ch, cv], 1.2, 1.4, 2.5, 0.12, 0xf2c21a);
    KIT.box(cu + 6, ch - 2.5, cv, 3, 2.4, 2.4, 0x55595f);
    KIT.beam([cu - 18, ch, cv], [cu - 18, H + 3, cv], 0.05, 0x222222);
    KIT.box(cu - 18, H + 1.5, cv, 1.6, 1.5, 1.6, 0x8a6b3a);
    KIT.box(-w / 2 + 3.5, 0, d + 2.2, 6, 2.6, 2.4, 0xd8d2c0); // the site office
  },

  /* ---- what buildings are made of ---- */
  /* walls on a dark plinth; v0: where its front is */
  walls(u, v0, w, d, h, col, kind = KIND.concrete) {
    KIT.box(u, 0, v0 + d / 2, w, h, d, col, kind);
    KIT.box(u, 0, v0 + d / 2, w + 0.14, 0.7, d + 0.14, this.C.dark);
  },
  /* a flat roof with its parapet. o: sky n roof lights, sun solar panels, plant n units, mark the team's stripe, dark a dark deck */
  roof(u, v0, w, d, h, o = {}) {
    const C = this.C,
      vc = v0 + d / 2;
    KIT.box(u, h, vc, w - 0.3, 0.2, d - 0.3, o.dark ? C.roof : C.roofL);
    for (const [du, dv, a, b] of [
      [0, -d / 2 + 0.17, w, 0.34],
      [0, d / 2 - 0.17, w, 0.34],
      [-w / 2 + 0.17, 0, 0.34, d],
      [w / 2 - 0.17, 0, 0.34, d],
    ])
      KIT.box(u + du, h, vc + dv, a, 0.7, b, o.rim || C.wall);
    if (o.sky)
      for (let i = 0; i < o.sky; i++) {
        const x = u - w / 2 + ((i + 0.5) * w) / o.sky;
        KIT.box(x, h + 0.2, vc, Math.min(3, (w / o.sky) * 0.4), 0.45, d * 0.62, C.metal);
        KIT.box(x, h + 0.65, vc, Math.min(2.6, (w / o.sky) * 0.34), 0.06, d * 0.58, C.glass, KIND.glass);
      }
    if (o.sun)
      for (let v = v0 + 1.6; v < v0 + d - 3; v += 2.5) {
        this.quad(
          [
            [u - w * 0.42, h + 0.3, v],
            [u + w * 0.42, h + 0.3, v],
            [u + w * 0.42, h + 1.05, v + 1.7],
            [u - w * 0.42, h + 1.05, v + 1.7],
          ],
          C.sun,
          KIND.glass
        );
        this.quad(
          [
            [u - w * 0.42, h + 0.2, v + 1.7],
            [u + w * 0.42, h + 0.2, v + 1.7],
            [u + w * 0.42, h + 1.05, v + 1.7],
            [u - w * 0.42, h + 1.05, v + 1.7],
          ],
          C.metal
        );
      } // and their backs, seen from behind
    for (let i = 0; i < (o.plant || 0); i++) {
      const x = u + (this.r() - 0.5) * w * 0.7,
        v = vc + (this.r() - 0.5) * d * 0.6;
      KIT.box(x, h + 0.2, v, 2.4, 1.2, 1.7, 0x9aa1a9, KIND.rib);
      KIT.rod([x + 0.5, h + 1.4, v], [x + 0.5, h + 1.55, v], 0.5, 0.5, 8, C.dark, 0, true);
    }
    if (o.mark) {
      KIT.box(u, h + 0.2, vc, w * 0.62, 0.025, Math.min(3, d * 0.16), o.mark);
      KIT.box(u, h + 0.2, vc + Math.min(3, d * 0.16) * 0.9, w * 0.62, 0.025, 0.5, C.line);
    }
  },
  band(u, h, w, t, v = -0.07) {
    KIT.box(u, h, v, w, t, 0.12, this.C.glass, KIND.glass);
  },
  /* roller doors along a front, a stripe of the team's colour over each */
  doors(u, w, n, hgt, col, v = -0.07) {
    for (let i = 0; i < n; i++) {
      const x = u - w / 2 + ((i + 0.5) * w) / n,
        dw = Math.min(5.4, w / n - 1.3);
      KIT.box(x, 0, v, dw, hgt, 0.12, this.C.dark, KIND.rib);
      KIT.box(x, hgt, v - 0.02, dw + 0.5, 0.3, 0.16, col);
    }
  },

  /* ---- the buildings: each its own shape ---- */
  workshop(P, lv, col) {
    // a hall of ribbed metal with roller doors and a canopy, a glazed office wing, roof lights
    const C = this.C,
      [w, d] = this.sz(P, lv),
      h = [0, 6.2, 7.6, 9][lv],
      o = Math.min(11, w * 0.26),
      hw = w - o,
      hu = -o / 2;
    this.walls(hu, 0, hw, d, h, C.metal, KIND.rib);
    this.roof(hu, 0, hw, d, h, { sky: lv + 1, plant: lv, mark: col, dark: true, rim: C.wall2 });
    this.doors(hu, hw - 2, lv + 1, 5, col);
    if (lv >= 2) {
      KIT.box(hu, 5.5, -2.2, hw - 3, 0.22, 4.4, C.dark);
      for (const s of [-1, 1]) KIT.box(hu + s * (hw / 2 - 2), 0, -4.2, 0.22, 5.5, 0.22, C.metal, KIND.steel);
    }
    const ou = w / 2 - o / 2,
      oh = h - 1.4;
    this.walls(ou, 1.2, o, d - 1.2, oh, C.wall);
    this.band(ou, 1, o - 1.4, 1.5, 1.13);
    if (lv >= 2) this.band(ou, 3.6, o - 1.4, 1.5, 1.13);
    this.roof(ou, 1.2, o, d - 1.2, oh, { plant: 1 });
    KIT.box(ou, oh - 0.75, 1.1, o, 0.5, 0.1, col);
    if (lv >= 3) {
      KIT.box(-w / 2 - 2.2, 0, d * 0.6, 3.4, 3, 5, C.wall2, KIND.rib);
      KIT.rod([-w / 2 - 2.2, 3, d * 0.3], [-w / 2 - 2.2, 7.5, d * 0.3], 0.45, 0.45, 10, C.metal, 0, true);
    }
  },
  offices(P, lv, col) {
    // glass floors on a concrete frame, fins on the front, the top floor set back; a canopy over the door; solar panels
    const C = this.C,
      [w, d] = this.sz(P, lv),
      f = [0, 2, 4, 6][lv],
      fh = 3.6,
      h = f * fh;
    KIT.box(0, 0, d / 2, w, h - 0.05, d, C.glass, KIND.glass);
    for (let i = 0; i <= f; i++)
      KIT.box(0, Math.max(0, i * fh - 0.35), d / 2, w + 0.5, 0.35, d + 0.5, C.wall, KIND.concrete);
    for (let u = -w / 2; u <= w / 2 + 0.01; u += w / Math.round(w / 2.6))
      KIT.box(u, 0, -0.32, 0.18, h - 0.02, 0.6, C.wall2);
    KIT.box(-w / 2 + 2.3, 0, d * 0.62, 5.2, h + 2.6, d * 0.5, C.wall, KIND.concrete);
    KIT.box(-w / 2 + 2.3, h + 2.6, d * 0.62, 5.5, 0.2, d * 0.5 + 0.3, C.dark); // the core: stairs and lifts, standing out of the glass (in its plane the two faces flickered: the user)
    if (lv >= 2) {
      const pw = w * 0.62,
        pu = w * 0.14;
      KIT.box(pu, h, d * 0.55, pw, 3.3, d * 0.6, C.glass, KIND.glass);
      this.roof(pu, d * 0.25, pw + 0.4, d * 0.6 + 0.4, h + 3.3, { plant: 2 });
      this.roof(w * 0.1, 0, w * 0.8, d * 0.24, h, {});
      KIT.box(pu, h + 3.5, d * 0.27, pw * 0.7, 1.7, 0.3, col);
    } else {
      this.roof(1.3, 0, w - 2.6, d, h, { sun: true });
      KIT.box(2, h + 0.7, 0.4, w * 0.5, 1.5, 0.3, col);
    }
    KIT.box(w * 0.14, 3.2, -2.4, w * 0.34, 0.3, 4.8, C.wall);
    for (const s of [-1, 1]) KIT.box(w * 0.14 + s * w * 0.15, 0, -4.5, 0.24, 3.2, 0.24, C.metal, KIND.steel);
    KIT.box(w * 0.14, 0, -0.1, 3, 2.6, 0.14, C.dark);
  },
  sim(P, lv, col) {
    // a white box lifted on columns over a glass foyer, a black band of windows round it; at the top a dome
    const C = this.C,
      [w, d] = this.sz(P, lv),
      h = [0, 4.6, 5.6, 6.4][lv],
      lift = lv >= 2 ? 3.2 : 0;
    if (lift) {
      for (const [a, b] of [
        [-1, 0.12],
        [1, 0.12],
        [-1, 0.88],
        [1, 0.88],
        [0, 0.12],
        [0, 0.88],
      ])
        KIT.box(a * (w / 2 - 1.2), 0, d * b, 0.55, lift, 0.55, C.wall2, KIND.concrete);
      KIT.box(-w * 0.18, 0, d * 0.55, w * 0.4, lift, d * 0.5, C.glass, KIND.glass);
    }
    KIT.box(0, lift, d / 2, w, h, d, C.wall, KIND.concrete);
    KIT.box(0, lift + h * 0.34, d / 2, w + 0.12, h * 0.36, d + 0.12, C.glass, KIND.glass);
    this.roof(0, 0, w, d, lift + h, { plant: lv, mark: col });
    KIT.box(w / 2 - 2.2, lift + h - 1, -0.1, 3.2, 0.55, 0.1, col);
    if (!lift) KIT.box(-w * 0.2, 0, -0.08, 2.4, 2.5, 0.12, C.dark);
    if (lv >= 3) {
      const x = -w * 0.22,
        y = lift + h + 0.2;
      KIT.rod([x, y, d * 0.5], [x, y + 1.4, d * 0.5], 3.4, 2.9, 18, 0xeef0f2, 0, true);
      KIT.rod([x, y + 1.4, d * 0.5], [x, y + 2.6, d * 0.5], 2.9, 1.2, 18, 0xeef0f2, 0, true);
    }
  },
  tunnel(P, lv, col) {
    // the tube on its feet, the fan house at one end, the settling chamber at the other, a control room in front
    const C = this.C,
      len = P.L * this.part[lv] - 8,
      r = [0, 2.4, 3, 3.7][lv],
      v = P.D * 0.62,
      y = r + 1;
    KIT.rod([-len / 2, y, v], [len / 2 - 7, y, v], r, r, 22, 0xd5d9de, 0, true);
    KIT.rod([len / 2 - 7, y, v], [len / 2 - 1, y, v], r, r * 1.45, 22, 0xb7bdc4, 0, true);
    KIT.box(len / 2 + 1.4, 0, v, 4.8, y + r * 1.5 + 0.4, r * 3.1, C.wall2, KIND.rib);
    this.roof(len / 2 + 1.4, v - r * 1.55, 4.8, r * 3.1, y + r * 1.5 + 0.4, { dark: true });
    for (let i = 0; i < 4; i++) {
      const x = -len / 2 + 3 + (i * (len - 12)) / 3;
      KIT.rod([x - 0.3, y, v], [x + 0.3, y, v], r + 0.16, r + 0.16, 22, C.dark, 0, true);
      KIT.box(x, 0, v, 0.7, y - r + 0.3, r * 1.5, C.dark);
    }
    this.walls(-len / 2 - 3, v - r - 1.6, 6, r * 2 + 3.2, y * 2 + 1.2, C.metal, KIND.rib);
    this.roof(-len / 2 - 3, v - r - 1.6, 6, r * 2 + 3.2, y * 2 + 1.2, { plant: 1, dark: true });
    KIT.box(-len * 0.08, y + r - 0.25, v, len * 0.3, 0.55, 0.9, col);
    if (lv >= 2) {
      const cw = Math.min(16, len * 0.36),
        cd = v - r - 1.2;
      this.walls(0, 0, cw, cd, 4.4, C.wall);
      this.band(0, 1, cw - 1.6, 2.4);
      this.roof(0, 0, cw, cd, 4.4, { sun: lv >= 3, plant: lv >= 3 ? 0 : 1 });
      KIT.box(cw / 2 - 1.8, 3.2, -0.1, 2.6, 0.5, 0.1, col);
    }
  },
  tyres(P, lv, col) {
    // racks of tyres under a roof; then a shed with a ridge and an open bay where the racks show
    const C = this.C,
      [w, d] = this.sz(P, lv),
      stack = (u, v, n) => KIT.rod([u, 0.1, v], [u, 0.1 + n * 0.3, v], 0.34, 0.34, 10, 0x1b1c1f, KIND.tyre, true),
      rack = (u0, v, n) => {
        for (let i = 0; i < n; i++) stack(u0 + i * 0.8, v, 4 + ((i * 7) % 3));
      };
    if (lv === 1) {
      KIT.box(0, 4, d / 2, w, 0.3, d, C.roof);
      KIT.box(0, 4.3, d / 2, w * 0.7, 0.03, 1.4, col);
      for (const a of [-1, 0, 1])
        for (const b of [0, 1]) KIT.box(a * (w / 2 - 0.3), 0, 0.3 + b * (d - 0.6), 0.25, 4, 0.25, C.metal, KIND.steel);
      for (let j = 0; j < 3; j++) rack(-w / 2 + 1, 2 + (j * (d - 4)) / 2, Math.floor(w / 0.8) - 2);
      return;
    }
    const h = lv === 2 ? 6 : 7.4,
      bay = w * 0.3,
      sw = w - bay,
      su = -bay / 2,
      rise = 1.7;
    this.walls(su, 0, sw, d, h, 0x7d8690, KIND.rib);
    this.quad(
      [
        [su - sw / 2 - 0.3, h, -0.3],
        [su + sw / 2 + 0.3, h, -0.3],
        [su + sw / 2 + 0.3, h + rise, d / 2],
        [su - sw / 2 - 0.3, h + rise, d / 2],
      ],
      C.roof,
      KIND.rib
    );
    this.quad(
      [
        [su + sw / 2 + 0.3, h, d + 0.3],
        [su - sw / 2 - 0.3, h, d + 0.3],
        [su - sw / 2 - 0.3, h + rise, d / 2],
        [su + sw / 2 + 0.3, h + rise, d / 2],
      ],
      C.roof,
      KIND.rib
    );
    for (const s of [-1, 1])
      this.quad(
        [
          [su + (s * sw) / 2, h, 0],
          [su + (s * sw) / 2, h, d],
          [su + (s * sw) / 2, h + rise, d / 2],
        ],
        0x7d8690
      );
    KIT.box(w / 2 - bay / 2, h - 0.6, d / 2, bay, 0.35, d, C.roof);
    for (const b of [0, 1]) KIT.box(w / 2 - 0.3, 0, 0.3 + b * (d - 0.6), 0.3, h - 0.6, 0.3, C.metal, KIND.steel);
    for (let j = 0; j < 3; j++) rack(w / 2 - bay + 0.9, 2 + (j * (d - 4)) / 2, Math.floor(bay / 0.8) - 1);
    this.doors(su, sw - 2, lv, 4.6, col);
    KIT.box(su - sw / 2 + 3, h - 1.3, -0.1, 4, 0.9, 0.1, col);
  },
  transport(P, lv, col) {
    // a tall garage with doors the trucks fit; beside it the yard where they stand, noses to the street
    const C = this.C,
      [w, d] = this.sz(P, lv),
      h = [0, 6.6, 8, 9.4][lv],
      gw = w * 0.56,
      gu = -w / 2 + gw / 2;
    this.walls(gu, 1, gw, d - 1, h, C.wall2, KIND.rib);
    this.roof(gu, 1, gw, d - 1, h, { sun: lv >= 2, plant: 1 });
    this.doors(gu, gw - 1.6, Math.max(1, lv), 5.6, col, 0.93);
    KIT.box(gu, h - 1.2, 0.9, gw, 0.5, 0.1, col);
    const yu = w / 2 - (w - gw) / 2;
    KIT.box(yu, 0.08, d / 2, w - gw - 1, 0.025, d - 1, C.tar);
    for (let i = 0; i <= lv; i++)
      this.slab(yu - lv * 2.1 + i * 4.2 - 0.06, 0.8, yu - lv * 2.1 + i * 4.2 + 0.06, d - 0.8, C.line, 0.125); // the bays (2 cm over the tarmac: 2 mm flickered from afar)
    for (let i = 0; i < lv; i++) {
      const u = yu - (lv - 1) * 2.1 + i * 4.2;
      this.truck(u, 1.2, col, d > 18);
    }
  },
  wheel(u, y, v, along, r = 0.52, w = 0.34) {
    const a = along === 'u' ? [u - w / 2, y, v] : [u, y, v - w / 2],
      b = along === 'u' ? [u + w / 2, y, v] : [u, y, v + w / 2];
    KIT.rod(a, b, r, r, 14, 0x16171a, KIND.tyre, true);
    const c =
      along === 'u'
        ? [
            [u - w / 2 - 0.01, y, v],
            [u + w / 2 + 0.01, y, v],
          ]
        : [
            [u, y, v - w / 2 - 0.01],
            [u, y, v + w / 2 + 0.01],
          ];
    KIT.rod(c[0], c[1], r * 0.5, r * 0.5, 10, 0xb9bec4, 0, true);
  },
  /* a tractor unit, its nose towards the street (−v); with its trailer when there is room */
  truck(u, v, col, trailer = true) {
    const C = this.C,
      G = KIND.glass;
    KIT.box(u, 0.5, v + 3.4, 1.1, 0.4, 6.4, C.dark);
    KIT.box(u, 0.32, v - 0.08, 2.5, 0.42, 0.36, C.dark);
    KIT.box(u, 0.74, v + 1.15, 2.5, 1.36, 2.3, col);
    KIT.box(u, 2.1, v + 1.22, 2.5, 1.5, 2.16, col); // the frame, the bumper, the cab
    KIT.box(u, 0.86, v - 0.02, 1.9, 0.95, 0.06, C.dark, KIND.rib);
    for (const s of [-1, 1]) {
      KIT.box(u + s * 1.02, 0.5, v - 0.03, 0.36, 0.2, 0.06, 0xfff2d0, KIND.lamp);
      KIT.box(u + s * 1.26, 2.45, v + 1.0, 0.05, 0.85, 1.1, C.glass, G);
      KIT.box(u + s * 1.5, 2.5, v + 0.25, 0.1, 0.55, 0.3, C.dark);
      KIT.box(u + s * 1.1, 0.42, v + 1.1, 0.4, 0.75, 1.5, C.dark);
    }
    this.quad(
      [
        [u - 1.15, 2.2, v + 0.1],
        [u + 1.15, 2.2, v + 0.1],
        [u + 1.15, 3.4, v + 0.2],
        [u - 1.15, 3.4, v + 0.2],
      ],
      C.glass,
      G
    );
    this.quad(
      [
        [u - 1.2, 3.6, v + 0.5],
        [u + 1.2, 3.6, v + 0.5],
        [u + 1.2, 4.2, v + 2.3],
        [u - 1.2, 4.2, v + 2.3],
      ],
      col
    );
    for (const s of [-1, 1])
      this.quad(
        [
          [u + s * 1.2, 3.6, v + 0.5],
          [u + s * 1.2, 4.2, v + 2.3],
          [u + s * 1.2, 3.6, v + 2.3],
        ],
        col
      ); // the wind deflector
    for (const s of [-1, 1]) {
      KIT.rod([u + s * 0.95, 0.72, v + 2.7], [u + s * 0.95, 0.72, v + 4], 0.34, 0.34, 10, C.metal, 0, true);
      this.wheel(u + s * 1.1, 0.52, v + 1.15, 'u');
      for (const b of [4.9, 6.2]) this.wheel(u + s * 1.0, 0.52, v + b, 'u', 0.52, 0.6);
    }
    KIT.rod([u, 0.9, v + 5.5], [u, 1.02, v + 5.5], 0.55, 0.55, 12, C.dark, 0, true); // the fifth wheel
    if (!trailer) return;
    const t0 = v + 3.1,
      L = 13.6,
      tc = t0 + L / 2;
    KIT.box(u, 1.02, tc, 2.3, 0.26, L, C.dark);
    KIT.box(u, 1.28, tc, 2.55, 2.72, L, 0xf4f4f1);
    KIT.box(u, 1.28, tc, 2.58, 0.75, L - 0.3, col);
    KIT.box(u, 2.03, tc, 2.58, 0.1, L - 0.3, C.dark);
    KIT.box(u, 3.3, tc - 2, 2.585, 0.35, L * 0.4, col);
    KIT.box(u, 1.28, t0 + L + 0.02, 2.4, 2.6, 0.05, 0xe2e2df);
    KIT.box(u, 1.28, t0 + L + 0.05, 0.05, 2.6, 0.03, C.dark);
    KIT.box(u, 0.5, t0 + L - 0.1, 2.4, 0.14, 0.14, C.dark);
    for (const s of [-1, 1]) {
      KIT.box(u + s * 1.2, 0.5, t0 + 6.2, 0.08, 0.52, 4.4, C.dark);
      KIT.box(u + s * 0.8, 0.1, t0 + 2.9, 0.16, 0.92, 0.16, C.metal, KIND.steel);
      for (const b of [L - 4.1, L - 2.8, L - 1.5]) this.wheel(u + s * 1.0, 0.52, t0 + b, 'u', 0.52, 0.6);
    }
  },
  /* a team's motorhome: a coach with a band of windows, its awning out over tables on the side of the street (−v) */
  coach(u, v, l, h, col, slide) {
    const C = this.C,
      G = KIND.glass,
      f = u - l / 2,
      top = 0.42 + h;
    KIT.box(u, 0.28, v, l - 0.3, 0.5, 2.45, C.dark);
    KIT.box(u, 0.72, v, l, 0.75, 2.55, 0xeef0f2);
    KIT.box(u, 1.47, v, l, 0.34, 2.57, col);
    KIT.box(u, 1.81, v, l, top - 1.81, 2.55, 0xeef0f2);
    KIT.box(u, top, v, l - 0.5, 0.12, 2.3, C.wall2);
    for (const s of [-1, 1]) {
      KIT.box(u + 0.5, 2.0, v + s * 1.285, l * 0.78, 0.95, 0.05, C.glass, G);
      for (const b of [-l * 0.34, l * 0.26, l * 0.36]) {
        KIT.box(u + b, 0.3, v + s * 1.22, 1.4, 0.7, 0.14, C.dark);
        this.wheel(u + b, 0.52, v + s * 1.14, 'v', 0.52, 0.4);
      }
    }
    this.quad(
      [
        [f - 0.02, 1.9, v - 1.15],
        [f - 0.02, 1.9, v + 1.15],
        [f + 0.25, top - 0.15, v + 1.15],
        [f + 0.25, top - 0.15, v - 1.15],
      ],
      C.glass,
      G
    );
    KIT.box(f - 0.03, 0.5, v, 0.08, 0.3, 2.3, C.dark);
    for (const s of [-1, 1]) {
      KIT.box(f - 0.04, 0.95, v + s * 0.9, 0.06, 0.2, 0.4, 0xfff2d0, KIND.lamp);
      KIT.box(f + 0.3, 2.3, v + s * 1.5, 0.3, 0.6, 0.1, C.dark);
    }
    KIT.box(f + 1.6, 0.6, v - 1.31, 0.95, 2.1, 0.08, C.dark);
    for (let i = 0; i < 2; i++) {
      KIT.box(u - l * 0.15 + i * l * 0.35, top + 0.12, v, 2, 0.4, 1.5, 0x9aa1a9, KIND.rib);
    } // the door, the coolers on the roof
    if (slide) KIT.box(u + l * 0.12, 1.1, v + 1.6, l * 0.4, top - 1.5, 0.7, 0xe4e6e8); // the room that slides out at the back
    // the awning, sloping down from the roof's edge to its posts; under it a floor, tables and chairs
    const aw = l * 0.8,
      a0 = v - 1.28,
      a1 = v - 5.6;
    this.quad(
      [
        [u - aw / 2, top - 0.1, a0],
        [u + aw / 2, top - 0.1, a0],
        [u + aw / 2, top - 0.75, a1],
        [u - aw / 2, top - 0.75, a1],
      ],
      col,
      KIND.cloth
    );
    KIT.box(u, top - 1.05, a1, aw, 0.3, 0.04, C.line, KIND.cloth);
    for (const s of [-1, 0, 1]) KIT.box(u + s * (aw / 2 - 0.1), 0, a1, 0.07, top - 0.78, 0.07, C.metal, KIND.steel);
    KIT.box(u, 0.08, (a0 + a1) / 2, aw, 0.03, a0 - a1, 0x8b6f52);
    for (let i = 0, n = Math.max(2, Math.round(aw / 3.4)); i < n; i++)
      this.table(u - aw / 2 + ((i + 0.5) * aw) / n, (a0 + a1) / 2 - 0.2);
  },
  motorhome(P, lv, col) {
    // one coach, then two bigger ones with a room slid out; at the top a hospitality unit of two floors with a terrace
    const C = this.C,
      v = P.D * 0.56;
    if (lv === 3) {
      const w = P.L * 0.9,
        d = P.D * 0.7;
      this.walls(0, 3, w, d, 3.4, C.wall);
      this.band(0, 0.7, w - 2.4, 2.2, 2.93);
      KIT.box(0, 3.4, 3 + d / 2 + 1.2, w, 3.2, d - 2.4, C.glass, KIND.glass);
      this.roof(0, 5.4, w + 0.5, d - 1.9, 6.6, { plant: 1, mark: col });
      KIT.box(0, 3.4, 3.2 + 1.2, w + 0.1, 0.2, 2.6, C.pave2);
      for (let u = -w / 2 + 0.5; u <= w / 2; u += 2.5) KIT.box(u, 3.6, 3.1, 0.06, 1, 0.06, C.metal, KIND.steel);
      KIT.box(0, 4.56, 3.1, w, 0.06, 0.06, C.metal, KIND.steel);
      this.quad(
        [
          [-w * 0.4, 3.75, 3],
          [w * 0.4, 3.75, 3],
          [w * 0.4, 3.1, -2.6],
          [-w * 0.4, 3.1, -2.6],
        ],
        col,
        KIND.cloth
      );
      for (const s of [-1, 0, 1]) KIT.box(s * w * 0.39, 0, -2.6, 0.1, 3.1, 0.1, C.metal, KIND.steel);
      KIT.box(0, 0.08, 0.2, w * 0.8, 0.03, 5.4, 0x8b6f52);
      for (let i = 0; i < 6; i++) this.table(-w * 0.33 + i * w * 0.132, 0.2);
      return;
    }
    if (lv === 1) this.coach(0, v, 10, 2.9, col, false);
    else for (const s of [-1, 1]) this.coach(s * 8.2, v, 13.4, 3.3, col, true);
  },
  table(u, v) {
    KIT.rod([u, 0.1, v], [u, 0.8, v], 0.07, 0.07, 6, this.C.metal);
    KIT.rod([u, 0.8, v], [u, 0.86, v], 0.6, 0.6, 12, 0xf2f2ee, 0, true);
    for (const [a, b] of [
      [-0.95, 0],
      [0.95, 0],
      [0, -0.95],
      [0, 0.95],
    ]) {
      KIT.box(u + a, 0.1, v + b, 0.42, 0.42, 0.42, 0x3a3f46);
      KIT.box(u + a * 1.18, 0.52, v + b * 1.18, a ? 0.06 : 0.42, 0.4, a ? 0.42 : 0.06, 0x3a3f46);
    }
  },
};
