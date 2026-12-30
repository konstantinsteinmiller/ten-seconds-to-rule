import { Color, DirectionalLight, DynamicDrawUsage, Fog, HemisphereLight, InstancedMesh, Matrix4, Mesh, Object3D, PCFShadowMap, PointLight, Quaternion, Scene, Vector3, Euler, BufferAttribute, type Bone, type BufferGeometry } from 'three'
import { Effects } from '../fx/effects'
import type { Bus, Phase } from '../sim/bus'
import type { Clash } from '../sim/clash'
import { CUTS, ARENA, BEATS, BEAT_PERFECT, FIRE_FROM, SHAPES, type Court } from '../sim/data'
import type { Reign } from '../sim/reign'
import { Glory } from '../fx/glory'
import type { Mark } from '../sim/clash'
import { LAND, type Falling } from '../sim/trial'
import { BESIDE, ChampionAct, Court16, Room, HOME, ROWS, ROWS_TALL, RulerAct, type Member } from './acting'
import { type Shades, Cast, type Actor } from './cast'
import { geometry, makeHall, makeWindow, seated, mood, paintMaterial, type ModelName } from './models'
import { Body, type ClipName, long } from './motion'
import { SCALES, ScalesAct } from './scales'
import { Lists } from './lists'
import { Rig, type Shot, type View } from './view'

const TOP = 0.84
/** Height of the floor along the carpet. */
const ground = (x: number, z: number): number => z > -5.07 || Math.abs(x) > 4.3 ? 0 : z > -5.57 ? 0.28 : z > -6.07 ? 0.56 : TOP
/** Seated: the hips on the cushion, the knees over its edge, the soles on the throne's step. */
const SEAT = { x: 0, y: 1.045, z: -8.49 }
const CHAIR = { hips: new Vector3(0, 1.55, -8.49), ankles: [new Vector3(0.2, 1.185, -8.17), new Vector3(-0.2, 1.185, -8.17)] } as const
/** The sword against the throne's back post: where its grip is, which way it points. */
const LEANS = { at: new Vector3(-1.03, 2.3, -8.92), way: new Vector3(-0.13, -0.9, 0.36) }
const CHAMPIONS = { 1: { name: 'vance', scale: 1.62 }, 2: { name: 'gorgoroth', scale: 1.9 }, 3: { name: 'regent', scale: 1.74 } } as const
const BRAZIERS: [number, number][] = [[-5.5, -4.7], [5.5, -4.7], [-6, 5.4], [6, 5.4]]
const GOLD = ['#ffd45e', '#ffb02e', '#fff0b0']; const STONE = ['#8d8279', '#6d635c', '#a59a90']
const SHADOW = ['#a88bff', '#6d4bd8', '#2a1458', '#e6dbff']

export class Stage {
  readonly scene = new Scene(); readonly rig = new Rig(); fx!: Effects
  /** Presses still held in the hand of the coach: which champion is on, who cheers. */
  private cast!: Cast; private ruler!: Actor; private act!: RulerAct; private readonly champs = new Map<number, Actor & { act: ChampionAct }>(); readonly court = new Court16(); private readonly room = new Room(); private lap!: BufferAttribute; private lapless!: BufferAttribute; private crowd: { near: ReturnType<Cast['troupe']>; far: ReturnType<Cast['troupe']>; folk: Member[] }[] = []; private nearMost = 3
  private hallBones!: Record<string, Bone>; private chest: Mesh[] = []; private coins!: InstancedMesh; private fruit!: InstancedMesh; private rubble: { g: Bone; on: boolean; y: number; v: number; court: number }[] = []
  private readonly fires: PointLight[] = []; private readonly hemi = new HemisphereLight('#ffe2bd', '#453446', 1.5); private readonly sun = new DirectionalLight('#ffe2b4', 2.3); private readonly glass = new DirectionalLight('#86aef2', 1.1)
  private t = 0; private phaseT = 0; private phase: Phase = 'P0_DECREE'; private cut = true; private lidOpen = 0; private lidV = 0; private blaze = 0; private slowed = 0; private strikeT = 9; private strikeMercy = false; private motes = 0; private seated = true; private point = 0; private throwT = 0; private wipeIn = 0; private sweepSide = 1; private shot = -1; private hopes = 0
  private scales!: ScalesAct
  private glory!: Glory; private readonly air = new Map<number, { q: { on: boolean; p: Vector3; v: Vector3; spin: number; turn: number }; from: Vector3; f: Falling }>(); private traitor = -1; private pretence: 'kneel' | 'clap' | 'cheer' = 'kneel'
  private upright = false; private hunt = 0; private trail = 0
  /** In the search for traitors: who is looked at. */
  aimed = -1
  private readonly thrown: { on: boolean; p: Vector3; v: Vector3; spin: number; turn: number; call: number }[] = []
  onStep: (who: 'ruler' | 'champion', speed: number) => void = () => {}
  onSplat: () => void = () => {}
  /** The duel on horseback, outside the gate. */
  lists!: Lists; private readonly indoors: Object3D[] = []

  constructor(readonly view: View, private readonly get: () => Reign) {}

