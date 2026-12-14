'use strict';
/* ===== What cars throw up: smoke, dust, spray, sparks; the glow of their lamps; their marks on the whole-track view =====
   One pool of soft sprites, moved here, drawn in one call. Each has a place, a size that grows, a colour, a life.      */
const FX = {
  MAX: 1100,
  n: 0,
  P: null,
  build(scene, cars) {
    const N = this.MAX,
      {
        instancedDynamicBufferAttribute: ib,
        texture,
        vec4,
        cameraPosition,
        length,
        float,
        uniform,
        uv,
        smoothstep: ss,
      } = THREE.TSL;
    this.p = Array.from({ length: N }, () => ({
      t: 0,
      T: 0,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      s: 1,
      g: 0,
      r: 0,
      c: null,
      a: 0,
      hot: 0,
    }));
    this.next = 0;
    const pool = (n, additive, size, order, test = true) => {
      const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4),
        B = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4),
        a = ib(A),
        b = ib(B),
        m = new THREE.PointsNodeMaterial({
          transparent: true,
          depthWrite: false,
          depthTest: test,
          sizeAttenuation: false,
          fog: false,
          blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        });
      m.positionNode = a.xyz;
      m.sizeNode = size(a, length(a.xyz.sub(cameraPosition)));
      const s = new THREE.Sprite(m);
      s.count = n;
      s.frustumCulled = false;
      s.renderOrder = order;
      scene.add(s);
      return { s, m, A, B, b, n };
    };
    const D = (this.D = pool(N, false, (a, d) => U.ppm.mul(a.w).div(d), 7)),
      q = uv().sub(0.5),
      puff = ss(0.5, 0.12, length(q))
        .mul(ss(0.06, 0.4, uv().y))
        .mul(texture(TEX.noise, uv().mul(0.11).add(D.b.xy)).a.mul(1.1).add(0.35).min(1));
    D.m.colorNode = D.b.xyz;
    D.m.opacityNode = D.b.w.mul(puff);
    const G = (this.G = pool(cars * 4, true, (a, d) => U.ppm.mul(a.w).div(d).max(U.px.mul(5)), 8));
    G.m.colorNode = texture(TEX.glow).mul(vec4(G.b.xyz, 1));
    G.m.opacityNode = G.b.w.mul(texture(TEX.glow).a);
    const M = (this.M = pool(cars, false, a => U.px.mul(a.w), 9, false)),
      r = length(q);
    M.m.colorNode = vec4(M.b.xyz.mul(ss(0.38, 0.34, r)).add(ss(0.34, 0.38, r).mul(M.b.w.sub(1).max(0))), 1);
    M.m.opacityNode = ss(0.5, 0.44, r).mul(M.b.w.min(1));
  },
  /* a puff: k what of */
  KIND: {
    smoke: { c: [0.86, 0.87, 0.9], s: [0.5, 1], g: 2.3, T: [0.9, 1.9], a: 0.34, up: 0.7, slow: 2.2 },
    dust: { c: [0.66, 0.54, 0.38], s: [0.7, 1.3], g: 2.6, T: [0.9, 2.1], a: 0.4, up: 0.8, slow: 2 },
    grass: { c: [0.42, 0.4, 0.27], s: [0.5, 1], g: 1.7, T: [0.6, 1.3], a: 0.3, up: 0.6, slow: 2 },
    spray: { c: [0.8, 0.84, 0.88], s: [0.9, 1.5], g: 3.8, T: [0.6, 1.5], a: 0.26, up: 1.2, slow: 2.2 },
    spark: { c: [3, 1.7, 0.6], s: [0.05, 0.1], g: 0, T: [0.15, 0.5], a: 1, up: 1.6, slow: 0.4, fall: 9, hot: 1 },
    flame: {
      c: [4.6, 1.9, 0.45],
      s: [0.05, 0.1],
      g: 0.45,
      T: [0.04, 0.09],
      a: 1,
      up: 0,
      slow: 0,
      hot: 1,
      snap: 1,
      calm: 1,
    },
  }, // flame: a pop from the pipes, at once at its brightest (snap), straight out of them (calm)
  add(k, x, y, z, vx, vy, vz, a = 1) {
    const K = this.KIND[k],
      p = this.p[this.next],
      r = Math.random;
    this.next = (this.next + 1) % this.MAX;
    p.K = K;
    p.t = 0;
    p.T = lerp(K.T[0], K.T[1], r());
    p.x = x;
    p.y = y;
    p.z = z;
    const j = K.calm ? 0.15 : 1.6;
    p.vx = vx + (r() - 0.5) * j;
    p.vy = vy + K.up * r();
    p.vz = vz + (r() - 0.5) * j;
    p.s = lerp(K.s[0], K.s[1], r());
    p.a = K.a * a;
  },
  update(dt) {
    const A = this.D.A.array,
      B = this.D.B.array,
      w = WEATHER.cur.wind * 0.7,
      e = clamp(U.hs.value.g * 0.62 + U.sun.value.g * 0.13 + U.lamp.value * 0.1, 0.05, 1.1),
      lit = [e * (0.9 + U.sun.value.r * 0.02), e, e * 1.02];
    let n = 0;
    for (const p of this.p) {
      if (p.t >= p.T) continue;
      const K = p.K,
        f = Math.exp(-dt * K.slow);
      p.t += dt;
      p.vx *= f;
      p.vy = p.vy * f - (K.fall || 0) * dt;
      p.vz *= f;
      p.x += (p.vx + w) * dt;
      p.y += p.vy * dt;
      p.z += (p.vz + w * 0.45) * dt;
      const u = Math.min(1, p.t / p.T),
        i = n++ * 4;
      A[i] = p.x;
      A[i + 2] = p.z;
      A[i + 3] = p.s + K.g * Math.sqrt(p.t);
      A[i + 1] = p.y + (K.hot ? 0 : A[i + 3] * 0.27);
      for (let k = 0; k < 3; k++) B[i + k] = K.c[k] * (K.hot ? 1 : lit[k]);
      B[i + 3] = p.a * (1 - u) * (K.snap ? 1 : Math.min(1, p.t * 14));
    }
    this.D.s.count = Math.max(1, n);
    if (!n) B[3] = 0;
    this.D.s.visible = n > 0;
    this.D.A.needsUpdate = this.D.B.needsUpdate = true;
  },
};
