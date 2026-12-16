'use strict';
/* ===== Scene, camera, light, main loop, Wallpaper Engine properties ===== */
// the frame limit: Wallpaper Engine's own there (applyGeneralProperties); in a browser 60, on the low preset 30 (the user, 2026-12-10)
let scene,
  camera,
  renderer,
  sun,
  hemi,
  csm,
  TRACK,
  T = 0,
  paused = false,
  fpsLimit = QS.has('fps') ? +QS.get('fps') || 0 : CFG.low ? 30 : 60,
  lastMs = 0,
  ready = false,
  shadersReady = false;
const PIPE = { rp: null, scene: null, bloom: null },
  ENV = { elev: 30, night: 0 };

window.wallpaperPropertyListener = {
  /* Wallpaper Engine's properties (project.json). The picture's quality is built into the renderer: a change of it is kept
     (localStorage — WE passes no URL) and the page starts again with it. */
  applyUserProperties(p, web) {
    // web: from the browser's settings (js/settings.js), not from Wallpaper Engine
    const we = !web || web === 'cache';
    if (we) CFG.we = true;
    if (!web) WECACHE.keep('pw.we', p, ['savecode', 'quality']);
    const has = k => p && p[k] !== undefined && p[k] !== null; // 'cache': what Wallpaper Engine gave before this page was loaded again (WECACHE)
    if (has('savecode') && !web) SAVEIO.prop(p.savecode.value); // a save code pasted: offered on the wallpaper once it is up (js/transfer.js)
    if (has('camera') && !(typeof GAME !== 'undefined' && GAME.mode === 'base')) {
      CFG.cam = p.camera.value;
      if (typeof CAMS !== 'undefined') CAMS.shot = null;
      VIEW.fit = 0;
    } // at the base the camera is the base's: a race's page gets the property when it loads
    if (has('follow')) {
      CFG.follow = p.follow.value;
      if (typeof CAMS !== 'undefined') CAMS.shot = null;
    }
    if (has('labels')) CFG.labels = !!p.labels.value;
    if (has('start')) CFG.start = p.start.value; // from the next race on
    if (has('hud')) {
      CFG.hud = !!p.hud.value;
      if (typeof HUD !== 'undefined' && HUD.el && !(typeof PADDOCK !== 'undefined' && PADDOCK.on))
        HUD.el.style.display = CFG.hud ? '' : 'none';
    }
    if (has('timemode')) CFG.timeMode = p.timemode.value;
    if (has('fixedhour')) CFG.fixedHour = p.fixedhour.value;
    if (has('manager')) CFG.manager = p.manager.value;
    if (has('wait')) CFG.wait = p.wait.value;
    if (has('taskbar') && we) {
      CFG.tb = Math.max(0, +p.taskbar.value || 0);
      document.documentElement.style.setProperty('--tb', CFG.tb + 'px');
      if (typeof HUD !== 'undefined' && HUD.el) HUD.fit();
      if (typeof PADDOCK !== 'undefined' && PADDOCK.fit) PADDOCK.fit();
    } /* the HUD and the paddock fit themselves again (the review: the paddock's zoom stayed; a resize of its own set the renderer and the shadows going for nothing) */ // Windows' taskbar lies over the wallpaper: the graphics keep above it (the user); the picture stays full
    if (has('quality')) {
      let was = 'auto';
      try {
        was = localStorage.getItem('pw.quality') || 'auto';
        if (was !== p.quality.value) {
          localStorage.setItem('pw.quality', p.quality.value);
          if (typeof GAME !== 'undefined' && ready) GAME.save();
          location.reload();
        }
      } catch (e) {
        /* no storage: the quality stays as it is */
      }
    }
  },
  applyGeneralProperties(p, cached) {
    if (!cached) WECACHE.keep('pw.weg', p);
    if (p && p.fps !== undefined) fpsLimit = p.fps;
  },
  setPaused(v) {
    paused = v;
  },
};
/* Wallpaper Engine gives its properties once, when the wallpaper starts: a page loaded again (base ↔ race, an event picked, F5 in its
   devtools) gets none (the user: the taskbar's room was lost, and the frame limit with it). So the last ones it gave are kept and given
   again as the page starts (`apply`, from init once GAME knows the page: at the base the camera is the base's); what it sends later wins.
   Only Wallpaper Engine's own calls are written, so a browser never has them; under automation only with ?wecache; the address wins. */
const WECACHE = {
  URL: {
    camera: 'cam',
    follow: 'follow',
    labels: 'labels',
    start: 'start',
    hud: 'hud',
    manager: 'manager',
    wait: 'wait',
    timemode: 'hour',
    fixedhour: 'hour',
  },
  keep(key, p, skip = []) {
    if (!p) return;
    try {
      const o = JSON.parse(localStorage.getItem(key) || '{}') || {};
      for (const k of Object.keys(p)) if (p[k] !== undefined && p[k] !== null && !skip.includes(k)) o[k] = p[k];
      localStorage.setItem(key, JSON.stringify(o));
    } catch (e) {
      /* no storage: lost on a reload, as before */
    }
  },
  get(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || 'null');
    } catch (e) {
      return null;
    }
  },
  apply() {
    if (navigator.webdriver && !QS.has('wecache')) return;
    const u = this.get('pw.we'),
      g = this.get('pw.weg'),
      L = window.wallpaperPropertyListener;
    if (u) {
      for (const k of Object.keys(u)) if (this.URL[k] && QS.has(this.URL[k])) delete u[k];
      L.applyUserProperties(u, 'cache');
    }
    if (g) L.applyGeneralProperties(g, true);
  },
};

