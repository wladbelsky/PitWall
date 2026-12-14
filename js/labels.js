'use strict';
/* ===== The drivers' labels over the cars (the user, 2026-12-05) =====
   A television's tag over a car: its place in the race, its number (#7) on the car's colour, the driver, the team (in a free race, where no
   team has a name, the car's model), and a thin line to the car. The broadcast and the
   helicopter label the cars near enough to be made out (the one the camera follows first, then the nearest, a few at most); the overview
   labels the player's cars, always. Off with the property "Driver labels" (CFG.labels; the overview's stay) and with the HUD.
   The box stands where it was put and the line follows the car (the user: not a box riding on the car): put over its car when it comes
   into the picture or the camera cuts; it slides to a new place only when its line grows long or the car rises above it. Boxes never lie
   on one another, and never under the HUD's panels (the user: one went under the timing table): a box that would is put beside the panel,
   or above or below it, whichever is nearest; a car that is itself under a panel has no label, nor one hidden behind the land, a tree or a
   building (the user: a long lens over the track labelled cars behind trees and houses; `hidden`, each car five times a second). DOM over the canvas, laid out every frame after the camera (placeCamera); the text written only when it changes. A label
   no longer wanted fades out, its element kept for the next car. */
const LABELS = {
  el: null,
  items: [],
  MAX: 4,
  LIFT: 44,
  SEE: 1,
  STAY: 1.2,
  LOST: 0.3,
  _v: new V3(),
  want: [],
  walls: [],
  wT: 0,
  /* the HUD's panels, read four times a second (the radio grows and shrinks) */
  readWalls(dt) {
    if ((this.wT -= dt) > 0) return;
    this.wT = 0.25;
    this.walls.length = 0;
    const h = document.getElementById('hud');
    if (!h) return;
    for (const e of h.querySelectorAll('.top, .tower, .map, .radio, .mine, .pop, .lights')) {
      const r = e.getBoundingClientRect();
      if (r.width > 2 && r.height > 2)
        this.walls.push({ x0: r.left - 5, y0: r.top - 5, x1: r.right + 5, y1: r.bottom + 5 });
    }
  },
  wall(x, y, w, h) {
    return this.walls.find(r => x < r.x1 && r.x0 < x + w && y < r.y1 && r.y0 < y + h);
  },
  /* the free span of the screen a car at x, y has before a panel or the edge, across and up and down: a car going under the order table left the picture there */
  room(x, y, W, H) {
    let x0 = 0,
      x1 = W,
      y0 = 0,
      y1 = H;
    for (const r of this.walls) {
      if (y > r.y0 && y < r.y1) {
        if (r.x1 <= x) x0 = Math.max(x0, r.x1);
        else if (r.x0 >= x) x1 = Math.min(x1, r.x0);
      }
      if (x > r.x0 && x < r.x1) {
        if (r.y1 <= y) y0 = Math.max(y0, r.y1);
        else if (r.y0 >= y) y1 = Math.min(y1, r.y0);
      }
    }
    return [x0, x1, y0, y1];
  },
  /* what hides a car: a ball for each tree's crown, a box for each building (houses, the city's blocks), on a grid of 24 m made once a page;
     the land is read along the way */
  occ: null,
  occluders() {
    const G = new Map(),
      C = 24,
      key = (i, j) => i * 65536 + j,
      add = (x0, z0, x1, z1, o) => {
        for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++)
          for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) {
            const k = key(i, j);
            let L = G.get(k);
            if (!L) G.set(k, (L = []));
            L.push(o);
          }
      };
    // a crown is an ellipsoid of its species' shape (PLANTS: w wide, h high, its middle where PLANT.mid puts it); only what stands within
    // 400 m of the track: the cars are on it, and the cameras near it
    const t = MAP.trees,
      FORM = {
        fir: { w: 0.45, h: 1.5, mid: 1.4 },
        palm: { w: 0.8, h: 0.35, mid: 2.6 },
        cactus: { w: 0.25, h: 1, mid: 0.6 },
      },
      near = (x, z) => MAP.distAt(x, z) < 400;
    const kinds = (MAP.B.veg || []).map(k => {
      const S = PLANTS[k],
        K = PLANT.get(k);
      if (!S || !K) return null;
      const F = FORM[S.kind] || { w: S.w, h: S.h, mid: PLANT.mid(S) };
      return { size: K.size, w: F.w * 0.9, h: F.h * 0.9, mid: F.mid };
    });
    if (t)
      for (let k = 0; k < t.length; k += 5) {
        const x = t[k],
          z = t[k + 1],
          K = kinds[t[k + 2]];
        if (!K || !near(x, z)) continue;
        const s = lerp(K.size[0], K.size[1], t[k + 3]),
          rw = K.w * s,
          rh = K.h * s;
        add(x - rw, z - rw, x + rw, z + rw, {
          b: 0,
          x,
          y: groundH(x, z) + K.mid * s,
          z,
          iw: 1 / (rw * rw),
          ih: 1 / (rh * rh),
        });
      }
    for (const H of [MAP.houses, MAP.blocks])
      if (H)
        for (let i = 0; i < H.length; i += 8) {
          const x = H[i],
            z = H[i + 1],
            a = H[i + 2],
            w = H[i + 3] / 2,
            d = H[i + 4] / 2,
            y = groundH(x, z),
            R = Math.hypot(w, d);
          if (!near(x, z)) continue;
          add(x - R, z - R, x + R, z + R, {
            b: 1,
            x,
            z,
            c: Math.cos(a),
            s: Math.sin(a),
            w,
            d,
            y0: y - 2,
            y1: y + H[i + 5],
          });
        }
    return (this.occ = { G, C, key });
  },
  /* is the point hidden from the camera? Along the way from it, in steps of 2.5 m or more (160 at most), the last 4 m left out */
  hidden(px, py, pz, c = camera.position) {
    /* from the camera, or from c */
    const O = this.occ || this.occluders(),
      dx = px - c.x,
      dy = py - c.y,
      dz = pz - c.z,
      L = Math.hypot(dx, dy, dz),
      st = Math.max(2.5, L / 160),
      n = Math.floor((L - 4) / st);
    let lastK = NaN,
      list = null;
    for (let i = 1; i <= n; i++) {
      const f = (i * st) / L,
        x = c.x + dx * f,
        y = c.y + dy * f,
        z = c.z + dz * f;
      if (groundH(x, z) > y + 0.3) return true;
      const k = O.key(Math.floor(x / O.C), Math.floor(z / O.C));
      if (k !== lastK) {
        lastK = k;
        list = O.G.get(k);
      }
      if (!list) continue;
      for (const o of list)
        if (o.b) {
          const u = (x - o.x) * o.c + (z - o.z) * o.s,
            v = (z - o.z) * o.c - (x - o.x) * o.s;
          if (Math.abs(u) < o.w && Math.abs(v) < o.d && y > o.y0 && y < o.y1) return true;
        } else {
          const a = x - o.x,
            b = y - o.y,
            e = z - o.z;
          if ((a * a + e * e) * o.iw + b * b * o.ih < 1) return true;
        }
    }
    return false;
  },
  build() {
    const e = (this.el = document.createElement('div'));
    e.id = 'tags';
    document.body.appendChild(e);
  },
  item(car) {
    let o = this.items.find(q => q.car === car) || this.items.find(q => q.car < 0);
    if (o) {
      if (o.car !== car) o.fresh = true;
      o.car = car;
      return o;
    }
    const e = document.createElement('div');
    e.className = 'dl off';
    e.innerHTML =
      '<i class="ln"></i><div class="bx"><b class="ps"></b><b class="no"></b><div class="tx"><span class="nm"></span><span class="tm"></span></div></div>';
    this.el.appendChild(e);
    o = {
      e,
      ln: e.querySelector('.ln'),
      bx: e.querySelector('.bx'),
      ps: e.querySelector('.ps'),
      no: e.querySelector('.no'),
      nm: e.querySelector('.nm'),
      tm: e.querySelector('.tm'),
      car,
      key: '',
      w: 0,
      h: 0,
      off: 1,
      idle: 0,
      x: 0,
      y: 0,
      tx: 0,
      ty: 0,
      slide: false,
      fresh: true,
      bt: '',
      lt: '',
    };
    this.items.push(o);
    return o;
  },
  /* "Ravi Velström" → R. VELSTRÖM */
  name(c) {
    const n = HUD.who(c, true),
      p = n.split(' ');
    return (p.length > 1 ? p[0][0] + '. ' + p.slice(1).join(' ') : n).toUpperCase();
  },
  /* the ink on a colour as the number plates have it (GARAGE.ink); '#888' is '#888888' */
  ink(hex) {
    const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, d => d + d) : hex;
    return (
      '#' +
      GARAGE.ink(parseInt(h.slice(1), 16))
        .toString(16)
        .padStart(6, '0')
    );
  },
  on() {
    const R = ACTION.R,
      over = CFG.cam === 'over';
    return !!(
      R &&
      HUD.on &&
      CFG.hud &&
      !(typeof PADDOCK !== 'undefined' && PADDOCK.on) &&
      GAME.mode !== 'base' &&
      (over || (CFG.labels && (CFG.cam === 'tv' || CFG.cam === 'heli' || CFG.cam === 'car')))
    );
  },
  /* where a car is on the screen, if it can be labelled there: in the picture, not a speck, not under a panel, not hidden */
  spot(v, dt, W, H, cam, over, f) {
    const c = v.c;
    if (!c || v.gone || c.sc || c.mode === 'out' || c.mode === 'gone' || v.x === undefined || (over && !c.mine))
      return null;
    const p = this._v.set(v.x, v.y + (over ? 1 : 1.5), v.z).project(camera);
    if (p.z >= 1 || Math.abs(p.x) > 1.02 || Math.abs(p.y) > 1.02) return null;
    const d = Math.hypot(v.x - cam.x, v.y - cam.y, v.z - cam.z),
      px = (4.6 * f) / Math.max(d, 1);
    if (!over && px < 30) return null; // a car of fewer pixels than this is a speck: no label
    const x = ((p.x + 1) / 2) * W,
      y = ((1 - p.y) / 2) * H;
    if (this.wall(x - 3, y - 3, 6, 6)) return null; // under a panel: no label
    if (!over) {
      if (!((v.visT -= dt) > 0)) {
        v.visT = 0.2;
        v.vis = !this.hidden(v.x, v.y + 0.9, v.z);
      }
      if (!v.vis) return null;
    } // behind the land, a tree, a building: none either
    return { v, c, x, y, d, first: 0 };
  },
  /* which cars, where on the screen. A car is labelled once it has been in the shot SEE s and, by how it crosses the screen, will stay in it STAY s
     more (the user: at a crash every car going past got a label that was gone at once); the one the camera follows at once, the overview's always.
     Out of it for a moment (a trunk, a panel's edge: under LOST s) a car keeps its count, and its label, faded, comes back at once. A new shot, a
     new camera, the labels off for a while: everybody counts again. A frame of no time (a resize) moves nothing on */
  pick(dt = 0) {
    const W = innerWidth,
      H = innerHeight,
      cam = camera.position,
      over = CFG.cam === 'over',
      f = H / (2 * Math.tan((camera.fov / 2) * DEG)),
      S = typeof CAMS !== 'undefined' && CAMS.shot,
      out = this.want;
    out.length = 0;
    const cut = S !== this.pickShot || CFG.cam !== this.pickCam || this.stale;
    this.pickShot = S;
    this.pickCam = CFG.cam;
    this.stale = false;
    for (const v of CARS.list) {
      if (cut) {
        v.seeT = v.lostT = 0;
        v.sx = undefined;
      }
      const a = this.spot(v, dt, W, H, cam, over, f);
      if (!a) {
        if ((v.lostT = (v.lostT || 0) + dt) > this.LOST) {
          v.seeT = 0;
          v.sx = undefined;
        }
        continue;
      }
      v.lostT = 0;
      a.first = S && S.v === v ? 1 : 0;
      if (dt > 0) {
        const k = 1 - Math.exp(-dt * 8);
        if (v.sx !== undefined) {
          const ux = v.svx,
            uy = v.svy;
          v.svx += ((a.x - v.sx) / dt - v.svx) * k;
          v.svy += ((a.y - v.sy) / dt - v.svy) * k;
          v.sax += ((v.svx - ux) / dt - v.sax) * k;
          v.say += ((v.svy - uy) / dt - v.say) * k;
        } else v.svx = v.svy = v.sax = v.say = 0;
        v.seeT = (v.seeT || 0) + dt;
      }
      v.sx = a.x;
      v.sy = a.y; // its speed across the screen, px/s, and how that changes (a car nearing a post's camera, or trailing the one it follows, goes faster and faster)
      // a car not labelled now: once it has been seen SEE s and will be, STAY s on, still clear of the panels and the edges (a label not shown, faded, is not
      // shown again without it: a car slipping in and out from under a panel had one for a frame)
      if (!over && !a.first && !this.items.some(q => q.car === v.i && !q.off)) {
        const [x0, x1, y0, y1] = this.room(a.x, a.y, W, H),
          T = this.STAY,
          px = a.x + v.svx * T + (v.sax * T * T) / 2,
          py = a.y + v.svy * T + (v.say * T * T) / 2;
        if (v.seeT < this.SEE || px < x0 || px > x1 || py < y0 || py > y1) continue;
      }
      out.push(a);
    }
    // the followed car first, then those already labelled, then the nearest: with more cars than places a label keeps its place (in a train of cars
    // passing a post the nearest four changed every frame, and the fifth's label came and went in a frame)
    const had = new Set(this.items.filter(q => q.car >= 0 && !q.off).map(q => q.car));
    out.sort((a, b) => b.first - a.first || had.has(b.v.i) - had.has(a.v.i) || a.d - b.d);
    const max = document.body.classList.contains('phone') ? this.MAX - 1 : this.MAX;
    if (!over && out.length > max) out.length = max;
    return out;
  },
  update(dt = 0) {
    const show = this.on();
    if (!this.el) {
      if (!show) return;
      this.build();
    }
    if (show) this.readWalls(dt || 1);
    if (!show) this.stale = true;
    const P = show ? this.pick(dt) : [],
      W = innerWidth,
      H = innerHeight - CFG.tb,
      ph = document.body.classList.contains('phone'),
      top = ph ? 70 : 52,
      lift = ph ? 30 : this.LIFT,
      far = Math.min(W, H) * 0.2 + 40;
    const S = typeof CAMS !== 'undefined' && CAMS.shot,
      cut = S !== this.shotWas || CFG.cam !== this.camWas;
    this.shotWas = S;
    this.camWas = CFG.cam;
    for (const q of this.items) q.used = false;
    const L = P.map(a => {
      const o = this.item(a.v.i),
        c = a.c;
      o.used = true;
      o.idle = 0;
      o.a = a;
      const key = c.pos + '|' + c.no + '|' + this.name(c) + '|' + c.mine;
      if (o.key !== key) {
        o.key = key;
        const q = HUD.team(c),
          hue = HUD.hue(c),
          m = MODEL[c.type];
        o.ps.textContent = c.pos;
        o.no.textContent = '#' + c.no;
        o.nm.textContent = this.name(c);
        o.tm.textContent = q ? q.name.toUpperCase() : m ? m.name.toUpperCase() : '';
        o.e.classList.toggle('me', !!c.mine);
        o.e.style.setProperty('--c', hue);
        o.e.style.setProperty('--k', this.ink(hue));
        o.w = o.bx.offsetWidth;
        o.h = o.bx.offsetHeight;
      }
      const fx = o.slide ? o.tx : o.x,
        fy = o.slide ? o.ty : o.y,
        lx = clamp(a.x, fx + 10, fx + o.w - 10),
        ly = fy + o.h;
      o.snap = o.fresh || o.off || cut;
      o.move =
        o.snap ||
        (!o.slide &&
          (Math.hypot(a.x - lx, a.y - ly) > far ||
            (a.y < ly + 6 && fy > top + 1) ||
            fy < top - 1 ||
            !!this.wall(fx, fy, o.w, o.h)));
      return o;
    }); // (a box already at the top bar cannot rise over its car: it stays, else it shook)
    /* where the boxes stand (or are going): a box that moves keeps clear of them, over its car and raised over what is in the way */
    const R = L.filter(o => !o.move).map(o => ({ o, x: o.slide ? o.tx : o.x, y: o.slide ? o.ty : o.y })),
      clash = (o, x, y) =>
        R.find(r => r.o !== o && x < r.x + r.o.w + 4 && r.x < x + o.w + 4 && y < r.y + r.o.h + 3 && r.y < y + o.h + 3);
    for (const o of L.filter(q => q.move).sort((p, q) => q.a.y - p.a.y)) {
      // the lowest on the screen first: those above are raised over it
      const a = o.a;
      let x = clamp(a.x - 14, 6, W - o.w - 6),
        y = a.y - lift - o.h;
      for (let k = 0; k < 8; k++) {
        const r = clash(o, x, y);
        if (r) {
          y = r.y - o.h - 4;
          continue;
        }
        const q = this.wall(x, y, o.w, o.h);
        if (!q) break;
        // out from under a panel: beside it, above or below, the nearest that is on the screen
        const opt = [
          [q.x1, y],
          [q.x0 - o.w, y],
          [x, q.y0 - o.h],
          [x, q.y1],
        ]
          .filter(([X, Y]) => X >= 6 && X <= W - o.w - 6 && Y >= top && Y <= H - o.h - 6)
          .sort((p, s) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(s[0] - x, s[1] - y));
        if (!opt.length) break;
        [x, y] = opt[0];
      }
      y = clamp(y, top, H - o.h - 6);
      R.push({ o, x, y });
      if (o.snap) {
        o.x = o.tx = x;
        o.y = o.ty = y;
        o.slide = false;
      } else {
        o.tx = x;
        o.ty = y;
        o.slide = true;
      }
    }
    const k = 1 - Math.exp(-dt * 5);
    for (const o of L) {
      if (o.slide) {
        o.x += (o.tx - o.x) * k;
        o.y += (o.ty - o.y) * k;
        if (Math.abs(o.tx - o.x) + Math.abs(o.ty - o.y) < 0.6) {
          o.x = o.tx;
          o.y = o.ty;
          o.slide = false;
        }
      }
      const a = o.a,
        lx = clamp(a.x, o.x + 10, o.x + o.w - 10),
        ly = o.y + o.h,
        dx = a.x - lx,
        dy = a.y - ly,
        bt = `translate(${o.x.toFixed(0)}px, ${o.y.toFixed(0)}px)`,
        lt = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px) rotate(${Math.atan2(-dx, dy).toFixed(4)}rad)`;
      if (o.bt !== bt) {
        o.bt = bt;
        o.bx.style.transform = bt;
      }
      if (o.lt !== lt) {
        o.lt = lt;
        o.ln.style.transform = lt;
        o.ln.style.height = Math.hypot(dx, dy).toFixed(1) + 'px';
      }
      o.fresh = false;
      if (o.off) {
        o.off = 0;
        o.e.classList.remove('off');
      }
    }
    for (const q of this.items)
      if (!q.used && q.car >= 0) {
        if (!q.off) {
          q.off = 1;
          q.e.classList.add('off');
        }
        if ((q.idle += dt) > 0.4 || !show) {
          q.car = -1;
          q.key = '';
        }
      } // faded: free for another car
  },
};
