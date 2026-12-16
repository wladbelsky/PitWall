'use strict';
/* ===== Liveries: how a car is painted =====
   A livery is a few numbers and names (LIVERY.roll makes one from a seed; later the player's own): a palette, a scheme, the car's
   number, its sponsors. It is drawn once on a picture of five views of the car (LIV, js/bodywork.js) in the car's own metres, so a
   stripe that runs over a wing meets itself on the other side. All pictures of a field lie in one array of textures.           */
const PALETTES = [
  // the body, two colours that go with it, the ink of its letters
  [0xc8201c, 0xf4f4f0, 0x17191d, 0xf4f4f0],
  [0x123a6e, 0xf0b21a, 0xf4f4f0, 0xf4f4f0],
  [0xf4f4f0, 0x1f5fb8, 0xc8201c, 0x17191d],
  [0x17191d, 0xf0b21a, 0x8a8f96, 0xf0b21a],
  [0xf0741a, 0x17314e, 0xf4f4f0, 0xf4f4f0],
  [0x0f5a3c, 0xd8c078, 0xf4f4f0, 0xf4f4f0],
  [0xf2c21a, 0x17191d, 0xc8201c, 0x17191d],
  [0x2f9be0, 0xf4f4f0, 0x123a6e, 0xf4f4f0],
  [0xd8dadc, 0xc8201c, 0x17191d, 0x17191d],
  [0x5a1f7a, 0x52e0c0, 0xf4f4f0, 0xf4f4f0],
  [0xf4f4f0, 0x17191d, 0x52c0b0, 0x17191d],
  [0x7a1a2a, 0xe8dcc0, 0xd09a3a, 0xe8dcc0],
  [0x1a1f2c, 0xd83a7a, 0x2f9be0, 0xf4f4f0],
  [0x7fb02a, 0x17191d, 0xf4f4f0, 0x17191d],
  [0xe8e2d0, 0x0f5a4c, 0xc8501c, 0x0f5a4c],
  [0x3a6ea8, 0xf0741a, 0xf4f4f0, 0xf4f4f0],
  [0x24272c, 0xc8201c, 0xf4f4f0, 0xf4f4f0],
  [0xf4f4f0, 0xf0741a, 0x24272c, 0x24272c],
  [0x0a7a8a, 0xf4f4f0, 0xf2c21a, 0xf4f4f0],
  [0xd0d4c8, 0x3a5a2a, 0x17191d, 0x17191d],
];
const LIVERY = {
  SAFETY: {
    sc: true,
    pal: [0xf4f4f0, 0xff6a10, 0x17191d, 0x17191d],
    scheme: 'two',
    r: [0, 0.37, 0.9, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0],
    gloss: 1,
  },
  tex: null,
  FACE: LOGO.FACE,
  SCHEMES: GARAGE_SCHEMES,
  /* a livery from a seed: { pal, scheme, no, brands: [four companies], r: numbers the scheme is drawn by, gloss: 0.15 matt, 0.6 pearl, 1 gloss } */
  roll(seed, no) {
    const r = mulberry32(seed * 7919 + 13),
      b = [];
    while (b.length < 5) {
      const k = Math.floor(r() * BRANDS.length);
      if (!b.includes(k)) b.push(k);
    }
    const o = {
      pal: PALETTES[Math.floor(r() * PALETTES.length)],
      scheme: this.SCHEMES[Math.floor(r() * this.SCHEMES.length)],
      no: no || 1 + Math.floor(r() * 99),
      brands: b,
      r: Array.from({ length: 12 }, r),
      gloss: r() < 0.16 ? 0.15 : 1,
    };
    if (r() < 0.1 && o.gloss === 1) o.gloss = 0.6;
    return o;
  }, // a tenth of the glossy ones pearl: drawn last, so nothing else moves
  css: LOGO.css,
  lum: h => ((h >> 16) * 0.3 + ((h >> 8) & 255) * 0.59 + (h & 255) * 0.11) / 255,
  ctx: null,
  /* the picture's side on the card: LIV.S, half of it for a field on the low preset (2026-12-16: 5 MB a car, 144 MB for 26 — more than half of
     all its textures); the team's own two at the base, seen close while they are painted, keep the whole */
  S: LIV.S,
  size: n => (CFG.low && n > 4 ? LIV.S / 2 : LIV.S),
  draw(L) {
    const at = Object.assign(
      { hood: 1.45, nose: 0.5, tail: 0.62, side: [-0.64, 0.66, 0.13] },
      L.type && CARS_OF[L.type].badge
    );
    if (!this.ctx) {
      const c = document.createElement('canvas');
      c.width = c.height = LIV.S;
      this.ctx = c.getContext('2d', { willReadFrequently: true });
    }
    const g = this.ctx,
      [A, B, C, ink] = L.pal.map(this.css);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = A;
    g.fillRect(0, 0, LIV.S, LIV.S);
    // a view in the car's metres: x forward, y up (from above: z to the right of the car)
    const view = (v, f) => {
      const [a, b, w, h] = LIV[v],
        T = v === 'top',
        E = v === 'front' || v === 'rear',
        kx = (w / (E ? LIV.W : LIV.L)) * (v === 'left' || v === 'front' ? -1 : 1),
        ky = (h / (T ? LIV.W : E ? 1 : LIV.H)) * (T ? 1 : -1);
      g.save();
      g.beginPath();
      g.rect(a, b, w, h);
      g.clip();
      g.setTransform(kx, 0, 0, ky, a + w / 2, T ? b + h / 2 : b + h);
      f(v, T, E);
      g.restore();
    };
    const poly = (c, P) => {
        g.fillStyle = c;
        g.beginPath();
        P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
        g.fill();
      },
      r = L.r,
      sides = f => {
        view('right', f);
        view('left', f);
      },
      all = f => {
        sides(f);
        view('top', f);
      };
    // the scheme's variant (the player's arrows, eight of each), as the garage reads it
    const V = GARAGE.cutOf(L),
      P8 = a => a[V],
      wf = [1.2, 1.6, 2, 2.4][V & 3],
      wa = V > 3 ? 0.16 : 0.09,
      wp = V * 0.8,
      flat = (v, c, h = 3) =>
        view(v, () => {
          g.fillStyle = c;
          g.fillRect(-2, -1, 4, h + 1);
        });
    const S = {
      stripes: () => {
        const [w, n, pin] = P8([
            [0.26, 1, 1],
            [0.13, 1, 1],
            [0.14, 2, 1],
            [0.2, 2, 0],
            [0.32, 1, 0],
            [0.08, 3, 1],
            [0.08, 2, 1],
            [0.2, -1, 1],
          ]),
          o = n === 2 ? 0.12 + w : 0.3,
          at = n === -1 ? [0.36] : n === 3 ? [-o, 0, o] : n === 2 ? [-o, o] : [0];
        view('top', () => {
          for (const z of at) {
            poly(B, [
              [-3, z - w],
              [3, z - w],
              [3, z + w],
              [-3, z + w],
            ]);
            if (pin)
              for (const k of [-1, 1])
                poly(C, [
                  [-3, z + k * (w + 0.03)],
                  [3, z + k * (w + 0.03)],
                  [3, z + k * (w + 0.055)],
                  [-3, z + k * (w + 0.055)],
                ]);
          }
        });
        for (const v of ['front', 'rear'])
          view(v, () => {
            for (const z of at)
              poly(B, [
                [z - w, -1],
                [z + w, -1],
                [z + w, 2],
                [z - w, 2],
              ]);
          });
        sides(() => {
          poly(B, [
            [-3, 0],
            [3, 0],
            [3, 0.2],
            [-3, 0.27],
          ]);
          poly(C, [
            [-3, 0.29],
            [3, 0.22],
            [3, 0.24],
            [-3, 0.32],
          ]);
        });
      },
      sweep: () => {
        const a = [0.2, 0.45, 0.7, 0.9][V & 3],
          [X, Y] = V > 3 ? [B, C] : [C, B],
          q = (c, o) => {
            g.fillStyle = c;
            g.beginPath();
            g.moveTo(-3, -0.1);
            g.lineTo(2.6 - o, -0.1);
            g.bezierCurveTo(1.2 - o, 0.1, a - o, 0.25, -0.2 - o, 0.62);
            g.bezierCurveTo(-0.9 - o, 0.95, -1.5 - o, 1.2, -1.7 - o, 1.6);
            g.lineTo(-3, 1.6);
            g.fill();
          };
        sides(() => {
          q(X, -0.1);
          q(Y, 0.03);
        });
        view('top', () => {
          for (const [c, o] of [
            [X, -0.1],
            [Y, 0.03],
          ])
            poly(c, [
              [-3, -2],
              [-0.95 - o, -2],
              [-0.95 - o, -0.9],
              [-1.75 - o, 0],
              [-0.95 - o, 0.9],
              [-0.95 - o, 2],
              [-3, 2],
            ]);
        });
        flat('rear', Y);
      },
      two: () => {
        const [y, k, hood] = P8([
          [0.42, 0, 0],
          [0.5, -0.06, 1],
          [0.56, 0.08, 0],
          [0.62, 0, 1],
          [0.46, 0.1, 0],
          [0.52, -0.08, 0],
          [0.6, 0.12, 1],
          [0.38, 0.03, 0],
        ]);
        sides(() => {
          poly(C, [
            [-3, -1],
            [3, -1],
            [3, y - 3 * k + 0.03],
            [-3, y + 3 * k + 0.03],
          ]);
          poly(B, [
            [-3, -1],
            [3, -1],
            [3, y - 3 * k],
            [-3, y + 3 * k],
          ]);
        });
        for (const v of ['front', 'rear'])
          view(v, () => {
            const h = y + (v === 'front' ? -2.3 : 2.2) * k;
            g.fillStyle = C;
            g.fillRect(-2, -1, 4, h + 1.03);
            g.fillStyle = B;
            g.fillRect(-2, -1, 4, h + 1);
          });
        if (hood)
          view('top', () =>
            poly(B, [
              [0.55, -0.5],
              [2.6, -0.28],
              [2.6, 0.28],
              [0.55, 0.5],
            ])
          );
      },
      hoop: () => {
        const w = [0.5, 0.65, 0.8, 0.38][V & 3],
          x = V > 3 ? 0.62 : -0.15;
        sides(() => {
          poly(C, [
            [x - w - 0.06, -1],
            [x + w - 0.1, -1],
            [x + w + 0.2, 2],
            [x - w + 0.2, 2],
          ]);
          poly(B, [
            [x - w, -1],
            [x + w - 0.16, -1],
            [x + w + 0.14, 2],
            [x - w + 0.26, 2],
          ]);
        });
        view('top', () => {
          poly(C, [
            [x - w + 0.1, -2],
            [x + w + 0.12, -2],
            [x + w + 0.12, 2],
            [x - w + 0.1, 2],
          ]);
          poly(B, [
            [x - w + 0.16, -2],
            [x + w + 0.06, -2],
            [x + w + 0.06, 2],
            [x - w + 0.16, 2],
          ]);
        });
        flat('front', B, 0.24);
      },
      // a band from the sills over the roof, leaning (a: m forward a m up), w half its width
      sash: () => {
        const [a, w, pin] = P8([
            [0.55, 0.3, 1],
            [-0.55, 0.3, 1],
            [0, 0.34, 0],
            [0.9, 0.22, 1],
            [-0.9, 0.22, 0],
            [0.35, 0.48, 0],
            [-0.3, 0.5, 1],
            [0.6, 0.16, 0],
          ]),
          x0 = -0.35;
        const sb = (c, e) =>
            sides(() =>
              poly(c, [
                [x0 - w - e - a * 0.6, 0],
                [x0 + w + e - a * 0.6, 0],
                [x0 + w + e + a * 0.8, 1.4],
                [x0 - w - e + a * 0.8, 1.4],
              ])
            ),
          tb = (c, e) =>
            view('top', () => {
              const x = x0 + a * 0.8;
              poly(c, [
                [x - w - e, -2],
                [x + w + e, -2],
                [x + w + e, 2],
                [x - w - e, 2],
              ]);
            });
        if (pin) {
          sb(C, 0.06);
          tb(C, 0.06);
        }
        sb(B, 0);
        tb(B, 0);
      },
      bars: () => {
        const n = 5 + (V & 3),
          s = V > 3 ? 0.7 : 0.3;
        all((v, T) => {
          for (let i = 0; i < n; i++) {
            const x = -2.3 + i * 0.42,
              w = lerp(0.34, 0.05, i / n);
            if (T)
              for (const k of [-1, 1])
                poly(i % 3 === 1 ? C : B, [
                  [x + s, 0],
                  [x + s + w, 0],
                  [x + w + s * 0.4, k * 1.2],
                  [x + s * 0.4, k * 1.2],
                ]);
            else
              poly(i % 3 === 1 ? C : B, [
                [x - s * 0.5, -0.1],
                [x - s * 0.5 + w, -0.1],
                [x + s * 1.31 + w, 1.5],
                [x + s * 1.31, 1.5],
              ]);
          }
        });
        flat('rear', B, 0.5);
      },
      // arrows pointing forward along the sides and down the middle
      chevrons: () => {
        const n = [2, 3, 4, 3, 2, 5, 3, 4][V],
          t = [0.24, 0.17, 0.12, 0.2, 0.32, 0.1, 0.15, 0.13][V],
          x0 = V & 1 ? -1.9 : -0.9,
          L = 0.42,
          gap = t + 0.12,
          cc = i => (V > 3 && i % 2 ? C : B);
        const chev = (c, x, y, h) =>
          poly(c, [
            [x, y + h],
            [x + t, y + h],
            [x + t + L, y],
            [x + t, y - h],
            [x, y - h],
            [x + L, y],
          ]);
        sides(() => {
          for (let i = 0; i < n; i++) chev(cc(i), x0 + i * gap, 0.6, 0.34);
          poly(C, [
            [-3, 0.2],
            [3, 0.2],
            [3, 0.24],
            [-3, 0.24],
          ]);
        });
        view('top', () => {
          for (let i = 0; i < n; i++) chev(cc(i), x0 + i * gap, 0, 0.78);
        });
        flat('rear', B, 0.36);
      },
      // the colour broken into bands that thin out: d 0 from the tail to the nose, 1 the other way, ±0.45 leaning, 3 from the sills up; two: every other band the third colour
      fade: () => {
        const [d, n, two] = P8([
          [0, 12, 0],
          [0, 18, 0],
          [1, 12, 0],
          [0.45, 14, 0],
          [-0.45, 14, 0],
          [3, 9, 0],
          [3, 14, 0],
          [0, 14, 1],
        ]);
        const run = (u0, u1, f) => {
            const st = (u1 - u0) / n;
            f(B, -9, u0);
            for (let i = 0; i < n; i++)
              f(two && i % 2 ? C : B, u0 + i * st, u0 + i * st + st * (1 - (i + 0.5) / n) ** 1.15 * 0.92);
          },
          X = (c, a, b) => {
            g.fillStyle = c;
            g.fillRect(a, -3, b - a, 6);
          },
          Y = (c, a, b) => {
            g.fillStyle = c;
            g.fillRect(-9, a, 18, b - a);
          };
        if (d === 3) {
          sides(() => run(0.12, 1.02, Y));
          for (const v of ['front', 'rear']) view(v, () => run(0.08, 0.9, Y));
          return;
        }
        all((v, T) => {
          if (d === 1) g.scale(-1, 1);
          else if (d && !T) g.transform(1, 0, d, 1, 0, 0);
          run(-1.8, 1.8, X);
        });
        flat(d === 1 ? 'front' : 'rear', B);
      },
      // the dots run the whole length (they stopped at the middle of the hood: the nose of the variants that start there was bare — the user)
      dots: () => {
        const z = [0.066, 0.05, 0.085, 0.066][V & 3],
          st = z / 0.066,
          back = V > 3;
        all((v, T) => {
          g.fillStyle = (V & 3) === 3 ? C : B;
          for (let i = 0; i < 61 / st; i++)
            for (let j = -13 / st; j < 14 / st; j++) {
              const x = -2.5 + i * 0.085 * st,
                y = j * 0.1 * st + (i % 2) * 0.05 * st,
                s = z * smoothstep(0.9, -2.2, (back ? -x : x) + (T ? 0 : (y - 0.5) * -0.8));
              if (s > 0.005) {
                g.beginPath();
                g.arc(x, T ? y : y + 0.5, s, 0, TAU);
                g.fill();
              }
            }
        });
        flat(back ? 'front' : 'rear', B);
      },
      // a chequered flag that comes apart square by square towards the other end
      checks: () => {
        const s = [0.16, 0.12, 0.2, 0.14][V & 3],
          back = V > 3,
          R = mulberry32(V * 131 + 7),
          Q = V & 1 ? C : B;
        all((v, T) => {
          const J = Math.ceil((T ? 1.1 : 1.4) / s);
          for (let i = -Math.ceil(2.6 / s); i < 2.6 / s; i++)
            for (let j = T ? -J : 0; j < J; j++) {
              if ((i + j) & 1) continue;
              const x = i * s,
                k = clamp((smoothstep(0.6, -1.9, back ? -x - s : x) + (R() - 0.5) * 0.5) * 1.6, 0, 1);
              if (k < 0.08) continue;
              const m = (s * (1 - k)) / 2;
              g.fillStyle = Q;
              g.fillRect(x + m, j * s + m, s - 2 * m, s - 2 * m);
            }
        });
        view(back ? 'front' : 'rear', () => {
          g.fillStyle = Q;
          for (let i = -8; i < 8; i++) for (let j = 0; j < 9; j++) if (!((i + j) & 1)) g.fillRect(i * s, j * s, s, s);
        });
      },
      // blocks of the two colours, thinning out like a picture coming apart
      pixels: () => {
        const s = [0.09, 0.06, 0.13, 0.08][V & 3],
          back = V > 3,
          R = mulberry32(V * 977 + 3),
          cs = [B, C, B];
        all((v, T) => {
          const J = Math.ceil((T ? 1.1 : 1.4) / s);
          for (let i = -Math.ceil(2.6 / s); i < 2.6 / s; i++)
            for (let j = T ? -J : 0; j < J; j++) {
              const x = i * s;
              if (R() < smoothstep(0.4, -1.8, (back ? -x - s : x) + R() * 0.9 - 0.45)) {
                g.fillStyle = cs[Math.floor(R() * 3)];
                g.fillRect(x, j * s, s * 1.02, s * 1.02);
              }
            }
        });
        flat(back ? 'front' : 'rear', B);
      },
      hex: () => {
        const s = [0.15, 0.11, 0.2, 0.13][V & 3],
          back = V > 3,
          fill = V & 1,
          R = mulberry32(V * 313 + 5),
          h = (s * Math.sqrt(3)) / 2;
        all((v, T) => {
          const J = Math.ceil((T ? 1.2 : 1.5) / (h * 2));
          for (let i = -Math.ceil(2.7 / (s * 1.5)); i < 2.7 / (s * 1.5); i++)
            for (let j = T ? -J : -1; j < J; j++) {
              const x = i * s * 1.5,
                y = j * h * 2 + (i & 1) * h,
                p = smoothstep(0.5, -1.9, back ? -x : x) - R() * 0.35;
              if (p <= 0.08) continue;
              const k = s * Math.min(1, p * 1.3) * 0.94;
              g.beginPath();
              for (let a = 0; a < 6; a++)
                g.lineTo(x + Math.cos((a * Math.PI) / 3) * k, y + Math.sin((a * Math.PI) / 3) * k);
              g.closePath();
              if (fill) {
                g.fillStyle = (i + j) % 3 ? B : C;
                g.fill();
              } else {
                g.strokeStyle = B;
                g.lineWidth = s * 0.34;
                g.stroke();
              }
            }
        });
        flat(back ? 'front' : 'rear', B);
      },
      shards: () => {
        const R = mulberry32(V * 7919 + 101),
          c = [B, C, A, B];
        all((v, T) => {
          for (let i = 0; i < 26; i++) {
            const x = -2.6 + R() * 3.4,
              y = T ? (R() - 0.5) * 2.4 : R() * 1.3,
              s = lerp(0.2, 0.75, R()) * smoothstep(1.2, -1.8, x),
              a = R() * TAU;
            poly(
              c[i % 4],
              [0, 1, 2].map(k => [x + Math.cos(a + k * 2.1) * s * (k ? 1 : 1.5), y + Math.sin(a + k * 2.1) * s * 0.7])
            );
          }
        });
        view('rear', () => {
          for (let i = 0; i < 12; i++)
            poly(
              c[i % 4],
              [0, 1, 2].map(() => [(R() - 0.5) * 2.4, R()])
            );
        });
      },
      // tongues of fire from the nose back along the sides and over the hood, the nose all of it (the front of the hood takes the view from the
      // front: half of it bare, the fire seemed to start mid-hood — the user); odd variants edged in the third colour
      flames: () => {
        const n = [4, 5, 3, 4, 5, 3, 6, 4][V],
          len = [1.6, 2.1, 1.3, 2.5, 1.8, 2.8, 1.5, 2.2][V],
          edge = V & 1 ? C : null,
          R = mulberry32(V * 59 + 11);
        const lick = (c, y0, y1, tip, ty, e) => {
          g.fillStyle = c;
          g.beginPath();
          g.moveTo(3, y0 - e);
          g.bezierCurveTo(1.4, y0 - e, tip + 0.9, ty - 0.12 - e, tip - e, ty);
          g.bezierCurveTo(tip + 0.7, ty + 0.08 + e, 1.2, y1 + e, 3, y1 + e);
          g.fill();
        };
        const F = Array.from({ length: n }, (_, i) => {
            const y0 = 0.2 + (i * 0.62) / n,
              y1 = y0 + 0.62 / n + 0.03;
            return [y0, y1, 2.2 - len * (0.65 + 0.35 * R()), lerp(y0, y1, 0.5) + (R() - 0.5) * 0.25];
          }),
          both = (D, dy) => {
            if (edge) for (const q of D) lick(edge, q[0] + dy, q[1] + dy, q[2], q[3] + dy, 0.035);
            for (const q of D) lick(B, q[0] + dy, q[1] + dy, q[2], q[3] + dy, 0);
          };
        sides(() => both(F, 0));
        view('top', () => {
          for (const s of [-1, 1]) {
            g.save();
            g.scale(1, s);
            both(F, -0.16);
            g.restore();
          }
        });
        // the nose goes on with what meets it (it was all B: the bonnet's flames broke where it turns down to the nose): the sides' licks, all one band at the nose, its height; the bonnet's middle line
        view('front', () => {
          if (edge) {
            g.fillStyle = edge;
            g.fillRect(-2, 0.165, 4, 0.72);
          }
          g.fillStyle = B;
          g.fillRect(-2, 0.2, 4, 0.65);
          if (edge) {
            g.fillStyle = edge;
            g.fillRect(-0.04, 0.165, 0.08, 0.72);
          }
          g.fillStyle = A;
          g.fillRect(edge ? -0.005 : -0.04, 0.165, edge ? 0.01 : 0.08, 0.72);
        });
      },
      waves: () => {
        all((v, T) => {
          for (let k = 0; k < 3; k++) {
            const b = (T ? -0.2 : 0.3) + k * 0.14;
            g.strokeStyle = [B, C, B][k];
            g.lineWidth = [0.11, 0.045, 0.05][k];
            for (const s of T ? [1, -1] : [1]) {
              g.beginPath();
              for (let x = -2.6; x < 2.6; x += 0.05)
                g.lineTo(x, s * (b + (T ? 0.5 : 0)) + Math.sin(x * wf + k * 0.3 + wp) * wa * s);
              g.stroke();
            }
          }
        });
        for (const v of ['front', 'rear'])
          view(v, () => {
            for (let k = 0; k < 3; k++) {
              g.fillStyle = [B, C, B][k];
              const h = [0.11, 0.045, 0.05][k],
                y = 0.3 + k * 0.14 + Math.sin((v === 'front' ? 2.1 : -2.1) * wf + k * 0.3 + wp) * wa;
              g.fillRect(-2, y - h / 2, 4, h);
            }
          });
      },
    };
    (S[L.scheme] || S.two)();
    // letters: read the right way round in every view; h their height in m, turn: from above, across the car
    const text = (s, x, y, h, font, fill, o = {}) =>
      view(o.v, () => {
        const T = g.getTransform(),
          sx = Math.sign(T.a),
          P = 100;
        g.translate(x, y);
        g.scale((sx * h) / P, ((T.d > 0 ? 1 : -1) * h) / P);
        if (o.turn) g.rotate(o.turn);
        g.font = font.replace('%', P);
        g.textAlign = o.align || 'center';
        g.textBaseline = 'middle';
        const w = g.measureText(s).width,
          k = Math.min(1, (o.max || 9) / ((w * h) / P));
        g.scale(k, k);
        if (o.plate) {
          g.fillStyle = o.plate;
          const q = Math.max(w + 26, 128);
          g.beginPath();
          g.roundRect(-q / 2, -66, q, 132, o.round ? 66 : 12);
          g.fill();
        }
        if (o.line) {
          g.lineJoin = 'round';
          g.lineWidth = 14;
          g.strokeStyle = o.line;
          g.strokeText(s, 0, 6);
        }
        g.fillStyle = fill;
        g.fillText(s, 0, 6);
      });
    if (!L.sc) this.board(L.no);
    if (!L.sc)
      view('top', () => {
        g.translate(-0.24, 0.27);
        g.rotate(Math.PI / 2);
        g.drawImage(this.bg.canvas, -0.12, -0.12, 0.24, 0.24);
      }); // the roof's number; those on the doors and the hood are drawn by the shader, sharper
    // the sponsors by place (GARAGE.livery): 0 doors, 1 hood, 2 sills, 3 by the front wheel, 4 by the rear one, 5 nose, 6 tail, 7 the deck over it; a rival's five as before.
    // Each its logo (js/logos.js) in a box w × h m: on its own ground, or in the car's ink with an edge that reads on any paint
    const B8 = L.brands.length >= 8 ? L.brands : [0, 0, 1, 2, 3, 2, 4, 1].map(k => L.brands[k]),
      edge = { w: 5, c: this.lum(L.pal[3]) > 0.5 ? 'rgba(23,25,29,.55)' : 'rgba(244,244,240,.55)' };
    const logo = (k, v, x, y, w, h, turn = 0) => {
      const i = B8[k],
        b = BRANDS[i];
      if (!b) return;
      const box = this.lum(b.bg) > 0.15 && r[6] < 0.4;
      view(v, () => {
        const T = g.getTransform(),
          P = 100;
        g.translate(x, y);
        g.scale((Math.sign(T.a) * h) / P, ((T.d > 0 ? 1 : -1) * h) / P);
        if (turn) g.rotate(turn);
        LOGO.draw(g, i, (w / h) * P, P, box ? { plate: true } : { ink, edge });
      });
    };
    if (L.sc) {
      for (const v of ['right', 'left']) text('SAFETY CAR', 0, 0.63, 0.22, this.FACE[1], ink, { v, max: 1.5 });
      text('SAFETY CAR', 2.0, 0, 0.15, this.FACE[1], ink, { v: 'top', turn: -Math.PI / 2, max: 1.1, line: '#f4f4f0' });
      text('SAFETY CAR', 0, 0.62, 0.14, this.FACE[1], ink, { v: 'rear', max: 1, line: '#f4f4f0' });
    } else {
      for (const v of ['right', 'left']) {
        logo(0, v, at.side[0], at.side[1], 0.62, at.side[2] * 1.55);
        logo(2, v, 0.02, 0.185, 1.1, 0.1);
        logo(3, v, 0.74, 0.62, 0.34, 0.09);
        logo(4, v, -1.96, 0.6, 0.34, 0.11);
      }
      logo(1, 'top', at.name || at.hood - 0.46, 0, 0.95, at.name ? 0.15 : 0.2, -Math.PI / 2);
      logo(7, 'top', -2.05, 0, 1.3, 0.2, Math.PI / 2);
      logo(5, 'front', 0, at.nose, 0.55, 0.12);
      logo(6, 'rear', 0, at.tail, 0.7, 0.14);
    }
    // three flat colours for what has no picture of its own: wing, mirrors
    g.setTransform(1, 0, 0, 1, 0, 0);
    [A, B, C, ink].forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(i * 256, 816 - 12, 256, 12);
    });
    if (this.S === LIV.S) return g.getImageData(0, 0, LIV.S, LIV.S).data;
    const h =
      this.half || (this.half = document.createElement('canvas').getContext('2d', { willReadFrequently: true }));
    h.canvas.width = h.canvas.height = this.S;
    h.drawImage(g.canvas, 0, 0, this.S, this.S);
    return h.getImageData(0, 0, this.S, this.S).data;
  },
  /* the number plate, the same for the whole series: its name above, its partners below; the numbers are drawn in lines of our own, so they look the same everywhere */
  /* the 1 a slanted flag and a foot (the user, 2026-12-13: a flag across the top, it read as a 7) */
  DIGIT: (() => {
    const c = 0.16,
      m = 0.5,
      n = 0.16,
      t = 0.47;
    return [
      [[c, 0, 0.6 - c, 0, 0.6, c, 0.6, 1 - c, 0.6 - c, 1, c, 1, 0, 1 - c, 0, c, c, 0]],
      [
        [0.04, 0.24, 0.3, 0, 0.3, 1],
        [0.04, 1, 0.56, 1],
      ],
      [[0, 0.2, 0, c, c, 0, 0.6 - c, 0, 0.6, c, 0.6, 0.42, 0, 0.86, 0, 1, 0.6, 1]],
      [
        [0, 0, 0.6 - c, 0, 0.6, c, 0.6, t - 0.12, 0.6 - n, t, 0.6, t + n, 0.6, 1 - c, 0.6 - c, 1, 0, 1],
        [0.16, t, 0.6 - n, t],
      ],
      [
        [0, 0, 0, 0.62, 0.6, 0.62],
        [0.44, 0.34, 0.44, 1],
      ],
      [[0.6, 0, 0, 0, 0, 0.45, 0.6 - c, 0.45, 0.6, 0.45 + c, 0.6, 1 - c, 0.6 - c, 1, 0, 1]],
      [[0.56, 0, c, 0, 0, c, 0, 1 - c, c, 1, 0.6 - c, 1, 0.6, 1 - c, 0.6, 0.45 + c, 0.6 - c, 0.45, 0, 0.45]],
      [[0, 0, 0.6, 0, 0.6, 0.2, 0.26, 0.64, 0.26, 1]],
      [
        [
          0.19,
          0,
          0.41,
          0,
          0.56,
          0.15,
          0.56,
          t - 0.12,
          0.6 - n,
          t,
          0.6,
          t + n,
          0.6,
          1 - c,
          0.6 - c,
          1,
          c,
          1,
          0,
          1 - c,
          0,
          t + n,
          n,
          t,
          0.04,
          t - 0.12,
          0.04,
          0.15,
          0.19,
          0,
        ],
        [n, t, 0.6 - n, t],
      ],
      [[0.04, 1, 0.6 - c, 1, 0.6, 1 - c, 0.6, c, 0.6 - c, 0, c, 0, 0, c, 0, 0.55 - c, c, 0.55, 0.6, 0.55]],
    ];
  })(),
  board(no) {
    if (!this.bg) {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      this.bg = c.getContext('2d', { willReadFrequently: true });
    }
    const g = this.bg,
      box = (x, y, w, h, bg, name, fg, font) => {
        g.fillStyle = this.css(bg);
        g.fillRect(x, y, w, h);
        g.font = font.replace('%', 40);
        const k = Math.min((w - 16) / g.measureText(name).width, (h * 0.8) / 40);
        g.save();
        g.translate(x + w / 2, y + h / 2 + 2);
        g.scale(k, k);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = this.css(fg);
        g.fillText(name, 0, 0);
        g.restore();
      };
    g.fillStyle = '#f5f5f1';
    g.fillRect(0, 0, 256, 256);
    box(6, 6, 244, 46, SERIES.bg, SERIES.name, SERIES.fg, this.FACE[1]);
    g.fillStyle = this.css(SERIES.mark);
    g.fillRect(6, 52, 244, 6);
    SERIES.by.forEach((b, i) => {
      g.fillStyle = this.css(BRANDS[b].bg);
      g.fillRect(6 + i * 122, 210, 122, 40);
      g.save();
      g.translate(67 + i * 122, 230);
      LOGO.draw(g, b, 112, 32);
      g.restore();
    });
    const n = String(no),
      H = 112,
      w = [...n].map(c => (c === '1' ? 0.56 : 0.6)),
      W = (w.reduce((a, b) => a + b, 0) + (n.length - 1) * 0.36) * H;
    g.strokeStyle = '#14161a';
    g.lineWidth = H * 0.2;
    g.lineJoin = 'miter';
    g.lineCap = 'square';
    let x = 128 - W / 2;
    [...n].forEach((c, i) => {
      for (const P of this.DIGIT[+c]) {
        g.beginPath();
        for (let k = 0; k < P.length; k += 2) g.lineTo(x + P[k] * H, 78 + P[k + 1] * H);
        if (P[0] === P.at(-2) && P[1] === P.at(-1)) g.closePath();
        g.stroke();
      }
      x += (w[i] + 0.36) * H;
    });
    return g.getImageData(0, 0, 256, 256).data;
  },
  /* a picture a car → one array of textures */
  array(S, list, f, old) {
    const d = new Uint8Array(S * S * 4 * list.length);
    list.forEach((L, i) => d.set(f(L), i * S * S * 4));
    if (old) old.dispose();
    const t = new THREE.DataArrayTexture(d, S, S, list.length);
    t.format = THREE.RGBAFormat;
    t.colorSpace = THREE.SRGBColorSpace;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    t.onUpdate = () => {
      t.image.data = null;
      t.onUpdate = null;
    };
    return t; // 4 MB a car: not kept twice
  },
  /* the same field painted again (the player changed the team's paint): the picture's pixels replaced, the texture kept */
  remake(list) {
    const S = this.S,
      d = new Uint8Array(S * S * 4 * list.length),
      t = this.tex;
    list.forEach((L, i) => {
      const q = this.draw(L);
      for (let k = 3; k < q.length; k += 4) q[k] = 255 * L.gloss;
      d.set(q, i * S * S * 4);
    });
    t.image.data = d;
    t.needsUpdate = true;
    t.onUpdate = () => {
      t.image.data = null;
      t.onUpdate = null;
    };
  },
  /* the liveries of a field: their paint, their number plates */
  make(list) {
    this.S = this.size(list.length);
    this.nums = this.array(
      256,
      list,
      L => {
        const d = this.board(L.sc ? 0 : L.no);
        if (L.sc) d.fill(0);
        return d;
      },
      this.nums
    );
    return (this.tex = this.array(
      this.S,
      list,
      L => {
        const q = this.draw(L);
        for (let k = 3; k < q.length; k += 4) q[k] = 255 * L.gloss;
        return q;
      },
      this.tex
    ));
  },
};
