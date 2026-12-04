'use strict';
/* ===== Scene, camera, light, main loop, Wallpaper Engine properties ===== */
let scene, camera, renderer, sun, hemi, csm, TRACK, T = 0, paused = false, fpsLimit = 0, lastMs = 0, ready = false, shadersReady = false;
const PIPE = { rp: null, scene: null, bloom: null }, ENV = { elev: 30, night: 0 };

window.wallpaperPropertyListener = {
  applyUserProperties() { CFG.we = true; },
  applyGeneralProperties(p) { if (p.fps !== undefined) fpsLimit = p.fps; },
  setPaused(v) { paused = v; }
};

/* ---- the sky, the air, the clouds' shadows: all from U ---- */
function skyNodes() {
  const { Fn, vec3, vec2, float, mix, dot, pow, max, smoothstep: ss, texture, positionWorldDirection, positionWorld, cameraPosition, exp, length, normalize } = THREE.TSL;
  const sky = (d, clouds, glow = 1) => {
    const y = max(d.y, 0), sd = max(dot(d, U.sunDir), 0), c = mix(U.hor, U.zen, pow(y, 0.42)).mul(U.skyK).toVar();
    c.addAssign(U.sun.mul(pow(sd, 5).mul(0.03).add(pow(sd, 60).mul(0.07)).mul(glow)));
    if (clouds) {
      c.addAssign(U.sun.mul(ss(0.99985, 0.99992, sd)).mul(6));
      const p = d.xz.div(y.add(0.11)), n = texture(TEX.noise, p.mul(0.052).add(U.T.mul(0.0006))).a.mul(0.75).add(texture(TEX.noise, p.mul(0.19).add(vec2(U.T.mul(0.0011), 0.4))).a.mul(0.25)), k = ss(float(0.56).sub(U.cloud.mul(0.16)), float(0.72).sub(U.cloud.mul(0.16)), n).mul(ss(0, 0.16, d.y));
      c.assign(mix(c, U.hs.mul(0.55).add(U.sun.mul(float(0.16).add(pow(sd, 6).mul(0.1))).mul(float(1).sub(ss(0.5, 0.95, n)))), k.mul(0.85)));
    }
    return c;
  };
  scene.backgroundNode = Fn(() => sky(positionWorldDirection, true))();
  // the air between us and what we see: thicker in the valleys, lit towards the sun
  const haze = Fn(() => { const d = length(positionWorld.sub(cameraPosition)), low = exp(positionWorld.y.add(20).max(0).mul(-0.012)).mul(0.6).add(0.55); return float(1).sub(exp(d.mul(-0.00006).mul(low).mul(U.haze))); })();
  const air = Fn(() => { const d = normalize(positionWorld.sub(cameraPosition)); return sky(normalize(vec3(d.x, 0.09, d.z)), false, 0.4).mul(0.82); })();
  scene.fogNode = THREE.TSL.fog(air, haze);
  // clouds drifting over: the sun's own colour is dimmed under them, so everything lit gets their shadows
  const shade = Fn(() => { const p = positionWorld.xz.sub(U.sunDir.xz.mul(positionWorld.y.div(U.sunDir.y.max(0.2)))), n = texture(TEX.noise, p.div(5200).add(U.T.mul(0.0009))).a.mul(0.8).add(texture(TEX.noise, p.div(1500).add(U.T.mul(0.0015))).a.mul(0.2)); return float(1).sub(ss(0.52, 0.62, n).mul(0.62).mul(U.cloud.mul(1.6).min(1)).mul(ss(0.08, 0.4, U.sunDir.y))); })();
  sun.colorNode = U.sun.mul(shade);
}

