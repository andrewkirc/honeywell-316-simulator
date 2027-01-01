import * as T from 'three'

// A shallow crease in a keycap or folded rim is often smaller than a
// shadow texel. Estimate how much light it loses to nearby solid surfaces
// from the existing depth buffer. Opposite samples cancel on flat slopes.
// No second traversal of the thousands of moving parts is needed.
export function contactShading(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
  const { domElement: canvas } = renderer
  const direct = () => renderer.render(scene, camera)
  if (renderer.capabilities.maxSamples < 2 || matchMedia('(pointer: coarse)').matches) return direct
  const target = new T.WebGLRenderTarget(1, 1, {
    colorSpace: T.SRGBColorSpace, samples: Math.min(renderer.capabilities.maxSamples, 4),
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  const optics = new T.Vector4()
  const pass = new T.ShaderMaterial({
    depthTest: false, depthWrite: false, blending: T.NoBlending,
    uniforms: { colorMap: { value: target.texture }, depthMap: { value: target.depthTexture }, optics: { value: optics } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        gl_Position = vec4(position.xy, 0., 1.);
        vUv = uv;
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D colorMap, depthMap;
      uniform vec4 optics;
      float distanceAt(vec2 uv) {
        return optics.x / (optics.y - texture2D(depthMap, uv).x * optics.z);
      }
      float horizon(vec2 uv, float depth, float span, float limit) {
        float dz = depth - distanceAt(uv);
        return dz * inversesqrt(dz*dz + span*span) * (1. - smoothstep(.14 * limit, limit, abs(dz)));
      }
      void main() {
        vec4 color = texture2D(colorMap, vUv);
        float z = distanceAt(vUv);
        if (z < optics.y - .01 && color.a > .01) {
          vec2 px = 1. / vec2(textureSize(depthMap, 0));
          float pitch = z * optics.w;
          float radius = clamp(.115 / pitch, 5., 40.);
          float angle = 6.283185 * fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
          vec2 ray = vec2(cos(angle),sin(angle));
          float shade = 0.;
          for (int i=0; i<8; i++) {
            float r = (float(i) + .5) / 8.;
            float width = 1.25 + radius*r*r;
            vec2 offset = px * ray * width;
            float h = horizon(vUv + offset, z, pitch*width, pitch*radius*2.) +
                      horizon(vUv - offset, z, pitch*width, pitch*radius*2.);
            shade += max(h - .14, 0.);
            ray = mat2(.3624,.9320,-.9320,.3624) * ray;
          }
          color.rgb *= 1. - min(.58, shade * .108);
        }
        gl_FragColor = color;
        #include <colorspace_fragment>
      }`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), pass)
  quad.frustumCulled = false
  const screen = new T.OrthographicCamera()
  // Workbenches are cached on return to the gallery. Release large targets
  // when hidden or resized beyond the practical size for this extra pass.
  const tooLarge = () => canvas.width * canvas.height > 3200000
  new ResizeObserver(() => {
    if (!canvas.clientWidth || tooLarge()) target.setSize(1, 1)
  }).observe(canvas)
  return () => {
    if (tooLarge()) return direct()
    target.setSize(canvas.width, canvas.height)
    const { near, far } = camera
    optics.set(near * far, far, far - near, 2 / (canvas.height * camera.projectionMatrix.elements[5]))
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(quad, screen)
  }
}
