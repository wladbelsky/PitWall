'use strict';
/* ===== The showroom (models.html): every model on its own =====
   A flat bit of land and a dead straight track stand in for the real ones, so the models are built by the same code as in the
   wallpaper. Click a name; drag to turn, the wheel to come nearer. ?m=name &az= &el= &d= &hour= &seed= (its variations).     */
let scene,
  camera,
  renderer,
  sun,
  hemi,
  csm,
  TRACK,
  shownReady = false;
const SHOW = { az: (QS.has('az') ? CFG.az : -55) * DEG, el: 14 * DEG, d: 30, tgt: new V3(), items: [], on: null, T: 0 },
  SSEED = CFG.seed || 1;
/* the stand-ins */
(() => {
  const H = 1200,
    n = (2 * H) / MAP_CELL,
    v = n + 1,
    N = 1200,
    F = k => new Float64Array(N).fill(k);
  Object.assign(MAP, {
    seed: SSEED,
    half: H,
    n,
    v,
    h: new Float32Array(v * v),
    room: new Float32Array(v * v).fill(-60),
    wallRoom: new Float32Array(v * v).fill(-60),
    B: BIOMES.woods,
    s: 1,
    lowY: 0,
    stands: [],
    posts: [],
    spans: [],
    screens: [],
    marks: [],
    parks: [],
    walls: [],
    masts: [],
  });
  TRACK = {
    N,
    ds: 2,
    L: 2 * N,
    seed: SSEED,
    x: Float64Array.from({ length: N }, (_, i) => (i > N / 2 ? i - N : i) * 2),
    z: F(0),
    tx: F(1),
    tz: F(0),
    k: F(0),
    y: F(0),
    bank: F(0),
    w: F(13),
    runL: F(12),
    runR: F(12),
    trapL: F(0),
    trapR: F(0),
    tarL: F(0),
    tarR: F(0),
    clear: F(900),
    straight: { i0: -190, i1: 160, L: 700 },
    corners: [{ ang: 1 }],
  };
  TRACKGEN.pits(TRACK);
})();
/* ---- what there is to see: name → a function that fills the group; its middle's height and the distance to look from ---- */
const at0 = () => KIT.frame(0, 0, 0, 1, 0, 0, 1),
  kit = f => g => {
    KIT.open();
    at0();
    f(g);
    KIT.mesh(g);
  };
const one =
  (geo, mat, col, s = 1, more) =>
  g => {
    const q = new THREE.BufferGeometry();
    for (const k in geo.attributes) q.setAttribute(k, geo.attributes[k]);
    if (more) more(q);
    const im = new THREE.InstancedMesh(q, mat, 1);
    im.setMatrixAt(0, new THREE.Matrix4().makeScale(s, s, s));
    if (col) im.setColorAt(0, new THREE.Color(col));
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    g.add(im);
  };
const inst = (q, k, c) =>
    q.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(new THREE.Color(c).toArray()), 3)),
  RNG = () => mulberry32(SSEED * 77 + 5),
  SHOW_PIT = roof => g => {
    const P = Object.assign({}, TRACK.pit, { n: 10, s0: -30, s1: 30 }),
      S = { wall: 0xe0ddd4, mark: TEAMS_HUE[SSEED % 5], two: SSEED % 4 > 0, roof, hue: SSEED % 15 },
      r = RNG();
    g.position.z = -30;
    PITS.look = S;
    PITS.along(TRACK, 1);
    KIT.open();
    for (let i = 0; i < P.n; i++) PITS.garage(P.s0 + i * PIT.box, i, PIT.deep, S, r);
    PITS.roof(P, PIT.deep, S);
    KIT.mesh(g);
  };