function init() {
  const canvas = document.getElementById('c');
  renderer = new THREE.WebGPURenderer({
    canvas,
    antialias: false,
    depth: false,
    powerPreference: 'high-performance',
    forceWebGL: QS.get('gl') === 'webgl2',
    trackTimestamp: GPU.timing,
  }); // the scene is drawn in a pass of its own (PIPE.scene), multisampled there: the canvas only takes the finished picture
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, CFG.dpr));
  RES.init();
  renderer.toneMapping = {
    agx: THREE.AgXToneMapping,
    aces: THREE.ACESFilmicToneMapping,
    neutral: THREE.NeutralToneMapping,
  }[QS.get('tm') || 'aces'];
  renderer.toneMappingExposure = parseFloat(QS.get('exp') || '1');
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 1, 12000);
  hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  scene.add(hemi);
  sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = CFG.shadows;
  sun.shadow.mapSize.set(CFG.shadowMap, CFG.shadowMap);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 9000;
  sun.shadow.bias = SHADOW_BIAS;
  scene.add(sun, sun.target);
  /* a shadow map's colour is never read here (only its depth; `shadowMap.transmitted` is off), yet three.js makes it four bytes a pixel, as much
     again as the depth: one byte, a quarter (WebGPU has no pass without it here). 64 MB → 16 on the high preset */
  const SN = THREE.ShadowNode.prototype,
    target = SN.setupRenderTarget;
  SN.setupRenderTarget = function (shadow, builder) {
    const r = target.call(this, shadow, builder);
    r.shadowMap.texture.format = THREE.RedFormat;
    return r;
  };
  csm = new THREE.CSMShadowNode(sun, { cascades: 3, maxFar: 4000, mode: 'practical', lightMargin: 900 });
  csm.fade = true;
  sun.shadow.shadowNode = CARSH.init(csm);
  camera.layers.enable(CARS.LAYER);

  const B = GAME.boot(),
    S = B.S,
    p = B.p;
  CFG.cars = B.ev.n;
  WECACHE.apply(); // a race that was on goes on, on its own track; else the event picked, or a first one
  const t0 = performance.now();
  TRACK = TRACKGEN.build(p);
  const t1 = performance.now();
  MAP.build(TRACK, p, { camp: !B.base && B.ev.mins >= CAMP.MINS });
  const t2 = performance.now();
  if (!QS.has('az')) {
    if (MAP.sea) VIEW.az = MAP.sea.quay ? MAP.sea.a + 0.36 : MAP.sea.a + Math.PI + 0.45;
    if (MAP.city && !MAP.sea) VIEW.az = MAP.city.dir + Math.PI + 0.12;
  } // the sea, the towers: behind the track
  U.low.value = MAP.lowY;
  SKY.init(scene, sun);
  TERRAIN.build(scene);
  TRACKMESH.build(scene, TRACK);
  WATER.build(scene);
  TOWN.build(scene);
  BOATS.build(scene);
  PITS.build(scene, TRACK);
  STANDS.build(scene);
  FENCES.build(scene, TRACK);
  TVCAM.build(scene);
  WHEEL.build(scene);
  CAMP.build(scene);
  MARKS.build(scene);
  RECOV.build(scene);
  LIGHTS.build(scene, TRACK);
  WEATHER.init(scene);
  if (B.base) {
    HQV.build(scene);
    HUD.on = false;
    if (!QS.has('cam')) CFG.cam = 'base';
  }
  ACTION.begin(scene, TRACK, B.ev);
  if (S)
    try {
      GAME.resume(S);
    } catch (e) {
      console.warn('resume', e);
      try {
        SAVE.setAside(Date.now());
      } catch (q) {}
    }
  if (B.base) PADDOCK.open();
  CAMS.build(TRACK);
  console.log(
    `track ${JSON.stringify(p)}: plan ${(t1 - t0).toFixed(0)} ms, land ${(t2 - t1).toFixed(0)} ms, meshes ${(performance.now() - t2).toFixed(0)} ms, ${MAP.trees.length / 5} trees, ${(MAP.houses.length + MAP.blocks.length + MAP.farBlocks.length) / 8} houses, ${LIGHTS.masts.length} masts, weather ${WEATHER.kind}`
  );
  PIPE.scene = THREE.TSL.pass(scene, camera, { samples: CFG.samples });
  PIPE.rp = new THREE.RenderPipeline(renderer);
  PIPE.bloom = THREE.bloom(PIPE.scene, 0.16, 0.5, 1.4);
  const pic = CFG.dof ? LENS.build(PIPE.scene) : PIPE.scene;
  PIPE.rp.outputNode = CFG.bloom ? pic.add(PIPE.bloom) : pic;
  ready = true;
  addEventListener('resize', resize);
  WEATHER.update(0);
  updateEnvironment();
  resize();
  step(0);
  renderer
    .init()
    .then(warm)
    .then(settle)
    .catch(e => console.warn('shader warm-up', e))
    .then(() => {
      TOWN.free();
      shadersReady = true;
      renderer.setAnimationLoop(frame);
    });
}
/* every shader is made under the splash, also those of what is not seen yet: a cut must not stutter */
/* every shader before the splash goes (the user, 2026-12-09: the wallpaper hung once or twice just after it came up): what is hidden is shown
   while it compiles (the other grain of a house, the near crowd, the garages' things), and an instanced mesh with none drawn yet shows one
   (the pit crews: their shadow's shader); then one whole frame is drawn — the shadows' depth shaders, the bloom, the lens and the output
   are only made by drawing. The things were hidden again before the compile got to them (it went on after the call returned) */
async function warm() {
  const H = [],
    C = [],
    F = [];
  scene.traverse(o => {
    if (!o.visible) {
      H.push(o);
      o.visible = true;
    }
    if (o.isInstancedMesh && o.count === 0) {
      C.push(o);
      o.count = 1;
    }
    if (o.frustumCulled) {
      F.push(o);
      o.frustumCulled = false;
    }
  }); // (behind the camera too: the compile skips what it does not see)
  try {
    await PIPE.scene.compileAsync(renderer);
    placeCamera(0);
    paint();
  } finally {
    for (const o of H) o.visible = false;
    for (const o of C) o.count = 0;
    for (const o of F) o.frustumCulled = true;
  }
}
/* then a few frames more under the splash, each waited for until the card has done it (the user, 2026-12-11: a hitch or two as the picture came up):
   the card was still at the first frame's work — the driver's own compiling, the shadows' maps — and the fourth frame's write of the trees'
   instances waited 400 ms on it (UHD 770; no shader was made after the warm-up) */
async function settle() {
  const d = renderer.backend.device;
  if (!d) return;
  for (let i = 0; i < SETTLE; i++) {
    placeCamera(0);
    paint();
    await d.queue.onSubmittedWorkDone();
  }
} // WebGPU only: WebGL waits on each call as it goes (and the tests' SwiftShader takes seconds a frame)
const SETTLE = 4;
function resize() {
  const w = innerWidth,
    h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  VIEW.fit = VIEW.shT = 0;
  VIEW.shift = -1;
  placeCamera(0);
}

/* ---- the camera ---- */
const SHADOW_T = 4;
const VIEW = {
    az: CFG.az * DEG,
    fit: 0,
    s: CFG.s,
    pos: new V3(),
    tgt: new V3(),
    look: new V3(),
    near: 0,
    sh: 0,
    asp: 0,
    was: new V3(),
    shT: 0,
    n: 0,
    rain: 1,
    fov: 1,
    fv: 0,
  },
  _v = new V3();
