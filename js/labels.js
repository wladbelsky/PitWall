'use strict';
/* ===== The drivers' labels over the cars (the user, 2026-12-05) =====
   A television's tag over a car: its place in the race, its number (#7) on the car's colour, the driver, the team (in a free race, where no
   team has a name, the car's model), and a thin line to the car. The broadcast and the
   helicopter label the cars near enough to be made out (the one the camera follows first, then the nearest, a few at most); the overview
   labels the player's cars, always. Off with the property "Drivers' labels" (CFG.labels; the overview's stay) and with the HUD.
   The box stands where it was put and the line follows the car (the user: not a box riding on the car): put over its car when it comes
   into the picture or the camera cuts; it slides to a new place only when its line grows long or the car rises above it. Boxes never lie
   on one another, and never under the HUD's panels (the user: one went under the timing table): a box that would is put beside the panel,
   or above or below it, whichever is nearest; a car that is itself under a panel has no label. DOM over the canvas, laid out every frame after the camera (placeCamera); the text written only when it changes. A label
   no longer wanted fades out, its element kept for the next car. */
const LABELS = {
  el: null, items: [], MAX: 4, LIFT: 44, _v: new V3(), want: [], walls: [], wT: 0,
  /* the HUD's panels, read four times a second (the radio grows and shrinks) */
  readWalls(dt) { if ((this.wT -= dt) > 0) return; this.wT = 0.25; this.walls.length = 0; const h = document.getElementById('hud'); if (!h) return; for (const e of h.querySelectorAll('.top, .tower, .map, .radio, .mine, .pop')) { const r = e.getBoundingClientRect(); if (r.width > 2 && r.height > 2) this.walls.push({ x0: r.left - 5, y0: r.top - 5, x1: r.right + 5, y1: r.bottom + 5 }); } },
  wall(x, y, w, h) { return this.walls.find(r => x < r.x1 && r.x0 < x + w && y < r.y1 && r.y0 < y + h); },
  build() { const e = this.el = document.createElement('div'); e.id = 'tags'; document.body.appendChild(e); },
  item(car) {
    let o = this.items.find(q => q.car === car) || this.items.find(q => q.car < 0); if (o) { if (o.car !== car) o.fresh = true; o.car = car; return o; }
    const e = document.createElement('div'); e.className = 'dl off'; e.innerHTML = '<i class="ln"></i><div class="bx"><b class="ps"></b><b class="no"></b><div class="tx"><span class="nm"></span><span class="tm"></span></div></div>'; this.el.appendChild(e);
    o = { e, ln: e.querySelector('.ln'), bx: e.querySelector('.bx'), ps: e.querySelector('.ps'), no: e.querySelector('.no'), nm: e.querySelector('.nm'), tm: e.querySelector('.tm'), car, key: '', w: 0, h: 0, off: 1, idle: 0, x: 0, y: 0, tx: 0, ty: 0, slide: false, fresh: true, bt: '', lt: '' }; this.items.push(o); return o;
  },
  /* "Ravi Velström" → R. VELSTRÖM */
  name(c) { const n = HUD.who(c, true), p = n.split(' '); return (p.length > 1 ? p[0][0] + '. ' + p.slice(1).join(' ') : n).toUpperCase(); },
  /* the ink on a colour as the number plates have it (GARAGE.ink); '#888' is '#888888' */
  ink(hex) { const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, d => d + d) : hex; return '#' + GARAGE.ink(parseInt(h.slice(1), 16)).toString(16).padStart(6, '0'); },
  on() { const R = ACTION.R, over = CFG.cam === 'over'; return !!(R && HUD.on && CFG.hud && !(typeof PADDOCK !== 'undefined' && PADDOCK.on) && GAME.mode !== 'base' && (over || CFG.labels && (CFG.cam === 'tv' || CFG.cam === 'heli' || CFG.cam === 'car'))); },
  /* which cars, where on the screen */
  pick() {
    const W = innerWidth, H = innerHeight, cam = camera.position, over = CFG.cam === 'over', f = H / (2 * Math.tan(camera.fov / 2 * DEG)), S = typeof CAMS !== 'undefined' && CAMS.shot, out = this.want; out.length = 0;
    for (const v of CARS.list) {
      const c = v.c; if (!c || v.gone || c.sc || c.mode === 'out' || c.mode === 'gone' || v.x === undefined || over && !c.mine) continue;
      const p = this._v.set(v.x, v.y + (over ? 1 : 1.5), v.z).project(camera); if (p.z >= 1 || Math.abs(p.x) > 1.02 || Math.abs(p.y) > 1.02) continue;
      const d = Math.hypot(v.x - cam.x, v.y - cam.y, v.z - cam.z), px = 4.6 * f / Math.max(d, 1); if (!over && px < 30) continue;   // a car of fewer pixels than this is a speck: no label
      const x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H; if (this.wall(x - 3, y - 3, 6, 6)) continue;   // under a panel: no label
      out.push({ v, c, x, y, d, first: S && S.v === v ? 1 : 0 });
    }
    out.sort((a, b) => b.first - a.first || a.d - b.d); const max = document.body.classList.contains('phone') ? this.MAX - 1 : this.MAX; if (!over && out.length > max) out.length = max; return out;
  },
  update(dt = 0) {
    const show = this.on(); if (!this.el) { if (!show) return; this.build(); } if (show) this.readWalls(dt || 1);
    const P = show ? this.pick() : [], W = innerWidth, H = innerHeight, ph = document.body.classList.contains('phone'), top = ph ? 70 : 52, lift = ph ? 30 : this.LIFT, far = Math.min(W, H) * 0.2 + 40;
    const S = typeof CAMS !== 'undefined' && CAMS.shot, cut = S !== this.shotWas || CFG.cam !== this.camWas; this.shotWas = S; this.camWas = CFG.cam;
    for (const q of this.items) q.used = false;
    const L = P.map(a => { const o = this.item(a.v.i), c = a.c; o.used = true; o.idle = 0; o.a = a;
      const key = c.pos + '|' + c.no + '|' + this.name(c) + '|' + c.mine; if (o.key !== key) { o.key = key; const q = HUD.team(c), hue = HUD.hue(c), m = MODEL[c.type]; o.ps.textContent = c.pos; o.no.textContent = '#' + c.no; o.nm.textContent = this.name(c); o.tm.textContent = q ? q.name.toUpperCase() : m ? m.name.toUpperCase() : ''; o.e.classList.toggle('me', !!c.mine); o.e.style.setProperty('--c', hue); o.e.style.setProperty('--k', this.ink(hue)); o.w = o.bx.offsetWidth; o.h = o.bx.offsetHeight; }
      const fx = o.slide ? o.tx : o.x, fy = o.slide ? o.ty : o.y, lx = clamp(a.x, fx + 10, fx + o.w - 10), ly = fy + o.h;
      o.snap = o.fresh || o.off || cut; o.move = o.snap || !o.slide && (Math.hypot(a.x - lx, a.y - ly) > far || a.y < ly + 6 && fy > top + 1 || fy < top - 1 || !!this.wall(fx, fy, o.w, o.h)); return o; });   // (a box already at the top bar cannot rise over its car: it stays, else it shook)
    /* where the boxes stand (or are going): a box that moves keeps clear of them, over its car and raised over what is in the way */
    const R = L.filter(o => !o.move).map(o => ({ o, x: o.slide ? o.tx : o.x, y: o.slide ? o.ty : o.y })), clash = (o, x, y) => R.find(r => r.o !== o && x < r.x + r.o.w + 4 && r.x < x + o.w + 4 && y < r.y + r.o.h + 3 && r.y < y + o.h + 3);
    for (const o of L.filter(q => q.move).sort((p, q) => q.a.y - p.a.y)) {   // the lowest on the screen first: those above are raised over it
      const a = o.a; let x = clamp(a.x - 14, 6, W - o.w - 6), y = a.y - lift - o.h;
      for (let k = 0; k < 8; k++) {
        const r = clash(o, x, y); if (r) { y = r.y - o.h - 4; continue; }
        const q = this.wall(x, y, o.w, o.h); if (!q) break;
        // out from under a panel: beside it, above or below, the nearest that is on the screen
        const opt = [[q.x1, y], [q.x0 - o.w, y], [x, q.y0 - o.h], [x, q.y1]].filter(([X, Y]) => X >= 6 && X <= W - o.w - 6 && Y >= top && Y <= H - o.h - 6).sort((p, s) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(s[0] - x, s[1] - y));
        if (!opt.length) break; [x, y] = opt[0];
      }
      y = clamp(y, top, H - o.h - 6); R.push({ o, x, y }); if (o.snap) { o.x = o.tx = x; o.y = o.ty = y; o.slide = false; } else { o.tx = x; o.ty = y; o.slide = true; }
    }
    const k = 1 - Math.exp(-dt * 5);
    for (const o of L) {
      if (o.slide) { o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k; if (Math.abs(o.tx - o.x) + Math.abs(o.ty - o.y) < 0.6) { o.x = o.tx; o.y = o.ty; o.slide = false; } }
      const a = o.a, lx = clamp(a.x, o.x + 10, o.x + o.w - 10), ly = o.y + o.h, dx = a.x - lx, dy = a.y - ly, bt = `translate(${o.x.toFixed(0)}px, ${o.y.toFixed(0)}px)`, lt = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px) rotate(${Math.atan2(-dx, dy).toFixed(4)}rad)`;
      if (o.bt !== bt) { o.bt = bt; o.bx.style.transform = bt; } if (o.lt !== lt) { o.lt = lt; o.ln.style.transform = lt; o.ln.style.height = Math.hypot(dx, dy).toFixed(1) + 'px'; }
      o.fresh = false; if (o.off) { o.off = 0; o.e.classList.remove('off'); }
    }
    for (const q of this.items) if (!q.used && q.car >= 0) { if (!q.off) { q.off = 1; q.e.classList.add('off'); } if ((q.idle += dt) > 0.4 || !show) { q.car = -1; q.key = ''; } }   // faded: free for another car
  }
};