/* a whole car: q its grain */
const CARSHOW =
  (k, q = 2, lost = 0) =>
  g => {
    const K = Object.keys(CARS_OF);
    if (!LIVERY.tex)
      LIVERY.make(
        K.map(type => {
          const L = Object.assign(
            LIVERY.roll(SSEED),
            { type },
            QS.has('gloss') ? { gloss: +QS.get('gloss') } : null,
            QS.has('scheme') ? { scheme: QS.get('scheme') } : null
          );
          if (QS.has('cut')) {
            L.r = L.r.slice();
            L.r[11] = (+QS.get('cut') + 0.5) / 8;
          }
          return L;
        })
      );
    /* ?gloss=0.6 pearl, 0.15 matt; ?scheme=flames&cut=3 a scheme and its variant */ const t = CARS.type(k),
      m = CARS.mat(),
      y = +(QS.get('lamps') || 0),
      add = (geo, M, y, w = SSEED % 4) => {
        const o = new THREE.BufferGeometry();
        for (const n in geo.attributes) o.setAttribute(n, geo.attributes[n]);
        o.setIndex(geo.index);
        o.setAttribute('car', new THREE.InstancedBufferAttribute(new Float32Array([K.indexOf(k), y, 0, w]), 4));
        const im = new THREE.InstancedMesh(o, m, 1);
        im.setMatrixAt(0, M || new THREE.Matrix4());
        im.castShadow = im.receiveShadow = true;
        im.frustumCulled = false;
        g.add(im);
      };
    if (QS.has('dirt')) {
      const v = QS.get('dirt').split(',').map(Number);
      CARS.soil(
        K.indexOf(k),
        Array.from({ length: 5 }, () => [0, 1, 2].map(j => (v[j] === undefined ? v[0] : v[j])))
      );
    } // the dirt: ?dirt=0.6 or grime,dust,flies
    if (QS.has('tag')) CARS.tag(K.indexOf(k), QS.get('tag').toUpperCase()); // the position's panel: ?tag=P%204 or a name
    t.parts.forEach((p, i) => {
      if (!((lost >> i) & 1)) add(p[q], null, y, i);
    });
    if (lost)
      [
        [1, [3.2, 0, -0.6], 0.5],
        [2, [-3.3, 0, 0.5], -0.4],
        [3, [-3, -0.9, -1.6], 0.9],
      ].forEach(([i, p, a]) => {
        const M = new THREE.Matrix4().makeRotationY(a);
        M.setPosition(i === 1 ? 1.6 : i === 2 ? -1 : -0.6, p[1], p[2] * 2.4);
        add(t.parts[i][q], M, y, i);
      });
    for (const x of [t.D.xf, t.D.xr])
      for (const s of [-1, 1]) {
        if (lost && x > 0 && s < 0) continue;
        const M = new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI);
        M.setPosition(x, BODY.Y0, s * 0.845);
        add(CARS.rim(SSEED % 5)[q], M, +(QS.get('heat') || 0));
      }
  };
