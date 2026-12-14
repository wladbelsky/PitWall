'use strict';
/* ===== A big wheel in a fan zone (the user, 2026-12-10): MAP.wheel (js/venue.js) — behind a stand by the line, its face to the track. Two A-frames of
   white tubes hold the hub; the rim (two rings and the truss between them, spokes, a bulb every 5°, lit at night) turns once in WHEEL.TURN s; the
   gondolas hang from the rim and stay upright (instances placed every frame); a platform with its rails and stairs, a ticket booth at the foot. ===== */
const WHEEL = {
  TURN: 240,
  HUES: [
    [0xd8342c, 0xf2c230, 0x2f8be0, 0x3cb371],
    [0xe0457b, 0x7a5cd6, 0x2fb5c9, 0xf2c230],
    [0xf2f2f2, 0xd8342c, 0xf2f2f2, 0x2f8be0],
    [0xff8a1f, 0xffd23f, 0x5ad1e8, 0xf25f9a],
  ],
  root: null,
  spin: null,
  cabins: null,
  a: 0,
  m: new THREE.Matrix4(),
  p: new V3(),
  q: new THREE.Quaternion(),
  one: new V3(1, 1, 1),
  build(scene) {
    const W = (this.W = MAP.wheel);
    this.root = null;
    if (!W) return;
    const g = (this.root = new THREE.Group()),
      X = new V3(W.ux, 0, W.uz),
      Y = new V3(0, 1, 0),
      Z = new V3().crossVectors(X, Y);
    g.matrixAutoUpdate = false;
    g.matrix.makeBasis(X, Y, Z).setPosition(W.x, W.y + W.h, W.z);
    scene.add(g);
    KIT.open();
    KIT.frame(0, 0, 0, 1, 0, 0, 1);
    this.frame(W, KIT);
    KIT.mesh(g);
    const s = (this.spin = new THREE.Group());
    g.add(s);
    KIT.open();
    KIT.frame(0, 0, 0, 1, 0, 0, 1);
    this.rim(W, KIT);
    KIT.mesh(s);
    KIT.open();
    KIT.frame(0, 0, 0, 1, 0, 0, 1);
    this.cabin(W, KIT);
    const im = (this.cabins = new THREE.InstancedMesh(KIT.geo(), KIT.mat(), W.n));
    im.castShadow = !CFG.low;
    im.receiveShadow = true;
    im.frustumCulled = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    g.add(im);
    this.a = (W.x * 0.37 + W.z * 0.11) % TAU;
    this.update(0);
  },
  /* what stands: two A-frames (u ±9 on the ground to the hub, z ±4.5 → ±1.7), the axle, the platform under the rim, its rails, the stairs, a booth */
  frame(W, K) {
    const h = W.h,
      T = 0xf4f5f6,
      Gr = 0x8a8f96;
    for (const z of [-1, 1]) {
      for (const u of [-1, 1]) K.rod([u * 9.5, -h - 0.5, z * 4.6], [u * 0.6, 0, z * 1.75], 0.36, 0.28, 10, T);
      K.beam([-6.6, -h + 8, z * 3.9], [6.6, -h + 8, z * 3.9], 0.24, T);
      K.beam([-3.3, -h + 17, z * 2.95], [3.3, -h + 17, z * 2.95], 0.2, T);
    }
    K.rod([0, 0, -2.1], [0, 0, 2.1], 0.55, 0.55, 12, Gr, 0, true);
    const P = -h + 1.3;
    K.box(0, -h, 0, 15, 1.3, 7, 0xb9b4aa, KIND.concrete);
    for (let k = 0; k < 5; k++) K.box(-8.1 - k * 0.32, -h, 0, 0.32, 1.3 - k * 0.26, 3, 0xb9b4aa, KIND.concrete);
    for (const u of [-6.8, 6.8]) K.box(u, P, 0, 0.06, 1.05, 6.2, Gr);
    K.box(0, P, -3.1, 13.6, 1.05, 0.06, Gr);
    K.box(12.8, -h, 0, 2.6, 2.4, 2, 0xf4f5f6);
    for (let k = 0; k < 6; k++)
      K.box(11.73 + k * 0.43, -h + 2.4, 0, 0.43, 0.35, 2.5, k % 2 ? 0xf4f5f6 : this.HUES[W.hue][0], KIND.cloth);
    K.box(11.48, -h + 0.9, 0, 0.04, 0.8, 1.2, 0x2a3640, KIND.glass);
  },
  /* what turns: the rims (two rings, z ±1.1, an inner ring each and a zigzag: a truss), the spokes, a cross member and its hanger at every gondola, bulbs */
  rim(W, K) {
    const R = W.R,
      n = 72,
      T = 0xf4f5f6,
      H = this.HUES[W.hue],
      at = (r, a, z) => [r * Math.cos(a), r * Math.sin(a), z];
    for (const z of [-1.1, 1.1])
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU,
          b = ((k + 1) / n) * TAU;
        K.rod(at(R, a, z), at(R, b, z), 0.16, 0.16, 6, T);
        K.rod(at(R - 1.3, a, z), at(R - 1.3, b, z), 0.1, 0.1, 5, T);
        if (k % 2 === 0) K.rod(at(R, a, z), at(R - 1.3, b, z), 0.06, 0.06, 4, T);
        K.box(...at(R + 0.2, a, z * 1.02), 0.26, 0.26, 0.26, H[k % 4], KIND.lamp);
      }
    for (let k = 0; k < W.n; k++) {
      const a = (k / W.n) * TAU;
      for (const z of [-1, 1]) K.rod(at(0.9, a, z * 0.7), at(R - 1.3, a, z * 1.1), 0.035, 0.03, 4, 0xcfd3d8);
      K.beam(at(R - 0.15, a, -1.15), at(R - 0.15, a, 1.15), 0.12, T);
    }
    for (let k = 0; k < 12; k++) {
      const a = ((k + 0.5) / 12) * TAU;
      K.box(...at(1.2, a, 0), 0.5, 0.5, 0.5, H[k % 4], KIND.lamp);
    }
  },
  /* a gondola, its pivot at the top: a hanger, a cabin of glass with a coloured roof and floor */
  cabin(W, K) {
    const H = this.HUES[W.hue];
    K.rod([0, 0, 0], [0, -0.85, 0], 0.05, 0.05, 5, 0x8a8f96);
    K.box(0, -1.1, 0, 1.9, 0.3, 1.5, H[1], KIND.cloth);
    K.box(0, -2.6, 0, 1.8, 1.5, 1.4, 0x9fc7d8, KIND.glass);
    K.box(0, -2.9, 0, 1.9, 0.3, 1.5, H[2]);
  },
  update(dt) {
    if (!this.root) return;
    const W = this.W;
    this.a = (this.a + (dt * TAU) / this.TURN) % TAU;
    this.spin.rotation.z = this.a;
    for (let k = 0; k < W.n; k++) {
      const a = this.a + (k / W.n) * TAU;
      this.cabins.setMatrixAt(
        k,
        this.m.compose(this.p.set((W.R - 0.15) * Math.cos(a), (W.R - 0.15) * Math.sin(a), 0), this.q, this.one)
      );
    }
    this.cabins.instanceMatrix.needsUpdate = true;
  },
  /* the showroom: a wheel at the origin */
  show(g) {
    const keep = MAP.wheel;
    MAP.wheel = { x: 0, z: 0, y: 0, ux: 1, uz: 0, vx: 0, vz: 1, R: 24, h: 28.5, n: 24, hue: SSEED % 4 };
    this.build(g);
    MAP.wheel = keep;
  },
};
