'use strict';
/* ===== Settings, the sun, the sky's palette, shared TSL helpers =====
   three.js r187, WebGPURenderer (WebGL 2 as the fallback). Colour management is on: colours are written in sRGB (hex) and
   lit in linear light; the render pipeline tone-maps at the end. 1 unit = 1 m. */
const V3 = THREE.Vector3;
const CFG = {
  seed: 0,
  len: 0,
  elev: -1,
  cx: -1,
  vary: -1,
  biome: '',
  cars: 26,
  rating: 0, // 0 / −1: rolled from the seed (TRACKGEN.roll); seed 0: a new one at every start
  cam: 'tv', // 'tv' the broadcast | 'heli' the helicopter | 'car' behind the player's (also the paint at the base) | 'over' the whole track from afar | 'fly' along it | 'at' round one point of it
  follow: 'all',
  labels: true, // what the broadcast and the helicopter follow: 'all' the action | 'mine' the player's cars; the drivers' labels over the cars
  start: 'random', // the start: 'standing' | 'rolling' | 'random' (each event rolls its own: CAREER.start)
  az: 35,
  el: 0,
  zoom: 100,
  s: 0,
  dist: 160,
  timeMode: 'real',
  fixedHour: 12,
  lat: 46,
  lon: -new Date().getTimezoneOffset() / 4,
  quality: 'auto',
  low: false,
  samples: 4,
  shadowMap: 2048,
  dpr: 1.5,
  shadows: true,
  bloom: true,
  dof: true,
  lodFov: 10,
  manager: 'off',
  wait: 90,
  hud: true,
  tb: 0, // a lens longer than this many degrees asks for no finer models: what it brings near is soft anyway
  we: typeof window.wallpaperRegisterAudioListener === 'function',
};
const QS = new URLSearchParams(location.search);
for (const [k, c] of [
  ['seed', 'seed'],
  ['len', 'len'],
  ['elev', 'elev'],
  ['cx', 'cx'],
  ['vary', 'vary'],
  ['cars', 'cars'],
  ['rating', 'rating'],
  ['az', 'az'],
  ['el', 'el'],
  ['zoom', 'zoom'],
  ['s', 's'],
  ['d', 'dist'],
])
  if (QS.has(k)) CFG[c] = parseFloat(QS.get(k));
if (QS.has('cam')) CFG.cam = QS.get('cam');
if (QS.has('biome')) CFG.biome = QS.get('biome');
if (QS.has('hour')) {
  CFG.timeMode = 'fixed';
  CFG.fixedHour = parseFloat(QS.get('hour'));
}
if (QS.get('dof') === '0') CFG.dof = false;
if (QS.get('bloom') === '0') CFG.bloom = false;
if (QS.get('shadows') === '0') CFG.shadows = false;
if (QS.has('q')) CFG.quality = QS.get('q');
else
  try {
    CFG.quality = localStorage.getItem('pw.quality') || 'auto';
  } catch (e) {
    /* no storage: auto */
  }
if (QS.has('start')) CFG.start = QS.get('start');
if (QS.has('follow')) CFG.follow = QS.get('follow');
if (QS.has('labels')) CFG.labels = QS.get('labels') !== '0';
if (QS.has('manager')) CFG.manager = QS.get('manager');
if (QS.has('wait')) CFG.wait = parseFloat(QS.get('wait'));
/* Two presets until stage 13 gives the player the choice. low: a telephone (found by its coarse pointer and small screen; ?q=low anywhere):
   no multisampling — measured, it was more than half of every frame — smaller shadow maps, fewer pixels. ?q=high forces the full picture. */
/* the graphics card by its name, where the browser tells it — asked as the renderer asks (high-performance): a PC with a graphics card and Intel
   graphics in its processor is judged by the card, not by the processor's (the review of 2026-12-05: the RTX 5080's PC could have got the low
   preset); the probe's context is let go at once */
function gpuName() {
  try {
    const g = document.createElement('canvas').getContext('webgl', { powerPreference: 'high-performance' }),
      e = g && g.getExtension('WEBGL_debug_renderer_info'),
      n = e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : g ? String(g.getParameter(g.RENDERER)) : '';
    const lose = g && g.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return n;
  } catch (q) {
    return '';
  }
}
/* the first guess of `auto` (the user's basic PC is an Intel UHD 770): graphics in the processor — Intel's but Arc, AMD's Radeon … Graphics / Vega
   (not an RX), a telephone's (not Apple's: Safari says Apple GPU of every one, an Ultra too; a telephone is known by its pointer) — and drawing without a card at all (not under the tests: they all run on SwiftShader, as the full picture).
   What it does not know (a card of an unusual kind: the user, 2026-12-11, such as one made for neural networks) starts on the full picture and
   is measured in its first race (AUTOQ, js/main.js): too slow, and it gets the low preset from then on — kept by the card's name in pw.autoq */
