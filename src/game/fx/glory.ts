import { Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, type Scene } from 'three'

/** The coronation's magic: foil leaves that burst up, lose their speed in the air and flutter down, glints among them, and streams of light that wind round the ruler.
 *  One draw. Every place and turn is worked out on the graphics chip from a seed and the time, so it costs the processor nothing. */
const KIND = { leaf: 0, glint: 1, stream: 2 } as const
const STREAMS = 5; const TAIL = 34
export class Glory {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>; private on = 0; private want = 0; private readonly all: number
  constructor(scene: Scene, low: boolean) {
    const streams = STREAMS * (low ? 16 : TAIL); const leaves = low ? 110 : 420; const glints = low ? 60 : 260; const n = this.all = streams + leaves + glints
    const g = new InstancedBufferGeometry(); const quad = new PlaneGeometry(2, 2); g.index = quad.index; g.setAttribute('position', quad.getAttribute('position')); const seed = new Float32Array(n * 4); const kind = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) seed[i * 4 + k] = Math.random(); if (i < streams) { kind[i * 2] = KIND.stream; kind[i * 2 + 1] = i % STREAMS; seed[i * 4] = Math.floor(i / STREAMS) / (streams / STREAMS) } else kind[i * 2] = i < streams + leaves ? KIND.leaf : KIND.glint }
    // Leaves and glints alternate, so a shorter list still holds both.
    g.setAttribute('seed', new InstancedBufferAttribute(seed, 4)); g.setAttribute('kind', new InstancedBufferAttribute(kind, 2)); g.instanceCount = n
    this.mesh = new Mesh(g, new ShaderMaterial({
      uniforms: { uT: { value: 0 }, uOn: { value: 0 }, uA: { value: new Color('#ffc23a') }, uB: { value: new Color('#d8232a') }, uC: { value: new Color('#7fc4ff') } },
      transparent: true, depthWrite: false, premultipliedAlpha: true, blending: 5, blendSrc: 201, blendDst: 205, blendEquation: 100, side: 2, toneMapped: false,
      vertexShader: `attribute vec4 seed; attribute vec2 kind; uniform float uT, uOn; uniform vec3 uA, uB, uC; varying vec2 vP; varying vec3 vC; varying float vK, vA;
        mat3 turn(vec3 a, float t) { float s = sin(t), c = cos(t), o = 1.0 - c; return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.x*a.z-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.x*a.z+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
        void main() {
          vP = position.xy; vK = kind.x; vec3 p; float size; vA = 1.0; float h1 = fract(seed.x * 91.7 + seed.w * 13.1), h2 = fract(seed.y * 57.3 + seed.z * 7.7);
          if (kind.x > 1.5) {
            // A stream: a comet that climbs a helix round the ruler; every bead is the same comet a little earlier.
            float lag = seed.x; float t = uT * 0.62 - lag * 0.34 + kind.y * 0.4; float lap = fract(t / 2.0); float a = t * 4.4 + kind.y * 1.2566; float r = mix(3.1, 0.55, smoothstep(0.0, 0.95, lap)); 
            p = vec3(sin(a) * r, 0.95 + lap * 3.6 + sin(a * 2.0) * 0.12, -6.75 + cos(a) * r); size = mix(0.075, 0.012, lag) * (0.8 + 0.4 * sin(uT * 23.0 + seed.y * 40.0)); vA = (1.0 - lag) * smoothstep(0.0, 0.08, lap) * smoothstep(1.0, 0.86, lap); vC = mix(uA, vec3(1.0, 0.95, 0.8), 1.0 - lag) * 1.7;
            p += (vec3(h1, h2, seed.z) - 0.5) * 0.16 * lag;
          } else {
            float life = 4.6 + seed.z * 1.4; float wave = floor(seed.w * 3.0) * 1.15 + seed.x * 0.22; float t = mod(uT - wave, life + 0.3); float age = t / life; if (uT < wave || age > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
            // Shot up from both sides of the steps; the air stops it, then it sinks.
            float side = seed.y < 0.5 ? -1.0 : 1.0; vec3 from = vec3(side * 4.6, 0.5, -4.9); float up = 13.0 + h1 * 11.0; vec3 v = vec3(-side * (2.0 + h2 * 9.5) , up, (seed.z - 0.42) * 9.0); float drag = kind.x < 0.5 ? 2.3 : 1.9; float e = (1.0 - exp(-drag * t)) / drag; float sink = kind.x < 0.5 ? 1.05 + h2 * 0.6 : 0.55;
            p = from + v * e; p.y -= sink * (t - e) + 0.0; float air = smoothstep(0.5, 1.8, t); p.x += sin(t * (1.6 + h1) + seed.x * 40.0) * 0.42 * air; p.z += cos(t * (1.3 + h2) + seed.y * 40.0) * 0.34 * air;
            float floorY = p.z < -6.07 && abs(p.x) < 3.7 ? 0.86 : 0.03; p.y = max(p.y, floorY); vA = smoothstep(1.0, 0.82, age) * smoothstep(0.0, 0.02, age);
            float pick = fract(seed.x * 17.0 + seed.y * 5.0); vC = pick < 0.5 ? uA : pick < 0.8 ? uB : uC; size = kind.x < 0.5 ? 0.055 + h1 * 0.035 : 0.05 + h2 * 0.07;
          }
          vec4 mv = viewMatrix * vec4(p, 1.0);
          if (kind.x < 0.5) {
            // A leaf of foil turns in the air and flashes when it faces the light.
            float t = uT * (3.0 + h1 * 5.0) + seed.y * 30.0; bool down = p.y < 0.05 || (p.y < 0.87 && p.z < -6.07); vec3 axis = normalize(vec3(h1 - 0.5, 0.35, h2 - 0.5)); mat3 m = down ? turn(vec3(1.0, 0.0, 0.0), 1.45) : turn(axis, t) * turn(vec3(0.0, 0.0, 1.0), sin(t * 0.7) * 0.8); vec3 q = m * vec3(position.x * size, position.y * size * 0.62, 0.0); vec3 nrm = m * vec3(0.0, 0.0, 1.0); vec3 eye = normalize(cameraPosition - p); float face = dot(nrm, eye); vec3 hv = normalize(eye + normalize(vec3(-0.35, 0.85, 0.4))); float flash = pow(abs(dot(nrm, hv)), 22.0);
            vC = (face > 0.0 ? vC : vC * 0.55) * (0.42 + 0.75 * abs(face)) + vec3(1.0, 0.92, 0.7) * flash * 1.6; mv = viewMatrix * vec4(p + q, 1.0);
          } else { if (kind.x < 1.5) { float tw = pow(0.5 + 0.5 * sin(uT * (5.0 + h1 * 7.0) + seed.y * 50.0), 3.0); vA *= 0.15 + tw; vC = mix(vC, vec3(1.0, 0.96, 0.85), 0.55) * 1.5; } mv.xy += position.xy * size * (kind.x > 1.5 ? 1.6 : 1.9); }
          vA *= uOn; gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying vec2 vP; varying vec3 vC; varying float vK, vA;
        void main() {
          if (vK < 0.5) { gl_FragColor = vec4(vC * vA, vA); }
          else { vec2 p = abs(vP); float r = length(vP); float star = max(0.0, 1.0 - pow(p.x, 0.55) - pow(p.y, 0.55)); float core = max(0.0, 1.0 - r * (vK > 1.5 ? 1.0 : 2.6)); float l = (vK > 1.5 ? core * core : star * 1.6 + core * core * 1.2) * vA; if (l < 0.01) discard; gl_FragColor = vec4(vC * l, l * 0.35); }
          #include <colorspace_fragment>
        }`,
    }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false; scene.add(this.mesh)
  }
  /** `spared`: cool silver and blue instead of crimson. */
  begin(spared: boolean): void { const u = this.mesh.material.uniforms; u.uT!.value = 0; (u.uA!.value as Color).set(spared ? '#ffe08a' : '#ffc23a'); (u.uB!.value as Color).set(spared ? '#e9f3ff' : '#d8232a'); (u.uC!.value as Color).set(spared ? '#6db8ff' : '#fff0c0'); this.want = 1; this.on = 1 }
  end(): void { this.want = 0 }
  thin(): void { this.mesh.geometry.instanceCount = Math.round(this.all * 0.5) }
  update(dt: number): void { const u = this.mesh.material.uniforms; u.uT!.value += dt; this.on += (this.want - this.on) * (1 - Math.exp(-dt * 6)); u.uOn!.value = this.on; this.mesh.visible = this.on > 0.02 }
}
