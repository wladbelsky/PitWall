'use strict';
/* ===== The crews in the pits =====
   Eight people a car: they come out before it arrives, change the wheels of one side, go round it, change the other's, fuel it, help the
   driver, and go back. In the box's own frame: f metres ahead of the car's middle, r metres towards the garages.              */
const CREW = {
  N: 72, S: new Map(), mesh: null,
  HOME: [[2.2, 3.3], [3, 3.5], [-1.6, 3.3], [-2.6, 3.5], [-0.6, 3.5], [0.6, 3.4], [3.8, 3.2], [-3.4, 3.2]],
  build(scene) {
    const K = KIT, { attribute, step, mix, vec3 } = THREE.TSL, A = attribute('kit', 'vec4'), m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }), cloth = step(KIND.cloth - 0.5, A.z).mul(step(A.z, KIND.cloth + 0.5)); m.colorNode = attribute('color', 'vec3').mul(mix(vec3(1), attribute('hue', 'vec3'), cloth));
    this.mesh = [true, false].map(up => { K.open(); K.at = (u, h, v) => [u, h, v]; STANDS.person(0, up ? 0 : 0.16, 0, 0xffffff, 0xe8e8ea, up, 0x2a2f3a); const g = K.geo(), H = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 3), 3); H.setUsage(THREE.DynamicDrawUsage); g.setAttribute('hue', H); const im = new THREE.InstancedMesh(g, m, this.N); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; scene.add(im); return im; });
  },
  /* where one of them should be, and whether down at a wheel; t the stop, 0 … 1 (under 0 waiting, over 1 done) */
  task(n, t) {
    const s = t < 0.45 ? 1 : -1, w = t > 0.12 && t < 0.78; if (t < 0 || t > 0.98) return [...this.HOME[n], 0]; if (n < 4) { if (!w) return [this.HOME[n][0], 2.1, 0]; const f = n < 2 ? 1.34 : -1.34; return n % 2 ? [f + 0.75, s * 1.75, 0] : [f, s * 1.5, 1]; }
    if (n === 4) return t < 0.86 ? [-1.9, 1.35, 0] : [-1.9, 2.4, 0]; if (n === 5) return t < 0.7 ? [0.1, -1.4, 0] : [0.4, 2.2, 0]; if (n === 6) return [3.3, 0.9, 0]; return t < 0.2 || t > 0.7 ? [-3.2, 0.5, 0] : [-3.4, 1.6, 0];
  },
  update(dt) {
    const R = ACTION.R, T = R.T, P = T.pit, c3 = this._m || (this._m = new THREE.Matrix4()), q = this._q || (this._q = new THREE.Quaternion()), up = this._u || (this._u = new V3(0, 1, 0)), V = this._v || (this._v = new V3()), one = this._1 || (this._1 = new V3(1, 1, 1)), n = [0, 0];
    for (const c of R.cars) {
      // a car in for the night (parked after the race) has nobody round it
      if (c.mode !== 'pit' || c.call && c.call.park) { this.S.delete(c.i); continue; } const b = RACE.box(R, c), away = c.pit === 2 ? c.ss - b : 0; if (c.pit === 0 && b - c.ss > 110 || away > 45) { this.S.delete(c.i); continue; } let A = this.S.get(c.i); if (!A) this.S.set(c.i, A = this.HOME.map(h => ({ f: h[0], r: h[1], a: 0, t: 0 })));
      const t = c.pit === 0 ? -1 : c.pit === 1 ? c.stop / c.hold : 2, i = MAP.si(T, b), o0 = P.side * (T.w[i] / 2 + 16), ta = Math.atan2(T.tz[i], T.tx[i]); A.forEach((m, k) => {
        let [f, r, low] = this.task(k, t); if (m.r * r < 0 && Math.abs(m.f) < 2.95) { f = (m.f > 0 ? 1 : -1) * 3.05; r = m.r; } else if (m.r * r < 0 && Math.abs(m.r - r) > 0.3) f = (m.f > 0 ? 1 : -1) * 3.05;   // round the car, not through it
        const df = f - m.f, dr = r - m.r, d = Math.hypot(df, dr), s = Math.min(d, dt * 3.6); if (d > 0.02) { m.f += df / d * s; m.r += dr / d * s; m.t += s; } const go = d > 0.25, want = go ? Math.atan2(dr * P.side, df) : Math.atan2(-m.r * P.side, Math.abs(m.f) < 2.2 ? 0 : -m.f); m.a += angleWrap(want - m.a) * Math.min(1, dt * 9);
        const pose = low && !go ? 1 : 0, j = n[pose]; if (j >= this.N) return; n[pose]++; pt(b + m.f, o0 + m.r * P.side, 0.014 + (go ? Math.abs(Math.sin(m.t * 4.2)) * 0.05 : 0), V); q.setFromAxisAngle(up, -(ta + m.a) - Math.PI / 2); c3.compose(V, q, one); c3.toArray(this.mesh[pose].instanceMatrix.array, j * 16); const h = ACTION.hue[c.i]; this.mesh[pose].geometry.attributes.hue.array.set(h, j * 3);
      });
    }
    this.mesh.forEach((im, k) => { im.count = n[k]; im.visible = n[k] > 0; if (n[k]) im.instanceMatrix.needsUpdate = im.geometry.attributes.hue.needsUpdate = true; });
  }
};
