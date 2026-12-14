'use strict';
/* ===== The track sheet (tracks.html): many circuits at once, flat =====
   ?set=dials (default): rows and columns over the three dials; ?set=seeds&from=1&n=16: random tracks; &cols=4.
   Every map is drawn to the same scale, every height profile too, so they compare by eye. The line's shade is its height. */
const QSH = new URLSearchParams(location.search),
  COLS = +(QSH.get('cols') || 4),
  VARY = QSH.has('vary') ? +QSH.get('vary') : undefined,
  PASS = '#e08a3c',
  INK = '#e8ecef',
  MUTED = '#9aa6b1',
  GRID = '#2b333c';
const RAMP = [
  [28, 78, 128],
  [57, 135, 205],
  [134, 182, 239],
  [222, 236, 252],
]; // one hue, low dark → high light
const shade = t => {
  const f = clamp(t, 0, 1) * 3,
    i = Math.min(2, Math.floor(f)),
    u = f - i;
  return `rgb(${RAMP[i].map((c, k) => Math.round(lerp(c, RAMP[i + 1][k], u))).join(',')})`;
};
function dials() {
  if (QSH.get('set') === 'eights') {
    const out = [];
    for (let s = +(QSH.get('from') || 1); out.length < +(QSH.get('n') || 16) && s < 1e6; s++) {
      const p = TRACKGEN.roll(s);
      if (p.eight) out.push(p);
    }
    return out;
  } // ?set=eights: the first n figures of eight from `from`
  if (QSH.get('set') === 'seeds') {
    const a = +(QSH.get('from') || 1),
      n = +(QSH.get('n') || 16);
    return Array.from({ length: n }, (_, i) => TRACKGEN.roll(a + i));
  }
  const s = +(QSH.get('seed') || 5),
    out = [];
  for (const [len, elev] of [
    [2.6, 0.1],
    [4.4, 0.45],
    [5.8, 0.75],
    [7.5, 1],
  ])
    for (const cx of [0.05, 0.35, 0.65, 0.95]) out.push({ seed: s + out.length, len, elev, cx });
  return out;
}
function draw(p, W) {
  if (VARY !== undefined) p.vary = VARY;
  const t0 = performance.now(),
    T = TRACKGEN.build(p);
  MAP.seat(T, p);
  const ms = performance.now() - t0,
    S = TRACKGEN.stats(T),
    box = document.createElement('div'),
    cv = document.createElement('canvas'),
    HM = Math.round(W * 0.72),
    HP = 62,
    k = 2;
  box.className = 'c';
  box.innerHTML = `<b>${S.km.toFixed(2)} km · ${S.corners} corners · ${S.drop.toFixed(0)} m</b><br><span>seed ${p.seed} · elev ${p.elev} · cx ${p.cx} · slow ${S.slow} · min R ${S.minR.toFixed(0)} m · straight ${S.straight.toFixed(0)} m · flat out ${(S.full * 100).toFixed(0)} % · lap ${Math.floor(S.lap / 60)}:${(S.lap % 60).toFixed(1).padStart(4, '0')} · grade ${(S.grade * 100).toFixed(1)} % · width ${S.wide[0].toFixed(0)}–${S.wide[1].toFixed(0)} m · <i style="display:inline-block;width:14px;height:4px;vertical-align:middle;background:${PASS}"></i> ${S.spots} ${S.spots === 1 ? 'place' : 'places'} to overtake</span>`;
  cv.width = W * k;
  cv.height = (HM + HP) * k;
  const g = cv.getContext('2d');
  g.scale(k, k);
  g.lineCap = 'round';
  const m = Math.min((W - 30) / (2 * T.hx), (HM - 30) / (2 * T.hz), W / 1500),
    X = i => W / 2 + T.x[i] * m,
    Z = i => HM / 2 + T.z[i] * m;
  let lo = 1e9,
    hi = -1e9;
  for (const y of T.y) {
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  const lw = i => 1.6 + (T.w[i] - 8) * 0.55;
  for (const q of T.spots) {
    g.strokeStyle = PASS;
    g.lineCap = 'butt';
    for (let i = q.i0; i !== q.i1; i = (i + 1) % T.N) {
      const j = (i + 1) % T.N;
      g.lineWidth = lw(i) + 5;
      g.beginPath();
      g.moveTo(X(i), Z(i));
      g.lineTo(X(j) + (X(j) - X(i)) * 0.3, Z(j) + (Z(j) - Z(i)) * 0.3);
      g.stroke();
    }
    g.lineCap = 'round';
  }
  for (let i = 0; i < T.N; i += 2) {
    const j = (i + 2) % T.N;
    g.strokeStyle = shade(0.12 + (0.88 * (T.y[i] - lo)) / Math.max(40, hi - lo));
    g.lineWidth = lw(i);
    g.beginPath();
    g.moveTo(X(i), Z(i));
    g.lineTo(X(j), Z(j));
    g.stroke();
  }
  const XC = T.cross;
  if (XC && XC.up !== undefined) {
    g.lineCap = 'butt';
    const m = Math.round((XC.half + 10) / T.ds);
    for (const [c, w] of [
      ['#14181d', 6],
      [null, 0],
    ])
      for (let q = -m; q < m; q += 2) {
        const i = (((XC.up + q) % T.N) + T.N) % T.N,
          j = (((XC.up + q + 2) % T.N) + T.N) % T.N;
        g.strokeStyle = c || shade(0.12 + (0.88 * (T.y[i] - lo)) / Math.max(40, hi - lo));
        g.lineWidth = lw(i) + w;
        g.beginPath();
        g.moveTo(X(i), Z(i));
        g.lineTo(X(j), Z(j));
        g.stroke();
      }
    g.lineCap = 'round';
  } // an eight's bridge over the road under it
  const nx = -T.tz[0],
    nz = T.tx[0];
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(X(0) - nx * 9, Z(0) - nz * 9);
  g.lineTo(X(0) + nx * 9, Z(0) + nz * 9);
  g.stroke();
  const a = Math.round(60 / T.ds);
  g.fillStyle = INK;
  g.beginPath();
  g.moveTo(X(a) + T.tx[a] * 7 - nx * 14, Z(a) + T.tz[a] * 7 - nz * 14);
  g.lineTo(X(a) - nx * 10, Z(a) - nz * 10);
  g.lineTo(X(a) - nx * 18, Z(a) - nz * 18);
  g.fill(); // the way it runs
  g.font = '10px system-ui';
  g.fillStyle = MUTED;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const c of T.corners) {
    const i = c.ia,
      s = -Math.sign(c.ang);
    g.fillText(c.no, X(i) - T.tz[i] * s * 12, Z(i) + T.tx[i] * s * 12);
  }
  // the profile: one scale on the whole sheet, 160 m tall
  const py = y => HM + HP - 6 - ((y - lo) / 160) * (HP - 12);
  g.strokeStyle = GRID;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, py(lo) + 0.5);
  g.lineTo(W, py(lo) + 0.5);
  g.stroke();
  g.strokeStyle = '#3987cd';
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i <= T.N; i += 3) g.lineTo((i / T.N) * W, py(T.y[i % T.N]));
  g.stroke();
  box.append(cv);
  box.title = `${ms.toFixed(0)} ms`;
  return box;
}
const SHEET = document.getElementById('s');
SHEET.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
for (const p of dials()) {
  try {
    SHEET.append(draw(p, Math.floor(innerWidth / COLS) - 25));
  } catch (e) {
    const d = document.createElement('div');
    d.className = 'c';
    d.textContent = `seed ${p.seed}: ${e.message}`;
    console.error(e);
    SHEET.append(d);
  }
}
document.title = 'ready';
