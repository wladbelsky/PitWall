'use strict';
/* ===== Sky, air, weather =====
   SKY: the sky as a function of direction (the background, the colour of the air, what wet asphalt and water mirror), haze,
   mist lying in the valleys, the clouds' shadows — all from the uniforms U.
   WEATHER: what the weather is (`cur`, easing to `tgt`) and what it leaves on the track: `wet` fills up in rain and dries
   afterwards, the racing line first (`line`). Later the race decides the weather; now it changes by itself.             */
const SKY = {
  at: null,
  init(scene, sun) {
    const {
        Fn,
        vec3,
        vec2,
        float,
        mix,
        dot,
        pow,
        max,
        smoothstep: ss,
        texture,
        positionWorldDirection,
        positionWorld,
        cameraPosition,
        exp,
        length,
        normalize,
        fract,
        floor,
      } = THREE.TSL,
      one = x => float(1).sub(x);
    const sky = (this.at = (d, clouds, glow = 1) => {
      const y = max(d.y, 0),
        sd = max(dot(d, U.sunDir), 0),
        c = mix(U.hor, U.zen, pow(y, 0.42)).mul(U.skyK).toVar();
      c.assign(mix(c, U.hs.mul(mix(float(0.62), float(0.4), y)).mul(one(U.night.mul(0.6))), U.over));
      c.addAssign(U.sun.mul(pow(sd, 5).mul(0.03).add(pow(sd, 60).mul(0.07)).mul(glow)));
      if (clouds) {
        const st = texture(TEX.noise, d.xz.div(y.add(0.35)).mul(1.9)).b;
        c.addAssign(
          vec3(0.8, 0.88, 1)
            .mul(pow(st, 26))
            .mul(U.night)
            .mul(one(ss(0, 0.5, U.over)))
            .mul(ss(0.02, 0.25, d.y))
            .mul(1.6)
        );
        c.addAssign(
          U.sun
            .mul(ss(0.99985, 0.99992, sd))
            .mul(one(U.over))
            .mul(6)
        );
        const p = d.xz.div(y.add(0.11)),
          n = texture(TEX.noise, p.mul(0.052).add(U.T.mul(0.0006)))
            .a.mul(0.75)
            .add(texture(TEX.noise, p.mul(0.19).add(vec2(U.T.mul(0.0011), 0.4))).a.mul(0.25)),
          k = ss(float(0.6).sub(U.cloud.mul(0.3)), float(0.76).sub(U.cloud.mul(0.26)), n)
            .mul(ss(0, 0.16, d.y))
            .mul(ss(0.02, 0.2, U.cloud));
        c.assign(
          mix(
            c,
            U.hs
              .mul(mix(float(0.55), float(0.4), U.over))
              .add(U.sun.mul(float(0.16).add(pow(sd, 6).mul(0.1))).mul(one(ss(0.5, 0.95, n)))),
            k.mul(0.85)
          )
        );
      }
      return c.add(U.flash);
    });
    scene.backgroundNode = Fn(() => sky(positionWorldDirection, true))();
    // the air between us and what we see: thicker low down, lit towards the sun; and mist that lies in the valleys whatever the distance
    const veil = Fn(() => {
      const v = length(positionWorld.sub(cameraPosition)).mul(U.veil);
      return one(
        exp(
          v
            .mul(v)
            .mul(exp(positionWorld.y.sub(cameraPosition.y).sub(30).max(0).mul(-0.0055)))
            .negate()
        )
      );
    })(); // seen from the ground the land ends in the sky; high hills rise out of it
    const haze = Fn(() => {
      const d = length(positionWorld.sub(cameraPosition)),
        low = exp(positionWorld.y.sub(U.low).add(45).max(0).mul(-0.012)).mul(0.6).add(0.55),
        far = exp(d.mul(-0.00006).mul(low).mul(U.haze));
      const n = texture(TEX.noise, positionWorld.xz.div(1400).add(U.T.mul(0.0016)))
          .a.mul(0.65)
          .add(texture(TEX.noise, positionWorld.xz.div(390).sub(U.T.mul(0.0021))).a.mul(0.35)),
        lie = exp(positionWorld.y.sub(U.low).max(0).mul(-0.075))
          .mul(ss(0.36, 0.6, n))
          .mul(U.mist)
          .min(0.94);
      return one(far.mul(one(lie)).mul(one(veil)));
    })();
    const air = Fn(() => {
      const d = normalize(positionWorld.sub(cameraPosition));
      return sky(normalize(vec3(d.x, mix(float(0.09), d.y.max(0), veil), d.z)), false, 0.4).mul(
        mix(float(0.82), float(1), veil)
      );
    })();
    scene.fogNode = THREE.TSL.fog(air, haze);
    // clouds drifting over: the sun's own colour is dimmed under them, so everything lit gets their shadows
    const shade = Fn(() => {
      const p = positionWorld.xz.sub(U.sunDir.xz.mul(positionWorld.y.div(U.sunDir.y.max(0.2)))),
        n = texture(TEX.noise, p.div(5200).add(U.T.mul(0.0009)))
          .a.mul(0.8)
          .add(texture(TEX.noise, p.div(1500).add(U.T.mul(0.0015))).a.mul(0.2));
      return one(
        ss(0.52, 0.62, n)
          .mul(0.62)
          .mul(U.cloud.mul(1.6).min(1))
          .mul(ss(0.08, 0.4, U.sunDir.y))
          .mul(one(U.over))
      );
    })();
    sun.colorNode = U.sun.mul(shade);
  },
};

