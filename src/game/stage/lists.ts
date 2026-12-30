import { BackSide, Color, Euler, Fog, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial, SphereGeometry, Vector3, type DirectionalLight, type HemisphereLight, type Object3D, type Scene } from 'three'
import type { Effects } from '../fx/effects'
import { AimMarks } from '../fx/aim'
import type { Bus, GameEvents } from '../sim/bus'
import { LISTS, type Court } from '../sim/data'
import type { Joust } from '../sim/joust'
import type { Actor, Cast } from './cast'
import { geometry, mood, paintMaterial, type ModelName } from './models'
import { Rider } from './rider'
import type { Rig, View } from './view'

const DUST = ['#c9a877', '#b08f62', '#dcc59a']; const TURF = ['#8a7044', '#6f7d3e']; const WOOD = ['#d9b47e', '#b98a54', '#f0dcae']; const GOLD = ['#ffd45e', '#ffb02e', '#fff0b0']
/** The middle of a rider's chest over the ground, in the rider's own metres; how high the hips stand on foot. */
const CHEST = 1.4; const STANDS = 0.49
/** Every lance is this long from the fist to its point, whoever carries it. */
const LANCE = 3.4; const MODELLED = 2.495
const soft = (k: number): number => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t) }

/** Something knocked loose: it flies, tumbles and comes to rest on the ground. */
interface Loose { on: boolean; p: Vector3; v: Vector3; q: Quaternion; axis: Vector3; spin: number; size: Vector3 }
const loose = (): Loose => ({ on: false, p: new Vector3(), v: new Vector3(), q: new Quaternion(), axis: new Vector3(1, 0, 0), spin: 0, size: new Vector3(1, 1, 1) })
const tumble = new Quaternion()
const fly = (l: Loose, dt: number, rest: number): void => { if (l.p.y <= rest && l.v.lengthSq() < 0.3) return; l.v.y -= 9.8 * dt; l.p.addScaledVector(l.v, dt); l.q.premultiply(tumble.setFromAxisAngle(l.axis, l.spin * dt)); if (l.p.y < rest) { l.p.y = rest; l.v.set(l.v.x * 0.45, l.v.y < -1.2 ? -l.v.y * 0.28 : 0, l.v.z * 0.45); l.spin *= 0.4; if (Math.abs(l.v.y) < 0.5) l.v.set(0, 0, 0) } }

