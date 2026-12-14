'use strict';
/* ===== Headlights that light what is in front of them =====
   All beams are drawn from above into one small picture every frame (only when lamps are lit): r g the way the light goes × its
   strength, b the strength, a the height it goes at × strength. One light reads it and takes its direction from it, so the road, a car's
   tail and a barrier are lit the right way round — by any number of cars, for one texture read. The same light carries the floodlights' map. */
class BeamNode extends THREE.DirectionalLightNode {
  static get type() {
    return 'BeamNode';
  }
  setupDirect() {
    return {
      lightDirection: THREE.TSL.cameraViewMatrix.transformDirection(this.light.wayNode),
      lightColor: this.colorNode,
    };
  }
}
class BeamLight extends THREE.DirectionalLight {}
BeamLight.registerNode(BeamNode);
const BEAMS = {
  LEN: 74,
  WIDE: 17,
  rt: null,
  n: 0,
  init(n) {
    const {
      uniform,
      attribute,
      positionGeometry,
      vec4,
      vec2,
      varying,
      Fn,
      exp,
      smoothstep: ss,
      float,
      normalize,
    } = THREE.TSL;
    this.at = uniform(new THREE.Vector4(0, 0, 200, 0));
    this.n = n;
    this.rt = new THREE.RenderTarget(1024, 1024, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      generateMipmaps: false,
    });
    const g = (this.g = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, s] of [
      ['beam', 4],
      ['high', 1],
    ]) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
    }
    g.instanceCount = n;
    const B = attribute('beam', 'vec4'),
      p = positionGeometry,
      d = p.x.mul(this.LEN),
      l = p.y.mul(this.WIDE),
      c = B.z.cos(),
      s = B.z.sin(),
      A = this.at,
      vd = varying(vec2(d, l)),
      vb = varying(vec4(c, s, B.w, attribute('high', 'float').sub(A.w)));
    const m = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneFactor,
    });
    m.vertexNode = vec4(
      B.x.add(c.mul(d)).sub(s.mul(l)).sub(A.x).div(A.z),
      B.y.add(s.mul(d)).add(c.mul(l)).sub(A.y).div(A.z).negate(),
      0.5,
      1
    );
    m.fragmentNode = Fn(() => {
      // two lamps, each a cone that opens ahead; the road right before the car stays dark
      const x = vd.x,
        o = float(0).toVar(),
        w = vec2(0).toVar();
      for (const e of [-0.64, 0.64]) {
        const q = vd.y.sub(e),
          a = q.div(x.add(0.7)),
          i = exp(a.mul(a).mul(-30)).add(exp(a.mul(a).mul(-9)).mul(0.1));
        o.addAssign(i);
        w.addAssign(normalize(vec2(x.add(0.2), q)).mul(i));
      }
      const f = ss(0.4, 6, x)
        .mul(ss(this.LEN, this.LEN * 0.3, x))
        .div(x.mul(x).div(230).add(1))
        .mul(vb.z);
      const W = vec2(w.x.mul(vb.x).sub(w.y.mul(vb.y)), w.x.mul(vb.y).add(w.y.mul(vb.x)));
      return vec4(W.mul(f), o.mul(f), o.mul(f).mul(vb.w));
    })();
    const me = new THREE.Mesh(g, m);
    me.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(me);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    return this;
  },
  /* the light itself: col, the floodlights' colour from straight above; → what BeamLight needs */
  node(col) {
    const { Fn, texture, vec3, vec4, positionWorld: P, smoothstep: ss, normalize, float, max, dot } = THREE.TSL,
      A = this.at,
      uv = P.xz.sub(A.xy).div(A.z).mul(0.5).add(0.5),
      q = uv.sub(0.5).abs(),
      inside = ss(0.5, 0.48, q.x.max(q.y));
    const S = texture(this.rt.texture, uv),
      I = max(S.z, 1e-4),
      h = P.y.sub(S.w.div(I)).sub(A.w),
      k0 = S.z
        .mul(inside)
        .mul(ss(3.6, 1.1, h))
        .mul(ss(-7, -2, h))
        .mul(U.lamp),
      k = k0.div(k0.mul(0.8).add(1)).toVar(),
      way = S.xy.div(I).negate(),
      a = dot(col, vec3(0.3, 0.6, 0.1));
    return {
      color: col.add(vec3(1, 0.96, 0.88).mul(k.mul(8))),
      way: normalize(vec3(0, a.add(1e-3), 0).add(vec3(way.x, 0.8, way.y).mul(k.mul(6)))),
    };
  },
  /* cars: [{ x, y, z, a, on }]; the square it covers: round x z, half m to a side */
  draw(list, x, y, z, half) {
    if (U.lamp.value < 0.01) return;
    const px = half / 512;
    x = Math.round(x / px) * px;
    z = Math.round(z / px) * px;
    this.at.value.set(x, z, half, y);
    const b = this.g.attributes.beam.array,
      h = this.g.attributes.high.array;
    let n = 0;
    for (const c of list)
      if (c.on && n < this.n && Math.abs(c.x - x) < half + 70 && Math.abs(c.z - z) < half + 70) {
        b[n * 4] = c.x + Math.cos(c.a) * 2.2;
        b[n * 4 + 1] = c.z + Math.sin(c.a) * 2.2;
        b[n * 4 + 2] = c.a;
        b[n * 4 + 3] = c.on;
        h[n++] = c.y;
      }
    this.g.instanceCount = n;
    this.g.attributes.beam.needsUpdate = this.g.attributes.high.needsUpdate = true;
    const t = renderer.getRenderTarget(),
      a = renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(this.rt);
    renderer.render(this.scene, this.cam);
    renderer.setRenderTarget(t);
    renderer.setClearAlpha(a);
  },
};
