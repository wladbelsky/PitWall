'use strict';
/* ===== The marshals at their posts, and their flags (the user, 2026-12-07, before the release) =====
   Two at every post with a shelter (MAP.posts, kind 0 and 1: before it, on the ground by the barrier) and one on the starter's platform over the
   pit wall (PITS.line); a post of kind 0 or 2 has a light panel. What each post shows is decided four times a second from the race (think), and
   its marshals and its panel show it:
   - a local yellow: waved at the post before an incident (a car sliding, coming back to the road, stopped by it; a part lying on it) and
     held still at the post before that one;
   - a full-course yellow: both marshals of every post wave yellow; the safety car (and its last lap): one waves yellow, the other holds
     the SC board;
   - blue: the second marshal of the post just ahead of a car about to be lapped (`c.blue`, set by RACE when it makes room);
   - green: every post for GREEN s after a restart (the end of a full-course yellow, the safety car in);
   - at the line: the chequered flag from the leader's flag to the end, green at a rolling start's green and at a restart, the SC board.
   A post's light panel says the same: yellow (flashing), blue, green.
   One model: a person (STANDS.person), a flag on a stick in the right hand, a board before the chest. The arms, the stick, the cloth and the
   board are marked (limb) and moved in the vertex shader by each one's `wave` (pose, flag, how far into it, phase): an arm turns about its
   shoulder, forward (about x) then out and up (about z); the cloth is laid along the stick from `fl` and ripples. Instancing is done before
   positionNode (as CREW): what moves is worked out in the figure's frame and turned to the world's by the heading (`head`). */
