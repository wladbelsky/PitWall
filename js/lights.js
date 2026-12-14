'use strict';
/* ===== Night: floodlights along the track, street lamps in the villages =====
   No real lights: what the lamps give is a map from above (r the track's, g the villages'), and one directional light that
   shines straight down with that map for its colour — so everything lit gets it, cars later included. The lamps themselves
   are sprites. Cost: one texture read and one light, whatever the number of lamps.                                       */
const LIGHTS = {
  masts: [],
  lamps: [],
  light: null,
  /* the map of light, made when first asked for (the asphalt mirrors it) */
  texAt() {
    if (!this.tex) this.tex = TERRAIN.tex(new Uint8Array(MAP.v * MAP.v * 4), THREE.UnsignedByteType);
    return this.tex;
  },
  build(scene, T) {
    this.place(T);
    this.map(scene);
    if (this.masts.length) this.poles(scene);
    this.glow(scene);
  },
  place(T) {
    const N = T.N,
      rng = mulberry32(T.seed ^ 0x119),
      step = Math.round(lerp(46, 58, rng()) / T.ds);
    this.masts = [];
    this.lamps = [];
    for (let i = 0, k = 0; i < N - step / 2; i += step, k++)
      for (const sg of k % 2 ? [1, -1] : [-1, 1]) {
        // from side to side; where there is no room on one, the other
        if ((T.lit && !T.lit[i]) || MAP.xnear(T, i, 40)) break; // a stretch the track has no lights on (TRACKGEN.lights), an eight's crossing
        const o = sg * (T.w[i] / 2 + (sg > 0 ? T.runR[i] : T.runL[i]) + 4.4),
          x = T.x[i] - T.tz[i] * o,
          z = T.z[i] + T.tx[i] * o,
          r = MAP.sample(MAP.room, x, z);
        if (
          r > -0.8 ||
          MAP.posts.some(q => Math.hypot(q.x - x, q.z - z) < 4.5) ||
          MAP.spans.some(q => [q.a, q.b].some(e => Math.hypot(e[0] - x, e[1] - z) < 7)) ||
          MAP.wet(x, z, 0.4) ||
          MAP.sample(MAP.trap, x, z) > -1 ||
          MAP.sample(MAP.tar, x, z) > -1
        )
          continue;
        const e = sg * (T.w[i] / 2 - 2);
        this.masts.push({
          i,
          x,
          z,
          y: groundH(x, z),
          a: Math.atan2(T.tx[i] * -sg, -T.tz[i] * -sg),
          h: lerp(13, 20, clamp((Math.abs(o) - 14) / 30, 0, 1)),
          px: T.x[i] - T.tz[i] * e,
          pz: T.z[i] + T.tx[i] * e,
        });
        break;
      }
    for (const L of MAP.lanes)
      for (let i = 0, s = 12; i < L.length - 1; i++) {
        const [ax, az] = L[i],
          [bx, bz] = L[i + 1],
          l = Math.hypot(bx - ax, bz - az) || 1;
        for (; s < l; s += 34) {
          const x = lerp(ax, bx, s / l) - ((bz - az) / l) * 3.6,
            z = lerp(az, bz, s / l) + ((bx - ax) / l) * 3.6;
          if (MAP.towns.some(t => Math.hypot(t.x - x, t.z - z) < t.R * 1.05) && MAP.sample(MAP.room, x, z) < -4)
            this.lamps.push({ x, z, y: groundH(x, z) });
        }
        s -= l;
      }
  },
  map(scene) {
    const V = MAP.v,
      H = MAP.half,
      a = new Float32Array(V * V * 2),
      add = (x, z, R, r0, k, c) => {
        const ci = Math.round((x + H) / MAP_CELL),
          cj = Math.round((z + H) / MAP_CELL),
          e = Math.ceil(R / MAP_CELL);
        for (let j = Math.max(0, cj - e); j <= Math.min(V - 1, cj + e); j++)
          for (let i = Math.max(0, ci - e); i <= Math.min(V - 1, ci + e); i++) {
            const d = Math.hypot(-H + i * MAP_CELL - x, -H + j * MAP_CELL - z);
            if (d < R) a[(j * V + i) * 2 + c] += (k * (1 - (d / R) ** 2) ** 2) / (1 + (d / r0) ** 2);
          }
      };
    for (const m of this.masts) add(m.px, m.pz, 46, 17, 0.62, 0);
    for (const l of this.lamps) add(l.x, l.z, 26, 8, 0.7, 1);
    for (const f of CAMP.fires) add(f[0], f[2], 11, 2.4, 0.42, 1); // the campsites' fires
    const P = TRACK.pit,
      at = KIT.at;
    PITS.along(TRACK, P.side);
    for (let s = P.s0 - 20; s < P.s1 + 20; s += 9)
      for (const v of [13, PIT.front + PIT.deep + 12]) {
        const q = KIT.at(s, 0, v);
        add(q[0], q[2], 24, 10, 0.34, 0);
      }
    KIT.at = at; // under the garages' roof, over the paddock, over the stands
    for (const S of MAP.stands)
      if (S.roof)
        for (let u = -S.L / 2 + 5; u < S.L / 2; u += 11)
          add(S.x + S.ux * u + S.vx * S.D * 0.5, S.z + S.uz * u + S.vz * S.D * 0.5, 24, 10, 0.3, 1);
    if (MAP.city)
      for (let j = 0, k = 0; j < V; j++)
        for (let i = 0; i < V; i++, k++)
          if (MAP.cd ? MAP.cd[k] > -2 : MAP.farm[k] > 0.3)
            a[k * 2 + 1] +=
              0.8 *
              smoothstep(-13, 2, MAP.street(-H + i * MAP_CELL, -H + j * MAP_CELL)) *
              lerp(0.7, 1.25, vnoise(i / 6, j / 6, 5));
    const t = this.texAt(),
      b = t.image.data;
    for (let k = 0; k < V * V; k++) {
      b[k * 4] = 255 * Math.min(1, a[k * 2] / 1.6);
      b[k * 4 + 1] = 255 * Math.min(1, a[k * 2 + 1] / 1.6);
      b[k * 4 + 3] = 255;
    }
    t.needsUpdate = true;
    const { Fn, texture, vec3 } = THREE.TSL,
      L = (this.light = new BeamLight(0xffffff, 1));
    L.position.set(0, 1000, 0);
    scene.add(L, L.target);
    const N = BEAMS.init(CFG.cars + 1).node(
      Fn(() => {
        const uv = TERRAIN.uv(),
          m = texture(t, uv),
          q = uv.sub(0.5).abs(),
          inside = q.x.max(q.y).lessThan(0.499).select(1, 0);
        return vec3(0.86, 0.94, 1.1)
          .mul(m.r.mul(2.1))
          .add(vec3(1.2, 0.72, 0.36).mul(m.g.mul(2.6)))
          .mul(U.lamp)
          .mul(inside);
      })().toVar()
    );
    L.colorNode = N.color;
    L.wayNode = N.way;
  },
  /* the masts: a pole, two cross-bars, eight lamps tilted down at the track */
  poles(scene) {
    const pos = [],
      nor = [],
      hot = [],
      put = (g, h) => {
        g = g.toNonIndexed();
        pos.push(...g.attributes.position.array);
        nor.push(...g.attributes.normal.array);
        for (let i = 0; i < g.attributes.position.count; i++) hot.push(h);
      };
    const part = (g, x, y, z, h = 0, tilt = 0) => {
      if (tilt) g.rotateZ(tilt);
      g.translate(x, y, z);
      put(g, h);
    };
    part(new THREE.CylinderGeometry(0.006, 0.0125, 1, 8, 1, true), 0, 0.5, 0);
    part(new THREE.CylinderGeometry(0.024, 0.026, 0.016, 8), 0, 0.008, 0);
    for (const y of [0.945, 0.995]) part(new THREE.BoxGeometry(0.008, 0.008, 0.26), 0.004, y, 0);
    for (const z of [-0.06, 0.06]) part(new THREE.BoxGeometry(0.006, 0.06, 0.006), 0.004, 0.97, z);
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < 4; i++) {
        // a lamp: a housing that widens to its glass, a hood, a bracket
        const y = 0.94 + r * 0.05,
          z = (i - 1.5) * 0.066,
          t = -0.62,
          b = new THREE.CylinderGeometry(0.03, 0.017, 0.022, 4, 1);
        b.rotateY(Math.PI / 4);
        b.rotateZ(-Math.PI / 2);
        part(b, 0.026, y, z, 0, t);
        const l = new THREE.PlaneGeometry(0.039, 0.039);
        l.rotateY(Math.PI / 2);
        l.translate(0.0117, 0, 0);
        part(l, 0.026, y, z, 1, t);
        const h = new THREE.BoxGeometry(0.016, 0.0015, 0.043);
        h.translate(0.018, 0.0215, 0);
        part(h, 0.026, y, z, 0, t);
        part(new THREE.BoxGeometry(0.016, 0.004, 0.004), 0.012, y, z);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('hot', new THREE.Float32BufferAttribute(hot, 1));
    const { attribute, vec3, mix } = THREE.TSL,
      m = new THREE.MeshLambertNodeMaterial(),
      h = attribute('hot', 'float');
    m.colorNode = mix(col3(0x7c8286), col3(0xb8bec2), h);
    m.emissiveNode = vec3(3.2, 3.5, 4).mul(h).mul(U.lamp);
    const im = new THREE.InstancedMesh(g, m, this.masts.length),
      q = new THREE.Quaternion(),
      up = new V3(0, 1, 0),
      S = new V3(),
      M = new THREE.Matrix4();
    this.masts.forEach((p, i) =>
      im.setMatrixAt(i, M.compose(new V3(p.x, p.y - 0.2, p.z), q.setFromAxisAngle(up, -p.a), S.setScalar(p.h)))
    );
    im.castShadow = true;
    im.frustumCulled = false;
    scene.add(im);
  },
  /* a glow at every lamp, never under a couple of pixels: from far away a string of lights */
  glow(scene) {
    const pos = [],
      col = [];
    for (const m of this.masts) {
      pos.push(m.x + Math.cos(m.a) * 0.6, m.y + m.h, m.z + Math.sin(m.a) * 0.6);
      col.push(0.8, 0.9, 1.05);
    }
    for (const l of this.lamps) {
      pos.push(l.x, l.y + 5.4, l.z);
      col.push(1, 0.6, 0.28);
    }
    for (const f of CAMP.fires) {
      pos.push(f[0], f[1] + 0.5, f[2]);
      col.push(1.7, 0.72, 0.24);
    }
    for (const p of BOATS.lamps) {
      pos.push(...p);
      col.push(1, 0.66, 0.34);
    }
    for (const p of BOATS.ends || []) {
      pos.push(...p);
      col.push(1.4, 1.3, 1);
    }
    for (const p of TOWN.tops) {
      pos.push(...p);
      col.push(1.6, 0.12, 0.08);
    }
    if (!pos.length) return;
    const { instancedBufferAttribute: ib, texture, vec4, cameraPosition, length, float } = THREE.TSL,
      P = ib(new THREE.InstancedBufferAttribute(new Float32Array(pos), 3)),
      m = new THREE.PointsNodeMaterial({
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: false,
        fog: false,
      });
    m.positionNode = P;
    m.sizeNode = U.ppm
      .mul(3.4)
      .div(length(P.sub(cameraPosition)))
      .max(U.px.mul(6));
    m.colorNode = texture(TEX.glow).mul(vec4(ib(new THREE.InstancedBufferAttribute(new Float32Array(col), 3)), 1));
    m.opacityNode = float(0.85)
      .mul(U.lamp)
      .mul(texture(TEX.glow).a)
      .mul(THREE.TSL.smoothstep(2.2, 1.2, length(P.sub(cameraPosition)).mul(U.veil)));
    const s = (this.sprites = new THREE.Sprite(m));
    s.count = pos.length / 3;
    s.frustumCulled = false;
    s.renderOrder = 8;
    scene.add(s);
  },
};
