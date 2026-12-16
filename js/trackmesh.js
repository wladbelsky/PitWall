'use strict';
/* ===== The track drawn: the asphalt in pieces, the striped kerbs, the run-off painted beyond them ===== */
/* a circuit's kerbs (the user, 2026-12-08: more of them): two colours striped (red and white twice: the commonest); barriers take the two too */
const KERB_LOOKS = [
  [0xc8201c, 0xf0efe9],
  [0xc8201c, 0xf0efe9],
  [0x1f4fa8, 0xf0efe9],
  [0xd8a412, 0x1d2430],
  [0x1d7a48, 0xf0efe9],
  [0xe0601a, 0xf0efe9],
  [0x17191d, 0xf0efe9],
  [0x1f4fa8, 0xf0c419],
  [0xc8201c, 0xf0c419],
  [0x1d7a48, 0xc8201c],
  [0x2aa0b8, 0xf0efe9],
];
const TRACKMESH = {
  group: null,
  mat: null,
  kout: null,
  runs: [],
  boards: [],
  build(scene, T) {
    const g = (this.group = new THREE.Group());
    scene.add(g);
    this.asphalt(g, T);
    this.kerbs(g, T);
    this.paint(g, T);
    this.escapes(g, T);
  },
  look: T => KERB_LOOKS[Math.floor(mulberry32(T.seed ^ 0x3b)() * KERB_LOOKS.length)],
  /* a circuit's own: the kerbs' stripe (m), the run-off's pattern, its two colours, the band's width, how many boards, whether it paints at all, the
     wide bands over all of it (js/terrain.js); a stream of its own. The colours are the kerbs' two, which of them the pattern and which the ground
     drawn (the user, 2026-12-08: a third colour of its own, red by blue and white kerbs, went with nothing; then white, black or grey — no, the kerbs') */
  style(T) {
    const look = this.look(T),
      r = mulberry32(T.seed ^ 0x3c17),
      L = lerp(1, 1.8, r()),
      kind = Math.floor(r() * 10),
      pair = r() < 0.5 ? [look[0], look[1]] : [look[1], look[0]],
      PW = r() < 0.4 ? 1e9 : lerp(3, 7, r()),
      logos = r() < 0.55 ? 1 + Math.floor(r() * 3) : 0; // PW: the whole asphalt on two circuits in five (the user: the painted run-off was larger), else a band
    // some circuits leave their run-off grey; the wide bands over all of it (a biome's `paint`, the marina's always) on others too (the user, 2026-12-08)
    const on = r() < 0.75,
      rings = !!(MAP.B && MAP.B.paint) || r() < 0.2;
    return { look, L, kind, pair, PW, logos, on, rings, r };
  },
  /* the point o m right of sample i, dy over the asphalt */
  at(T, i, o, dy, out) {
    i = ((i % T.N) + T.N) % T.N;
    out.push(T.x[i] - T.tz[i] * o, MAP.road(T, i, o) + dy, T.z[i] + T.tx[i] * o);
  },
  normal(T, i, out) {
    const N = T.N,
      g = (T.y[(i + 1) % N] - T.y[(i + N - 1) % N]) / (2 * T.ds),
      x = -g * T.tx[i] - T.bank[i] * T.tz[i],
      z = -g * T.tz[i] + T.bank[i] * T.tx[i],
      l = Math.hypot(x, 1, z);
    out.push(x / l, 1 / l, z / l);
  },
  strip(rows, cols, f) {
    const idx = [];
    for (let j = 0; j < rows - 1; j++)
      for (let c = 0; c < cols - 1; c++) {
        const a = j * cols + c,
          b = a + 1,
          d = a + cols;
        idx.push(a, b, d, b, d + 1, d);
      }
    const g = new THREE.BufferGeometry();
    for (const k in f) g.setAttribute(k, new THREE.Float32BufferAttribute(f[k], 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  },
  asphalt(root, T) {
    const mat = (this.mat = this.asphaltMat(T)),
      step = 128,
      N = T.N;
    for (let s = 0; s < N; s += step) {
      const n = Math.min(step, N - s),
        position = [],
        normal = [],
        road = [],
        aux = [];
      for (let j = 0; j <= n; j++) {
        const i = (s + j) % N,
          h = T.w[i] / 2;
        for (const [o, dy] of [
          [-h - 0.5, -0.4],
          [-h, 0],
          [-h / 2, 0],
          [0, 0],
          [h / 2, 0],
          [h, 0],
          [h + 0.5, -0.4],
        ]) {
          this.at(T, i, o, dy, position);
          this.normal(T, i, normal);
          road.push(o, (s + j) * T.ds, h);
          aux.push(T.line[i], T.brk[i], Math.min(1, Math.abs(T.k[i]) * 45));
        }
      }
      const m = new THREE.Mesh(this.strip(n + 1, 7, { position, normal, road, aux }), mat);
      m.receiveShadow = true;
      root.add(m);
    }
  },
  asphaltMat(T) {
    const {
        Fn,
        attribute,
        texture,
        vec2,
        vec3,
        float,
        mix,
        abs,
        exp,
        smoothstep: ss,
        positionWorld,
        floor,
        mod,
        clamp: c,
        step,
        cameraPosition,
        normalize,
        reflect,
        dot,
        pow,
        normalWorld,
        hash,
        sin,
      } = THREE.TSL,
      one = x => float(1).sub(x),
      r = attribute('road', 'vec3'),
      a = attribute('aux', 'vec3'),
      nz = v => texture(TEX.noise, v),
      m = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
    // rubber laid down along the racing line, thicker where they brake and turn: one dark band ~3 m wide, its edges soft and wandering along the lap, streaked
    // by the many passes, in a fainter stain (the user, 2026-12-10: the two wheels' tracks looked odd — no car keeps to the line that exactly)
    const rub = Fn(() => {
      const d = r.x.sub(a.x),
        edge = nz(vec2(r.y.mul(0.011), 0.37))
          .r.sub(0.5)
          .mul(0.9),
        band = ss(2.0, 0.8, abs(d).add(edge)),
        wide = exp(d.mul(d).mul(-0.09)),
        st = nz(vec2(r.x.mul(0.21), r.y.mul(0.0035))).r,
        streak = nz(vec2(r.x.mul(1.1), r.y.mul(0.0021))).g;
      return wide
        .mul(0.2)
        .add(
          band
            .mul(a.y.mul(0.42).add(a.z.mul(0.24)).add(0.2))
            .mul(st.mul(0.6).add(0.62))
            .mul(streak.mul(0.4).add(0.72))
        )
        .min(0.9);
    })();
    // the marks every circuit has (the user, 2026-12-10), more of them as the race goes on (U.marks): where they brake hard, a cell of 24 m has up to three
    // pairs of black lines — locked wheels, a car's track apart, on the line or beside it, 6–22 m long, faint where they begin and gone at once; the marbles:
    // rubber thrown off the line in the corners, dark specks past the band. CFG.perf.marks false: neither (to measure what they cost)
    const marks = CFG.perf.marks !== false,
      skid = marks
        ? Fn(() => {
            let m = float(0);
            const cell = floor(r.y.div(24));
            for (let k = 0; k < 3; k++) {
              const h = hash(cell.mul(7).add(k)),
                h2 = hash(cell.mul(13).add(k * 5 + 1)),
                h3 = hash(cell.mul(17).add(k * 3 + 2)),
                t = r.y.sub(cell.mul(24).add(h2.mul(10))).div(h3.mul(16).add(6)),
                o = a.x.add(h.sub(0.5).mul(2.6)).add(sin(t.mul(2.3).add(h.mul(9))).mul(0.12)),
                on = ss(0, 0.2, t)
                  .mul(step(t, 1))
                  .mul(step(h2.mul(0.5).add(0.2), a.y))
                  .mul(h3.mul(0.5).add(0.5));
              const w = hash(cell.mul(19).add(k * 7 + 3));
              m = m.add(
                aaLine(r.x.sub(o).sub(0.79), 0.2)
                  .mul(step(0.15, w))
                  .add(aaLine(r.x.sub(o).add(0.79), 0.2).mul(step(w, 0.85)))
                  .mul(on)
              );
            }
            return m
              .min(1)
              .mul(step(abs(r.x), r.z.sub(0.35)))
              .mul(U.marks);
          })()
        : float(0); // now and then one wheel's alone
    const marb = marks
      ? Fn(() =>
          ss(2.4, 4, abs(r.x.sub(a.x)))
            .mul(a.z)
            .mul(ss(0.74, 0.8, nz(positionWorld.xz.mul(0.09)).b))
            .mul(step(abs(r.x), r.z.sub(0.3)))
            .mul(U.marks)
        )()
      : float(0);
    // water: the whole surface in rain, then pools where it is slow to run off; the racing line dries first
    const wet = Fn(() => {
        const d = r.x.sub(a.x),
          dry = exp(d.mul(d).mul(-0.11)).mul(U.line),
          pool = nz(positionWorld.xz.div(27))
            .g.mul(0.6)
            .add(nz(vec2(r.x.mul(0.05), r.y.mul(0.006))).r.mul(0.4));
        return U.wet.mul(one(dry)).mul(ss(0.0, 0.5, pool.add(U.wet).sub(0.55)).mul(0.75).add(0.25));
      })(),
      pool = Fn(() =>
        ss(0.5, 0.62, nz(positionWorld.xz.div(27)).g.add(nz(positionWorld.xz.div(6)).r.mul(0.12))).mul(wet)
      )();
    m.colorNode = Fn(() => {
      const p = positionWorld.xz,
        g0 = nz(p.div(3.1)),
        g1 = nz(p.div(61)),
        g2 = nz(vec2(r.x.mul(0.06), r.y.mul(0.0016)));
      const col = mix(col3(0x5c5d60), col3(0x6d6c6a), ss(0.35, 0.65, g1.g))
        .mul(g0.b.mul(0.22).add(g0.r.mul(0.12)).add(g2.r.mul(0.2)).add(0.74))
        .toVar();
      col.mulAssign(float(1).sub(aaLine(r.x.add(0.15), 0.07).mul(0.28))); // the joint between two passes of the paver
      col.mulAssign(float(1).sub(rub.mul(0.62)));
      col.mulAssign(one(skid.mul(0.72)));
      col.mulAssign(one(marb.mul(0.5)));
      // the white lines at the edges; the start line and the grid behind it
      const edge = aaLine(abs(r.x).sub(r.z.sub(0.22)), 0.2),
        S = r.y,
        back = float(T.L).sub(S),
        k = floor(back.sub(6).div(8)),
        l = back.sub(6).sub(k.mul(8)),
        side = mod(k, 2).mul(2).sub(1),
        gx = r.x.sub(side.mul(2.9)),
        on = step(6, back).mul(step(back, 6 + 8 * 30));
      const slot = on
          .mul(
            aaLine(l.sub(1), 0.16)
              .mul(step(abs(gx), 1.3))
              .add(aaLine(abs(gx).sub(1.25), 0.14).mul(step(1, l)).mul(step(l, 2.6)))
          )
          .min(1),
        line = aaLine(S.sub(0.6), 1).mul(step(abs(r.x), r.z.sub(0.3)));
      // the pit lane's lines on the track (the user, 2026-12-10): along the lane's inner edge while it is on the track, and on past its ends 3.6 m inside the
      // edge — 80 m before the entry, 150 m past the exit, a car's lane by the edge for those going in and coming out
      const P = T.pit,
        sS = mix(S, S.sub(T.L), step(T.L / 2, S)),
        pin = ss(P.a0, P.a0 + P.t, sS).mul(one(ss(P.a1 - P.t, P.a1, sS))),
        inner = c(mix(float(-PIT.half - 0.4), float(PIT.lane), pin).sub(PIT.half), -3.6, 0);
      const pitLine = aaLine(r.x.sub(r.z.add(inner).mul(P.side)), 0.2)
        .mul(ss(P.a0 - 80, P.a0 - 74, sS))
        .mul(one(ss(P.a1 + 144, P.a1 + 150, sS)))
        .mul(step(inner, -0.3))
        .mul(one(on)); // never over the grid (the user, seed 7956: a short straight, the entry within it)
      col.mulAssign(mix(float(1), float(0.42), wet));
      return mix(col, vec3(0.78), c(edge.add(slot).add(line).add(pitLine), 0, 1).mul(g0.r.mul(0.25).add(0.72)));
    })();
    m.roughnessNode = mix(float(0.93).sub(rub.mul(0.28)), mix(float(0.36), float(0.1), pool), wet);
    m.emissiveNode = Fn(() => {
      // what a wet road mirrors: the sky, and by night the lamps, drawn out towards us
      const v = normalize(positionWorld.sub(cameraPosition)),
        n = normalize(
          normalWorld.add(
            vec3(nz(positionWorld.xz.div(1.7)).r.sub(0.5), 0, nz(positionWorld.xz.div(2.1)).b.sub(0.5)).mul(
              mix(float(0.16), float(0.02), pool)
            )
          )
        ),
        f = pow(one(dot(n, v).negate().clamp(0, 1)), 4)
          .mul(0.9)
          .add(0.03),
        q = reflect(v, n),
        lamp = texture(LIGHTS.texAt(), TERRAIN.uv().add(q.xz.mul(7 / (MAP_CELL * MAP.v)))).r;
      return SKY.at(normalize(vec3(q.x, q.y.abs().add(0.02), q.z)), false, 1.5)
        .add(vec3(0.9, 1, 1.15).mul(lamp).mul(U.lamp).mul(0.9))
        .mul(f)
        .mul(wet.mul(0.46).add(pool.mul(0.34)));
    })();
    return m;
  },
  kerbs(root, T) {
    const { look, L } = this.style(T),
      { attribute, float, mix, abs, fract, fwidth, clamp: c, smoothstep: ss, texture, positionWorld } = THREE.TSL,
      k = attribute('kerb', 'vec3'); // L: a stripe's length, the circuit's own
    this.kout = [new Float32Array(T.N), new Float32Array(T.N)]; // where each side's kerb ends, its green strip with it: the painted run-off begins there
    const x = k.x.div(2 * L),
      f = fwidth(x),
      w = abs(fract(x).sub(0.5)).sub(0.25),
      st = mix(c(w.div(f.max(1e-4)).add(0.5), 0, 1), float(0.5), ss(0.35, 0.9, f)),
      mat = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.75 }),
      gr = texture(TEX.noise, positionWorld.xz.div(2.3)); // stripes 1.3 m long; far away they melt into one tone
    mat.colorNode = mix(mix(col3(look[0]), col3(look[1]), st), col3(0x2f6b3c), k.z)
      .mul(gr.b.mul(0.22).add(gr.r.mul(0.2)).add(0.72))
      .mul(float(1).sub(k.y.mul(0.18)));
    // none under the pit lane's slab where it parts from the track and joins it (PITS.slab paints its verge striped there): a kerb under it showed
    // through at a low angle, two stripes over each other (the user, 2026-12-12, seed 24425 from the helicopter)
    const P = T.pit,
      under = (q, j) => q.side === P.side && (s => s > P.a0 - 1 && s < P.a1 + 1)(MAP.sAt(T, (q.i0 + j) % T.N));
    for (const q of T.kerbs)
      for (let j0 = 0; j0 <= q.n;) {
        while (j0 <= q.n && under(q, j0)) j0++;
        let j1 = j0;
        while (j1 < q.n && !under(q, j1 + 1)) j1++;
        if (j1 - j0 < 2) {
          j0 = j1 + 1;
          continue;
        }
        const position = [],
          normal = [],
          kerb = [],
          sg = q.side,
          from = j0;
        j0 = j1 + 1;
        for (let j = from; j <= j1; j++) {
          // rising outwards, tapering at both ends (of the piece: one cut at the pit lane's slab tapers there too, not an open end);
          // a green strip behind the ones cars run over
          const i = (q.i0 + j) % T.N,
            h = T.w[i] / 2,
            e = Math.min(j - from, j1 - j) * T.ds,
            t = smoothstep(0, 7, e),
            W = lerp(0.25, q.wide, t),
            green = (q.inner ? 0 : 1.5) * smoothstep(3, 12, e);
          const row = [
            [-0.05, 0.006, 0],
            [0.14, 0.04 * t, 0],
            [W * 0.75, 0.095 * t + 0.005, 0],
            [W, 0.07 * t, 0],
            [W + 0.02, 0.045 * t - 0.01, 1],
            [W + 0.04 + green, 0.02 * t - 0.03, 1],
            [W + 0.14 + green, -0.4, 1],
          ];
          const ko = this.kout[sg > 0 ? 1 : 0];
          ko[i] = Math.max(ko[i], W + 0.04 + green);
          if (sg < 0) row.reverse();
          for (const [o, dy, z] of row) {
            this.at(T, i, sg * (h + o), dy, position);
            this.normal(T, i, normal);
            kerb.push((q.i0 + j) * T.ds, clamp(1 - o / 0.4, 0, 1), z);
          }
        }
        const m = new THREE.Mesh(this.strip(j1 - from + 1, 7, { position, normal, kerb }), mat);
        m.receiveShadow = true;
        root.add(m);
      }
  },
  /* the asphalt run-off painted beyond the kerbs (the user, 2026-12-08: more kinds of it, in colours that go with the kerbs, now and then a sponsor's
     name): from where the kerb and its green end, the whole asphalt run-off or a band of 3–7 m (the circuit's), in one of ten patterns — stripes
     along, diagonals, blocks, chevrons, a fill with its edges, checks, waves, bows, arcs, one colour — in the kerbs' two colours. Ground height, a few
     cm up and drawn over the ground. On the longest of them, now and then, a company's board painted flat, read from the track */
  /* the escape roads (TRACKGEN.escapes): a ribbon of asphalt over the ground and the run-off's paint (+7.5 cm), a white line along each edge, grey under the rain (the ground's
     own asphalt under it is half a metre narrower: the run-off's paint, a band along the track's edge, would show through as swirls) */
  escapes(root, T) {
    if (!T.esc || !T.esc.length) return;
    const { attribute, float, vec2, vec3, mix, abs, clamp: cl, smoothstep: ss, texture, positionWorld } = THREE.TSL,
      A = attribute('esc', 'vec3'),
      C = 5,
      nz = v => texture(TEX.noise, v),
      m = new THREE.MeshStandardNodeMaterial({
        metalness: 0,
        roughness: 0.93,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      });
    // the track's own asphalt (`asphalt`): two tones, its grain, the paver's runs along it; the edges' white lines worn as its are; dark in the wet
    const p = positionWorld.xz,
      g0 = nz(p.div(3.1)),
      g1 = nz(p.div(61)),
      g2 = nz(vec2(A.y.mul(0.06), A.z.mul(0.0016))),
      col = mix(col3(0x5c5d60), col3(0x6d6c6a), ss(0.35, 0.65, g1.g)).mul(
        g0.b.mul(0.22).add(g0.r.mul(0.12)).add(g2.r.mul(0.2)).add(0.74)
      ),
      edge = aaLine(abs(A.y).sub(A.x.sub(0.3)), 0.18);
    m.colorNode = mix(col, vec3(0.78), cl(edge, 0, 1).mul(g0.r.mul(0.25).add(0.72))).mul(
      mix(float(1), float(0.42), U.wet)
    );
    for (const E of T.esc) {
      const n0 = E.x.length,
        h = E.w / 2,
        position = [],
        normal = [],
        esc = [],
        idx = [],
        N = T.N;
      // never over the road and its kerbs (the user, 2026-12-09: it lay on the middle of the track where it leaves and where it comes back): each
      // cross-section's near edge is drawn in to the kerb's outer edge, so it parts from the track as a wedge and joins it so
      const clear = (x, z) => {
        let m = 1e9;
        for (let k = -40; k <= ((E.i1 - E.i0 + N) % N) + 40; k++) {
          const i = (E.i0 + k + N) % N,
            dx = x - T.x[i],
            dz = z - T.z[i],
            kw = T.kerbW ? T.kerbW[dz * T.tx[i] - dx * T.tz[i] > 0 ? 1 : 0][i] : 0;
          m = Math.min(m, Math.hypot(dx, dz) - T.w[i] / 2 - kw);
        }
        return m;
      }; // the kerb of the side the point is on (the larger of the two left a strip of ground: the user)
      const rows = [];
      for (let q = 0; q < n0; q++) {
        const a = Math.max(0, q - 1),
          b = Math.min(n0 - 1, q + 1),
          dx = E.x[b] - E.x[a],
          dz = E.z[b] - E.z[a],
          l = Math.hypot(dx, dz) || 1,
          rx = -dz / l,
          rz = dx / l,
          at = d => clear(E.x[q] + rx * d, E.z[q] + rz * d);
        const far = at(h) > at(-h) ? h : -h;
        if (at(far) < 0) {
          rows.push(null);
          continue;
        }
        let lo = -far,
          hi = far;
        if (at(lo) < 0) {
          for (let it = 0; it < 10; it++) {
            const m = (lo + hi) / 2;
            if (at(m) < 0) lo = m;
            else hi = m;
          }
          lo = hi;
        }
        rows.push({ q, rx, rz, d0: lo, d1: far });
      }
      let qa = rows.findIndex(r => r),
        qb = rows.length - 1;
      while (qb > qa && !rows[qb]) qb--;
      if (qa < 0 || qb - qa < 4) continue;
      const n = qb - qa + 1;
      for (let qq = 0; qq < n; qq++) {
        const r = rows[qa + qq] || rows[qa + qq - 1] || rows[qa],
          q = qa + qq;
        for (let c = 0; c < C; c++) {
          const d = lerp(Math.min(r.d0, r.d1), Math.max(r.d0, r.d1), c / (C - 1)),
            x = E.x[q] + r.rx * d,
            z = E.z[q] + r.rz * d;
          position.push(x, groundH(x, z) + 0.075, z);
          normal.push(0, 1, 0);
          esc.push(h, d, q * T.ds);
        }
      }
      for (let q = 0; q < n - 1; q++)
        for (let c = 0; c < C - 1; c++) {
          const a = q * C + c,
            b = a + 1,
            d = a + C;
          idx.push(a, b, d, b, d + 1, d);
        } // facing up: across runs to the right
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      g.setAttribute('esc', new THREE.Float32BufferAttribute(esc, 3));
      g.setIndex(idx);
      g.computeBoundingSphere();
      const me = new THREE.Mesh(g, m);
      me.receiveShadow = true;
      root.add(me);
    }
  },
  /* geometries of position, normal and paint made one (their indices moved on), the parts let go */
  join(G) {
    const nv = G.reduce((a, g) => a + g.attributes.position.count, 0),
      ni = G.reduce((a, g) => a + g.index.count, 0),
      A = { position: new Float32Array(nv * 3), normal: new Float32Array(nv * 3), paint: new Float32Array(nv * 3) },
      idx = new Uint32Array(ni);
    let v0 = 0,
      i0 = 0;
    for (const g of G) {
      for (const k in A) A[k].set(g.attributes[k].array, v0 * 3);
      const I = g.index.array;
      for (let j = 0; j < I.length; j++) idx[i0 + j] = I[j] + v0;
      v0 += g.attributes.position.count;
      i0 += I.length;
      g.dispose();
    }
    const g = new THREE.BufferGeometry();
    for (const k in A) g.setAttribute(k, new THREE.BufferAttribute(A[k], 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    return g;
  },
  paint(root, T) {
    this.runs = [];
    this.boards = [];
    const { kind, pair, PW, logos, on, r } = this.style(T);
    if (!on) {
      this.made = { kind: -1, pair, PW: 0 };
      return;
    }
    const { N, ds } = T,
      runs = [],
      ko = this.kout || [new Float32Array(N), new Float32Array(N)];
    // each side once round from a place with no paint, so a stretch across the line is one run (the review, 2026-12-10: it was two, each narrowed to nothing at the line)
    for (const [sg, tar] of [
      [-1, T.tarL],
      [1, T.tarR],
    ]) {
      const K = ko[sg > 0 ? 1 : 0],
        Bw = i => Math.min(PW, tar[i] - Math.max(K[i], 0.3) - 1);
      let a = -1,
        g0 = 0;
      while (g0 < N && Bw(g0) >= 1.2) g0++;
      if (g0 === N) {
        runs.push({ sg, a: 0, b: N, loop: true });
        continue;
      }
      for (let n = g0; n <= g0 + N; n++) {
        const B = n < g0 + N ? Bw(n % N) : -1;
        if (B >= 1.2 && a < 0) a = n;
        if ((B < 1.2 || n === g0 + N) && a >= 0) {
          if ((n - a) * ds > 14) runs.push({ sg, a, b: n });
          a = -1;
        }
      }
    }
    this.runs = runs;
    this.made = { kind, pair, PW };
    if (!runs.length) return; // (what was made, for the review: `style` works it out)
    const band = (q, i0, i1, d0, w, f) => {
      // a grid over samples i0 … i1, across from d0 for w (both may vary): f(j, c) → the attribute
      const position = [],
        normal = [],
        paint = [],
        C = 4;
      for (let n = i0; n <= i1; n++) {
        const i = n % N,
          K = ko[q.sg > 0 ? 1 : 0],
          o0 = Math.max(K[i], 0.3) + 0.15,
          e = q.loop ? 9 : Math.min(n - q.a, q.b - n) * ds,
          B = Math.min(PW, (q.sg > 0 ? T.tarR : T.tarL)[i] - o0 - 1) * smoothstep(0, 5, e),
          D0 = d0(B),
          W = w(B);
        for (let c = 0; c < C; c++) {
          const d = D0 + (W * c) / (C - 1),
            o = q.sg * (T.w[i] / 2 + o0 + d),
            x = T.x[i] - T.tz[i] * o,
            z = T.z[i] + T.tx[i] * o;
          position.push(x, groundH(x, z) + 0.045, z);
          normal.push(0, 1, 0);
          paint.push(...f(n, d, B, W));
        }
      }
      const rows = i1 - i0 + 1,
        idx = [];
      for (let j = 0; j < rows - 1; j++)
        for (let c = 0; c < C - 1; c++) {
          const a = j * C + c,
            b = a + 1,
            d = a + C;
          if (q.sg > 0) idx.push(a, b, d, b, d + 1, d);
          else idx.push(a, d, b, b, d, d + 1);
        } // facing up: across runs outwards, to the right or the left
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      g.setAttribute('paint', new THREE.Float32BufferAttribute(paint, 3));
      g.setIndex(idx);
      g.computeBoundingSphere();
      return g;
    };
    const {
        attribute,
        float,
        vec2,
        mix,
        abs,
        fract,
        floor,
        mod,
        sin,
        length,
        fwidth,
        clamp: cl,
        smoothstep: ss,
        step,
        texture,
        positionWorld,
      } = THREE.TSL,
      P = attribute('paint', 'vec3'),
      s = P.x,
      d = P.y,
      B = P.z;
    const st = x => {
        const f = fwidth(x),
          w = abs(fract(x).sub(0.5)).sub(0.25);
        return mix(cl(w.div(f.max(1e-4)).add(0.5), 0, 1), float(0.5), ss(0.35, 0.9, f));
      },
      edge = (x, a) => cl(x.sub(a).div(fwidth(x).max(1e-4)).add(0.5), 0, 1);
    const pat = [
      () => st(d.div(1.1)),
      () => st(s.add(d).div(2.4)),
      () => st(s.div(4)),
      () => st(s.add(abs(d.sub(B.mul(0.5)))).div(2.6)),
      () => edge(d, 0.3).mul(edge(B.sub(0.3), d)),
      () => {
        const a = st(s.div(2.4)),
          b = st(d.div(2.4));
        return a.mul(b).add(float(1).sub(a).mul(float(1).sub(b)));
      },
      () => st(d.add(sin(s.mul((Math.PI * 2) / 9)).mul(0.9)).div(1.4)), // waves
      () =>
        st(
          s
            .sub(
              d
                .sub(B.mul(0.5))
                .mul(d.sub(B.mul(0.5)))
                .mul(0.22)
            )
            .div(2.2)
        ), // bows: stripes across, bent like a bow towards the way the cars go (dots in their place: the user did not like them)
      () => st(length(vec2(fract(s.div(6)).sub(0.5).mul(6), d)).div(1.4)), // arcs, ripples from the kerb
      () => float(1),
    ][kind]();
    const gr = texture(TEX.noise, positionWorld.xz.div(2.3)),
      wear = gr.b.mul(0.2).add(gr.r.mul(0.18)).add(0.74),
      wet = mix(float(1), float(0.66), U.wet),
      m = new THREE.MeshLambertNodeMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    m.colorNode = mix(col3(pair[1]), col3(pair[0]), pat).mul(wear).mul(wet);
    // every run one mesh (the review, 2026-12-10: a draw a run, up to a dozen)
    const all = this.join(
        runs.map(q =>
          band(
            q,
            q.a,
            q.b,
            () => 0,
            B => B,
            (n, d, B) => [n * ds, d, B]
          )
        )
      ),
      me = new THREE.Mesh(all, m);
    me.receiveShadow = true;
    root.add(me);
    // the boards: on the longest runs, the middle of each, as long as its width allows (8 : 1), read from the track
    const lm = new THREE.MeshLambertNodeMaterial({
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
      }),
      Lg = attribute('paint', 'vec3');
    lm.colorNode = texture(KIT.atlas(), vec2(Lg.x, Lg.y)).rgb.mul(wear).mul(wet);
    for (const q of runs
      .slice()
      .sort((p, o) => o.b - o.a - (p.b - p.a))
      .slice(0, logos)) {
      const mid = Math.round((q.a + q.b) / 2),
        K = ko[q.sg > 0 ? 1 : 0],
        tar = q.sg > 0 ? T.tarR : T.tarL;
      let minB = 1e9;
      for (let n = mid - 12; n <= mid + 12; n++) {
        const i = ((n % N) + N) % N;
        minB = Math.min(minB, Math.min(PW, tar[i] - Math.max(K[i], 0.3) - 1.15));
      }
      const len = Math.min(28, (minB - 0.3) * 8, (q.b - q.a) * ds * 0.6);
      if (len < 9) continue;
      const h = Math.round(len / 2 / ds),
        i0 = mid - h,
        i1 = mid + h,
        w = ((i1 - i0) * ds) / 8,
        cell = KIT.board(Math.floor(r() * BRANDS.length));
      const g = band(
        q,
        i0,
        i1,
        B => (B - w) / 2,
        () => w,
        (n, d, B) => {
          const u = (n - i0) / (i1 - i0),
            v = (d - (B - w) / 2) / w;
          return [lerp(cell[0], cell[2], q.sg > 0 ? 1 - u : u), lerp(cell[1], cell[3], v), 0];
        }
      );
      const me = new THREE.Mesh(g, lm);
      me.receiveShadow = true;
      root.add(me);
      this.boards.push({ s: (mid % N) * ds, sg: q.sg });
    }
  },
};
