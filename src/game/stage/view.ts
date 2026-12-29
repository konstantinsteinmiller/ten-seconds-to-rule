import { DepthTexture, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, type IUniform } from 'three'
import { inkView, mood } from './models'

export type Tier = 'high' | 'low'
const FULL = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const quad = new PlaneGeometry(2, 2)

/** The picture: canvas, camera and the last pass (bloom, warmth, vignette, the ink frame of the last three seconds). */
export class View {
  readonly renderer: WebGLRenderer
  readonly camera = new PerspectiveCamera(40, 16 / 9, 0.5, 70)
  tier: Tier
  width = 1; height = 1
  /** 0..1 each, driven by the stage. */
  readonly look = { ink: { value: 0 }, grey: { value: 0 }, flash: { value: 0 }, red: { value: 0 }, wipe: { value: 0 } } satisfies Record<string, IUniform<number>>
  private readonly flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly page = new Scene()
  private readonly sheet = new Mesh(quad, new ShaderMaterial())
  private readonly picture = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4, minFilter: LinearFilter, depthTexture: new DepthTexture(1, 1) })
  private readonly small = [0, 1].map(() => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false }))
  private readonly bright: ShaderMaterial; private readonly blur: ShaderMaterial; private readonly last: ShaderMaterial

  constructor(canvas: HTMLCanvasElement, tier: Tier) {
    this.tier = tier
    this.renderer = new WebGLRenderer({ canvas, antialias: tier === 'low', powerPreference: 'high-performance', stencil: false })
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV
    this.renderer.shadowMap.enabled = true
    this.renderer.info.autoReset = false
    const pass = (fragmentShader: string, uniforms: Record<string, IUniform>): ShaderMaterial => new ShaderMaterial({ uniforms, vertexShader: FULL, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false })
    this.bright = pass('varying vec2 vUv; uniform sampler2D t; void main() { vec3 c = min(texture2D(t, vUv).rgb, vec3(4.0)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.92, 1.7, l), 1.0); }', { t: { value: null } })
    this.blur = pass('varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main() { vec3 s = texture2D(t, vUv).rgb * 0.227; s += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * 0.316; s += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * 0.0703; gl_FragColor = vec4(s, 1.0); }', { t: { value: null }, d: { value: new Vector2() } })
    this.last = pass(`varying vec2 vUv; uniform sampler2D t, b, dz; uniform vec2 pen; uniform vec2 lens; uniform float ink, grey, flash, red, wipe, uTime, aspect;
      vec3 curve(vec3 c) { vec3 x = c * 1.04; return mix(x, 1.0 - exp(-x * 1.25 + 0.17), smoothstep(0.68, 1.3, max(x.r, max(x.g, x.b)))); }
      // One over the distance runs straight across any flat face, however it is tilted: where it bends, something stands in front of something.
      float near1(vec2 u) { return lens.x - texture2D(dz, u).r * lens.y; }
      float bend(vec2 d, float c) { return near1(vUv + d) + near1(vUv - d) - 2.0 * c; }
      float line() { float c = near1(vUv); vec2 p = pen * clamp(c * 13.0, 0.55, 1.5); vec2 q = p * 0.7; float e = max(max(bend(vec2(p.x, 0.0), c), bend(vec2(0.0, p.y), c)), max(bend(q, c), bend(vec2(q.x, -q.y), c))); return smoothstep(0.018, 0.045, e / c); }
      void main() {
        vec3 c = texture2D(t, vUv).rgb; c = mix(c, vec3(0.018, 0.010, 0.012), line() * (1.0 - smoothstep(0.75, 1.3, max(c.r, c.g)))) + texture2D(b, vUv).rgb * 0.62;
        c = curve(c); float l = dot(c, vec3(0.3, 0.55, 0.15));
        c = mix(vec3(l), c, 1.1 - grey * 0.75); c *= mix(vec3(0.95, 0.93, 1.06), vec3(1.03, 1.0, 0.95), smoothstep(0.05, 0.5, l));
        vec2 q = vUv * 2.0 - 1.0; float edge = pow(abs(q.x), 3.4) * 0.72 + pow(abs(q.y), 3.0) * 0.7;
        c *= 1.0 - 0.5 * clamp(edge, 0.0, 1.0);
        float rough = sin(atan(q.y, q.x) * 23.0 + sin(uTime * 3.0) * 2.0) * 0.02 + sin(atan(q.y, q.x) * 57.0) * 0.012;
        float frame = smoothstep(0.93, 0.99, max(abs(q.x), abs(q.y)) + rough + ink * 0.035 - 0.03);
        c = mix(c, vec3(0.03, 0.012, 0.014), frame * ink); c += vec3(0.55, 0.03, 0.02) * red * clamp(edge, 0.0, 1.0);
        c += vec3(1.0, 0.86, 0.6) * flash;
        float far = length(q * vec2(aspect, 1.0)) / length(vec2(aspect, 1.0)); float w = smoothstep(0.0, 0.10, far + sin(atan(q.y, q.x) * 9.0 + uTime * 6.0) * 0.02 - (1.2 - wipe * 1.35));
        c = mix(c, vec3(1.0, 0.45, 0.1) * 1.3, w * (1.0 - smoothstep(0.35, 1.0, w)) * step(0.001, wipe)); c = mix(c, vec3(0.012, 0.007, 0.008), smoothstep(0.5, 1.0, w) * step(0.001, wipe));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`, { t: { value: null }, b: { value: null }, dz: { value: this.picture.depthTexture }, pen: { value: new Vector2() }, lens: { value: new Vector2(1 / this.camera.near, 1 / this.camera.near - 1 / this.camera.far) }, aspect: { value: 1 }, uTime: mood.uTime!, ...this.look })
    this.page.add(this.sheet); this.sheet.frustumCulled = false
  }

  /** Never below the display's own pixels; a desktop with 1× pixels is drawn at 1.5× and averaged down. */
  resize(width: number, height: number, native = devicePixelRatio || 1): void {
    this.width = width; this.height = height
    const ratio = this.tier === 'low' ? Math.max(1, Math.min(native, 1.5)) : native < 1.5 ? native * 1.5 : Math.min(native, 3)
    this.renderer.setPixelRatio(ratio); this.renderer.setSize(width, height, false)
    const s = this.renderer.getDrawingBufferSize(new Vector2())
    this.picture.setSize(s.x, s.y); for (const t of this.small) t.setSize(Math.max(1, s.x >> 2), Math.max(1, s.y >> 2))
    this.last.uniforms.aspect!.value = width / height
    inkView.value.set(width, height); (this.last.uniforms.pen!.value as Vector2).set(1.7 / width, 1.7 / height)
    this.camera.aspect = width / height; this.camera.updateProjectionMatrix()
  }

  /** How far the eye sees: the hall ends sooner than the country round the lists. */
  reach(far: number): void { this.camera.far = far; this.camera.updateProjectionMatrix(); (this.last.uniforms.lens!.value as Vector2).set(1 / this.camera.near, 1 / this.camera.near - 1 / far) }

  /** Point the renderer at what the picture is drawn into, so shaders are built for it. */
  aim(): void { this.renderer.setRenderTarget(this.tier === 'low' ? null : this.picture) }

  draw(scene: Scene): void {
    const r = this.renderer
    r.info.reset()
    if (this.tier === 'low') { r.setRenderTarget(null); r.render(scene, this.camera); return }
    r.setRenderTarget(this.picture); r.render(scene, this.camera)
    const [a, b] = this.small as [WebGLRenderTarget, WebGLRenderTarget]
    this.bright.uniforms.t!.value = this.picture.texture; this.pass(this.bright, a)
    for (const w of [1, 2.2]) { this.blur.uniforms.t!.value = a.texture; (this.blur.uniforms.d!.value as Vector2).set(w / a.width, 0); this.pass(this.blur, b); this.blur.uniforms.t!.value = b.texture; (this.blur.uniforms.d!.value as Vector2).set(0, w / a.height); this.pass(this.blur, a) }
    this.last.uniforms.t!.value = this.picture.texture; this.last.uniforms.b!.value = a.texture; this.pass(this.last, null)
  }
  private pass(m: ShaderMaterial, to: WebGLRenderTarget | null): void { this.sheet.material = m; this.renderer.setRenderTarget(to); this.renderer.render(this.page, this.flat) }
}