const ITEMS = {
  ...Object.fromEntries(Object.keys(CARS_OF).map(k => ['Car: ' + k, [CARSHOW(k), 0.6, 8]])),
  'Car: in pieces': [CARSHOW('tourer', 2, 14), 0.6, 10],
  'Stand: scaffolding': [g => STANDY(g, 0), 4, 50],
  'Stand: trusses': [g => STANDY(g, 1), 6, 60],
  'Stand: tents': [g => STANDY(g, 2), 6, 60],
  'Stand: wing': [g => STANDY(g, 3), 6, 60],
  'Garages: flat roof': [SHOW_PIT(0), 4, 60],
  'Garages: wing roof': [SHOW_PIT(1), 4, 60],
  'Garages: vaults': [SHOW_PIT(2), 4, 60],
  'Race control': [
    g => {
      g.position.z = -30;
      PITS.along(TRACK, 1);
      KIT.open();
      PITS.tower(TRACK.pit, PIT.deep, { wall: 0xe0ddd4, mark: 0x1f5fb8, hue: SSEED % 15 }, 0);
      KIT.mesh(g);
    },
    9,
    50,
  ],
  'Pit wall': [
    g => {
      g.position.z = -10;
      PITS.along(TRACK, 1);
      KIT.open();
      PITS.wall(TRACK, Object.assign({}, TRACK.pit, { n: 4, s0: -12, s1: 12 }), { hue: SSEED % 15 }, RNG());
      KIT.mesh(g);
    },
    1.5,
    22,
  ],
  'Start gantry': [
    g => {
      KIT.open();
      PITS.along(TRACK, 1);
      PITS.gantry(TRACK, TRACK.pit, { mark: 0x1f5fb8, hue: SSEED % 15 }, RNG());
      KIT.mesh(g);
    },
    4,
    50,
  ],
  'Transporter': [kit(() => PITS.truck(TEAMS_HUE[SSEED % 15], SSEED % BRANDS.length)), 2, 26],
  'Guest house': [kit(() => PITS.guest(TEAMS_HUE[SSEED % 15])), 3.5, 28],
  'Barriers': [
    g => {
      const n = 64,
        R = (n * WALL_DS) / TAU,
        A = f => Float32Array.from({ length: n }, (_, i) => f((i / n) * TAU)),
        W = {
          n,
          x: A(Math.cos).map(q => q * R),
          z: A(Math.sin).map(q => q * R),
          nx: A(Math.cos),
          nz: A(Math.sin),
          i: new Int32Array(n),
          sg: new Int8Array(n),
          kind: Uint8Array.from({ length: n }, (_, i) => (i / 16) | 0),
          net: Uint8Array.from({ length: n }, (_, i) => (i > 24 && i < 46 ? 1 : 0)),
        };
      FENCES.wall(g, W, KERB_LOOKS[SSEED % 5], RNG());
    },
    1,
    70,
  ],
  'Marshals’ post': [kit(() => FENCES.post({ x: 0, y: 0, z: 0, a: 0, no: SSEED })), 1.8, 10],
  'Marshals with flags': [g => MARSH.show(g), 1.3, 11],
  'Camera tower': [g => TVCAM.show(g, 0), 3, 15],
  'Camera crane': [g => TVCAM.show(g, 1), 3, 15],
  'Campsite': [g => CAMP.show(g), 1.5, 40],
  'Camera crane, long': [g => TVCAM.show(g, 2), 5, 30],
  'Big wheel': [g => WHEEL.show(g), 26, 85],
  'Recovery truck': [g => RECOV.show(g, 0), 1.6, 17],
  'Mobile crane': [g => RECOV.show(g, 1), 6, 32],
  'Barrier gate': [g => RECOV.show(g, 2), 0.7, 9],
  'Braking board': [
    kit(() => FENCES.mark({ x: 0, z: 0, a: Math.PI, m: [200, 150, 100, 50][SSEED % 4], st: (SSEED >> 2) % 6 })),
    0.9,
    6,
  ],
  'Braking board, hung': [
    kit(() =>
      FENCES.mark({
        x: 0,
        z: 0,
        a: Math.PI,
        m: [200, 150, 100, 50][SSEED % 4],
        st: (SSEED >> 2) % 6,
        hang: 3 + (SSEED % 8),
        sg: 1,
      })
    ),
    3,
    16,
  ],
  'Braking board, on a fence': [
    kit(() =>
      FENCES.mark({
        x: 0,
        z: 0,
        a: Math.PI,
        m: [200, 150, 100, 50][SSEED % 4],
        st: (SSEED >> 2) % 6,
        vert: true,
        sg: 1,
      })
    ),
    2.2,
    7,
  ],
  'Footbridge': [kit(() => FENCES.bridge(SPAN(), TRACK, RNG())), 4, 50],
  'Arch': [kit(() => FENCES.arch(SPAN(), TRACK, RNG())), 4, 50],
  'Big screen': [kit(() => FENCES.screen({ x: 0, y: 0, z: 0, a: 0, w: 12 }, RNG())), 6, 30],
  'Spectator': [kit(() => STANDS.person(0, 0.4, 0, CLOTHES[SSEED % 12], SKIN[SSEED % 5], false)), 0.8, 4],
  'Marshal': [kit(() => STANDS.person(0, 0, 0, 0xff7a1a, SKIN[SSEED % 5], true, 0xe4e6e8)), 0.9, 5],
  'Visitor’s car': [
    g =>
      one(
        FENCES.carGeo(true),
        new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide }),
        0x8a1f24
      )(g),
    0.7,
    9,
  ],
  'Tent': [
    g =>
      one(
        FENCES.tentGeo(),
        new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide }),
        0xff7a1a
      )(g),
    0.6,
    8,
  ],
  ...Object.fromEntries(
    ['Sailing boat', 'Motor yacht', 'Great yacht'].map((n, k) => [
      n,
      [
        g =>
          one(YARD.get(k)[0], YARD.mat || (YARD.mat = YARD.material()), null, [12, 15, 42][k], q => {
            inst(q, 'hue', BOATS.PAINT[SSEED % 14]);
            inst(q, 'rag', BOATS.RAGS[SSEED % 9]);
          })(g),
        [4, 2, 5][k],
        [26, 26, 70][k],
      ],
    ])
  ),
  ...Object.fromEntries(
    Object.keys(PLANTS).map(k => [
      'Plant: ' + k,
      [
        g => {
          const K = PLANT.get(k);
          one(K.geo[0], PLANT.materials()[K.mat[0]], 0x5f7a35, K.size[1])(g);
        },
        PLANTS[k].bush ? 0.6 : 4,
        PLANTS[k].bush ? 8 : 24,
      ],
    ])
  ),
};
const SPAN = () => ({ i: 0, a: [0, -16], b: [0, 16], yl: 0, yr: 0, y: 0, r: (SSEED * 0.37) % 1 });
const STANDY = (g, roof) => {
  const S = {
      x: 0,
      y: 0,
      z: -8,
      ux: 1,
      uz: 0,
      vx: 0,
      vz: 1,
      L: 42,
      rows: 15,
      D: 15 * STAND.tread + STAND.back,
      roof,
      hue: (SSEED * 0.618) % 1,
      fill: 0.85,
    },
    r = RNG(),
    n = TERRAIN.veg.length;
  KIT.open();
  KIT.frame(S.x, S.y, S.z, 1, 0, 0, 1);
  STANDS.stand(S, r);
  KIT.mesh(g);
  STANDS.crowd(g, S, r, STANDS.mm || (STANDS.mm = STANDS.manMat()));
  TERRAIN.veg.splice(n).forEach(v => {
    v.lod[0].visible = true;
  });
};