function init() {
  const canvas = document.getElementById('c');
  renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: QS.get('gl') === 'webgl2' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.toneMapping = { agx: THREE.AgXToneMapping, aces: THREE.ACESFilmicToneMapping, neutral: THREE.NeutralToneMapping }[QS.get('tm') || 'aces']; renderer.toneMappingExposure = parseFloat(QS.get('exp') || '1');
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(30, 1, 1, 12000);
  hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = CFG.shadows; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.near = 1; sun.shadow.camera.far = 9000; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.35; scene.add(sun, sun.target);
  csm = new THREE.CSMShadowNode(sun, { cascades: 3, maxFar: 4000, mode: 'practical', lightMargin: 900 }); csm.fade = true; sun.shadow.shadowNode = csm;

  const seed = CFG.seed || 1 + Math.floor(Math.random() * 99999), p = TRACKGEN.roll(seed); if (CFG.len) p.len = CFG.len; if (CFG.elev >= 0) p.elev = CFG.elev; if (CFG.cx >= 0) p.cx = CFG.cx;
  const t0 = performance.now(); TRACK = TRACKGEN.build(p); const t1 = performance.now(); MAP.build(TRACK, p); const t2 = performance.now();
  skyNodes(); TERRAIN.build(scene, TRACK); TRACKMESH.build(scene, TRACK);
  console.log(`track ${JSON.stringify(p)}: plan ${(t1 - t0).toFixed(0)} ms, land ${(t2 - t1).toFixed(0)} ms, meshes ${(performance.now() - t2).toFixed(0)} ms, ${MAP.trees.length / 5} trees`);
  PIPE.scene = THREE.TSL.pass(scene, camera); PIPE.rp = new THREE.RenderPipeline(renderer); PIPE.bloom = THREE.bloom(PIPE.scene, 0.16, 0.5, 1.4); PIPE.rp.outputNode = CFG.bloom ? PIPE.scene.add(PIPE.bloom) : PIPE.scene;
  ready = true; addEventListener('resize', resize); resize(); updateEnvironment(); step(0);
  renderer.init().then(() => PIPE.scene.compileAsync(renderer)).catch(e => console.warn('shader warm-up', e)).then(() => { shadersReady = true; renderer.setAnimationLoop(frame); });
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); VIEW.fit = VIEW.shT = 0; placeCamera(0); }

/* ---- the camera ---- */
const SHADOW_T = 4;
const VIEW = { az: CFG.az * DEG, fit: 0, s: CFG.s, pos: new V3(), tgt: new V3(), look: new V3(), near: 0, sh: 0, asp: 0, was: new V3(), shT: 0, n: 0 }, _v = new V3();
const pt = (s, o, dy, out) => { const N = TRACK.N, f = ((s / TRACK.ds) % N + N) % N, i = Math.floor(f), j = (i + 1) % N, u = f - i; return out.set(lerp(TRACK.x[i], TRACK.x[j], u) - TRACK.tz[i] * o, lerp(TRACK.y[i], TRACK.y[j], u) + dy, lerp(TRACK.z[i], TRACK.z[j], u) + TRACK.tx[i] * o); };
/* the whole track in the frame from the direction `dir`: the look-at point and the distance that hold every part of it */
function fitTrack(dir) {
  const t = Math.tan(camera.fov / 2 * DEG), f = dir.clone().negate(), r = new V3().crossVectors(f, new V3(0, 1, 0)).normalize(), u = new V3().crossVectors(r, f), c = new V3(); for (let i = 0; i < TRACK.N; i++) c.y += TRACK.y[i] / TRACK.N;
  let d = 2500;
  for (let it = 0; it < 16; it++) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < TRACK.N; i += 8) { _v.set(TRACK.x[i], TRACK.y[i], TRACK.z[i]).sub(c); const z = d - _v.dot(dir), a = _v.dot(r) / z, b = _v.dot(u) / z; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
    c.addScaledVector(r, (x0 + x1) / 2 * d).addScaledVector(u, (y0 + y1) / 2 * d); d *= lerp(1, Math.max((x1 - x0) / 2 / (t * camera.aspect * 0.9), (y1 - y0) / 2 / (t * 0.88)), 0.8);
  }
  VIEW.fit = d; VIEW.tgt.copy(c);
}
function placeCamera(dt) {
  let near = 1, far = 12000, sh = 900; U.haze.value = CFG.cam === 'over' ? 0.32 : 1; const el = CFG.el * DEG;
  if (CFG.cam === 'over') {
    camera.fov = 26; const dir = new V3(Math.cos(el) * Math.cos(VIEW.az), Math.sin(el), Math.cos(el) * Math.sin(VIEW.az)); if (!VIEW.fit) fitTrack(dir);
    const d = VIEW.fit * 100 / CFG.zoom; camera.position.copy(VIEW.tgt).addScaledVector(dir, d); camera.lookAt(VIEW.tgt); near = d * 0.35; far = d + 9000; sh = d * 1.9;
  } else if (CFG.cam === 'fly') {
    camera.fov = 48; VIEW.s += dt * 42; pt(VIEW.s, 4, 15, VIEW.pos); pt(VIEW.s + 85, 0, 1, VIEW.tgt); VIEW.pos.y = Math.max(VIEW.pos.y, groundH(VIEW.pos.x, VIEW.pos.z) + 5); near = 0.8; sh = 750;
    const k = dt ? 1 - Math.exp(-dt * 2.4) : 1; camera.position.lerp(VIEW.pos, k); VIEW.look.lerp(VIEW.tgt, k); camera.lookAt(VIEW.look);
  } else {   // round the point s of the track; az 0: from ahead of it, looking back
    camera.fov = 34; pt(CFG.s, 0, 1, VIEW.tgt); const i = Math.floor(CFG.s / TRACK.ds) % TRACK.N, a = VIEW.az + Math.atan2(TRACK.tz[i], TRACK.tx[i]), D = CFG.dist;
    camera.position.set(VIEW.tgt.x + Math.cos(el) * Math.cos(a) * D, VIEW.tgt.y + Math.sin(el) * D, VIEW.tgt.z + Math.cos(el) * Math.sin(a) * D); camera.position.y = Math.max(camera.position.y, groundH(camera.position.x, camera.position.z) + 2); camera.lookAt(VIEW.tgt); near = Math.max(0.5, D * 0.08); sh = D * 4 + 500;
  }
  if (!VIEW.near || Math.abs(near / VIEW.near - 1) > 0.02 || sh !== VIEW.sh || VIEW.asp !== camera.aspect) { camera.near = VIEW.near = near; camera.far = far; VIEW.sh = sh; VIEW.asp = camera.aspect; camera.updateProjectionMatrix(); csm.maxFar = sh; if (csm.mainFrustum) csm.updateFrustums(); }
  // the shadow maps are drawn again only when the view or the sun has moved: a still frame costs them once in SHADOW_T s
  const still = camera.position.distanceToSquared(VIEW.was) < 1e-6 && (VIEW.shT -= dt) > 0; VIEW.was.copy(camera.position); if (!still) VIEW.shT = SHADOW_T;
  VIEW.n++; csm.lights.forEach((l, i) => { l.shadow.autoUpdate = false; if (!still && (!dt || VIEW.n % (1 << i) === 0)) l.shadow.needsUpdate = true; });   // moving: the near cascade every frame, the next every second, the far one every fourth
  camera.updateMatrixWorld(); TERRAIN.lod(camera.position, innerHeight * renderer.getPixelRatio(), 2 * Math.tan(camera.fov / 2 * DEG));
}