const pt = (s, o, dy, out) => {
  const N = TRACK.N,
    f = (((s / TRACK.ds) % N) + N) % N,
    i = Math.floor(f),
    j = (i + 1) % N,
    u = f - i;
  return out.set(
    lerp(TRACK.x[i], TRACK.x[j], u) - TRACK.tz[i] * o,
    lerp(TRACK.y[i], TRACK.y[j], u) + dy,
    lerp(TRACK.z[i], TRACK.z[j], u) + TRACK.tx[i] * o
  );
};
/* the whole track in the frame from the direction `dir`: the look-at point and the distance that hold every part of it */
function fitTrack(dir) {
  const t = Math.tan((camera.fov / 2) * DEG),
    f = dir.clone().negate(),
    r = new V3().crossVectors(f, new V3(0, 1, 0)).normalize(),
    u = new V3().crossVectors(r, f),
    c = new V3();
  for (let i = 0; i < TRACK.N; i++) c.y += TRACK.y[i] / TRACK.N;
  let d = 2500;
  const see = [];
  for (let i = 0; i < TRACK.N; i += 8) see.push([TRACK.x[i], TRACK.y[i], TRACK.z[i]]);
  for (const p of MAP.piers) see.push([p[0], MAP.sea.y, p[1]]); // a harbour belongs in the picture
  for (let it = 0; it < 16; it++) {
    let x0 = 1e9,
      x1 = -1e9,
      y0 = 1e9,
      y1 = -1e9;
    for (const p of see) {
      _v.set(p[0], p[1], p[2]).sub(c);
      const z = d - _v.dot(dir),
        a = _v.dot(r) / z,
        b = _v.dot(u) / z;
      x0 = Math.min(x0, a);
      x1 = Math.max(x1, a);
      y0 = Math.min(y0, b);
      y1 = Math.max(y1, b);
    }
    {
      const h = y1 - y0;
      y1 += h * MAP.B.head;
      y0 -= h * MAP.B.foot;
    }
    c.addScaledVector(r, ((x0 + x1) / 2) * d).addScaledVector(u, ((y0 + y1) / 2) * d);
    d *= lerp(1, Math.max((x1 - x0) / 2 / (t * camera.aspect * 0.9), (y1 - y0) / 2 / (t * 0.88)), 0.8);
  }
  VIEW.fit = d;
  VIEW.tgt.copy(c);
}
/* ?on=boat2:3 — the fourth nearest boat of kind 2 to the point s; also house, block5, tree0, mast, post, mark, screen, park0 (1: tents), span0 (1: a footbridge), stand0…3 by its roof, tyres, gate: models seen close */
function spot(out) {
  const [, name, kind, i] = /^([a-z]+)(\d*):?(\d*)$/.exec(QS.get('on')),
    at = [],
    put = (x, z, k, y) => {
      if (kind === '' || +kind === k) at.push([x, z, y, Math.hypot(x - out.x, z - out.z)]);
    },
    flat = a => {
      for (let j = 0; j < a.length; j += 8) put(a[j], a[j + 1], a[j + 7], groundH(a[j], a[j + 1]) + a[j + 5] * 0.5);
    };
  const own = {
    post: [MAP.posts, () => 0, 2],
    mark: [MAP.marks, () => 0, 1],
    screen: [MAP.screens, () => 0, 6],
    tower: [(MAP.cams || []).filter(c => c.kind === 0), () => 0, 4],
    wheel: [MAP.wheel ? [MAP.wheel] : [], () => 0, 28],
    gate: [MAP.gates || [], () => 0, 1],
    rec: [RECOV.sets.map(S => ({ x: S.mid.x, z: S.mid.z })), () => 0, 1],
    camp: [(MAP.camps || []).map(c => ({ x: c.x + (c.vx * c.D) / 2, z: c.z + (c.vz * c.D) / 2 })), () => 0, 3],
    crane: [(MAP.cams || []).filter(c => c.kind >= 1), c => c.kind - 1, 3],
    park: [MAP.parks, q => +q.camp, 1],
    stand: [MAP.stands, q => q.roof, 5],
  }[name];
  if (own) for (const q of own[0]) put(q.x, q.z, own[1](q), groundH(q.x, q.z) + own[2]);
  else if (name === 'pitsign') (PITS.signAt || []).forEach((q, k) => put(q[0], q[2], k, q[1] + 2));
  else if (name === 'span')
    for (const q of MAP.spans) put((q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2, +q.foot, q.y + 5);
  else if (name === 'tyres') {
    for (const W of MAP.walls)
      for (let m = 0; m < W.n; m += 12) if (W.kind[m] === WALL.tyres) put(W.x[m], W.z[m], 0, W.y[m] + 0.8);
  } else if (name === 'boat') for (const b of MAP.boats) put(b[0], b[1], b[4], MAP.sea.y + b[3] * 0.1);
  else if (name === 'mast') for (const m of LIGHTS.masts) put(m.x, m.z, 0, m.y + m.h * 0.8);
  else if (name === 'tree')
    for (let j = 0; j < MAP.trees.length; j += 5)
      put(MAP.trees[j], MAP.trees[j + 1], MAP.trees[j + 2], groundH(MAP.trees[j], MAP.trees[j + 1]) + 4);
  else flat(name === 'house' ? MAP.houses : MAP.blocks);
  const p = at.sort((a, b) => a[3] - b[3])[Math.min(at.length - 1, +i)];
  if (p) out.set(p[0], p[2], p[1]);
}
/* the shadows' offsets (the user's telephone: a car's shadow stood metres off it, and stripes lay across the road at a low sun). Every cascade
   has the sun's shadow camera, 9000 m deep, and CSM multiplies the bias by the cascade's number: -0.0004 was 3.6, 7.2 and 10.8 m along the
   light, and the sun at 10° drew a shadow 20 m and more away from what cast it, its near part gone. Now next to nothing along the light, and
   along the surface's normal 1.5 of the cascade's texels: enough at any height of the sun, and it never lifts a shadow off its car */
const SHADOW_BIAS = -0.000002,
  SHADOW_NB = 1.5,
  SH_P = new V3(),
  SH_F = new V3(),
  SH_D = new V3(),
  SH_UP = new V3(0, 1, 0),
  SH_O = new THREE.Matrix4(),
  SH_I = new THREE.Matrix4();
/* which cascades draw their map this frame: moving, the near one every frame, the next every second, the far one every fourth; after a cut all three.
   Never the two far ones in one frame (the user's UHD 770, 2026-12-10: the card's time 28 ms a frame on average, 42 at the 95th — every fourth frame
   drew all three maps): the next on frames 0 and 2 of four, the far one on frame 1.
   The two far ones leave the cars out (CARS.LAYER): those are CARSH's — but from overhead, where CARSH is off and a car is a few pixels long, a shadow a
   frame or three late is not seen: there they keep them (else the cars far off had none) */
function shadowsDue(cut, live, moved) {
  csm.lights.forEach((l, i) => {
    l.shadow.autoUpdate = false;
    l.shadow.camera.layers.mask = !i || CFG.cam === 'over' ? 1 | (1 << 30) | (1 << CARS.LAYER) : 1 | (1 << 30);
    if (
      cut ||
      ((live || moved) && (i === 0 || (CFG.perf.far !== false && (i === 1 ? VIEW.n % 2 === 0 : VIEW.n % 4 === 1))))
    )
      l.shadow.needsUpdate = true;
    l.shadow.normalBias = (SHADOW_NB * (l.shadow.camera.right - l.shadow.camera.left)) / l.shadow.mapSize.width;
  }); // (a mask of layer 0 alone would be taken for "the camera's")
  CARSH.fit();
}
/* the cars' own shadow map. The user, 2026-12-06: shadows jumped back and forth under some cars — the cascades past the near one are drawn every second and fourth
   frame, and through a long lens a car 40–400 m off is in them: its shadow stayed 1–3 frames behind it, 3 m at 200 km/h. Drawing those cascades every frame
   cost the UHD 770 a sixth of a frame (the woods and the land are in them). So the cars are left out of them and drawn every frame into a map of their own,
   fitted to the cars on the screen past the near cascade (which keeps them, drawn every frame): a few draws. Read past where the near cascade begins to fade, in its
   box only, the darker of it and the cascades' (as one light's two pictures of the same shade: a product counted a car twice where the cascades blend, light in
   the middle, and over a building's shade too); its strength the sun's, which the weather turns down (it was cloned once) */
const CARSH = {
  init(cs) {
    const T = THREE.TSL,
      L = (this.light = new THREE.Object3D()),
      G = T.renderGroup;
    L.target = new THREE.Object3D();
    L.castShadow = true;
    L.shadow = sun.shadow.clone();
    L.shadow.autoUpdate = false;
    L.shadow.camera.layers.set(CARS.LAYER);
    scene.add(L, L.target);
    const car = T.shadow(L, L.shadow),
      M = T.uniform(L.shadow.matrix).setGroup(G);
    this.on = T.uniform(0).setGroup(G);
    this.a = T.uniform(1e9).setGroup(G);
    return T.Fn(() => {
      const r = cs.toVar(),
        d = T.positionView.z.negate();
      T.If(this.on.greaterThan(0.5).and(d.greaterThan(this.a)), () => {
        const p = M.mul(T.vec4(T.positionWorld, 1));
        T.If(p.x.greaterThan(0).and(p.x.lessThan(1)).and(p.y.greaterThan(0)).and(p.y.lessThan(1)), () => {
          r.assign(T.min(r, car));
        });
      });
      return r;
    })();
  },
  /* every frame: the box over the cars on the screen past where the near cascade begins to fade, in the sun's frame as CSM makes it, snapped to its texels */
  fit() {
    const L = this.light,
      S = L && L.shadow,
      Q = csm._cascades;
    if (!S) return;
    S.intensity = sun.shadow.intensity;
    this.on.value = 0;
    if (!sun.castShadow || !Q.length || !CARS.list || CFG.cam === 'over' || PERF.flags.carsh === false) return;
    const n = camera.near,
      f = Math.min(csm.maxFar, camera.far),
      y = Q[0].y,
      m = 0.25 * y * y,
      a = n + (y - m / 2) * (f - n),
      C = camera.position;
    this.a.value = a;
    SH_D.subVectors(sun.target.position, sun.position).normalize();
    SH_O.lookAt(sun.position, sun.target.position, SH_UP);
    SH_I.copy(SH_O).invert();
    camera.getWorldDirection(SH_F);
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = Infinity,
      y1 = -Infinity,
      z1 = -Infinity;
    for (const v of CARS.list) {
      if (v.gone || v.y === undefined) continue;
      const z = SH_F.x * (v.x - C.x) + SH_F.y * (v.y - C.y) + SH_F.z * (v.z - C.z);
      if (z < a - 6 || z > f + 6) continue;
      SH_P.set(v.x, v.y + 0.6, v.z).project(camera);
      if (Math.abs(SH_P.x) > 1.3 || Math.abs(SH_P.y) > 1.3) continue;
      SH_P.set(v.x, v.y, v.z).applyMatrix4(SH_I);
      x0 = Math.min(x0, SH_P.x);
      x1 = Math.max(x1, SH_P.x);
      y0 = Math.min(y0, SH_P.y);
      y1 = Math.max(y1, SH_P.y);
      z1 = Math.max(z1, SH_P.z);
    }
    if (z1 === -Infinity) return;
    const h = Math.ceil((Math.max(x1 - x0, y1 - y0) / 2 + 3.5) / 8) * 8,
      t = (2 * h) / S.mapSize.width,
      c = S.camera; // 3.5 m: half a car and some; the half-width in steps of 8 m
    const cx = Math.floor((x0 + x1) / 2 / t) * t,
      cy = Math.floor((y0 + y1) / 2 / t) * t;
    SH_P.set(cx, cy, z1 + 900).applyMatrix4(SH_O);
    L.position.copy(SH_P);
    L.target.position.copy(SH_P).add(SH_D);
    L.updateMatrixWorld();
    L.target.updateMatrixWorld();
    c.left = c.bottom = -h;
    c.right = c.top = h;
    c.updateProjectionMatrix();
    S.normalBias = SHADOW_NB * t;
    this.on.value = 1;
    // drawn again only when something in it moved, or the box or the sun did: still cars (parked after the race, the one being painted) cost no pass a frame
    let k =
      cx * 7.1 +
      cy * 3.3 +
      h * 1.7 +
      Math.round(SH_D.x * 2000) * 11 +
      Math.round(SH_D.y * 2000) * 13 +
      Math.round(SH_D.z * 2000) * 17;
    for (const v of CARS.list) {
      if (v.gone || v.y === undefined) continue;
      SH_P.set(v.x, v.y, v.z).applyMatrix4(SH_I);
      if (Math.abs(SH_P.x - cx) < h + 4 && Math.abs(SH_P.y - cy) < h + 4)
        k += v.x * 1.31 + v.y * 2.07 + v.z * 0.73 + (v.a || 0) * 5.3 + (v.off || 0) * 0.37;
    }
    if (k !== this.key) {
      this.key = k;
      S.needsUpdate = true;
    }
  },
};
function placeCamera(dt) {
  const over = CFG.cam === 'over',
    see = 1350 / WEATHER.cur.haze ** 0.35;
  U.veil.value = over ? 0 : 1 / see;
  let near = 1,
    far = LENS.tall || over ? 12000 : see * 2.2,
    sh = 900,
    focus = 90,
    long = 0.1;
  U.haze.value = (CFG.cam === 'over' ? 0.32 : 1) * WEATHER.cur.haze * MAP.B.air;
  const el = (CFG.el || (CFG.cam === 'over' ? MAP.B.el : 20)) * DEG;
  if (CFG.cam === 'over') {
    camera.fov = 14;
    const dir = new V3(Math.cos(el) * Math.cos(VIEW.az), Math.sin(el), Math.cos(el) * Math.sin(VIEW.az));
    if (!VIEW.fit) fitTrack(dir); // a long lens from far off: nearly isometric (the user's overview)
    const d = (VIEW.fit * 100) / CFG.zoom;
    camera.position.copy(VIEW.tgt).addScaledVector(dir, d);
    camera.lookAt(VIEW.tgt);
    near = d * 0.35;
    far = d + 9000;
    sh = d * 1.9;
  } else if (CFG.cam === 'fly') {
    camera.fov = 48;
    VIEW.s += dt * 42;
    pt(VIEW.s, 4, 15, VIEW.pos);
    pt(VIEW.s + 85, 0, 1, VIEW.tgt);
    VIEW.pos.y = Math.max(VIEW.pos.y, groundH(VIEW.pos.x, VIEW.pos.z) + 5);
    near = 0.8;
    sh = 750;
    const k = dt ? 1 - Math.exp(-dt * 2.4) : 1;
    camera.position.lerp(VIEW.pos, k);
    VIEW.look.lerp(VIEW.tgt, k);
    camera.lookAt(VIEW.look);
  } else if (CFG.cam === 'base') {
    // the team's base, slowly round it
    const a = camera.aspect,
      up = clamp((1.3 - a) / 0.85, 0, 1),
      F = lerp(32, 46, up),
      wide = Math.tan(27 * DEG) / Math.tan(Math.atan(Math.tan((F / 2) * DEG) * a)); // a screen held upright: a wider lens, from further off and higher up — the grounds nearly as wide as a desktop sees them, the tall screen filled with them, not with sky
    camera.fov = F;
    VIEW.az += dt * 0.018;
    const [cx, cz] = MAP.hqC || [0, 0],
      D = QS.has('dist') ? parseFloat(QS.get('dist')) : 250 * Math.max(1, wide) ** 0.6,
      e = lerp(0.36, 0.66, up);
    VIEW.tgt.set(cx, groundH(cx, cz) + 6, cz);
    camera.position.set(
      cx + Math.cos(e) * Math.cos(VIEW.az) * D,
      VIEW.tgt.y + Math.sin(e) * D,
      cz + Math.cos(e) * Math.sin(VIEW.az) * D
    );
    camera.position.y = Math.max(camera.position.y, groundH(camera.position.x, camera.position.z) + 20);
    camera.lookAt(VIEW.tgt);
    near = 2;
    sh = Math.max(700, D + 350);
    focus = D;
  } else if (CFG.cam === 'tv' || CFG.cam === 'heli' || CFG.cam === 'car') {
    CAMS.update(dt);
    near = CAMS.near;
    sh = CAMS.sh;
    focus = CAMS.far;
    long = CAMS.long;
  } else {
    // round the point s of the track; az 0: from ahead of it, looking back
    camera.fov = 34;
    pt(CFG.s, 0, 1, VIEW.tgt);
    if (QS.has('on')) spot(VIEW.tgt);
    const i = MAP.si(TRACK, CFG.s),
      a = VIEW.az + Math.atan2(TRACK.tz[i], TRACK.tx[i]),
      D = CFG.dist;
    camera.position.set(
      VIEW.tgt.x + Math.cos(el) * Math.cos(a) * D,
      VIEW.tgt.y + Math.sin(el) * D,
      VIEW.tgt.z + Math.cos(el) * Math.sin(a) * D
    );
    camera.position.y = Math.max(camera.position.y, groundH(camera.position.x, camera.position.z) + 2);
    camera.lookAt(VIEW.tgt);
    near = Math.max(0.5, D * 0.08);
    sh = D * 4 + 500;
    focus = D;
    long = 0.3;
  }
  PITS.tv(ACTION.R, CFG.cam === 'tv' ? CAMS.shot : null); // the garage of a car in its stop worked out while the broadcast looks at it
  /* the paint's panel stands on the left: the picture moves right of it; on a telephone held upright the panel is the lower half: the picture moves up */
  const pa = typeof PADDOCK !== 'undefined' && PADDOCK.aside,
    BC = document.body.classList,
    aside = !pa ? 0 : BC.contains('phone') && !BC.contains('flat') ? 2 : 0.22;
  if (aside !== VIEW.shift) {
    VIEW.shift = aside;
    const W = innerWidth,
      H = innerHeight;
    if (aside === 2) camera.setViewOffset(W, H, 0, H * 0.16, W, H);
    else if (aside) camera.setViewOffset(W, H, -W * aside, 0, W, H);
    else camera.clearViewOffset();
  } // 2: upwards (VIEW.shift −1 is "to be worked out", resize)
  if (CFG.dof) LENS.set(focus, over ? 0 : long);
  if (
    !VIEW.near ||
    Math.abs(far / camera.far - 1) > 0.03 ||
    Math.abs(near / VIEW.near - 1) > 0.02 ||
    sh !== VIEW.sh ||
    VIEW.asp !== camera.aspect ||
    Math.abs(camera.fov / VIEW.fov - 1) > 0.02
  ) {
    VIEW.fov = camera.fov;
    camera.near = VIEW.near = near;
    camera.far = far;
    VIEW.sh = sh;
    VIEW.asp = camera.aspect;
    camera.updateProjectionMatrix();
    csm.maxFar = sh;
    if (csm.mainFrustum) csm.updateFrustums();
  } else if (camera.fov !== VIEW.fv) camera.updateProjectionMatrix();
  VIEW.fv = camera.fov;
  // shadows: cars move in every picture, so the near cascade is drawn every frame, the next every second, the far one every fourth;
  // after a cut (the camera somewhere else, or a frame drawn out of the loop) all three at once, or the far ones would show the last shot's
  const cut =
    !dt || camera.position.distanceToSquared(VIEW.was) > 25 || Math.abs(camera.fov - (VIEW.wasFov || camera.fov)) > 4;
  VIEW.was.copy(camera.position);
  VIEW.wasFov = camera.fov;
  // from above (the whole track, the base) the cars' shadows are too small to see: there a still view draws its shadows once in SHADOW_T s
  const live = CFG.cam === 'tv' || CFG.cam === 'heli' || CFG.cam === 'car',
    moved = cut || camera.position.distanceToSquared(VIEW.pre || VIEW.was) > 1e-6 || (VIEW.shT -= dt) <= 0;
  (VIEW.pre || (VIEW.pre = new V3())).copy(camera.position);
  if (moved) VIEW.shT = SHADOW_T;
  VIEW.n++;
  VIEW.rain = CFG.cam === 'over' ? near / 11 : 1;
  const H = renderer.domElement.height,
    f = 2 * Math.tan((camera.fov / 2) * DEG);
  U.ppm.value = H / f;
  U.px.value = H / 1080;
  const fl = 2 * Math.tan((Math.max(camera.fov, CFG.lodFov) / 2) * DEG);
  camera.updateMatrixWorld();
  shadowsDue(cut, live, moved);
  TERRAIN.lod(camera.position, H, fl);
  TOWN.lod(camera.position, H / fl);
  KIT.see(camera.position, H / fl);
  CARS.update(camera.position, H / f);
  LABELS.update(dt);
}

/* ---- the time of day ---- */
function updateEnvironment() {
  const sp = sunPosition(getNow(), CFG.lat, CFG.lon),
    k = skyAt(sp.elev),
    dirOf = (az, el) =>
      new V3(Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), -Math.cos(az * DEG) * Math.cos(el * DEG));
  ENV.elev = sp.elev;
  const dir = dirOf(sp.az, Math.max(sp.elev, 3.5))
    .lerp(dirOf(sp.az + 160, 42), smoothstep(-3, -8, sp.elev))
    .normalize();
  ENV.night = smoothstep(0, -9, sp.elev);
  sun.position.copy(dir).multiplyScalar(3000);
  U.sunDir.value.copy(dir);
  U.sun.value.copy(k.sun).multiplyScalar(k.si);
  U.hor.value.copy(k.hor);
  U.zen.value.copy(k.zen);
  U.night.value = ENV.night;
  U.lamp.value = smoothstep(3, -3, sp.elev + (WEATHER.cur.over > 0.95 ? 3 : 0));
  const eye = 1 + 0.55 * smoothstep(17, 2, sp.elev) + 0.8 * smoothstep(-3, -10, sp.elev);
  U.skyK.value = 1.35 / eye ** 1.2;
  renderer.toneMappingExposure = parseFloat(QS.get('exp') || '1') * eye; // the eye opens up as the light goes
  // the weather on top: less sun, a flatter and greyer light from the whole sky
  const w = WEATHER.cur,
    g = (k.hs.r + k.hs.g + k.hs.b) / 3;
  k.hs.lerp(_ca.setRGB(g, g * 1.02, g * 1.06), w.over * 0.75);
  if (MAP.B.sky) U.hor.value.lerp(_ca.setHex(MAP.B.sky), 0.45 * smoothstep(0, 12, sp.elev));
  U.sun.value.multiplyScalar(w.sun);
  const hi = k.hi * lerp(1, 1.12, w.over);
  U.hs.value.copy(k.hs).multiplyScalar(hi);
  sun.shadow.intensity = lerp(1, 0.55, w.over);
  hemi.color.copy(k.hs);
  hemi.groundColor.copy(k.hg);
  hemi.intensity = hi + WEATHER.flash * 3;
}

