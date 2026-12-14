'use strict';
/* ===== The land drawn: ground chunks, the hills of the horizon, the woods =====
   The ground's colour is worked out in the shader from distances (the texture `field`: m from the road's edge, the gravel's,
   the asphalt run-off's, a lane's), so every edge stays sharp however near the camera comes. Colours: the biome's `pal`.  */
const FAR_BAND = 900; // m of trees past the map's edge
const TREE_PX = [CFG.low ? 8 : 5, 2.2]; // pixels a metre takes: cards of leaves above the first, clumps above the second (the low preset: cards only close by — 467 such trees → 32 in a picture by the woods, 3.3 ms of the UHD 770's 31, 2026-12-11)
const TERRAIN = {
  group: null,
  chunks: [],
  veg: [],
  field: null,
  mask: null,
  mat: null,
  farH: null,
  build(scene) {
    const g = (this.group = new THREE.Group());
    scene.add(g);
    this.textures();
    this.ground(g);
    this.horizon(g);
    this.woods(g);
    this.farWoods(g);
  },
  tex(d, type) {
    const t = new THREE.DataTexture(d, MAP.v, MAP.v, THREE.RGBAFormat, type);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  },
  uv() {
    return THREE.TSL.positionWorld.xz.add(MAP.half).div(MAP_CELL).add(0.5).div(MAP.v);
  },
  textures() {
    const M = MAP,
      n = M.v * M.v,
      a = new Uint16Array(n * 4),
      b = new Uint8Array(n * 4),
      hf = THREE.DataUtils.toHalfFloat;
    for (let k = 0; k < n; k++) {
      const i = k * 4;
      a[i] = hf(M.edge[k]);
      a[i + 1] = hf(M.trap[k]);
      a[i + 2] = hf(M.tar[k]);
      a[i + 3] = hf(M.lane[k]);
      b[i] = 255 * M.dry[k];
      b[i + 1] = 255 * M.forest[k] * smoothstep(1, 11, -M.room[k]);
      b[i + 2] = 255 * M.rise[k];
      b[i + 3] = M.cd ? 255 * clamp((M.cd[k] + 16) / 64, 0, 1) : 255 * M.farm[k];
    } // a city's: metres into it from its edge, −16 … 48 (MAP.cd)
    this.field = this.tex(a, THREE.HalfFloatType);
    this.mask = this.tex(b, THREE.UnsignedByteType);
  },
  /* the ground's colour at a world point; far: past the map, where only the attribute `far` tells: dry, woods, ridge or hollow, fields */
  colour(far) {
    this.shine = THREE.TSL.property('vec3', 'shine'); // what the city's streets give off at night: written with the colour, read as the emission
    const {
        Fn,
        texture,
        positionWorld,
        normalWorld,
        vec2,
        vec3,
        vec4,
        float,
        mix,
        smoothstep: ss,
        sin,
        attribute,
        fract,
        floor,
        abs,
        min,
        step,
        fwidth,
        cameraPosition,
      } = THREE.TSL,
      B = MAP.B,
      P = B.pal,
      nz = (d, o = 0) => texture(TEX.noise, positionWorld.xz.div(d).add(o)),
      one = x => float(1).sub(x);
    return Fn(() => {
      const n0 = nz(37),
        n1 = nz(141),
        n2 = nz(19, 0.3),
        n3 = nz(611),
        n4 = nz(5.3),
        uv = this.uv(),
        F = far ? vec4(60, -6, -6, -12) : texture(this.field, uv),
        K = far ? attribute('far', 'vec4') : texture(this.mask, uv),
        edge = F.x;
      const g = mix(col3(P.a), col3(P.b), ss(0.36, 0.64, n1.g.mul(0.6).add(n3.g.mul(0.4)))).toVar(),
        gm = float(B.tuft).toVar(); // gm: how much of it is grass (not sand, a field, the city, a paved verge)
      g.assign(mix(g, col3(P.dry), K.r.mul(ss(0.3, 0.75, n1.r.mul(0.5).add(n0.g.mul(0.5)))).mul(0.75)));
      g.assign(mix(g, col3(P.dry).mul(1.08), ss(0.58, 0.95, K.b).mul(0.55)));
      g.mulAssign(mix(float(0.66), float(1), ss(0.1, 0.5, K.b))); // ridges dry out, hollows are lush and dark: the land reads from above
      if (B.farm) {
        // fields: the same grid as MAP.fieldAt; each its crop, its rows one way or the other, a path between
        const p = positionWorld.xz,
          f = MAP.fld,
          x = p.x.mul(f.c).add(p.y.mul(f.s)),
          z = p.y.mul(f.c).sub(p.x.mul(f.s)),
          u = x.div(FIELD.w),
          c = floor(u),
          v = z.div(FIELD.h).add(fract(c.mul(0.618034))),
          r = floor(v),
          fu = fract(u),
          fv = fract(v),
          e = min(min(fu, one(fu)).mul(FIELD.w), min(fv, one(fv)).mul(FIELD.h)),
          id = fract(c.mul(0.7548777).add(r.mul(0.5698403))),
          m = B.crops.length;
        const crop = col3(B.crops[0]).toVar();
        for (let i = 1; i < m; i++) crop.assign(mix(crop, col3(B.crops[i]), step(i / m, id)));
        const w = mix(x, z, step(0.5, fract(id.mul(7.31)))).div(mix(float(2.6), float(5.2), fract(id.mul(3.7)))),
          rows = sin(w.mul(TAU))
            .mul(one(ss(0.2, 0.6, fwidth(w))))
            .mul(0.1);
        const fd = ss(0.34, 0.56, K.a.add(n1.r.sub(0.5).mul(0.12)));
        g.assign(
          mix(g, mix(col3(P.soil).mul(0.9), crop.mul(rows.add(1)).mul(n3.r.mul(0.2).add(0.9)), ss(1.1, 1.9, e)), fd)
        );
        gm.mulAssign(one(fd));
      }
      const pave = vec3(0).toVar();
      if (MAP.city) {
        // the streets of js/city.js, the same formula: asphalt, pavements, yards; traffic drawn on them, with its lights at night
        // near, the mask is metres into the city from its edge (MAP.cd): a road round the track, the grid's streets ending at it (the user: they were cut off at the park)
        const cd = K.a.mul(64).sub(16),
          C = MAP.city,
          p = positionWorld.xz,
          X = p.x.add(sin(p.y.div(CITY.l1).add(C.a)).mul(CITY.bend)),
          Z = p.y.add(sin(p.x.div(CITY.l2).add(C.b)).mul(CITY.bend)),
          u = X.mul(C.c).add(Z.mul(C.s)),
          v = Z.mul(C.c).sub(X.mul(C.s)),
          i = floor(u.div(CITY.W).add(0.5)),
          j = floor(v.div(CITY.H).add(0.5)),
          du = u.sub(i.mul(CITY.W)),
          dv = v.sub(j.mul(CITY.H)),
          hw = mix(float(CITY.st), float(CITY.av), step(fract(i.div(4)).sub(0.5).abs().negate(), -0.45)),
          su = hw.sub(abs(du)),
          sv = float(CITY.st).sub(abs(dv)),
          st = su.max(sv);
        const id = fract(
            floor(u.div(CITY.W))
              .mul(0.7548777)
              .add(floor(v.div(CITY.H)).mul(0.5698403))
          ),
          park = one(step(0.065, id)),
          yard = mix(col3(0x8d877c), col3(P.b), ss(0.42, 0.6, n0.g.mul(0.5).add(n1.g.mul(0.5)))).mul(
            n2.r.mul(0.3).add(0.8)
          ),
          c = mix(yard, g.mul(1.06), park).toVar(),
          gl = vec3(0).toVar();
        if (B.pools) {
          const pu = u.div(CITY.W),
            pv = v.div(CITY.H),
            a = abs(fract(pu).sub(0.5)).mul(CITY.W),
            b = abs(fract(pv).sub(0.5)).mul(CITY.H),
            on = step(0.065, id).mul(step(fract(id.mul(7.9)), B.pools)),
            e = min(float(9.5).sub(a), float(4).sub(b));
          c.assign(mix(c, col3(0xd8d2c6), aaEdge(e.add(2.2)).mul(on)));
          c.assign(mix(c, col3(0x38b4c8).mul(n4.r.mul(0.3).add(0.85)), aaEdge(e).mul(on)));
        } // a pool in the yard
        c.assign(mix(c, col3(0xb0aaa0).mul(n2.b.mul(0.2).add(0.85)), aaEdge(st.add(CITY.walk))));
        c.assign(mix(c, col3(0x4c4d51).mul(n1.r.mul(0.3).add(0.8)), aaEdge(st)));
        const away = ss(110, 190, positionWorld.sub(cameraPosition).length()); // flat cars are for seeing from above
        const road = (d, s, half, k, free) => {
          // one street: its line, and cars both ways, each in a slot of 26 m that moves
          c.assign(
            mix(
              c,
              vec3(0.62),
              aaLine(d, 0.22)
                .mul(step(0.5, fract(s.div(9))))
                .mul(free)
            )
          );
          const way = step(0, d).mul(2).sub(1),
            q = s.sub(way.mul(U.road)).div(26),
            n = floor(q),
            h = fract(
              sin(
                n
                  .sub(floor(n.div(64)).mul(64))
                  .mul(12.99)
                  .add(k.mul(4.71))
                  .add(way)
              ).mul(437.585)
            ),
            a = fract(q).sub(0.5).mul(26).mul(way),
            b = abs(d).sub(half * 0.48),
            on = aaEdge(float(2.3).sub(abs(a)))
              .mul(aaEdge(float(0.95).sub(abs(b))))
              .mul(step(0.46, h))
              .mul(free)
              .mul(away),
            t = fract(h.mul(37));
          c.assign(
            mix(
              c,
              mix(
                mix(vec3(0.75), vec3(0.04, 0.05, 0.07), step(0.35, t)),
                mix(vec3(0.45, 0.03, 0.02), vec3(0.05, 0.12, 0.35), step(0.85, t)),
                step(0.72, t)
              ),
              on
            )
          );
          gl.addAssign(
            mix(vec3(1.6, 0.06, 0.03), vec3(1.7, 1.5, 1.2), step(0, a)).mul(
              aaEdge(float(1.1).sub(abs(abs(a).sub(2.6))))
                .mul(aaEdge(float(0.9).sub(abs(b))))
                .mul(step(0.46, h))
                .mul(free)
                .mul(away)
            )
          );
        };
        const RW = CITY.walk,
          RR = CITY.ring,
          past = far ? float(1) : aaEdge(cd.sub(2 * RW + RR + 6)); // the grid's traffic and lines stop 6 m before the road round the track: nothing drives on that, it is closed for the race
        road(
          du,
          v,
          CITY.st,
          i,
          aaEdge(su)
            .mul(one(aaEdge(sv)))
            .mul(past)
        );
        road(
          dv,
          u,
          CITY.st,
          j.add(37),
          aaEdge(sv)
            .mul(one(aaEdge(su)))
            .mul(past)
        );
        if (!far) {
          // the road round the track: a pavement, 7 m of road and its solid line, a pavement; where a street of the grid meets it, its road goes on into it
          const band = one(aaEdge(cd.sub(2 * RW + RR))),
            on = aaEdge(cd.sub(RW))
              .mul(aaEdge(float(RW + RR).sub(cd)))
              .max(aaEdge(cd.sub(RW + RR)).mul(aaEdge(st))),
            walk = col3(0xb0aaa0).mul(n2.b.mul(0.2).add(0.85)),
            tar = col3(0x4c4d51).mul(n1.r.mul(0.3).add(0.8));
          c.assign(mix(c, mix(mix(walk, tar, on), vec3(0.64), aaLine(cd.sub(RW + RR / 2), 0.14).mul(0.9)), band));
          gl.mulAssign(one(band));
        }
        const M = far ? ss(0.42, 0.5, K.a) : aaEdge(cd);
        const slab = (w, k) => aaLine(fract(w.div(k)).sub(0.5).mul(k), 0.09);
        if (B.street && !far) {
          pave.assign(
            col3(P.mown)
              .mul(n2.b.mul(0.1).add(n1.r.mul(0.14)).add(0.86))
              .mul(one(slab(u, 2.4).max(slab(v, 2.4)).mul(0.3)))
          );
          g.assign(mix(g, pave, one(ss(8.5, 9, edge))));
          gm.mulAssign(ss(8.5, 9, edge));
        }
        g.assign(mix(g, c, M));
        gm.mulAssign(one(M));
        this.shine.assign(
          gl
            .add(
              far
                ? vec3(1, 0.6, 0.27)
                    .mul(ss(-9, 2, st))
                    .mul(0.1)
                : vec3(0)
            )
            .mul(M)
            .mul(U.lamp)
        );
      }
      // the mown strip beside the track, its passes just visible
      const mown = one(ss(12.5, 17, edge.add(n0.g.sub(0.5).mul(3)))),
        pass = B.street ? n2.b : ss(0.35, 0.65, abs(fract(edge.div(5.2)).sub(0.5)).mul(2));
      if (!B.street) g.assign(mix(g, col3(P.mown).mul(mix(float(0.9), float(1.08), pass)), mown.mul(B.mow)));
      g.assign(mix(g, col3(P.wood), K.g.mul(B.street && !far ? ss(9, 11, edge) : 1).mul(0.9)));
      g.mulAssign(n0.r.mul(0.32).add(n2.r.mul(0.3)).add(n4.r.mul(0.3)).add(0.54));
      if (!far && !CFG.low && B.tuft > 0) {
        // grass in tufts (the user: the green looked flat): heights of tufts (~0.5–0.9 m) and clumps (~1–5 m), each slope lit by the sun as
        // Lambert would light it against flat ground, the hollows darker, what catches the sun a little warmer; each goes as a pixel grows past
        // its size. Seen along the ground the blades show their sides: lighter and warmer than seen from above
        const p = positionWorld.xz,
          fw = fwidth(p.x).add(fwidth(p.y)),
          L = U.sunDir,
          up = ss(0.02, 0.3, L.y),
          Ly = mix(float(1), L.y.max(0.12), up),
          Lx = L.x.mul(up),
          Lz = L.z.mul(up);
        const lay = (d, ch, A, dl, f, lo, hi, dk) => {
          const t = q => texture(TEX.noise, p.add(q).div(d))[ch],
            h0 = t(vec2(0, 0)),
            gx = t(vec2(dl, 0))
              .sub(h0)
              .mul(A / dl),
            gz = t(vec2(0, dl))
              .sub(h0)
              .mul(A / dl),
            lit = Ly.sub(gx.mul(Lx))
              .sub(gz.mul(Lz))
              .div(Ly.mul(gx.mul(gx).add(gz.mul(gz)).add(1).sqrt()))
              .clamp(lo, hi);
          return { k: mix(float(1), lit.mul(h0.mul(dk).add(1 - dk / 2)), f.mul(gm)), lit };
        };
        const fa = one(ss(0.06, 0.32, fw)),
          a = lay(60, 'r', 0.25, 0.1, fa.mul(0.6), 0.75, 1.25, 0.12),
          b = lay(40, 'g', 0.6, 0.6, one(ss(0.3, 2.2, fw)).mul(0.5), 0.85, 1.15, 0.06),
          side = one(cameraPosition.sub(positionWorld).normalize().y.abs()).pow(3).mul(gm);
        g.mulAssign(a.k.mul(b.k));
        g.assign(mix(g, g.mul(vec3(1.1, 1.07, 0.86)), ss(1.05, 1.25, a.lit).mul(fa).mul(gm).mul(0.3)));
        g.assign(mix(g, g.mul(vec3(1.16, 1.14, 0.94)), side.mul(0.6)));
      }
      const steep = one(ss(0.72, 0.86, normalWorld.y)),
        w = positionWorld,
        rk = far
          ? texture(TEX.noise, vec2(w.x.add(w.z), w.y.mul(1.4)).div(230))
              .r.mul(0.6)
              .add(texture(TEX.noise, vec2(w.x.sub(w.z), w.y.mul(1.4)).div(71)).r.mul(0.4))
          : n2.r; // rock by its height too: a cliff seen from above has no width
      g.assign(
        mix(
          g,
          mix(col3(P.soil), col3(P.rock), far ? rk : n0.g).mul(rk.mul(far ? 0.9 : 0.5).add(far ? 0.5 : 0.7)),
          steep.mul(B.mesa || far ? 0.95 : 0.75)
        )
      );
      if (B.mesa)
        g.mulAssign(
          mix(
            float(1),
            sin(positionWorld.y.mul(0.55).add(n1.r.mul(3)))
              .mul(0.1)
              .add(1),
            steep
          )
        ); // layers in the rock
      if (B.snow < 1e4)
        g.assign(
          mix(
            g,
            vec3(0.86, 0.9, 0.96),
            ss(
              -9,
              10,
              positionWorld.y
                .sub(MAP.lowY + B.snow)
                .add(n3.g.sub(0.5).mul(170))
                .add(n1.r.sub(0.5).mul(70))
            ).mul(ss(0.5, 0.66, normalWorld.y.add(rk.sub(0.5).mul(0.3))))
          )
        );
      if (MAP.sea && !B.street)
        g.assign(
          mix(
            g,
            col3(P.gravel).mul(n2.b.mul(0.2).add(0.9)),
            one(ss(1.2, 3.4, positionWorld.y.sub(MAP.sea.y).add(n0.g.mul(1.6)))).mul(ss(0.8, 0.95, normalWorld.y))
          )
        ); // the beach
      if (!far) {
        const ln = aaEdge(F.w.add(n2.r.sub(0.5).mul(0.5)));
        g.assign(
          mix(g, B.street ? pave : col3(P.lane).mul(n4.r.mul(0.25).add(n2.b.mul(0.25)).add(0.72)), ln.mul(0.95))
        );
        // bare earth where wheels run wide; gravel raked along the track; the asphalt run-off and its painted edge
        g.assign(
          mix(
            g,
            col3(P.soil).mul(n2.r.mul(0.4).add(0.75)),
            one(ss(0.2, 1.5, edge.add(n2.r.sub(0.5).mul(1.6)))).mul(B.street ? 0 : 0.6)
          )
        );
        const gr = aaEdge(F.y.add(n2.r.sub(0.5).mul(0.22))),
          rake = sin(edge.mul(5.5)).mul(0.05);
        g.assign(
          mix(g, col3(P.gravel).mul(n4.b.mul(0.35).add(n2.b.mul(0.2)).add(n0.r.mul(0.18)).add(0.6).add(rake)), gr)
        );
        const tr = aaEdge(F.z),
          line = aaLine(F.z.sub(0.5), 0.3).mul(ss(6, 8, edge));
        const tc = col3(P.tar)
          .mul(n2.b.mul(0.2).add(n1.r.mul(0.25)).add(0.72))
          .toVar();
        const sty = typeof TRACK !== 'undefined' && TRACK ? TRACKMESH.style(TRACK) : null;
        if (sty ? sty.rings : B.paint) {
          const s = fract(edge.div(7)),
            pp = sty ? sty.pair : B.paint;
          tc.assign(mix(tc, mix(col3(pp[0]), col3(pp[1]), step(0.3, s)), step(s, 0.46).mul(step(1.5, edge)).mul(0.85)));
        } // in the circuit's run-off colours (TRACKMESH.style), not the biome's: they went with nothing
        g.assign(mix(g, mix(tc, vec3(0.75), line), tr));
      }
      return g.mul(mix(float(1), float(0.66), U.wet)); // rain darkens everything
    })();
  },
  ground(root) {
    const C = CHUNK_CELLS,
      V = C + 3,
      M = MAP,
      W = M.v,
      H = M.h,
      nC = Math.ceil(M.n / C),
      mat = (this.mat = new THREE.MeshLambertNodeMaterial());
    mat.colorNode = this.colour(false);
    if (MAP.city) mat.emissiveNode = this.shine;
    const index = st => {
        // a grid with a skirt hanging round it: chunks of two grains meet without a gap
        const at = [0];
        for (let i = 0; i <= C; i += st) at.push(i + 1);
        at.push(C + 2);
        const idx = [];
        for (let j = 0; j < at.length - 1; j++)
          for (let i = 0; i < at.length - 1; i++) {
            const a = at[j] * V + at[i],
              b = at[j] * V + at[i + 1],
              c = at[j + 1] * V + at[i],
              d = at[j + 1] * V + at[i + 1];
            idx.push(a, c, b, b, c, d);
          }
        return new THREE.BufferAttribute(new Uint16Array(idx), 1);
      },
      I1 = index(1),
      I4 = index(4);
    for (let cz = 0; cz < nC; cz++)
      for (let cx = 0; cx < nC; cx++) {
        const p = new Float32Array(V * V * 3),
          n = new Float32Array(V * V * 3);
        let lo = 1e9,
          hi = -1e9,
          near = 60;
        for (let j = 0, k = 0; j < V; j++)
          for (let i = 0; i < V; i++, k += 3) {
            const gi = Math.min(M.n, cx * C + clamp(i - 1, 0, C)),
              gj = Math.min(M.n, cz * C + clamp(j - 1, 0, C)),
              q = gj * W + gi,
              y = H[q],
              sk = i === 0 || j === 0 || i === V - 1 || j === V - 1;
            p[k] = -M.half + gi * MAP_CELL;
            p[k + 1] = sk ? y - 5 : y;
            p[k + 2] = -M.half + gj * MAP_CELL;
            lo = Math.min(lo, y);
            hi = Math.max(hi, y);
            near = Math.min(near, M.edge[q]);
            const nx = H[gj * W + Math.max(gi - 1, 0)] - H[gj * W + Math.min(gi + 1, M.n)],
              nz = H[Math.max(gj - 1, 0) * W + gi] - H[Math.min(gj + 1, M.n) * W + gi],
              l = Math.hypot(nx, 2 * MAP_CELL, nz);
            n[k] = nx / l;
            n[k + 1] = (2 * MAP_CELL) / l;
            n[k + 2] = nz / l;
          }
        const pa = new THREE.BufferAttribute(p, 3),
          na = new THREE.BufferAttribute(n, 3),
          c = new V3(-M.half + (cx + 0.5) * CHUNK_M, (lo + hi) / 2, -M.half + (cz + 0.5) * CHUNK_M);
        const mk = I => {
          const g = new THREE.BufferGeometry();
          g.setIndex(I);
          g.setAttribute('position', pa);
          g.setAttribute('normal', na);
          g.boundingSphere = new THREE.Sphere(c, Math.hypot(CHUNK_M * 0.71, (hi - lo) / 2 + 5));
          const m = new THREE.Mesh(g, mat);
          m.receiveShadow = m.castShadow = true;
          root.add(m);
          return m;
        };
        const ch = { c, fine: mk(I1), rough: near > 30 ? mk(I4) : null };
        if (ch.rough) ch.rough.visible = false;
        this.chunks.push(ch);
      }
  },
  /* the land past the map: coarse, shaded by the same rules; its woods stand as trees for the first FAR_BAND m, then as a raised dark canopy */
  horizon(root) {
    const M = MAP,
      B = M.B,
      G = 40,
      R = Math.ceil(5600 / G) * G,
      n = (2 * R) / G,
      V = n + 1,
      p = new Float32Array(V * V * 3),
      far = new Float32Array(V * V * 4),
      idx = [],
      band = M.half + FAR_BAND,
      h = new Float32Array(V * V),
      top = M.lowY + B.snow * 0.8;
    for (let j = 0, k = 0; j < V; j++)
      for (let i = 0; i < V; i++, k++) {
        const x = -R + i * G,
          z = -R + j * G;
        h[k] = M.shore(x, z, M.natural(x, z) + M.knolls(x, z));
      }
    const at = (i, j) => h[clamp(j, 0, n) * V + clamp(i, 0, n)];
    for (let j = 0, k = 0; j < V; j++)
      for (let i = 0; i < V; i++, k++) {
        const x = -R + i * G,
          z = -R + j * G,
          ur = M.city && M.buildable(x, z) ? M.urban(x, z) : 0,
          w = (1 - ur) * M.woodAt(x, z) * smoothstep(top + 25, top - 25, h[k]) * (M.sea && h[k] < M.sea.y + 2 ? 0 : 1),
          r = Math.max(Math.abs(x), Math.abs(z));
        let up = 0;
        for (const [q, m] of [
          [2, 80],
          [4, 160],
        ])
          up += (h[k] - (at(i + q, j) + at(i - q, j) + at(i, j + q) + at(i, j - q)) / 4) / m;
        const g = Math.hypot(at(i + 1, j) - at(i - 1, j), at(i, j + 1) - at(i, j - 1)) / (2 * G);
        p[k * 3] = x;
        p[k * 3 + 1] = h[k] + (r < M.half + G ? -2.5 : w * 9 * smoothstep(band - 60, band + 60, r));
        p[k * 3 + 2] = z;
        far[k * 4] = smoothstep(0.48, 0.76, vnoise(x / 230, z / 230, M.s + 26));
        far[k * 4 + 1] = w;
        far[k * 4 + 2] = clamp(0.5 + 3.2 * up, 0, 1);
        far[k * 4 + 3] = M.city
          ? ur
          : B.farm
            ? M.farmland(x, z, B) * smoothstep(0.2, 0.13, g) * (1 - w) * (M.sea && h[k] < M.sea.y + 4 ? 0 : 1)
            : 0;
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = -R + (i + 0.5) * G,
          z = -R + (j + 0.5) * G;
        if (Math.max(Math.abs(x), Math.abs(z)) < M.half - G * 1.1) continue;
        const a = j * V + i;
        idx.push(a, a + V, a + 1, a + 1, a + V, a + V + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('far', new THREE.BufferAttribute(far, 4));
    g.computeVertexNormals();
    const mat = new THREE.MeshLambertNodeMaterial();
    mat.colorNode = this.colour(true);
    if (MAP.city) mat.emissiveNode = this.shine;
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.receiveShadow = true;
    root.add(m);
    this.farH = (x, z) => {
      const u = clamp((x + R) / G, 0, n - 1e-3),
        w = clamp((z + R) / G, 0, n - 1e-3),
        i = Math.floor(u),
        j = Math.floor(w),
        k = j * V + i,
        f = u - i,
        e = w - j,
        y = q => p[q * 3 + 1];
      return f + e < 1
        ? y(k) + f * (y(k + 1) - y(k)) + e * (y(k + V) - y(k))
        : y(k + V + 1) + (1 - f) * (y(k + V) - y(k + V + 1)) + (1 - e) * (y(k + 1) - y(k + V + 1));
    };
  },
  /* the height of the land anywhere, on the map or past it */
  anyH(x, z) {
    return Math.max(Math.abs(x), Math.abs(z)) < MAP.half ? groundH(x, z) : this.farH(x, z);
  },
  tint(K, slot) {
    return MAP.B.pal[K.tint || (slot === 1 ? 'alt' : 'crown')];
  },
  /* the woods of the first stretch past the map: bigger, sparser trees of the coarsest kind */
  farWoods(root) {
    const M = MAP,
      B = M.B,
      SP = 13.5,
      E = M.half + FAR_BAND,
      rng = mulberry32(M.s ^ 0xfa12),
      Q = 512,
      S3 = new Map(),
      m4 = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new V3(0, 1, 0),
      P = new V3(),
      S = new V3(),
      C = new THREE.Color(),
      kinds = [PLANT.get(B.veg[0]), PLANT.get(B.veg[1])],
      mats = PLANT.materials(),
      top = M.lowY + B.snow * 0.8;
    for (let z = -E; z < E; z += SP)
      for (let x = -E; x < E; x += SP) {
        const px = x + rng() * SP,
          pz = z + rng() * SP,
          a = rng(),
          b = rng(),
          c = rng();
        if (
          Math.max(Math.abs(px), Math.abs(pz)) < M.half + 1 ||
          (M.city && M.urban(px, pz) > 0.4 ? !M.cityTree(px, pz, a) : a > M.woodAt(px, pz) * 0.95)
        )
          continue;
        const y = this.farH(px, pz);
        if (y > top || (M.sea && y < M.sea.y + 2.5)) continue;
        const k1 =
            smoothstep(
              M.up - 0.05,
              M.up + 0.05,
              vnoise(px / 260, pz / 260, M.s + 25) * 0.75 + vnoise(px / 60, pz / 60, M.s + 27) * 0.25
            ) > 0.5
              ? 1
              : 0,
          k = Math.floor(px / Q) + ',' + Math.floor(pz / Q) + ',' + k1;
        if (!S3.has(k)) S3.set(k, []);
        S3.get(k).push(px, pz, b, c);
      }
    for (const [k, t] of S3) {
      const s1 = +k.split(',')[2],
        K = kinds[s1],
        im = new THREE.InstancedMesh(K.geo[K.geo.length - 1], mats[K.mat[K.geo.length - 1]], t.length / 4),
        tint = this.tint(K, s1);
      for (let i = 0; i < t.length / 4; i++) {
        const b = t[i * 4 + 2],
          s = lerp(K.size[0], K.size[1], b) * 1.5;
        q.setFromAxisAngle(up, b * 40);
        im.setMatrixAt(
          i,
          m4.compose(P.set(t[i * 4], this.farH(t[i * 4], t[i * 4 + 1]) - 1.5, t[i * 4 + 1]), q, S.set(s, s * 0.86, s))
        );
        im.setColorAt(i, C.setHex(tint[Math.floor(t[i * 4 + 3] * tint.length)]).multiplyScalar(lerp(0.82, 1.16, b)));
      }
      im.castShadow = CFG.cam === 'over';
      im.receiveShadow = true;
      im.computeBoundingSphere();
      root.add(im);
    }
  },
  /* ---- the woods: far away a square of 256 m is one instanced mesh a kind; trees near the camera are in `pools` ---- */
  woods(root) {
    const kinds = MAP.B.veg.map(k => PLANT.get(k)),
      N = kinds.length,
      nC = Math.ceil(MAP.n / CHUNK_CELLS),
      B = Array.from({ length: nC * nC * N }, () => []),
      t = MAP.trees,
      m4 = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new V3(0, 1, 0),
      S = new V3(),
      P = new V3(),
      C = new THREE.Color(),
      mats = PLANT.materials(),
      cell = x => clamp(Math.floor((x + MAP.half) / CHUNK_M), 0, nC - 1);
    for (let k = 0; k < t.length; k += 5) B[(cell(t[k + 1]) * nC + cell(t[k])) * N + t[k + 2]].push(k);
    for (let b = 0; b < B.length; b++) {
      const list = CFG.low ? this.shuffle(B[b], t) : B[b],
        K = kinds[b % N],
        tint = this.tint(K, b % N);
      if (!list.length) continue;
      /* in no order of place: the low preset draws the first part of a square far off (`lod`) */ let lo = 1e9,
        hi = -1e9;
      const cb = Math.floor(b / N),
        cx = -MAP.half + ((cb % nC) + 0.5) * CHUNK_M,
        cz = -MAP.half + (Math.floor(cb / nC) + 0.5) * CHUNK_M;
      const lod = K.geo.map((g, L) => {
          if (L < 2) return null;
          const im = new THREE.InstancedMesh(g, mats[K.mat[L]], list.length);
          im.visible = false;
          root.add(im);
          return im;
        }),
        all = lod.filter(m => m);
      list.forEach((k, i) => {
        const x = t[k],
          z = t[k + 1],
          e = t[k + 3],
          g = t[k + 4],
          y = groundH(x, z),
          s = lerp(K.size[0], K.size[1], e);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
        q.setFromAxisAngle(up, g * TAU);
        m4.compose(
          P.set(x, y - 0.15, z),
          q,
          S.set(s * lerp(0.9, 1.12, (g * 7) % 1), s * lerp(0.88, 1.2, (g * 13) % 1), s)
        );
        C.setHex(tint[Math.floor(g * 977) % tint.length]).multiplyScalar(lerp(0.82, 1.16, (e * 31) % 1));
        for (const im of all) {
          im.setMatrixAt(i, m4);
          im.setColorAt(i, C);
        }
      });
      const sp = new THREE.Sphere(
        new V3(cx, (lo + hi) / 2 + 6, cz),
        Math.hypot(CHUNK_M * 0.71 + 8, (hi - lo) / 2 + 14)
      );
      for (const im of all) {
        im.boundingSphere = sp;
        im.castShadow = CFG.perf.treesh !== false;
        im.receiveShadow = true;
      }
      this.veg.push({
        c: sp.center,
        r: CHUNK_M * 0.6,
        lod,
        small: b % N === 2,
        slot: b % N,
        src: all[0],
        n: list.length,
        open: false,
      });
    }
    this.pools = kinds.map(K => [0, 1, 2].map(L => ({ g: K.geo[L], m: mats[K.mat[L]], im: null, n: 0, L })));
    this.root = root;
    // the low preset: the near trees' shadows from their third grain, a crown of 66 triangles, drawn only into the shadows (layer 30) — the leaves' cards
    // (210–270 triangles, cut out by their texture) in every shadow pass were 5–6 ms of the UHD 770's 26 a frame (the user's measurement, 2026-12-10)
    this.shade = CFG.low
      ? kinds.map(K => ({ g: K.geo[2], m: mats[K.mat[2]], im: null, n: 0, L: 2, shade: true }))
      : null;
  },
  /* a square's trees in an order of no place (the low preset draws the first part of a square far off): keyed once, not in every comparison */
  shuffle(L, t) {
    const k = new Float32Array(L.length);
    L.forEach((j, i) => {
      k[i] = (t[j + 4] * 977.31) % 1;
    });
    return Array.from(L.keys())
      .sort((a, b) => k[a] - k[b])
      .map(i => L[i]);
  },
  /* every tree near the camera in the grain its own distance asks for, gathered anew as the camera moves or turns; the nearest are drawn
     first, so that what they hide costs nothing (a third of the frame where woods stand by the track) */
  was: { p: new V3(1e9, 0, 0), d: new V3(), k: 0 },
  key: new Float64Array(65536),
  id: new Uint32Array(65536),
  of: [],
  gather(cam, k) {
    const e = camera.matrixWorld.elements,
      tan = Math.tan((camera.fov / 2) * DEG) * camera.aspect,
      W = this.was,
      { key, id, of } = this;
    let c = 0;
    W.p.copy(cam);
    W.d.set(e[8], e[9], e[10]);
    W.k = k;
    for (const p of this.every()) p.n = 0;
    for (const v of this.veg) {
      if (!v.open) continue;
      const M = v.src.instanceMatrix.array,
        n = v.n;
      for (let i = 0; i < n && c < 65536; i++) {
        const o = i * 16,
          x = M[o + 12] - cam.x,
          y = M[o + 13] - cam.y,
          z = M[o + 14] - cam.z,
          d = Math.sqrt(x * x + y * y + z * z);
        if (d > 70) {
          const f = -(x * e[8] + y * e[9] + z * e[10]);
          if (f < -70 || Math.abs(x * e[0] + y * e[1] + z * e[2]) > Math.max(0, f) * tan + 70) continue;
        } // out of the picture, and so is its shadow
        key[c] = Math.ceil(d * 8) * 65536 + c;
        id[c] = i;
        of[c++] = v;
      }
    }
    key.subarray(0, c).sort();
    for (let t = 0; t < c; t++) {
      const a = key[t] % 65536,
        px = (k * 8) / ((key[t] - a) / 65536),
        v = of[a],
        o = id[a] * 16,
        u = id[a] * 3,
        p = this.pools[v.slot][px > TREE_PX[0] ? 0 : px > TREE_PX[1] ? 1 : 2];
      if (!p.im || p.n >= p.im.instanceMatrix.count) this.grow(p);
      this.put(v, a, p.L < 2 && this.shade ? this.shade[v.slot] : null);
      const M = v.src.instanceMatrix.array,
        C = v.src.instanceColor.array,
        A = p.im.instanceMatrix.array,
        B = p.im.instanceColor.array,
        q = p.n * 16,
        r = p.n++ * 3;
      for (let j = 0; j < 16; j++) A[q + j] = M[o + j];
      B[r] = C[u];
      B[r + 1] = C[u + 1];
      B[r + 2] = C[u + 2];
    }
    for (const p of this.every())
      if (p.im) {
        p.im.count = p.n;
        p.im.visible = p.n > 0;
        if (!p.n) continue;
        const A = p.im.instanceMatrix,
          B = p.im.instanceColor;
        A.clearUpdateRanges();
        A.addUpdateRange(0, p.n * 16);
        B.clearUpdateRanges();
        B.addUpdateRange(0, p.n * 3);
        A.needsUpdate = B.needsUpdate = true;
      }
  },
  every() {
    return this.shade ? this.pools.flat().concat(this.shade) : this.pools.flat();
  },
  // a tree gathered into a pool's next instance too (the shadows' crowns)
  put(v, a, p) {
    if (!p) return;
    if (!p.im || p.n >= p.im.instanceMatrix.count) this.grow(p);
    const o = this.id[a] * 16,
      M = v.src.instanceMatrix.array,
      A = p.im.instanceMatrix.array,
      q = p.n++ * 16;
    for (let j = 0; j < 16; j++) A[q + j] = M[o + j];
  },
  grow(p) {
    const n = p.im ? p.im.instanceMatrix.count * 2 : 1500,
      im = new THREE.InstancedMesh(p.g, p.m, n);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    if (p.im) {
      im.instanceMatrix.array.set(p.im.instanceMatrix.array);
      im.instanceColor.array.set(p.im.instanceColor.array);
      this.root.remove(p.im);
      p.im.dispose();
    }
    im.castShadow = CFG.perf.treesh !== false && (p.shade || !this.shade || p.L === 2);
    im.receiveShadow = true;
    if (p.shade) im.layers.set(30);
    im.frustumCulled = false;
    im.renderOrder = -9 + this.pools.reduce((m, s) => Math.max(m, s.indexOf(p)), 0);
    this.root.add(im);
    p.im = im;
  },
  /* the detail by how many pixels a metre takes there; H the frame's height in pixels, f = 2·tan(fov / 2) */
  lod(cam, H, f) {
    const k = H / f;
    for (const c of this.chunks)
      if (c.rough) {
        const r = k / Math.max(1, c.c.distanceTo(cam) - 180) < 1.6;
        c.rough.visible = r;
        c.fine.visible = !r;
      }
    const W = this.was,
      e = camera.matrixWorld.elements;
    let turn =
        cam.distanceToSquared(W.p) > 64 ||
        e[8] * W.d.x + e[9] * W.d.y + e[10] * W.d.z < 0.996 ||
        Math.abs(k / W.k - 1) > 0.06,
      now = cam.distanceToSquared(W.p) > 1600;
    this.gf = (this.gf || 0) + 1;
    for (const v of this.veg) {
      const px = (k * (v.k || 1)) / Math.max(1, v.c.distanceTo(cam) - v.r),
        L = Math.min(v.lod.length - 1, px > 9 ? 0 : px > 3.2 ? 1 : px > 1.15 ? 2 : 3),
        open = v.src !== undefined && px > TREE_PX[1];
      if (v.src && open !== v.open) {
        v.open = open;
        turn = now = true;
      }
      if (v.n && CFG.low) {
        const f = clamp(0.25 + px * 0.35, 0.45, 1);
        if (v.kf === undefined || Math.abs(f - v.kf) > 0.16) v.kf = Math.max(0.45, Math.round(f * 8) / 8);
      }
      /* in eighths, changed only past one and a half (the review: a count by the pixels changed every frame the lens zoomed, trees blinking) */ const keep =
        v.n && (CFG.low ? Math.ceil(v.n * Math.min(1, v.kf)) : v.n);
      v.lod.forEach((m, i) => {
        if (m) {
          m.visible = !open && i === L && !(v.small && px < 0.45);
          if (keep) m.count = keep;
        }
      });
    } /* only the woods' squares have n: the campsites' models are in veg too */ /* the low preset: the far woods thinner with the distance, to 45 % — a tree there costs the UHD 770 for itself, not for its triangles or pixels (half of them: −2.2 ms; a coarser grain: nothing) */
    // a long lens that follows the cars turns and zooms all the time: the trees are gathered again at most five times a second,
    // at once only after a cut or when a square of them opens or shuts
    if (turn && (now || this.gf >= 12)) {
      this.gf = 0;
      this.gather(cam, k);
    }
  },
};