function show(name) {
  const it = ITEMS[name] || Object.values(ITEMS)[0];
  if (SHOW.on) SHOW.on.visible = false;
  let q = SHOW.items.find(i => i.name === name);
  if (!q) {
    const g = new THREE.Group();
    scene.add(g);
    it[0](g);
    SHOW.items.push((q = { name, g }));
  }
  q.g.visible = true;
  SHOW.on = q.g;
  SHOW.tgt.set(0, it[1], 0);
  SHOW.d = parseFloat(QS.get('d') || it[2]);
  for (const b of document.querySelectorAll('#n button')) b.classList.toggle('on', b.textContent === name);
}
function light() {
  const D = getNow();
  D.setMonth(5, 21);
  const sp = sunPosition(D, CFG.lat, CFG.lon),
    k = skyAt(sp.elev),
    el = Math.max(sp.elev, 4) * DEG,
    d = new V3(Math.sin(sp.az * DEG) * Math.cos(el), Math.sin(el), -Math.cos(sp.az * DEG) * Math.cos(el));
  sun.position.copy(d).multiplyScalar(400);
  U.sunDir.value.copy(d);
  U.sun.value.copy(k.sun).multiplyScalar(k.si);
  U.hor.value.copy(k.hor);
  U.zen.value.copy(k.zen);
  U.hs.value.copy(k.hs).multiplyScalar(k.hi);
  U.night.value = smoothstep(0, -9, sp.elev);
  U.lamp.value = smoothstep(3, -3, sp.elev);
  hemi.color.copy(k.hs);
  hemi.groundColor.copy(k.hg);
  hemi.intensity = k.hi;
  renderer.toneMappingExposure = 1 + 0.9 * U.night.value;
}
function view() {
  const c = SHOW,
    e = clamp(c.el, 0.02, 1.5);
  camera.position.set(
    c.tgt.x + Math.cos(e) * Math.cos(c.az) * c.d,
    Math.max(0.3, c.tgt.y + Math.sin(e) * c.d),
    c.tgt.z + Math.cos(e) * Math.sin(c.az) * c.d
  );
  camera.lookAt(c.tgt);
  camera.updateMatrixWorld();
  KIT.see(camera.position, innerHeight / (2 * Math.tan((camera.fov / 2) * DEG)));
}
function draw(dt) {
  SHOW.T += dt;
  U.T.value = SHOW.T;
  view();
  renderer.render(scene, camera);
}
(() => {
  renderer = new THREE.WebGPURenderer({
    canvas: document.getElementById('c'),
    antialias: true,
    forceWebGL: QS.get('gl') === 'webgl2',
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(34, 1, 0.1, 4000);
  hemi = new THREE.HemisphereLight();
  scene.add(hemi);
  sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 900 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  U.cloud.value = 0.3;
  U.haze.value = 0.6;
  SKY.init(scene, sun);
  const gm = new THREE.MeshLambertNodeMaterial({ color: 0x7d8086 }),
    G = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), gm);
  G.rotation.x = -Math.PI / 2;
  G.position.y = -0.02;
  G.receiveShadow = true;
  scene.add(G);
  if (QS.has('el')) SHOW.el = CFG.el * DEG;
  const size = () => {
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
    },
    box = document.getElementById('n');
  addEventListener('resize', size);
  size();
  light();
  for (const n in ITEMS) {
    const b = document.createElement('button');
    b.textContent = n;
    b.onclick = () => show(n);
    box.append(b);
  }
  let drag = null;
  const c = renderer.domElement;
  c.onpointerdown = e => {
    drag = [e.clientX, e.clientY];
    c.setPointerCapture(e.pointerId);
  };
  c.onpointerup = () => {
    drag = null;
  };
  c.onpointermove = e => {
    if (!drag) return;
    SHOW.az += (e.clientX - drag[0]) * 0.006;
    SHOW.el = clamp(SHOW.el + (e.clientY - drag[1]) * 0.005, 0.02, 1.5);
    drag = [e.clientX, e.clientY];
  };
  c.onwheel = e => {
    SHOW.d *= Math.exp(e.deltaY * 0.001);
    e.preventDefault();
  };
  show(QS.get('m') || Object.keys(ITEMS)[1]);
  renderer.init().then(() => {
    shownReady = true;
    let last = 0;
    renderer.setAnimationLoop(t => {
      draw(Math.min(0.1, (t - last) / 1000));
      last = t;
    });
  });
})();
