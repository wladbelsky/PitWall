'use strict';
/* ===== The land drawn: ground chunks, the hills of the horizon, the woods =====
   The ground's colour is worked out in the shader from the track's own distances (the texture `field`: m from the road's
   edge, from the gravel's, from the asphalt run-off's), so every edge stays sharp however near the camera comes.        */
const PALETTE = { a: 0x5f7a35, b: 0x4c6a2f, dry: 0x8c8a4c, mown: 0x6f9040, wood: 0x2f3a1e, soil: 0x7a6748, gravel: 0xb9a684, tar: 0x55565a, rock: 0x7d776b,
  crown: [0x5d7a34, 0x6b8438, 0x4f6e30, 0x7a8a3c, 0x58752f], fir: [0x35502f, 0x3f5c36, 0x2e482c] };
const FAR_BAND = 900;   // m of trees past the map's edge
const TERRAIN = {
  group: null, chunks: [], veg: [], farVeg: [], field: null, mask: null, mat: null,
  build(scene, T) { const g = this.group = new THREE.Group(); scene.add(g); this.textures(); this.ground(g); this.horizon(g); this.woods(g); this.farWoods(g); },
  textures() {
    const M = MAP, V = M.v, n = V * V, a = new Uint16Array(n * 4), b = new Uint8Array(n * 4), hf = THREE.DataUtils.toHalfFloat;
    for (let k = 0; k < n; k++) { a[k * 4] = hf(M.edge[k]); a[k * 4 + 1] = hf(M.trap[k]); a[k * 4 + 2] = hf(M.tar[k]); a[k * 4 + 3] = hf(M.forest[k] * smoothstep(1, 11, -M.room[k])); b[k * 4] = 255 * M.dry[k]; b[k * 4 + 1] = 255 * M.conifer[k]; b[k * 4 + 2] = 255 * M.rise[k]; b[k * 4 + 3] = 255; }
    const tex = (d, type) => { const t = new THREE.DataTexture(d, V, V, THREE.RGBAFormat, type); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.field = tex(a, THREE.HalfFloatType); this.mask = tex(b, THREE.UnsignedByteType);
  },
  /* the ground's colour at a world point; far: past the map, where there are no fields (the attribute `far`: woods, ridge or hollow, dry) */
  colour(far) {
    const { Fn, texture, positionWorld, normalWorld, vec3, vec4, float, mix, smoothstep: ss, sin, attribute, fract, abs } = THREE.TSL, P = PALETTE, nz = (d, o = 0) => texture(TEX.noise, positionWorld.xz.div(d).add(o));
    return Fn(() => {
      const n0 = nz(37), n1 = nz(141), n2 = nz(19, 0.3), n3 = nz(611), n4 = nz(5.3), uv = positionWorld.xz.add(MAP.half).div(MAP_CELL).add(0.5).div(MAP.v);
      const F = far ? vec4(60, -6, -6, attribute('far', 'vec3').x) : texture(this.field, uv), K = far ? vec4(attribute('far', 'vec3').z, 0.5, attribute('far', 'vec3').y, 1) : texture(this.mask, uv), edge = F.x;
      const g = mix(col3(P.a), col3(P.b), ss(0.36, 0.64, n1.g.mul(0.6).add(n3.g.mul(0.4)))).toVar();
      g.assign(mix(g, col3(P.dry), K.r.mul(ss(0.3, 0.75, n1.r.mul(0.5).add(n0.g.mul(0.5)))).mul(0.75)));
      g.assign(mix(g, col3(P.dry).mul(1.08), ss(0.58, 0.95, K.b).mul(0.55))); g.mulAssign(mix(float(0.66), float(1), ss(0.1, 0.5, K.b)));   // ridges dry out, hollows are lush and dark: the land reads from above
      // the mown strip beside the track, its passes just visible
      const mown = float(1).sub(ss(12.5, 17, edge.add(n0.g.sub(0.5).mul(3)))), pass = ss(0.35, 0.65, abs(fract(edge.div(5.2)).sub(0.5)).mul(2));
      g.assign(mix(g, col3(P.mown).mul(mix(float(0.9), float(1.08), pass)), mown.mul(0.82)));
      g.assign(mix(g, col3(P.wood), F.w.mul(0.9)));
      g.mulAssign(n0.r.mul(0.32).add(n2.r.mul(0.3)).add(n4.r.mul(0.3)).add(0.54));
      const steep = float(1).sub(ss(0.72, 0.86, normalWorld.y));
      g.assign(mix(g, mix(col3(P.soil), col3(P.rock), n0.g).mul(n2.r.mul(0.5).add(0.7)), steep.mul(0.75)));
      if (!far) {
        // bare earth where wheels run wide; gravel raked along the track; the asphalt run-off and its painted edge
        g.assign(mix(g, col3(P.soil).mul(n2.r.mul(0.4).add(0.75)), float(1).sub(ss(0.2, 1.5, edge.add(n2.r.sub(0.5).mul(1.6)))).mul(0.6)));
        const gr = aaEdge(F.y.add(n2.r.sub(0.5).mul(0.5))), rake = sin(edge.mul(5.5)).mul(0.05);
        g.assign(mix(g, col3(P.gravel).mul(n4.b.mul(0.35).add(n2.b.mul(0.2)).add(n0.r.mul(0.18)).add(0.6).add(rake)), gr));
        const tr = aaEdge(F.z), line = aaLine(F.z.sub(0.5), 0.3).mul(ss(6, 8, edge));
        g.assign(mix(g, mix(col3(P.tar).mul(n2.b.mul(0.2).add(n1.r.mul(0.25)).add(0.72)), vec3(0.75), line), tr));
      }
      return g;
    })();
  },
  ground(root) {
    const C = CHUNK_CELLS, V = C + 3, M = MAP, W = M.v, H = M.h, nC = Math.ceil(M.n / C), mat = this.mat = new THREE.MeshLambertNodeMaterial(); mat.colorNode = this.colour(false);
    const index = st => {   // a grid with a skirt hanging round it: chunks of two grains meet without a gap
      const at = [0]; for (let i = 0; i <= C; i += st) at.push(i + 1); at.push(C + 2); const idx = [];
      for (let j = 0; j < at.length - 1; j++) for (let i = 0; i < at.length - 1; i++) { const a = at[j] * V + at[i], b = at[j] * V + at[i + 1], c = at[j + 1] * V + at[i], d = at[j + 1] * V + at[i + 1]; idx.push(a, c, b, b, c, d); }
      return new THREE.BufferAttribute(new Uint16Array(idx), 1);
    }, I1 = index(1), I4 = index(4);
    for (let cz = 0; cz < nC; cz++) for (let cx = 0; cx < nC; cx++) {
      const p = new Float32Array(V * V * 3), n = new Float32Array(V * V * 3); let lo = 1e9, hi = -1e9, near = 60;
      for (let j = 0, k = 0; j < V; j++) for (let i = 0; i < V; i++, k += 3) {
        const gi = Math.min(M.n, cx * C + clamp(i - 1, 0, C)), gj = Math.min(M.n, cz * C + clamp(j - 1, 0, C)), q = gj * W + gi, y = H[q], sk = i === 0 || j === 0 || i === V - 1 || j === V - 1;
        p[k] = -M.half + gi * MAP_CELL; p[k + 1] = sk ? y - 5 : y; p[k + 2] = -M.half + gj * MAP_CELL; lo = Math.min(lo, y); hi = Math.max(hi, y); near = Math.min(near, M.edge[q]);
        const nx = H[gj * W + Math.max(gi - 1, 0)] - H[gj * W + Math.min(gi + 1, M.n)], nz = H[Math.max(gj - 1, 0) * W + gi] - H[Math.min(gj + 1, M.n) * W + gi], l = Math.hypot(nx, 2 * MAP_CELL, nz); n[k] = nx / l; n[k + 1] = 2 * MAP_CELL / l; n[k + 2] = nz / l;
      }
      const pa = new THREE.BufferAttribute(p, 3), na = new THREE.BufferAttribute(n, 3), c = new V3(-M.half + (cx + 0.5) * CHUNK_M, (lo + hi) / 2, -M.half + (cz + 0.5) * CHUNK_M);
      const mk = I => { const g = new THREE.BufferGeometry(); g.setIndex(I); g.setAttribute('position', pa); g.setAttribute('normal', na); g.boundingSphere = new THREE.Sphere(c, Math.hypot(CHUNK_M * 0.71, (hi - lo) / 2 + 5)); const m = new THREE.Mesh(g, mat); m.receiveShadow = m.castShadow = true; root.add(m); return m; };
      const ch = { c, fine: mk(I1), rough: near > 30 ? mk(I4) : null }; if (ch.rough) ch.rough.visible = false; this.chunks.push(ch);
    }
  },
  /* the land past the map: coarse, shaded by the same rules; its woods stand as trees for the first BAND m, then as a raised dark canopy */
  horizon(root) {
    const M = MAP, G = 40, R = Math.ceil(5600 / G) * G, n = 2 * R / G, V = n + 1, p = new Float32Array(V * V * 3), far = new Float32Array(V * V * 3), idx = [], band = M.half + FAR_BAND, h = new Float32Array(V * V);
    for (let j = 0, k = 0; j < V; j++) for (let i = 0; i < V; i++, k++) { const x = -R + i * G, z = -R + j * G; h[k] = M.natural(x, z) + M.knolls(x, z); }
    const at = (i, j) => h[clamp(j, 0, n) * V + clamp(i, 0, n)];
    for (let j = 0, k = 0; j < V; j++) for (let i = 0; i < V; i++, k++) {
      const x = -R + i * G, z = -R + j * G, w = M.woodAt(x, z), r = Math.max(Math.abs(x), Math.abs(z)); let up = 0; for (const [q, m] of [[2, 80], [4, 160]]) up += (h[k] - (at(i + q, j) + at(i - q, j) + at(i, j + q) + at(i, j - q)) / 4) / m;
      p[k * 3] = x; p[k * 3 + 1] = h[k] + (r < M.half + G ? -2.5 : w * 9 * smoothstep(band - 60, band + 60, r)); p[k * 3 + 2] = z; far[k * 3] = w; far[k * 3 + 1] = clamp(0.5 + 3.2 * up, 0, 1); far[k * 3 + 2] = smoothstep(0.48, 0.76, vnoise(x / 230, z / 230, M.s + 26));
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -R + (i + 0.5) * G, z = -R + (j + 0.5) * G; if (Math.max(Math.abs(x), Math.abs(z)) < M.half - G * 1.1) continue; const a = j * V + i; idx.push(a, a + V, a + 1, a + 1, a + V, a + V + 1); }
    const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('far', new THREE.BufferAttribute(far, 3)); g.computeVertexNormals();
    const mat = new THREE.MeshLambertNodeMaterial(); mat.colorNode = this.colour(true); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; root.add(m);
    this.farH = (x, z) => { const u = (x + R) / G, w = (z + R) / G, i = Math.floor(u), j = Math.floor(w), k = j * V + i, f = u - i, e = w - j, y = q => p[q * 3 + 1]; return f + e < 1 ? y(k) + f * (y(k + 1) - y(k)) + e * (y(k + V) - y(k)) : y(k + V + 1) + (1 - f) * (y(k + V) - y(k + V + 1)) + (1 - e) * (y(k + 1) - y(k + V + 1)); };
  },
  /* the woods of the first stretch past the map: bigger, sparser trees of the coarsest kind */
  farWoods(root) {
    const M = MAP, SP = 13.5, E = M.half + FAR_BAND, rng = mulberry32(M.s ^ 0xfa12), Q = 512, B = new Map(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), P = new V3(), S = new V3(), C = new THREE.Color(), geo = [crownGeo(0, 0), firGeo(4, 2)], mats = treeMats();
    for (let z = -E; z < E; z += SP) for (let x = -E; x < E; x += SP) {
      const px = x + rng() * SP, pz = z + rng() * SP, a = rng(), b = rng(), c = rng(); if (Math.max(Math.abs(px), Math.abs(pz)) < M.half + 1 || a > M.woodAt(px, pz) * 0.95) continue;
      const fir = smoothstep(M.up - 0.05, M.up + 0.05, vnoise(px / 260, pz / 260, M.s + 25) * 0.75 + vnoise(px / 60, pz / 60, M.s + 27) * 0.25) > 0.5 ? 1 : 0, k = Math.floor(px / Q) + ',' + Math.floor(pz / Q) + ',' + fir; if (!B.has(k)) B.set(k, []); B.get(k).push(px, pz, b, c);
    }
    for (const [k, t] of B) {
      const fir = +k.split(',')[2], im = new THREE.InstancedMesh(geo[fir], fir ? mats.fir : mats.leaf[1], t.length / 4), tint = fir ? PALETTE.fir : PALETTE.crown;
      for (let i = 0; i < t.length / 4; i++) { const b = t[i * 4 + 2], s = fir ? lerp(2.8, 4.6, b) : lerp(5.2, 8, b); q.setFromAxisAngle(up, b * 40); im.setMatrixAt(i, m4.compose(P.set(t[i * 4], this.farH(t[i * 4], t[i * 4 + 1]) - 1.5, t[i * 4 + 1]), q, S.set(s, s * 0.8, s))); im.setColorAt(i, C.setHex(tint[Math.floor(t[i * 4 + 3] * tint.length)]).multiplyScalar(lerp(0.82, 1.16, b))); }
      im.castShadow = CFG.cam === 'over'; im.receiveShadow = true; im.computeBoundingSphere(); root.add(im); this.farVeg.push(im);
    }
  },
  /* ---- the woods: instanced per 256 m square and kind, three grains of detail ---- */
  woods(root) {
    const kinds = [
      { geo: [cardTree(false), crownGeo(0, 1), crownGeo(0, 0)], size: [3.0, 5.6], tint: PALETTE.crown, leaf: true },
      { geo: [cardTree(true), firGeo(6, 3), firGeo(4, 2)], size: [1.7, 3.3], tint: PALETTE.fir },
      { geo: [cardTree(false, true), crownGeo(3, 1), crownGeo(3, 0)], size: [0.9, 1.9], tint: PALETTE.crown, leaf: true }];
    const nC = Math.ceil(MAP.n / CHUNK_CELLS), B = Array.from({ length: nC * nC * 3 }, () => []), t = MAP.trees, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), S = new V3(), P = new V3(), C = new THREE.Color(), mats = treeMats(), cell = x => clamp(Math.floor((x + MAP.half) / CHUNK_M), 0, nC - 1);
    for (let k = 0; k < t.length; k += 5) B[(cell(t[k + 1]) * nC + cell(t[k])) * 3 + t[k + 2]].push(k);
    for (let b = 0; b < B.length; b++) {
      const list = B[b], K = kinds[b % 3]; if (!list.length) continue; let lo = 1e9, hi = -1e9; const cb = Math.floor(b / 3), cx = -MAP.half + (cb % nC + 0.5) * CHUNK_M, cz = -MAP.half + (Math.floor(cb / nC) + 0.5) * CHUNK_M;
      const lod = K.geo.map((g, L) => { const im = new THREE.InstancedMesh(g, L ? (K.leaf ? mats.leaf[L - 1] : mats.fir) : K.leaf ? mats.card : mats.branch, list.length); im.visible = false; root.add(im); return im; });
      list.forEach((k, i) => {
        const x = t[k], z = t[k + 1], e = t[k + 3], g = t[k + 4], y = groundH(x, z), s = lerp(K.size[0], K.size[1], e); lo = Math.min(lo, y); hi = Math.max(hi, y); q.setFromAxisAngle(up, g * TAU);
        m4.compose(P.set(x, y - 0.15, z), q, S.set(s * lerp(0.9, 1.12, g * 7 % 1), s * lerp(0.88, 1.2, g * 13 % 1), s)); C.setHex(K.tint[Math.floor(g * 977) % K.tint.length]).multiplyScalar(lerp(0.82, 1.16, e * 31 % 1)); for (const im of lod) { im.setMatrixAt(i, m4); im.setColorAt(i, C); }
      });
      const sp = new THREE.Sphere(new V3(cx, (lo + hi) / 2 + 6, cz), Math.hypot(CHUNK_M * 0.71 + 8, (hi - lo) / 2 + 14)); for (const im of lod) { im.boundingSphere = sp; im.castShadow = im.receiveShadow = true; }
      this.veg.push({ c: sp.center, r: CHUNK_M * 0.6, lod, small: b % 3 === 2 });
    }
  },
  /* the detail by how many pixels a metre takes there; H the frame's height in pixels, f = 2·tan(fov / 2) */
  lod(cam, H, f) {
    const k = H / f; for (const c of this.chunks) if (c.rough) { const r = k / Math.max(1, c.c.distanceTo(cam) - 180) < 1.6; c.rough.visible = r; c.fine.visible = !r; }
    for (const v of this.veg) { const px = k / Math.max(1, v.c.distanceTo(cam) - v.r), L = Math.min(v.lod.length - 1, px > 11 ? 0 : px > 3 ? 1 : 2); v.lod.forEach((m, i) => { m.visible = i === L && !(v.small && px < 0.45); }); }
  }
};
function vegOut(pos, nor, col, leaf) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('leaf', new THREE.Float32BufferAttribute(leaf, 1)); return g; }
function vegTrunk(r0, r1, h, sides, k, pos, nor, col, leaf) { const t = new THREE.CylinderGeometry(r0, r1, h, sides, 1, true).toNonIndexed(), p = t.attributes.position, n = t.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i) + h / 2, p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(...k); leaf.push(0); } t.dispose(); }
/* a crown: clumps round a core (det 2), one lumpy ball (1), a few faces (0); v 3: a bush, on the ground. The normals lean to the crown's own round; `leaf` 1 foliage, 0 trunk */
function crownGeo(v, det) {
  const rng = mulberry32(300 + v), pos = [], nor = [], col = [], leaf = [], n = new V3(), r = new V3(), C = new V3(0, 1.25, 0), bush = v === 3, yo = bush ? -0.75 : 0;
  const tall = det < 2 ? 1 : 0.84, blob = (d, cx, cy, cz, R, amp, bend, core) => {
    const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position, P = [], Nn = [], K = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = 1 + gnoise(x * 1.7 + v * 5 + cx * 3 + y, z * 1.7 + y * 2.3 + cz * 3, v * 3 + 1) * amp, X = cx + x * w * R, Y = cy + y * w * R * tall, Z = cz + z * w * R; P.push([X, Y, Z]);
      r.set(X - C.x, (Y - C.y) * 1.2, Z - C.z).normalize(); n.set(x, y * 1.2, z).normalize().lerp(r, bend).normalize(); Nn.push([n.x, n.y, n.z]);
      const deep = clamp(Math.hypot(X - C.x, (Y - C.y) * 1.2, Z - C.z), 0, 1.05) / 1.05; K.push(lerp(0.5, 1.12, clamp((Y - 0.4) / 1.7, 0, 1)) * lerp(0.6, 1, deep * deep));
    }
    const e1 = new V3(), e2 = new V3();
    for (let t = 0; t < p.count; t += 3) {   // faces that look down, or lie inside the core, are never seen
      const [a, b, c] = [P[t], P[t + 1], P[t + 2]], f = e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(e2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
      if (f.y < (det ? -0.97 : -0.6) || (!core && [a, b, c].every(q => Math.hypot(q[0], (q[1] - 1.22) / 0.84, q[2]) < 0.66))) continue;
      for (let i = t; i < t + 3; i++) { pos.push(P[i][0], P[i][1] + yo, P[i][2]); nor.push(...Nn[i]); col.push(K[i], K[i], K[i]); leaf.push(1); }
    }
    g.dispose();
  };
  if (det < 2) blob(det, 0, 1.25, 0, 1.02, det ? 0.2 : 0.1, 0, true);
  else {
    blob(1, 0, 1.22, 0, 0.8, 0.2, 0.3, true); const N = 10, a0 = rng() * TAU;
    for (let i = 0; i < N; i++) { const a = a0 + i / (N - 1) * TAU + (rng() - 0.5) * 0.6, el = i === N - 1 ? 1.45 : lerp(0, 0.85, rng()), D = i === N - 1 ? 0.34 : lerp(0.5, 0.66, rng()), R = lerp(0.36, 0.54, rng()); blob(1, Math.cos(a) * Math.cos(el) * D, 1.25 + Math.sin(el) * D * 0.84, Math.sin(a) * Math.cos(el) * D, R, 0.3, 0.45); }
  }
  if (!bush && det) vegTrunk(0.06, 0.1, 1, det > 1 ? 6 : 3, [0.5, 0.42, 0.36], pos, nor, col, leaf);
  return vegOut(pos, nor, col, leaf);
}
/* a fir: skirts of branches, jagged at the rim, darker inside */
function firGeo(sides, tiers) {
  const rng = mulberry32(40 + sides), pos = [], nor = [], col = [], leaf = [], n = new V3();
  const tri = (...v) => { for (const [p, k] of v) { pos.push(...p); n.set(p[0], 0.55 * Math.hypot(p[0], p[2]) + 0.12, p[2]).normalize(); nor.push(n.x, n.y, n.z); col.push(k, k, k); leaf.push(1); } };
  for (let t = 0; t < tiers; t++) {
    const u = t / tiers, y0 = lerp(0.55, 3.0, u), R = lerp(1.06, 0.4, u), h = lerp(1.75, 1.2, u) * (tiers < 3 ? 1.5 : 1), a0 = rng() * TAU, m = sides * 2, ring = [];
    for (let i = 0; i < m; i++) { const a = a0 + i / m * TAU, r = R * (i % 2 ? 0.74 : 1) * lerp(0.9, 1.1, rng()); ring.push([Math.cos(a) * r, y0 - (i % 2 ? -0.08 : 0.16), Math.sin(a) * r]); }
    for (let i = 0; i < m; i++) tri([[0, y0 + h, 0], 0.74], [ring[(i + 1) % m], i % 2 ? 1.1 : 0.82], [ring[i], i % 2 ? 0.82 : 1.1]);
  }
  if (sides > 4) vegTrunk(0.07, 0.12, 0.9, 5, [0.6, 0.45, 0.35], pos, nor, col, leaf);
  return vegOut(pos, nor, col, leaf);
}
/* a near tree: a dark core and cards of leaves all over it, lit as one round crown; fir: branches in tiers, drooping */
function cardTree(fir, bush) {
  const rng = mulberry32(fir ? 70 : 71), g0 = fir ? null : crownGeo(bush ? 3 : 0, 1), pos = [], nor = [], col = [], leaf = [], uv = [], n = new V3(), U1 = new V3(), V1 = new V3(), c = new V3(), yo = bush ? -0.75 : 0;
  const quad = (o, u, v, N, k0, k1) => { for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { pos.push(o.x + u.x * a + v.x * b, o.y + u.y * a + v.y * b, o.z + u.z * a + v.z * b); nor.push(N.x, N.y, N.z); const k = lerp(k0, k1, b); col.push(k, k, k); leaf.push(1); uv.push((a + 1) / 2, b); } };
  if (fir) {
    const tiers = 8; for (let t = 0; t < tiers; t++) { const u = t / (tiers - 1), y = lerp(0.62, 3.72, u), R = lerp(1.12, 0.3, u ** 0.9), m = Math.round(lerp(10, 6, u)), a0 = rng() * TAU; for (let i = 0; i < m; i++) { const a = a0 + i / m * TAU + (rng() - 0.5) * 0.3, r = R * lerp(0.85, 1.12, rng()); n.set(Math.cos(a), 0.75, Math.sin(a)).normalize(); quad(c.set(0, y + r * 0.2, 0), U1.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(r * 0.6), V1.set(Math.cos(a) * r, -r * 0.42, Math.sin(a) * r), n, 0.5, 1.15); } }
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; quad(c.set(0, 3.3, 0), U1.set(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2), V1.set(0, 1.05, 0), n.set(0, 1, 0), 0.8, 1.1); }
    vegTrunk(0.05, 0.12, 3.2, 5, [0.6, 0.45, 0.35], pos, nor, col, leaf);
  } else {
    const p = g0.attributes.position, q = g0.attributes.normal, f = g0.attributes.leaf; for (let i = 0; i < p.count; i++) { const L = f.getX(i), k = L ? 0.8 : 1; pos.push(p.getX(i) * k, (p.getY(i) - 1.25 - yo) * k + 1.25 + yo, p.getZ(i) * k); nor.push(q.getX(i), q.getY(i), q.getZ(i)); col.push(...(L ? [0.42, 0.42, 0.42] : [0.5, 0.42, 0.36])); leaf.push(0); uv.push(0, 0); }
    const m = bush ? 34 : 62; for (let i = 0; i < m; i++) {   // spread evenly over the ball, pushed in and out
      const y = 1 - 1.72 * (i + 0.5) / m, a = i * 2.39996 + rng() * 0.5, r = Math.sqrt(1 - y * y), D = lerp(0.72, 0.98, rng()), lump = 1 + gnoise(Math.cos(a) * r * 1.5 + 4.2, Math.sin(a) * r * 1.5 + y * 1.3, 8) * 0.42, s = lerp(0.36, 0.52, rng()) * (bush ? 1.15 : 1), roll = rng() * TAU; n.set(Math.cos(a) * r, y, Math.sin(a) * r);
      c.set(n.x * D * lump, 1.25 + n.y * D * 0.92 * lump + yo, n.z * D * lump); U1.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).addScaledVector(n, 1.1).normalize(); V1.crossVectors(U1, Math.abs(U1.y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0)).normalize(); const W = new V3().crossVectors(U1, V1), A = V1.clone().multiplyScalar(Math.cos(roll) * s).addScaledVector(W, Math.sin(roll) * s), B = W.multiplyScalar(Math.cos(roll) * s * 2).addScaledVector(V1, -Math.sin(roll) * s * 2);
      c.addScaledVector(B, -0.5); const k = lerp(0.55, 1.12, clamp(y * 0.5 + 0.55, 0, 1)) * lerp(0.75, 1.05, (D - 0.72) / 0.26); quad(c.clone(), A, B, n.clone().setY(n.y * 0.9 + 0.25).normalize(), k, k);
    }
    g0.dispose();
  }
  while (uv.length < pos.length / 3 * 2) uv.push(0, 0); const g = vegOut(pos, nor, col, leaf); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