const WEATHER = {
  kind: 'clear',
  auto: true,
  R: null,
  snap: false,
  left: 0,
  cur: Object.assign({}, WX.clear),
  tgt: WX.clear,
  wet: 0,
  line: 0,
  flash: 0,
  mesh: null,
  off: null,
  box: [44, 26, 44],
  set(kind, now) {
    this.kind = kind;
    this.tgt = WX[kind];
    if (now) {
      Object.assign(this.cur, this.tgt);
      if (this.cur.rain) {
        this.wet = 1;
        this.line = 0;
      }
    }
  },
  pick() {
    const w = MAP.B.wx;
    let t = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const k in w) if ((t -= w[k]) <= 0) return k;
    return 'clear';
  },
  init(scene) {
    const q = QS.get('weather');
    this.rain(scene);
    this.left = lerp(300, 900, Math.random());
    if (q === 'drying') {
      this.set('fair', true);
      this.wet = 0.8;
      this.line = 0.95;
      this.auto = false;
    } else if (WX[q]) {
      this.set(q, true);
      this.auto = false;
    } else this.set(this.pick(), true);
    if (QS.has('wet')) this.wet = parseFloat(QS.get('wet'));
  },
  update(dt) {
    /* the page's first race, or one after a minute and more away (`snap`, GAME.catchUp: an ease would have ended by then), is taken as it is, at once: what
       init rolled eased out over a minute, rain under a clear sky (the user). A race begun again on the screen, a short pause: the sky eases as ever */
    const R = typeof ACTION !== 'undefined' && ACTION.R;
    if (R) {
      if (R !== this.R || this.snap) {
        this.set(R.w.kind, !this.R || this.snap);
        this.R = R;
        this.snap = false;
      } else if (R.w.kind !== this.kind) this.set(R.w.kind);
      this.wet = R.w.wet;
      this.line = R.w.line;
      this.auto = false;
    } // the race has its own sky
    if (this.auto && (this.left -= dt) <= 0) {
      this.set(this.pick());
      this.left = lerp(300, 840, Math.random());
    }
    const c = this.cur,
      k = 1 - Math.exp(-dt / 14);
    for (const i in c) c[i] += (this.tgt[i] - c[i]) * k;
    const r = c.rain > 0.05;
    if (!R) {
      this.wet = clamp(this.wet + dt * (r ? c.rain / WET_T : -(0.4 + c.sun) / DRY_T), 0, 1);
      this.line = clamp(this.line + dt * (r ? -c.rain / 60 : (0.4 + c.sun) / LINE_T), 0, 1);
    }
    if (this.kind === 'storm' && c.rain > 0.6 && Math.random() < dt / 9) this.flash = 1;
    this.flash *= Math.exp(-dt * 7);
    const f = this.flash * (Math.random() < 0.8 ? 1 : 0.3);
    U.cloud.value = c.cloud;
    U.over.value = c.over;
    U.mist.value = c.mist;
    U.wet.value = smoothstep(0, 0.6, this.wet);
    U.line.value = this.line;
    U.flash.value = f * 0.5;
    U.wind.value = c.wind;
    U.road.value = (U.road.value + dt * 11) % (26 * 64);
    // the rain falls in a box that goes with the camera
    const m = this.mesh,
      s = VIEW.rain,
      v = [c.wind * 2.4, -15 - 5 * c.rain, c.wind * 1.1];
    m.visible = c.rain > 0.03;
    if (!m.visible) return;
    m.geometry.instanceCount = Math.round(14000 * Math.min(1, c.rain * 1.2));
    this.off.x = (this.off.x + v[0] * dt) % this.box[0];
    this.off.y = (this.off.y + v[1] * dt) % this.box[1];
    this.off.z = (this.off.z + v[2] * dt) % this.box[2];
    U.rainOff.value.copy(this.off);
    U.rainDir.value.set(v[0], v[1], v[2]).normalize();
    U.rainK.value = s;
    camera
      .getWorldDirection(U.rainAt.value)
      .multiplyScalar(camera.near * 1.05 + this.box[0] * 0.5 * s)
      .add(camera.position);
  },
  rain(scene) {
    const {
        Fn,
        vec3,
        hash,
        instanceIndex,
        mod,
        cameraPosition,
        positionGeometry,
        normalize,
        cross,
        smoothstep: ss,
        length,
        float,
        varying,
      } = THREE.TSL,
      g = new THREE.InstancedBufferGeometry(),
      q = new THREE.PlaneGeometry(1, 1),
      [bx, by, bz] = this.box;
    g.setIndex(q.index);
    g.setAttribute('position', q.attributes.position);
    g.instanceCount = 0;
    this.off = new V3();
    const m = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
      }),
      B = vec3(bx, by, bz),
      i = instanceIndex,
      p0 = vec3(hash(i), hash(i.add(7919)), hash(i.add(15485))).mul(B),
      c = U.rainAt.div(U.rainK),
      p = mod(p0.add(U.rainOff).sub(c).add(B.mul(0.5)), B).sub(B.mul(0.5)); // round the box's middle, in its own metres
    m.positionNode = Fn(() => {
      const w = p.mul(U.rainK).add(U.rainAt),
        side = normalize(cross(U.rainDir, w.sub(cameraPosition)));
      return w
        .add(U.rainDir.mul(positionGeometry.y.mul(U.rainK).mul(0.75)))
        .add(side.mul(positionGeometry.x.mul(U.rainK).mul(0.0075)));
    })();
    const fade = varying(
      float(1)
        .sub(ss(0.36, 0.5, length(p.div(B))))
        .mul(ss(5, 13, length(p.add(U.rainAt.sub(cameraPosition).div(U.rainK)))))
    );
    m.colorNode = U.hs.mul(0.55).add(0.05);
    m.opacityNode = fade.mul(0.24);
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;
    scene.add(this.mesh);
  },
};
