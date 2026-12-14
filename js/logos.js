'use strict';
/* ===== The companies' logos: a mark and the name =====
   Drawn on any 2D canvas: the boards round the track (KIT.atlas), a car's paint (LIVERY.draw), the number plates (LIVERY.board) and the
   paddock's own pictures (LOGO.url). A company's logo is its L in BRANDS: [mark, style] — the mark one of LOGO.M, the style what goes
   with the name: 0 nothing, 1 a bar under it, 2 a frame round it, 3 a square after it; the mark in its accent colour (ac) where it has one.
   A mark is drawn in a box −1…1 (y down) as paths it fills (F, with a rule for holes) or strokes (K, a width): so it can be drawn twice,
   an edge first (on a car's own paint, where it must read on any colour), without ever rubbing out what lies under it.          */
const LOGO = {
  FACE: [
    '900 %px "Arial Black", Arial, sans-serif',
    'italic 900 %px Arial, sans-serif',
    '700 %px Georgia, serif',
    '800 %px Verdana, "Trebuchet MS", sans-serif',
  ],
  css: h => '#' + h.toString(16).padStart(6, '0'),
  P(g, Q) {
    g.beginPath();
    Q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
  },
  M: {
    tyre: (g, F) => {
      g.beginPath();
      g.arc(0, 0, 1, 0, TAU);
      g.moveTo(0.5, 0);
      g.arc(0, 0, 0.5, 0, TAU);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU,
          c = Math.cos(a),
          s = Math.sin(a),
          q = Math.cos(a + 0.5),
          w = Math.sin(a + 0.5);
        g.moveTo(c * 0.6 + q * 0.0, s * 0.6 + w * 0.0);
        g.lineTo(c * 0.92 + q * 0.09, s * 0.92 + w * 0.09);
        g.lineTo(c * 0.92 + q * 0.17, s * 0.92 + w * 0.17);
        g.lineTo(c * 0.6 + q * 0.08, s * 0.6 + w * 0.08);
        g.closePath();
      }
      F('evenodd');
      g.beginPath();
      g.arc(0, 0, 0.36, 0, TAU);
      g.moveTo(0.14, 0);
      g.arc(0, 0, 0.14, 0, TAU);
      F('evenodd');
    },
    bank: (g, F) => {
      LOGO.P(g, [
        [-1, -0.42],
        [0, -1],
        [1, -0.42],
      ]);
      F();
      g.beginPath();
      g.rect(-0.95, -0.34, 1.9, 0.14);
      for (const x of [-0.72, -0.24, 0.24, 0.72]) g.rect(x - 0.12, -0.14, 0.24, 0.84);
      g.rect(-1, 0.76, 2, 0.2);
      F();
    },
    flame: (g, F) => {
      g.beginPath();
      g.moveTo(0.05, -1);
      g.bezierCurveTo(0.5, -0.5, 0.85, -0.1, 0.72, 0.42);
      g.bezierCurveTo(0.6, 0.85, 0.25, 1, 0, 1);
      g.bezierCurveTo(-0.45, 1, -0.78, 0.7, -0.75, 0.3);
      g.bezierCurveTo(-0.72, -0.05, -0.45, -0.2, -0.38, -0.55);
      g.bezierCurveTo(-0.2, -0.3, -0.12, -0.2, -0.05, -0.15);
      g.bezierCurveTo(0.1, -0.45, 0.12, -0.7, 0.05, -1);
      g.moveTo(0.05, 0.92);
      g.bezierCurveTo(-0.3, 0.9, -0.38, 0.55, -0.22, 0.3);
      g.bezierCurveTo(-0.1, 0.45, 0.05, 0.42, 0.12, 0.2);
      g.bezierCurveTo(0.35, 0.45, 0.4, 0.85, 0.05, 0.92);
      F('evenodd');
    },
    gear: (g, F) => {
      g.beginPath();
      for (let i = 0; i < 16; i++) {
        const a0 = (i / 16) * TAU,
          a1 = ((i + 1) / 16) * TAU,
          e = i % 2 ? 0 : 0.06;
        g.arc(0, 0, i % 2 ? 0.72 : 1, a0 + e, a1 - e);
      }
      g.closePath();
      g.moveTo(0.36, 0);
      g.arc(0, 0, 0.36, 0, TAU);
      F('evenodd');
    },
    crown: (g, F) => {
      LOGO.P(g, [
        [-0.92, 0.52],
        [-1, -0.5],
        [-0.5, -0.05],
        [0, -0.78],
        [0.5, -0.05],
        [1, -0.5],
        [0.92, 0.52],
      ]);
      F();
      g.beginPath();
      g.rect(-0.92, 0.64, 1.84, 0.26);
      F();
      for (const x of [-1, 0, 1]) {
        g.beginPath();
        g.arc(x, x ? -0.62 : -0.88, 0.13, 0, TAU);
        F();
      }
    },
    bubbles: (g, F) => {
      for (const [x, y, r] of [
        [-0.35, 0.35, 0.6],
        [0.5, -0.12, 0.42],
        [0.12, -0.74, 0.26],
      ]) {
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.moveTo(x - r * 0.08, y - r * 0.3);
        g.arc(x - r * 0.3, y - r * 0.3, r * 0.22, 0, TAU);
        F('evenodd');
      }
    },
    cloud: (g, F) => {
      g.beginPath();
      g.arc(-0.45, 0.2, 0.42, Math.PI * 0.5, Math.PI * 1.5);
      g.arc(0.05, -0.15, 0.55, Math.PI * 1.05, Math.PI * 1.95);
      g.arc(0.55, 0.18, 0.4, Math.PI * 1.4, Math.PI * 0.5);
      g.closePath();
      F();
    },
    eye: (g, F) => {
      g.beginPath();
      g.moveTo(-1, 0);
      g.quadraticCurveTo(0, -0.95, 1, 0);
      g.quadraticCurveTo(0, 0.95, -1, 0);
      g.moveTo(0.42, 0);
      g.arc(0, 0, 0.42, 0, TAU);
      F('evenodd');
      g.beginPath();
      g.arc(0, 0, 0.2, 0, TAU);
      F();
    },
    drop: (g, F) => {
      g.beginPath();
      g.moveTo(0, -1);
      g.bezierCurveTo(0.35, -0.45, 0.78, -0.05, 0.78, 0.3);
      g.arc(0, 0.3, 0.78, 0, Math.PI);
      g.bezierCurveTo(-0.78, -0.05, -0.35, -0.45, 0, -1);
      g.moveTo(0.5, 0.3);
      g.bezierCurveTo(0.5, 0.6, 0.3, 0.75, 0.05, 0.78);
      g.bezierCurveTo(0.25, 0.62, 0.38, 0.5, 0.4, 0.3);
      g.closePath();
      F('evenodd');
    },
    sun: (g, F) => {
      g.beginPath();
      g.arc(0, 0, 0.48, 0, TAU);
      F();
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU,
          c = Math.cos,
          s = Math.sin;
        g.moveTo(c(a - 0.13) * 0.62, s(a - 0.13) * 0.62);
        g.lineTo(c(a), s(a));
        g.lineTo(c(a + 0.13) * 0.62, s(a + 0.13) * 0.62);
        g.closePath();
      }
      F();
    },
    star: (g, F) => {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5,
          r = i % 2 ? 0.42 : 1;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r + 0.08);
      }
      g.closePath();
      F();
    },
    signal: (g, F, K) => {
      g.beginPath();
      g.arc(-0.62, 0.62, 0.22, 0, TAU);
      F();
      g.lineCap = 'round';
      for (const r of [0.66, 1.08, 1.5]) {
        g.beginPath();
        g.arc(-0.62, 0.62, r, -Math.PI / 2 + 0.1, -0.1);
        K(0.2);
      }
    },
    wing: (g, F) => {
      for (let i = 0; i < 3; i++) {
        const y = -0.6 + i * 0.44,
          w = 1.95 - i * 0.48;
        LOGO.P(g, [
          [-1, y + 0.32],
          [-1 + w * 0.2, y],
          [-1 + w, y],
          [-1 + w * 0.8, y + 0.32],
        ]);
        F();
      }
    },
    disc: (g, F) => {
      g.beginPath();
      g.arc(0, 0, 1, 0, TAU);
      g.moveTo(0.3, 0);
      g.arc(0, 0, 0.3, 0, TAU);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU,
          x = Math.cos(a) * 0.66,
          y = Math.sin(a) * 0.66;
        g.moveTo(x + 0.1, y);
        g.arc(x, y, 0.1, 0, TAU);
      }
      F('evenodd');
    },
    leaf: (g, F) => {
      g.beginPath();
      g.moveTo(-0.85, 0.85);
      g.bezierCurveTo(-0.9, -0.2, -0.1, -0.95, 0.95, -0.95);
      g.bezierCurveTo(0.95, 0.1, 0.2, 0.9, -0.85, 0.85);
      g.moveTo(-0.62, 0.58);
      g.lineTo(0.6, -0.64);
      g.lineTo(0.66, -0.56);
      g.lineTo(-0.54, 0.66);
      g.closePath();
      F('evenodd');
    },
    hex: (g, F) => {
      g.beginPath();
      for (const r of [1, 0.56]) {
        for (let i = 0; i < 6; i++) {
          const a = Math.PI / 6 + (i * Math.PI) / 3;
          g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
        }
        g.closePath();
      }
      F('evenodd');
      g.beginPath();
      g.arc(0, 0, 0.22, 0, TAU);
      F();
    },
    bean: (g, F) => {
      g.save();
      g.rotate(-0.6);
      g.beginPath();
      g.ellipse(0, 0, 0.62, 0.98, 0, 0, TAU);
      g.moveTo(0.06, -0.86);
      g.bezierCurveTo(-0.32, -0.35, 0.3, 0.3, -0.06, 0.86);
      g.bezierCurveTo(0.42, 0.3, -0.2, -0.35, 0.06, -0.86);
      F('evenodd');
      g.restore();
    },
    mountain: (g, F) => {
      g.beginPath();
      g.moveTo(-1, 0.8);
      g.lineTo(-0.32, -0.42);
      g.lineTo(0.02, 0.1);
      g.lineTo(0.4, -0.86);
      g.lineTo(1, 0.8);
      g.closePath();
      g.moveTo(0.4, -0.86);
      g.lineTo(0.6, -0.36);
      g.lineTo(0.48, -0.44);
      g.lineTo(0.4, -0.3);
      g.lineTo(0.31, -0.44);
      g.lineTo(0.2, -0.36);
      g.closePath();
      F('evenodd');
    },
    pad: (g, F) => {
      g.beginPath();
      g.moveTo(-0.6, -0.5);
      g.lineTo(0.6, -0.5);
      g.bezierCurveTo(0.95, -0.5, 1.05, 0.2, 0.95, 0.55);
      g.bezierCurveTo(0.85, 0.8, 0.6, 0.75, 0.4, 0.4);
      g.lineTo(-0.4, 0.4);
      g.bezierCurveTo(-0.6, 0.75, -0.85, 0.8, -0.95, 0.55);
      g.bezierCurveTo(-1.05, 0.2, -0.95, -0.5, -0.6, -0.5);
      g.closePath();
      const x = -0.45,
        y = -0.05,
        a = 0.07,
        b = 0.21;
      [
        [x - a, y - b],
        [x + a, y - b],
        [x + a, y - a],
        [x + b, y - a],
        [x + b, y + a],
        [x + a, y + a],
        [x + a, y + b],
        [x - a, y + b],
        [x - a, y + a],
        [x - b, y + a],
        [x - b, y - a],
        [x - a, y - a],
      ].forEach(([u, v], i) => (i ? g.lineTo(u, v) : g.moveTo(u, v)));
      g.closePath();
      for (const [u, v] of [
        [0.38, -0.14],
        [0.6, 0.04],
      ]) {
        g.moveTo(u + 0.1, v);
        g.arc(u, v, 0.1, 0, TAU);
      }
      F('evenodd');
    },
    blocks: (g, F) => {
      g.beginPath();
      g.rect(-1, -0.1, 0.6, 0.95);
      g.rect(-0.3, -0.8, 0.6, 1.65);
      g.rect(0.4, -0.42, 0.6, 1.27);
      for (const [x, y] of [
        [-0.85, 0.1],
        [-0.85, 0.42],
        [-0.15, -0.6],
        [-0.15, -0.28],
        [-0.15, 0.04],
        [-0.15, 0.36],
        [0.55, -0.22],
        [0.55, 0.1],
        [0.55, 0.42],
      ])
        g.rect(x, y, 0.3, 0.16);
      F('evenodd');
    },
    eq: (g, F) => {
      g.beginPath();
      [0.5, 0.95, 0.7, 1, 0.45].forEach((h, i) => g.rect(-1 + i * 0.42, 0.9 - h * 1.8, 0.3, h * 1.8));
      F();
    },
    bolt: (g, F) => {
      LOGO.P(g, [
        [0.15, -1],
        [-0.7, 0.15],
        [-0.05, 0.15],
        [-0.25, 1],
        [0.7, -0.2],
        [0.05, -0.2],
        [0.35, -1],
      ]);
      F();
    },
    arrows: (g, F) => {
      for (const x of [-0.95, -0.05]) {
        LOGO.P(g, [
          [x, -0.85],
          [x + 0.38, -0.85],
          [x + 1, 0],
          [x + 0.38, 0.85],
          [x, 0.85],
          [x + 0.62, 0],
        ]);
        F();
      }
    },
    olive: (g, F) => {
      g.beginPath();
      g.ellipse(-0.25, 0.3, 0.42, 0.6, -0.5, 0, TAU);
      F();
      g.beginPath();
      g.moveTo(-0.02, -0.28);
      g.bezierCurveTo(0.2, -0.95, 0.75, -1, 1, -0.85);
      g.bezierCurveTo(0.85, -0.4, 0.4, -0.15, -0.02, -0.28);
      F();
    },
    orbit: (g, F, K) => {
      g.beginPath();
      g.arc(0, 0, 0.52, 0, TAU);
      F();
      g.beginPath();
      g.ellipse(0, 0, 1, 0.34, -0.45, 0, TAU);
      K(0.14);
    },
    anchor: (g, F, K) => {
      g.lineCap = 'round';
      g.beginPath();
      g.arc(0, -0.74, 0.2, 0, TAU);
      K(0.15);
      g.beginPath();
      g.moveTo(0, -0.54);
      g.lineTo(0, 0.9);
      g.moveTo(-0.45, -0.26);
      g.lineTo(0.45, -0.26);
      K(0.19);
      g.beginPath();
      g.arc(0, 0.18, 0.74, 0.16 * Math.PI, 0.84 * Math.PI);
      K(0.19);
      for (const s of [-1, 1]) {
        LOGO.P(g, [
          [s * 0.98, 0.18],
          [s * 0.6, 0.38],
          [s * 0.86, 0.62],
        ]);
        F();
      }
    },
    compass: (g, F) => {
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 4,
          r = i % 2 ? 0.28 : 1;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      F();
      g.beginPath();
      g.arc(0, 0, 0.66, 0, TAU);
      g.arc(0, 0, 0.54, 0, TAU);
      F('evenodd');
    },
    shield: (g, F) => {
      g.beginPath();
      g.moveTo(0, -1);
      g.lineTo(0.85, -0.7);
      g.bezierCurveTo(0.85, 0.2, 0.5, 0.75, 0, 1);
      g.bezierCurveTo(-0.5, 0.75, -0.85, 0.2, -0.85, -0.7);
      g.closePath();
      g.moveTo(-0.11, -0.74);
      g.lineTo(0.11, -0.74);
      g.lineTo(0.11, 0.74);
      g.lineTo(-0.11, 0.74);
      g.closePath();
      F('evenodd');
    },
    gem: (g, F) => {
      LOGO.P(g, [
        [-1, -0.32],
        [-0.55, -0.82],
        [0.55, -0.82],
        [1, -0.32],
        [0, 0.95],
      ]);
      g.moveTo(-0.74, -0.24);
      g.lineTo(0.74, -0.24);
      g.lineTo(0.7, -0.14);
      g.lineTo(-0.7, -0.14);
      g.closePath();
      F('evenodd');
    },
    spiral: (g, F, K) => {
      g.lineCap = 'round';
      g.beginPath();
      for (let t = 0; t <= 1.0001; t += 0.02) {
        const a = t * 3.3 * Math.PI,
          r = 0.08 + t * 0.86;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      K(0.2);
    },
    delta: (g, F) => {
      g.beginPath();
      g.moveTo(0, -1);
      g.lineTo(1, 0.85);
      g.lineTo(-1, 0.85);
      g.closePath();
      g.moveTo(0, -0.22);
      g.lineTo(0.42, 0.52);
      g.lineTo(-0.42, 0.52);
      g.closePath();
      F('evenodd');
    },
    helmet: (g, F) => {
      g.beginPath();
      g.moveTo(-0.95, 0.45);
      g.bezierCurveTo(-1, -0.55, -0.2, -0.95, 0.35, -0.9);
      g.bezierCurveTo(0.85, -0.85, 1.05, -0.3, 1, 0.25);
      g.lineTo(0.95, 0.75);
      g.lineTo(-0.3, 0.75);
      g.bezierCurveTo(-0.6, 0.75, -0.9, 0.7, -0.95, 0.45);
      g.closePath();
      g.moveTo(0.05, -0.3);
      g.lineTo(0.96, -0.3);
      g.lineTo(0.96, 0.1);
      g.lineTo(0.15, 0.1);
      g.bezierCurveTo(0.02, 0.1, -0.05, -0.2, 0.05, -0.3);
      F('evenodd');
    },
    grape: (g, F) => {
      g.beginPath();
      for (const [x, y] of [
        [-0.5, -0.22],
        [0, -0.22],
        [0.5, -0.22],
        [-0.25, 0.2],
        [0.25, 0.2],
        [0, 0.62],
      ]) {
        g.moveTo(x + 0.27, y);
        g.arc(x, y, 0.27, 0, TAU);
      }
      F();
      g.beginPath();
      g.moveTo(0, -0.48);
      g.bezierCurveTo(0.3, -0.95, 0.8, -0.95, 0.95, -0.82);
      g.bezierCurveTo(0.6, -0.55, 0.3, -0.55, 0, -0.48);
      F();
    },
    plug: (g, F) => {
      g.beginPath();
      g.moveTo(-0.6, -0.35);
      g.lineTo(0.6, -0.35);
      g.lineTo(0.6, 0.05);
      g.bezierCurveTo(0.6, 0.45, 0.3, 0.6, 0.12, 0.6);
      g.lineTo(0.12, 1);
      g.lineTo(-0.12, 1);
      g.lineTo(-0.12, 0.6);
      g.bezierCurveTo(-0.3, 0.6, -0.6, 0.45, -0.6, 0.05);
      g.closePath();
      g.rect(-0.42, -0.95, 0.18, 0.6);
      g.rect(0.24, -0.95, 0.18, 0.6);
      F();
    },
    bird: (g, F) => {
      g.beginPath();
      g.moveTo(-1, -0.7);
      g.quadraticCurveTo(-0.35, -0.55, -0.12, 0.05);
      g.quadraticCurveTo(0.1, -0.5, 1, -0.8);
      g.quadraticCurveTo(0.45, -0.25, 0.2, 0.3);
      g.lineTo(0.45, 0.95);
      g.lineTo(0.02, 0.62);
      g.lineTo(-0.38, 0.9);
      g.lineTo(-0.2, 0.35);
      g.quadraticCurveTo(-0.45, -0.25, -1, -0.7);
      g.closePath();
      F();
    },
    wave: (g, F) => {
      g.beginPath();
      g.moveTo(-1, 0.85);
      g.bezierCurveTo(-0.9, -0.2, -0.2, -0.95, 0.45, -0.75);
      g.bezierCurveTo(0.95, -0.6, 1, -0.05, 0.6, 0.05);
      g.bezierCurveTo(0.75, -0.3, 0.45, -0.45, 0.2, -0.3);
      g.bezierCurveTo(-0.15, -0.1, -0.2, 0.4, 0.2, 0.55);
      g.bezierCurveTo(0.55, 0.68, 0.85, 0.55, 1, 0.45);
      g.lineTo(1, 0.85);
      g.closePath();
      F();
    },
    // the second company of every trade (the user, 2026-12-10)
    tread: (g, F) => {
      g.beginPath();
      g.roundRect(-0.62, -1, 1.24, 2, 0.36);
      for (const y of [-0.66, -0.1, 0.46]) {
        g.moveTo(-0.38, y);
        g.lineTo(0, y + 0.24);
        g.lineTo(0.38, y);
        g.lineTo(0.38, y + 0.2);
        g.lineTo(0, y + 0.44);
        g.lineTo(-0.38, y + 0.2);
        g.closePath();
      }
      F('evenodd');
    },
    coin: (g, F) => {
      g.beginPath();
      g.arc(0, 0, 1, 0, TAU);
      g.moveTo(0.8, 0);
      g.arc(0, 0, 0.8, 0, TAU);
      F('evenodd');
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 4,
          r = i % 2 ? 0.22 : 0.58;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      F();
    },
    pump: (g, F, K) => {
      g.beginPath();
      g.rect(-0.85, -1, 1.05, 2);
      g.rect(-0.68, -0.82, 0.71, 0.5);
      F('evenodd');
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0.2, -0.55);
      g.lineTo(0.62, -0.55);
      g.lineTo(0.78, 0.35);
      g.lineTo(0.55, 0.62);
      K(0.14);
      g.beginPath();
      g.rect(0.5, -0.95, 0.26, 0.4);
      F();
    },
    wrench: (g, F) => {
      g.save();
      g.rotate(-Math.PI / 4);
      g.beginPath();
      g.roundRect(-0.17, -0.25, 0.34, 1.3, 0.1);
      F();
      g.beginPath();
      g.arc(0, -0.6, 0.44, 0, TAU);
      g.rect(-0.15, -1.1, 0.3, 0.55);
      F('evenodd');
      g.restore();
    },
    dial: (g, F, K) => {
      g.beginPath();
      g.rect(-0.36, -1, 0.72, 0.22);
      g.rect(-0.36, 0.78, 0.72, 0.22);
      g.arc(0, 0, 0.84, 0, TAU);
      g.moveTo(0.66, 0);
      g.arc(0, 0, 0.66, 0, TAU);
      F('evenodd');
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0, 0.06);
      g.lineTo(0, -0.46);
      g.moveTo(0, 0);
      g.lineTo(0.34, 0.18);
      K(0.12);
    },
    bottle: (g, F) => {
      g.beginPath();
      g.roundRect(-0.5, -0.28, 1, 1.28, 0.18);
      g.roundRect(-0.18, -1, 0.36, 0.8, 0.06);
      g.rect(-0.5, 0.1, 1, 0.32);
      F('evenodd');
    },
    server: (g, F) => {
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const y = -0.95 + i * 0.66;
        g.roundRect(-1, y, 2, 0.52, 0.1);
        g.moveTo(0.75, y + 0.26);
        g.arc(0.66, y + 0.26, 0.09, 0, TAU);
        g.rect(-0.78, y + 0.2, 0.9, 0.12);
      }
      F('evenodd');
    },
    oilcan: (g, F, K) => {
      LOGO.P(g, [
        [-0.95, 0.9],
        [-0.95, 0.1],
        [-0.45, -0.25],
        [0.35, -0.25],
        [0.35, 0.9],
      ]);
      F();
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0.3, -0.05);
      g.lineTo(0.92, -0.55);
      K(0.16);
      g.beginPath();
      g.arc(-0.3, -0.25, 0.32, Math.PI, 0);
      K(0.12);
      g.beginPath();
      g.moveTo(0.92, -0.2);
      g.quadraticCurveTo(1.05, 0.05, 0.92, 0.12);
      g.quadraticCurveTo(0.79, 0.05, 0.92, -0.2);
      F();
    },
    turbine: (g, F) => {
      LOGO.P(g, [
        [-0.06, -0.38],
        [0.06, -0.38],
        [0.13, 1],
        [-0.13, 1],
      ]);
      F();
      g.beginPath();
      g.arc(0, -0.42, 0.12, 0, TAU);
      F();
      for (const a of [0.3, 2.394, 4.489]) {
        g.save();
        g.translate(0, -0.42);
        g.rotate(a);
        LOGO.P(g, [
          [-0.05, -0.08],
          [0.1, -0.2],
          [0.06, -0.62],
          [0, -0.66],
          [-0.06, -0.3],
        ]);
        F();
        g.restore();
      }
    },
    key: (g, F) => {
      g.beginPath();
      g.arc(-0.55, 0, 0.44, 0, TAU);
      g.moveTo(-0.37, 0);
      g.arc(-0.55, 0, 0.18, 0, TAU);
      F('evenodd');
      g.beginPath();
      g.rect(-0.15, -0.1, 1.15, 0.2);
      g.rect(0.58, 0.1, 0.14, 0.28);
      g.rect(0.82, 0.1, 0.14, 0.38);
      F();
    },
    plane: (g, F) => {
      g.save();
      g.rotate(0.6);
      LOGO.P(g, [
        [0, -1],
        [0.11, -0.85],
        [0.11, -0.25],
        [0.95, 0.15],
        [0.95, 0.32],
        [0.11, 0.12],
        [0.11, 0.6],
        [0.38, 0.8],
        [0.38, 0.92],
        [0, 0.84],
        [-0.38, 0.92],
        [-0.38, 0.8],
        [-0.11, 0.6],
        [-0.11, 0.12],
        [-0.95, 0.32],
        [-0.95, 0.15],
        [-0.11, -0.25],
        [-0.11, -0.85],
      ]);
      F();
      g.restore();
    },
    caliper: (g, F, K) => {
      g.beginPath();
      g.arc(0, 0.12, 0.82, 0, TAU);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3,
          x = Math.cos(a) * 0.52,
          y = 0.12 + Math.sin(a) * 0.52;
        g.moveTo(x + 0.08, y);
        g.arc(x, y, 0.08, 0, TAU);
      }
      g.moveTo(0.18, 0.12);
      g.arc(0, 0.12, 0.18, 0, TAU);
      F('evenodd');
      g.beginPath();
      g.arc(0, 0.12, 0.98, -Math.PI * 0.82, -Math.PI * 0.18);
      K(0.36);
    },
    umbrella: (g, F, K) => {
      g.beginPath();
      g.moveTo(-1, 0);
      g.arc(0, 0, 1, Math.PI, 0);
      for (let i = 0; i < 3; i++) {
        const c = 2 / 3 - (i * 2) / 3;
        g.arc(c, 0, 1 / 3, 0, Math.PI, true);
      }
      F();
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, 0.72);
      g.arc(0.2, 0.72, 0.2, Math.PI, 0, true);
      K(0.14);
    },
    cup: (g, F, K) => {
      LOGO.P(g, [
        [-0.75, -0.15],
        [0.55, -0.15],
        [0.42, 0.78],
        [-0.62, 0.78],
      ]);
      F();
      g.beginPath();
      g.rect(-0.95, 0.84, 1.7, 0.14);
      F();
      g.beginPath();
      g.arc(0.6, 0.25, 0.24, -Math.PI / 2, Math.PI / 2);
      K(0.12);
      g.lineCap = 'round';
      for (const x of [-0.35, 0.1]) {
        g.beginPath();
        g.moveTo(x, -0.35);
        g.bezierCurveTo(x - 0.18, -0.55, x + 0.18, -0.75, x, -0.95);
        K(0.1);
      }
    },
    tent: (g, F, K) => {
      g.beginPath();
      g.moveTo(-1, 0.85);
      g.lineTo(0, -0.9);
      g.lineTo(1, 0.85);
      g.closePath();
      g.moveTo(-0.28, 0.85);
      g.lineTo(0, 0.25);
      g.lineTo(0.28, 0.85);
      g.closePath();
      F('evenodd');
    },
    speaker: (g, F, K) => {
      LOGO.P(g, [
        [-1, -0.35],
        [-0.55, -0.35],
        [0, -0.85],
        [0, 0.85],
        [-0.55, 0.35],
        [-1, 0.35],
      ]);
      F();
      g.lineCap = 'round';
      for (const r of [0.42, 0.8]) {
        g.beginPath();
        g.arc(0.08, 0, r, -0.75, 0.75);
        K(0.14);
      }
    },
    bulb: (g, F) => {
      g.beginPath();
      g.arc(0, -0.3, 0.64, Math.PI * 0.78, Math.PI * 0.22);
      g.lineTo(0.24, 0.48);
      g.lineTo(-0.24, 0.48);
      g.closePath();
      F();
      g.beginPath();
      g.rect(-0.3, 0.56, 0.6, 0.13);
      g.rect(-0.26, 0.75, 0.52, 0.12);
      g.rect(-0.15, 0.92, 0.3, 0.08);
      F();
    },
    rocket: (g, F) => {
      g.save();
      g.rotate(0.6);
      g.beginPath();
      g.moveTo(0, -1);
      g.bezierCurveTo(0.38, -0.65, 0.3, 0.2, 0.26, 0.55);
      g.lineTo(-0.26, 0.55);
      g.bezierCurveTo(-0.3, 0.2, -0.38, -0.65, 0, -1);
      g.closePath();
      g.moveTo(0.13, -0.3);
      g.arc(0, -0.3, 0.13, 0, TAU);
      F('evenodd');
      for (const s of [-1, 1]) {
        LOGO.P(g, [
          [s * 0.24, 0.1],
          [s * 0.55, 0.62],
          [s * 0.55, 0.85],
          [s * 0.24, 0.55],
        ]);
        F();
      }
      g.beginPath();
      g.rect(-0.12, 0.6, 0.24, 0.3);
      F();
      g.restore();
    },
    pin: (g, F) => {
      g.beginPath();
      g.moveTo(0, 1);
      g.bezierCurveTo(-0.3, 0.55, -0.64, 0.25, -0.64, -0.32);
      g.arc(0, -0.32, 0.64, Math.PI, 0);
      g.bezierCurveTo(0.64, 0.25, 0.3, 0.55, 0, 1);
      g.closePath();
      g.moveTo(0.26, -0.32);
      g.arc(0, -0.32, 0.26, 0, TAU);
      F('evenodd');
    },
    ring: (g, F) => {
      g.beginPath();
      g.arc(0, 0.28, 0.72, 0, TAU);
      g.moveTo(0.54, 0.28);
      g.arc(0, 0.28, 0.54, 0, TAU);
      F('evenodd');
      LOGO.P(g, [
        [-0.34, -0.55],
        [-0.16, -0.95],
        [0.16, -0.95],
        [0.34, -0.55],
        [0, -0.3],
      ]);
      F();
    },
    flake: (g, F, K) => {
      g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3,
          c = Math.cos(a),
          s = Math.sin(a);
        g.moveTo(-c * 0.95, -s * 0.95);
        g.lineTo(c * 0.95, s * 0.95);
        for (const e of [-1, 1]) {
          const x = e * c * 0.58,
            y = e * s * 0.58;
          for (const t of [-0.6, 0.6]) {
            const b = a + (e > 0 ? 0 : Math.PI) + t;
            g.moveTo(x, y);
            g.lineTo(x + Math.cos(b) * 0.3, y + Math.sin(b) * 0.3);
          }
        }
      }
      K(0.13);
    },
    anvil: (g, F) => {
      LOGO.P(g, [
        [-1, -0.45],
        [0.75, -0.45],
        [1, -0.2],
        [0.4, -0.1],
        [0.3, 0.25],
        [0.6, 0.6],
        [0.6, 0.82],
        [-0.6, 0.82],
        [-0.6, 0.6],
        [-0.3, 0.25],
        [-0.4, -0.1],
        [-0.75, -0.15],
      ]);
      F();
    },
    battery: (g, F) => {
      g.beginPath();
      g.roundRect(-0.95, -0.5, 1.75, 1, 0.12);
      g.roundRect(-0.8, -0.36, 1.45, 0.72, 0.06);
      F('evenodd');
      g.beginPath();
      g.rect(0.82, -0.2, 0.16, 0.4);
      for (const x of [-0.7, -0.3, 0.1]) g.rect(x, -0.26, 0.3, 0.52);
      F();
    },
    parcel: (g, F, K) => {
      g.beginPath();
      g.rect(-0.4, -0.7, 1.4, 1.4);
      g.rect(0.2, -0.7, 0.2, 1.4);
      g.rect(-0.4, -0.1, 1.4, 0.2);
      F('evenodd');
      g.lineCap = 'round';
      g.beginPath();
      for (const [y, x] of [
        [-0.4, -0.75],
        [0, -1],
        [0.4, -0.75],
      ]) {
        g.moveTo(x, y);
        g.lineTo(-0.55, y);
      }
      K(0.12);
    },
    prism: (g, F, K) => {
      LOGO.P(g, [
        [-0.2, -0.85],
        [0.42, 0.6],
        [-0.82, 0.6],
      ]);
      F();
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-1, -0.05);
      g.lineTo(-0.5, -0.05);
      K(0.1);
      for (const [y, w] of [
        [-0.42, 0.09],
        [-0.12, 0.09],
        [0.18, 0.09],
      ]) {
        g.beginPath();
        g.moveTo(0.12, 0);
        g.lineTo(1, y * 1.6);
        K(w);
      }
    },
    phone: (g, F) => {
      g.beginPath();
      g.roundRect(-0.56, -1, 1.12, 2, 0.2);
      g.rect(-0.43, -0.8, 0.86, 1.4);
      g.moveTo(0.1, 0.8);
      g.arc(0, 0.8, 0.1, 0, TAU);
      F('evenodd');
      g.beginPath();
      g.roundRect(-0.3, -0.55, 0.6, 0.42, 0.12);
      g.moveTo(-0.16, -0.15);
      g.lineTo(-0.26, 0.05);
      g.lineTo(-0.02, -0.15);
      F();
    },
    container: (g, F) => {
      g.beginPath();
      g.rect(-1, -0.62, 2, 1.24);
      for (let x = -0.82; x < 0.85; x += 0.27) g.rect(x, -0.48, 0.09, 0.96);
      F('evenodd');
    },
    drawers: (g, F) => {
      g.beginPath();
      g.rect(-0.85, -0.9, 1.7, 1.55);
      for (const y of [-0.76, -0.28, 0.2]) g.rect(-0.7, y, 1.4, 0.36);
      F('evenodd');
      g.beginPath();
      for (const y of [-0.58, -0.1, 0.38]) {
        g.moveTo(0.1, y);
        g.arc(0, y, 0.09, 0, TAU);
      }
      g.rect(-0.78, 0.65, 0.18, 0.3);
      g.rect(0.6, 0.65, 0.18, 0.3);
      F();
    },
    joystick: (g, F) => {
      g.beginPath();
      g.roundRect(-0.92, 0.3, 1.84, 0.62, 0.2);
      g.moveTo(-0.38, 0.6);
      g.arc(-0.5, 0.6, 0.12, 0, TAU);
      g.moveTo(0.62, 0.6);
      g.arc(0.5, 0.6, 0.12, 0, TAU);
      F('evenodd');
      g.beginPath();
      g.rect(-0.08, -0.4, 0.16, 0.75);
      g.moveTo(0.34, -0.62);
      g.arc(0, -0.62, 0.34, 0, TAU);
      F();
    },
    beam: (g, F) => {
      LOGO.P(g, [
        [-0.85, -0.92],
        [0.85, -0.92],
        [0.85, -0.62],
        [0.17, -0.62],
        [0.17, 0.62],
        [0.85, 0.62],
        [0.85, 0.92],
        [-0.85, 0.92],
        [-0.85, 0.62],
        [-0.17, 0.62],
        [-0.17, -0.62],
        [-0.85, -0.62],
      ]);
      F();
    },
    burger: (g, F) => {
      g.beginPath();
      g.moveTo(-0.95, -0.12);
      g.bezierCurveTo(-0.95, -0.95, 0.95, -0.95, 0.95, -0.12);
      g.closePath();
      g.roundRect(-1, 0.02, 2, 0.3, 0.15);
      g.roundRect(-0.95, 0.46, 1.9, 0.42, 0.2);
      F();
    },
    cctv: (g, F) => {
      g.save();
      g.rotate(0.35);
      g.beginPath();
      g.roundRect(-0.75, -0.55, 1.45, 0.55, 0.1);
      g.moveTo(0.86, -0.28);
      g.arc(0.72, -0.28, 0.14, 0, TAU);
      F();
      g.restore();
      g.beginPath();
      g.rect(-0.12, 0.05, 0.16, 0.6);
      g.rect(-0.62, 0.55, 0.66, 0.14);
      g.rect(-0.7, 0.3, 0.14, 0.62);
      F();
    },
    helm: (g, F, K) => {
      g.beginPath();
      g.arc(0, 0, 0.66, 0, TAU);
      K(0.16);
      g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        g.moveTo(Math.cos(a) * 0.2, Math.sin(a) * 0.2);
        g.lineTo(Math.cos(a) * 0.96, Math.sin(a) * 0.96);
      }
      K(0.13);
      g.beginPath();
      g.arc(0, 0, 0.22, 0, TAU);
      F();
    },
    glove: (g, F) => {
      g.beginPath();
      g.roundRect(-0.5, -0.2, 1.0, 0.9, 0.24);
      [
        [-0.5, -0.8],
        [-0.22, -0.98],
        [0.06, -0.92],
        [0.34, -0.72],
      ].forEach(([x, y]) => g.roundRect(x, y, 0.24, 0.9, 0.12));
      F();
      g.save();
      g.translate(-0.5, 0.12);
      g.rotate(-0.8);
      g.beginPath();
      g.roundRect(-0.13, -0.5, 0.26, 0.6, 0.13);
      F();
      g.restore();
      g.beginPath();
      g.rect(-0.46, 0.76, 0.92, 0.24);
      F();
    },
    corkscrew: (g, F, K) => {
      g.beginPath();
      g.roundRect(-0.72, -1, 1.44, 0.26, 0.13);
      g.rect(-0.07, -0.76, 0.14, 0.3);
      F();
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0, -0.48);
      for (let k = 0; k < 5; k++) g.lineTo(k % 2 ? -0.26 : 0.26, -0.3 + k * 0.28);
      g.lineTo(0, 0.95);
      K(0.13);
    },
    board: (g, F) => {
      g.save();
      g.rotate(0.6);
      g.beginPath();
      g.moveTo(0, -1);
      g.bezierCurveTo(0.44, -0.6, 0.44, 0.6, 0, 1);
      g.bezierCurveTo(-0.44, 0.6, -0.44, -0.6, 0, -1);
      g.closePath();
      g.rect(-0.03, -0.78, 0.06, 1.56);
      F('evenodd');
      g.restore();
    },
  },
  /* a mark at x y, s across, in colour c; e: an edge of width e and colour ec drawn under it first */
  mark(g, k, x, y, s, c, e, ec) {
    const M = this.M[k] || this.M.star;
    g.save();
    g.translate(x, y);
    g.scale(s / 2, s / 2);
    const w = e ? (e * 2) / s : 0;
    for (const pass of e ? [0, 1] : [1]) {
      g.fillStyle = g.strokeStyle = pass ? c : ec;
      g.lineJoin = 'round';
      g.lineCap = 'butt';
      M(
        g,
        rule => {
          if (!pass) {
            g.lineWidth = w;
            g.stroke();
          }
          g.fill(rule || 'nonzero');
        },
        lw => {
          g.lineWidth = lw + (pass ? 0 : w);
          g.stroke();
        }
      );
    }
    g.restore();
  },
  /* company i centred on 0 0 inside w × h (canvas units): the mark beside the name where the place is wide, over it where it is not.
     o.ink: all of it in one colour (on a car's own paint), o.edge: { w, c } under it; o.plate: on the company's own ground */
  draw(g, i, w, h, o = {}) {
    const b = BRANDS[i];
    if (!b) return;
    const [mk, st] = b.L || ['star', 0],
      row = w / h > 2.2,
      F = h * (row ? 0.56 : 0.3);
    g.save();
    g.font = this.FACE[b.face].replace('%', F);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const tw = g.measureText(b.name).width + (st === 3 ? F * 0.42 : 0) + (st === 2 ? F * 0.5 : 0),
      m = row ? h * 0.9 : h * 0.6,
      gap = row ? h * 0.24 : h * 0.07,
      W = row ? m + gap + tw : Math.max(m, tw),
      H = row ? m : m + gap + F * 0.82,
      pad = o.plate ? h * 0.14 : 0,
      k = Math.min(1, w / (W + 2 * pad), h / (H + 2 * pad)),
      e = o.edge ? o.edge.w / k : 0;
    g.scale(k, k);
    const css = this.css,
      ink = o.ink || css(b.fg),
      ac = o.ink || css(b.ac === undefined ? b.fg : b.ac);
    if (o.plate) {
      g.fillStyle = css(b.bg);
      g.beginPath();
      g.roundRect(-W / 2 - pad, -H / 2 - pad, W + 2 * pad, H + 2 * pad, pad * 0.7);
      g.fill();
    }
    this.mark(g, mk, row ? -W / 2 + m / 2 : 0, row ? 0 : -H / 2 + m / 2, m, ac, e, o.edge && o.edge.c);
    const x = row ? -W / 2 + m + gap + (st === 2 ? F * 0.25 : 0) : -tw / 2 + (st === 2 ? F * 0.25 : 0),
      y = (row ? 0 : H / 2 - F * 0.41) + F * 0.05,
      n = g.measureText(b.name).width;
    const accent = f => {
      if (e) {
        g.fillStyle = g.strokeStyle = o.edge.c;
        g.lineWidth = e * 2;
        f(true);
      }
      g.fillStyle = g.strokeStyle = ac;
      g.lineWidth = F * 0.09;
      f(false);
    };
    if (st === 1)
      accent(E => {
        g.beginPath();
        g.rect(x, y + F * 0.48, n, F * 0.13);
        if (E) g.stroke();
        g.fill();
      });
    if (st === 2)
      accent(E => {
        g.lineWidth = F * 0.09 + (E ? e * 2 : 0);
        g.strokeRect(x - F * 0.22, y - F * 0.62, n + F * 0.44, F * 1.18);
      });
    if (st === 3)
      accent(E => {
        g.beginPath();
        g.rect(x + n + F * 0.12, y + F * 0.08, F * 0.28, F * 0.28);
        if (E) g.stroke();
        g.fill();
      });
    if (e) {
      g.lineJoin = 'round';
      g.lineWidth = e * 2;
      g.strokeStyle = o.edge.c;
      g.strokeText(b.name, x, y);
    }
    g.fillStyle = ink;
    g.fillText(b.name, x, y);
    g.restore();
  },
  /* a company's logo on its own ground as a picture for the page (the paddock's sponsors), kept */
  urls: {},
  url(i) {
    if (this.urls[i]) return this.urls[i];
    const c = document.createElement('canvas'),
      g = c.getContext('2d');
    c.width = 300;
    c.height = 72;
    g.translate(150, 36);
    this.draw(g, i, 300, 72, { plate: true });
    return (this.urls[i] = c.toDataURL());
  },
};