/* ---- the time of day ---- */
function updateEnvironment() {
  const sp = sunPosition(getNow(), CFG.lat, CFG.lon), k = skyAt(sp.elev), dirOf = (az, el) => new V3(Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), -Math.cos(az * DEG) * Math.cos(el * DEG)); ENV.elev = sp.elev;
  const dir = dirOf(sp.az, Math.max(sp.elev, 3.5)).lerp(dirOf(sp.az + 160, 42), smoothstep(-3, -8, sp.elev)).normalize(); ENV.night = smoothstep(0, -9, sp.elev);
  sun.position.copy(dir).multiplyScalar(3000); U.sunDir.value.copy(dir); U.sun.value.copy(k.sun).multiplyScalar(k.si); U.hor.value.copy(k.hor); U.zen.value.copy(k.zen); U.hs.value.copy(k.hs).multiplyScalar(k.hi); U.night.value = ENV.night;
  const eye = 1 + 0.55 * smoothstep(17, 2, sp.elev) + 0.8 * smoothstep(-3, -10, sp.elev); U.skyK.value = 1.35 / eye ** 1.2; renderer.toneMappingExposure = parseFloat(QS.get('exp') || '1') * eye;   // the eye opens up as the light goes
  hemi.color.copy(k.hs); hemi.groundColor.copy(k.hg); hemi.intensity = k.hi;
}

/* ---- main loop ---- */
let frameDue = 0, envT = 0, splash = document.getElementById('splash');
function step(dt) { T += dt; U.T.value = T; if (splash && shadersReady && T > 0.4) { const s = splash; splash = null; s.classList.add('off'); setTimeout(() => s.remove(), 700); } if ((envT -= dt) <= 0) { envT = 2; updateEnvironment(); } }
function frame(ms) {
  if (paused) { lastMs = ms; return; }
  if (fpsLimit > 0) { if (ms < frameDue - 2) return; frameDue += 1000 / fpsLimit; if (frameDue <= ms) frameDue = ms + 1000 / fpsLimit; }
  const el = clamp((ms - lastMs) / 1000, 0, 0.25), n = Math.max(1, Math.ceil(el / 0.05)); lastMs = ms; for (let i = 0; i < n; i++) step(el / n);
  placeCamera(el); PIPE.rp.render();
}
init();