/* ---- main loop ---- */
let envT = 0,
  splash = document.getElementById('splash');
/* the frame limit: Wallpaper Engine's own (applyGeneralProperties), else 60 (a browser drew 158 a second on a 165 Hz screen: nearly three
   times the work for nothing), ?fps= to measure (0: none). On a clock of its own: a step of n of the screen's frames when that is within
   5 % over the limit and 25 % under it — the frames stay even (60 out of 165 Hz would come 2 and 3 apart and judder; it gives 55; 120 and 240
   give 60), else the limit's own step, never over it. A frame that comes late is drawn at once: a card that is slow loses nothing waiting.
   In Wallpaper Engine its limit exactly, the step its own (the user: 60 there, as every other wallpaper, not 55 on a 165 Hz screen).
   A step of whole screen frames is counted from the frame just shown, and the screen's rate is the mean of the intervals near their median
   (2026-12-16): a browser gives the time in tenths of a millisecond, so at 60 Hz the median is 16.7, and the error added up step after step
   until a frame was left out — one every 8 s at 60 Hz, one a second at 165 */
const VSYNC = {
  last: 0,
  d: [],
  hz: 60,
  due: 0,
  tick(ms) {
    const d = ms - this.last;
    this.last = ms;
    if (d > 2 && d < 50) {
      this.d.push(d);
      if (this.d.length >= 90) {
        const s = this.d.sort((a, b) => a - b);
        const m = s[s.length >> 1],
          near = s.filter(x => Math.abs(x - m) < m * 0.25);
        this.hz = (1000 * near.length) / near.reduce((a, b) => a + b, 0);
        this.d = [];
      }
    }
  },
  skip(ms) {
    if (!(fpsLimit > 0)) return false;
    const vs = 1000 / this.hz,
      want = 1000 / fpsLimit,
      snap = Math.max(1, Math.round(want / vs)) * vs,
      whole = !CFG.we && snap >= want * 0.95 && snap <= want * 1.25;
    if (ms < this.due - vs * 0.5) return true;
    if (whole) {
      this.due = ms + snap;
      return false;
    }
    this.due += want;
    if (this.due <= ms) this.due = ms + want;
    return false;
  },
};
function step(dt) {
  T += dt;
  U.T.value = T;
  if (splash && shadersReady && T > 0.4) {
    const s = splash;
    splash = null;
    s.classList.add('off');
    setTimeout(() => s.remove(), 700);
    WIPE.open();
  }
  if (!splash) {
    SAVEIO.tick();
    HELLO.tick(dt);
  }
  WEATHER.update(dt);
  BOATS.update(dt);
  ACTION.step(dt);
  if ((envT -= dt) <= 0 || WEATHER.flash > 0.02) {
    envT = 0.5;
    updateEnvironment();
  }
}
function paint() {
  ACTION.beams();
  PIPE.rp.render();
}
/* The picture's resolution follows the frame rate. A frame is spent on pixels (measured: half the resolution halves it; the blur of
   the lens costs nothing to speak of), and the long lens beside the track fills them with layer on layer of trees and stands — on a
   telephone those shots ran slow (the user). So when frames run long the picture is drawn smaller and stretched, and grows back when
   there is time to spare; a step back up that does not hold makes the next one wait longer. ?res=0.7 fixes it.
   Only when it is the card that is late (2026-12-16: an RTX 5080 at 1.5 ms a frame was drawn at 0.7 of its pixels, the frames late for the
   screen's own uneven pace): how long the card takes to be done with a frame is looked at (`probe`), and while that is under `IDLE` of the
   frame's time fewer pixels would win nothing — the picture stays whole, and one drawn smaller grows back. Where it cannot be told (WebGL) the
   frames alone decide, as before. */