const MARSH = {
  S: [0.2, 1.28, 0],
  H: [0.24, 0.98, -0.06],
  C: [0, 1.52, -0.46],
  BW: 0.4,
  BH: 0.3,
  GREEN: 6, // the right shoulder and hand, the board's middle and half sizes (the figure looks along -z, x to its right)
  FLAG: [0, 0xffc81a, 0x1f5fe0, 0x1fa84a, 0], // none, yellow, blue, green, chequered (drawn by the cloth's coordinates)
  list: [],
  posts: [],
  line: null,
  mesh: null,
  lamp: null,
  R: null,
  fl: '',
  greenT: -1,
  lineT: -1,
  thinkT: 0,
  /* the stick's way out of the hand (d), the cloth's way off the stick (e, in the body's plane) and its face (n) */
  frame() {
    if (this.d) return;
    const S = this.S,
      H = this.H,
      d = H.map((h, i) => h - S[i]),
      l = Math.hypot(...d);
    this.d = d.map(x => x / l);
    const D = this.d,
      e = [1 - D[0] * D[0], -D[0] * D[1], -D[0] * D[2]],
      m = Math.hypot(...e);
    this.e = e.map(x => x / m);
    const E = this.e;
    this.n = [D[1] * E[2] - D[2] * E[1], D[2] * E[0] - D[0] * E[2], D[0] * E[1] - D[1] * E[0]];
  },
  /* the figure, its stick, cloth and board; limb: 0 the body, 1 the left arm, 2 the right, 3 the stick, 4 the cloth, 5 the board; fl: the cloth's
     place along the stick from the hand and off it, the board's as it is read (its back: -1) */
  geo() {
    this.frame();
    const K = KIT,
      H = this.H,
      D = this.d,
      E = this.e,
      N = this.n;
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
      STANDS.person(0, 0, 0, 0xff7a1a, 0xffffff, true, 0xe4e6e8);
      K.rod(
        H.map((h, i) => h - D[i] * 0.05),
        H.map((h, i) => h + D[i] * 0.92),
        0.016,
        0.012,
        5,
        0xe8e8e8
      );
    } finally {
      K.rod = rod;
    }
    const b = K.b,
      n0 = b.pos.length / 3,
      F = [],
      quad = (P, f, nor) => {
        for (const k of [0, 1, 2, 0, 2, 3]) {
          b.pos.push(...P[k]);
          b.nor.push(...nor);
          b.col.push(1, 1, 1);
          b.kit.push(0, 0, 0, 0);
          F.push(...f[k]);
        }
      };
    const A = [0.26, 0.9],
      B = 0.78,
      na = 5,
      nb = 7,
      at = (a, c) => H.map((h, i) => h + D[i] * a + E[i] * c);
    for (let i = 0; i < na; i++)
      for (let j = 0; j < nb; j++) {
        const a0 = lerp(A[0], A[1], i / na),
          a1 = lerp(A[0], A[1], (i + 1) / na),
          c0 = (B * j) / nb,
          c1 = (B * (j + 1)) / nb;
        quad(
          [at(a0, c0), at(a1, c0), at(a1, c1), at(a0, c1)],
          [
            [a0, c0],
            [a1, c0],
            [a1, c1],
            [a0, c1],
          ],
          N
        );
      }
    const n1 = b.pos.length / 3,
      C = this.C,
      w = this.BW,
      h = this.BH;
    quad(
      [
        [C[0] + w, C[1] - h, C[2] - 0.01],
        [C[0] - w, C[1] - h, C[2] - 0.01],
        [C[0] - w, C[1] + h, C[2] - 0.01],
        [C[0] + w, C[1] + h, C[2] - 0.01],
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      [0, 0, -1]
    ); // read from ahead: the figure's right is the reader's left
    quad(
      [
        [C[0] - w, C[1] - h, C[2] + 0.01],
        [C[0] + w, C[1] - h, C[2] + 0.01],
        [C[0] + w, C[1] + h, C[2] + 0.01],
        [C[0] - w, C[1] + h, C[2] + 0.01],
      ],
      [
        [-1, -1],
        [-1, -1],
        [-1, -1],
        [-1, -1],
      ],
      [0, 0, 1]
    );
    const g = K.geo(),
      cnt = g.attributes.position.count,
      L = new Float32Array(cnt * 3); // the limb and the cloth's place (or the board's uv) in one attribute: WebGPU takes 8 vertex buffers at the most, and with them apart
    // the marshals had 9 (the user's console, 2026-12-08: the pipeline failed, its shadow too)
    for (const [k, v] of [
      [4, 1],
      [5, 2],
      [6, 3],
    ])
      for (let i = rods[k][0]; i < rods[k][1]; i++) L[i * 3] = v;
    for (let i = n0; i < cnt; i++) {
      L[i * 3] = i < n1 ? 4 : 5;
      L[i * 3 + 1] = F[(i - n0) * 2];
      L[i * 3 + 2] = F[(i - n0) * 2 + 1];
    }
    g.setAttribute('limb', new THREE.Float32BufferAttribute(L, 3));
    return g;
  },
  mat() {
    if (this.m) return this.m;
    this.frame();
    const {
        attribute,
        vec2,
        vec3,
        float,
        step,
        mix,
        max,
        sin,
        cos,
        floor,
        fract,
        positionLocal,
        positionGeometry,
        texture,
        smoothstep: ss,
      } = THREE.TSL,
      m = (this.m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }));
    const W = attribute('wave', 'vec4'),
      Hd = attribute('head', 'vec2'),
      LF = attribute('limb', 'vec3'),
      Lb = LF.x,
      F = LF.yz,
      p = positionGeometry,
      is = (x, n) => step(n - 0.5, x).mul(step(x, n + 0.5)),
      V = a => vec3(a[0], a[1], a[2]);
    const kind = W.y,
      b = W.z,
      ph = W.w,
      wv = is(W.x, 1),
      hold = is(W.x, 2),
      brd = is(W.x, 3),
      t = U.T.mul(7.2).add(ph),
      sw = sin(t);
    // the right arm: waving, over the head from the right to the left and back, leaning to the track; held out still, up and to the side, the
    // cloth hanging from the stick (above the barrier, facing the track); both arms up to the board at the head's height
    const aR = wv.mul(0.3).add(hold.mul(0.6)).add(brd.mul(1.5)).mul(b),
      tR = wv.mul(sw.mul(0.6).add(2.55)).add(hold.mul(2.1)).add(brd.mul(-0.3)).mul(b);
    const aL = wv.mul(0.08).add(brd.mul(1.5)).mul(b),
      tL = wv.mul(0.1).add(hold.mul(0.06)).add(brd.mul(-0.3)).mul(b);
    const rot = (q, a, r) => {
      const ca = cos(a),
        sa = sin(a),
        cr = cos(r),
        sr = sin(r),
        y1 = q.y.mul(ca).sub(q.z.mul(sa)),
        z1 = q.y.mul(sa).add(q.z.mul(ca));
      return vec3(q.x.mul(cr).sub(y1.mul(sr)), q.x.mul(sr).add(y1.mul(cr)), z1);
    };
    const S = V(this.S),
      H = V(this.H),
      d = V(this.d),
      e = V(this.e),
      n = V(this.n),
      vis = step(0.5, kind).mul(ss(0.2, 0.5, b));
    // the cloth: off the stick in the body's plane, swung about the stick as the arm swings (held still, turned to hang from it), rippling towards its free edge
    const be = hold.mul(3.55).add(wv.mul(cos(t).mul(0.45))),
      eb = e.mul(cos(be)).add(n.mul(sin(be))),
      nb = n.mul(cos(be)).sub(e.mul(sin(be))),
      rip = F.y.mul(
        sin(U.T.mul(13).sub(F.y.mul(10)).add(F.x.mul(4)).add(ph))
          .mul(0.05)
          .add(sin(U.T.mul(21).add(F.x.mul(9)).add(ph.mul(2))).mul(0.02))
      );
    const cl = H.add(d.mul(F.x)).add(eb.mul(F.y)).add(nb.mul(rip)),
      grip = H.add(mix(p, cl, is(Lb, 4)).sub(H).mul(vis)); // the stick and the cloth from the hand: nothing when no flag is out
    const right = S.add(rot(mix(p, grip, max(is(Lb, 3), is(Lb, 4))).sub(S), aR, tR)),
      SL = vec3(-this.S[0], this.S[1], this.S[2]),
      ql = p.sub(SL),
      lm = rot(vec3(ql.x.negate(), ql.y, ql.z), aL, tL),
      left = SL.add(vec3(lm.x.negate(), lm.y, lm.z));
    const C = V(this.C),
      board = C.add(p.sub(C).mul(brd.mul(ss(0.3, 0.8, b)))),
      np = mix(mix(mix(p, right, max(is(Lb, 2), max(is(Lb, 3), is(Lb, 4)))), left, is(Lb, 1)), board, is(Lb, 5)),
      dv = np.sub(p);
    m.positionNode = positionLocal.add(
      vec3(dv.x.mul(Hd.x).add(dv.z.mul(Hd.y)), dv.y, dv.z.mul(Hd.x).sub(dv.x.mul(Hd.y)))
    );
    // colours: the flag by its kind (chequered by the cloth's place), the board the atlas's SC, skin per person
    const lin = h => {
        const c = new THREE.Color(h);
        return vec3(c.r, c.g, c.b);
      },
      K = attribute('kit', 'vec4'),
      cloth = is(Lb, 4),
      bl = is(Lb, 5),
      chq = fract(
        floor(F.x.mul(9.6))
          .add(floor(F.y.mul(9.6)))
          .mul(0.5)
      ).mul(2);
    const flag = mix(
      mix(mix(lin(this.FLAG[1]), lin(this.FLAG[2]), is(kind, 2)), lin(this.FLAG[3]), is(kind, 3)),
      mix(lin(0x101114), lin(0xf4f6f8), chq),
      is(kind, 4)
    );
    const c = KIT.MARK.SC,
      u0 = (c % 16) / 16 + 0.002,
      u1 = ((c % 16) + 1) / 16 - 0.002,
      v0 = KIT.cellV(c)[0] + 0.002,
      v1 = KIT.cellV(c)[1] - 0.002,
      sc = texture(KIT.atlas(), vec2(mix(float(u0), float(u1), F.x), mix(float(v0), float(v1), F.y))).rgb,
      face = mix(lin(0xe4e6e8), sc, step(0, F.x));
    const col = mix(
      mix(attribute('color', 'vec3').mul(mix(vec3(1), attribute('skin', 'vec3'), is(K.z, KIND.room))), flag, cloth),
      face,
      bl
    );
    m.colorNode = col;
    m.emissiveNode = col.mul(cloth.add(bl).mul(0.22)); // a flag is seen whichever way the sun lights it
    return m;
  },
  /* an instanced crowd of them: at (x, y, z), heading h (the figure looks along h's -z); m.p, m.k the pose and flag shown, m.b how far into it */
  make(root, list) {
    const n = Math.max(2, list.length),
      g = this.geo(),
      A = name => {
        const a = new THREE.InstancedBufferAttribute(
          new Float32Array(n * { wave: 4, head: 2, skin: 3 }[name]),
          { wave: 4, head: 2, skin: 3 }[name]
        );
        g.setAttribute(name, a);
        return a;
      },
      Wv = A('wave'),
      Hd = A('head'),
      Sk = A('skin');
    Wv.setUsage(THREE.DynamicDrawUsage);
    const im = new THREE.InstancedMesh(g, this.mat(), n),
      M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new V3(0, 1, 0),
      P = new V3(),
      one = new V3(1, 1, 1),
      C = new THREE.Color();
    list.forEach((m, i) => {
      q.setFromAxisAngle(up, m.h);
      im.setMatrixAt(i, M.compose(P.set(m.x, m.y, m.z), q, one));
      Hd.setXY(i, Math.cos(m.h), Math.sin(m.h));
      C.setHex(m.skin);
      Sk.setXYZ(i, C.r, C.g, C.b);
      Wv.setXYZW(i, m.p, m.k, m.b, m.ph);
    });
    im.count = list.length;
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    root.add(im);
    this.mesh = im;
    this.list = list;
    return im;
  },
  /* the posts' light panels: one a post that has one (FENCES.lampAt), lit as the post shows (`lit`: colour, flashing) — hung over the run-off, 1 m,
     seen from both ways along the track; on its pole, 0.84 m before its dark box, facing the track */
  lamps(root, posts) {
    const { attribute, vec3, float, mix, step, sin } = THREE.TSL,
      n = Math.max(1, posts.length),
      g = new THREE.PlaneGeometry(0.84, 0.84),
      L = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    L.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('lit', L);
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }),
      lit = attribute('lit', 'vec4'),
      on = step(0.01, lit.x.add(lit.y).add(lit.z)),
      blink = mix(float(1), step(0, sin(U.T.mul(8.5))), lit.w);
    m.colorNode = mix(vec3(0.008, 0.02, 0.01), lit.xyz.mul(3.2), on.mul(blink));
    const im = new THREE.InstancedMesh(g, m, n),
      M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new V3(0, 1, 0),
      P = new V3(),
      one = new V3(1, 1, 1),
      big = new V3(1, 1, 1).multiplyScalar(1 / 0.84);
    posts.forEach((p, i) => {
      const c = Math.cos(p.a),
        s = Math.sin(p.a),
        [u, v, y, hung] = FENCES.lampAt(p);
      q.setFromAxisAngle(up, hung ? Math.atan2(-s, c) : Math.atan2(c, s));
      im.setMatrixAt(i, M.compose(P.set(p.x + c * u - s * v, p.y + y, p.z + s * u + c * v), q, hung ? big : one));
    });
    im.count = posts.length;
    im.frustumCulled = false;
    root.add(im);
    this.lamp = im;
    return im;
  },
  /* a marshal by a post (FENCES.post's frame: u towards the track, v across), looking at the track: on the ground before it, between it and the
     barrier — a flag waved over the head went through the post's roof */
  at(p, u, v, rng, role) {
    const c = Math.cos(p.a),
      s = Math.sin(p.a);
    return {
      x: p.x + c * u - s * v,
      y: p.y,
      z: p.z + s * u + c * v,
      h: Math.atan2(-c, -s),
      skin: SKIN[Math.floor(rng() * SKIN.length)],
      ph: rng() * 6.28,
      p: 0,
      k: 0,
      b: 0,
      tp: 0,
      tk: 0,
      role,
    };
  },
  build(scene) {
    const T = ACTION.R.T,
      rng = mulberry32(T.seed ^ 0x3a51),
      list = [];
    this.R = null;
    this.fl = '';
    this.greenT = this.lineT = -1;
    // every post's state (y: 0, 1 a yellow waved, 2 held; blue; green), shown by its marshals (none at a post of a panel alone) and its panel (none at one of flags only)
    this.posts = MAP.posts
      .map(p => ({ p, s: (((p.i % T.N) + T.N) % T.N) * T.ds, m: null, lamp: -1, y: 0, bl: false, gr: false }))
      .sort((a, b) => a.s - b.s);
    const lit = [];
    for (const q of this.posts) {
      if (q.p.kind !== 2) {
        q.m = [this.at(q.p, 1.55, 0.55, rng, 0), this.at(q.p, 1.55, -0.55, rng, 1)];
        list.push(...q.m);
      }
      if (q.p.kind !== 1) {
        q.lamp = lit.length;
        lit.push(q.p);
      }
    }
    const l = PITS.line;
    this.line = l
      ? {
          x: l.x,
          y: l.y,
          z: l.z,
          h: l.h,
          skin: SKIN[Math.floor(rng() * SKIN.length)],
          ph: rng() * 6.28,
          p: 0,
          k: 0,
          b: 0,
          tp: 0,
          tk: 0,
          role: 2,
        }
      : null;
    if (this.line) list.push(this.line);
    this.make(scene, list);
    this.lamps(scene, lit);
  },
  want(m, p, k) {
    m.tp = p;
    m.tk = k;
  },
  /* the post at or before s (an incident's), and the one just after it (a car to be lapped sees it before it gets there); -1: none near */
  before(s) {
    const P = this.posts,
      n = P.length,
      L = this.R.T.L;
    let k = -1;
    for (let i = 0; i < n; i++) if (P[i].s <= s) k = i;
    if (k < 0) k = n - 1;
    return n && (((s - P[k].s) % L) + L) % L < 500 ? k : -1;
  },
  after(s) {
    const P = this.posts,
      n = P.length,
      L = this.R.T.L;
    let k = -1;
    for (let i = n - 1; i >= 0; i--) if (P[i].s > s + 8) k = i;
    if (k < 0) k = 0;
    return n && (((P[k].s - s) % L) + L) % L < 320 ? k : -1;
  },
  // `at`: how far past the post waving its yellow the incident is (the HUD's map draws the stretch)
  yellow(s) {
    const P = this.posts,
      n = P.length,
      k = this.before(s),
      L = this.R.T.L;
    if (k < 0) return;
    P[k].y = 1;
    P[k].at = Math.max(P[k].at || 0, (((s - P[k].s) % L) + L) % L);
    const q = P[(k - 1 + n) % n];
    if (q.y !== 1) q.y = 2;
  },
  /* what every one of them should show now */
  think(R) {
    const T = R.T,
      fl = R.flag,
      P = this.posts;
    if (R !== this.R) {
      this.R = R;
      this.fl = fl;
      this.greenT = this.lineT = -1;
    }
    if (fl !== this.fl) {
      const was = this.fl;
      this.fl = fl;
      if (fl === 'green' && (was === 'sc' || was === 'in' || was === 'fcy'))
        this.greenT = this.lineT = R.t + this.GREEN;
      else if (fl === 'green' && was === 'grid' && R.rolling) this.lineT = R.t + this.GREEN;
    }
    const sc = fl === 'sc' || fl === 'in',
      all = sc || fl === 'fcy';
    for (const q of P) {
      q.y = all ? 1 : 0;
      q.at = 0;
      q.bl = q.gr = false;
    }
    if (!all && fl !== 'grid' && fl !== 'end' && P.length) {
      for (const c of R.cars)
        if (
          (c.mode === 'free' || c.mode === 'back' || c.mode === 'out' || c.mode === 'esc') &&
          (c.mode === 'esc' || Math.abs(c.o) < T.w[c.k] / 2 + 15)
        )
          this.yellow(c.s); // a car down an escape road too (the review: the radio said it, the post showed nothing)
      for (const d of R.deb) if (Math.abs(d.o) < T.w[d.k] / 2 + RACE.REACH) this.yellow(d.k * T.ds);
      for (const c of R.cars)
        if (c.mode === 'race' && c.blue !== undefined && R.t - c.blue < 1.5 && R.t >= c.blue) {
          const k = this.after(c.s);
          if (k >= 0) P[k].bl = true;
        }
      if (R.t < this.greenT) for (const q of P) q.gr = !q.y;
    }
    // the marshals: the first the yellow (waved or held) or the green; the second the board under the safety car, yellow under a full-course yellow, else blue
    for (const q of P) {
      if (!q.m) continue;
      const [a, b] = q.m;
      if (q.y) this.want(a, q.y, 1);
      else if (q.gr) this.want(a, 1, 3);
      else this.want(a, 0, 0);
      if (sc) this.want(b, 3, 0);
      else if (all) this.want(b, 1, 1);
      else if (q.bl) this.want(b, 1, 2);
      else this.want(b, 0, 0);
    }
    const l = this.line;
    if (l) {
      if (fl === 'end') this.want(l, 1, 4);
      else if (sc) this.want(l, 3, 0);
      else if (R.t < this.lineT) this.want(l, 1, 3);
      else this.want(l, 0, 0);
    }
    // the light panels: yellow flashing, blue, green
    const A = this.lamp && this.lamp.geometry.attributes.lit;
    if (!A) return;
    let ch = false;
    const C = this._c || (this._c = new THREE.Color());
    for (const q of P) {
      if (q.lamp < 0) continue;
      const i = q.lamp,
        c = q.y ? this.FLAG[1] : q.bl ? this.FLAG[2] : q.gr ? this.FLAG[3] : 0;
      if (c) C.setHex(c);
      else C.setRGB(0, 0, 0);
      const w = q.y ? 1 : 0;
      if (A.getX(i) !== C.r || A.getY(i) !== C.g || A.getZ(i) !== C.b || A.getW(i) !== w) {
        A.setXYZW(i, C.r, C.g, C.b, w);
        ch = true;
      }
    }
    if (ch) A.needsUpdate = true;
  },
  /* a pose is let down before another is taken up: the arm comes down, the flag is changed, the arm goes up */
  blend(m, dt) {
    if (m.p !== m.tp || m.k !== m.tk) {
      if (m.p === 0 || m.b <= 0) {
        m.p = m.tp;
        m.k = m.tk;
        m.b = 0;
      } else m.b = Math.max(0, m.b - dt * 3.2);
    } else if (m.p) m.b = Math.min(1, m.b + dt * 2.4);
  },
  update(dt) {
    const R = ACTION.R;
    if (!this.mesh || !R || !this.list.length) return;
    if ((this.thinkT -= dt) <= 0 || R !== this.R) {
      this.thinkT = 0.25;
      this.think(R);
    }
    const A = this.mesh.geometry.attributes.wave;
    let ch = false;
    this.list.forEach((m, i) => {
      const p = m.p,
        k = m.k,
        b = m.b;
      this.blend(m, dt);
      if (m.p !== p || m.k !== k || m.b !== b) {
        A.setXYZW(i, m.p, m.k, m.b, m.ph);
        ch = true;
      }
    });
    if (ch) A.needsUpdate = true;
  },
  /* the showroom: a post with its two (yellow waved, the SC board) and four beside it — blue, green, the chequered flag, a yellow held out; a post of a panel alone */
  show(g) {
    const p2 = { x: 0, y: 0, z: 4.5, a: 0, no: 8, kind: 2 };
    KIT.open();
    KIT.frame(0, 0, 0, 1, 0, 0, 1);
    FENCES.post({ x: 0, y: 0, z: 0, a: 0, no: 7 });
    FENCES.post(p2);
    KIT.mesh(g);
    const r = mulberry32(5),
      p = { x: 0, y: 0, z: 0, a: 0 },
      L = [this.at(p, 1.55, 0.55, r, 0), this.at(p, 1.55, -0.55, r, 1)];
    [
      [1, 2],
      [1, 3],
      [1, 4],
      [2, 1],
    ].forEach(([q, k], i) => L.push(Object.assign(this.at(p, 1.55, -2.2 - i * 1.4, r, 0), { p: q, k, b: 1 })));
    Object.assign(L[0], { p: 1, k: 1, b: 1 });
    Object.assign(L[1], { p: 3, k: 0, b: 1 });
    this.make(g, L);
    this.lamps(g, [p, p2]);
    const A = this.lamp.geometry.attributes.lit,
      C = new THREE.Color(this.FLAG[1]);
    A.setXYZW(0, C.r, C.g, C.b, 1);
    A.setXYZW(1, C.r, C.g, C.b, 0);
  },
};
