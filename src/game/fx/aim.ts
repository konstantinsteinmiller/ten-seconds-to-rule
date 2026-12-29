import { Color, CustomBlending, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, type Vector3 } from 'three'

/**
 * Where to hit, and where the lance points. In the language of all the marks (teleRing.ts): three thin turning arcs, no fill, say "here";
 * the lance's point is a small sight with four ticks. A thin circle closes onto the arcs as the horses come together: when it lies on
 * them the lances meet. The arcs' inside is what hits, the lozenge's what hits fully.
 */
const VERT = 'uniform float uR, uHalf; varying vec2 vP; void main() { vP = position.xy * uHalf; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += vP * uR; gl_Position = projectionMatrix * mv; }'
const HEAD = `#define TAU 6.2831853
uniform float uTime, uOn, uShow, uK, uFull; uniform vec3 uColor; varying vec2 vP; const vec3 INK = vec3(0.012, 0.006, 0.005);
void paint(float body, float ink, vec3 c) { float a = max(body, ink * 0.88) * uShow; if (a < 0.004) discard; gl_FragColor = vec4(mix(INK, c, body), 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a); }`
const OPENING = `${HEAD}
void main() {
  float r = length(vP); float a = atan(vP.y, vP.x); float px = fwidth(r) * 0.6;
  float x = (fract(a / TAU * 3.0 + uTime * 0.16) - 0.5) * 2.0; float w = 0.062 + 0.03 * uOn;
  float d = max(abs(r - 1.0) - w, (abs(x) - 0.74) * r * TAU / 6.0);
  float m = abs(vP.x) + abs(vP.y); float q = abs(m - uFull * 1.25) * 0.7071 - 0.042 - 0.03 * uOn; d = min(d, q);
  float R = 1.0 + (1.0 - uK) * 1.7; float c = uK > 0.0 ? abs(r - R) - 0.028 : 9.0; float show = smoothstep(0.0, 0.25, uK);
  float body = max(smoothstep(px, -px, d), smoothstep(px, -px, c) * show); float ink = max(smoothstep(px, -px, d - 0.055), smoothstep(px, -px, c - 0.045) * show);
  paint(body, ink, mix(uColor, vec3(1.0, 0.97, 0.86), max(uOn * 0.35, step(c, d) * 0.7)));
}`
const SIGHT = `${HEAD}
void main() {
  float r = length(vP); float px = fwidth(r) * 0.6; vec2 q = abs(vP); float along = max(q.x, q.y); float off = min(q.x, q.y); float in1 = mix(1.0, 0.8, uOn);
  float d = abs(r - 0.92) - 0.085; float tick = max(off - 0.075 * (along - in1 + 0.7), abs(along - in1 - 0.2) - 0.42); d = min(d, max(tick, 0.0) == 0.0 ? tick : tick); d = min(d, r - 0.17);
  paint(smoothstep(px, -px, d), smoothstep(px, -px, d - 0.13), mix(vec3(1.0, 0.95, 0.84), uColor, uOn));
}`
const one = (frag: string, half: number, order: number): Mesh<PlaneGeometry, ShaderMaterial> => {
  const m = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { uR: { value: 1 }, uHalf: { value: half }, uTime: { value: 0 }, uOn: { value: 0 }, uShow: { value: 0 }, uK: { value: 0 }, uFull: { value: 0.44 }, uColor: { value: new Color('#ffc53d') } },
    vertexShader: VERT, fragmentShader: frag, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  })); m.frustumCulled = false; m.renderOrder = order; return m
}
export class AimMarks {
  readonly root = new Group(); private readonly opening = one(OPENING, 2.9, 18); private readonly sight = one(SIGHT, 1.7, 19); private on = 0; private show = 0
  constructor() { this.root.add(this.opening, this.sight) }
  hide(): void { this.show = 0; this.root.visible = false }
  /** `r`: what hits, in metres at that place; `full`: the share of it that hits fully; `k`: 0..1 to the moment the lances meet. */
  set(dt: number, at: Vector3, r: number, full: number, point: Vector3, small: number, inside: boolean, k: number, live: boolean): void {
    this.show = Math.max(0, Math.min(1, this.show + (live ? dt / 0.12 : -dt / 0.16))); this.root.visible = this.show > 0; this.on += ((inside ? 1 : 0) - this.on) * (1 - Math.exp(-dt * 22))
    this.opening.position.copy(at); this.sight.position.copy(point)
    for (const m of [this.opening, this.sight]) { const u = m.material.uniforms; u.uTime!.value += dt; u.uOn!.value = this.on; u.uShow!.value = this.show; u.uK!.value = k; u.uFull!.value = full }
    this.opening.material.uniforms.uR!.value = r; this.sight.material.uniforms.uR!.value = small
  }
}