const RES = {
  k: 1,
  base: 1,
  min: 0.5,
  d: [],
  all: [],
  t: 0,
  age: 0,
  wait: 6,
  calm: 0,
  up: -1e9,
  hz: 60,
  auto: !QS.has('res'),
  IDLE: 0.6,
  SOON: 3,
  EVERY: 4,
  g: [],
  w: [],
  spare: false,
  n: 0,
  asked: false,
  /* after a frame is handed over: every EVERY-th one, when the card has done it (its own time, its queue and the browser's part) */
  probe() {
    const d = this.auto && renderer.backend.device;
    if (!d || this.asked || ++this.n % this.EVERY) return;
    const t = performance.now(),
      done = () => (this.asked = false);
    this.asked = true;
    d.queue.onSubmittedWorkDone().then(() => {
      this.g.push(performance.now() - t);
      done();
    }, done);
  },
  /* what the card takes, against a frame `step` ms long: `idle` — most of the frame is left, fewer pixels would win nothing; `room` — it would be
     even a step up. By the quick ones of the last second's looks: a busy processor only ever adds to a look, the card's own time is under them
     all. `spare`: the page's own work (`w`, ms a frame) leaves as much — a late frame is then neither's fault (AUTOQ) */
  look(step) {
    const at = (a, q) => a.sort((x, y) => x - y)[Math.floor(a.length * q)],
      most = step * this.IDLE,
      t = this.g.length ? at(this.g, 0.2) : Infinity,
      up = Math.min(1, this.k + 0.1) / this.k,
      r = { idle: t < most, room: t * up * up < most };
    this.spare = r.idle && this.w.length > 2 && at(this.w, 0.5) < most;
    this.g = [];
    this.w = [];
    return r;
  },
  init() {
    this.base = renderer.getPixelRatio();
    if (!this.auto) this.set(clamp(parseFloat(QS.get('res')) || 1, 0.3, 1));
  },
  set(k) {
    k = Math.round(k * 20) / 20;
    if (k === this.k) return;
    this.k = k;
    renderer.setPixelRatio(this.base * k);
    if (ready) resize();
  },
  /* dt: seconds since the last frame drawn. Judged once a second by the median frame of that second: one long frame (a shader compiled,
     the paddock opened) says nothing. The rate to hold is the display's own where it shows (frames that come at 40 … 58 a second at their
     best), else 60, and never more than Wallpaper Engine allows. */
  tick(dt) {
    if (!this.auto || !(dt > 0)) return;
    dt = Math.min(dt, 0.25);
    this.age += dt;
    if (this.age < 4) return;
    this.d.push(dt);
    if ((this.t += dt) < 1) return;
    this.t = 0;
    const D = this.d.sort((a, b) => a - b),
      med = D[D.length >> 1],
      best = 1 / D[Math.floor(D.length * 0.1)];
    this.d = [];
    if (this.k === 1 && best > 40 && best < 58) this.hz = lerp(this.hz, best, 0.3);
    else if (best >= 58) this.hz = 60;
    const want = Math.min(this.hz, fpsLimit > 0 ? fpsLimit : 60),
      fps = 1 / med,
      { idle, room } = this.look(1000 / want);
    if (fps < want * 0.8 && this.k > this.min && !idle) {
      if (this.age - this.up < 5) this.wait = Math.min(120, this.wait * 2);
      this.set(Math.max(this.min, this.k - (fps < want * 0.55 ? 0.2 : 0.1)));
      this.calm = 0;
    } else if ((fps > want * 0.93 || room) && this.k < 1) {
      if (++this.calm >= (room ? this.SOON : this.wait)) {
        this.set(Math.min(1, this.k + 0.1));
        this.up = this.age;
        this.calm = 0;
      }
    } else this.calm = 0;
  },
};
/* `auto` measured (the user, 2026-12-11: by the card's name alone an unusual card is a guess): a card `weakGPU` does not know starts on the full
   picture, and in its first race, a minute past the green (the start, the field together, is its heaviest: the review), the frames of `WIN` s are
   looked at, `WARM` s on — the page hidden, paused or a frame over `STALL` s (the raw time, before the loop clamps it) start them again. Slow: over
   `LATE` of the frames longer than 1.5 of the frame limit's step (not the display's: vsync makes 2 and 3 of a 144 Hz screen's at a limit of
   60, and a median sat on them; nor RES's rate, which follows a slow card down), or RES at 0.8 or less all that time → the low preset, kept for
   that card in pw.autoq, and the page starts again — unless for most of that time both the card and the page had time to spare (RES.spare,
   2026-12-16: the screen's own uneven pace is not a slow card). On time: the full picture kept for it, not measured again. Not under the tests but ?autoq. */