function treeMats() {
  const { texture, positionWorld, normalWorld, attribute, vec3, vec4, float, mix, abs, Fn, sin, positionLocal, positionGeometry, uv, normalView, faceDirection, positionView, smoothstep: ss } = THREE.TSL, lf = attribute('leaf', 'float');
  const leafAt = k => Fn(() => { const w = abs(normalWorld).pow(3).toVar(); w.divAssign(w.x.add(w.y).add(w.z)); const p = positionWorld.mul(k); return texture(TEX.leaf, p.zy).mul(w.x).add(texture(TEX.leaf, p.xz).mul(w.y)).add(texture(TEX.leaf, p.xy).mul(w.z)); })();
  const sway = () => { const a = U.T.mul(1.3).add(positionLocal.x.mul(0.11)).add(positionLocal.z.mul(0.07)), k = positionGeometry.y.max(0).mul(0.035); return positionLocal.add(vec3(sin(a).mul(k), 0, sin(a.mul(0.83).add(1)).mul(k))); };
  const make = L => {
    const m = new THREE.MeshLambertNodeMaterial({ vertexColors: true }); if (L) return m;
    const l = leafAt(0.15), v = l.r.mul(0.6).add(l.g.mul(0.4)); m.colorNode = mix(vec3(1), vec3(mix(float(0.2), float(1.5), v)).mul(mix(vec3(1.08, 0.97, 0.86), vec3(0.92, 1.04, 1.04), l.b)), lf); m.positionNode = sway(); return m;
  };
  const card = t => { const m = new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42 }), x = texture(t, uv()), fn = positionView.dFdx().cross(positionView.dFdy()).normalize(), face = ss(0.08, 0.3, abs(fn.dot(positionView.normalize()))); m.colorNode = vec4(mix(vec3(1), vec3(x.r.mul(1.35).add(0.12)), lf), mix(float(1), x.a.mul(face), lf)); m.normalNode = normalView.mul(faceDirection); m.positionNode = sway(); return m; };   // a card is lit by the crown's round whichever side of it is seen, and gone when seen edge-on
  const fir = new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide }); fir.positionNode = sway();
  return { leaf: [make(0), make(1)], fir, card: card(TEX.card), branch: card(TEX.branch) };
}
