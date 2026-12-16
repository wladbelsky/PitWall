'use strict';
/* ===== What the tyres leave (the user, 2026-12-10; then: not too many by the end of a long race, kept to its end, and there after time away)
   Three kinds, each bounded however long the race:
   - every circuit's: the braking zones' black lines, the marbles off the line — the asphalt's shader (TRACKMESH, more as the race goes on: U.marks);
   - a car let go (a spin, a car off: `free`): RACE notes it (`R.mk`, the last RACE.MK, kept with the race's save), and so does time away
     (SIM.ahead); on the screen its wheels draw it as it slides, after a load or time away it is drawn again from the note (`synth`: the car slid on as
     it went, slowing, its turn dying away) — so the marks of the last hours are there when the wallpaper comes back;
   - the small ones: a locked wheel's line, the ruts of a car running wide over the grass or the gravel — only on the screen, fading out over
     MARKS.AGE s of the race (U.mkT) into the shader's.
   Quads 24 cm wide in two rings (the notes' NB, the small ones' NC), the oldest written over; laid where each wheel stands (ACTION.pose, v.wp:
   x, height, z, s, o). CFG.perf.marks false (?marks=0, perfFlags): none of it, to measure what it costs. ===== */
const MARKS = {
  NB: 30000,
  NC: 12000,
  W: 0.24,
  AGE: 3600,
  KEEP: 21600,
  mesh: null,
  last: new Map(),
  seen: 0,
  all: true,
  WAIT: 64,
  gc: { k: 0, o: 0, ss: 0, x: 0, z: 0 },
  out: [0, 0],
  build(scene) {
    this.mesh = null;
    if (CFG.perf.marks === false) return;
    const N = this.NB + this.NC,
      g = new THREE.BufferGeometry(),
      I = new Uint32Array(N * 6);
    for (let q = 0; q < N; q++) I.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6);
    this.pa = new THREE.BufferAttribute(new Float32Array(N * 12), 3);
    this.ma = new THREE.BufferAttribute(new Float32Array(N * 16), 4);
    g.setAttribute('position', this.pa);
    g.setAttribute('mark', this.ma);
    g.setAttribute(
      'normal',
      new THREE.BufferAttribute(
        new Float32Array(N * 12).map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3
      )
    );
    g.setIndex(new THREE.BufferAttribute(I, 1));
    const { attribute, mix, float, step, abs, smoothstep: ss, clamp } = THREE.TSL,
      A = attribute('mark', 'vec4'),
      m = new THREE.MeshLambertNodeMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
      });
    // x how dark, y the ground (0 asphalt: rubber; 1 grass: the earth under it; 2 gravel: ploughed), z the race's clock it was laid at (a car let go's: −1 − it, fading
    // over KEEP, the small ones' over AGE: the rubber worn off by the cars, the grass grown back), w across (−1 … 1: soft edges)
    m.colorNode = mix(mix(col3(0x0b0b0c), col3(0x3a3020), step(0.5, A.y)), col3(0x6a5e50), step(1.5, A.y));
    const kept = step(A.z, -0.5),
      age = clamp(
        float(1).sub(U.mkT.sub(mix(A.z, A.z.negate().sub(1), kept)).div(mix(float(this.AGE), float(this.KEEP), kept))),
        0,
        1
      ).sqrt();
    m.opacityNode = A.x
      .mul(ss(1, 0.4, abs(A.w)))
      .mul(mix(float(1), float(0.55), U.wet.mul(step(A.y, 0.5))))
      .mul(age);
    const o = (this.mesh = new THREE.Mesh(g, m));
    o.frustumCulled = false;
    o.receiveShadow = true;
    o.renderOrder = 2;
    scene.add(o);
    this.ring = [
      { at: this.NC, N: this.NB, k: 0, n: 0, lo: 1e9, hi: -1 },
      { at: 0, N: this.NC, k: 0, n: 0, lo: 1e9, hi: -1 },
    ]; // the small ones first: drawn alone (the common case) only their ring is (the review, 2026-12-11: every note's 30 000 quads, most of them empty, were drawn with them)
    this.clear();
  },
  clear() {
    this.last.clear();
    this.seen = 0;
    this.all = true;
    if (!this.mesh) return;
    for (const r of this.ring) r.k = r.n = 0;
    this.pa.array.fill(0);
    this.ma.array.fill(0);
    this.whole();
    this.mesh.geometry.setDrawRange(0, 0);
  },
  /* both buffers sent whole: as one range, so that what is laid before the next frame is drawn adds to it and does not take its place */
  whole() {
    for (const a of [this.pa, this.ma]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, a.array.length);
      a.needsUpdate = true;
    }
  },
  /* the ground under a point of the track: 0 asphalt (kerbs, the asphalt run-off, the pit lane, escape roads), 1 grass, 2 gravel — as RACE.ground */
  ground(T, s, o, x, z) {
    const L = T.L,
      c = this.gc,
      ss = ((s % L) + L) % L;
    c.k = MAP.si(T, ss);
    c.o = o;
    c.ss = ss > L / 2 ? ss - L : ss;
    c.x = x;
    c.z = z;
    return RACE.ground(T, c);
  },
  /* each frame after the poses: the notes not drawn yet, then a quad from where each marking wheel was to where it is */
  update(R) {
    if (!this.mesh) return;
    for (const G of this.ring) {
      G.lo = 1e9;
      G.hi = -1;
    }
    this.sync(R);
    const T = R.T;
    for (const v of CARS.list) {
      const c = v.c;
      if (!c || !v.wp || v.gone) continue;
      const free = c.mode === 'free',
        slip = free ? Math.abs(Math.sin(c.a - Math.atan2(c.vz, c.vx))) : 0,
        L = this.last.get(v) || (this.last.set(v, [null, null, null, null]), this.last.get(v));
      for (let k = 0; k < 4; k++) {
        const W = v.wp[k],
          g = this.ground(T, W[3], W[4], W[0], W[2]),
          on = free ? (g > 0 ? c.v > 2 : slip > 0.25 || c.skid > 0.5) : g > 0 ? c.v > 3 : k < 2 && c.skid > 0.25,
          P = L[k];
        if (!on) {
          L[k] = null;
          continue;
        }
        if (!P || P.f !== free) {
          L[k] = { x: W[0], y: W[1], z: W[2], f: free };
          continue;
        }
        const d = Math.hypot(W[0] - P.x, W[2] - P.z);
        if (d < (free ? 0.9 : 2.4)) continue;
        if (d > 8) {
          P.x = W[0];
          P.y = W[1];
          P.z = W[2];
          continue;
        }
        const B = { x: W[0], y: W[1], z: W[2] };
        this.quad(
          free ? 0 : 1,
          P,
          B,
          g ? 0.5 : free ? 0.25 + 0.4 * Math.max(slip, c.skid * 0.6) : 0.3 + 0.4 * Math.min(1, c.skid),
          g,
          free ? -1 - R.t : R.t
        );
        P.x = B.x;
        P.y = B.y;
        P.z = B.z;
      }
    }
    this.flush();
  },
  /* the notes since the last look: all of them once a page (a load), after that those of time away (RACE's own are drawn by the wheels as they happen) */
  sync(R) {
    const M = R.mk || [];
    for (const q of M) if (q[0] > this.seen && (this.all || q[7])) this.synth(R, q);
    this.seen = R.mkN || 0;
    this.all = false;
  },
  /* a note drawn again: a car let go at s, o at v m/s, turned h off the road's way, its body turning at w — it slides on, its way bending a little,
     slowing by the ground and by how far sideways it is, its turn dying away, until it stops or meets the barrier; rubber on the asphalt only while
     it goes sideways, ruts wherever it is off it */
  synth(R, q) {
    const T = R.T,
      [, s0, o0, v0, h0, w0, , , t0] = q,
      born = -1 - (t0 || R.t),
      i = MAP.si(T, s0),
      hd = Math.atan2(T.tz[i], T.tx[i]),
      L = [null, null, null, null],
      X = [1.35, 1.35, -1.3, -1.3],
      Y = [0.82, -0.82, 0.82, -0.82],
      out = this.out;
    let x = T.x[i] - T.tz[i] * o0,
      z = T.z[i] + T.tx[i] * o0,
      a = hd + h0,
      tr = hd + h0 * 0.4,
      v = v0,
      w = w0,
      s = s0;
    for (let t = 0; t < 6 && v > 1.5; t += 0.1) {
      x += Math.cos(tr) * v * 0.1;
      z += Math.sin(tr) * v * 0.1;
      a += w * 0.1;
      tr += w * 0.012;
      w *= 0.95;
      ACTION.place(T, s, x, z, out);
      s = out[0];
      const o = out[1],
        j = MAP.si(T, ((s % T.L) + T.L) % T.L),
        g = this.ground(T, s, o, x, z),
        slip = Math.abs(Math.sin(a - tr));
      if (Math.abs(o) - T.w[j] / 2 > MAP.run(T, j, Math.sign(o) || 1) + 0.5) break;
      v -= (g === 2 ? 14 : g === 1 ? 6 : 6 + 5 * slip) * 0.1;
      const ca = Math.cos(a),
        sa = Math.sin(a);
      for (let k = 0; k < 4; k++) {
        const wx = x + ca * X[k] - sa * Y[k],
          wz = z + sa * X[k] + ca * Y[k];
        ACTION.place(T, s, wx, wz, out);
        const ws = out[0],
          wo = out[1],
          B = { x: wx, y: ACTION.high(T, ws, wo, wx, wz), z: wz },
          gw = this.ground(T, ws, wo, wx, wz),
          P = L[k];
        if (!gw && slip < 0.25) {
          L[k] = null;
          continue;
        }
        if (!P) {
          L[k] = B;
          continue;
        }
        if (Math.hypot(B.x - P.x, B.z - P.z) < 0.9) continue;
        this.quad(0, P, B, gw ? 0.5 : 0.25 + 0.4 * slip, gw, born);
        L[k] = B;
      }
    }
  },
  quad(r, A, B, dark, ground, born) {
    const G = this.ring[r],
      q = G.at + G.k,
      P = this.pa.array,
      M = this.ma.array,
      dx = B.x - A.x,
      dz = B.z - A.z,
      l = Math.hypot(dx, dz) || 1,
      nx = ((-dz / l) * this.W) / 2,
      nz = ((dx / l) * this.W) / 2,
      y0 = A.y + 0.02,
      y1 = B.y + 0.02;
    P.set([A.x - nx, y0, A.z - nz, A.x + nx, y0, A.z + nz, B.x + nx, y1, B.z + nz, B.x - nx, y1, B.z - nz], q * 12);
    M.set([dark, ground, born, -1, dark, ground, born, 1, dark, ground, born, 1, dark, ground, born, -1], q * 16);
    if (q < G.lo) G.lo = q;
    if (q > G.hi) G.hi = q;
    G.k = (G.k + 1) % G.N;
    G.n++;
  },
  /* a range a ring, sent as the next frame is drawn: three.js lets the ranges go once they are sent. Not cleared here — a slow frame takes several
     steps, and a step's marks would never get to the card; never drawn for long (WAIT ranges), the whole once */
  flush() {
    if (this.ring.every(G => G.hi < 0)) return;
    if (this.pa.updateRanges.length > this.WAIT) this.whole();
    for (const G of this.ring)
      if (G.hi >= 0) {
        this.pa.addUpdateRange(G.lo * 12, (G.hi - G.lo + 1) * 12);
        this.ma.addUpdateRange(G.lo * 16, (G.hi - G.lo + 1) * 16);
      }
    this.pa.needsUpdate =
      this.ma.needsUpdate = true; /* a range a ring: one over both sent all between them, 3 MB a frame (the review) */
    const [b, c] = this.ring;
    this.mesh.geometry.setDrawRange(0, (b.n ? b.at + Math.min(b.n, b.N) : Math.min(c.n, c.N)) * 6);
  },
};
