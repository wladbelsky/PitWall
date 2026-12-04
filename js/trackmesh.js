'use strict';
/* ===== The track drawn: the asphalt in pieces, the striped kerbs ===== */
const KERB_LOOKS = [[0xc8201c, 0xf0efe9], [0xc8201c, 0xf0efe9], [0x1f4fa8, 0xf0efe9], [0xd8a412, 0x1d2430], [0x1d7a48, 0xf0efe9]];
const TRACKMESH = {
  group: null, mat: null,
  build(scene, T) { const g = this.group = new THREE.Group(); scene.add(g); this.asphalt(g, T); this.kerbs(g, T); },
  /* the point o m right of sample i, dy over the asphalt */
  at(T, i, o, dy, out) { i = ((i % T.N) + T.N) % T.N; out.push(T.x[i] - T.tz[i] * o, MAP.road(T, i, o) + dy, T.z[i] + T.tx[i] * o); },
  normal(T, i, out) { const N = T.N, g = (T.y[(i + 1) % N] - T.y[(i + N - 1) % N]) / (2 * T.ds), x = -g * T.tx[i] - T.bank[i] * T.tz[i], z = -g * T.tz[i] + T.bank[i] * T.tx[i], l = Math.hypot(x, 1, z); out.push(x / l, 1 / l, z / l); },
  strip(rows, cols, f) {
    const idx = []; for (let j = 0; j < rows - 1; j++) for (let c = 0; c < cols - 1; c++) { const a = j * cols + c, b = a + 1, d = a + cols; idx.push(a, b, d, b, d + 1, d); }
    const g = new THREE.BufferGeometry(); for (const k in f) g.setAttribute(k, new THREE.Float32BufferAttribute(f[k], 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
  },
  asphalt(root, T) {
    const mat = this.mat = this.asphaltMat(T), step = 128, N = T.N;
    for (let s = 0; s < N; s += step) {
      const n = Math.min(step, N - s), position = [], normal = [], road = [], aux = [];
      for (let j = 0; j <= n; j++) {
        const i = (s + j) % N, h = T.w[i] / 2;
        for (const [o, dy] of [[-h - 0.5, -0.4], [-h, 0], [-h / 2, 0], [0, 0], [h / 2, 0], [h, 0], [h + 0.5, -0.4]]) { this.at(T, i, o, dy, position); this.normal(T, i, normal); road.push(o, (s + j) * T.ds, h); aux.push(T.line[i], T.brk[i], Math.min(1, Math.abs(T.k[i]) * 45)); }
      }
      const m = new THREE.Mesh(this.strip(n + 1, 7, { position, normal, road, aux }), mat); m.receiveShadow = true; root.add(m);
    }
  },
  asphaltMat(T) {
    const { Fn, attribute, texture, vec2, vec3, float, mix, abs, exp, smoothstep: ss, positionWorld, floor, mod, clamp: c, step, cameraPosition, normalize, reflect, dot, pow, normalWorld } = THREE.TSL, one = x => float(1).sub(x), r = attribute('road', 'vec3'), a = attribute('aux', 'vec3'), nz = v => texture(TEX.noise, v), m = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
    // rubber laid down along the racing line, thicker where they brake and turn: a wide stain and the two wheel tracks in it
    const rub = Fn(() => { const d = r.x.sub(a.x), tr = abs(d).sub(0.78), tracks = exp(tr.mul(tr).mul(-7)), wide = exp(d.mul(d).mul(-0.16)), st = nz(vec2(r.x.mul(0.21), r.y.mul(0.0035))).r; return wide.mul(0.3).add(tracks.mul(a.y.mul(0.5).add(a.z.mul(0.28)).add(0.1)).mul(st.mul(0.9).add(0.5))).min(0.9); })();
    // water: the whole surface in rain, then pools where it is slow to run off; the racing line dries first
    const wet = Fn(() => { const d = r.x.sub(a.x), dry = exp(d.mul(d).mul(-0.11)).mul(U.line), pool = nz(positionWorld.xz.div(27)).g.mul(0.6).add(nz(vec2(r.x.mul(0.05), r.y.mul(0.006))).r.mul(0.4)); return U.wet.mul(one(dry)).mul(ss(0.0, 0.5, pool.add(U.wet).sub(0.55)).mul(0.75).add(0.25)); })(), pool = Fn(() => ss(0.5, 0.62, nz(positionWorld.xz.div(27)).g.add(nz(positionWorld.xz.div(6)).r.mul(0.12))).mul(wet))();
    m.colorNode = Fn(() => {
      const p = positionWorld.xz, g0 = nz(p.div(3.1)), g1 = nz(p.div(61)), g2 = nz(vec2(r.x.mul(0.06), r.y.mul(0.0016)));
      const col = mix(col3(0x5c5d60), col3(0x6d6c6a), ss(0.35, 0.65, g1.g)).mul(g0.b.mul(0.22).add(g0.r.mul(0.12)).add(g2.r.mul(0.2)).add(0.74)).toVar();
      col.mulAssign(float(1).sub(aaLine(r.x.add(0.15), 0.07).mul(0.28)));   // the joint between two passes of the paver
      col.mulAssign(float(1).sub(rub.mul(0.62)));
      // the white lines at the edges; the start line and the grid behind it
      const edge = aaLine(abs(r.x).sub(r.z.sub(0.22)), 0.2), S = r.y, back = float(T.L).sub(S), k = floor(back.sub(6).div(8)), l = back.sub(6).sub(k.mul(8)), side = mod(k, 2).mul(2).sub(1), gx = r.x.sub(side.mul(2.9)), on = step(6, back).mul(step(back, 6 + 8 * 30));
      const slot = on.mul(aaLine(l.sub(1), 0.16).mul(step(abs(gx), 1.3)).add(aaLine(abs(gx).sub(1.25), 0.14).mul(step(1, l)).mul(step(l, 2.6)))).min(1), line = aaLine(S.sub(0.6), 1).mul(step(abs(r.x), r.z.sub(0.3)));
      col.mulAssign(mix(float(1), float(0.42), wet));
      return mix(col, vec3(0.78), c(edge.add(slot).add(line), 0, 1).mul(g0.r.mul(0.25).add(0.72)));
    })();
    m.roughnessNode = mix(float(0.93).sub(rub.mul(0.28)), mix(float(0.36), float(0.1), pool), wet);
    m.emissiveNode = Fn(() => {   // what a wet road mirrors: the sky, and by night the lamps, drawn out towards us
      const v = normalize(positionWorld.sub(cameraPosition)), n = normalize(normalWorld.add(vec3(nz(positionWorld.xz.div(1.7)).r.sub(0.5), 0, nz(positionWorld.xz.div(2.1)).b.sub(0.5)).mul(mix(float(0.16), float(0.02), pool)))), f = pow(one(dot(n, v).negate().clamp(0, 1)), 4).mul(0.9).add(0.03), q = reflect(v, n), lamp = texture(LIGHTS.texAt(), TERRAIN.uv().add(q.xz.mul(7 / (MAP_CELL * MAP.v)))).r;
      return SKY.at(normalize(vec3(q.x, q.y.abs().add(0.02), q.z)), false, 1.5).add(vec3(0.9, 1, 1.15).mul(lamp).mul(U.lamp).mul(0.9)).mul(f).mul(wet.mul(0.46).add(pool.mul(0.34)));
    })(); return m;
  },
  kerbs(root, T) {
    const look = KERB_LOOKS[Math.floor(mulberry32(T.seed ^ 0x3b)() * KERB_LOOKS.length)], { attribute, float, mix, abs, fract, fwidth, clamp: c, smoothstep: ss, texture, positionWorld } = THREE.TSL, k = attribute('kerb', 'vec3');
    const x = k.x.div(2.6), f = fwidth(x), w = abs(fract(x).sub(0.5)).sub(0.25), st = mix(c(w.div(f.max(1e-4)).add(0.5), 0, 1), float(0.5), ss(0.35, 0.9, f)), mat = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.75 }), gr = texture(TEX.noise, positionWorld.xz.div(2.3));   // stripes 1.3 m long; far away they melt into one tone
    mat.colorNode = mix(mix(col3(look[0]), col3(look[1]), st), col3(0x2f6b3c), k.z).mul(gr.b.mul(0.22).add(gr.r.mul(0.2)).add(0.72)).mul(float(1).sub(k.y.mul(0.18)));
    for (const q of T.kerbs) {
      const position = [], normal = [], kerb = [], n = q.n, sg = q.side;
      for (let j = 0; j <= n; j++) {   // rising outwards, tapering at both ends; a green strip behind the ones cars run over
        const i = (q.i0 + j) % T.N, h = T.w[i] / 2, e = Math.min(j, n - j) * T.ds, t = smoothstep(0, 7, e), W = lerp(0.25, q.wide, t), green = (q.inner ? 0 : 1.5) * smoothstep(3, 12, e);
        const row = [[-0.05, 0.006, 0], [0.14, 0.04 * t, 0], [W * 0.75, 0.095 * t + 0.005, 0], [W, 0.07 * t, 0], [W + 0.02, 0.045 * t - 0.01, 1], [W + 0.04 + green, 0.02 * t - 0.03, 1], [W + 0.14 + green, -0.4, 1]];
        if (sg < 0) row.reverse(); for (const [o, dy, z] of row) { this.at(T, i, sg * (h + o), dy, position); this.normal(T, i, normal); kerb.push((q.i0 + j) * T.ds, clamp(1 - o / 0.4, 0, 1), z); }
      }
      const m = new THREE.Mesh(this.strip(n + 1, 7, { position, normal, kerb }), mat); m.receiveShadow = true; root.add(m);
    }
  }
};
