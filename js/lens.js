'use strict';
/* ===== The lens: what lies far behind the subject is soft =====
   Only the far side is blurred, the further the more, as a long television lens does it; a wide one hardly does. A quarter-size picture of the far part alone (× how far out of focus) is
   spread over a disc, then laid under the sharp one: nothing in focus leaks into the background. Cost: one small blur a frame.
   With it goes the veil (U.veil, js/sky.js): seen from the ground, the land fades into the sky, so what is far need not be drawn at all. */
const LENS = {
  TAPS: 22,
  R: 0.017,
  f: null,
  tall: false, // R: the widest disc, of the picture's height
  build(pass) {
    let hi = -1e9;
    for (const h of MAP.h) if (h > hi) hi = h;
    this.tall = hi - MAP.lowY > 230; // mountains are seen over the haze
    const { uniform, rtt, Fn, uv, vec2, vec3, vec4, float, smoothstep: ss, step, mix, max, screenSize } = THREE.TSL,
      f = (this.f = uniform(new V3(1e5, 0, 0))),
      S = pass.getTextureNode(),
      z = pass.getViewZNode().negate(),
      end = (this.end = uniform(1e5)),
      soft = float(1)
        .sub(f.x.div(max(z, f.x)))
        .mul(1.15)
        .min(1)
        .mul(f.z),
      far = soft.mul(float(1).sub(step(end, z).mul(U.night))),
      px = vec2(1).div(screenSize),
      O = { resolutionScale: 0.25, depthBuffer: false };
    const disc = (tex, n, r) =>
      Fn(() => {
        const p = uv(),
          c = tex.sample(p),
          k = vec2(screenSize.y.div(screenSize.x), 1).mul(soft.mul(r)),
          s = vec4(c).toVar();
        for (let i = 1; i < n; i++) {
          const a = i * 2.39996,
            q = Math.sqrt(i / n);
          s.addAssign(tex.sample(p.add(k.mul(vec2(Math.cos(a) * q, Math.sin(a) * q)))));
        }
        return s.div(n);
      })();
    const A = rtt(
        Fn(() => {
          const p = uv(),
            s = vec3(0).toVar();
          for (const [x, y] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ])
            s.addAssign(S.sample(p.add(px.mul(vec2(x, y)))).rgb.min(8));
          return vec4(s.mul(0.25).mul(far), far);
        })(),
        null,
        null,
        O
      ),
      B = rtt(disc(A, this.TAPS, this.R), null, null, O),
      C = rtt(disc(B, 8, this.R * 0.3), null, null, O);
    return Fn(() => {
      const c = C.sample(uv()),
        s = S.rgb;
      return vec4(
        mix(
          s,
          c.rgb.div(max(c.a, 0.004)),
          max(
            ss(0.03, 0.3, far),
            step(end, z)
              .mul(U.night)
              .mul(ss(0.03, 0.3, f.z))
              .mul(c.a.div(max(f.z, 0.01)).min(1))
          )
        ),
        1
      );
    })(); // at night the skyline melts into the sky
  },
  /* in focus: d m away; k how long the lens is, 0 everything is sharp */
  set(d, k) {
    this.f.value.set(d * 1.2 + 12, 0, CFG.dof ? k : 0);
    this.end.value = camera.far * 0.98;
  },
};