/** A framing that holds on every screen: what must be in the picture, not where the camera stands. */
export interface Shot { at: [number, number, number]; yaw: number; pitch: number; w: number; h: number; fov?: number; /** move the picture up by this share of its height (room for cards) */ up?: number }
export class Rig {
  private readonly pos = new Vector3(0, 6, 14); private readonly aim = new Vector3(); private fov = 40; private up = 0
  private shake = 0; private shakeLeft = 0; private shakeLong = 1; private kick = 0; private t = 0
  calm = false
  jolt(size: number, long: number): void { if (size >= this.shake * (this.shakeLeft / this.shakeLong)) { this.shake = size; this.shakeLeft = this.shakeLong = long } }
  punch(degrees: number): void { this.kick = degrees }
  update(cam: PerspectiveCamera, view: { width: number; height: number }, s: Shot, dt: number, rate: number, tremor: number): void {
    this.t += dt
    const k = rate >= 99 ? 1 : 1 - Math.exp(-dt * rate); const aspect = view.width / view.height
    this.fov += ((s.fov ?? 40) - this.fov) * k; this.up += ((s.up ?? 0) - this.up) * k
    const tan = Math.tan((this.fov * Math.PI) / 360); const need = Math.max(s.h / 2 / tan, s.w / 2 / (tan * aspect))
    // An upright phone sees less of the sides rather than ants on the floor.
    const d = Math.min(need, Math.max(s.h / 2 / tan, (s.w * 0.8) / 2 / (tan * aspect)) * 1.02)
    const c = Math.cos(s.pitch); const want = new Vector3(s.at[0] + Math.sin(s.yaw) * c * d, s.at[1] + Math.sin(s.pitch) * d, s.at[2] + Math.cos(s.yaw) * c * d)
    // Stay between the pillars.
    want.x = Math.max(-5.3, Math.min(5.3, want.x)); want.z = Math.min(want.z, 15)
    this.pos.lerp(want, k); this.aim.lerp(new Vector3(...s.at), k); this.hold(cam, view, dt, tremor)
  }
  /** Led along by the scene itself, step by step. */
  ride(cam: PerspectiveCamera, view: { width: number; height: number }, pos: Vector3, aim: Vector3, fov: number, up: number, dt: number, tremor: number): void { this.t += dt; this.pos.copy(pos); this.aim.copy(aim); this.fov = fov; this.up = up; this.hold(cam, view, dt, tremor) }
  private hold(cam: PerspectiveCamera, view: { width: number; height: number }, dt: number, tremor: number): void {
    this.shakeLeft = Math.max(0, this.shakeLeft - dt); this.kick *= Math.exp(-dt * 9)
    const a = (this.calm ? 0.25 : 1) * (this.shake * (this.shakeLeft / this.shakeLong) ** 2 + tremor)
    const n = (f: number): number => Math.sin(this.t * f) * 0.6 + Math.sin(this.t * f * 1.7 + 1.3) * 0.4
    cam.position.copy(this.pos); cam.position.x += n(61) * a * 0.5; cam.position.y += n(73) * a * 0.5
    cam.lookAt(this.aim.x + n(47) * a * 0.25, this.aim.y + n(53) * a * 0.25, this.aim.z)
    cam.fov = this.fov + this.kick; cam.setViewOffset(view.width, view.height, 0, this.up * view.height, view.width, view.height)
  }
}