  /** Built in slices so the loader keeps moving. */
  *build(): Generator<void> {
    const s = this.scene; const low = this.view.tier === 'low'
    s.background = new Color('#130d0f'); s.fog = new Fog('#1c1216', 17, 42)
    this.sun.position.set(-6, 12, 9); this.sun.target.position.set(0, 0, -1); this.sun.castShadow = true
    const c = this.sun.shadow; c.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); c.camera.left = -10; c.camera.right = 10; c.camera.top = 11; c.camera.bottom = -9; c.camera.near = 2; c.camera.far = 32; c.bias = -0.0006; c.normalBias = 0.035; c.radius = 2.5
    this.view.renderer.shadowMap.type = PCFShadowMap
    this.glass.position.set(1.5, 8, -12); this.glass.target.position.set(0, 0, 0)
    s.add(this.hemi, this.sun, this.sun.target, this.glass, this.glass.target)
    for (const [x, z] of low ? BRAZIERS.slice(0, 2) : BRAZIERS) { const l = new PointLight('#ff9238', 34, 13, 1.7); l.position.set(x * 0.93, 2.3, z); this.fires.push(l); s.add(l) }
    yield
    const hall = makeHall(); this.hallBones = hall.bones; s.add(hall.mesh); this.indoors.push(hall.mesh); const glass = makeWindow(this.view.renderer.capabilities.getMaxAnisotropy()); if (glass) { s.add(glass); this.indoors.push(glass) }
    // The chest and its lid as they are up close; the hall holds a plain twin of both for far cameras.
    this.chest = (['chest', 'chest-lid'] as const).map((n, i) => { const m = new Mesh(geometry(n), paintMaterial({ rim: 0.22 })); const at = hall.bones[i ? 'lid' : 'chest']!; m.position.copy(at.position); m.rotation.y = at.rotation.y; m.castShadow = m.receiveShadow = true; s.add(m); this.indoors.push(m); return m })
    const many = (name: ModelName, list: Matrix4[], o: Parameters<typeof paintMaterial>[0] = {}): InstancedMesh => { const m = new InstancedMesh(geometry(name), paintMaterial(o), list.length); list.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; s.add(m); return m }
    const place = (x: number, y: number, z: number, ry = 0, k = 1): Matrix4 => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(0, ry, 0)), new Vector3(k, k, k))
    yield
    this.cast = new Cast(s, 28); this.ruler = this.cast.solo('ruler', 1.5, true); this.shades = this.cast.shades('ruler', 4); this.act = new RulerAct(this.ruler.body); this.lapless = this.ruler.mesh.geometry.getAttribute('position') as BufferAttribute; this.lap = seated('ruler')
    for (const [k, v] of Object.entries(CHAMPIONS)) { const f = this.cast.solo(v.name, v.scale, v.name === 'regent'); f.mesh.visible = false; const c = Number(k) as 1 | 2 | 3; this.champs.set(c, { ...f, act: new ChampionAct(f.body, c) }); yield }
    this.lists = new Lists(s, this.cast, this.view, this.rig, () => this.fx); yield* this.lists.build(this.ruler, new Map([...this.champs].map(([k, f]) => [k, { ...f, name: CHAMPIONS[k as 1 | 2 | 3].name }])), low)
    this.scales = new ScalesAct(s); yield
    this.glory = new Glory(s, low); yield* this.seatCrowd(low)
    for (let i = 0; i < 6; i++) { const g = hall.bones[`r${i}`]!; g.scale.setScalar(0); this.rubble.push({ g, on: false, y: 0, v: 0, court: i < 3 ? 2 : 3 }) }
    this.coins = many('coin', Array.from({ length: 60 }, () => place(0, -5, 0)), { glow: 0.3 }); this.fruit = many('tomato', Array.from({ length: 14 }, () => place(0, -5, 0)))
    for (const m of [this.coins, this.fruit]) m.instanceMatrix.setUsage(DynamicDrawUsage)
    for (let i = 0; i < 74; i++) this.thrown.push({ on: false, p: new Vector3(0, -5, 0), v: new Vector3(), spin: 0, turn: 0, call: -1 })
    this.fx = new Effects(s); if (low) this.fx.bits.share = 0.5
    yield
  }

  /** The court: knights on the left, fiends on the right, everybody with a mind of their own. The nearest few are drawn in full, the others from a thinner cut of the same sculpt. */
  private *seatCrowd(low: boolean): Generator<void> {
    this.nearMost = low ? 1 : 3; const n = low ? 5 : 7
    for (const [name, side, size] of [['knight', -1, 1.42], ['fiend', 1, 1.5]] as const) {
      const folk: Member[] = []; const near = this.cast.troupe(name, this.nearMost); const far = this.cast.troupe(`${name}-far` as ModelName, n)
      HOME.slice(0, n).forEach(([x, z], i) => { const b = new Body(size * (0.96 + ((i * 7) % 5) * 0.02), name === 'knight'); b.x = x * side; b.z = z + (side > 0 ? 0.12 : 0); const home = Math.atan2(-b.x, -0.6 - b.z); b.yaw = home; const m: Member = { body: b, side, home, at: [b.x, b.z], left: 0, seed: ((i * 37 + (side > 0 ? 11 : 0)) % 17) / 17, row: this.cast.seat(), temper: ((i * 53 + (side > 0 ? 29 : 0)) % 31) / 31, burst: 0, threw: true }; folk.push(m); this.court.add(m) })
      this.crowd.push({ near, far, folk }); this.indoors.push(near.mesh, far.mesh); yield
    }
    this.court.cut()
    this.court.onThrow = from => { const q = this.thrown[60 + (this.hopes++ % 14)]!; const to = new Vector3((Math.random() - 0.5) * 1.5, 1.9 + Math.random() * 1.2, -8.2); const T = 0.95; q.on = true; q.p.copy(from); q.v.subVectors(to, from).divideScalar(T); q.v.y += 0.5 * 9.8 * T; q.spin = 8; q.call = -1 }
  }

  /** Every shader is built behind the loader, one thing at a time, also for what is not on stage yet. */
  async warm(rest: () => Promise<void>, bar: (k: number) => void): Promise<void> {
    const hidden: Object3D[] = []; this.scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true } })
    const r = this.view.renderer; const list = [...this.scene.children]; const jobs: Promise<unknown>[] = []
    for (const [i, o] of list.entries()) { this.view.aim(); jobs.push(r.compileAsync(o, this.view.camera, this.scene)); bar((i / list.length) * 0.7); await rest() }
    await Promise.all(jobs); bar(0.85); await rest()
    // One picture with everything in it: the last uploads happen here and not in the first fight.
    this.update(0.016, false); const culled: Object3D[] = []
    this.scene.traverse(o => { if (!o.visible) { if (!hidden.includes(o)) hidden.push(o); o.visible = true } if (o.frustumCulled) { culled.push(o); o.frustumCulled = false } })
    this.view.draw(this.scene); await rest()
    for (const o of hidden) o.visible = false
    for (const o of culled) o.frustumCulled = true
    this.update(0.016)
  }

  // ── what the rules report ──

  bind(bus: Bus): void {
    const fx = (): Effects => this.fx; const r = (): Reign => this.get(); const jolt = (a: number, b: number): void => this.rig.jolt(a, b); const flash = this.view.look
    // On horseback the lists show what happens (lists.ts); the hall's own effects are for the sword.
    const afoot: Bus['on'] = (k, f) => bus.on(k, e => { if (!r().joust) f(e) }); this.lists.bind(bus, () => r().joust, (who, c, k) => this.flash(who === 'ruler' ? this.ruler : this.champ, c, k))
    bus.on('phase', e => {
      this.phase = e.phase; this.phaseT = 0; this.cut = true; this.point = 0; this.strikeT = 9
      if (e.phase === 'P0_DECREE') { this.blaze = 0; this.wipeIn = 1; for (const q of this.rubble) { q.on = q.court <= e.court && e.court > 1; q.y = 0; q.g.position.y = 0; q.g.scale.setScalar(q.on ? 1 : 0) } }
      if (e.phase !== 'P5_CORONATION') this.glory.end()
      this.air.clear(); for (const q of this.thrown) { q.on = false; q.p.y = -5 }
      this.court.orders = null; if (e.phase === 'P5_CORONATION') { const n = this.court.folk.length / 2; this.court.stand([...BESIDE.slice(0, n).map(([x, z]): [number, number] => [-x, z]), ...BESIDE.slice(0, n)], [0, -4.6]) } else this.court.stand(null, 0)
      if (e.phase === 'P1_SATCHEL') { this.lidOpen = 0.02; this.lidV = 7 }
      if (e.phase === 'P2_CLASH' && r().joust) flash.flash.value = 0.3; else if (e.phase === 'P2_CLASH') { flash.flash.value = 0.25; fx().bits.burst(26, 0, 0.2, 2.4, STONE, 0.8, { speed: 5, size: 0.07 }) }
      if (e.phase === 'P3_VERDICT') this.scales.begin()
      if (e.phase === 'P3_VERDICT') { jolt(0.45, 0.6); this.crack() }
    })
    bus.on('trial', e => { this.traitor = -1; this.aimed = -1; this.upright = this.view.height > this.view.width; if (e.id === 'traitors') { this.court.stand(this.upright ? ROWS_TALL : ROWS, Math.PI); this.court.orders = i => this.order(i) } })
    bus.on('toss', e => { const pool = e.kind === 'coin' ? this.thrown.slice(0, 60) : this.thrown.slice(60); const q = pool.find(p => !p.on); const f = this.get().trial?.things.find(t => t.id === e.id); if (!q || !f) return; q.on = true; this.air.set(e.id, { q, f, from: this.court.throwFrom(e.side, e.x, e.z, new Vector3()) }) })
    const land = (id: number): void => { const a = this.air.get(id); if (a) { a.q.on = false; a.q.p.y = -5; this.air.delete(id) } }
    bus.on('caught', e => { land(e.id); fx().bits.burst(16, e.x, 0.7, e.z, GOLD, 2.4, { up: 4.5, speed: 3 }); fx().ring(e.x, 0.02, e.z, 1.3, 0.3, '#ffd45e') })
    bus.on('lost', e => land(e.id))
    bus.on('splat', e => { land(e.id); fx().bits.burst(e.hit ? 30 : 18, e.x, e.hit ? 1.2 : 0.15, e.z, ['#c8362c', '#e8553c', '#ffb09a'], 1.1, { speed: 4.5, size: 0.075 }); if (e.hit) { jolt(0.3, 0.25); flash.red.value = 0.7; this.flash(this.ruler, '#ff4a34', 0.8) } this.onSplat() })
    bus.on('round', e => { this.traitor = e.who; this.pretence = e.play; this.aimed = -1; for (const m of this.court.folk) { m.burst = 0; m.left = Math.random() * 0.3 } })
    bus.on('accuse', e => { const m = this.court.folk[e.who]; if (!m) return; const b = m.body; if (e.right) { fx().ring(b.x, 0.02, b.z, 2.2, 0.5, '#ff5b3a'); fx().bits.burst(34, b.x, 1.4, b.z, GOLD, 2.2, { speed: 6 }); jolt(0.26, 0.25); flash.flash.value = 0.12; b.play('reel', { again: true, at: 0.05, fade: 0.08 }); m.burst = 1.6 } else { jolt(0.08, 0.16); b.play('laugh1', { fade: 0.2 }); m.burst = 0.9 } })
    bus.on('knife', e => { const b = this.court.folk[e.who]?.body; if (!b) return; b.play('throw', { again: true, at: 0.3, fade: 0.1 }); this.court.folk[e.who]!.burst = 1; fx().bits.burst(26, 0, 1.9, -6.6, ['#cfe0ef', '#ff5b3a'], 1.8, { speed: 6 }); flash.red.value = 0.8; jolt(0.3, 0.25) })
    bus.on('petition', e => { this.point = 1; const good = e.stamp; fx().bits.burst(e.right ? 22 : 8, 0.7, 2.4, -7.6, good ? GOLD : ['#ff8c24', '#ffd45e', '#ff5522'], 2.2, { up: 3, speed: 3 }); jolt(e.right ? 0.12 : 0.24, 0.14); if (!e.right) flash.red.value = 0.5 })
    bus.on('heave', e => { const p = this.scales.pan(e.side > 0 ? 1 : 0, TO); this.scales.heave(e.id, this.court.throwFrom(e.side, p.x, p.z, new Vector3())) })
    bus.on('weigh', e => { const i = e.side > 0 ? 1 : 0; const p = this.scales.pan(i, TO); this.scales.knock(i, (Math.random() < 0.5 ? -1 : 1) * 1.6); fx().bits.burst(16, p.x, p.y + 0.15, p.z, e.side > 0 ? ['#aeb6cc', '#ff8c5a'] : GOLD, 1.8, { speed: 4.5, up: 2.5 }); jolt(0.08 + e.mass * 0.14, 0.18); this.court.burst('cheer', e.side, 0.4) })
    bus.on('clank', e => { const p = this.scales.pan(e.side > 0 ? 1 : 0, TO); fx().bits.burst(10, p.x, p.y, p.z, ['#fff0b0', '#ff9a3c'], 2, { speed: 4 }); jolt(0.16, 0.18) })
    bus.on('pip', e => { fx().bits.burst(e.full ? 70 : 10, SCALES.x, 3.1, SCALES.z, GOLD, 2.6, { speed: e.full ? 7 : 3.4, up: e.full ? 5 : 2.4, long: e.full ? 1.3 : 0.6 }); if (e.full) { flash.flash.value = 0.22; fx().ring(SCALES.x, 0.02, SCALES.z, 4.2, 0.7, '#ffd45e'); jolt(0.2, 0.3); this.court.burst('cheer', 0, 0.8) } })
    bus.on('zero', () => { flash.flash.value = 0.3; jolt(0.45, 0.35); fx().ring(0, 0, 0, 5.4, 0.55, '#d8c7a6') })
    bus.on('pick', () => { this.point = 1; jolt(0.05, 0.12) })
    bus.on('seal', () => { this.point = 1; jolt(0.3, 0.3); fx().bits.burst(24, 0, 2.6, -8.1, GOLD, 1.8, { speed: 4 }) })
    bus.on('relic', e => { if (e.on) fx().bits.burst(12, 2.45, 1.7, -7.5, GOLD, 1.8, { speed: 2.6, up: 2.4 }) })
    afoot('swing', e => { const q = r().clash!.ruler; fx().slash(q.x, e.combo === 2 ? 1.25 : 1.0, q.z, q.yaw, e.combo === 2 ? 2.9 : 2.5, e.combo === 1 ? -1 : 1, e.combo === 2 ? 0.75 : 1.35, e.combo === 2 ? 1.1 : e.combo === 1 ? -0.16 : 0.2, '#ffb43a', 0.24) })
    afoot('hit', e => { const q = r().clash!.ruler; const x = (e.x * 2 + q.x) / 3; const z = (e.z * 2 + q.z) / 3; fx().bits.burst(e.heavy ? 26 : 14, x, 1.15, z, ['#ffcf5a', '#ff9a2e', '#fff3c4'], 2.2, { speed: e.heavy ? 8 : 6 }); jolt(e.heavy ? 0.24 : 0.14, 0.16); this.flash(this.champ, '#ffdf9e', 0.5) })
    afoot('parried', e => { fx().ring(e.x, 0.02, e.z, 3.2, 0.42, '#ffd45e'); fx().bits.burst(e.perfect ? 46 : 30, e.x, 1.25, e.z, GOLD, 2.6, { speed: 9, long: 0.5 }); jolt(0.3, 0.22); this.rig.punch(-3); flash.flash.value = e.perfect ? 0.22 : 0.12; this.flash(this.ruler, '#ffe28a', 0.8) })
    afoot('hurt', e => { fx().bits.burst(18, e.x, 1.1, e.z, ['#c22f2f', '#ff5b3a'], 1.4, { speed: 5 }); jolt(0.36, 0.28); flash.red.value = 1; flash.grey.value = Math.max(flash.grey.value, 0.55); this.flash(this.ruler, '#ff4a34', 0.9) })
    // The heavy blow and the dance of the sword.
    afoot('charged', () => { const q = r().clash!.ruler; fx().ring(q.x, 0.02, q.z, 1.9, 0.35, '#ffd45e'); fx().bits.burst(26, q.x, 1.9, q.z, GOLD, 2.6, { up: 3, speed: 3.5 }); this.flash(this.ruler, '#ffe28a', 0.7); jolt(0.1, 0.15) })
    afoot('heavy', e => { const q = r().clash!.ruler; const k = e.k; fx().slash(q.x, 1.3, q.z, q.yaw, 2.7 + k * 0.9, 1, 1.25, 1.1, k > 0.95 ? '#ffd45e' : '#ff9a2e', 0.3); if (!e.hit) { fx().bits.burst(14, e.x, 0.15, e.z, STONE, 0.9, { speed: 4, up: 2.5 }); jolt(0.12, 0.2); return } fx().bits.burst(Math.round(24 + 50 * k), e.x, 1.2, e.z, [...GOLD, '#ff9a2e'], 2.5, { speed: 6 + 5 * k, up: 3, long: 0.7 }); fx().ring(e.x, 0.02, e.z, 2.2 + 2.4 * k, 0.45, '#ffb43a'); jolt(0.24 + 0.3 * k, 0.3); this.rig.punch(-2 - 3 * k); flash.flash.value = 0.08 + 0.16 * k })
    afoot('tumble', e => { fx().bits.burst(24, e.x, 0.25, e.z, STONE, 0.9, { speed: 5, up: 3.5, size: 0.09 }); this.court.burst('cheer', his() ? -his() : 0, 0.7) })
    afoot('dance', () => { const q = r().clash!.ruler; this.flash(this.ruler, '#2a1458', 1); fx().ring(q.x, 0.02, q.z, 2.6, 0.4, '#a88bff'); fx().bits.burst(34, q.x, 1, q.z, SHADOW, 1.8, { speed: 5, up: 3, long: 0.7 }); flash.grey.value = Math.max(flash.grey.value, 0.45); this.rig.punch(-3) })
    afoot('cut', e => {
      const i = e.index; this.flash(this.ruler, '#2a1458', 0.9); this.flash(this.champ, i % 2 ? '#c9b4ff' : '#fff0c0', e.last ? 0.7 : 0.4)
      fx().slash(e.x - Math.sin(e.yaw) * 0.5, 1.15 + (i % 3) * 0.16, e.z - Math.cos(e.yaw) * 0.5, e.yaw, e.last ? 3.1 : 2.3, i % 2 ? -1 : 1, e.last ? 1.4 : 1.05, [0.35, -0.5, 1.0, -0.9][i % 4]!, e.last ? '#ffd45e' : i % 2 ? '#a88bff' : '#fff3c4', e.last ? 0.34 : 0.24)
      fx().bits.burst(e.last ? 60 : 12, e.x, 1.25, e.z, e.last ? [...GOLD, '#c9b4ff'] : i % 2 ? SHADOW : GOLD, 2.4, { speed: e.last ? 10 : 7, long: 0.5 }); for (const s of [0.25, 0.5, 0.75]) { const a = e.yaw + Math.PI - 2.513 * s; fx().bits.burst(3, e.x + Math.sin(a) * 1.5, 0.9, e.z + Math.cos(a) * 1.5, SHADOW, 1.4, { speed: 0.8, up: 0.6, g: 0.5, long: 0.38, size: 0.1 }) }
      jolt(e.last ? 0.5 : 0.11, e.last ? 0.35 : 0.1); if (e.last) { this.rig.punch(-5); flash.flash.value = 0.26; fx().ring(e.x, 0.02, e.z, 4.6, 0.55, '#ffd45e') }
    })
    afoot('dash', e => { const q = r().clash!.ruler; fx().bits.burst(14, q.x, 0.15, q.z, STONE, 0.9, { speed: 3, up: 1, long: 0.45, size: 0.07 }); void e })
    afoot('land', e => { if (e.kind === 'slam' || e.kind === 'sigils') { fx().ring(e.x, 0.01, e.z, e.kind === 'slam' ? 3.6 : 1.9, 0.5, e.kind === 'slam' ? '#e8d3ac' : '#ff9a3c'); fx().bits.burst(e.kind === 'slam' ? 34 : 16, e.x, 0.2, e.z, e.kind === 'slam' ? STONE : ['#ff8c24', '#ffd45e'], e.kind === 'slam' ? 0.9 : 2, { speed: 6, up: 4, size: 0.09 }); jolt(e.kind === 'slam' ? 0.4 : 0.12, 0.35) } if (e.kind === 'sweep' || e.kind === 'pendulum') { const c = r().clash!.champion; const s = SHAPES[e.kind]; this.strikeT = 0; this.sweepSide = c.side; fx().slash(c.x, 1.1, c.z, c.yaw, s.reach * 1.02, -c.side, s.half, 0, this.get().court === 3 ? '#e0a5ff' : '#ff8a4a', 0.28); jolt(0.1, 0.14) } })
    afoot('broken', e => { fx().ring(e.x, 0.02, e.z, 4.4, 0.6, '#fff0c0'); fx().bits.burst(60, e.x, 1.6, e.z, [...GOLD, '#cdd5e2'], 2.2, { speed: 9, up: 3, long: 0.9, size: 0.08 }); jolt(0.42, 0.4); flash.flash.value = 0.3 })
    afoot('down', e => { fx().ring(e.x, 0.02, e.z, 3, 0.6, '#c22f2f'); jolt(0.5, 0.5); flash.red.value = 1.3; flash.grey.value = 1 })
    // The hall takes sides: the challenger's own people groan when he is hit and roar when he hits; the others the other way round. Whoever stands near a heavy blow ducks.
    const his = (): number => [0, -1, 1, 0][r().court] ?? 0
    const near = (e: { x: number; z: number }, share: number): void => this.court.burst('duck', 0, share, e.x, e.z)
    afoot('hit', e => { if (!e.heavy) return; if (his()) { this.court.burst('cheer', -his(), 0.5); this.court.burst('groan', his(), 0.3) } else this.court.burst('cheer', 0, 0.4) })
    afoot('parried', e => { this.court.burst('clap', his() ? -his() : 0, e.perfect ? 0.8 : 0.4) })
    afoot('hurt', () => { if (his()) { this.court.burst('cheer', his(), 0.6); this.court.burst('groan', -his(), 0.5) } else this.court.burst('groan', 0, 0.6) })
    afoot('land', e => { if (e.kind === 'slam') near(e, 0.8) }); afoot('phial', e => near(e, 0.7)); afoot('horn', e => near(e, 0.5))
    afoot('broken', () => { this.court.burst('cheer', his() ? -his() : 0, 0.95); if (his()) this.court.burst('groan', his(), 0.8) })
    afoot('down', () => { if (his()) this.court.burst('cheer', his(), 0.95); this.court.burst('groan', his() ? -his() : 0, 0.8) })
    afoot('up', () => { const q = r().clash!.ruler; fx().ring(q.x, 0.02, q.z, 2.6, 0.5, '#ffd45e'); fx().bits.burst(24, q.x, 0.5, q.z, GOLD, 2, { up: 5 }) })
    afoot('horn', e => { for (const [i, c] of ['#ffe7ab', '#ffc44a'].entries()) fx().ring(e.x, 0.02 + i * 0.01, e.z, 5.5 - i * 1.4, 0.6 + i * 0.12, c); jolt(0.34, 0.4) })
    afoot('phial', e => { fx().bits.burst(40, e.x, 0.6, e.z, ['#ff8c24', '#ffd45e', '#ff5522'], 2.4, { up: 5 }); fx().ring(e.x, 0.02, e.z, 2.4, 0.4, '#ff8c24') })
    afoot('ignite', () => { this.blaze = 0.01; jolt(0.4, 0.5); fx().ring(0, 0.02, 0, ARENA + 0.6, 0.6, '#ff8c24') })
    afoot('drag', e => { this.slowed = 1.2; for (const i of [0, 1, 2]) fx().ring(e.x, 0.02 + i * 0.01, e.z, 6 - i * 1.5, 0.9 + i * 0.12, ['#d9a2ff', '#a56be0', '#e8d0ff'][i]!) })
    afoot('heal', () => { const c = r().clash; const p = c && this.phase === 'P2_CLASH' ? c.ruler : { x: this.ruler.body.x, z: this.ruler.body.z }; fx().bits.burst(18, p.x, 0.6, p.z, ['#9be07a', '#d8ffb0'], 1.6, { up: 3.4, speed: 1.6, g: -1, long: 0.9 }) })
    bus.on('sigil', () => { flash.flash.value = 0.35; fx().ring(this.ruler.body.x, 0.02, this.ruler.body.z, 4, 0.7, '#ffd45e'); fx().bits.burst(50, this.ruler.body.x, 2, this.ruler.body.z, GOLD, 2.4, { up: 4 }) })
    bus.on('beat', e => { this.strikeT = 0; this.strikeMercy = e.mercy; const p = this.champ.body; if (e.grade === 'miss') { jolt(0.08, 0.2); return } fx().slash(p.x, p.y + 1.2, p.z + 0.2, Math.PI, 2.4, e.index % 2 ? -1 : 1, 1.2, e.index === 1 ? 0.5 : -0.5, e.mercy ? '#bfe0ff' : '#ff5b3a', 0.3); fx().bits.burst(e.grade === 'perfect' ? 60 : 36, p.x, p.y + 1.3, p.z, e.mercy ? ['#dff0ff', '#9cc8ff', '#ffe28a'] : GOLD, 2.4, { speed: 9 }); jolt(e.grade === 'perfect' ? 0.42 : 0.3, 0.3); flash.flash.value = e.grade === 'perfect' ? 0.16 : 0.09; this.rig.punch(-2.4); this.flash(this.champ, '#ffdf9e', 0.6) })
    // The hand for whoever cheers: they roar and throw gold, the ruler turns to them. Or the hand that keeps the fruit off.
    bus.on('call', e => {
      const R = this.ruler.body; this.pelt.delete(e.index); this.greet = { side: e.side, t: e.grade === 'miss' ? 0 : 1 }
      if (e.won) { if (e.grade === 'miss') { this.court.burst('groan', e.side, 0.5); return } this.court.burst('cheer', e.side, 0.95); fx().bits.burst(e.grade === 'perfect' ? 44 : 26, e.side * 2.2, 2.1, -5.4, GOLD, 2.4, { speed: 5.5, up: 4.5, long: 1.2 }); fx().ring(R.x, R.y + 0.02, R.z, e.grade === 'perfect' ? 2.6 : 1.9, 0.45, '#ffd45e'); jolt(0.1, 0.16); return }
      const q = this.thrown.find(p => p.on && p.call === e.index); if (e.grade === 'miss') { if (q) q.call = -1; flash.red.value = 0.55; jolt(0.18, 0.2); this.court.burst('cheer', e.side, 0.6); return }
      const x = R.x + e.side * 1.0; if (q) { q.p.set(x, 2.4, -7.5); q.v.set(e.side * (5 + Math.random() * 2), 4.5, 3.5); q.call = -1 }
      fx().bits.burst(e.grade === 'perfect' ? 34 : 20, x, 2.4, -7.4, ['#e8553c', '#ffb09a', '#ffd45e'], 1.6, { speed: 6, size: 0.075 }); fx().slash(R.x, 2.2, -7.9, 0, 1.4, e.side, 0.9, 0.3, '#ffcf6a', 0.22); jolt(0.16, 0.16)
    })
    bus.on('vow', e => { flash.flash.value = e.good ? 0.2 : 0; jolt(e.good ? 0.2 : 0.06, 0.2) })
    bus.on('sentence', e => { this.hopes = 0; this.pelt.clear(); this.greet.t = 0; if (e.won) { this.rain(); if (e.ending !== 'IRON_TYRANT') this.glory.begin(e.mercy) } else { if (e.ending === 'SHATTERED_CROWN') fx().bits.burst(60, 0, 2.6, -8.3, GOLD, 1.8, { up: 4, long: 1.8 }) } })
  }

  /** A slow machine: fewer sparks, and shadows drawn every second picture. */
  lighten(): void { this.fx.bits.share = 0.4; this.glory.thin(); this.half = true; this.view.renderer.shadowMap.autoUpdate = false }
  private half = false; private odd = false
  private get champ(): Actor & { act: ChampionAct } { return this.champs.get(this.get().court)! }
  private flash(f: Actor, color: string, k: number): void { f.flash.set(color); f.flashK.value = k }
  private crack(): void { const court = this.get().court; const w = this.get().outcome; for (const q of this.rubble) if (q.court === Math.min(3, court + 1) && !q.on && w !== 'flawless') { q.on = true; q.g.scale.setScalar(1); q.y = 7 + Math.random() * 2; q.v = 0 } for (const x of [-1, 1]) this.fx.bits.burst(20, x * 6, 5.6, -2 + Math.random() * 3, STONE, 0.7, { speed: 2, up: 0, size: 0.1, long: 1.4 }) }
  /** Seated: arms on the armrests, the sword leaning beside the throne. A pointing arm leaves its rest. */
  private enthrone(b: Body): void { b.laid = LEANS; b.chair = CHAIR; b.rest[0].set(0.63, 1.86, -8.24); b.rest[1].set(-0.63, 1.86, -8.24); b.rests[0] = 1; b.rests[1] = b.clip === 'sitPoint' ? 0 : 1 }
  /** The side the ruler has just answered; what is already flying for a call to come. */
  private greet: { side: -1 | 1; t: number } = { side: 1, t: 0 }; private readonly pelt = new Set<number>()
  private rain(): void { for (let i = 0; i < 60; i++) { const q = this.thrown[i]!; q.on = true; q.p.set((Math.random() - 0.5) * 9, 6 + Math.random() * 9, -8 + Math.random() * 9); q.v.set(0, -1, 0); q.spin = Math.random() * 6 } }

  // ── one picture ──

  update(dt: number, draw = true): void {
    const reign = this.get(); const riding = this.phase === 'P2_CLASH' && !!reign.joust; if (riding !== this.lists.on) this.outside(riding, reign.court); const clash = this.phase === 'P2_CLASH' ? reign.clash : null; const still = !!clash && clash.hitstop > 0
    const live = still ? 0 : dt * (clash && clash.drag > 0 ? 0.5 : 1)
    this.t += dt; this.phaseT += dt; this.strikeT += live
    const look = this.view.look; const left = reign.clock.remaining
    mood.uTime!.value = this.t; mood.uLeft!.value = left
    look.flash.value *= Math.exp(-dt * 9); look.red.value *= Math.exp(-dt * 3.2)
    const doom = reign.sentence && !reign.sentence.won && this.phase === 'P5_CORONATION' ? 0.7 : 0
    look.grey.value += (doom - look.grey.value) * (1 - Math.exp(-dt * 3))
    const late = left <= 3 && left > 0 && reign.running && !reign.waiting && this.phase !== 'P5_CORONATION'
    look.ink.value += ((late ? 0.55 + 0.45 * Math.abs(Math.cos(left * Math.PI)) : 0) - look.ink.value) * (1 - Math.exp(-dt * 12))
    this.wipeIn = Math.max(0, this.wipeIn - dt * 1.5)
    const goingOn = this.phase === 'P5_CORONATION' && reign.sentence?.won && !reign.sentence.ending
    look.wipe.value = goingOn && left < 1.1 ? 1 - left / 1.1 : this.wipeIn > 0 && this.t > 2 ? this.wipeIn : 0
    if (riding) { this.riding(dt, reign, late); if (draw) this.view.draw(this.scene); return }
    this.people(dt, live, reign)
    this.hall(dt, reign, late)
    const weighing = this.phase === 'P3_VERDICT' && !!reign.scales; this.scales.show(weighing); if (weighing) this.scales.update(dt, reign.scales!, this.fx)
    this.fx.marks(clash ? clash.marks : this.phase === 'TRIAL' ? this.targets(reign) : [], live, clash ? clash.patches : [])
    this.fx.update(live); this.glory.update(dt)
    const f = this.fx.flames; f.begin(); this.fire(reign); f.end()
    this.camera(dt, reign, late); this.cut = false
    if (this.half) this.view.renderer.shadowMap.needsUpdate = this.odd = !this.odd
    if (draw) this.view.draw(this.scene)
  }

  /** Out through the gate, or back in. */
  private outside(on: boolean, court: Court): void {
    this.lists.open(on, court); for (const o of this.indoors) o.visible = !on; this.scales.show(false); this.coins.visible = this.fruit.visible = false; for (const l of this.fires) l.intensity = 0
    for (const [k, f] of this.champs) f.mesh.visible = k === court; this.ruler.mesh.visible = true
    if (on) { const g = this.ruler.mesh.geometry; if (g.getAttribute('position') !== this.lapless) g.setAttribute('position', this.lapless) } else { this.sun.position.set(-6, 12, 9); this.sun.target.position.set(0, 0, -1); this.sun.target.updateMatrixWorld(); this.glass.intensity = 1.1; this.cut = true }
  }
  private riding(dt: number, reign: Reign, late: boolean): void {
    const j = reign.joust!; for (const f of [this.ruler, this.champ]) f.flashK.value *= Math.exp(-dt * 14)
    this.lists.update(dt, j, this.sun, this.hemi, this.glass, late); this.cast.send(); this.fx.marks([], dt, []); this.fx.update(dt * (j.until < 0 ? Math.max(0.4, j.hold) : 1)); this.fx.flames.begin(); this.fx.flames.end(); this.cut = false
    if (this.half) this.view.renderer.shadowMap.needsUpdate = this.odd = !this.odd
  }

  private turned = 0
  /** Sparks run to a blade that is held back for the heavy blow. */
  private gathering(c: Clash, dt: number): void { const k = c.gathered; if (!k) return; if ((this.embers -= dt) > 0) return; this.embers = 0.05 - 0.025 * k; const a = Math.random() * 6.28; const q = c.ruler; this.fx.bits.burst(1, q.x + Math.sin(a) * 0.75, 0.5 + Math.random() * 1.5, q.z + Math.cos(a) * 0.75, k < 0.55 ? ['#fff0b0', '#ffd45e'] : k < 1 ? ['#ffb43a', '#ff8a2a'] : GOLD, 2.4, { speed: 0.3, up: 1.6 + k, g: -1, long: 0.45, size: 0.045 + 0.03 * k }) }
  private embers = 0; private shades!: Shades; private shade = 0
  private people(dt: number, live: number, reign: Reign): void {
    const c = reign.clash; const oath = this.phase === 'OATH'; const trio = oath && this.phaseT > OATH[1] && this.phaseT < OATH[2]; for (const [k, f] of this.champs) f.mesh.visible = oath ? trio : k === reign.court && this.phase !== 'TRIAL'
    this.ruler.mesh.visible = !oath || this.phaseT > OATH[2]
    const R = this.ruler.body; const C = this.champ; const E = C.body; const cut = this.cut; const T = this.phaseT; const s = reign.sentence; const step = this.onStep
    for (const f of [this.ruler, C]) f.flashK.value *= Math.exp(-dt * 14)
    const put = (b: Body, x: number, y: number, z: number, yaw: number): void => { b.x = x; b.y = y; b.z = z; b.yaw = yaw; b.stride = null }
    const eye = (b: Body, x: number, y: number, z: number, k = 0.85): void => { b.look.set(x, y, z); b.gaze = k }
    R.laid = R.chair = null; R.rests[0] = R.rests[1] = 0
    const seat = (b: Body, yaw = 0): void => { put(b, SEAT.x, SEAT.y, SEAT.z, yaw); this.enthrone(b) }
    this.seated = this.phase === 'P0_DECREE' || this.phase === 'P1_SATCHEL'; this.point *= Math.exp(-dt * 0.7)
    if (oath) {
      seat(R); R.play('sit'); eye(R, 0, 1.8, 3, 0.7)
      for (const [k, f] of this.champs) { const b = f.body; put(b, [0, -1.75, 0.1, 1.9][k]!, 0, [0, -1.4, -2.1, -1.2][k]!, [0, 0.3, 0.05, -0.25][k]!); b.play((['stand', 'ready', 'prowl', 'stand'] as const)[k]!); eye(b, 0.4, 1.6, 6); if (cut) b.snap(); if (trio && f !== C) { b.update(dt); this.cast.write(f.row, b) } }
    } else if (this.phase === 'TRIAL' && reign.trial) this.trying(reign, dt, put, eye, seat)
    else if (this.seated) {
      seat(R, this.phase === 'P1_SATCHEL' ? 0.3 : 0); if (this.point > 0.12) R.hold('sitPoint', Math.min(long('sitPoint'), (1 - this.point) * 3.2), 0.2); else R.play(this.phase === 'P1_SATCHEL' ? 'sit' : 'sitMuse', { fade: 0.4 }); if (this.phase === 'P1_SATCHEL') eye(R, 2.45, 1.5, -7.4); else eye(R, 0, 1.6, -1.4, 0.6)
      // The challenger walks in from the gate and kneels or does not.
      const stands = reign.court === 3 || (reign.decree === 'silence' && this.phase === 'P1_SATCHEL'); const way = this.phase === 'P0_DECREE' ? Math.min(1, T / 1.9) : 1; const gait = reign.court === 2 ? 'creep' : 'swagger'
      put(E, 0, 0, 2.2 - 3.6 * way, Math.PI); eye(E, 0, 2.4, -8.4, 0.8)
      if (way < 1) { E.play(gait === 'creep' ? 'prowl' : 'stand'); C.act.walk.go(E, gait, 1.9, 0, 1, dt, v => step('champion', v)) } else if (stands) E.play(reign.court === 2 ? 'prowl' : 'stand', { fade: 0.35 }); else { const k = T - 1.9; if (this.phase === 'P0_DECREE' && k < 1.3) E.hold('kneelDown', 0.1 + k * 1.35, 0.25); else E.play('kneel', { fade: 0.3 }) }
    } else if (this.phase === 'P2_CLASH' && c) { this.act.clash(c, live, v => step('ruler', v)); C.act.clash(c, live, v => step('champion', v)); if (cut) this.room.clear(); this.room.keep(c, R, E, live); this.gathering(c, live) }
    else if (this.phase === 'P3_VERDICT') {
      const o = reign.outcome; const tall = this.view.height > this.view.width; const wide = tall ? 1.45 : 2.75; const z = SCALES.z + (tall ? 1.15 : -0.35); const face = tall ? 0.95 : 0.62; put(R, -wide, 0, z, face); put(E, wide, 0, z, -face); const q = reign.scales!.tilt * 0.35; eye(R, -1, 1.75 + q, SCALES.z + 0.6); eye(E, 1, 1.75 - q, SCALES.z + 0.6, o === 'fallen' ? 0.7 : 0.4)
      if (o === 'fallen') { if (T < 3) R.play('kneel'); else if (T < 4.1) R.hold('getUp', (T - 3) * 1.9, 0.3); else R.play('spent', { fade: 0.4 }) } else if (o === 'flawless') R.play(reign.sigil === 'taken' || reign.scales!.full ? 'hail' : 'stand', { fade: 0.35 }); else R.play(reign.scales!.full ? 'hail' : T > 5 ? 'ready' : 'spent', { fade: 0.4 })
      if (o === 'fallen') { if (T < 1.8) E.play('roar'); else E.play('gloat', { fade: 0.4 }) } else if (o === 'cornered') E.play(reign.court === 2 ? 'prowl' : 'ready'); else if (T < 1.6) E.play('spent'); else if (T < 2.9) E.hold('kneelDown', 0.1 + (T - 1.6) * 1.4, 0.3); else E.play('kneel', { fade: 0.3 })
    } else if (this.phase === 'P4_FINISHER') {
      put(R, 0, 0, -0.95, 0); put(E, 0, 0, 1.2, Math.PI); eye(R, 0, 1.2, 1.2, 0.7); eye(E, 0, 1.7, -0.95, 0.35); const i = reign.beats.findIndex(b => b === null); const to = i < 0 ? 9 : left(reign) - BEATS[i]!
      // He gathers for the blow a second ahead, so that the clip's own strike is the strike.
      if (this.strikeT < 0.85) { const clip = this.strikeMercy ? 'cut2' : 'cut3'; R.hold(clip, Math.min(long(clip), 0.3 + this.strikeT * 1.05), 0.05) } else if (to < 1.1) R.hold('cut3', 0.12 * Math.min(1, Math.max(0, (1.1 - to) / 0.8)), 0.4); else R.play('ready', { fade: 0.35 })
      const proud = reign.outcome === 'fallen' || reign.outcome === 'cornered'; if (this.strikeT < 0.55 && reign.landed > 0) { if (proud) { const q = this.strikeT; E.hold('reel', 0.05 + 0.1 * (q < 0.12 ? Math.sin((q / 0.12) * 1.571) : 0.5 + 0.5 * Math.cos(((q - 0.12) / 0.43) * 3.1416)), 0.06) } else E.hold('kneelDown', Math.max(0.9, 1.05 + Math.abs(this.strikeT - 0.12) * 1.5), 0.1) } else E.play(proud ? 'spent' : 'kneel', { fade: 0.3 })
    } else if (s?.won) {
      this.greet.t *= Math.exp(-dt * 1.5); const to = this.greet.side * Math.min(1, this.greet.t * 1.8); this.turned += (to * 0.62 - this.turned) * (cut ? 1 : 1 - Math.exp(-dt * 9)); put(R, 0, TOP, -6.75, this.turned); eye(R, this.turned * 6, 3.2 - Math.abs(this.turned) * 1.4, Math.abs(this.turned) > 0.1 ? 0 : 4, 0.5); if (T < 0.5) R.play('ready'); else R.play('hail', { fade: 0.5 }); put(E, s.botched ? 1.6 : 0.2, 0, -2.7, s.botched ? Math.PI * 0.85 : Math.PI); eye(E, 0, 2.6, -6.7, s.mercy ? 0.7 : 0)
      if (s.botched) E.play(reign.court === 2 ? 'prowl' : 'stand'); else if (s.mercy) E.play('kneel'); else if (!E.done || E.clip !== 'collapse') E.play('collapse', { fade: 0.2 })
    } else {
      seat(R); R.play('sitGrim', { fade: 0.5 }); eye(R, 0, 0.6, -5, 0.3); put(E, 1.75, TOP, -6.7, 0.2); eye(E, 0, 2, -8.4, 0.35); E.play(T < 1.9 ? 'roar' : 'gloat', { fade: 0.4 })
    }
    if (cut) { R.snap(); E.snap() }
    const sits = R.chair ? this.lap : this.lapless; const suit = this.ruler.mesh.geometry; if (suit.getAttribute('position') !== sits) suit.setAttribute('position', sits)
    R.update(live); E.update(live); this.cast.write(this.ruler.row, R); this.cast.write(C.row, E)
    this.shades.update(dt); if (c?.ruler.state === 'dance' && c.ruler.cut < CUTS.length && (this.shade -= live) <= 0) { this.shade = 0.055; this.shades.leave(R) }
    this.audience(dt, reign, cut); this.cast.send()
    // the tell over his head
    const e = c?.champion; const own = this.phase === 'P2_CLASH' && c ? c.marks.find(m => m.kind === e!.kind && ['sweep', 'pendulum', 'slam', 'charge'].includes(m.kind)) : undefined
    if (own && c && e) this.fx.over(e.x, 2.2 * (E.scale / 1.62) + e.y, e.z, own.t / own.long, !own.block, Math.min(0.5, (c.parryWindow * 0.8) / own.long), 1.15)
    else if (this.phase === 'P2_CLASH' && c && e!.state === 'run') this.fx.over(e!.x, 2.4, e!.z, 1, false, 0.3, 1.15)
    else if (this.phase === 'P4_FINISHER' && reign.beats.includes(null)) { const to = left(reign) - BEATS[reign.beats.findIndex(b => b === null)]!; if (to < 2.3) this.fx.over(E.x, 1.35, E.z, 1 - Math.max(0, to + BEAT_PERFECT) / (2.3 + BEAT_PERFECT), false, (reign.good + BEAT_PERFECT) / 2.42, this.view.height > this.view.width ? 1.5 : 1.9); else this.fx.tell.visible = false } else if (this.phase !== 'P3_VERDICT') this.fx.tell.visible = false
  }
