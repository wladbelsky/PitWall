'use strict';
/* ===== The broadcast's camera stands (the user, 2026-12-10): scaffold towers with a cameraman at a camera, and cranes whose boom swings a camera over
   the barrier — where the director's posts shoot from (MAP.cams, CAMS.build). The stands are one mesh (KIT); the cameras and the booms are instances
   turned every frame to the car each follows: the director's own when its shot is theirs, else the nearest within 260 m, else the road before them.
   The crane's camera is the director's post too, so a shot from it moves with the boom. The camera the picture is taken from is hidden. ===== */
const TVCAM = {
  list: [], heads: null, booms: null, longs: null, t: 0, linked: false, LB: 6, LL: 17, m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new V3(), one: new V3(1, 1, 1), nil: new V3(1e-4, 1e-4, 1e-4),
  STEEL: 0xb8bec4, DECK: 0x7d8288, TOE: 0xd4a62a, BODY: 0x2b2e33, LENS: 0x1b1d20,
  build(scene) {
    this.list = (MAP.cams || []).filter(c => c.kind >= 0).map(c => ({ c, yaw: c.a, pitch: -0.05, by: c.a, tg: null, post: null })); this.linked = false; if (!this.list.length) return;
    const g = new THREE.Group(); scene.add(g); for (const s of this.list) { KIT.open(); [this.tower, this.crane, this.crane2][s.c.kind].call(this, s.c); const m = KIT.mesh(g, { shadow: !CFG.low || s.c.kind > 0 }); if (m) KIT.lod(m, null, 0.35, 0); }   /* a mesh a stand, culled by itself and gone when small (the review, 2026-12-11: one mesh for the whole lap was drawn in every pass); the low preset: the towers cast no shadow, the cranes do */
    const mk = (geo, n) => { const im = new THREE.InstancedMesh(geo, KIT.mat(), n); im.castShadow = !CFG.low; im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(im); return im; };
    this.heads = mk(this.headGeo(), this.list.length); const nb = this.list.filter(s => s.c.kind === 1).length, nl = this.list.filter(s => s.c.kind === 2).length; this.booms = nb ? mk(this.boomGeo(), nb) : null; for (const s of this.list) if (s.c.kind === 2) s.boom = mk(this.longGeo(s.c.LL || this.LL), 1); this.update(0);   // each long crane its own boom, as long as its place asks
  },
  /* a camera on its pan head, +x forward, the pivot at the origin */
  head(K) {
    K.box(0, -0.16, 0, 0.16, 0.12, 0.16, 0x3a3d42); K.box(-0.02, -0.04, 0, 0.46, 0.3, 0.24, this.BODY); K.box(0.4, 0.0, 0, 0.36, 0.2, 0.18, this.LENS); K.box(0.6, -0.02, 0, 0.05, 0.24, 0.22, 0x111214);
    K.box(-0.12, 0.26, -0.06, 0.2, 0.12, 0.14, this.BODY); K.box(0.12, 0.26, 0.06, 0.16, 0.04, 0.04, 0x55595e); for (const z of [-0.1, 0.1]) K.rod([-0.2, 0.0, z], [-0.72, -0.1, z * 2.6], 0.016, 0.016, 5, 0x55595e);
  },
  headGeo() { KIT.open(); KIT.frame(0, 0, 0, 1, 0, 0, 1); this.head(KIT); return KIT.geo(); },
  /* a crane's boom from its pivot (on the column) to its tip at x = LB, the counterweight 2 m behind */
  boom(K) { K.truss([-2.1, -0.16, 0], [this.LB, -0.16, 0], 0.3, 0.3, 0.55, 0.03, 0x3c4146); K.box(-2.0, -0.55, 0, 0.5, 0.7, 0.42, 0x2c2f33); K.box(-1.5, -0.5, 0, 0.3, 0.6, 0.36, 0x2c2f33); K.box(this.LB + 0.02, -0.4, 0, 0.12, 0.42, 0.12, 0x3c4146); K.box(0, -0.25, 0, 0.36, 0.5, 0.36, 0x3c4146); },
  boomGeo() { KIT.open(); KIT.frame(0, 0, 0, 1, 0, 0, 1); this.boom(KIT); return KIT.geo(); },
  /* the long crane's boom (L, 17–26 m: MAP.crane): a deeper truss, a king post over the pivot and its stays to the tip and the tail, the counterweight 4 m behind */
  long(K, L = this.LL) {
    const S = 0x3c4146; K.truss([-4.3, -0.22, 0], [L, -0.22, 0], 0.44, 0.44, 0.7, 0.04, S); K.box(-4.1, -0.8, 0, 0.8, 1.0, 0.62, 0x2c2f33); K.box(-3.4, -0.72, 0, 0.5, 0.9, 0.56, 0x2c2f33);
    K.box(0, -0.4, 0, 0.6, 0.7, 0.6, S); K.rod([0, 0.2, 0], [0, 2.8, 0], 0.07, 0.05, 6, S); for (const z of [-0.12, 0.12]) { K.rod([0, 2.8, z], [L - 0.3, 0.2, z * 0.3], 0.014, 0.014, 4, 0x8a9096); K.rod([0, 2.8, z], [-4.2, 0.2, z * 0.3], 0.014, 0.014, 4, 0x8a9096); }
    K.box(L + 0.02, -0.55, 0, 0.14, 0.6, 0.14, S);
  },
  longGeo(L) { KIT.open(); KIT.frame(0, 0, 0, 1, 0, 0, 1); this.long(KIT, L); return KIT.geo(); },
  /* a scaffold tower: four standards, ledgers every two metres, braces on its sides, a deck with a rail and toe boards, a ladder behind; on the deck the
     camera's tripod and the cameraman behind it; half of them a canopy. Its frame: u towards the track (c.a), v along it */
  tower(c, rest) {
    const K = KIT, H = c.deck, s = 0.8, S = this.STEEL, legs = [[s, s], [s, -s], [-s, s], [-s, -s]]; K.turn(c.x, c.g, c.z, c.a);
    for (const [u, v] of legs) K.rod([u, -0.5, v], [u, H + 1.1, v], 0.026, 0.026, 6, S);
    const lifts = []; for (let y = 0.15; y < H - 0.3; y += 2) lifts.push(y); lifts.push(H - 0.06);
    for (const y of lifts) for (const [a, b] of [[0, 1], [2, 3], [0, 2], [1, 3]]) K.beam([legs[a][0], y, legs[a][1]], [legs[b][0], y, legs[b][1]], 0.045, S);
    for (let k = 0; k < lifts.length - 1; k++) for (const v of [s, -s]) K.beam([k % 2 ? s : -s, lifts[k], v], [k % 2 ? -s : s, lifts[k + 1], v], 0.04, S);
    K.box(0, H - 0.04, 0, 1.72, 0.06, 1.72, this.DECK); for (const y of [H + 0.5, H + 1.05]) for (const [a, b] of [[0, 1], [0, 2], [1, 3]]) K.beam([legs[a][0], y, legs[a][1]], [legs[b][0], y, legs[b][1]], 0.04, S);
    for (const [u, v, w, d] of [[s, 0, 0.03, 1.6], [0, s, 1.6, 0.03], [0, -s, 1.6, 0.03]]) K.box(u, H + 0.02, v, w, 0.15, d, this.TOE);
    for (const v of [-0.22, 0.22]) K.rod([-s - 0.12, 0, v], [-s - 0.12, H + 1.0, v], 0.02, 0.02, 5, S); for (let y = 0.3; y < H; y += 0.3) K.beam([-s - 0.12, y, -0.22], [-s - 0.12, y, 0.22], 0.025, S);
    for (const [u, v] of [[0.55, 0], [0.05, 0.27], [0.05, -0.27]]) K.rod([u, H, v], [0.25, H + 1.18, 0], 0.014, 0.012, 4, 0x2a2c30);
    if (c.canopy) { for (const [u, v] of legs) K.rod([u * 0.95, H + 1.1, v * 0.95], [u * 0.95, H + 2.4, v * 0.95], 0.02, 0.02, 4, S); K.box(0, H + 2.4, 0, 1.9, 0.05, 1.9, 0xe9ecef, KIND.cloth); }
    K.turn(c.x - Math.cos(c.a) * 0.62, c.g + H, c.z - Math.sin(c.a) * 0.62, c.a + Math.PI / 2); STANDS.person(0, 0, 0, [0x1f2a44, 0x2f3338, 0x8a1c1c, 0x23412e][Math.floor(c.s) % 4], SKIN[Math.floor(c.s / 7) % SKIN.length], true);
    if (rest) { K.turn(c.x + Math.cos(c.a) * 0.25, c.g + H + 1.3, c.z + Math.sin(c.a) * 0.25, c.a); this.head(K); }
  },
  /* a crane: a column on a spider of four legs on wheels behind the barrier, its operator by a monitor */
  crane(c, rest) {
    const K = KIT, S = 0x3c4146; K.turn(c.x, c.g, c.z, c.a);
    for (const [u, v] of [[0.9, 0.9], [0.9, -0.9], [-0.9, 0.9], [-0.9, -0.9]]) { K.beam([0, 0.45, 0], [u, 0.22, v], 0.09, S); K.rod([u, 0.18, v - 0.05], [u, 0.18, v + 0.05], 0.16, 0.16, 8, 0x1d1f22, 0, true); }
    K.rod([0, 0.4, 0], [0, c.hc - 0.35, 0], 0.1, 0.085, 8, S); K.box(0, 0.36, 0, 0.5, 0.18, 0.5, S);
    K.rod([-1.4, 0, 1.2], [-1.4, 1.25, 1.2], 0.025, 0.025, 5, 0x2a2c30); K.box(-1.4, 1.25, 1.2, 0.08, 0.32, 0.42, this.BODY); K.box(-1.36, 1.29, 1.2, 0.02, 0.24, 0.36, 0x3a5a8a, KIND.screen);
    K.turn(c.x - Math.cos(c.a) * 1.9 - Math.sin(c.a) * 1.2, c.g, c.z - Math.sin(c.a) * 1.9 + Math.cos(c.a) * 1.2, c.a + Math.PI / 2); STANDS.person(0, 0, 0, [0x1f2a44, 0x2f3338, 0x23412e][Math.floor(c.s) % 3], SKIN[Math.floor(c.s / 5) % SKIN.length], true);
    if (rest) { const ca = Math.cos(c.a), sa = Math.sin(c.a); KIT.frame(c.x, c.g + c.hc, c.z, ca * Math.cos(c.p), sa * Math.cos(c.p), -sa, ca); this.restBoom(c); }
  },
  /* the long crane: a heavy base with its ballast on four outriggers, a column of 5 m, its operator at a monitor */
  crane2(c, rest) {
    const K = KIT, S = 0x3c4146; K.turn(c.x, c.g, c.z, c.a);
    for (const [u, v] of [[1.8, 1.8], [1.8, -1.8], [-1.8, 1.8], [-1.8, -1.8]]) { K.beam([0, 0.5, 0], [u, 0.3, v], 0.16, S); K.box(u, 0, v, 0.45, 0.1, 0.45, 0x2c2f33); }
    K.box(0, 0.1, 0, 1.8, 0.7, 1.8, 0x2c2f33); K.box(0, 0.8, 0, 1.4, 0.5, 1.4, 0xd4a62a); K.rod([0, 1.3, 0], [0, c.hc - 0.3, 0], 0.24, 0.2, 10, S); for (const [u, v] of [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]]) K.beam([u, 1.3, v], [0, 3.2, 0], 0.06, S);
    K.rod([-3.2, 0, 2.2], [-3.2, 1.25, 2.2], 0.025, 0.025, 5, 0x2a2c30); K.box(-3.2, 1.25, 2.2, 0.08, 0.32, 0.42, this.BODY); K.box(-3.16, 1.29, 2.2, 0.02, 0.24, 0.36, 0x3a5a8a, KIND.screen);
    K.turn(c.x - Math.cos(c.a) * 3.7 - Math.sin(c.a) * 2.2, c.g, c.z - Math.sin(c.a) * 3.7 + Math.cos(c.a) * 2.2, c.a + Math.PI / 2); STANDS.person(0, 0, 0, [0x1f2a44, 0x8a1c1c, 0x23412e][Math.floor(c.s) % 3], SKIN[Math.floor(c.s / 3) % SKIN.length], true);
    if (rest) this.restBoom(c, true);
  },
  /* the showroom's boom, laid in the crane's own frame at its pitch */
  restBoom(c, long) { const K = KIT, keep = K.at, cp = Math.cos(c.p), sp = Math.sin(c.p), ca = Math.cos(c.a), sa = Math.sin(c.a), LB = long ? c.LL || this.LL : this.LB; K.at = (u, h, v) => { const x = u * cp - h * sp, y = u * sp + h * cp; return [c.x + ca * x - sa * v, c.g + c.hc + y, c.z + sa * x + ca * v]; }; (long ? this.long : this.boom).call(this, K, LB); const tx = LB * cp, ty = LB * sp; K.at = keep; K.turn(c.x + ca * tx, c.g + c.hc + ty - (long ? 0.5 : 0.35), c.z + sa * tx, c.a); this.head(K); },
  /* the stand's camera, where its post is (a crane's at the end of its boom) */
  where(s, P) { const c = s.c; if (!c.kind) return P.set(c.x + Math.cos(c.a) * 0.25, c.g + c.deck + 1.3, c.z + Math.sin(c.a) * 0.25); const LB = c.kind === 2 ? c.LL || this.LL : this.LB, r = LB * Math.cos(c.p); return P.set(c.x + Math.cos(s.by) * r, c.g + c.hc + LB * Math.sin(c.p) - (c.kind === 2 ? 0.5 : 0.35), c.z + Math.sin(s.by) * r); },
  update(dt) {
    if (!this.list.length || !this.heads) return; const R = typeof ACTION !== 'undefined' && ACTION.R, S = typeof CAMS !== 'undefined' && CFG.cam === 'tv' ? CAMS.shot : null, L = typeof CARS !== 'undefined' ? CARS.list : [], P = this.p;
    if (!this.linked && typeof CAMS !== 'undefined' && CAMS.posts.length) { this.linked = true; for (const p of CAMS.posts) if (p.stand) { const s = this.list.find(q => q.c === p.stand); if (s) s.post = p; } }
    const pick = (this.t -= dt) <= 0; if (pick) this.t = 0.3; let b = 0;
    this.list.forEach((s, k) => {
      const c = s.c, live = S && S.k === 'post' && s.post && S.post === s.post, cam = this.where(s, P); let tg = live ? S.v : null;
      if (!live && pick) { let best = 260 * 260; s.tg = null; for (const v of L) { if (!v.c || v.gone || v.x === undefined) continue; const d = (v.x - cam.x) ** 2 + (v.z - cam.z) ** 2; if (d < best) { best = d; s.tg = v; } } }
      if (!tg) tg = s.tg && !s.tg.gone ? s.tg : null;
      const yd = tg ? Math.atan2(tg.z - cam.z, tg.x - cam.x) : c.a + 0.5 * c.sg, pd = tg ? Math.atan2((tg.y || cam.y - 3) + 0.6 - cam.y, Math.max(2, Math.hypot(tg.x - cam.x, tg.z - cam.z))) : -0.08, f = Math.min(1, dt * 5);
      if (c.kind) { const lim = c.kind === 2 ? 0.45 : 0.75, w = c.kind === 2 ? 0.3 : 0.6, want = c.a + clamp(angleWrap(yd - c.a), -lim, lim); s.by += clamp(angleWrap(want - s.by) * Math.min(1, dt * 1.5), -w * dt, w * dt); this.where(s, cam); if (s.post) { s.post.x = cam.x; s.post.y = cam.y; s.post.z = cam.z; } }
      s.yaw += clamp(angleWrap(yd - s.yaw) * f, -3 * dt, 3 * dt); s.pitch += (pd - s.pitch) * f;
      this.e.set(0, -s.yaw, s.pitch, 'YZX'); this.heads.setMatrixAt(k, this.m.compose(cam, this.q.setFromEuler(this.e), live ? this.nil : this.one));
      if (c.kind) { this.e.set(0, -s.by, c.p, 'YZX'); P.set(c.x, c.g + c.hc, c.z); this.m.compose(P, this.q.setFromEuler(this.e), this.one); if (s.boom) { s.boom.setMatrixAt(0, this.m); s.boom.instanceMatrix.needsUpdate = true; } else this.booms.setMatrixAt(b++, this.m); }
    });
    this.heads.instanceMatrix.needsUpdate = true; if (this.booms) this.booms.instanceMatrix.needsUpdate = true;
  },
  /* the showroom: a tower or a crane alone */
  show(g, kind) {
    const c = [{ kind: 0, x: 0, g: 0, z: 0, a: 0, s: SSEED, deck: 2.5 + (SSEED % 4), canopy: SSEED % 2 === 1 }, { kind: 1, x: 0, g: 0, z: 0, a: 0, s: SSEED, hc: 2.8, p: 0.25 }, { kind: 2, x: 0, g: 0, z: 0, a: 0, s: SSEED, hc: 5, p: 0.26, LL: 17 + SSEED % 4 * 3 }][kind];
    KIT.open(); [this.tower, this.crane, this.crane2][kind].call(this, c, true); KIT.mesh(g);
  }
};