const AUTOQ = {
  d: [],
  k: [],
  s: [],
  age: 0,
  WARM: 5,
  WIN: 20,
  STALL: 0.5,
  LATE: 0.15,
  AFTER: 60,
  on() {
    const R = typeof ACTION !== 'undefined' && ACTION.R;
    return (
      CFG.quality === 'auto' &&
      !CFG.low &&
      !CFG.autoq &&
      (!navigator.webdriver || QS.has('autoq')) &&
      typeof GAME !== 'undefined' &&
      GAME.mode === 'race' &&
      !!R &&
      !R.over &&
      R.t > R.go + this.AFTER
    );
  },
  reset() {
    this.age = 0;
    this.d.length = this.k.length = this.s.length = 0;
  },
  tick(dt) {
    if (this.done || !this.on()) return;
    if (paused || document.hidden || !(dt > 0) || dt > this.STALL) {
      this.reset();
      return;
    }
    this.age += dt;
    if (this.age < this.WARM) return;
    this.d.push(dt);
    this.k.push(RES.k);
    this.s.push(RES.spare);
    if (this.age < this.WARM + this.WIN) return;
    const step = 1 / (fpsLimit > 0 ? fpsLimit : 60),
      late = this.d.filter(x => x > step * 1.5).length / this.d.length,
      spare = this.s.filter(x => x).length > this.s.length / 2,
      slow = !spare && (late > this.LATE || (RES.auto && Math.max(...this.k) <= 0.8));
    this.done = true;
    const rec = { gpu: CFG.gpu, q: slow ? 'low' : 'high', late: +late.toFixed(3), res: RES.k };
    console.log('auto quality: ' + JSON.stringify(rec));
    try {
      localStorage.setItem('pw.autoq', JSON.stringify(rec));
    } catch (e) {
      return;
    }
    if (slow) {
      GAME.save();
      this.restart();
    }
  },
  restart() {
    location.reload();
  },
};
/* ---- How fast it runs: for the developer tools (in Wallpaper Engine: Settings → General → CEF devtools port, open it in Chrome) ----
     perfReport(60)   measures 60 s and logs a summary: frame times (average, 95th percentile, the longest), hitches (frames over two
                      vsyncs, and over 1.5 frames of the limit: at 30 every frame is one at 60), the processor's part in a frame (the race's steps, the drawing's commands), draw calls, triangles, the
                      resolution RES settled on, the preset. The card's own time is not measured here: the frame time says it. */