function weakGPU(n) {
  return (
    (/Intel/i.test(n) && /(UHD|HD Graphics|Iris)/i.test(n) && !/Arc/i.test(n)) ||
    (/AMD|ATI/i.test(n) &&
      /Radeon/i.test(n) &&
      /(Radeon\(TM\) (R\d |Vega \d+ )?Graphics|Vega \d+|\b\d{3}M\b)/i.test(n) &&
      !/\bRX\b|\bPro\b/i.test(n)) ||
    /Mali|Adreno|PowerVR/i.test(n) ||
    (!navigator.webdriver && /SwiftShader|llvmpipe|softpipe|Basic Render/i.test(n))
  );
}
CFG.gpu = CFG.quality === 'auto' ? gpuName() : '';
/* probed only for auto: a context made and lost on every load for nothing (the review) */ CFG.autoq = (() => {
  try {
    const a = JSON.parse(localStorage.getItem('pw.autoq') || 'null');
    return a && a.gpu === CFG.gpu ? a : null;
  } catch (e) {
    return null;
  }
})();
CFG.low =
  CFG.quality === 'low' ||
  (CFG.quality === 'auto' &&
    (CFG.autoq
      ? CFG.autoq.q === 'low'
      : (typeof matchMedia === 'function' &&
          matchMedia('(pointer: coarse)').matches &&
          Math.min(screen.width, screen.height) < 900) ||
        weakGPU(CFG.gpu)));
// one thing off for a measurement (perfFlags, js/main.js: Wallpaper Engine passes no address): the shadows, the bloom, the lens's blur
CFG.perf = {};
try {
  const f = (CFG.perf = JSON.parse(localStorage.getItem('pw.perf') || '{}') || {});
  for (const k of ['shadows', 'bloom', 'dof']) if (f[k] === false) CFG[k] = false;
} catch (e) {
  /* no storage */
} // and in the shadows: far, treesh
if (QS.get('marks') === '0') CFG.perf.marks = false; // ?marks=0 (or perfFlags({ marks: false })): no tyre marks, to measure what they cost
if (CFG.low) Object.assign(CFG, { samples: 0, shadowMap: 1024, dpr: 1.25 });
if (QS.has('aa')) CFG.samples = +QS.get('aa') || 0;

function sunPosition(date, lat, lon) {
  // simplified, ~0.5° (from the sibling wallpapers)
  const d = date.getTime() / 86400000 - 10957.5,
    g = (357.529 + 0.98560028 * d) * DEG,
    q = 280.459 + 0.98564736 * d,
    L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG,
    e = 23.439 * DEG;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)),
    dec = Math.asin(Math.sin(e) * Math.sin(L));
  let gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  if (gmst < 0) gmst += 24;
  const H = (gmst * 15 + lon) * DEG - ra,
    la = lat * DEG,
    el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  return {
    elev: el / DEG,
    az: Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H)) / DEG,
  };
}
function getNow() {
  const d = new Date();
  if (CFG.timeMode === 'fixed') {
    const h = CFG.fixedHour % 24;
    d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0);
  }
  return d;
}

/* the light by the sun's height: sun / si its colour and strength, hs / hg / hi the sky's and the ground's fill, hor / zen the sky */
const SKY_KEYS = [
  { e: -90, sun: 0x9db4e8, si: 0.5, hs: 0x5c6682, hg: 0x1e222a, hi: 0.72, hor: 0x141d30, zen: 0x060a15 },
  { e: -11, sun: 0x9db4e8, si: 0.5, hs: 0x5c6682, hg: 0x1e222a, hi: 0.72, hor: 0x1a2438, zen: 0x070c19 },
  { e: -4, sun: 0xa08cb0, si: 0.7, hs: 0x6a74a8, hg: 0x24242e, hi: 1.0, hor: 0x6a5a70, zen: 0x1c2a4c },
  { e: 0.5, sun: 0xff7a40, si: 2.8, hs: 0x8a8cb4, hg: 0x3a3230, hi: 0.95, hor: 0xe8935c, zen: 0x3f5f96 },
  { e: 7, sun: 0xffb06a, si: 4.8, hs: 0xa4b8dc, hg: 0x544c38, hi: 1.45, hor: 0xefc08c, zen: 0x4a7ab8 },
  { e: 20, sun: 0xffe2b8, si: 4.4, hs: 0xa9c8ee, hg: 0x55583e, hi: 1.25, hor: 0xc3d7e6, zen: 0x4583c8 },
  { e: 45, sun: 0xfff3e0, si: 5.0, hs: 0xaccdf2, hg: 0x565c40, hi: 1.3, hor: 0xbcd5e8, zen: 0x3a7ac6 },
  { e: 90, sun: 0xfff6ea, si: 5.1, hs: 0xaccdf2, hg: 0x565c40, hi: 1.3, hor: 0xbcd5e8, zen: 0x3a7ac6 },
];
const _ca = new THREE.Color(),
  _cb = new THREE.Color();