/** One of the two on the track: horse, rider, lance, what is left of the lance, shield. */
class Jouster {
  readonly rider: Rider; readonly lance: Mesh; readonly stump: Mesh; readonly shield: Mesh; readonly horse: ReturnType<Cast['troupe']>; readonly row: number
  broke = false
  /** Out of the saddle: where the body flies. */
  fall: { t: number; long: number; y: number; vx: number; vy: number; vz: number; hit: boolean } | null = null
  private readonly flying = [loose(), loose()]
  constructor(readonly actor: Actor, who: string, cast: Cast, scene: Scene, readonly side: 1 | -1) {
    const s = actor.body.scale; this.rider = new Rider(actor.body, s); this.rider.long = LANCE / (MODELLED * s); this.row = cast.seat(); this.horse = cast.troupe(`horse-${who}` as ModelName, 1, 0.32); this.horse.rows.setX(0, this.row)
    const own = (n: string): Mesh => { const m = new Mesh(geometry(`${n}-${who}` as ModelName), paintMaterial({ rim: 0.3 })); m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m }
    this.lance = own('lance'); this.stump = own('stump'); this.shield = own('shield'); this.show(false)
  }
  show(on: boolean): void { this.horse.mesh.visible = this.shield.visible = on; this.lance.visible = on && !this.broke; this.stump.visible = on && this.broke }
  begin(z: number, v: number, phase: number): void {
    this.broke = false; this.fall = null; for (const f of this.flying) f.on = false; const st = this.rider.steed; st.x = this.side * LISTS.lane; st.y = 0; st.yaw = this.side > 0 ? Math.PI : 0; st.speed = v; st.shock = 0
    // It has been under way for a while: every hoof is where it would be by now.
    const n = 80; const d = v / 60; const dir = this.side > 0 ? -1 : 1; this.rider.snap(phase); st.z = z - dir * d * n; for (let i = 0; i < n; i++) { st.z += dir * d; st.update(1 / 60) } st.z = z; this.actor.body.gaze = 0.9
  }
  off(v: number): void {
    const b = this.actor.body; const s = b.scale; if (this.fall) return
    const y = this.rider.seat.y - STANDS * s; const x = this.rider.seat.x; const z = this.rider.seat.z; b.mount = null; b.x = x; b.z = z; b.y = y; b.play('fall', { at: 0.1, fade: 0.2, again: true }); const vy = 2.5; const long = (vy + Math.sqrt(vy * vy + 2 * 9.8 * y)) / 9.8
    this.fall = { t: 0, long, y, vx: this.side * 1.25, vy, vz: (this.side > 0 ? -1 : 1) * v * 0.1, hit: false }
    for (const [i, m] of [this.stump, this.shield].entries()) { const f = this.flying[i]!; f.on = true; m.matrix.decompose(f.p, f.q, f.size); f.v.set(this.side * (i ? -0.4 : 1.6), 3.4, this.fall.vz * 1.5 - (this.side > 0 ? -1.4 : 1.4) * (i + 0.3)); f.axis.set(0.8, this.side * 0.3, 0.5).normalize(); f.spin = 9 - i * 3 }
    this.broke = true
  }
  update(dt: number): void {
    const f = this.fall; const b = this.actor.body
    if (!f) { this.rider.update(dt); this.lance.matrix.copy(this.rider.lance); this.stump.matrix.copy(this.rider.lance); this.shield.matrix.copy(this.rider.guard) } else {
      this.rider.steed.update(dt); f.t += dt; const t = Math.min(f.t, f.long); b.y = Math.max(0, f.y + f.vy * t - 4.9 * t * t); if (f.t < f.long) { b.x += f.vx * dt; b.z += f.vz * dt } b.hold('fall', 0.1 + Math.min(1, f.t / f.long) * 1.25, 0.2); b.update(dt)
      for (const [i, m] of [this.stump, this.shield].entries()) { const q = this.flying[i]!; if (q.on) { fly(q, dt, 0.06); m.matrix.compose(q.p, q.q, q.size) } }
    }
    for (const m of [this.lance, this.stump, this.shield]) m.matrixWorldNeedsUpdate = true; this.lance.visible = !this.broke; this.stump.visible = this.broke
  }
  write(cast: Cast): void { cast.write(this.actor.row, this.actor.body); cast.put(this.row, this.rider.steed.m) }
}