const PERF = {
  recs: [],
  flags: (() => {
    try {
      return JSON.parse(localStorage.getItem('pw.perf') || '{}') || {};
    } catch (e) {
      return {};
    }
  })(),
  sample(ms, sim, draw) {
    const I = renderer.info.render;
    for (const r of this.recs) {
      if (r.last) r.frame.push(ms - r.last);
      r.last = ms;
      r.sim.push(sim);
      r.draw.push(draw);
      r.calls.push(I.drawCalls || I.calls || 0);
      r.tris.push(I.triangles || 0);
      r.res.push(RES.k);
      if (GPU.timing) r.gpu.push(GPU.ms);
    }
  },
};
/* the card's own time (as in ../Motherbase): WebGPU's timestamp queries, every pass of the last frame, read twice a second — only when asked, it costs a little:
     perfFlags({ gputime: true })   once, then reload (F5 in the devtools); perfReport then says gpuMs
     perfFlags({ gputime: true, shadows: false })   and so bloom: false, dof: false (the lens's blur), carsh: false (the cars' own shadow map),
                                    far: false (the two far cascades drawn only at a cut), treesh: false (no tree casts a shadow):
                                    one thing off for a measurement on the card that is slow (core.js reads them)
     perfFlags({})                  back to normal
   kept in localStorage (Wallpaper Engine passes no address); ?gputime=1 does the same in a browser */
