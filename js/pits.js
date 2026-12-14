'use strict';
/* ===== The pits drawn: the lane, the pit wall, the garages, race control, the gantry over the start, the paddock =====
   All in the track's own frame (PITS.along): u metres from the start line, v metres out from the track's edge on the pits' side,
   h over the road there — so the building follows the straight, its bends and its slope. Numbers: PIT, T.pit (js/trackgen.js).   */
const TEAMS_HUE = [
  0xc8201c, 0x1f5fb8, 0xf0b21a, 0x17191d, 0x1d7a48, 0xf4f6f8, 0xff7a1a, 0x7a1fd0, 0x2f9be0, 0x8a8f96, 0x6a1f3c,
  0x7fb02a, 0x123a5e, 0xd83a7a, 0x52c0b0,
];
const PITS = {
  shut: [],
  busy: new Set(),
  extra: null,
  spot: null,
  root: null,
  tvG: new Map(),
  line: null, // which garages are shut and which are teams' (a garage built alone, as the showroom does, has its lists too)
  along(T, side) {
    const N = T.N;
    KIT.at = (u, h, v) => {
      const f = (((u / T.ds) % N) + N) % N,
        i = Math.floor(f) % N,
        j = (i + 1) % N,
        t = f - Math.floor(f),
        o = side * (lerp(T.w[i], T.w[j], t) / 2 + v);
      return [
        lerp(T.x[i], T.x[j], t) - lerp(T.tz[i], T.tz[j], t) * o,
        lerp(MAP.road(T, i, o), MAP.road(T, j, o), t) + h,
        lerp(T.z[i], T.z[j], t) + lerp(T.tx[i], T.tx[j], t) * o,
      ];
    };
  },
  /* a thing with a frame of its own, stood at u v and turned by a */
  put(u, h, v, a, f) {
    const p = KIT.at,
      c = Math.cos(a),
      s = Math.sin(a);
    KIT.at = (x, y, z) => p(u + x * c - z * s, h + y, v + x * s + z * c);
    f();
    KIT.at = p;
  },
  build(scene, T) {
    const P = T.pit,
      rng = mulberry32(T.seed ^ 0x9175),
      g = (this.root = new THREE.Group());
    scene.add(g);
    this.slab(g, T);
    this.extra = null;
    this.spot = null;
    this.shut = [];
    this.tvG = new Map();
    const S = (this.look = {
      wall: [0xe9e6de, 0xd8d4ca, 0xc9ccd0, 0xb8a890][Math.floor(rng() * 4)],
      mark: TEAMS_HUE[Math.floor(rng() * 5)],
      two: rng() < 0.82,
      roof: Math.floor(rng() * 3),
      hue: Math.floor(rng() * 15),
    });
    /* a team's garage is never shut (the user saw a crew walk out through the shutter: they wait inside); the draws stay as they were */
    const nt = Math.ceil((CFG.cars || 0) / 2),
      busy = (this.busy = new Set());
    for (let k = 0; k < nt; k++) busy.add(RACE.bay(P, k, nt));
    this.along(T, P.side);
    KIT.open();
    const dp = Math.min(PIT.deep, P.D - 18.5);
    for (let i = 0; i < P.n; i++) this.garage(P.s0 + i * PIT.box, i, dp, S, rng, i === P.n - 1, busy.has(i));
    this.roof(P, dp, S);
    KIT.mesh(g);
    KIT.open();
    this.tower(P, dp, S, P.s1 + 6.4 < P.a1 - P.t * 0.4 ? P.s1 + 5.6 : P.s0 - 5.6);
    this.wall(T, P, S, rng);
    KIT.mesh(g);
    this.signs(g, T);
    KIT.open();
    this.netting(P);
    KIT.mesh(g, { mat: KIT.net(), shadow: false });
    if (P.D > 46 && !MAP.hq.length) {
      KIT.open();
      this.paddock(P, dp, rng);
      KIT.mesh(g);
    }
    KIT.open();
    this.gantry(T, P, S, rng);
    KIT.mesh(g);
  },
  /* the asphalt from the track's edge to the back of the paddock */
  slab(root, T) {
    const P = T.pit,
      C = [-0.4, 0, 1.6, PIT.wall, 5, 7, 9, 11, 13.5, 16, PIT.front, 24, 31, 38, 45, 52],
      pos = [],
      nor = [],
      pit = [],
      idx = [],
      st = 3,
      n = Math.ceil((P.a1 - P.a0) / st),
      W = C.length + 1;
    this.along(T, P.side);
    for (let j = 0; j <= n; j++) {
      const s = lerp(P.a0, P.a1, j / n),
        out = TRACKGEN.pitOut(T, s),
        lane = TRACKGEN.pitLane(T, s);
      for (let c = 0; c < W; c++) {
        const e = c === W - 1,
          v = e ? out + 0.5 : Math.min(C[c], out);
        pos.push(...KIT.at(s, e ? -0.5 : 0.014, out < 0.3 && !e ? Math.min(v, -0.1) : v));
        nor.push(0, 1, 0);
        pit.push(v, s, lane, out);
      }
      if (j)
        for (let c = 0; c < W - 1; c++) {
          const a = (j - 1) * W + c,
            b = a + W;
          if (P.side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b);
          else idx.push(a, b, a + 1, a + 1, b, b + 1);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('pit', new THREE.Float32BufferAttribute(pit, 4));
    g.setIndex(idx);
    const {
        Fn,
        attribute,
        texture,
        positionWorld,
        vec2,
        vec3,
        float,
        mix,
        abs,
        fract,
        floor,
        step,
        smoothstep: ss,
      } = THREE.TSL,
      a = attribute('pit', 'vec4'),
      v = a.x,
      s = a.y,
      d = v.sub(a.z),
      one = x => float(1).sub(x),
      m = new THREE.MeshStandardNodeMaterial({
        metalness: 0,
        roughness: 0.93,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -8,
      }),
      L = (x, w) => aaLine(x, w),
      inS = (a0, b0) => step(a0, s).mul(step(s, b0));
    m.colorNode = Fn(() => {
      // the track's own asphalt (TRACKMESH: two tones, its grain, the paver's runs along it; the user, 2026-12-09: the lane was another grey, flat and pale), the same material
      const p = positionWorld.xz,
        n0 = texture(TEX.noise, p.div(3.1)),
        n1 = texture(TEX.noise, p.div(61)),
        n2 = texture(TEX.noise, vec2(v.mul(0.06), s.mul(0.0016))),
        grain = n0.b.mul(0.22).add(n0.r.mul(0.12)).add(n2.r.mul(0.2)).add(0.74),
        c = mix(col3(0x5c5d60), col3(0x6d6c6a), ss(0.35, 0.65, n1.g))
          .mul(grain)
          .toVar(),
        boxes = inS(P.s0, P.s1),
        u = fract(s.sub(P.s0).div(PIT.box)).sub(0.5).mul(PIT.box),
        apron = aaEdge(v.sub(PIT.lane + PIT.half))
          .mul(aaEdge(float(PIT.front + 0.4).sub(v)))
          .mul(inS(P.s0 - 8, P.s1 + 8));
      // the garages' apron a lighter asphalt, not near white
      c.assign(mix(c, col3(0x8a8984).mul(grain), apron));
      const verge = aaEdge(d.negate().sub(PIT.half)),
        K = TRACKMESH.look(T),
        band = aaEdge(
          abs(fract(s.sub(v).div(3)).sub(0.5))
            .sub(0.25)
            .mul(3)
        );
      c.assign(mix(c, col3(0x2f6b3c).mul(grain).mul(1.05), verge));
      c.assign(mix(c, mix(col3(K[0]), col3(K[1]), band).mul(grain), verge.mul(one(inS(P.s0 - 30, P.s1 + 30))))); // painted where the lane parts from the track, striped as the circuit's kerbs (the user, 2026-12-08: white lines on green before)
      c.assign(mix(c, vec3(0.74), L(abs(d).sub(PIT.half), 0.16)));
      c.assign(
        mix(
          c,
          vec3(0.72),
          L(d, 0.12)
            .mul(step(0.45, fract(s.div(6))))
            .mul(0.9)
        )
      );
      c.assign(mix(c, vec3(0.75, 0.6, 0.1), L(v.sub(PIT.lane + PIT.half + 1), 0.14).mul(boxes)));
      c.assign(
        mix(
          c,
          vec3(0.74),
          boxes
            .mul(step(PIT.lane + PIT.half + 1, v))
            .mul(step(v, PIT.front))
            .mul(L(abs(u).sub(2.5), 0.12))
        )
      );
      c.assign(
        mix(
          c,
          vec3(0.74),
          boxes
            .mul(L(u, 0.1))
            .mul(step(PIT.lane + PIT.half + 1, v))
            .mul(step(v, PIT.lane + PIT.half + 2.2))
        )
      );
      const lim = L(s.sub(P.s0 - 24), 0.5)
        .max(L(s.sub(P.s1 + 24), 0.5))
        .mul(step(abs(d), PIT.half));
      c.assign(mix(c, vec3(0.75), lim));
      c.mulAssign(one(ss(1.7, 0.6, abs(d)).mul(0.14)).mul(one(n1.g.sub(0.5).max(0).mul(0.3)))); // the speed limit's lines; where wheels run, a band (as the track's line)
      return c.mul(mix(float(1), float(0.5), U.wet));
    })();
    const me = new THREE.Mesh(g, m);
    me.receiveShadow = true;
    me.renderOrder = -1;
    root.add(me);
  },
  garage(u0, i, dp, S, rng, last, busy) {
    const K = KIT,
      f = PIT.front,
      w = PIT.box,
      u = u0 + w / 2,
      team = TEAMS_HUE[(S.hue + (i >> 1) * 4) % 15],
      pale = K.c(team).map(x => lerp(x, 0.8, 0.55)),
      h = 3.5,
      deep = Math.min(7.5, dp - 2),
      shut = rng() < 0.16 && !busy,
      R = KIND.room,
      a = u0 + 0.28,
      b = u0 + w - 0.28;
    this.shut[i] = shut;
    K.box(u0, 0, f + 0.3, 0.56, 4.3, 0.6, S.wall, KIND.concrete, 0, 'd');
    // the row's two ends: a wall behind the pillar (from it, not through it: their fronts lay in one plane), and the last garage's own pillar
    // on its right — its wall inside begins behind one, like every other
    const end = x => K.box(x, 0, f + 0.3 + dp / 2, 0.3, 4.3, dp - 0.6, S.wall, KIND.concrete, 0, 'db');
    if (i === 0) end(u0);
    if (last) {
      K.box(u0 + w, 0, f + 0.3, 0.56, 4.3, 0.6, S.wall, KIND.concrete, 0, 'd');
      end(u0 + w);
    }
    K.box(u, h, f + 0.28, w, 0.8, 0.56, S.wall, KIND.plain, 0, 'rl');
    K.face(
      [
        [a, h + 0.12, f - 0.02],
        [b, h + 0.12, f - 0.02],
        [b, h + 0.62, f - 0.02],
        [a, h + 0.62, f - 0.02],
      ],
      team
    );
    const s = this.read(u, f - 0.05);
    if (i % 2 === 0)
      K.poster(
        [u0 + w - 0.5, h + 0.02, f - 0.05],
        [u0 + w + 0.5, h + 0.02, f - 0.05],
        0.72,
        s,
        K.MARK.no(((i >> 1) % 30) + 1),
        true
      );
    if (shut)
      K.face(
        [
          [a, 0, f + 0.3],
          [b, 0, f + 0.3],
          [b, h, f + 0.3],
          [a, h, f + 0.3],
        ],
        0xb9bec2,
        KIND.rib,
        [
          [0, 0],
          [0, w],
          [h, w],
          [h, 0],
        ]
      );
    // the walls inside begin behind the pillars and the ceiling behind the fascia: in their planes they flickered (the user)
    else {
      // the inside, lit: floor, walls, ceiling, what a crew needs
      const e = f + deep;
      K.face(
        [
          [a, 0.04, f],
          [b, 0.04, f],
          [b, 0.04, e],
          [a, 0.04, e],
        ],
        [0.3, 0.31, 0.33],
        R
      );
      K.face(
        [
          [a, 0, e],
          [b, 0, e],
          [b, h, e],
          [a, h, e],
        ],
        pale,
        R
      );
      K.face(
        [
          [a, 0, f + 0.6],
          [a, 0, e],
          [a, h, e],
          [a, h, f + 0.6],
        ],
        0xe4e6e8,
        R
      );
      K.face(
        [
          [b, 0, f + 0.6],
          [b, 0, e],
          [b, h, e],
          [b, h, f + 0.6],
        ],
        0xe4e6e8,
        R
      );
      K.face(
        [
          [a, h, f + 0.56],
          [b, h, f + 0.56],
          [b, h, e],
          [a, h, e],
        ],
        0x9a9ea2,
        R
      );
      for (const x of [-1.3, 1.3])
        K.face(
          [
            [u + x - 0.14, h - 0.03, f + 0.8],
            [u + x + 0.14, h - 0.03, f + 0.8],
            [u + x + 0.14, h - 0.03, e - 0.5],
            [u + x - 0.14, h - 0.03, e - 0.5],
          ],
          0xffffff,
          KIND.lamp
        );
      K.face(
        [
          [a + 0.4, 1.9, e - 0.03],
          [b - 0.4, 1.9, e - 0.03],
          [b - 0.4, 3, e - 0.03],
          [a + 0.4, 3, e - 0.03],
        ],
        team,
        R
      );
      for (let k = 0; k < 3; k++)
        K.box(a + 0.9 + k * 1.75, 0.04, e - 0.4, 1.5, 1.05, 0.6, k === 1 ? 0x2a2d31 : team, R, 0, 'db');
      const t = rng() < 0.5 ? a + 0.5 : b - 0.5;
      for (let k = 0; k < 2; k++)
        K.rod([t, 0.04, f + 2 + k * 0.85], [t, 1.35, f + 2 + k * 0.85], 0.34, 0.34, 10, 0x1c1d20, KIND.tyre, true);
    }
    // the back
    const z = f + dp;
    K.face(
      [
        [u0, 0, z],
        [u0 + w, 0, z],
        [u0 + w, 4.3, z],
        [u0, 4.3, z],
      ],
      S.wall,
      KIND.concrete
    );
    K.face(
      [
        [u - 1.6, 0, z + 0.03],
        [u + 1.6, 0, z + 0.03],
        [u + 1.6, 3, z + 0.03],
        [u - 1.6, 3, z + 0.03],
      ],
      0x8e9499,
      KIND.rib,
      [
        [0, 0],
        [0, 3],
        [3, 3],
        [3, 0],
      ]
    );
  },
  /* the player's garage worked out, and the two beside it, at the base while the paint is open (the user: more in the boxes — there only, the races
     untouched; then: the garage next door stood empty): built once, when first wanted, and again when repainted or another main sponsor signs; in
     front of what every garage has, never in its planes (2 cm and more off a wall, the floor); a garage shut has nothing to show */
  detail(R, on) {
    const t = typeof GAME !== 'undefined' && GAME.team,
      key = t && t.paint ? t.paint.pal.join() + '|' + t.main : '';
    if (this.extra && (this.extraK === key || !on)) {
      this.extra.visible = on;
      return;
    }
    if (!on || !this.root) return;
    const c = RACE.mine(R);
    if (!c) return;
    if (this.extra) this.drop(this.extra);
    this.extraK = key;
    const pal = t && t.paint ? t.paint.pal : [0xc8201c, 0x17191d, 0xf4f4f0],
      br = t && t.main ? BRANDS.findIndex(q => q.name === t.main) : -1;
    this.extra = this.furnish(R, c.team, pal, br);
    this.extra.visible = on;
  },
  /* the pit lane's signs and its exit light (the user, 2026-12-10): the speed limit where its line is and its end, on the lane's outer side facing the
     cars — a round sign on a pole, a plate on two posts (its words: PIT LANE, END) or a white block on the ground, by the circuit; where the lane ends, before it bends back to the
     track, a light — green for good (the user: nothing closes the exit here), its red and the blue under them dark, there to be seen — on a tall pole,
     a short post, or a wall on the lane's inner side, by the circuit (a stream of its own). Each stood in
     a frame of its own turned to face back along the lane (the pits' frame is a mirror on one side) */
  signs(root, T) {
    const P = T.pit,
      K = KIT,
      r = mulberry32(T.seed ^ 0x5191),
      look = Math.floor(r() * 3),
      kind = Math.floor(r() * 3),
      out = PIT.lane + PIT.half + 0.9;
    const here = (s, v) => {
      this.along(T, P.side);
      const a = K.at(s, 0, v),
        b = K.at(s + 1, 0, v);
      return [a, Math.atan2(a[2] - b[2], a[0] - b[0])];
    };
    this.signAt = [];
    K.open();
    for (const [s, end] of [
      [P.s0 - 27, false],
      [P.s1 + 27, true],
    ]) {
      const [p, a] = here(s, out);
      this.signAt.push(p);
      K.turn(p[0], p[1], p[2], a);
      [this.limit, this.plate, this.block][look].call(this, end);
    }
    const sl = P.a1 - P.t - 4,
      [q, b] = here(sl, kind === 2 ? PIT.wall + 0.2 : out),
      H = [2.5, 0.45, 1.06][kind];
    // on the wall: the pit wall goes on from past the last garage to the light, its end under it (the user: the wall should join the pit wall)
    if (kind === 2) {
      this.along(T, P.side);
      const a = P.s1 + 28,
        e = sl + 0.2,
        n = Math.max(0, Math.ceil((e - a) / 4));
      for (let k = 0; k < n; k++) {
        const w = (e - a) / n,
          u = a + (k + 0.5) * w;
        K.box(u, 0, PIT.wall + 0.2, w, 1.05, 0.36, 0xd4d2cb, KIND.concrete, 0, k === n - 1 ? 'dl' : 'drl');
      }
    }
    this.signAt.push(q);
    K.turn(q[0], q[1], q[2], b);
    if (kind === 0) K.rod([-0.02, 0, 0], [-0.02, 2.5, 0], 0.05, 0.05, 6, 0x2a2c30);
    else if (kind === 1) K.box(-0.02, 0, 0, 0.16, 0.45, 0.16, 0x2a2c30);
    K.box(0, H, 0, 0.26, 1.02, 0.36, 0x16181b);
    K.box(0.14, H + 1.0, 0, 0.12, 0.03, 0.34, 0x16181b);
    for (const [y, col] of [
      [0.83, 0x6a1616],
      [0.19, 0x22468a],
    ]) {
      const Q = [];
      for (let k = 0; k < 16; k++) {
        const t = (k / 16) * TAU;
        Q.push([0.132, H + y + 0.11 * Math.sin(t), -0.11 * Math.cos(t)]);
      }
      K.face(Q, col);
    }
    K.mesh(root);
    this.along(T, P.side);
    // the green lit, bright enough to bloom (the user: nothing closes the pit exit here, so the light is green for good; red and blue dark)
    const C = Math.cos(b),
      S = Math.sin(b),
      m = new THREE.MeshBasicNodeMaterial(),
      me = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), m);
    m.colorNode = THREE.TSL.vec3(0.12, 1.9, 0.5);
    me.position.set(q[0] + C * 0.135, q[1] + H + 0.51, q[2] + S * 0.135);
    me.lookAt(me.position.x + C, me.position.y, me.position.z + S);
    root.add(me);
  },
  /* a round sign on its pole, read from +u: the limit or its end (KIT.MARK.pitDisc: the atlas's picture on a disc) */
  limit(end) {
    KIT.rod([-0.06, 0, 0], [-0.06, 2.15, 0], 0.035, 0.035, 6, 0x8a9096);
    this.disc(end, 0, 2.05, 0.4, true);
  },
  /* the disc of the limit or its end at u, h, radius R; its back grey when it stands free */
  disc(end, u, H, R, back) {
    const K = KIT,
      n = 24,
      cell = end ? K.MARK.pitDiscEnd : K.MARK.pitDisc,
      V = K.cellV(cell),
      u0 = ((cell % 16) + 0.5) / 16,
      v0 = (V[0] + V[1]) / 2,
      Q = [],
      U = [],
      B = [];
    for (let k = 0; k < n; k++) {
      const t = (k / n) * TAU;
      Q.push([u, H + R * Math.sin(t), -R * Math.cos(t)]);
      U.push([u0 + (Math.cos(t) * 0.46) / 16, v0 + (Math.sin(t) * 0.46 * 128) / K.AH]);
      B.push([u - 0.012, H + R * Math.sin(-t), -R * Math.cos(-t)]);
    }
    K.face(Q, 0xffffff, KIND.sign, U);
    if (back) K.face(B, 0xb8bcc0);
  },
  /* a white block standing on the ground by the lane, the disc on its face (the user's picture, 2026-12-10: 60 here) */
  block(end) {
    KIT.box(-0.14, 0, 0, 0.28, 0.95, 0.74, 0xeef0f1, KIND.concrete);
    this.disc(end, 0.006, 0.5, 0.31, false);
  },
  /* a plate on two posts, read from +u: the limit and PIT LANE, or its end (two cells of the atlas) */
  plate(end) {
    const K = KIT,
      w = 1.1,
      h = 0.55,
      y = 1.35;
    for (const v of [-0.42, 0.42]) K.rod([-0.06, 0, v], [-0.06, y + h, v], 0.03, 0.03, 6, 0x8a9096);
    K.box(-0.03, y, 0, 0.04, h, w + 0.04, 0xb8bcc0, 0, 0, '');
    K.sign(
      [
        [0.0, y, w / 2],
        [0.0, y, -w / 2],
        [0.0, y + h, -w / 2],
        [0.0, y + h, w / 2],
      ],
      end ? K.MARK.pitEnd : K.MARK.pitPlate,
      2
    );
  },
  /* the same in a race, while the director's pit shot is on a car in its stop (the user): that team's garage worked out in its car's colours (the
     player's with its board), one group a team, built once and kept (the review, 2026-12-10: six kept and the oldest thrown away, so a long race built
     them again and again at a cut), and ahead of the shot — a car called in has its team's built then, one a frame, hidden till its shot (2–8 ms each) */
  tv(R, S) {
    const c = S && S.k === 'pit' && S.v ? S.v.c : null,
      ok = this.root && typeof ACTION !== 'undefined' && ACTION.entries,
      k = c && !c.sc && ok ? c.team : -1,
      G = this.tvG;
    const build = c => {
      const e = ACTION.entries[c.i],
        t = typeof GAME !== 'undefined' && GAME.team,
        br = c.mine && t && t.main ? BRANDS.findIndex(q => q.name === t.main) : -1;
      const g = this.furnish(R, c.team, (e.livery || LIVERY.roll(e.paint)).pal, br);
      G.set(c.team, g);
      return g;
    };
    if (k >= 0 && !G.has(k)) build(c);
    else if (S && ok && R.cars) {
      const q = R.cars.find(o => o.call && !o.call.park && !o.sc && !G.has(o.team));
      if (q) build(q);
    }
    for (const [j, g] of G) g.visible = j === k;
  },
  drop(g) {
    this.root.remove(g);
    g.traverse(o => {
      if (o.geometry) o.geometry.dispose();
    });
  },
  /* team k's garage worked out, and those beside it that are no team's (a team's is its own), in a group of their own */
  furnish(R, k, pal, br) {
    const T = R.T,
      P = T.pit,
      w = PIT.box,
      i = Math.floor((RACE.garage(R, k) - P.s0) / w),
      g = new THREE.Group();
    this.along(T, P.side);
    KIT.open();
    for (const j of [i - 1, i, i + 1])
      if (j >= 0 && j < P.n && !this.shut[j] && (j === i || !this.busy.has(j))) {
        const own = j === i,
          team = TEAMS_HUE[(this.look.hue + (j >> 1) * 4) % 15];
        this.fit(
          P,
          P.s0 + j * w,
          own ? pal[0] : team,
          own ? pal[1] : 0x2a2d31,
          own ? br : -1,
          own,
          mulberry32(T.seed * 31 + j)
        );
      }
    KIT.mesh(g);
    this.root.add(g);
    return g;
  },
  /* one garage's things: col and sec its colours, br its sponsor's board (−1: none), own: the player's — the screens, the laptop, the board */
  fit(P, u0, col, sec, br, own, r) {
    const K = KIT,
      w = PIT.box,
      u = u0 + w / 2,
      f = PIT.front,
      dp = Math.min(PIT.deep, P.D - 18.5),
      e = f + Math.min(7.5, dp - 2),
      a = u0 + 0.28,
      b = u0 + w - 0.28,
      h = 3.5,
      dark = 0x23262b,
      steel = 0x9aa0a6,
      tyre = 0x1c1d20,
      R = KIND.room;
    // the floor: a mat in the team's colour, its edge lined
    K.face(
      [
        [a + 0.3, 0.065, f + 0.7],
        [b - 0.3, 0.065, f + 0.7],
        [b - 0.3, 0.065, e - 0.85],
        [a + 0.3, 0.065, e - 0.85],
      ],
      K.c(col).map(x => x * 0.55),
      R
    );
    for (const [x0, z0, x1, z1] of [
      [a + 0.3, f + 0.7, b - 0.3, f + 0.78],
      [a + 0.3, e - 0.93, b - 0.3, e - 0.85],
      [a + 0.3, f + 0.7, a + 0.38, e - 0.85],
      [b - 0.38, f + 0.7, b - 0.3, e - 0.85],
    ])
      K.face(
        [
          [x0, 0.085, z0],
          [x1, 0.085, z0],
          [x1, 0.085, z1],
          [x0, 0.085, z1],
        ],
        0xeef0f2,
        R
      );
    // the back wall: the main sponsor's board over the team's panel (none signed: none), two timing screens on it; the things inside lit as the room
    // is (its walls glow by themselves after dark, and these stood dark against them: the user)
    if (br >= 0) K.poster([a + 0.9, 3.0, e - 0.08], [b - 0.9, 3.0, e - 0.08], 0.45, this.read(u, e - 0.08), br);
    if (own)
      for (const x of [u - 1.05, u + 1.05]) {
        K.box(x, 2.0, e - 0.1, 0.96, 0.6, 0.06, dark, R);
        K.face(
          [
            [x - 0.43, 2.05, e - 0.135],
            [x + 0.43, 2.05, e - 0.135],
            [x + 0.43, 2.55, e - 0.135],
            [x - 0.43, 2.55, e - 0.135],
          ],
          0x1d3d6a,
          KIND.screen
        );
      }
    // the tool chests every garage has, worked: drawers, handles, a worktop; a laptop on the middle one
    for (let k = 0; k < 3; k++) {
      const x = a + 0.9 + k * 1.75;
      K.box(x, 1.1, e - 0.4, 1.56, 0.04, 0.66, 0x3a3e44, R);
      for (const y of [0.3, 0.52, 0.74, 0.94]) {
        K.face(
          [
            [x - 0.7, y, e - 0.725],
            [x + 0.7, y, e - 0.725],
            [x + 0.7, y + 0.025, e - 0.725],
            [x - 0.7, y + 0.025, e - 0.725],
          ],
          0x111214
        );
        K.box(x, y + 0.07, e - 0.74, 0.34, 0.03, 0.03, steel, R);
      }
    }
    if (own) {
      const x = a + 0.9 + 1.75;
      K.box(x - 0.2, 1.14, e - 0.45, 0.36, 0.02, 0.26, 0x2a2d31, R);
      K.face(
        [
          [x - 0.37, 1.16, e - 0.32],
          [x - 0.03, 1.16, e - 0.32],
          [x - 0.03, 1.38, e - 0.36],
          [x - 0.37, 1.38, e - 0.36],
        ],
        0x2f6fb0,
        KIND.screen
      );
      K.box(x + 0.35, 1.14, e - 0.5, 0.05, 0.4, 0.05, steel, R);
    }
    // tyres: stacks a side on rims, the first in blankets of the team's colour
    for (const x of [a + 0.45, b - 0.45])
      for (const [k, z] of [
        [0, f + 3.7],
        [1, f + 4.5],
      ]) {
        if (z > e - 1.3 || (!own && r() < 0.35)) continue;
        K.rod([x, 0.04, z], [x, 1.35, z], 0.34, 0.34, 12, tyre, KIND.tyre, true);
        K.rod([x, 1.35, z], [x, 1.37, z], 0.21, 0.21, 12, k ? steel : sec, R, true);
        if (!k) K.rod([x, 0.5, z], [x, 1.3, z], 0.355, 0.355, 12, col, R);
      }
    // the fuel rig by the door, its nozzle on the floor; the boom under the ceiling and the air lines hanging from it
    {
      const x = a + 0.55,
        z = f + 0.95;
      K.rod([x, 0.04, z], [x, 2.25, z], 0.24, 0.24, 12, col, R, true);
      K.box(x, 2.25, z, 0.5, 0.12, 0.5, dark, R);
      K.beam([x + 0.15, 1.6, z - 0.1], [x + 0.45, 0.62, f + 0.35], 0.06, 0x111214, KIND.plain);
      K.beam([x + 0.45, 0.62, f + 0.35], [x + 0.9, 0.12, f + 0.42], 0.06, 0x111214, KIND.plain);
      K.box(x + 1.0, 0.07, f + 0.42, 0.3, 0.12, 0.14, steel, R);
    }
    K.beam([u, h - 0.22, f + 0.7], [u, h - 0.22, f + 3.2], 0.1, steel);
    for (const [x, y1] of [
      [u - 0.18, 1.7],
      [u + 0.18, 2.1],
    ])
      K.beam([x, h - 0.27, f + 0.9], [x, y1, f + 0.9], 0.025, 0x151618, KIND.plain);
    // the jacks and the wheel guns at the door, ready
    for (const [x, z, q] of [
      [u - 1.4, f + 0.55, 0],
      [u + 1.5, f + 1.6, 1],
    ]) {
      K.box(x, 0.1, z, 0.36, 0.16, 0.8, col, R);
      K.beam([x, 0.26, z + 0.3], [x, 1.05, z + (q ? 0.9 : 0.75)], 0.04, steel);
      for (const o of [-0.12, 0.12])
        K.rod([x + o, 0.04, z - 0.3], [x + o, 0.1, z - 0.3], 0.05, 0.05, 8, 0x111214, KIND.tyre, true);
    }
    for (const x of [u - 0.5, u + 0.6]) {
      K.box(x, 0.09, f + 0.62, 0.12, 0.12, 0.3, 0x111214, KIND.plain);
      K.beam([x, 0.15, f + 0.77], [x - 0.3, 0.09, f + 1.6], 0.02, 0xd8a520, KIND.plain);
    }
    // a spare front wing on brackets along the wall, in the car's colours
    if (own || r() < 0.6) {
      const x = b - 0.1;
      for (const z of [f + 1.4, f + 2.6]) K.box(x - 0.03, 2.12, z, 0.06, 0.05, 0.12, steel, KIND.steel);
      K.box(x - 0.12, 2.17, f + 2.0, 0.08, 0.36, 1.7, sec, R);
      K.box(x - 0.12, 2.48, f + 2.0, 0.1, 0.05, 1.74, col, R);
    }
  },
  /* the player's garage lit for the paint: a lamp under its ceiling that casts shadows (the user: the things and the crew had none). Made with the
     base's page (a light added later would have every material built again) and dark until the paint opens; its shadows drawn only then. Dark it
     still costs every lit pixel of the base a light and its shadow's lookup (the review): none on the low preset (integrated graphics, 30 fps) */
  lamp(R, scene) {
    const c = RACE.mine(R);
    if (!c || this.spot || CFG.low) return;
    const T = R.T,
      P = T.pit,
      w = PIT.box,
      i = Math.floor((RACE.garage(R, c.team) - P.s0) / w),
      u = P.s0 + (i + 0.5) * w,
      f = PIT.front,
      e = f + Math.min(7.5, Math.min(PIT.deep, P.D - 18.5) - 2);
    this.along(T, P.side);
    const L = (this.spot = new THREE.SpotLight(0xfff2e0, 0, 13, 1.05, 0.6, 0));
    L.position.set(...KIT.at(u + 0.6, 3.3, f + 0.25));
    L.target.position.set(...KIT.at(u, 0.6, e - 0.6)); // by the door, looking in: the crew's shadows fall on the mat and the back wall
    L.castShadow = true;
    L.shadow.mapSize.set(1024, 1024);
    L.shadow.camera.near = 0.3;
    L.shadow.camera.far = 14;
    L.shadow.bias = -0.0008;
    L.shadow.normalBias = 0.03;
    L.shadow.autoUpdate = false;
    scene.add(L, L.target);
  },
  light(on, k) {
    const L = this.spot;
    if (!L) return;
    L.intensity = on ? 1.4 + 1.8 * k : 0;
    L.shadow.autoUpdate = on;
  },
  /* the world direction in which a board at u v of the track's frame is read: from the track */
  read: (u, v) => {
    const a = KIT.at(u, 0, v),
      b = KIT.at(u, 0, v - 1);
    return [b[0] - a[0], b[2] - a[2]];
  },
  /* above the garages: rooms behind glass and a terrace, or just a roof */
  roof(P, dp, S) {
    const K = KIT,
      f = PIT.front,
      z = f + dp,
      a = P.s0 - 0.3,
      b = P.s1 + 0.3,
      n = P.n,
      w = (b - a) / n;
    let h = 4.3;
    const slab = (h0, t, v0, v1, col) => {
      for (let i = 0; i < n; i++)
        K.box(a + (i + 0.5) * w, h0, (v0 + v1) / 2, w, t, v1 - v0, col, 0, 0, (i ? 'l' : '') + (i < n - 1 ? 'r' : ''));
    };
    if (S.two) {
      slab(h, 0.35, f - 2.2, z + 0.3, S.wall);
      h += 0.35;
      const g = f + 0.6;
      for (let i = 0; i < n; i++) {
        const x = a + i * w,
          y = x + w;
        K.face(
          [
            [x, h, g],
            [y, h, g],
            [y, h + 3.4, g],
            [x, h + 3.4, g],
          ],
          0xd8dcde,
          KIND.glass,
          null,
          0.3
        );
        K.face(
          [
            [x, h, z],
            [y, h, z],
            [y, h + 3.4, z],
            [x, h + 3.4, z],
          ],
          S.wall,
          i % 3 ? KIND.plain : KIND.glass,
          null,
          0.6
        );
        K.face(
          [
            [x, h, f - 2.1],
            [y, h, f - 2.1],
            [y, h + 1.05, f - 2.1],
            [x, h + 1.05, f - 2.1],
          ],
          S.mark,
          KIND.cloth
        );
        if (i % 5 === 2) {
          const s = this.read(x, f);
          K.poster(
            [x - w * 0.6, h + 0.08, f - 2.16],
            [x + w * 1.6 - 0.4, h + 0.08, f - 2.16],
            0.9,
            s,
            (i * 5 + S.hue) % BRANDS.length
          );
        }
      }
      for (const x of [a, b])
        K.face(
          [
            [x, h, g],
            [x, h, z],
            [x, h + 3.4, z],
            [x, h + 3.4, g],
          ],
          S.wall,
          KIND.plain
        );
      for (let i = 0; i <= n; i += 2) K.beam([a + i * w, h, f - 1.9], [a + i * w, h + 3.5, f - 1.9], 0.16, 0xe4e6e8);
      h += 3.4;
    }
    if (S.roof === 0) {
      slab(h, 0.4, f - 2.6, z + 0.6, 0x9a9ea2);
      for (let i = 2; i < n; i += 5) K.box(a + i * w, h + 0.4, z - 3, 3, 1.5, 2.4, 0xc4c8cb, KIND.rib);
    } // flat, with its plant
    else if (S.roof === 1)
      for (let i = 0; i < n; i++) {
        // a wing, rising to the track
        const x = a + i * w,
          y = x + w,
          A = [
            [h + 0.3, z + 1],
            [h + 1.7, f - 4.4],
          ];
        K.face(
          [
            [x, A[0][0], A[0][1]],
            [y, A[0][0], A[0][1]],
            [y, A[1][0], A[1][1]],
            [x, A[1][0], A[1][1]],
          ],
          0xe8eaec,
          KIND.rib,
          [
            [0, 0],
            [w, 0],
            [w, 20],
            [0, 20],
          ]
        );
        K.face(
          [
            [x, A[0][0] - 0.3, A[0][1]],
            [y, A[0][0] - 0.3, A[0][1]],
            [y, A[1][0] - 0.3, A[1][1]],
            [x, A[1][0] - 0.3, A[1][1]],
          ],
          0xb4b8bc
        );
        K.face(
          [
            [x, A[1][0] - 0.3, A[1][1]],
            [y, A[1][0] - 0.3, A[1][1]],
            [y, A[1][0], A[1][1]],
            [x, A[1][0], A[1][1]],
          ],
          S.mark
        );
        if (i % 2 === 0) K.beam([x, h, f + 0.6], [x, h + 1.2, f - 3.6], 0.2, 0xd8dcde);
      }
    else
      for (let i = 0; i < n; i += 2) {
        const x = a + i * w,
          W = Math.min(2, n - i) * w,
          m = 6;
        for (let k = 0; k < m; k++) {
          const p = k / m,
            q = (k + 1) / m,
            y = t => h + 0.35 + Math.sin(t * Math.PI) * 1.5;
          K.face(
            [
              [x + p * W, y(p), f - 3.2],
              [x + q * W, y(q), f - 3.2],
              [x + q * W, y(q), z + 0.6],
              [x + p * W, y(p), z + 0.6],
            ],
            0xeceef0,
            KIND.cloth
          );
          K.face(
            [
              [x + p * W, h, f + 0.6],
              [x + q * W, h, f + 0.6],
              [x + q * W, y(q), f + 0.6],
              [x + p * W, y(p), f + 0.6],
            ],
            0xd8dcde,
            KIND.glass,
            null,
            0.2
          );
        }
      } // barrel vaults
  },
  /* race control: a tower at the end of the garages, its top all glass */
  tower(P, dp, S, u) {
    const K = KIT,
      v = PIT.front + 5.2,
      w = 8.6,
      d = 9.6,
      n = 4,
      t = 3.5;
    for (let i = 0; i < n; i++) {
      K.box(u, i * t, v, w, t, d, S.wall, KIND.concrete, 0, 'dt');
      for (const z of [v - d / 2 - 0.03, v + d / 2 + 0.03])
        K.face(
          [
            [u - w / 2 + 1, i * t + 1, z],
            [u + w / 2 - 1, i * t + 1, z],
            [u + w / 2 - 1, i * t + 2.8, z],
            [u - w / 2 + 1, i * t + 2.8, z],
          ],
          0xd8dcde,
          KIND.glass,
          null,
          0.1 * i
        );
    }
    const h = n * t,
      q = 1.5;
    K.box(u, h, v - 0.8, w + q, 0.4, d + q + 1.6, 0xd8dcde);
    const a = u - (w + q) / 2 + 0.2,
      b = u + (w + q) / 2 - 0.2,
      e = v - 0.8 - (d + q + 1.6) / 2 + 0.2,
      f = v - 0.8 + (d + q + 1.6) / 2 - 0.2,
      o = 0.7;
    K.face(
      [
        [a, h + 0.4, e],
        [b, h + 0.4, e],
        [b + o, h + 3.6, e - o],
        [a - o, h + 3.6, e - o],
      ],
      0xd8dcde,
      KIND.glass
    );
    K.face(
      [
        [a, h + 0.4, f],
        [b, h + 0.4, f],
        [b + o, h + 3.6, f + o],
        [a - o, h + 3.6, f + o],
      ],
      0xd8dcde,
      KIND.glass
    );
    K.face(
      [
        [a, h + 0.4, e],
        [a, h + 0.4, f],
        [a - o, h + 3.6, f + o],
        [a - o, h + 3.6, e - o],
      ],
      0xd8dcde,
      KIND.glass
    );
    K.face(
      [
        [b, h + 0.4, e],
        [b, h + 0.4, f],
        [b + o, h + 3.6, f + o],
        [b + o, h + 3.6, e - o],
      ],
      0xd8dcde,
      KIND.glass
    );
    K.box(u, h + 3.6, v - 0.8, w + q + 1.8, 0.5, d + q + 3.4, S.mark);
    K.rod([u, h + 4.1, v], [u, h + 13, v], 0.12, 0.04, 6, 0xc8ccd0);
    for (const x of [-2.4, 2.4])
      K.rod([u + x, h + 4.1, v + 2], [u + x, h + 4.9, v + 2], 0.5, 0.75, 10, 0xe8eaec, 0, true);
    const s = this.read(u, v);
    K.poster([u - 3.6, h - 1.1, v - d / 2 - 0.08], [u + 3.6, h - 1.1, v - d / 2 - 0.08], 0.9, s, S.hue);
    K.screen(u, 8.2, v - d / 2 - 0.15, 6.4, 3.4, s);
  },
  /* the pit wall itself, and the stands the teams run their race from */
  wall(T, P, S, rng) {
    const K = KIT,
      a = P.s0 - 28,
      b = P.s1 + 28,
      v = PIT.wall + 0.2,
      n = Math.ceil((b - a) / 4),
      w = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const u = a + (i + 0.5) * w;
      K.box(u, 0, v, w, 1.05, 0.36, 0xd4d2cb, KIND.concrete, 0, 'drl' + (i ? '' : ''));
      if (i % 3 === 0 && rng() < 0.75) {
        const s = this.read(u, v);
        K.poster(
          [u - 2, 0.12, v - 0.2],
          [u + w * 1.5 - 0.1, 0.12, v - 0.2],
          0.78,
          s,
          Math.floor(rng() * BRANDS.length)
        );
      }
      K.beam([a + i * w, 1.05, v], [a + i * w, 2.4, v], 0.07, 0x9aa2a6);
    }
    for (const u of [a, b])
      K.face(
        [
          [u, 0, v - 0.18],
          [u, 0, v + 0.18],
          [u, 1.05, v + 0.18],
          [u, 1.05, v - 0.18],
        ],
        0xf0b21a
      );
    this.starter(T, P);
    for (let i = 0; i < P.n; i += 2) {
      const u = P.s0 + (i + 1) * PIT.box,
        team = TEAMS_HUE[(S.hue + (i >> 1) * 4) % 15],
        z = v + 0.3,
        W = 3.6,
        x0 = u - W / 2,
        x1 = u + W / 2;
      K.box(u, 0, z + 0.9, W, 0.5, 1.5, 0x3a3d42, 0, 0, 'd');
      K.box(u, 0.5, z + 0.25, W, 0.75, 0.3, team, 0, 0, 'd'); // a platform, a desk
      K.box(u, 2.75, z + 0.75, W + 0.3, 0.14, 2, team);
      for (const x of [x0, x1]) {
        K.beam([x, 0.5, z + 1.6], [x, 2.75, z + 1.6], 0.09, 0xd8dcde);
        K.beam([x, 1.2, z + 0.1], [x, 2.75, z - 0.1], 0.07, 0xd8dcde);
      }
      K.face(
        [
          [x0, 2.2, z - 0.12],
          [x1, 2.2, z - 0.12],
          [x1, 2.75, z - 0.12],
          [x0, 2.75, z - 0.12],
        ],
        team
      );
      const s = this.read(u, z).map(q => -q);
      for (let k = 0; k < 3; k++) K.screen(u - 1.15 + k * 1.15, 1.3, z + 0.28, 1, 0.58, s, 0.2 + k * 0.23);
      for (let k = 0; k < 3; k++) {
        K.rod([u - 1.15 + k * 1.15, 0.5, z + 1], [u - 1.15 + k * 1.15, 1.08, z + 1], 0.05, 0.05, 5, 0x9aa2a6);
        K.box(u - 1.15 + k * 1.15, 1.08, z + 1, 0.42, 0.09, 0.42, 0x1c1d20);
      }
      K.rod([x1, 2.8, z + 1.5], [x1, 4.6, z + 1.5], 0.025, 0.012, 4, 0x2a2d31);
    }
  },
  /* the starter's platform over the pit wall, just before the line, between two teams' stands and clear of the gantry's foot: the marshal with the
     chequered flag stands on it (MARSH, PITS.line: where, which way the track is) */
  starter(T, P) {
    const K = KIT,
      v = PIT.wall + 0.95,
      H = 2.45;
    let u = P.s0 + 12 * Math.round((-4 - P.s0) / 12);
    if (Math.abs(u - 5) < 3) u -= 12;
    for (const a of [-0.6, 0.6])
      for (const b of [-0.55, 0.55]) K.beam([u + a, -0.2, v + b], [u + a, H, v + b], 0.08, 0x9aa2a6);
    K.box(u, H, v, 1.4, 0.1, 1.3, 0x3a3d42);
    for (const [a, b] of [
      [
        [-0.66, 0.6],
        [0.66, 0.6],
      ],
      [
        [-0.66, -0.6],
        [-0.66, 0.6],
      ],
      [
        [0.66, -0.6],
        [0.66, 0.6],
      ],
    ]) {
      K.beam([u + a[0], H + 1.05, v + a[1]], [u + b[0], H + 1.05, v + b[1]], 0.05, 0xf0b21a);
      for (const p of [a, b]) K.beam([u + p[0], H + 0.1, v + p[1]], [u + p[0], H + 1.05, v + p[1]], 0.05, 0xf0b21a);
    }
    const i = MAP.si(T, u),
      A = K.at(u, H + 0.1, v - 0.45),
      sd = P.side;
    this.line = { x: A[0], y: A[1], z: A[2], h: Math.atan2(-sd * T.tz[i], sd * T.tx[i]), s: u };
  },
  netting(P) {
    const a = P.s0 - 28,
      b = P.s1 + 28,
      n = Math.ceil((b - a) / 4),
      w = (b - a) / n,
      v = PIT.wall + 0.2;
    for (let i = 0; i < n; i++) {
      const u = a + i * w;
      KIT.face(
        [
          [u, 1.05, v],
          [u + w, 1.05, v],
          [u + w, 2.4, v],
          [u, 2.4, v],
        ],
        0xffffff
      );
    }
  },
  /* over the start: a truss, or a slab; the five lights look back at the grid */
  gantry(T, P, S, rng) {
    this.go = [];
    this.back = [-T.tx[MAP.si(T, 5)], -T.tz[MAP.si(T, 5)]]; // where the start lights are, which way they look
    const K = KIT,
      u = 5,
      o = MAP.run(T, MAP.si(T, u), -P.side) + WALL_OUT + 0.6,
      A = K.at(u, 0, PIT.wall + 0.2);
    this.along(T, -P.side);
    const B = K.at(u, 0, o),
      L = Math.hypot(B[0] - A[0], B[2] - A[2]),
      ux = (B[0] - A[0]) / L,
      uz = (B[2] - A[2]) / L,
      y = Math.max(A[1], B[1]),
      i = MAP.si(T, u),
      back = [-T.tx[i], -T.tz[i]],
      fwd = [T.tx[i], T.tz[i]],
      sg = -uz * T.tx[i] + ux * T.tz[i] > 0 ? 1 : -1; // v runs with the race × sg
    K.frame(A[0], y, A[2], ux, uz, -uz, ux);
    const H = 6.6,
      t = 1.7,
      d = 1.3,
      slab = rng() < 0.45,
      f = sg * 1,
      mid = P.side ? T.w[i] / 2 + PIT.wall + 0.2 : 0;
    for (const x of [0, L]) {
      const g = x ? B[1] - y : A[1] - y;
      if (slab)
        K.box(
          x,
          g - 0.5,
          0,
          1,
          H + 0.05 - g + 0.5,
          d,
          0xe4e6e8
        ); /* up into the beam, not level with its top, ends and faces: at the corners two faces in one plane flickered (the user, at the base) */
      else
        for (const p of [-0.6, 0.6])
          for (const q of [-0.55, 0.55]) K.beam([x + p * 0.8, g - 0.3, q], [x + p * 0.8, H + t, q], 0.13, 0xc4c8cb);
      if (!slab)
        for (let h = g + 0.3, k = 0; h < H; h += 1.1, k++)
          for (const q of [-0.55, 0.55])
            K.beam([x - 0.48 * (k % 2 ? 1 : -1), h, q], [x + 0.48 * (k % 2 ? 1 : -1), h + 1.1, q], 0.07, 0xc4c8cb);
    }
    if (slab) K.box(L / 2, H, 0, L + 1.06, t, d + 0.06, S.mark);
    else K.truss([-0.5, H, 0], [L + 0.5, H, 0], 1.1, t, 1.7, 0.13, 0xc4c8cb);
    const n = Math.max(1, Math.floor((L - 1) / 12.2)),
      w = Math.min(12, (L - 1) / n - 0.3);
    for (const [dir, z] of [
      [back, -f * (d / 2 + 0.08)],
      [fwd, f * (d / 2 + 0.08)],
    ])
      for (let k = 0; k < n; k++) {
        const x = L / 2 + (k - (n - 1) / 2) * (w + 0.3);
        K.poster([x - w / 2, H + 0.1, z], [x + w / 2, H + 0.1, z], w / 8, dir, (S.hue + k) % BRANDS.length);
      }
    for (let k = 0; k < 5; k++) {
      const x = mid + (k - 2) * 1.15;
      K.box(x, H - 1.75, -f * 0.35, 0.86, 1.77, 0.34, 0x17191d);
      for (let j = 0; j < 2; j++) this.go.push([...K.at(x, H - 1.5 + j * 0.4, -f * 0.54), k]);
      for (let j = 0; j < 4; j++) K.lampDisc(x, H - 1.5 + j * 0.4, -f * 0.54, 0.15, back, j < 2 ? 0x5a0c0a : 0x2a0a0a);
    }
    for (let k = 0; k * 0.6 < L; k++)
      for (const z of [-f * (d / 2 + 0.06), f * (d / 2 + 0.06)])
        K.face(
          [
            [k * 0.6, H - 0.28, z],
            [Math.min(L, k * 0.6 + 0.6), H - 0.28, z],
            [Math.min(L, k * 0.6 + 0.6), H + 0.02, z],
            [k * 0.6, H + 0.02, z],
          ],
          k % 2 ? 0x17191d : 0xf4f6f8
        );
  },
  /* behind the garages: transporters side by side, awnings between them, the teams' guest houses at the ends */
  paddock(P, dp, rng) {
    const z = PIT.front + dp + 5.5,
      n = Math.floor((P.s1 - P.s0) / 7.4);
    for (let i = 0; i < n; i++) {
      const u = P.s0 + ((i + 0.5) * (P.s1 - P.s0)) / n,
        team = TEAMS_HUE[(this.look.hue + i * 4) % 15],
        r = rng();
      if (r < 0.13) {
        this.put(u, 0, z + 6, 0, () => this.guest(team));
        continue;
      }
      if (r < 0.2) continue;
      this.put(u - 1.3, 0, z, Math.PI / 2, () => this.truck(team, Math.floor(rng() * BRANDS.length)));
      KIT.face(
        [
          [u + 0.1, 3.5, z + 1],
          [u + 3.9, 2.9, z + 1],
          [u + 3.9, 2.9, z + 10],
          [u + 0.1, 3.5, z + 10],
        ],
        team,
        KIND.cloth
      );
      for (const q of [1, 5.5, 10]) KIT.beam([u + 3.9, 0, z + q], [u + 3.9, 2.9, z + q], 0.07, 0xd8dcde);
      for (let k = 0; k < 2; k++)
        KIT.rod(
          [u + 1.4 + k * 0.8, 0, z + 2],
          [u + 1.4 + k * 0.8, 1.1, z + 2],
          0.34,
          0.34,
          8,
          0x1c1d20,
          KIND.tyre,
          true
        );
    }
  },
  /* a transporter: from 0 to 16 m along u */
  truck(col, brand) {
    const K = KIT,
      w = 2.5;
    K.box(7.2, 1.15, 0, 13.4, 2.8, w, col);
    K.box(7.2, 0.55, 0, 9, 0.6, w - 0.5, 0x2a2d31);
    for (const s of [-1, 1]) {
      const a = K.at(7, 0, 0),
        b = K.at(7, 0, s),
        z = s * (w / 2 + 0.02);
      K.poster([1.2, 1.9, z], [12.6, 1.9, z], 1.35, [b[0] - a[0], b[2] - a[2]], brand);
    }
    for (const x of [1.6, 2.9, 4.2, 12.6, 15.2])
      for (const s of [-1, 1])
        K.rod([x, 0.5, s * (w / 2 - 0.32)], [x, 0.5, s * (w / 2 + 0.02)], 0.5, 0.5, 12, 0x1c1d20, 0, true);
    K.box(15.1, 0.7, 0, 2, 2.9, w - 0.06, col);
    K.box(15.2, 3.6, 0, 1.6, 0.5, w - 0.5, col);
    K.face(
      [
        [16.12, 2.1, -1.1],
        [16.12, 2.1, 1.1],
        [16.12, 3.3, 1.05],
        [16.12, 3.3, -1.05],
      ],
      0x2a2d31,
      KIND.glass
    );
    for (const s of [-1, 1])
      K.face(
        [
          [15, 2.2, s * (w / 2 - 0.01)],
          [15.9, 2.2, s * (w / 2 - 0.01)],
          [15.8, 3.2, s * (w / 2 - 0.01)],
          [15, 3.2, s * (w / 2 - 0.01)],
        ],
        0x2a2d31,
        KIND.glass
      );
  },
  /* two floors of glass on a trailer */
  guest(col) {
    const K = KIT;
    K.box(0, 0.3, 0, 6.4, 0.2, 11, 0xd8dcde);
    for (const h of [0.5, 3.5]) {
      K.box(0, h, 0, 6, 2.8, 10, 0xe4e6e8, KIND.glass, 0.4, 'dt');
      K.box(0, h + 2.8, 0, 6.5, 0.22, 10.6, col);
    }
    for (const x of [-3.1, 3.1]) K.beam([x, 6.5, 5], [x, 8.6, 5], 0.06, 0xc8ccd0);
  },
};
/* a board that reads the right way round for whoever looks from `dir` (a world direction, x z); from a to b, H tall */
KIT.poster = function (a, b, H, dir, cell, small, crop) {
  let A = this.at(...a),
    B = this.at(...b);
  const keep = this.at;
  if ((B[0] - A[0]) * dir[1] - (B[2] - A[2]) * dir[0] < 0) [A, B] = [B, A];
  this.at = (x, y, z) => [x, y, z];
  this.sign([A, B, [B[0], B[1] + H, B[2]], [A[0], A[1] + H, A[2]]], cell, small, crop);
  this.at = keep;
};
/* a lit screen w × h seen from `dir`, its lower edge's middle at u t v */
KIT.screen = function (u, t, v, w, h, dir, r = 0.5) {
  let A = this.at(u - w / 2, t, v),
    B = this.at(u + w / 2, t, v);
  const keep = this.at;
  if ((B[0] - A[0]) * dir[1] - (B[2] - A[2]) * dir[0] < 0) [A, B] = [B, A];
  this.at = (x, y, z) => [x, y, z];
  this.face(
    [A, B, [B[0], B[1] + h, B[2]], [A[0], A[1] + h, A[2]]],
    0x000000,
    KIND.screen,
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    r
  );
  this.at = keep;
};
KIT.lampDisc = function (u, h, v, r, dir, col) {
  const n = 10,
    P = [];
  for (let i = 0; i < n; i++) P.push([u + Math.cos((i / n) * TAU) * r, h + Math.sin((i / n) * TAU) * r, v]);
  this.face(P, col, KIND.lamp);
};