const sky = (): Mesh => {
  const m = new Mesh(new SphereGeometry(90, 24, 14), new ShaderMaterial({ side: BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { uTime: mood.uTime! },
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform float uTime; varying vec3 vD; float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() { vec3 d = normalize(vD); float h = d.y; vec3 c = mix(vec3(0.98, 0.70, 0.36), vec3(0.62, 0.66, 0.62), smoothstep(0.0, 0.2, h)); c = mix(c, vec3(0.16, 0.33, 0.55), smoothstep(0.14, 0.75, h));
        vec2 q = vec2(atan(d.x, -d.z) * 3.4 + uTime * 0.006, h * 11.0); float n = noise(q) * 0.55 + noise(q * 2.1 + 7.0) * 0.3 + noise(q * 4.3) * 0.15; float body = smoothstep(0.54, 0.57, n) * smoothstep(0.02, 0.12, h) * (1.0 - smoothstep(0.42, 0.7, h)); float top = smoothstep(0.62, 0.65, n);
        c = mix(c, mix(vec3(0.93, 0.62, 0.42), vec3(1.0, 0.88, 0.68), top), body * 0.88); gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` }))
  m.frustumCulled = false; m.renderOrder = -10; return m
}

/** Where people sit: [height, distance from the barrier], as built in scripts/models/lists.ts. */
export const TIERS = [[0.62, 6.35, 15], [1.12, 7.3, 12], [1.62, 8.25, 6]] as const

/** The duel on horseback, outside the gate. Everything of it is one group beside the hall; only one of the two is ever drawn. */
export class Lists {
  on = false
  private readonly own: Object3D[] = []; private readonly folk: InstancedMesh[] = []; private ruler!: Jouster; private readonly foes = new Map<Court, Jouster>(); private readonly marks = new AimMarks(); private bits!: InstancedMesh; private readonly chips = Array.from({ length: 30 }, loose); private chip = 0
  private readonly fog = new Fog('#e8bd85', 34, 125); private readonly haze = new Color('#e8bd85'); private indoor: { fog: Scene['fog']; background: Scene['background'] } | null = null
  private met = false; private grade: Joust['grade'] = null; private leaves = 0; private spurred = 0; private cheer = 0.3; private readonly cam = { pos: new Vector3(), aim: new Vector3(), v: 0, fov: 54, cut: true }
  private readonly at = new Vector3(); private readonly to = new Vector3(); private joust!: Joust
  onHoof: (who: 'ruler' | 'champion', v: number) => void = () => {}
  constructor(private readonly scene: Scene, private readonly cast: Cast, private readonly view: View, private readonly rig: Rig, private readonly fx: () => Effects) {}

  *build(ruler: Actor, foes: ReadonlyMap<number, Actor & { name: string }>, low: boolean): Generator<void> {
    this.ruler = new Jouster(ruler, 'ruler', this.cast, this.scene, 1); this.hooves(this.ruler, 'ruler'); yield
    for (const [k, f] of foes) { const j = new Jouster(f, f.name, this.cast, this.scene, -1); this.hooves(j, 'champion'); this.foes.set(k as Court, j); yield }
    const ground = new Mesh(geometry('lists'), paintMaterial({ rim: 0.05, lists: true })); ground.receiveShadow = true; ground.castShadow = !low; ground.frustumCulled = false; this.own.push(ground, sky()); yield
    // Who came to see it: knights and townsfolk on one side, horned folk among them on the other.
    const kinds = ['folk-a', 'folk-b', 'folk-c', 'folk-d', 'folk-e', 'folk-f'] as const; const places: Matrix4[][] = kinds.map(() => []); let seed = 7; const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    for (const side of [-1, 1]) for (const [y, x, n] of TIERS) for (let i = 0; i < (low ? Math.ceil(n * 0.6) : n); i++) {
      const many = low ? Math.ceil(n * 0.6) : n; const z = 9.6 - ((i + 0.5 + (rnd() - 0.5) * 0.55) / many) * 25; const k = side < 0 ? Math.floor(rnd() * 4) : [1, 3, 4, 5, 2, 4][Math.floor(rnd() * 6)]!; const big = 1.28 + rnd() * 0.22
      places[k]!.push(new Matrix4().compose(new Vector3(side * (x - 0.05), y - 0.03, z), new Quaternion().setFromEuler(new Euler(0, side * -Math.PI / 2 + (rnd() - 0.5) * 0.5, 0)), new Vector3(big, big, big)))
    }
    kinds.forEach((k, i) => { const l = places[i]!; const m = new InstancedMesh(geometry(k), paintMaterial({ rim: 0.2, folk: true }), Math.max(1, l.length)); l.forEach((q, j) => m.setMatrixAt(j, q)); m.count = l.length; m.frustumCulled = false; this.folk.push(m); this.own.push(m) }); yield
    this.bits = new InstancedMesh(geometry('splinter'), paintMaterial({ rim: 0.3 }), this.chips.length); this.bits.frustumCulled = false; this.own.push(this.bits, this.marks.root)
    for (const o of this.own) { o.visible = false; this.scene.add(o) } yield
  }
  private hooves(j: Jouster, who: 'ruler' | 'champion'): void {
    j.rider.steed.onStep = (_, v) => { if (!this.on) return; this.onHoof(who, v); if (v < 2.5) return; const s = j.rider.steed; const back = j.side > 0 ? 1 : -1; this.fx().bits.burst(v > 6 ? 3 : 2, s.x + (Math.random() - 0.5) * 0.3, 0.08, s.z + back * (Math.random() - 0.2) * 0.8, Math.random() < 0.8 ? DUST : TURF, 0.8, { speed: 1.6, up: 1.7, size: v > 6 ? 0.075 : 0.05, long: 0.5, g: 7 }) }
  }
  /** Seen from the hall's side: everything outside put on or away. */
  open(on: boolean, court: Court): void {
    if (on === this.on) return; this.on = on; for (const o of this.own) o.visible = on; this.ruler.show(on); for (const [k, f] of this.foes) f.show(on && k === court)
    if (on) { this.indoor = { fog: this.scene.fog, background: this.scene.background }; this.scene.fog = this.fog; this.scene.background = this.haze } else { this.scene.fog = this.indoor!.fog; this.scene.background = this.indoor!.background; this.ruler.actor.body.mount = null; for (const f of this.foes.values()) f.actor.body.mount = null; this.marks.hide() }
    this.view.reach(on ? 130 : 70)
  }
  private get foe(): Jouster { return this.foes.get(this.joust.court)! }

  // ── what the rules report ──

  bind(bus: Bus, get: () => Joust | null, flash: (who: 'ruler' | 'champion', color: string, k: number) => void): void {
    const on = <K extends keyof GameEvents>(k: K, f: (e: GameEvents[K]) => void): void => { bus.on(k, e => { const j = get(); if (j) { this.joust = j; f(e) } }) }; const look = this.view.look
    on('charge', () => this.start())
    on('spur', () => { const s = this.ruler.rider.steed; this.spurred = 1; s.shock = 0.25; this.fx().bits.burst(12, s.x, 0.3, s.z + 0.8, DUST, 0.9, { speed: 3, up: 2.4, size: 0.09, long: 0.6 }); this.rig.jolt(0.07, 0.16) })
    on('thrust', e => {
      this.met = true; this.grade = e.grade; const foe = this.foe; const p = this.to.copy(this.point(this.joust.aim)); const R = this.ruler; if (R.fall) return
      if (e.grade === 'miss') { this.rig.jolt(0.06, 0.2); return }
      const full = e.grade !== 'glance'; if (full) this.shatter(R, p, e.grade === 'perfect' ? 11 : 8)
      this.fx().bits.burst(full ? 40 : 14, p.x, p.y, p.z, WOOD, 1.1, { speed: full ? 9 : 5, up: 2, size: 0.07, long: 0.7 }); this.fx().bits.burst(e.grade === 'perfect' ? 34 : 14, p.x, p.y, p.z, GOLD, 2.4, { speed: 8, long: 0.45 })
      foe.rider.struck(full ? 7.5 : 2.4, full ? 2 : 0.8, full ? -4 : -1.5); foe.rider.steed.shock = full ? 0.5 : 0.15; R.rider.struck(full ? 2.6 : 1, 0.6, 1.5); this.rig.jolt(e.grade === 'perfect' ? 0.42 : full ? 0.3 : 0.14, 0.3); this.rig.punch(e.grade === 'perfect' ? -3.4 : -2); look.flash.value = e.grade === 'perfect' ? 0.2 : full ? 0.12 : 0.05; flash('champion', '#ffdf9e', full ? 0.6 : 0.3); this.cheer = full ? 1 : 0.6
    })
    on('parried', e => { const p = this.to.setFromMatrixPosition(this.ruler.shield.matrix); this.shatter(this.foe, p, 9); this.fx().bits.burst(e.perfect ? 46 : 30, p.x, p.y, p.z - 0.2, GOLD, 2.6, { speed: 9, long: 0.5 }); this.foe.rider.struck(3.4, 1.4, -2); this.ruler.rider.struck(1.6, 0.4, 1); this.rig.jolt(0.26, 0.22); look.flash.value = Math.max(look.flash.value, e.perfect ? 0.2 : 0.12); flash('ruler', '#ffe28a', 0.7); this.cheer = 1 })
    on('hurt', () => { const b = this.ruler.rider; const p = this.to.copy(b.seat).setY(CHEST * b.scale); this.shatter(this.foe, p, 9); this.fx().bits.burst(18, p.x, p.y, p.z, ['#c22f2f', '#ff5b3a'], 1.4, { speed: 5 }); b.struck(7, 1.8, 3); b.steed.shock = 0.4; this.rig.jolt(0.42, 0.32); look.red.value = 1; look.grey.value = Math.max(look.grey.value, 0.45); flash('ruler', '#ff4a34', 0.9) })
    on('broken', () => { this.foe.off(this.joust.champion.v); this.rig.jolt(0.45, 0.45); look.flash.value = 0.3; this.cheer = 1.4 })
    on('down', () => { this.ruler.off(this.joust.ruler.v); this.rig.jolt(0.5, 0.5); look.red.value = 1.3; look.grey.value = 0.9 })
    on('horn', () => { const s = this.foe.rider.steed; s.shock = 0.7; this.foe.rider.struck(2, 1.5, 2); this.rig.jolt(0.3, 0.4); for (const [i, c] of ['#ffe7ab', '#ffc44a'].entries()) this.fx().ring(this.ruler.rider.steed.x, 0.02 + i * 0.01, this.ruler.rider.steed.z, 5.5 - i * 1.4, 0.6 + i * 0.12, c) })
    on('phial', () => { const s = this.foe.rider.steed; s.shock = 1; this.foe.rider.struck(3, 2, 2); this.fx().bits.burst(46, s.x, 0.6, s.z + 1, ['#ff8c24', '#ffd45e', '#ff5522'], 2.4, { up: 5 }); this.rig.jolt(0.2, 0.3) })
  }
  /** The lance bursts: its front half goes in splinters. */
  private shatter(j: Jouster, at: Vector3, n: number): void {
    if (j.broke) return; j.broke = true; const way = j.rider.way
    for (let i = 0; i < n; i++) { const c = this.chips[this.chip++ % this.chips.length]!; c.on = true; c.p.copy(at).addScaledVector(way, -Math.random() * 1.7); c.v.copy(way).multiplyScalar(1.5 + Math.random() * 2).add(this.at.set((Math.random() - 0.5) * 5, 1.5 + Math.random() * 4.5, (Math.random() - 0.5) * 3)); c.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); c.spin = 8 + Math.random() * 16; c.q.setFromUnitVectors(this.at.set(0, 0, 1), way); const k = 1 + Math.random() * 1.6; c.size.set(k * 1.3, k * 1.3, k) }
  }
  private start(): void {
    const j = this.joust; const r = j.ruler; const c = j.champion; this.met = false; this.grade = null; this.leaves = 0; this.spurred = 0; this.cam.cut = true; for (const q of this.chips) q.on = false; this.marks.hide()
    this.ruler.begin(r.z, r.v, 0.12); this.foe.begin(c.z, c.v, 0.55); if (c.state === 'dazed') this.foe.rider.struck(1.5, 1.2, 1)
    for (const q of [this.ruler, this.foe]) { q.rider.couch = 0; q.rider.shield = q.rider.lean = q.rider.brace = 0 }
  }

  /** Metres on the opponent for one CSS pixel of a finger: as the point moves on the screen now, not slower than when the lances meet, nor wild while he is far. */
  get grip(): number { const p = 2 / this.view.height; const now = Math.abs(this.under(0, p).y - this.under(0, 0).y); return Math.min(this.pixel * 2.4, Math.max(this.pixel * 1.3, now)) }
  /** Metres on the opponent that one CSS pixel means when the lances meet. */
  get pixel(): number { return (2 * Math.tan((this.cam.fov * Math.PI) / 360) * (LISTS.reach + this.back)) / this.view.height }
  /** What a place of the screen (−1..1) means on the opponent. */
  under(x: number, y: number): { x: number; y: number } { const p = this.chest().clone(); const f = this.zoom(p); const far = p.clone().project(this.view.camera); const w = new Vector3(x, y, far.z).unproject(this.view.camera); return { x: (w.x - p.x) / f, y: (w.y - p.y) / f } }
  /** The place on the opponent that these metres mean, as seen from the camera: the same on the screen however far off he is. */
  private point(o: { x: number; y: number }): Vector3 { const chest = this.chest(); const f = this.zoom(chest); return chest.set(chest.x + o.x * f, chest.y + o.y * f, chest.z) }
  private chest(): Vector3 { return this.at.set(-LISTS.lane, CHEST * this.foe.rider.scale - (this.foe.rider.scale - 1.6) * 0.5, this.joust.champion.z + 0.3) }
  private zoom(p: Vector3): number { return Math.max(1, this.cam.pos.distanceTo(p) / (LISTS.reach + this.back)) }
  private get tall(): boolean { return this.view.height > this.view.width }
  private get back(): number { return this.tall ? 5.9 : 4.6 }

  // ── one picture ──

  update(dt: number, joust: Joust, sun: DirectionalLight, hemi: HemisphereLight, glass: DirectionalLight, late: boolean): void {
    this.joust = joust; const j = joust; const r = j.ruler; const c = j.champion; const slow = j.until < 0 ? j.hold : 1; const live = dt * slow; const R = this.ruler; const F = this.foe; const dazed = c.state === 'dazed'
    if (this.met) this.leaves += dt
    this.camera(dt, live, late)
    // ── the ruler ──
    const a = R.rider; a.steed.z = r.z; a.steed.speed = r.v; const near = 1 - Math.max(0, j.until) / (j.pass ? 1.9 : 1.6); const gone = soft(this.leaves / 0.4)
    a.couch = r.state === 'hurt' || this.met ? 1 - gone * 0.8 : soft(near); a.brace = this.met ? 0 : soft(1 - j.until / 0.7); a.lean = r.state === 'lean' && r.t < LISTS.lean ? 1 : 0; a.shield = r.state === 'parry' ? 1 : 0.12
    const mark = this.point(j.aim); if (!this.met) a.goal.copy(this.chest()).add(this.to.set(j.aim.x, j.aim.y, 0)).setZ(Math.max(mark.z, r.z - LISTS.reach)); else a.goal.lerp(this.to.set(0.7, 2.6, r.z - 4.5), 1 - Math.exp(-live * 26 - dt * 2.5)); R.actor.body.look.set(-LISTS.lane, F.fall ? 1 : 2, this.met ? r.z - 6 : c.z)
    // ── the challenger ──
    const b = F.rider; const spear = j.tell; b.steed.z = c.z; b.steed.speed = c.v; const aims = !dazed && !(this.met && c.state === 'ride' && !F.broke)
    b.couch = this.met ? 1 - gone * 0.8 : dazed ? 0 : soft(near); b.brace = this.met ? 0 : soft(1 - j.until / 0.7); b.shield = dazed ? 0 : this.met ? 0.3 : 0.35 + 0.3 * soft(near); b.lean = 0; void aims
    if (!this.met) b.goal.set(LISTS.lane - 0.22, (spear && !spear.block ? 1.62 : 1.34) * a.scale, Math.min(r.z - 0.2, c.z + LISTS.reach)); else b.goal.lerp(this.to.set(-0.7, 2.8, c.z + 4.5), 1 - Math.exp(-live * 26 - dt * 2.5)); F.actor.body.look.set(LISTS.lane, 2, this.met ? c.z + 6 : r.z)
    if (dazed && !this.met) b.struck(Math.sin(j.time * 4) * 2.4 * dt, Math.cos(j.time * 3.1) * 3 * dt, 0)
    for (const q of [R, F]) { const was = q.fall?.hit; q.update(live); if (q.fall && !was && q.fall.t > q.fall.long) { q.fall.hit = true; const o = q.actor.body; this.fx().bits.burst(40, o.x, 0.15, o.z, DUST, 0.9, { speed: 5, up: 3, size: 0.12, long: 0.8 }); this.fx().ring(o.x, 0.01, o.z, 2.4, 0.5, '#e8d3ac'); this.rig.jolt(0.3, 0.3) } q.write(this.cast) }
    this.scrap(live)
    // ── the marks: the opening, the point of the lance, his lance's tell over his head ──
    const inside = j.inside; const o = this.point(j.opening).clone(); const f = this.zoom(this.chest()); const pt = this.point(j.aim).clone(); const shown = !this.met && r.state !== 'down' && j.into > 0.12
    this.marks.set(dt, o, j.opening.r * f, LISTS.perfect / LISTS.good, pt, 0.1 * f, inside, Math.max(0, 1 - j.until / 1.1), shown)
    if (spear && !this.met) { const top = this.point({ x: 0.1, y: 1.12 }); this.fx().over(top.x, top.y, top.z, spear.t / spear.long, !spear.block, Math.min(0.5, (j.parryWindow * 0.75) / spear.long), 0.86 * f) } else this.fx().tell.visible = false
    // ── the crowd and the light of a late afternoon ──
    const calm = 0.22 + 0.3 * soft(1 - Math.abs(j.until) / 1.2); this.cheer += (calm - this.cheer) * (1 - Math.exp(-dt * (this.cheer > calm ? 0.9 : 3))); mood.uCheer!.value = this.cheer
    const z = Math.round((r.z - 4) / 1.5) * 1.5; sun.position.set(7.5, 11, z + 8.5); sun.target.position.set(0, 0, z); sun.target.updateMatrixWorld(); sun.color.set('#ffd9a0'); sun.intensity = 3.1; hemi.color.set('#dfe6f2'); hemi.intensity = 1.55; glass.intensity = 0.5
  }
  private scrap(dt: number): void { const m = new Matrix4(); this.chips.forEach((q, i) => { if (q.on) { fly(q, dt, 0.03); m.compose(q.p, q.q, q.size) } else m.makeScale(0, 0, 0); this.bits.setMatrixAt(i, m) }); this.bits.instanceMatrix.needsUpdate = true }

  /** From behind the ruler's left shoulder, over the barrier: the ruler, the lance and whoever comes down the other side, also on an upright phone. When the lances have met it stays back and watches. */
  private camera(dt: number, live: number, late: boolean): void {
    const j = this.joust; const r = j.ruler; const c = this.cam; const tall = this.tall; const run = Math.min(1, r.v / 9); const come = j.pass === 0 ? 1 - soft(j.into / 1.5) : (1 - soft(j.into / 0.7)) * 0.35
    const want = this.to.set(tall ? 0.34 : 0.3, (tall ? 3.55 : 3.15) + come * 1.3 - run * 0.12, r.z + this.back + come * 4.2)
    if (!this.met) { c.pos.copy(want); c.v = r.v } else { c.v *= Math.exp(-live * 5); c.pos.z -= c.v * live * 0.75; c.pos.y += (3.5 - c.pos.y) * (1 - Math.exp(-dt * 2)) }
    const foe = this.foe; const see = this.met && foe.fall ? this.to.set(-0.35, 1.3, foe.actor.body.z) : this.met ? this.to.set(0.2, 1.8, r.z - 3.2) : this.to.set(tall ? 0.1 : -0.1, tall ? 1.75 : 2.35, r.z - 5.5)
    if (this.met) c.aim.lerp(see, 1 - Math.exp(-dt * 4.5)); else c.aim.copy(see)
    this.spurred *= Math.exp(-dt * 2.5); const fov = (tall ? 55 : 44) + run * 5 + this.spurred * 4; c.fov = c.cut ? fov : c.fov + (fov - c.fov) * (1 - Math.exp(-dt * 6)); c.cut = false
    this.rig.ride(this.view.camera, this.view, c.pos, c.aim, c.fov, tall ? -0.015 : 0, dt, (late ? 0.03 : 0) + run * 0.018)
  }
}