function skyAt(e) {
  let i = 0;
  while (i < SKY_KEYS.length - 2 && e > SKY_KEYS[i + 1].e) i++;
  const a = SKY_KEYS[i],
    b = SKY_KEYS[i + 1],
    t = clamp((e - a.e) / (b.e - a.e), 0, 1),
    o = { si: lerp(a.si, b.si, t), hi: lerp(a.hi, b.hi, t) };
  for (const k of ['sun', 'hs', 'hg', 'hor', 'zen']) o[k] = _ca.setHex(a[k]).clone().lerp(_cb.setHex(b[k]), t);
  return o;
}

/* ---- textures of noise (tiling): r coarse grain, g big blotches, b fine speckle, a soft clouds ---- */
function dataTex(data, S, aniso) {
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}
function noiseTex() {
  const S = 512,
    rng = mulberry32(77),
    data = new Uint8Array(S * S * 4);
  const layer = P => {
    const L = new Float32Array(P * P);
    for (let i = 0; i < L.length; i++) L[i] = rng();
    return (u, v) => {
      const x = u * P,
        y = v * P,
        i = Math.floor(x),
        j = Math.floor(y),
        fx = x - i,
        fy = y - j,
        a = fx * fx * (3 - 2 * fx),
        b = fy * fy * (3 - 2 * fy),
        I = (i + 1) % P,
        J = (j + 1) % P;
      return lerp(lerp(L[j * P + i], L[j * P + I], a), lerp(L[J * P + i], L[J * P + I], a), b);
    };
  };
  const r1 = layer(128),
    r2 = layer(64),
    g1 = layer(8),
    g2 = layer(16),
    g3 = layer(32),
    b1 = layer(256),
    a = [5, 11, 23, 47, 95].map(layer);
  for (let y = 0, k = 0; y < S; y++)
    for (let x = 0; x < S; x++, k += 4) {
      const u = x / S,
        v = y / S;
      let c = 0,
        w = 0.5;
      for (const f of a) {
        c += f(u, v) * w;
        w *= 0.5;
      }
      data[k] = 255 * (r1(u, v) * 0.6 + r2(u, v) * 0.4);
      data[k + 1] = 255 * (g1(u, v) * 0.55 + g2(u, v) * 0.3 + g3(u, v) * 0.15);
      data[k + 2] = 255 * b1(u, v);
      data[k + 3] = 255 * c;
    }
  return dataTex(data, S, 8);
}
/* leaf clumps (overlapping domes, dark in the gaps): r 10 a tile, g 28 a tile, b a value per clump */
function leafTex() {
  const S = 256,
    rng = mulberry32(91),
    data = new Uint8Array(S * S * 4),
    cells = n => {
      const p = new Float32Array(n * n * 3);
      for (let i = 0; i < p.length; i++) p[i] = rng();
      return p;
    };
  const domes = (P, n, u, v) => {
    const x = u * n,
      y = v * n,
      i0 = Math.floor(x),
      j0 = Math.floor(y);
    let best = 0,
      id = 0;
    for (let j = j0 - 2; j <= j0 + 2; j++)
      for (let i = i0 - 2; i <= i0 + 2; i++) {
        const k = ((((j % n) + n) % n) * n + (((i % n) + n) % n)) * 3,
          R = lerp(0.6, 1.15, P[k + 2]),
          d = Math.hypot(i + P[k] - x, j + P[k + 1] - y) / R,
          h = d < 1 ? Math.sqrt(1 - d * d) * lerp(0.75, 1, P[k + 2]) : 0;
        if (h > best) {
          best = h;
          id = P[k + 2];
        }
      }
    return [best, id];
  };
  const A = cells(10),
    B = cells(28);
  for (let y = 0, k = 0; y < S; y++)
    for (let x = 0; x < S; x++, k += 4) {
      const [ha, ia] = domes(A, 10, x / S, y / S),
        [hb] = domes(B, 28, x / S, y / S);
      data[k] = 255 * ha;
      data[k + 1] = 255 * hb;
      data[k + 2] = 255 * ia;
      data[k + 3] = 255;
    }
  return dataTex(data, S, 4);
}
/* a sprig of leaves (broadleaf) or a fir's branch, on nothing: the cards the near trees are made of */
function cardTex(fir, palm) {
  const S = 512,
    c = document.createElement('canvas'),
    rng = mulberry32(fir ? 17 : 5);
  c.width = c.height = S;
  const g = c.getContext('2d');
  if (palm) {
    for (let i = 0; i < 92; i++) {
      const t = (i >> 1) / 46,
        y = S * (0.99 - t * 0.9),
        sd = i % 2 ? 1 : -1,
        L = S * 0.49 * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.16)) * lerp(0.86, 1, rng()),
        l = lerp(120, 240, rng()) | 0;
      g.fillStyle = `rgb(${l},${l},${l})`;
      g.beginPath();
      g.moveTo(S / 2, y + 5);
      g.quadraticCurveTo(S / 2 + sd * L * 0.5, y - L * 0.2 - 6, S / 2 + sd * L, y - L * 0.34);
      g.quadraticCurveTo(S / 2 + sd * L * 0.5, y - L * 0.08 + 6, S / 2, y - 6);
      g.fill();
    }
    g.fillStyle = '#d8d0a8';
    g.fillRect(S / 2 - 4, S * 0.06, 8, S * 0.94);
  } else if (fir) {
    g.lineCap = 'round';
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 210; i++) {
        const t = rng(),
          x = S / 2,
          y = S * (0.98 - t * 0.94),
          sd = i % 2 ? 1 : -1,
          L = S * 0.46 * (1 - t * 0.86) * lerp(0.6, 1, rng()),
          l = (lerp(90, 235, rng()) * (k ? 1 : 0.6)) | 0;
        g.strokeStyle = `rgb(${l},${l},${l})`;
        g.lineWidth = lerp(5, 12, rng());
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + sd * L * 0.5, y - L * 0.12, x + sd * L, y + L * 0.22);
        g.stroke();
      }
  } else
    for (let i = 0; i < 430; i++) {
      const a = rng() * TAU,
        r = Math.sqrt(rng()) * S * 0.43,
        l = lerp(95, 250, (i / 430) * 0.7 + rng() * 0.3) | 0;
      g.save();
      g.translate(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
      g.rotate(rng() * TAU);
      g.fillStyle = `rgb(${l},${l},${l})`;
      g.beginPath();
      g.ellipse(0, 0, lerp(12, 22, rng()), lerp(6, 11, rng()), 0, 0, TAU);
      g.fill();
      g.restore();
    }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
const TEX = {
  noise: noiseTex(),
  leaf: leafTex(),
  card: cardTex(false),
  branch: cardTex(true),
  frond: cardTex(false, true),
  glow: (() => {
    const c = document.createElement('canvas'),
      g = c.getContext('2d');
    c.width = c.height = 64;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    [
      [0, 1],
      [0.1, 0.95],
      [0.22, 0.34],
      [0.5, 0.08],
      [1, 0],
    ].forEach(([t, a]) => r.addColorStop(t, `rgba(255,255,255,${a})`));
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })(),
};

/* ---- uniforms the shaders share ---- */
const U = (() => {
  const { uniform } = THREE.TSL,
    c = () => uniform(new THREE.Color()),
    v = () => uniform(new V3());
  return {
    sun: c(),
    sunDir: uniform(new V3(0, 1, 0)),
    hor: c(),
    zen: c(),
    hs: c(),
    T: uniform(0),
    haze: uniform(1),
    cloud: uniform(0.5),
    night: uniform(0),
    skyK: uniform(1.35),
    over: uniform(0),
    mist: uniform(0),
    low: uniform(0),
    wet: uniform(0),
    line: uniform(0),
    flash: uniform(0),
    wind: uniform(1),
    veil: uniform(0),
    lamp: uniform(0),
    marks: uniform(0.35),
    mkT: uniform(0),
    ppm: uniform(1000),
    px: uniform(1),
    rainOff: v(),
    rainDir: v(),
    rainAt: v(),
    rainK: uniform(1),
    road: uniform(0),
  };
})();
const col3 = h => THREE.TSL.color(h);
/* how much of a pixel a line w wide covers, d from its middle: a thin line far away fades, it does not flicker */
const aaLine = (d, w) => {
  const { fwidth, abs, float, clamp: c, min } = THREE.TSL,
    f = fwidth(d).max(1e-4);
  return c(
    float(w / 2)
      .add(f.mul(0.5))
      .sub(abs(d))
      .div(f),
    0,
    min(float(1), float(w).div(f))
  );
};
/* the edge of an area: 0 outside … 1 inside, x its distance in metres */
const aaEdge = x => {
  const { fwidth, clamp: c } = THREE.TSL;
  return c(x.div(fwidth(x).max(1e-4)).add(0.5), 0, 1);
};
