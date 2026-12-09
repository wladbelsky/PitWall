'use strict';
/* ===== Sound: off unless asked for (the volume in Wallpaper Engine's properties, ?volume=40) =====
   All of it is made here (Web Audio), nothing is loaded: the engines of the three cars nearest the camera — a sawtooth through a filter,
   its pitch climbing through the gears with the car's speed —, the wind and the rain as filtered noise, a blip when the radio speaks.
   A browser lets no page sound before the first click: it starts then. At volume 0 nothing is built at all.                       */
const SOUND = {
  ac: null, out: null, eng: [], air: null, t: 0, said: 0,
  level() { if (CFG.volume > 0 && !this.ac) this.build(); if (this.out) this.out.gain.setTargetAtTime(clamp(CFG.volume / 100, 0, 1) * 0.5, this.ac.currentTime, 0.2); },
  build() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ac = this.ac = new AC(), out = this.out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
    for (let i = 0; i < 3; i++) { const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(out); o.start(); o2.start(); this.eng.push({ o, o2, f, g }); }
    const n = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = n.getChannelData(0); let s = 12345; for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s / 0x3fffffff - 1; }
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = n; src.loop = true; f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.4; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(out); src.start(); this.air = { f, g };
    const wake = () => { if (ac.state === 'suspended') ac.resume(); }; addEventListener('pointerdown', wake); wake();
  },
  /* revs for a speed: up through six gears, falling back at each change — a car's own gearbox (ACTION.gearbox) when it has one */
  revs(v) { const g = clamp(Math.floor(v / 14), 0, 5), lo = g * 14, k = clamp((v - lo) / (g === 5 ? 30 : 14), 0, 1); return lerp(0.42, 1, k) * (0.8 + g * 0.045); },
  update(dt) {
    if (!this.ac || (this.t -= dt) > 0) return; this.t = 0.06; const R = ACTION.R, now = this.ac.currentTime, C = camera.position, far = CFG.cam === 'over' || CFG.cam === 'base';
    const near = CARS.list.filter(v => v.c && !v.gone && v.y !== undefined && v.c.mode !== 'out').map(v => ({ v, d: Math.hypot(v.x - C.x, v.y - C.y, v.z - C.z) })).sort((a, b) => a.d - b.d);
    this.eng.forEach((e, i) => { const q = near[i], c = q && q.v.c, sp = c ? c.v : 0, r = q && q.v.rpm !== undefined ? lerp(0.42, 1, q.v.rpm) * (0.8 + Math.max(0, (q.v.gear || 1) - 1) * 0.045) : this.revs(sp), a = q ? (far ? 0.05 : 1) * clamp(60 / (q.d + 25), 0, 1) ** 1.4 * (sp > 1 ? 0.5 : 0.18) / (1 + i * 0.5) : 0;
      e.o.frequency.setTargetAtTime(52 + r * 150, now, 0.05); e.o2.frequency.setTargetAtTime((52 + r * 150) * 0.5, now, 0.05); e.f.frequency.setTargetAtTime(500 + r * 2600, now, 0.08); e.g.gain.setTargetAtTime(a, now, 0.12); });
    const wet = R.w ? R.w.rain : 0, sp = near[0] && !far ? clamp(near[0].v.c.v / 70, 0, 1) * clamp(40 / (near[0].d + 10), 0, 1) : 0; this.air.f.frequency.setTargetAtTime(600 + wet * 2400 + sp * 900, now, 0.3); this.air.g.gain.setTargetAtTime(0.03 + wet * 0.22 + sp * 0.1, now, 0.3);
    if (typeof HUD !== 'undefined' && HUD.radio.length && HUD.radio[HUD.radio.length - 1].t !== this.said) { this.said = HUD.radio[HUD.radio.length - 1].t; this.blip(); }
  },
  blip() { const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = 'sine'; o.frequency.value = 1320; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.01); g.gain.linearRampToValueAtTime(0, t + 0.09); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.1); }
};
