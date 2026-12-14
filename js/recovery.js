'use strict';
/* ===== The recovery, as scenes (the user, 2026-12-10: not the whole logic — the feeling that something really happened, without driving it) =====
   A car stopped off the road (RACE's 'out') is fetched in a few still scenes, each put in place out of the picture and kept HOLD s, so that
   something is seen to happen:
   - a truck, a flatbed that tilts and slides, come in by the nearest gate of the barrier (MAP.gates, open meanwhile): stopped beside the car,
     the marshals round it; its bed slid back and down to the ground behind it, the car half up it on the winch's cable; the car on the bed,
     strapped;
   - where the barrier is near, a mobile crane behind it (on the service road where there is one, MAP.service): its boom over the car, four
     straps from the hook to the wheels; the car in the air over the barrier; the car set down behind it.
   Three marshals at each (MARSH's figure with no flag; one signals to the crane). Which, and where they stand, from the car and a stream of
   its own; MAX at once. The director looks at a scene now and then (CAMS.worth, `rec`: a post's camera framing all of it), never twice at
   one. When the race takes the car away (`gone`) all of it goes as soon as it is out of the picture. `?rec=truck2` (or crane1…3): the car
   nearest `?s=` put out there and held in that scene, for a look at it. ===== */
const RECOV = {
  /* the first scene 15–20 s after the car is out (the user, 2026-12-11: at 6–14 the crane seemed there in 5 s); a scene on the screen SHOT s (6–9 s of a still
     picture caught the eye) */
  MAX: 3,
  HOLD: [5, 10],
  WAIT: [15, 20],
  LATE: 30,
  SHOW: [1.5, 12],
  SHOT: [2, 5],
  /* SHOW: a scene shown s into it at the earliest, s after the last one shown */ TH: 0.205,
  BED: 6.6,
  OPEN: 1.75, // sets at once; s a scene is kept; s before the first; the bed's tilt (rad) and length; a gate's panels open (rad)
  sets: [],
  pool: [],
  R: null,
  none: new WeakSet(),
  shotT: -99,
  gates: [],
  leaves: null,
  men: null,
  ropes: null,
  dbg: false,
  F: new THREE.Frustum(),
  M: new THREE.Matrix4(),
  S: new THREE.Sphere(),
  X: new V3(),
  Y: new V3(),
  Z: new V3(),
  P: new V3(),
  Q: new V3(),
  up: new V3(0, 1, 0),
  /* ---- the models, in their own frame: x forward, y up, z to the right ---- */
  /* a loft: an outline (x, z) at y0 to one of as many points at y1, each wall its colour and kind (one, or a list), capped on top and under; the
     outline runs forward along the right side first (the walls face out); glass inside one of KIT's panes (they are a building's, 1.5 m: one
     crossed the windscreen), never one lit at night */
  loft(K, P, y0, Q, y1, col, kind, top, under) {
    const n = P.length,
      cl = i => (Array.isArray(col) ? col[i] : col),
      kd = i => (Array.isArray(kind) ? kind[i] : kind || 0),
      corners = A =>
        A.filter((p, i) => {
          const a = A[(i + n - 1) % n],
            b = A[(i + 1) % n];
          return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) > 1e-6;
        });
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      K.face(
        [
          [P[i][0], y0, P[i][1]],
          [P[j][0], y0, P[j][1]],
          [Q[j][0], y1, Q[j][1]],
          [Q[i][0], y1, Q[i][1]],
        ],
        cl(i),
        kd(i),
        kd(i) === KIND.glass ? this.PANE : null
      );
    }
    if (top)
      K.face(
        corners(Q).map(([x, z]) => [x, y1, z]),
        cl(0)
      );
    if (under)
      K.face(
        corners(P)
          .map(([x, z]) => [x, y0, z])
          .reverse(),
        cl(0)
      );
  },
  /* a wheel (the user, 2026-12-11: they were flat): the tyre a shade off black so its tread shows, a band on its side, the rim, its dish with six
     holes, eight nuts round the hub — each a few cm out from the one under it */
  PANE: [
    [0.15, 0.2],
    [1.35, 0.2],
    [1.35, 3.0],
    [0.15, 3.0],
  ],
  wheel(K, x, z, r, w) {
    const s = Math.sign(z),
      o = z + (s * w) / 2,
      at = d => o + s * d,
      St = 0xb9bec4,
      ring = (d, R0, R1, n, col, kind = 0) => K.rod([x, r, at(0)], [x, r, at(d)], R0, R1, n, col, kind, true);
    K.rod([x, r, z - w / 2], [x, r, z + w / 2], r, r, 20, 0x26272b, KIND.tyre, true);
    ring(0.012, r * 0.88, r * 0.86, 20, 0x313338);
    ring(0.03, r * 0.6, r * 0.6, 18, St, KIND.steel);
    ring(0.045, r * 0.36, r * 0.32, 12, 0x8d9297, KIND.steel);
    ring(0.09, r * 0.17, r * 0.13, 10, St, KIND.steel);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      K.box(
        x + Math.cos(a) * r * 0.24,
        r + Math.sin(a) * r * 0.24 - 0.018,
        at(0.055),
        0.036,
        0.036,
        0.03,
        0x6c7176,
        KIND.steel
      );
    }
    for (let k = 0; k < 6; k++) {
      const a = ((k + 0.5) / 6) * TAU,
        cx = x + Math.cos(a) * r * 0.47,
        cy = r + Math.sin(a) * r * 0.47,
        h = r * 0.07,
        f = at(0.042),
        P = [
          [cx - h, cy - h, f],
          [cx + h, cy - h, f],
          [cx + h, cy + h, f],
          [cx - h, cy + h, f],
        ];
      K.face(s > 0 ? P : P.reverse(), 0x15161a);
    }
  },
  /* the truck under its bed: a cab of white with an orange band, three axles, the frame, tool boxes; the bed (`bed`) rests on the frame at 1.25 */
  truck(K) {
    const Wh = 0xf2f2f0,
      O = 0xff7a1a,
      D = 0x2a2d31,
      G = 0x2a3640,
      St = 0x8e949a;
    for (const s of [-1, 1]) {
      this.wheel(K, 3.05, s * 1.02, 0.5, 0.32);
      for (const x of [-1.45, -2.8]) this.wheel(K, x, s * 0.98, 0.5, 0.56);
    }
    for (const z of [-0.45, 0.45]) K.box(-0.2, 0.62, z, 8.6, 0.28, 0.16, D);
    /* the cab (the user, 2026-12-11: it was flat and square): its body with the front corners cut, the orange band round it, the glass over it
       raked back and drawn in, the roof rounded over; arches over the front wheels, steps, the doors' lines and handles, a grille, lamps and
       indicators in the bumper, a visor, wipers, markers, the mirrors */
    const Bk = 0x1d2024,
      Sl = 0x9aa0a6,
      A = 0xffa21f,
      body = [
        [2.3, 1.22],
        [4.18, 1.22],
        [4.36, 1.04],
        [4.36, -1.04],
        [4.18, -1.22],
        [2.3, -1.22],
      ],
      grow = (P, e) => P.map(([x, z]) => [x + (x > 2.31 ? e : -e), z + Math.sign(z) * e]);
    this.loft(K, body, 1.05, body, 2.05, Wh, null, true, true);
    this.loft(K, grow(body, 0.015), 1.48, grow(body, 0.015), 1.66, O, null, true, true);
    const U0 = [
        [2.3, 1.2],
        [3.05, 1.2],
        [3.95, 1.2],
        [4.2, 0.98],
        [4.2, -0.98],
        [3.95, -1.2],
        [3.05, -1.2],
        [2.3, -1.2],
      ],
      U1 = [
        [2.33, 1.13],
        [3.05, 1.13],
        [3.68, 1.13],
        [3.9, 0.92],
        [3.9, -0.92],
        [3.68, -1.13],
        [3.05, -1.13],
        [2.33, -1.13],
      ],
      Rf = [
        [2.37, 1.04],
        [3.05, 1.04],
        [3.62, 1.04],
        [3.8, 0.86],
        [3.8, -0.86],
        [3.62, -1.04],
        [3.05, -1.04],
        [2.37, -1.04],
      ];
    this.loft(
      K,
      U0,
      2.05,
      U1,
      2.82,
      [Wh, G, Wh, G, Wh, G, Wh, Wh],
      [0, KIND.glass, 0, KIND.glass, 0, KIND.glass, 0, 0]
    );
    this.loft(K, U1, 2.82, Rf, 3.0, Wh, null, true);
    K.box(4.33, 0.55, 0, 0.36, 0.5, 2.42, Bk);
    K.box(4.37, 1.58, 0, 0.03, 0.4, 1.3, Bk);
    for (let k = 0; k < 3; k++) K.box(4.4, 1.64 + k * 0.11, 0, 0.02, 0.035, 1.22, Sl, KIND.steel);
    K.box(3.95, 2.79, 0, 0.24, 0.05, 1.86, Bk);
    for (const s of [-1, 1]) {
      K.box(4.52, 0.78, s * 0.74, 0.02, 0.18, 0.4, 0xfff6d8, KIND.lamp);
      K.box(4.52, 0.78, s * 1.04, 0.02, 0.18, 0.14, A, KIND.lamp);
      K.beam([4.2, 2.09, s * 0.82], [4.07, 2.47, s * 0.14], 0.025, Bk);
      // the arch over the front wheel: its top and its lip; before it the bumper's side, behind it two steps up to the door
      const n = 9,
        at = (k, R) => {
          const a = 0.15 + ((Math.PI - 0.75) * k) / n;
          return [3.05 + Math.cos(a) * R, 0.5 + Math.sin(a) * R];
        };
      for (let k = 0; k < n; k++) {
        const p = [at(k, 0.6), at(k + 1, 0.6), at(k + 1, 0.68), at(k, 0.68)];
        K.face(s > 0 ? p.map(([x, y]) => [x, y, 1.235]).reverse() : p.map(([x, y]) => [x, y, -1.235]), Bk);
        K.face(
          s > 0
            ? [
                [p[3][0], p[3][1], 0.86],
                [p[2][0], p[2][1], 0.86],
                [p[2][0], p[2][1], 1.235],
                [p[3][0], p[3][1], 1.235],
              ]
            : [
                [p[3][0], p[3][1], -1.235],
                [p[2][0], p[2][1], -1.235],
                [p[2][0], p[2][1], -0.86],
                [p[3][0], p[3][1], -0.86],
              ],
          Bk
        );
      }
      K.box(3.945, 0.6, s * 1.12, 0.41, 0.45, 0.2, Bk);
      for (const y of [0.42, 0.78]) K.box(2.3, y, s * 1.08, 0.16, 0.05, 0.3, Sl, KIND.steel);
      K.box(2.3, 0.42, s * 1.2, 0.16, 0.41, 0.04, Bk);
      // the door: its lines, its handle; a marker before it; the mirror on its arm from the windscreen's pillar, a small one under it
      for (const x of [2.42, 3.93]) K.box(x, 1.06, s * 1.244, 0.02, 0.98, 0.012, Bk);
      K.box(2.62, 1.86, s * 1.243, 0.18, 0.04, 0.014, Bk);
      K.box(3.75, 1.14, s * 1.242, 0.1, 0.05, 0.012, A, KIND.lamp); /* 2 cm off the cab's side, over the band */
      K.beam([4.02, 2.32, s * 1.12], [4.16, 2.36, s * 1.47], 0.04, Bk);
      K.box(4.16, 1.9, s * 1.49, 0.06, 0.46, 0.18, Bk);
      K.beam([4.16, 1.72, s * 1.49], [4.16, 1.92, s * 1.49], 0.03, Bk);
      K.box(4.16, 1.56, s * 1.47, 0.05, 0.2, 0.14, Bk);
    }
    K.box(2.19, 0.9, 0, 0.22, 1.55, 2.2, D);
    K.box(3.15, 3.0, 0, 0.3, 0.08, 1.75, Bk);
    for (const s of [-1, 1]) {
      K.box(0.55, 0.42, s * 1.0, 1.6, 0.5, 0.4, St, KIND.steel);
      K.box(-2.12, 1.04, s * 1.0, 2.6, 0.06, 0.62, D);
    }
    K.box(-4.45, 0.32, 0, 0.12, 0.14, 2.2, O);
    for (const s of [-1, 1]) K.beam([-4.4, 0.46, s * 0.45], [-4.4, 0.75, s * 0.45], 0.08, D);
    K.box(-4.3, 0.9, 0, 0.3, 0.06, 1.2, D);
  },
  /* the bed: its deck's top at y 0, from its front (x 0) back to −BED; the headboard and the winch at the front, red and white at the end, the ramps */
  bed(K) {
    const L = this.BED,
      D = 0x4a4f55,
      O = 0xff8a1f,
      Dk = 0x2a2d31;
    K.box(-L / 2, -0.2, 0, L, 0.2, 2.44, D, KIND.steel);
    for (const s of [-1, 1]) K.box(-L / 2, -0.22, s * 1.245, L, 0.3, 0.05, O);
    K.box(-0.12, 0, 0, 0.24, 0.85, 2.3, Dk);
    K.rod([-0.45, 0.17, -0.55], [-0.45, 0.17, 0.55], 0.16, 0.16, 10, Dk, KIND.steel, true);
    for (const s of [-1, 1]) K.box(-0.45, 0, s * 0.62, 0.42, 0.34, 0.1, Dk);
    for (const z of [-0.45, 0.45]) K.box(-L / 2, -0.35, z, L - 0.4, 0.15, 0.14, Dk);
    for (let i = 0; i < 6; i++) K.box(-L - 0.02, -0.2, -1.0 + i * 0.4, 0.04, 0.2, 0.4, i % 2 ? 0xf4f4f4 : 0xd8302a);
    for (const z of [-0.62, 0.62])
      K.face(
        [
          [-L, 0, z + 0.3],
          [-L - 0.55, -0.16, z + 0.3],
          [-L - 0.55, -0.16, z - 0.3],
          [-L, 0, z - 0.3],
        ],
        0x6a7076,
        KIND.steel
      );
  },
  /* the crane's carrier: four axles, its outriggers out on their pads, a low cab at the front left; the deck's top at 1.42, the slew ring at x −2.6 */
  carrier(K) {
    const Y = 0xf2b705,
      D = 0x2b2e33,
      G = 0x2a3640;
    for (const x of [4.6, 3.05, -2.55, -4.1]) for (const s of [-1, 1]) this.wheel(K, x, s * 1.0, 0.58, 0.5);
    K.box(0.2, 0.62, 0, 11.2, 0.58, 1.2, D);
    K.box(0.2, 1.2, 0, 10.6, 0.22, 2.5, Y);
    for (const x of [3.82, -3.32]) for (const s of [-1, 1]) K.box(x, 1.17, s * 1.0, 2.5, 0.05, 0.6, D);
    K.box(5.15, 0.95, -0.62, 1.5, 1.85, 1.2, Y);
    K.box(5.915, 1.55, -0.62, 0.03, 0.95, 1.05, G, KIND.glass);
    K.box(5.1, 1.7, -1.225, 1.1, 0.75, 0.03, G, KIND.glass);
    K.box(5.3, 1.42, 0.62, 1.2, 0.62, 1.1, D);
    K.box(6.0, 0.45, 0, 0.22, 0.42, 2.5, D);
    for (let i = 0; i < 6; i++) K.box(-5.32, 0.5, -1.0 + i * 0.4, 0.04, 0.42, 0.4, i % 2 ? 0xf4f4f4 : 0xd8302a);
    for (const x of [3.7, -4.95])
      for (const s of [-1, 1]) {
        K.box(x, 0.92, s * 2.2, 0.36, 0.3, 2.3, Y);
        K.box(x, 0.06, s * 3.3, 0.26, 1.12, 0.26, D);
        K.box(x, 0, s * 3.3, 0.75, 0.08, 0.75, 0x5a5e63);
      }
  },
  /* what turns on it: the ring, the house, the counterweight, the operator's cab at the left, the boom's foot; the boom's pivot at (0.9, 2.05, 0) */
  turret(K) {
    const Y = 0xf2b705,
      D = 0x2b2e33,
      G = 0x2a3640;
    K.rod([0, 0, 0], [0, 0.28, 0], 1.15, 1.15, 16, D);
    K.box(-0.4, 0.28, 0, 3.6, 1.1, 2.3, Y);
    K.box(-2.45, 0.28, 0, 1.0, 1.4, 2.4, 0x3a3d42);
    K.box(0.75, 0.38, -1.42, 1.5, 1.8, 0.85, Y);
    K.box(1.515, 0.85, -1.42, 0.03, 1.15, 0.72, G, KIND.glass);
    K.box(0.8, 1.0, -1.86, 1.2, 0.9, 0.03, G, KIND.glass);
    for (const z of [-0.5, 0.5]) K.box(0.9, 1.38, z, 0.9, 0.95, 0.12, Y);
  },
  /* the boom's three sections, each from its own start (x 0) along x; the third with the head, its sheave over the tip at (10.3, −0.35) */
  boom(K, k) {
    const Y = 0xf2b705,
      D = 0x2b2e33;
    if (k === 0) {
      K.box(4.6, -0.48, 0, 10.4, 0.95, 0.78, Y);
      K.box(4.6, -0.5, 0, 10.42, 0.08, 0.8, D);
      return;
    }
    if (k === 1) {
      K.box(5.0, -0.39, 0, 10.0, 0.78, 0.62, Y);
      return;
    }
    K.box(4.9, -0.31, 0, 9.8, 0.62, 0.48, Y);
    K.box(10.0, -0.44, 0, 0.6, 0.86, 0.5, D);
    K.rod([10.25, -0.1, -0.27], [10.25, -0.1, 0.27], 0.3, 0.3, 12, D, KIND.steel, true);
  },
  /* the hook's block, from its top down: yellow, a black band, the hook 1.15 under the top */
  hook(K) {
    K.box(0, -0.85, 0, 0.42, 0.85, 0.36, 0xf2b705);
    K.box(0, -0.62, 0, 0.44, 0.12, 0.38, 0x2b2e33);
    K.rod([0, -0.85, 0], [0, -1.15, 0], 0.06, 0.035, 6, 0x2b2e33);
  },
  /* a gate's panel of armco, hung at x 0 from its post, along +x (s 1) or −x (s −1), its face to the track (z +) */
  leaf(K, s) {
    const steel = 0xb4babd,
      X = u => u * s,
      F = (P, c, k) => K.face(s > 0 ? P : P.slice().reverse(), c, k);
    for (const h of [0.22, 0.54, 0.86]) {
      F(
        [
          [X(0.08), h, 0],
          [X(2.92), h, 0],
          [X(2.92), h + 0.14, 0.09],
          [X(0.08), h + 0.14, 0.09],
        ],
        steel,
        KIND.steel
      );
      F(
        [
          [X(0.08), h + 0.14, 0.09],
          [X(2.92), h + 0.14, 0.09],
          [X(2.92), h + 0.28, 0],
          [X(0.08), h + 0.28, 0],
        ],
        steel,
        KIND.steel
      );
    }
    for (const u of [0.1, 2.86]) K.beam([X(u), 0.06, -0.07], [X(u), 1.2, -0.07], 0.07, 0x9aa0a4);
    for (const h of [0.12, 1.2]) K.beam([X(0.1), h, -0.07], [X(2.86), h, -0.07], 0.06, 0x9aa0a4);
    K.beam([X(0.12), 0.16, -0.07], [X(2.84), 1.16, -0.07], 0.05, 0x9aa0a4);
  },
  geo(f) {
    KIT.open();
    KIT.frame(0, 0, 0, 1, 0, 0, 1);
    f(KIT);
    return KIT.geo();
  },
  /* the beacons: amber, turning (a flash that runs round, its phase by where it is), bright enough to bloom */
  beaconMat() {
    if (this.bm) return this.bm;
    const { vec3, sin, positionWorld: w, step, float } = THREE.TSL,
      m = (this.bm = new THREE.MeshBasicNodeMaterial()),
      k = step(0.3, sin(U.T.mul(8.5).add(w.x.mul(1.7)).add(w.z.mul(2.3))));
    m.colorNode = vec3(1, 0.5, 0.06).mul(float(0.35).add(k.mul(3.4)));
    return m;
  },
  build(scene) {
    this.clear(true);
    this.pool = [];
    this.gates = MAP.gates || [];
    const K = KIT,
      G =
        this.G ||
        (this.G = {
          truck: this.geo(K => this.truck(K)),
          bed: this.geo(K => this.bed(K)),
          carrier: this.geo(K => this.carrier(K)),
          turret: this.geo(K => this.turret(K)),
          b0: this.geo(K => this.boom(K, 0)),
          b1: this.geo(K => this.boom(K, 1)),
          b2: this.geo(K => this.boom(K, 2)),
          hook: this.geo(K => this.hook(K)),
          ram: this.geo(K => K.rod([0, 0, 0], [1, 0, 0], 0.17, 0.17, 10, 0x9aa0a6, KIND.steel, true)),
          bT: this.geo(K => {
            for (const s of [-1, 1]) K.box(3.15, 3.09, s * 0.72, 0.16, 0.14, 0.16, 0xffffff);
          }),
          bC: this.geo(K => K.box(5.15, 2.8, -0.62, 0.16, 0.14, 0.16, 0xffffff)),
          bU: this.geo(K => K.box(0.75, 2.18, -1.42, 0.16, 0.14, 0.16, 0xffffff)),
          rope: this.geo(K => K.box(0.5, -0.5, 0, 1, 1, 1, 0xffffff)),
          leafA: this.geo(K => this.leaf(K, 1)),
          leafB: this.geo(K => this.leaf(K, -1)),
        }),
      mk = (g, o = {}) => {
        const m = new THREE.Mesh(g, o.mat || K.mat());
        m.matrixAutoUpdate = false;
        m.visible = false;
        m.castShadow = o.shadow !== false;
        m.receiveShadow = true;
        m.frustumCulled = false;
        scene.add(m);
        return m;
      };
    for (let i = 0; i < this.MAX; i++)
      this.pool.push({
        used: false,
        truck: mk(G.truck),
        bed: mk(G.bed),
        bT: mk(G.bT, { mat: this.beaconMat(), shadow: false }),
        carrier: mk(G.carrier),
        turret: mk(G.turret),
        b0: mk(G.b0),
        b1: mk(G.b1),
        b2: mk(G.b2),
        hook: mk(G.hook),
        ram: mk(G.ram),
        bC: mk(G.bC, { mat: this.beaconMat(), shadow: false }),
        bU: mk(G.bU, { mat: this.beaconMat(), shadow: false }),
      });
    // the ropes (the crane's cable dark, straps orange): one unit box each, laid between two places
    this.ropes = [0x26282b, 0xff6a00].map(c => {
      KIT.open();
      KIT.frame(0, 0, 0, 1, 0, 0, 1);
      KIT.box(0.5, -0.5, 0, 1, 1, 1, c);
      const im = new THREE.InstancedMesh(KIT.geo(), K.mat(), this.MAX * 6);
      im.count = 0;
      im.visible = false;
      im.frustumCulled = false;
      im.castShadow = true;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(im);
      return im;
    });
    // the marshals: MARSH's figure and material, no flag
    const n = this.MAX * 3,
      g = MARSH.geo(),
      A = (name, k) => {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, a);
        return a;
      };
    A('wave', 4);
    A('head', 2);
    A('skin', 3);
    const im = (this.men = new THREE.InstancedMesh(g, MARSH.mat(), n));
    im.count = 0;
    im.visible = false;
    im.frustumCulled = false;
    im.castShadow = im.receiveShadow = true;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(im);
    // the gates' panels, shut
    this.leaves = null;
    this.gOpen = new Float32Array(this.gates.length);
    this.gWant = new Float32Array(this.gates.length);
    if (this.gates.length) {
      this.leaves = [G.leafA, G.leafB].map(g => {
        const m = new THREE.InstancedMesh(g, K.mat(), this.gates.length);
        m.castShadow = m.receiveShadow = true;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        scene.add(m);
        return m;
      });
      this.gates.forEach((q, i) => this.swing(i, 0));
    }
  },
  /* a gate's two panels, from its two posts (the barrier's points m and m + 2), open by a (0 shut … 1 open) away from the track */
  swing(i, a) {
    const q = this.gates[i],
      W = MAP.walls[q.w],
      n = W.n,
      M = this.M,
      R = this._r || (this._r = new THREE.Matrix4());
    this.gOpen[i] = a;
    [q.m, (q.m + 2) % n].forEach((m, k) => {
      M.makeBasis(this.X.set(q.ux, 0, q.uz), this.up, this.Z.set(q.nx, 0, q.nz)).setPosition(
        W.x[m],
        W.y ? W.y[m] : groundH(W.x[m], W.z[m]),
        W.z[m]
      );
      M.multiply(R.makeRotationY((k ? -1 : 1) * a * this.OPEN));
      this.leaves[k].setMatrixAt(i, M);
    });
    for (const L of this.leaves) L.instanceMatrix.needsUpdate = true;
  },
  /* ---- placing: the surface under a place near sample k (the road's on the road, else the ground's) and a body laid on its wheels ---- */
  surf(T, k, x, z) {
    const N = T.N;
    let i = k;
    for (let t = 0; t < 3; t++) {
      const a = (x - T.x[i]) * T.tx[i] + (z - T.z[i]) * T.tz[i];
      i = (((i + Math.round(a / T.ds)) % N) + N) % N;
    }
    const o = (z - T.z[i]) * T.tx[i] - (x - T.x[i]) * T.tz[i];
    return Math.abs(o) < T.w[i] / 2 + 0.2 ? MAP.road(T, i, o) : groundH(x, z);
  },
  lay(M, T, k, x, z, a, xf, xr, hw) {
    const c = Math.cos(a),
      s = Math.sin(a),
      P = [
        [xf, hw],
        [xf, -hw],
        [xr, hw],
        [xr, -hw],
      ].map(([f, w]) => this.surf(T, k, x + c * f - s * w, z + s * f + c * w)),
      F = (P[0] + P[1]) / 2,
      B = (P[2] + P[3]) / 2,
      l = xf - xr,
      y = B + ((F - B) * -xr) / l;
    const X = this.X.set(c, (F - B) / l, s).normalize(),
      Z = this.Z.set(-s, (P[0] + P[2] - P[1] - P[3]) / (4 * hw), c).normalize(),
      Y = this.Y.crossVectors(Z, X).normalize();
    Z.crossVectors(X, Y);
    return M.makeBasis(X, Y, Z).setPosition(x, y, z);
  },
  level(M, x, y, z, a) {
    const c = Math.cos(a),
      s = Math.sin(a);
    return M.makeBasis(this.X.set(c, 0, s), this.up, this.Z.set(-s, 0, c)).setPosition(x, y, z);
  },
  at: (M, x, y, z) => new V3(x, y, z).applyMatrix4(M),
  face: (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z)), // a marshal's heading to look at a place
  /* is a footprint free: L along u, Wd across (n), its middle C; inside the barrier (`inn`) or behind it */
  free(C, ux, uz, L, Wd, inn, trees) {
    const vx = -uz,
      vz = ux;
    let lo = 1e9,
      hi = -1e9;
    for (let i = -L / 2; i <= L / 2 + 0.01; i += L / Math.ceil(L / 2))
      for (let j = -Wd / 2; j <= Wd / 2 + 0.01; j += Wd / Math.ceil(Wd / 1.9)) {
        const x = C[0] + ux * i + vx * j,
          z = C[1] + uz * i + vz * j,
          wr = MAP.sample(MAP.wallRoom, x, z);
        if (Math.max(Math.abs(x), Math.abs(z)) > MAP.half - 20 || MAP.wet(x, z, 0.5)) return false;
        if (
          inn ? wr < 0.6 : wr > -2.4 || MAP.sample(MAP.room, x, z) > -0.8 || (MAP.cd && MAP.sample(MAP.cd, x, z) > 11)
        )
          return false;
        if (trees.some(t => (t[0] - x) ** 2 + (t[1] - z) ** 2 < 5)) return false;
        const y = groundH(x, z);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
    return inn || hi - lo < 0.8;
  },
  /* ---- a car's recovery planned: its scenes 1…3, each what stands where ---- */
  plan(R, c, n, kind) {
    const T = R.T,
      v = CARS.list[n],
      D = CARS_OF[c.type],
      rng = mulberry32(((T.seed ^ 0x2ec0) + c.i * 977 + Math.floor(R.t / 7)) >>> 0),
      sg = Math.sign(c.o) || 1,
      x0 = v.x,
      z0 = v.z,
      car0 = v.m.clone();
    const trees = [];
    for (let j = 0; j < MAP.trees.length; j += 5)
      if ((MAP.trees[j] - x0) ** 2 + (MAP.trees[j + 1] - z0) ** 2 < 1600) trees.push([MAP.trees[j], MAP.trees[j + 1]]);
    let wb = null,
      bd = 1e9;
    MAP.walls.forEach((W, w) => {
      for (let m = 0; m < W.n; m++) {
        if (W.sg[m] !== sg) continue;
        const g = Math.abs(((W.i[m] - c.k + T.N * 1.5) % T.N) - T.N / 2);
        if (g > 24) continue;
        const d = (W.x[m] - x0) ** 2 + (W.z[m] - z0) ** 2;
        if (d < bd) {
          bd = d;
          wb = [w, m];
        }
      }
    });
    const db = wb
        ? (x0 - MAP.walls[wb[0]].x[wb[1]]) * MAP.walls[wb[0]].nx[wb[1]] +
          (z0 - MAP.walls[wb[0]].z[wb[1]]) * MAP.walls[wb[0]].nz[wb[1]]
        : 99,
      S = {
        c,
        v,
        n,
        rng,
        car0,
        x0,
        z0,
        st: 0,
        t: 0,
        wait: lerp(this.WAIT[0], this.WAIT[1], rng()),
        hold: 0,
        shot: 0,
        gate: -1,
        sc: [null],
      };
    const crane = kind ? kind === 'crane' : wb && db < 11 && rng() < 0.85,
      ok =
        (crane && this.cranePlan(T, S, D, wb, trees)) ||
        (!(kind === 'crane') && this.truckPlan(T, S, D, sg, trees)) ||
        (!kind && !crane && wb && db < 11 && this.cranePlan(T, S, D, wb, trees));
    if (!ok) return null;
    let r = 0;
    const P = [x0, z0];
    for (const q of S.sc.slice(1))
      for (const m of [['car', q.car], ...q.mesh]) P.push(m[1].elements[12], m[1].elements[14]);
    let cx = 0,
      cz = 0;
    for (let i = 0; i < P.length; i += 2) {
      cx += (P[i] * 2) / P.length;
      cz += (P[i + 1] * 2) / P.length;
    }
    for (let i = 0; i < P.length; i += 2) r = Math.max(r, Math.hypot(P[i] - cx, P[i + 1] - cz));
    S.mid = new V3(cx, groundH(cx, cz) + 1.5, cz);
    S.r = r + 9;
    return S;
  },
  /* the truck: the bed tilted goes from the frame's end (−4.45, 0.95) down to the ground at −10 behind its middle; scene 2 and 3 with the truck in
     line ahead of the car, the bed's end a metre before its nose; scene 1 beside it (else where 2 is), its bed down */
  truckPlan(T, S, D, sg, trees) {
    const c = S.c,
      th = this.TH,
      sn = Math.sin(th),
      cs = Math.cos(th),
      Px = -4.45 - 0.35 * sn,
      Py = 0.95 + 0.35 * cs,
      d = (Py - 0.15) / sn,
      Re = [Px - d * cs, Py - d * sn],
      Fb = [Re[0] + this.BED * cs, Re[1] + this.BED * sn],
      Rot = new THREE.Matrix4();
    const put = (ds, o) => {
      const k = (((c.k + Math.round(ds / T.ds)) % T.N) + T.N) % T.N,
        a = Math.atan2(T.tz[k], T.tx[k]),
        x = T.x[k] - T.tz[k] * o,
        z = T.z[k] + T.tx[k] * o;
      return {
        k,
        a,
        x,
        z,
        ok: this.free([x - Math.cos(a) * 0.1, z - Math.sin(a) * 0.1], Math.cos(a), Math.sin(a), 9.2, 2.7, true, trees),
      };
    };
    let p2 = null;
    for (let t = 0; t < 10 && !p2; t++) {
      const q = put(D.nose + 1 + 10.02, c.o - sg * t * 0.5);
      if (q.ok) p2 = q;
    }
    if (!p2) return false;
    let p1 = null;
    for (const o of [c.o - sg * 3.3, c.o + sg * 3.3]) {
      const q = put(1.2, o);
      if (q.ok) {
        p1 = q;
        break;
      }
    }
    p1 = p1 || p2;
    const Mt = k => this.lay(new THREE.Matrix4(), T, k.k, k.x, k.z, k.a, 3.05, -2.12, 1.0),
      M1 = Mt(p1),
      M2 = Mt(p2),
      home = new THREE.Matrix4().makeTranslation(2.05, 1.25, 0),
      tilt = new THREE.Matrix4().makeTranslation(Fb[0], Fb[1], 0).multiply(Rot.makeRotationZ(th));
    const B1 = M1.clone().multiply(home),
      B2 = M2.clone().multiply(tilt),
      B3 = M2.clone().multiply(home),
      on2 = M2.clone()
        .multiply(new THREE.Matrix4().makeTranslation(Re[0] + (0.6 - D.xr) * cs, Re[1] + (0.6 - D.xr) * sn, 0))
        .multiply(Rot.makeRotationZ(th)),
      on3 = M2.clone().multiply(new THREE.Matrix4().makeTranslation(-1.45, 1.25, 0));
    const ground = (M, x, z) =>
        M.elements[13] - groundH(x === undefined ? M.elements[12] : x, z === undefined ? M.elements[14] : z),
      man = (M, u, w, lx, lz, p = 0) => {
        const q = this.at(M, u, 0, w);
        return [q.x, this.surf(T, c.k, q.x, q.z), q.z, this.face(q.x, q.z, lx, lz), p];
      };
    const cx = S.x0,
      cz = S.z0,
      c2 = this.at(on2, 0, 0, 0),
      c3 = this.at(on3, 0, 0, 0),
      side = sg;
    const near = (S.gates = this.gates
      .map((q, i) => [i, Math.abs(RACE.apart(T, q.s, c.s))])
      .filter(([i, d]) => this.gates[i].sg === sg && d < 350)
      .sort((a, b) => a[1] - b[1]));
    S.gate = near.length ? near[0][0] : -1;
    const nose = M => this.at(M, D.nose - 0.05, 0.3, 0);
    S.sc.push({
      car: S.car0,
      lift: 0,
      mesh: [
        ['truck', M1],
        ['bed', B1],
        ['bT', M1],
      ],
      ropes: [],
      men: [man(S.car0, D.nose + 0.9, 0.5, cx, cz), man(S.car0, -0.1, -1.7, cx, cz), man(M1, 3.5, -1.6 * side, cx, cz)],
    });
    S.sc.push({
      car: on2,
      lift: ground(on2),
      mesh: [
        ['truck', M2],
        ['bed', B2],
        ['bT', M2],
      ],
      ropes: [[0, this.at(B2, -0.45, 0.17, 0), nose(on2), 0.025]],
      men: [
        man(M2, -7.4, 1.7 * side, c2.x, c2.z),
        man(M2, -2.3, -1.75 * side, c2.x, c2.z),
        man(M2, -13.2, 0.9, c2.x, c2.z),
      ],
    });
    const strap = (M, x, s) => [1, this.at(M, x, 0.48, s * 0.9), this.at(M, x + 0.5, 0.02, s * 1.12), 0.05],
      st3 = [D.xf, D.xr].flatMap(x => [strap(on3, x, 1), strap(on3, x, -1)]);
    S.sc.push({
      car: on3,
      lift: ground(on3, c3.x, c3.z),
      mesh: [
        ['truck', M2],
        ['bed', B3],
        ['bT', M2],
      ],
      ropes: st3,
      men: [
        man(M2, -2.6, 1.75 * side, c3.x, c3.z),
        man(M2, 0.2, -1.75 * side, c3.x, c3.z),
        man(M2, 3.6, 1.85 * side, c3.x, c3.z),
      ],
    });
    S.kind = 'truck';
    return true;
  },
  /* the crane: behind the barrier near the car (the service road first), its outriggers clear of all, the car within the boom's reach, and a place
     to set it down along its side (before its cab, where it is seen, rather than behind the turret); its boom aimed at the car where it lies, over the barrier with the car in the air, at it set down */
  cranePlan(T, S, D, wb, trees) {
    const [w, m0] = wb,
      W = MAP.walls[w],
      n = W.n,
      q = m => ((m % n) + n) % n;
    let best = null;
    for (let j = 0; j <= 20; j++) {
      const m = q(m0 + (j % 2 ? (j + 1) / 2 : -j / 2)),
        a = q(m - 1),
        b = q(m + 1),
        L = Math.hypot(W.x[b] - W.x[a], W.z[b] - W.z[a]) || 1,
        ux = (W.x[b] - W.x[a]) / L,
        uz = (W.z[b] - W.z[a]) / L,
        nx = W.nx[m],
        nz = W.nz[m];
      for (const Dp of [W.road && W.road[m] >= 0 ? W.road[m] : null, 7.5, 9, 10.5]) {
        if (Dp === null) continue;
        const C = [W.x[m] - nx * Dp, W.z[m] - nz * Dp];
        if (!this.free(C, ux, uz, 12.4, 7.6, false, trees)) continue;
        for (const f of [1, -1]) {
          const tx = C[0] - ux * f * 2.6,
            tz = C[1] - uz * f * 2.6,
            r1 = Math.hypot(tx - S.x0, tz - S.z0);
          if (r1 > 21 || r1 < 5) continue;
          for (const e of [10.5, -10.5]) {
            const Sd = [C[0] + ux * e, C[1] + uz * e];
            if (Math.hypot(tx - Sd[0], tz - Sd[1]) > 21 || !this.free(Sd, ux, uz, 5.6, 3, false, trees)) continue;
            const sc = r1 + Math.abs(j) * 0.6 + Math.hypot(Sd[0] - S.x0, Sd[1] - S.z0) * 0.3 + (e * f > 0 ? 0 : 8);
            if (!best || sc < best.sc) best = { sc, C, ux, uz, nx, nz, f, Sd, m };
          }
        }
      }
      if (best && j > 6) break;
    }
    if (!best) return false;
    const { C, ux, uz, nx, nz, f, Sd } = best,
      c = S.c,
      ya = Math.atan2(uz * f, ux * f),
      pads = [
        [3.7, 3.3],
        [3.7, -3.3],
        [-4.95, 3.3],
        [-4.95, -3.3],
      ].map(([u, v]) =>
        groundH(C[0] + Math.cos(ya) * u - Math.sin(ya) * v, C[1] + Math.sin(ya) * u + Math.cos(ya) * v)
      );
    const Mc = this.level(new THREE.Matrix4(), C[0], (Math.max(...pads) + Math.min(...pads)) / 2, C[1], ya),
      Tc = this.at(Mc, -2.6, 1.42, 0),
      net = W.net[best.m] ? 3.95 : 1.15,
      Rot = new THREE.Matrix4();
    // the boom to put the hook's top at H: slewed at it, raised and run out (its length 10.3 … 27.5 to the sheave; under 10.3 the hook hangs lower)
    const rig = (H, carM) => {
      const yaw = Math.atan2(H.z - Tc.z, H.x - Tc.x),
        Mt = this.level(new THREE.Matrix4(), Tc.x, Tc.y, Tc.z, yaw),
        Pv = this.at(Mt, 0.9, 2.05, 0),
        r = Math.hypot(H.x - Pv.x, H.z - Pv.z);
      let dy = H.y + 2.2 + 0.35 - Pv.y,
        L = Math.hypot(r, dy);
      if (L < 10.3) {
        dy = Math.sqrt(10.3 * 10.3 - r * r);
        L = 10.3;
      }
      const al = Math.atan2(dy, r),
        e = clamp((L - 10.3) / 2, 0, 8.6),
        B0 = Mt.clone()
          .multiply(new THREE.Matrix4().makeTranslation(0.9, 2.05, 0))
          .multiply(Rot.makeRotationZ(al)),
        tip = this.at(B0, 2 * e + 10.3, -0.35, 0),
        hk = new THREE.Matrix4().makeTranslation(tip.x, H.y, tip.z);
      const hb = new V3(tip.x, H.y - 1.15, tip.z),
        ropes = [[0, tip, new V3(tip.x, H.y, tip.z), 0.035]];
      if (carM)
        for (const x of [D.xf, D.xr])
          for (const s of [-1, 1]) ropes.push([1, hb, this.at(carM, x, 0.55, s * 0.88), 0.045]);
      const ramA = this.at(Mt, 1.3, 0.5, 0),
        ramB = this.at(B0, 3.8, -0.48, 0);
      return {
        mesh: [
          ['carrier', Mc],
          ['bC', Mc],
          ['turret', Mt],
          ['bU', Mt],
          ['b0', B0],
          ['b1', B0.clone().multiply(new THREE.Matrix4().makeTranslation(e, 0, 0))],
          ['b2', B0.clone().multiply(new THREE.Matrix4().makeTranslation(2 * e, 0, 0))],
          ['hook', hk],
          ['ram', this.rope(new THREE.Matrix4(), ramA, ramB, 1)],
        ],
        ropes,
      };
    };
    const top = M => this.at(M, 0, 1.15 + 2.0 + 1.15, 0),
      man = (M, u, w, l, p = 0) => {
        const s = this.at(M, u, 0, w);
        return [s.x, groundH(s.x, s.z), s.z, this.face(s.x, s.z, l.x, l.z), p];
      };
    // 1: the car where it lies; 2: in the air just behind the barrier, over its top, turned half way; 3: set down beside the crane
    const c1 = S.car0,
      b1 = this.at(c1, 0, 0, 0),
      bx = W.x[best.m] - nx * 0.9,
      bz = W.z[best.m] - nz * 0.9,
      a1 = Math.atan2(c1.elements[2], c1.elements[0]),
      a3 = ya + (S.rng() < 0.5 ? 0 : Math.PI);
    const c2 = this.level(
        new THREE.Matrix4(),
        bx,
        groundH(bx, bz) + net + 1.5,
        bz,
        a1 + angleWrap(a3 - a1) / 2
      ).multiply(Rot.makeRotationX(0.05)),
      c3 = this.lay(new THREE.Matrix4(), T, c.k, Sd[0], Sd[1], a3, D.xf, D.xr, 0.82),
      p2 = this.at(c2, 0, 0, 0),
      p3 = this.at(c3, 0, 0, 0);
    const R1 = rig(top(c1), c1),
      R2 = rig(top(c2), c2),
      H3 = this.at(c3, 0, 1.15 + 0.9 + 1.15, 0),
      R3 = rig(H3, null),
      hb3 = new V3(H3.x, H3.y - 1.15, H3.z);
    for (const x of [D.xf, D.xr])
      for (const s of [-1, 1]) R3.ropes.push([1, hb3, this.at(c3, x, 0.55, s * 0.88), 0.045]);
    const sgM = this.at(Mc, 2.2, 0, 3.3 * Math.sign((b1.x - C[0]) * -Math.sin(ya) + (b1.z - C[1]) * Math.cos(ya) || 1));
    const signal = l => [sgM.x, groundH(sgM.x, sgM.z), sgM.z, this.face(sgM.x, sgM.z, l.x, l.z), 2];
    S.sc.push(
      Object.assign(R1, { car: c1, lift: 0, men: [man(c1, 0.4, 1.5, b1), man(c1, -0.3, -1.5, b1), signal(b1)] })
    );
    S.sc.push(
      Object.assign(R2, {
        car: c2,
        lift: p2.y - groundH(p2.x, p2.z),
        men: [man(c3, 2.6, 1.8, p2), man(c3, -2.4, -1.6, p2), signal(p2)],
      })
    );
    S.sc.push(
      Object.assign(R3, {
        car: c3,
        lift: p3.y - groundH(p3.x, p3.z),
        men: [man(c3, 0.5, 1.55, p3), man(c3, -0.8, -1.55, p3), signal(p3)],
      })
    );
    S.kind = 'crane';
    return true;
  },
  /* a unit bar (x 0 … 1) laid from A to B, t thick */
  rope(M, A, B, t) {
    const d = this.X.subVectors(B, A),
      l = d.length() || 1e-3;
    d.divideScalar(l);
    const s = Math.abs(d.y) < 0.95 ? this.up : this.Q.set(1, 0, 0),
      y = this.Y.crossVectors(s, d).normalize(),
      z = this.Z.crossVectors(d, y);
    return M.makeBasis(d.clone().multiplyScalar(l), y.multiplyScalar(t), z.multiplyScalar(t)).setPosition(A);
  },
  /* ---- the scenes, every frame ---- */
  /* in the picture, and big enough there to be noticed: a truck (6 m) over 18 px of a 1080-line screen — from the whole track's view it is a speck */
  seen(P, r) {
    if (typeof camera === 'undefined' || !camera) return false;
    const d = camera.position.distanceTo(P);
    if ((U.ppm.value * 6) / Math.max(d, 1) < 18 * U.px.value) return false;
    this.S.center.copy(P);
    this.S.radius = r;
    return this.F.intersectsSphere(this.S);
  },
  update(R, dt) {
    if (!this.pool.length) return;
    if (R !== this.R) {
      this.clear();
      this.R = R;
    }
    if (R.test) return;
    if (typeof camera !== 'undefined' && camera)
      this.F.setFromProjectionMatrix(
        this.M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
        camera.coordinateSystem
      );
    if (!this.dbg && QS.has('rec') && R.t > 0.5) this.debug(R);
    for (let n = 0; n < R.all.length && this.sets.length < this.MAX; n++) {
      const c = R.all[n];
      if (c.mode !== 'out' || c.sc || this.none.has(c) || this.sets.some(S => S.c === c) || Math.abs(c.o) < 0.5)
        continue;
      const S = this.plan(R, c, n);
      if (S) this.take(S);
      else this.none.add(c);
    }
    let ch = false;
    for (const S of this.sets.slice()) {
      S.t += dt;
      if (S.debug) continue;
      const seen = this.seen(S.mid, S.r);
      if (S.c.mode !== 'out') {
        if (!seen) {
          this.drop(S);
          ch = true;
        }
        continue;
      }
      if ((S.st === 0 ? S.t > S.wait : S.st < 3 && S.t > S.hold && (S.shot || S.t > this.LATE)) && !seen) {
        this.stage(S, S.st + 1);
        ch = true;
      } // the next only once this one was shown (the user, 2026-12-10: the first look found the car already on the truck), or after LATE s nobody looked
    }
    for (let i = 0; i < this.gates.length; i++)
      if (
        this.gOpen[i] !== this.gWant[i] &&
        !this.seen(this.P.set(this.gates[i].x, this.gates[i].y + 1, this.gates[i].z), 5)
      )
        this.swing(i, this.gWant[i]);
    if (ch) this.draw();
  },
  take(S) {
    S.slot = this.pool.find(p => !p.used);
    S.slot.used = true;
    this.sets.push(S);
  },
  stage(S, st) {
    S.st = st;
    S.t = 0;
    S.hold = lerp(this.HOLD[0], this.HOLD[1], S.rng());
    S.shot = S.asked = 0;
    const sc = S.sc[st],
      P = S.slot;
    for (const k of ['truck', 'bed', 'bT', 'carrier', 'turret', 'b0', 'b1', 'b2', 'hook', 'ram', 'bC', 'bU'])
      P[k].visible = false;
    for (const [k, M] of sc.mesh) {
      P[k].matrix.copy(M);
      P[k].matrixWorldNeedsUpdate = true;
      P[k].visible = true;
    }
    if (S.kind === 'truck' && S.gate >= 0) this.gWant[S.gate] = 1;
  },
  drop(S) {
    const P = S.slot;
    for (const k in P) if (P[k].isMesh) P[k].visible = false;
    P.used = false;
    if (S.gate >= 0 && !this.sets.some(q => q !== S && q.gate === S.gate)) this.gWant[S.gate] = 0;
    this.sets.splice(this.sets.indexOf(S), 1);
  },
  clear(all) {
    for (const S of this.sets.slice()) this.drop(S);
    this.none = new WeakSet();
    this.shotT = -99;
    if (this.gWant) {
      this.gWant.fill(0);
      if (!all && this.leaves) for (let i = 0; i < this.gates.length; i++) if (this.gOpen[i]) this.swing(i, 0);
    }
    this.draw();
  },
  /* the marshals and the ropes of every scene shown */
  draw() {
    if (!this.men) return;
    const im = this.men,
      g = im.geometry.attributes,
      M = this.M,
      q = this._q || (this._q = new THREE.Quaternion()),
      one = this._1 || (this._1 = new V3(1, 1, 1)),
      C = this._c || (this._c = new THREE.Color());
    let n = 0,
      rc = [0, 0];
    for (const S of this.sets) {
      if (S.st < 1) continue;
      const sc = S.sc[S.st];
      sc.men.forEach(([x, y, z, h, p], j) => {
        q.setFromAxisAngle(this.up, h);
        im.setMatrixAt(n, M.compose(this.P.set(x, y, z), q, one));
        g.head.setXY(n, Math.cos(h), Math.sin(h));
        C.setHex(SKIN[(S.c.i * 3 + j) % SKIN.length]);
        g.skin.setXYZ(n, C.r, C.g, C.b);
        g.wave.setXYZW(n, p, 0, p ? 1 : 0, j * 2.1);
        n++;
      });
      for (const [k, A, B, t] of sc.ropes) {
        if (rc[k] >= this.ropes[k].instanceMatrix.count) continue;
        this.ropes[k].setMatrixAt(rc[k]++, this.rope(M, A, B, t));
      }
    }
    im.count = n;
    im.visible = n > 0;
    im.instanceMatrix.needsUpdate = g.head.needsUpdate = g.skin.needsUpdate = g.wave.needsUpdate = true;
    this.ropes.forEach((r, k) => {
      r.count = rc[k];
      r.visible = rc[k] > 0;
      r.instanceMatrix.needsUpdate = true;
    });
  },
  /* ACTION.pose: a car being recovered is drawn where its scene has it (and kept while the scene is in the picture after the race took it) */
  hold(v) {
    const S = this.sets.find(q => q.v === v);
    if (!S || S.st < 1) return;
    const sc = S.sc[S.st],
      e = sc.car.elements;
    v.m.copy(sc.car);
    v.b.copy(sc.car);
    v.x = e[12];
    v.y = e[13];
    v.z = e[14];
    v.lift = sc.lift;
    v.gone = false;
  },
  /* CAMS: a scene not looked at yet is worth a look, more while the race is slow (a yellow, the safety car: about a story of our car's) — the user,
     2026-12-11: a car out, a full-course yellow of a minute, and no scene seen (the yellow over in 32–50 s, the cuts 10–15 s apart, a shot of the
     wreck held on; at 7, over every story, nearly every scene was shown, which the user found a little much: each about one cut in two now);
     `ready`: under a yellow one may be shown now, so the shot on the screen ends for it (once a scene); `view`: where a post's camera aims and how wide */
  slow: R => R.flag === 'sc' || R.flag === 'fcy' || R.flag === 'in',
  showable(S, R) {
    return S.c.mode === 'out' && S.st >= 1 && !S.shot && S.t >= this.SHOW[0] && R.t - this.shotT >= this.SHOW[1];
  },
  worth(v, R, rnd) {
    const S = this.sets.find(q => q.v === v);
    if (!S || !this.showable(S, R)) return -9;
    return (this.slow(R) ? 4.5 : 2.6) + rnd * 1.3;
  },
  ready(R, only) {
    if (!this.slow(R)) return false;
    const S = this.sets.find(S => !S.asked && (!only || S.c.mine) && this.showable(S, R));
    if (S) S.asked = 1;
    return !!S;
  } /* once a scene: the cut may go elsewhere */,
  waiting(v) {
    const S = this.sets.find(q => q.v === v);
    return !S || S.st < 1;
  } /* a car out and no scene of it yet: only the wreck */,
  took(v, R) {
    const S = this.sets.find(q => q.v === v);
    if (!S || S.st < 1) return null;
    S.shot = 1;
    this.shotT = R.t;
    return S;
  },
  view(S) {
    const sc = S.sc[S.st],
      c = this.at(sc.car, 0, 0.6, 0);
    let x = c.x,
      z = c.z,
      k = 1,
      ux = 1,
      uz = 0;
    for (const [key, M] of sc.mesh)
      if (key === 'truck' || key === 'carrier') {
        x += M.elements[12];
        z += M.elements[14];
        k++;
        ux = M.elements[0];
        uz = M.elements[2];
      }
    x /= k;
    z /= k;
    const l = Math.hypot(ux, uz) || 1;
    return { x, y: c.y, z, w: Math.max(14, Math.hypot(x - c.x, z - c.z) * 2 + 10), ux: ux / l, uz: uz / l };
  } /* ux, uz: the truck's or the crane's way, best seen from its side */,
  /* ?rec=truck2 / crane3: the car nearest ?s= put out there, on the barrier's side (?side=-1 the left), in that scene for good */
  debug(R) {
    this.dbg = true;
    const [, kind, st] = /^(truck|crane)(\d?)$/.exec(QS.get('rec')) || [0, 'truck', '2'],
      T = R.T,
      s = +(QS.get('s') || 0),
      k = MAP.si(T, s),
      sg = +(QS.get('side') || 1),
      run = sg > 0 ? T.runR[k] : T.runL[k];
    let n = -1,
      bd = 1e9;
    R.all.forEach((c, i) => {
      if (c.sc || c.mode !== 'race') return;
      const d = Math.abs(RACE.apart(T, c.s, s));
      if (d < bd) {
        bd = d;
        n = i;
      }
    });
    if (n < 0) return;
    const c = R.all[n],
      o = sg * (T.w[k] / 2 + (kind === 'crane' ? Math.max(1.2, run - 3.2) : Math.min(5, run * 0.45)));
    Object.assign(c, {
      mode: 'out',
      v: 0,
      s: k * T.ds,
      k,
      o,
      u: 0,
      x: T.x[k] - T.tz[k] * o,
      z: T.z[k] + T.tx[k] * o,
      a: Math.atan2(T.tz[k], T.tx[k]) + 0.6,
    });
    c.px = c.x;
    c.pz = c.z;
    c.pa = c.a;
    const v = CARS.list[n],
      D = CARS_OF[c.type];
    this.lay(v.m, T, k, c.x, c.z, c.a, D.xf, D.xr, 0.82);
    v.x = c.x;
    v.z = c.z;
    const S = this.plan(R, c, n, kind);
    if (!S) {
      console.log('rec: no room for a ' + kind);
      return;
    }
    S.debug = true;
    this.take(S);
    this.stage(S, +(st || 2));
    if (S.gate >= 0) this.swing(S.gate, 1);
    this.draw();
  },
  /* the showroom: the truck with its bed down, the crane with its boom up and out, a gate open */
  show(g, kind) {
    const K = KIT,
      G = { truck: this.geo(K => this.truck(K)), bed: this.geo(K => this.bed(K)) },
      mk = (geo, M) => {
        const m = new THREE.Mesh(geo, K.mat());
        m.matrixAutoUpdate = false;
        m.matrix.copy(M);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
        return m;
      },
      I = new THREE.Matrix4();
    if (kind === 0) {
      const th = this.TH,
        sn = Math.sin(th),
        cs = Math.cos(th),
        Px = -4.45 - 0.35 * sn,
        Py = 0.95 + 0.35 * cs,
        d = (Py - 0.15) / sn,
        Fb = [Px - d * cs + this.BED * cs, Py - d * sn + this.BED * sn];
      mk(G.truck, I);
      mk(G.bed, new THREE.Matrix4().makeTranslation(Fb[0], Fb[1], 0).multiply(new THREE.Matrix4().makeRotationZ(th)));
      return;
    }
    if (kind === 2) {
      mk(
        this.geo(K => {
          this.leaf(K, 1);
        }),
        new THREE.Matrix4().makeRotationY(this.OPEN)
      );
      mk(
        this.geo(K => {
          this.leaf(K, -1);
        }),
        new THREE.Matrix4().makeTranslation(6, 0, 0).multiply(new THREE.Matrix4().makeRotationY(-this.OPEN))
      );
      mk(
        this.geo(K => {
          for (const u of [0, 6]) {
            K.beam([u, -0.4, -0.1], [u, 1.32, -0.1], 0.17, 0x9aa0a4);
            K.beam([u, 1.06, -0.1], [u, 1.33, -0.1], 0.18, 0xc8302a);
          }
        }),
        I
      );
      return;
    }
    const Mt = new THREE.Matrix4().makeTranslation(-2.6, 1.42, 0).multiply(new THREE.Matrix4().makeRotationY(-0.6)),
      al = 0.62,
      e = 4.5,
      B0 = Mt.clone()
        .multiply(new THREE.Matrix4().makeTranslation(0.9, 2.05, 0))
        .multiply(new THREE.Matrix4().makeRotationZ(al)),
      tip = new V3(2 * e + 10.3, -0.35, 0).applyMatrix4(B0);
    mk(
      this.geo(K => this.carrier(K)),
      I
    );
    mk(
      this.geo(K => this.turret(K)),
      Mt
    );
    [0, 1, 2].forEach(k =>
      mk(
        this.geo(K => this.boom(K, k)),
        B0.clone().multiply(new THREE.Matrix4().makeTranslation(k * e, 0, 0))
      )
    );
    mk(
      this.geo(K => this.hook(K)),
      new THREE.Matrix4().makeTranslation(tip.x, tip.y - 3, tip.z)
    );
    mk(
      this.geo(K => K.rod([0, 0, 0], [1, 0, 0], 0.17, 0.17, 10, 0x9aa0a6, KIND.steel, true)),
      this.rope(new THREE.Matrix4(), new V3(1.3, 0.5, 0).applyMatrix4(Mt), new V3(3.8, -0.48, 0).applyMatrix4(B0), 1)
    );
    mk(
      this.geo(K => K.box(0.5, -0.5, 0, 1, 1, 1, 0x26282b)),
      this.rope(new THREE.Matrix4(), tip, new V3(tip.x, tip.y - 3, tip.z), 0.035)
    );
  },
};
