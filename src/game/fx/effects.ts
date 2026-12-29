import { Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, OctahedronGeometry, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, Euler, type Scene } from 'three'
import type { Mark } from '../sim/clash'
import { mood } from '../stage/models'
import { FloorRing, FloorTell } from './floorTell'
import { makeTeleRing, setTeleRing, TELE_ORANGE, TELE_RED } from './teleRing'

const hide = new Matrix4().makeScale(0, 0, 0)
interface Bit { on: boolean; p: Vector3; v: Vector3; spin: Vector3; turn: Euler; age: number; long: number; size: number; flat: number; g: number; drag: number; floor: number }
export type BitStyle = Partial<Pick<Bit, 'g' | 'drag' | 'floor' | 'flat' | 'long' | 'size'>> & { up?: number; speed?: number; spread?: number }

/** Sparks, chips, confetti, motes: one draw, never more than its pool. */
export class Bits {
  readonly mesh: InstancedMesh
  private readonly bits: Bit[]; private next = 0
  private readonly m = new Matrix4(); private readonly q = new Quaternion(); private readonly s = new Vector3(); private readonly c = new Color()
  /** 0..1: how much of a burst is drawn. */
  share = 1
  constructor(scene: Scene, n = 460) {
    this.mesh = new InstancedMesh(new OctahedronGeometry(1, 0), new MeshBasicMaterial({ toneMapped: false }), n)
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false
    this.bits = Array.from({ length: n }, (_, i) => { this.mesh.setMatrixAt(i, hide); this.mesh.setColorAt(i, this.c); return { on: false, p: new Vector3(), v: new Vector3(), spin: new Vector3(), turn: new Euler(), age: 0, long: 1, size: 0.05, flat: 1, g: 9, drag: 1, floor: 0 } })
    scene.add(this.mesh)
  }
  burst(n: number, x: number, y: number, z: number, colors: string[], hot: number, o: BitStyle = {}): void {
    for (let i = Math.ceil(n * this.share); i > 0; i--) {
      const at = this.next; this.next = (at + 1) % this.bits.length; const b = this.bits[at]!; const a = Math.random() * Math.PI * 2; const e = (Math.random() - 0.35) * Math.PI * (o.spread ?? 0.7); const v = (o.speed ?? 5) * (0.35 + Math.random() * 0.8)
      b.on = true; b.p.set(x, y, z); b.v.set(Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v + (o.up ?? 1.5), Math.sin(a) * Math.cos(e) * v); b.spin.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7); b.turn.set(a, e, 0)
      b.age = 0; b.long = (o.long ?? 0.6) * (0.6 + Math.random() * 0.7); b.size = (o.size ?? 0.05) * (0.6 + Math.random() * 0.8); b.flat = o.flat ?? 1; b.g = o.g ?? 12; b.drag = o.drag ?? 1.4; b.floor = o.floor ?? 0.04
      this.mesh.setColorAt(at, this.c.set(colors[Math.floor(Math.random() * colors.length)]!).multiplyScalar(hot))
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
  update(dt: number): void {
    this.bits.forEach((b, i) => {
      if (!b.on) return
      b.age += dt
      if (b.age >= b.long) { b.on = false; this.mesh.setMatrixAt(i, hide); return }
      b.v.y -= b.g * dt; b.v.multiplyScalar(Math.exp(-b.drag * dt)); b.p.addScaledVector(b.v, dt)
      if (b.p.y < b.floor) { b.p.y = b.floor; b.v.y *= -0.35; b.v.x *= 0.6; b.v.z *= 0.6 }
      b.turn.x += b.spin.x * dt; b.turn.y += b.spin.y * dt; b.turn.z += b.spin.z * dt
      const k = b.size * Math.min(1, (1 - b.age / b.long) * 2.5)
      this.mesh.setMatrixAt(i, this.m.compose(b.p, this.q.setFromEuler(b.turn), this.s.set(k, k * b.flat, k)))
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** Painted fire: three flat tones inside a dark edge, one draw for every flame in the hall. */
export class Flames {
  readonly mesh: InstancedMesh; private used = 0; private readonly m = new Matrix4(); private readonly look: InstancedBufferAttribute
  constructor(scene: Scene, readonly max = 110) {
    const g = new PlaneGeometry(1, 1).translate(0, 0.5, 0); this.look = new InstancedBufferAttribute(new Float32Array(max * 2), 2); this.look.setUsage(DynamicDrawUsage); g.setAttribute('look', this.look)
    this.mesh = new InstancedMesh(g, new ShaderMaterial({
      uniforms: { uTime: mood.uTime! }, transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: `attribute vec2 look; varying vec2 vP; varying vec2 vL; void main() { vP = vec2(uv.x * 2.0 - 1.0, uv.y); vL = look; vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec4 u = viewMatrix * vec4(0.0, 1.0, 0.0, 0.0); float s = length(instanceMatrix[0].xyz); float h = length(instanceMatrix[1].xyz); gl_Position = projectionMatrix * (c + vec4(position.x * s, 0.0, 0.0, 0.0) + u * position.y * h); }`,
      fragmentShader: `uniform float uTime; varying vec2 vP; varying vec2 vL;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
        float cover(float d) { float w = fwidth(d) * 0.75; return smoothstep(-w, w, d); }
        void main() {
          float t = uTime * 2.3 + vL.x; float y = vP.y; float x = vP.x + (noise(vec2(y * 2.4 - t * 1.5, vL.x)) - 0.5) * 0.85 * y;
          float body = 0.74 * pow(max(0.0, 1.0 - y), 0.62) * smoothstep(-0.12, 0.2, y) * (0.74 + 0.5 * noise(vec2(x * 2.2 + vL.x, y * 3.2 - t * 2.1)));
          float d = body - abs(x);
          float a = cover(d); float mid = cover(d - 0.10 - 0.16 * y); float hot = cover(d - 0.25 - 0.32 * y);
          vec3 c = mix(vec3(0.50, 0.07, 0.02), vec3(1.55, 0.42, 0.06), cover(d - 0.045)); c = mix(c, vec3(2.0, 0.92, 0.16), mid); c = mix(c, vec3(2.3, 1.75, 0.85), hot);
          a *= vL.y; if (a < 0.01) discard; gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    }), max)
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); scene.add(this.mesh)
  }
  begin(): void { this.used = 0 }
  add(x: number, y: number, z: number, w: number, h: number, show = 1, phase = this.used * 3.7): void { if (this.used >= this.max || show <= 0) return; const i = this.used++; this.m.makeScale(w, h, w).setPosition(x, y, z); this.mesh.setMatrixAt(i, this.m); this.look.setXY(i, phase, show) }
  end(): void { this.mesh.count = this.used; this.mesh.instanceMatrix.needsUpdate = true; this.look.needsUpdate = true }
}

/** The blade's path: a crescent of light with an ink edge, gone in a blink. */
class Slash {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>; private age = 9; private long = 0.2
  constructor() {
    this.mesh = new Mesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new ShaderMaterial({
      uniforms: { uK: { value: 0 }, uC: { value: new Color() }, uDir: { value: 1 }, uHalf: { value: 1.3 } }, transparent: true, depthWrite: false, side: 2, toneMapped: false,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uK, uDir, uHalf; uniform vec3 uC; varying vec2 vP; void main() {
        float r = length(vP); float a = atan(vP.x, vP.y) * uDir / uHalf; float run = mix(-1.0, 1.35, 1.0 - pow(1.0 - uK, 3.0)); float tail = clamp((run - a) / 1.5, 0.0, 1.0);
        float on = step(a, min(run, 1.0)) * step(-1.0, a); float w = 0.23 * (1.0 - tail) * (1.0 - a * a * 0.55) * (1.0 - uK * 0.75);
        float d = w - abs(r - 0.78 + w * 0.25); float px = fwidth(r); float body = smoothstep(-px, px, d) * on; float ink = smoothstep(-px, px, d + 0.028) * on;
        vec3 c = mix(vec3(0.05, 0.02, 0.01), mix(uC, vec3(1.7, 1.45, 0.95), smoothstep(w * 0.45, w, d) * (1.0 - tail)), body); float al = max(ink * 0.75, body) * (1.0 - uK * uK * uK); if (al < 0.01) discard; gl_FragColor = vec4(c, al);
        #include <colorspace_fragment>
      }`,
    }))
    this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6
  }
  go(x: number, y: number, z: number, yaw: number, size: number, dir: number, half: number, tilt: number, color: string, long: number): void { const u = this.mesh.material.uniforms; this.age = 0; this.long = long; (u.uC!.value as Color).set(color).multiplyScalar(1.5); u.uDir!.value = dir; u.uHalf!.value = half; this.mesh.position.set(x, y, z); this.mesh.rotation.set(0, yaw, tilt, 'YXZ'); this.mesh.scale.setScalar(size); this.mesh.visible = true }
  get done(): boolean { return this.age >= this.long }
  update(dt: number): void { this.age += dt; this.mesh.visible = !this.done; this.mesh.material.uniforms.uK!.value = Math.min(1, this.age / this.long) }
}

/** Every mark, ring and slash. All of it is built once, behind the loader. */
export class Effects {
  readonly root = new Group(); readonly bits: Bits; readonly flames: Flames
  readonly tell = makeTeleRing()
  private readonly tells = Array.from({ length: 12 }, () => ({ tell: new FloorTell(), id: 0, out: 0, k: 0 })); private readonly rings = Array.from({ length: 6 }, () => ({ ring: new FloorRing(), age: 9, long: 1, r: 1 })); private readonly slashes = Array.from({ length: 4 }, () => new Slash()); private slashAt = 0; private ringAt = 0; private time = 0
  constructor(scene: Scene) {
    this.bits = new Bits(scene); this.flames = new Flames(scene)
    for (const t of this.tells) this.root.add(t.tell.mesh); for (const r of this.rings) this.root.add(r.ring.mesh); for (const s of this.slashes) this.root.add(s.mesh)
    this.root.add(this.tell); scene.add(this.root)
  }
  slash(...a: Parameters<Slash['go']>): void { this.slashes[this.slashAt++ % 4]!.go(...a) }
  ring(x: number, y: number, z: number, r: number, long: number, color: string): void { const q = this.rings[this.ringAt++ % 6]!; q.age = 0; q.long = long; q.r = r; q.ring.look(color, false); q.ring.mesh.position.set(x, y + 0.08, z); q.ring.set(0.1, 0); q.ring.mesh.visible = true }
  /** Marks straight from the simulation: the shape drawn is the shape that hits. */
  marks(list: readonly (Mark & { safe?: boolean })[], dt: number, warmPatches: readonly { id: number; x: number; z: number; r: number; left: number; long: number }[]): void {
    this.time += dt
    const seen = new Set<number>()
    const slot = (id: number): (typeof this.tells)[number] | undefined => { const have = this.tells.find(t => t.id === id); if (have) return have; const free = this.tells.find(t => t.id === 0); if (free) { free.id = id; free.out = 0 } return free }
    for (const m of list) {
      const t = slot(m.id); if (!t) continue; seen.add(m.id); const s = m.shape
      if (t.out === 0 || s.form !== 'disc') { if (s.form === 'disc') t.tell.disc(s.r); else if (s.form === 'cone') t.tell.cone(s.r, s.half, 0, s.sweep); else if (s.form === 'fire') t.tell.cone(4.6, Math.PI + 1.2, s.from); else t.tell.lane(s.long, s.half); if (m.safe) t.tell.look('safe', new Color('#ffd45e')); else t.tell.look(m.block ? 'block' : 'danger', m.block ? TELE_ORANGE : TELE_RED) }
      t.out = 1; t.k = m.t / m.long; t.tell.mesh.position.set(m.x, 0.065 + (m.id % 7) * 0.003, m.z); t.tell.mesh.rotation.y = m.yaw; t.tell.set(t.k, this.time, Math.min(1, m.t / 0.1), m.safe)
    }
    for (const p of warmPatches) { const t = slot(-p.id); if (!t) continue; seen.add(-p.id); if (t.out === 0) { t.tell.disc(p.r).look('safe', new Color('#ffc44a')); t.tell.mesh.position.set(p.x, 0.062, p.z) } t.out = 1; t.tell.set(0, this.time, Math.min(1, p.left / 0.25), true) }
    for (const t of this.tells) if (t.id && !seen.has(t.id)) { t.out -= dt / 0.18; if (t.out <= 0) { t.id = 0; t.out = 0; t.tell.hide() } else t.tell.set(t.k, this.time, t.out, true) }
  }
  over(x: number, y: number, z: number, k: number, red: boolean, window01: number, size: number): void { this.tell.position.set(x, y, z); setTeleRing(this.tell, k, red, window01, size) }
  update(dt: number): void {
    this.bits.update(dt); for (const s of this.slashes) if (s.mesh.visible) s.update(dt)
    for (const r of this.rings) if (r.ring.mesh.visible) { r.age += dt; const k = Math.min(1, r.age / r.long); r.ring.set(0.2 + r.r * (1 - (1 - k) ** 3), k); r.ring.mesh.visible = k < 1 }
  }
}
