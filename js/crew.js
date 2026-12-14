'use strict';
/* ===== The crews in the pits =====
   Eight people a team, at its garage all race: when one of its cars stops there they come out, change the wheels of one side, go round it,
   change the other's, fuel it, help the driver, and go back. In the garage's own frame: f metres ahead of a car's middle, r metres towards
   the garages. (A crew used to come for a car and go with it: they popped up and vanished, two cars of a team brought two crews into one
   garage, and under a safety car more were out than were drawn — people blinked in and out mid-stride; the user.) Drawn near the camera only.
   They run, not slide (the user, 2026-12-05): a step speeds them up and slows them down by the place they make for (V, ACC); the legs swing
   from the hips, the arms against them, the body dips at every step and leans in; the leg coming forward is lifted. The figure is one
   model: its legs and arms are marked (attribute limb) and turned in the vertex shader by each one's walk (phase, swing, heading). */
const CREW = {
  N: 72,
  FAR: 260,
  DOWN: 0.18,
  S: new Map(),
  mesh: null,
  V: 3.6,
  ACC: 9,
  STEP: 2.7,
  HIP: 0.86,
  SH: 1.28,
  GUN: 0.25,
  PULL: 0.45,
  /* where they wait: inside their own garage (its door 1.9 m on, its walls at ±2.72), clear of what stands tall in it — the stacks of tyres, the
     paint's fuel rig — and out of it each by a way of its own (two used to wait in the garages next door, and a shut one's shutter was walked
     through: the user; a team's garage is never shut now, PITS) */
  /* a helmet instead of a bare head (the user, 2026-12-10: their heads looked odd — pale balls with a dark cap): a shell in the team's colour (cloth,
     as the suit), a little longer than high and back, a dark visor across the face (the figure looks along -z), the shell's rim under it */
  helmet(K, y) {
    const g = new THREE.IcosahedronGeometry(1, 1),
      p = g.attributes.position,
      b = K.b,
      team = K.c(0xffffff),
      visor = K.c(0x15191e),
      R = [0.128, 0.148, 0.14],
      O = [0, y + 0.018, 0.01];
    for (let i = 0; i < p.count; i += 3) {
      let cy = 0,
        cz = 0;
      for (let j = 0; j < 3; j++) {
        cy += p.getY(i + j) / 3;
        cz += p.getZ(i + j) / 3;
      }
      const v = cz < -0.42 && cy > -0.38 && cy < 0.3,
        c = v ? visor : team;
      for (let j = 0; j < 3; j++) {
        const x = p.getX(i + j),
          Y = p.getY(i + j),
          z = p.getZ(i + j),
          n = [x / R[0], Y / R[1], z / R[2]],
          l = Math.hypot(...n);
        b.pos.push(O[0] + x * R[0], O[1] + Y * R[1], O[2] + z * R[2]);
        b.nor.push(n[0] / l, n[1] / l, n[2] / l);
        b.col.push(...c);
        b.kit.push(0, 0, v ? 0 : KIND.cloth, 0);
      }
    }
    g.dispose();
  },
  HOME: [
    [0.95, 2.85],
    [2.2, 2.75],
    [-0.95, 2.85],
    [-0.45, 3.5],
    [-1.45, 3.3],
    [0.2, 3.45],
    [1.75, 2.2],
    [0, 2.6],
  ],
  glow: THREE.TSL.uniform(0),
  build(scene) {
    this.N = 8 * new Set(ACTION.R.cars.map(c => c.team)).size;
    this.S.clear(); // everybody of every team: none is ever left out
    const K = KIT,
      { attribute, step, mix, vec3, sin, cos, max, clamp, positionLocal, positionGeometry, float } = THREE.TSL,
      A = attribute('kit', 'vec4'),
      m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }),
      cloth = step(KIND.cloth - 0.5, A.z).mul(step(A.z, KIND.cloth + 0.5));
    m.colorNode = attribute('color', 'vec3').mul(mix(vec3(1), attribute('hue', 'vec3'), cloth));
    m.emissiveNode = m.colorNode.mul(this.glow); // lit by its garage's lamps (`glow`: at the base while the paint is open, more after dark — the user: dark against the bright walls)
    /* a leg turns about its hip, an arm about its shoulder, against the leg on its side; + is forward (the figure looks along -z). Instancing is
       done before positionNode: the turn is worked out in the figure's frame and turned to the world's by the heading (cos, sin) */
    const L = attribute('limb', 'vec2'),
      W = attribute('walk', 'vec4'),
      p = positionGeometry,
      leg = step(0.5, L.x).mul(step(L.x, 1.5)),
      arm = step(1.5, L.x),
      legA = sin(W.x).mul(W.y).mul(L.y.negate());
    const a = leg.mul(legA).add(arm.mul(legA).mul(-1.2)),
      dy = p.y.sub(mix(float(this.HIP), float(this.SH), arm)),
      ca = cos(a),
      sa = sin(a),
      lift = leg
        .mul(max(cos(W.x).mul(L.y.negate()), 0))
        .mul(W.y)
        .mul(0.16)
        .mul(clamp(dy.negate().div(this.HIP), 0, 1));
    const ny = dy.mul(ca).sub(p.z.mul(sa)).sub(dy).add(lift),
      nz = dy.mul(sa).add(p.z.mul(ca)).sub(p.z);
    m.positionNode = positionLocal.add(vec3(nz.mul(W.w), ny, nz.mul(W.z)));
    this.mesh = [true, false].map(up => {
      K.open();
      K.at = (u, h, v) => [u, h, v];
      const rods = [],
        rod = K.rod;
      K.rod = function (...q) {
        const i0 = this.b.pos.length / 3;
        rod.apply(this, q);
        rods.push([i0, this.b.pos.length / 3]);
      };
      try {
        STANDS.person(0, up ? 0 : 0.16, 0, 0xffffff, 0xe8e8ea, up, 0x2a2f3a, false);
      } finally {
        K.rod = rod;
      }
      this.helmet(K, (up ? 0.86 : 0.3) + 0.63);
      const g = K.geo(),
        lb = new Float32Array(g.attributes.position.count * 2);
      if (up)
        for (const [k, kind, side] of [
          [0, 1, -1],
          [1, 1, 1],
          [4, 2, -1],
          [5, 2, 1],
        ])
          for (let i = rods[k][0]; i < rods[k][1]; i++) {
            lb[i * 2] = kind;
            lb[i * 2 + 1] = side;
          } // the person's rods: two legs, the body, the shoulders, two arms
      g.setAttribute('limb', new THREE.Float32BufferAttribute(lb, 2));
      const H = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 3), 3),
        Wk = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 4), 4);
      H.setUsage(THREE.DynamicDrawUsage);
      Wk.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('hue', H);
      g.setAttribute('walk', Wk);
      const im = new THREE.InstancedMesh(g, m, this.N);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.castShadow = im.receiveShadow = true;
      im.frustumCulled = false;
      im.count = 0;
      scene.add(im);
      return im;
    });
  },
  /* where one of them should be, and whether down at a wheel; t the stop, 0 … 1 (under 0 waiting, over 1 done). They go as the car stops (they
     waited an eighth of the stop, and the wheels came off before they were there: the user); 0–3 change the wheels, the garage's side first, the other from a third of
     the stop (going round takes ~2.4 s: the wheels of either side stay off about as long) */
  task(n, t) {
    const s = t < 0.34 ? 1 : -1;
    if (t < 0 || t > 0.98) return [...this.HOME[n], 0];
    if (n < 4) {
      if (t >= 0.78) return [...this.HOME[n], 0];
      const f = n < 2 ? 1.34 : -1.34;
      return n % 2 ? [f + 0.75, s * 1.75, 0] : [f, s * 1.5, 1];
    }
    if (n === 4) return t < 0.86 ? [-1.9, 1.35, 0] : [-1.8, 1.7, 0];
    if (n === 5) return t < 0.7 ? [0.1, -1.4, 0] : [0.15, 2, 0];
    if (n === 6) return [3.3, 0.9, 0];
    return t < 0.2 || t > 0.7 ? [-3.2, 0.5, 0] : [-3.4, 1.15, 0];
  },
  /* the way to (f, r) through the car (it takes |f| < 2.75, |r| < 1.3 with a person's width) goes round its end: out of the garage's door first,
     then along its side to the corner, then round it — between the car and the garages' pillars (r 1.35), never through either */
  way(m, f, r) {
    let cut = false;
    for (let q = 0.1; q < 1 && !cut; q += 0.1)
      cut = Math.abs(m.f + (f - m.f) * q) < 2.75 && Math.abs(m.r + (r - m.r) * q) < 1.3;
    if (!cut) return [f, r];
    const e = (Math.abs(m.f) > 0.3 ? m.f : f) > 0 ? 1 : -1;
    if (m.r > 1.75) return [clamp(m.f, -2.3, 2.3), 1.35];
    if (Math.abs(m.f) < 2.95) return [e * 3.05, clamp(m.r, -1.35, 1.35)];
    return [e * 3.05, Math.sign(r) * 1.35];
  },
  update(dt) {
    const R = ACTION.R,
      T = R.T,
      P = T.pit,
      c3 = this._m || (this._m = new THREE.Matrix4()),
      q = this._q || (this._q = new THREE.Quaternion()),
      ql = this._l || (this._l = new THREE.Quaternion()),
      up = this._u || (this._u = new V3(0, 1, 0)),
      ax = this._x || (this._x = new V3(1, 0, 0)),
      V = this._v || (this._v = new V3()),
      one = this._1 || (this._1 = new V3(1, 1, 1)),
      sq = this._2 || (this._2 = new V3()),
      n = [0, 0];
    // each team's crew works on its car in the box, if one is there; the other waits in the lane behind (RACE.pit)
    const at = this.at || (this.at = new Map());
    at.clear();
    for (const c of R.cars) {
      const e = at.get(c.team);
      if (!e || (c.mode === 'pit' && c.pit === 1 && !(e.mode === 'pit' && e.pit === 1))) at.set(c.team, c);
    }
    for (const [team, c] of at) {
      let A = this.S.get(team);
      if (!A) this.S.set(team, (A = this.HOME.map(h => ({ f: h[0], r: h[1], a: 0, t: 0, v: 0 }))));
      const b = RACE.garage(R, team),
        t = c.mode === 'pit' && c.pit === 1 ? c.stop / c.hold : -1,
        i = MAP.si(T, b),
        o0 = P.side * (T.w[i] / 2 + 16),
        ta = Math.atan2(T.tz[i], T.tx[i]);
      pt(b, o0, 0, V);
      const near = V.distanceToSquared(camera.position) < this.FAR * this.FAR;
      A.forEach((m, k) => {
        let [f, r, low] = this.task(k, t);
        [f, r] = this.way(m, f, r);
        // a run: faster as far as it can still stop at the place, never faster than V
        const df = f - m.f,
          dr = r - m.r,
          d = Math.hypot(df, dr),
          vt = d > 0.02 ? Math.min(this.V, Math.sqrt(2 * this.ACC * d)) : 0;
        m.v = clamp(vt, m.v - this.ACC * 1.6 * dt, m.v + this.ACC * dt);
        const s = Math.min(d, m.v * dt);
        if (d > 0.02) {
          m.f += (df / d) * s;
          m.r += (dr / d) * s;
          m.t += s;
        } else m.v = 0;
        const go = d > 0.25,
          want = go ? Math.atan2(dr * P.side, df) : Math.atan2(-m.r * P.side, Math.abs(m.f) < 2.2 ? 0 : -m.f);
        m.a += angleWrap(want - m.a) * Math.min(1, dt * 9);
        // down at a wheel: the standing figure crouches (shorter) in DOWN s, then the kneeling one takes its place; up again the other way (it was swapped at once)
        m.k = clamp((m.k || 0) + (low && !go && m.v < 0.5 ? dt : -dt) / this.DOWN, 0, 1);
        if (!near) return;
        const pose = m.k >= 1 ? 1 : 0,
          j = n[pose];
        if (j >= this.N) return;
        n[pose]++;
        const run = pose ? 0 : Math.min(1, m.v / this.V),
          ph = (m.t * TAU) / this.STEP,
          sw = 0.5 * run,
          leg = sw * Math.sin(ph),
          yaw = -(ta + m.a) - Math.PI / 2;
        pt(b + m.f, o0 + m.r * P.side, 0.014 - this.HIP * (1 - Math.cos(leg)), V);
        q.setFromAxisAngle(up, yaw).multiply(ql.setFromAxisAngle(ax, -0.14 * run));
        c3.compose(V, q, pose ? one : sq.set(1, 1 - 0.36 * m.k, 1));
        c3.toArray(this.mesh[pose].instanceMatrix.array, j * 16); // the body dips as the legs open: the feet stay on the ground
        const G = this.mesh[pose].geometry.attributes;
        G.hue.array.set(ACTION.hue[c.i], j * 3);
        const W = G.walk.array;
        W[j * 4] = ph;
        W[j * 4 + 1] = sw;
        W[j * 4 + 2] = Math.cos(yaw);
        W[j * 4 + 3] = Math.sin(yaw);
      });
      /* a wheel comes off only once its gun is down at it (GUN s on the nut, PULL s to draw it off: ACTION.wheels), and goes back on before they
         leave that side: s of each wheel's, its axle's gun (0 front, 2 rear) on its side of the car — the garage's (k & 1 === g) first */
      const Wh = A.w || (A.w = [0, 0, 0, 0]),
        g = P.side > 0 ? 0 : 1;
      A.car = c;
      for (let k = 0; k < 4; k++) {
        const m = A[k < 2 ? 0 : 2],
          sd = (k & 1) === g ? 1 : -1,
          on = t >= 0 && t < (sd > 0 ? 0.26 : 0.7) && m.k >= 1 && m.r * sd > 0;
        Wh[k] = clamp(Wh[k] + (on ? dt : -dt), 0, this.GUN + this.PULL);
      }
    }
    this.mesh.forEach((im, k) => {
      im.count = n[k];
      im.visible = n[k] > 0;
      if (n[k])
        im.instanceMatrix.needsUpdate =
          im.geometry.attributes.hue.needsUpdate =
          im.geometry.attributes.walk.needsUpdate =
            true;
    });
  },
};