const GPU = {
  timing: QS.get('gputime') === '1' || PERF.flags.gputime === true,
  ms: 0,
  tsT: 0,
  read(ms) {
    if (!this.timing || ms - this.tsT < 500 || !renderer.backend.isWebGPUBackend) return;
    this.tsT = ms;
    renderer
      .resolveTimestampsAsync(THREE.TimestampQuery.RENDER)
      .then(v => {
        if (v > 0) this.ms = v;
      })
      .catch(() => {});
  },
};
function perfFlags(f) {
  try {
    localStorage.setItem('pw.perf', JSON.stringify(f || {}));
  } catch (e) {
    return 'localStorage unavailable';
  }
  return 'saved — reload to apply: ' + JSON.stringify(f || {});
}
function perfReport(sec = 30) {
  const r = { frame: [], sim: [], draw: [], calls: [], tris: [], res: [], gpu: [], last: 0 };
  PERF.recs.push(r);
  console.log(`perfReport: measuring ${sec} s…`);
  return new Promise(done =>
    setTimeout(() => {
      PERF.recs.splice(PERF.recs.indexOf(r), 1);
      const avg = a => (a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : null),
        p95 = a => (a.length ? +[...a].sort((x, y) => x - y)[Math.floor(a.length * 0.95)].toFixed(2) : null),
        top = a => (a.length ? +Math.max(...a).toFixed(1) : null);
      const out = {
        backend: renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2',
        preset: CFG.low ? 'low' : 'high',
        samples: CFG.samples,
        shadowMap: CFG.shadowMap,
        size: `${renderer.domElement.width}x${renderer.domElement.height}`,
        resolution: avg(r.res),
        fpsLimit,
        cam: CFG.cam,
        mode: GAME.mode,
        cars: ACTION.R.cars.length,
        weather: WEATHER.kind || '',
        night: +ENV.night.toFixed(2),
        frames: r.frame.length,
        fps: r.frame.length ? +(1000 / avg(r.frame)).toFixed(1) : 0,
        frameMs: avg(r.frame),
        frameMsP95: p95(r.frame),
        frameMsMax: top(r.frame),
        hitches: r.frame.filter(t => t > Math.max(33.4, 1500 / (fpsLimit > 0 ? fpsLimit : 60))).length,
        simMs: avg(r.sim),
        simMsMax: top(r.sim),
        drawMs: avg(r.draw),
        drawMsP95: p95(r.draw),
        drawMsMax: top(r.draw),
        flags: JSON.stringify(PERF.flags),
        gpuMs: GPU.timing ? avg(r.gpu) : 'perfFlags({ gputime: true }) + reload',
        gpuMsP95: GPU.timing ? p95(r.gpu) : null,
        drawCalls: avg(r.calls),
        triangles: avg(r.tris),
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      };
      console.log('perfReport ' + JSON.stringify(out));
      done(out);
    }, sec * 1000)
  );
}
function frame(ms) {
  if (paused) return; // the race does not stop: the time is made up when the frames come back
  if (lastMs && ms - lastMs > 3000) {
    const gap = (ms - lastMs) / 1000 - 0.25;
    lastMs = ms - 250;
    AUTOQ.reset();
    try {
      GAME.catchUp(gap);
    } catch (e) {
      console.warn('time away', e);
    }
  }
  VSYNC.tick(ms);
  if (VSYNC.skip(ms)) return;
  const raw = (ms - lastMs) / 1000,
    el = clamp(raw, 0, 0.25),
    n = Math.max(1, Math.ceil(el / 0.05)),
    t0 = performance.now();
  lastMs = ms;
  for (let i = 0; i < n; i++) step(el / n);
  const t1 = performance.now();
  RES.tick(el);
  AUTOQ.tick(raw);
  placeCamera(el);
  paint();
  RES.probe();
  if (RES.auto) RES.w.push(performance.now() - t0);
  if (PERF.recs.length) PERF.sample(ms, t1 - t0, performance.now() - t1);
  GPU.read(ms);
}
/* Installed as an app, in a browser only (the user, 2026-12-05, as ../Motherbase): the manifest, the touch icon, the theme colour and the
   service worker (sw.js: the network first, a copy kept for no connection) are put in from here, so the page inside Wallpaper Engine
   carries none of them; never from a file, nor under automation (the tests) unless ?app is given (?app=0: never). The browser offers the install itself
   (its menu, the address bar); where it hands the question over (Chromium's beforeinstallprompt) the paddock's strip has a button (APP.ask). */
const APP = { on: false, ask: null, installed: false };
function appInit() {
  if (
    CFG.we ||
    !/^https?:$/.test(location.protocol) ||
    (navigator.webdriver && !QS.has('app')) ||
    QS.get('app') === '0'
  )
    return; // ?app=0: none of it (a developer's browser: the kept ?v=N files would not change under him)
  const add = (tag, o) => {
    const e = document.createElement(tag);
    for (const k in o) e.setAttribute(k, o[k]);
    document.head.appendChild(e);
  };
  add('link', { rel: 'manifest', href: 'manifest.webmanifest' });
  add('link', { rel: 'apple-touch-icon', href: 'icons/icon-192.png' });
  add('meta', { name: 'theme-color', content: '#0d1116' });
  add('meta', { name: 'mobile-web-app-capable', content: 'yes' });
  APP.on = true;
  APP.installed =
    matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    APP.ask = e;
  });
  addEventListener('appinstalled', () => {
    APP.ask = null;
    APP.installed = true;
  });
  if ('serviceWorker' in navigator)
    navigator.serviceWorker.register('sw.js').catch(e => console.warn('service worker: not registered', e));
}
/* the browser's install question, asked when the player presses the button */
function appInstall() {
  const a = APP.ask;
  if (!a) return;
  APP.ask = null;
  a.prompt();
  a.userChoice
    .then(c => {
      if (c && c.outcome === 'accepted') APP.installed = true;
    })
    .catch(() => {});
}
appInit();
SAVEIO.fromLink();
/* once every script has run: a browser's settings (js/settings.js, after this file) are the page's before GAME.boot resumes a career and works
   out the time away (the user, 2026-12-08: the team manager set to pick races, the night away was worked out with it 'off', the default) */
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', init, { once: true });
else init();