/** What the court makes of it, and who of them is drawn in full. */
  private audience(dt: number, reign: Reign, cut: boolean): void {
    const Q = this.court; const s = reign.sentence; const c = reign.clash; const P = this.phase
    if (P === 'OATH') { Q.set('hush'); Q.focus.set(0, 2, -8) }
    else if (P === 'TRIAL') { const t = reign.trial; Q.set(t?.id === 'tithe' ? 'joy' : 'wait'); if (t?.id === 'tithe') Q.focus.set(t.ruler.x, 1.2, t.ruler.z); else Q.focus.set(0, 2, -7.5) }
    else if (P === 'P0_DECREE' || P === 'P1_SATCHEL') { Q.set('wait'); Q.focus.set(0, 1.7, P === 'P0_DECREE' && this.phaseT < 2.4 ? this.champ.body.z : -5) }
    else if (P === 'P2_CLASH' && c) { Q.set('tense'); Q.focus.set((c.ruler.x + c.champion.x) / 2, 1.9, (c.ruler.z + c.champion.z) / 2) }
    else if (P === 'P3_VERDICT') { Q.set('tense'); Q.focus.set(0, 1.9, SCALES.z) }
    else if (P === 'P4_FINISHER') { Q.set('hush'); Q.focus.set(0, 1.4, -0.4) }
    else { Q.set(!s?.won ? 'scorn' : s.ending === 'IRON_TYRANT' ? 'dread' : 'joy', 0.7); Q.focus.set(0, 2.3, -6.7) }
    if (cut) Q.cut(); Q.update(dt)
    const eye = this.view.camera.position
    for (const g of this.crowd) for (const m of g.folk) this.cast.write(m.row, m.body)
    // The nearest few in front of the lens, whichever side they are on.
    const away = P === 'OATH' && this.phaseT > OATH[0]
    const all = this.crowd.flatMap((g, k) => g.folk.map(m => ({ m, k, d: Math.hypot(m.body.x - eye.x, m.body.z - eye.z) + (this.behind(m.body) ? 50 : 0) }))).sort((a, b) => a.d - b.d); const full = new Set(all.slice(0, this.nearMost).map(q => q.m))
    for (const { near, far, folk } of this.crowd) { let i = 0; let j = 0; for (const m of folk) if (full.has(m)) near.rows.setX(i++, m.row); else far.rows.setX(j++, m.row); near.geo.instanceCount = i; far.geo.instanceCount = j; near.mesh.visible = i > 0 && !away; far.mesh.visible = !away; near.rows.needsUpdate = far.rows.needsUpdate = true }
  }
  private readonly ahead = new Vector3()
  private behind(b: Body): boolean { const cam = this.view.camera; cam.getWorldDirection(this.ahead); return (b.x - cam.position.x) * this.ahead.x + (1 - cam.position.y) * this.ahead.y + (b.z - cam.position.z) * this.ahead.z < -0.5 }

  /** The trial's own scenes. */
  private trying(reign: Reign, dt: number, put: (b: Body, x: number, y: number, z: number, yaw: number) => void, eye: (b: Body, x: number, y: number, z: number, k?: number) => void, seat: (b: Body, yaw?: number) => void): void {
    const t = reign.trial!; const R = this.ruler.body
    if (t.id === 'tithe') { this.act.free(t.ruler, null, dt, v => this.onStep('ruler', v)); return }
    if (t.id === 'petitions') { seat(R, 0.12); if (this.point > 0.3) R.hold('sitPoint', Math.min(long('sitPoint'), (1 - this.point) * 3.6), 0.12); else R.play('sit', { fade: 0.25 }); eye(R, 1.2, 1.6, -5, 0.7); return }
    const at = this.court.folk[this.aimed]?.body; put(R, 0, TOP, -6.5, at ? Math.atan2(at.x, at.z + 6.5) * 0.6 : 0); R.play('ready', { fade: 0.3 }); eye(R, at?.x ?? 0, 1.2, at?.z ?? 0, 0.9)
  }
  private order(i: number): ClipName | null { if (this.traitor < 0) return 'watch1'; const me = i === this.traitor; const v = i % 3; return this.pretence === 'kneel' ? (me ? 'stand' : 'homage') : this.pretence === 'clap' ? (me ? 'tense' : v ? 'clap1' : 'clap2') : me ? 'watch2' : (['cheer1', 'cheer4', 'cheer4'] as const)[v]! }
  /** Marks for a trial: gold to stand under, fruit to get away from, the one who is pointed at. */
  private targets(reign: Reign): (Mark & { safe?: boolean })[] {
    const t = reign.trial; if (!t) return []
    if (t.id === 'tithe') return t.things.map(f => ({ id: f.id, kind: 'slam', shape: { form: 'disc', r: LAND }, x: f.x, z: f.z, yaw: 0, t: Math.min(f.t, f.long), long: f.long, block: false, damage: 0, safe: f.kind === 'coin' }) as Mark & { safe?: boolean })
    const b = t.id === 'traitors' ? this.court.folk[this.aimed]?.body : undefined; return b ? [{ id: 900 + this.aimed, kind: 'slam', shape: { form: 'disc', r: 0.72 }, x: b.x, z: b.z, yaw: 0, t: 1, long: 9, block: false, damage: 0, safe: true } as Mark & { safe?: boolean }] : []
  }
  /** Where a place of the hall is on the screen, in shares of its width and height. */
  screen(x: number, y: number, z: number): { x: number; y: number } { const p = new Vector3(x, y, z).project(this.view.camera); return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 } }
  /** Over the head of whoever is looked at. */
  looked(): { x: number; y: number } | null { const b = this.court.folk[this.aimed]?.body; return b && this.phase === 'TRIAL' ? this.screen(b.x, (this.upright ? 1.6 : 1.85) * (b.scale / 1.45), b.z) : null }
  /** Who stands under this point of the screen (−1..1)? */
  under(x: number, y: number, tall: number): number { let best = -1; let near = 0.16; const p = new Vector3(); const cam = this.view.camera; for (const [i, m] of this.court.folk.entries()) for (const h of [0.4, 1.0, 1.6]) { p.set(m.body.x, h, m.body.z).project(cam); const d = Math.hypot((p.x - x) * tall, p.y - y); if (d < near) { near = d; best = i } } return best }
  /** The neighbour in this direction of the screen, for keys. */
  beside(from: number, dx: number, dy: number): number { const cam = this.view.camera; const at = (i: number): Vector3 => new Vector3(this.court.folk[i]!.body.x, 1, this.court.folk[i]!.body.z).project(cam); if (from < 0) return Math.min(7, this.court.folk.length - 1); const a = at(from); let best = from; let cost = 9; for (let i = 0; i < this.court.folk.length; i++) { if (i === from) continue; const b = at(i); const x = b.x - a.x; const y = b.y - a.y; const along = x * dx + y * dy; const off = Math.abs(x * dy - y * dx); if (along > 0.03 && along + off * 2.5 < cost) { cost = along + off * 2.5; best = i } } return best }

  private hall(dt: number, reign: Reign, late: boolean): void {
    const left = reign.clock.remaining; const turn = (1 - left / 10) * Math.PI * 2
    const { hand, orbit, clock, lid } = this.hallBones as { hand: Bone; orbit: Bone; clock: Bone; lid: Bone }; hand.rotation.z = -turn; orbit.rotation.set(Math.sin(this.t * 0.4) * 0.5, this.t * 0.35, turn * 0.5); const beat = late ? 1 + 0.05 * Math.exp(-((1 - (left % 0.5) * 2) * 6)) : 1; clock.scale.setScalar(beat); clock.position.y = 5.45 + Math.sin(this.t * 0.9) * 0.06; clock.rotation.y = Math.sin(this.t * 0.5) * 0.12
    // the lid: a heavy hinge on the way up, no mercy on the way down
    const open = this.phase === 'P1_SATCHEL'; this.lidV += ((open ? 60 : -130) - this.lidV * 5 - (open ? this.lidOpen * 32 : 0)) * dt; this.lidOpen = Math.max(0, this.lidOpen + this.lidV * dt); if (this.lidOpen <= 0) this.lidV = 0; lid.rotation.x = -Math.min(1.95, this.lidOpen)
    const close = open || this.phase === 'P0_DECREE' || this.phase === 'OATH' || this.lidOpen > 0; for (const m of this.chest) m.visible = close && !this.lists.on; for (const b of [lid, this.hallBones.chest!]) b.scale.setScalar(close ? 1e-4 : 1); this.chest[1]!.rotation.x = lid.rotation.x
    const court = reign.court; this.blaze = this.blaze > 0 ? Math.min(1, this.blaze + dt * 1.6) : 0; if (court === 3 && this.phase !== 'P0_DECREE' && this.phase !== 'P1_SATCHEL' && this.phase !== 'P2_CLASH' && reign.sentence?.won !== true) this.blaze = Math.max(this.blaze, 0.45); else if (this.phase === 'P5_CORONATION') this.blaze = 0
    const iron = reign.sentence?.ending === 'IRON_TYRANT'; const flick = (i: number): number => 1 + Math.sin(this.t * 11 + i * 2.1) * 0.07 + Math.sin(this.t * 23 + i) * 0.05 + (late ? Math.sin(this.t * 37 + i) * 0.16 : 0)
    this.fires.forEach((l, i) => { l.intensity = 34 * flick(i) * (1 + this.blaze * 0.9) }); this.sun.intensity = iron ? 1.2 : court === 3 ? 1.9 : 2.3; this.sun.color.set(court === 3 ? '#ffc79a' : '#ffe2b4'); this.hemi.color.set(court === 1 ? '#ffe2bd' : court === 2 ? '#e6d2ea' : '#ffc6a2'); this.hemi.intensity = iron ? 0.9 : 1.5
    // The search for traitors: the hall in half shade, one light on whoever is looked at.
    const search = this.phase === 'TRIAL' && reign.trial?.id === 'traitors'; this.hunt += ((search ? 1 : 0) - this.hunt) * (this.cut ? 1 : 1 - Math.exp(-dt * 6)); const lamp = this.fires[0]!; const seen = search ? this.court.folk[this.aimed]?.body : undefined
    if (this.hunt > 0.01) { this.sun.intensity *= 1 - this.hunt * 0.62; this.hemi.intensity *= 1 - this.hunt * 0.45 }
    if (seen) { lamp.color.set('#fff0cc'); lamp.position.set(seen.x, 3.3, seen.z - 0.5); lamp.intensity = 24 } else { const [x, z] = BRAZIERS[0]!; lamp.color.set('#ff9238'); lamp.position.set(x * 0.93, 2.3, z) }
    for (const q of this.rubble) if (q.on && q.y > 0) { q.v -= 16 * dt; q.y += q.v * dt; if (q.y <= 0) { q.y = 0; this.rig.jolt(0.25, 0.3); this.fx.bits.burst(14, q.g.position.x, 0.3, q.g.position.z, STONE, 0.8, { up: 3, size: 0.09 }) } q.g.position.y = q.y }
    if ((this.motes -= dt) < 0) { this.motes = this.view.tier === 'low' ? 0.25 : 0.09; const [x, z] = BRAZIERS[Math.floor(Math.random() * 4)]!; this.fx.bits.burst(1, x, 1.7, z, ['#ffb347', '#ff7a2a'], 2, { up: 1.6, speed: 0.7, g: -0.5, long: 2.2, size: 0.028, drag: 0.4 }); if (this.blaze > 0) { const a = Math.random() * 6.28; this.fx.bits.burst(2, Math.sin(a) * 4.3, 0.4, Math.cos(a) * 4.3, ['#ff8c24', '#ffcf5a'], 2.2, { up: 2.6, g: -0.6, long: 1.5, size: 0.035 }) } }
    const s = reign.sentence
    if (this.phase === 'P5_CORONATION' && s && !s.won) {
      const calls = reign.acclaim?.calls ?? []; const now = reign.acclaim?.time ?? 0; const next = calls.find(c => c.grade === null)
      // Only what is announced flies at the ruler; before and after that they throw as they please.
      if ((!next || next.at - now > 1.5) && (this.throwT -= dt) < 0) { this.throwT = 0.42; this.court.toss() }
      calls.forEach((c, i) => { const T = c.at + 0.1 - now; if (c.grade !== null || T > 0.72 || this.pelt.has(i)) return; this.pelt.add(i); const q = this.thrown[60 + (this.hopes++ % 14)]!; const to = TO.set(c.side * 0.15, 2.35, -8.0); this.court.throwFrom(c.side, c.side * 3, -5, q.p); q.v.subVectors(to, q.p).divideScalar(T); q.v.y += 4.9 * T; q.call = i; q.on = true })
    }
    if (this.phase !== 'P5_CORONATION' && this.phase !== 'TRIAL') for (const q of this.thrown) if (q.on) { q.on = false; q.p.y = -5 }
    for (const { q, from, f } of this.air.values()) { const k = Math.min(1, f.t / f.long); q.p.lerpVectors(from, TO.set(f.x, 0.1, f.z), k); q.p.y += Math.sin(k * Math.PI) * 1.9 + (k < 1 || f.kind !== 'coin' ? 0 : 0.24 + Math.sin(this.t * 5 + f.id) * 0.05); q.v.set(0, k < 1 ? 1 : 0, 0); q.spin = k < 1 ? f.t * 11 : Math.PI / 2; q.turn = k < 1 ? f.id : this.t * 4 + f.id }
    const thrown = this.phase === 'TRIAL'; if (thrown && (this.trail -= dt) < 0) { this.trail = 0.035; for (const { q, f } of this.air.values()) if (f.t < f.long) this.fx.bits.burst(1, q.p.x, q.p.y, q.p.z, f.kind === 'coin' ? GOLD : ['#c8362c', '#ff8a6a'], f.kind === 'coin' ? 2.2 : 1.1, { speed: 0.3, up: 0.2, g: 0.4, long: 0.4, size: f.kind === 'coin' ? 0.06 : 0.05 }) }
    const m = new Matrix4(); const rot = new Quaternion(); const big = new Vector3(1, 1, 1).multiplyScalar(thrown ? 2.7 : 1); const ripe = new Vector3(1, 1, 1).multiplyScalar(thrown ? 1.75 : 1)
    this.thrown.forEach((q, i) => { const coin = i < 60; if (q.on && this.phase !== 'TRIAL') { q.v.y -= 9.8 * dt * (coin ? 0.7 : 1); q.p.addScaledVector(q.v, dt); q.spin += dt * 9; if (coin) { const y = ground(q.p.x, q.p.z) + 0.05; if (q.p.y < y) { q.p.y = y; if (q.v.y < -1.5) q.v.set((Math.random() - 0.5) * 1.6, -q.v.y * 0.32, (Math.random() - 0.5) * 1.6); else { q.v.set(0, 0, 0); q.spin = Math.PI / 2 * Math.round(q.spin / Math.PI) * 2 } } } else if (Math.hypot(q.p.x, q.p.z + 8.2) < 0.75) { q.on = false; this.onSplat(); this.fx.bits.burst(14, q.p.x, q.p.y, q.p.z + 0.2, ['#c8362c', '#e8553c'], 1, { speed: 3, size: 0.07 }); q.p.y = -5 } } rot.setFromEuler(new Euler(q.v.lengthSq() > 0 || !coin || thrown ? q.spin : 0, thrown ? q.turn : i, 0)); m.compose(q.p, rot, coin ? big : ripe); if (coin) this.coins.setMatrixAt(i, m); else this.fruit.setMatrixAt(i - 60, m) })
    this.coins.instanceMatrix.needsUpdate = this.fruit.instanceMatrix.needsUpdate = true; this.coins.visible = this.fruit.visible = this.phase === 'P5_CORONATION' || (this.phase === 'TRIAL' && reign.trial?.id === 'tithe')
  }

  private fire(reign: Reign): void {
    const f = this.fx.flames; const late = reign.clock.remaining <= 3 ? 1.12 : 1
    for (const [x, z] of BRAZIERS) { f.add(x, 1.16, z, 0.98, 1.6 * late, 1, x + z); f.add(x + 0.15, 1.18, z + 0.1, 0.62, 1.08 * late, 1, x * 2 + z); f.add(x - 0.16, 1.18, z + 0.12, 0.58, 0.92 * late, 1, x * 3 + z) }
    if (this.blaze > 0) { const n = 34; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const r = i % 2 ? FIRE_FROM + 0.4 : ARENA - 0.05; const k = this.blaze * (0.75 + 0.35 * Math.sin(i * 7.7)); if (this.phase !== 'P2_CLASH' && Math.cos(a) > 0.35) continue; f.add(Math.sin(a) * r, 0, Math.cos(a) * r, 0.85 * k, 1.0 * k, 1, i * 5.1) } }
    const c = this.phase === 'P2_CLASH' ? reign.clash : null
    if (c) { for (const s of c.shots) { f.add(s.x, 0.62, s.z, 0.75, 1.0, 1, s.id); f.add(s.x - s.vx * 0.035, 0.7, s.z - s.vz * 0.035, 0.55, 0.75, 0.9, s.id + 3); if (Math.random() < 0.5) this.fx.bits.burst(1, s.x, 0.9, s.z, ['#ff8c24', '#ffd45e'], 2, { speed: 0.8, up: 0.6, long: 0.5 }) } for (const p of c.patches) { const n = p.r > 1 ? 7 : 1; for (let i = 0; i < n; i++) { const a = i * 2.4; const d = n > 1 ? Math.sqrt(i / n) * p.r * 0.85 : 0; const k = Math.min(1, p.left * 2.5); f.add(p.x + Math.sin(a) * d, 0.02, p.z + Math.cos(a) * d, 0.6 * k, 0.85 * k, 1, p.id + i * 2) } } for (const m of c.marks) if (m.kind === 'ember') f.add(m.x, 1.3, m.z, 0.4 + 0.5 * (m.t / m.long), 0.5 + 0.7 * (m.t / m.long), 1, m.id) }
    if (this.phase === 'P1_SATCHEL' && this.lidOpen > 0.5) { /* the hoard glows by itself */ }
  }

  private camera(dt: number, reign: Reign, late: boolean): void {
    const t = this.phaseT; const u = 1 - reign.clock.remaining / 10; const tall = this.view.height > this.view.width; let s: Shot; let rate = 3
    if (this.phase === 'OATH') {
      const [a, b, c] = OATH; const k = t < a ? t / a : t < b ? (t - a) / (b - a) : t < c ? (t - b) / (c - b) : (t - c) / (10 - c); const shot = t < a ? 0 : t < b ? 1 : t < c ? 2 : 3; rate = shot === this.shot && !this.cut ? 6 : 99; this.shot = shot
      s = shot === 0 ? { at: [0, 2.5, -8.4], yaw: 0.35 - k * 0.2, pitch: 0.06 + k * 0.04, w: 4.6 - k * 0.9, h: 4.6 - k * 0.9, up: 0.05 } : shot === 1 ? { at: [0, 5.45, -8], yaw: -0.25 + k * 0.2, pitch: -0.12, w: 4.4 - k * 0.5, h: 4.0 - k * 0.5, up: 0.05 } : shot === 2 ? { at: [0, 1.35, -1.5], yaw: 0.12 - k * 0.24, pitch: 0.05, w: 6.2, h: 3.5, up: 0.06 } : { at: [0, 2.1, -8.5], yaw: -0.2 + k * 0.1, pitch: 0.08, w: 4 - k * 0.6, h: 3.9 - k * 0.7, up: 0.05 }
    } else if (this.phase === 'TRIAL') {
      const id = reign.trial?.id; rate = this.cut ? 99 : 5
      s = id === 'traitors' ? (tall ? { at: [0, 0.5, 0.45], yaw: Math.PI, pitch: 0.98, w: 5, h: 9.2, fov: 56, up: 0.02 } : { at: [0, 0.6, 0.3], yaw: Math.PI, pitch: 0.62, w: 8.4, h: 6.6, up: 0.03 }) : id === 'petitions' ? { at: [this.view.height < 480 ? -0.8 : 0, tall ? 2.45 : 2.5, -8.3], yaw: 0.16 - u * 0.1, pitch: 0.08, w: tall ? 3.4 : 5.4, h: tall ? 5.2 : 3.9, up: tall ? 0.2 : 0.2 } : { at: [0, 0.3, 0], yaw: 0.2, pitch: tall ? 1.0 : 0.8, w: tall ? 10.4 : 10, h: tall ? 10.4 : 8.5, up: tall ? 0.03 : 0 }
    } else if (this.phase === 'P0_DECREE') s = { at: [tall ? 0.35 : 1.5, tall ? 2.9 : 2.75, -5.6], yaw: 0.42 - u * 0.1, pitch: 0.15, w: tall ? 5.6 : 9.4, h: tall ? 10.2 : 8.1, up: tall ? 0.12 : 0.08 }
    else if (this.phase === 'P1_SATCHEL') { s = { at: [1.7, 1.75, -7.9], yaw: 0.3 + u * 0.06, pitch: 0.3, w: 4.6, h: 3.9, up: tall ? 0.2 : 0.13 }; rate = 4 }
    else if (this.phase === 'P2_CLASH') { const c = reign.clash!; const mx = (c.ruler.x + c.champion.x) * 0.16; const mz = (c.ruler.z + c.champion.z) * 0.14; s = { at: [mx, 0.4, mz + (tall ? 0.6 : 0)], yaw: 0.2, pitch: tall ? 0.95 : 0.72, w: 11.4, h: tall ? 11 : 9.5, up: tall ? 0.05 : 0 }; rate = this.cut ? 99 : 5 }
    else if (this.phase === 'P3_VERDICT') { s = { at: [0, tall ? 1.75 : 1.72, SCALES.z], yaw: 0.3 - u * 0.5, pitch: 0.1, w: tall ? 5.7 : 7.4, h: tall ? 5.4 : 5.6, up: tall ? 0.03 : 0.035 }; rate = this.cut ? 99 : 8 }
    else if (this.phase === 'P4_FINISHER') { s = { at: [0, 1.3, 0], yaw: -1.0 + u * 0.4, pitch: 0.17, w: 4.4, h: 4.3 - u * 0.5, up: 0.05 }; rate = this.cut ? 99 : 6 }
    else { const w = reign.sentence?.won; const a = Math.sin(u * Math.PI * 0.95 - 0.5); s = w ? { at: [0, 1.9 + u * 0.8, -5.9], yaw: -a * 0.85, pitch: 0.14 + u * 0.1, w: 7.2 + u * 2.4, h: 5.6 + u * 1.8, up: tall ? 0.05 : 0 } : { at: [0.2, 2.1, -7.8], yaw: -a * 0.5, pitch: 0.12, w: 5.2 + u, h: 4.7 + u }; rate = this.cut ? 99 : 6 }
    void t; this.rig.update(this.view.camera, this.view, s, dt, this.t < 0.1 ? 99 : rate, late ? 0.04 : 0)
  }
}
/** When the oath's pictures change. */
const OATH = [2.7, 5.2, 8.0] as const
const TO = new Vector3()
const left = (r: Reign): number => r.clock.remaining
