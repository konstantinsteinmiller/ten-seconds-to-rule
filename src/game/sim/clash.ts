import type { Bus } from './bus'
import { STEP } from './clock'
import { ARENA, CUTS, FIRE_AT, FIRE_FROM, FIRE_WARN, MOVES, PATTERNS, POSTURE, SHAPES, type AttackKind, type Court, type Edict, type Outcome, type RelicId } from './data'

/** What the player holds (move) and pressed since the last step (the rest). x right, z towards the camera. */
export interface ClashInput { x: number; z: number; cleave?: boolean; parry?: boolean; dash?: boolean; /** the attack is held down */ hold?: boolean; dance?: boolean; relic?: number; /** a finger or the mouse moved the lance by this much (metres on the opponent) */ aim?: { x: number; y: number } }

export type MarkShape =
  | { form: 'disc'; r: number }
  | { form: 'cone'; r: number; half: number; sweep: -1 | 0 | 1 }
  | { form: 'lane'; long: number; half: number }
  | { form: 'fire'; from: number }
/** A blow on its way. The floor mark is drawn from this and the hit is tested against it. */
export interface Mark {
  id: number; kind: AttackKind | 'fire'; block: boolean
  x: number; z: number; yaw: number; shape: MarkShape
  /** seconds gone, seconds until it lands */
  t: number; long: number
}
export interface Shot { id: number; x: number; z: number; vx: number; vz: number; back: boolean }
export interface Patch { id: number; x: number; z: number; r: number; left: number; long: number; power: number }

type ChampionState = 'idle' | 'windup' | 'leap' | 'run' | 'recover' | 'reel' | 'tumble' | 'broken'
type RulerState = 'free' | 'swing' | 'parry' | 'dash' | 'hurt' | 'down' | 'charge' | 'heavy' | 'dance'

const SWING = [{ hit: 0.1, long: 0.32, power: 5 }, { hit: 0.1, long: 0.32, power: 5 }, { hit: 0.15, long: 0.44, power: 10 }] as const
const PARRY_WINDOW = 0.26
const PARRY_PERFECT = 0.11
const DASH_LONG = 0.22
const DASH_COOL = 0.75
const DASH_SPEED = 11.5
const WALK = 4.5
const REACH = 2.75
const BUFFER = { cleave: 0.14, parry: 0.18, dash: 0.12 } as const
type Verb = keyof typeof BUFFER

const angle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a))
const toward = (from: number, to: number, by: number): number => from + Math.max(-by, Math.min(by, angle(to - from)))

export class Clash {
  time = 0
  /** Seconds the world holds still for a blow. The phase clock runs on. */
  hitstop = 0
  /** Seconds the Regent's drag still slows the world. */
  drag = 0
  readonly ruler = { x: 0, z: 2.4, yaw: Math.PI, vx: 0, vz: 0, state: 'free' as RulerState, t: 0, combo: 0, safe: 0, cool: 0, moving: 0, /** the heavy blow: seconds it has been gathered */ held: 0, /** hits in a row without being hit */ glow: 0, /** cuts of the dance that have landed */ cut: 0 }
  readonly champion = { x: 0, z: -1.6, y: 0, yaw: 0, state: 'idle' as ChampionState, t: 0, long: 1, kind: 'sweep' as AttackKind, side: 1 as 1 | -1, moving: 0, posture: 0, breaks: 0 }
  readonly marks: Mark[] = []
  readonly shots: Shot[] = []
  readonly patches: Patch[] = []
  readonly max: number
  hp: number
  readonly maxHp: number
  hurtTotal = 0; parries = 0; hits = 0; falls = 0
  used: boolean[]
  private next = 0
  private ids = 1
  private from = { x: 0, z: 0 }
  private to = { x: 0, z: 0 }
  private combo = 0
  private struck = false
  /** How long the attack has been held; how the dance began; which way he is hurled. */
  private grip = 0; private full = false; private readonly lead = { a: 0, d: 0 }; private readonly kick = { x: 0, z: 0 }
  private ran = false
  private burn = 0
  private trail = 0
  private readonly buffer: Record<Verb, number> = { cleave: 0, parry: 0, dash: 0 }

  constructor(private readonly bus: Bus, readonly court: Court, private readonly edict: Edict, readonly relics: readonly RelicId[], hp: number, maxHp: number, private readonly rnd: () => number) {
    this.hp = hp; this.maxHp = maxHp
    this.max = POSTURE[court]
    this.used = relics.map(() => false)
  }

  has(id: RelicId): boolean { return this.relics.includes(id) }
  get parryWindow(): number { return PARRY_WINDOW * (this.has('seal') ? 1.6 : 1) }
  /** How far the heavy blow is gathered, 0..1. */
  get gathered(): number { return this.ruler.state === 'charge' ? Math.min(1, this.ruler.held / MOVES.heavy.full) : 0 }
  get dashCool(): number { return DASH_COOL * (this.edict.dash ?? 1) }
  get burning(): boolean { return this.court === 3 && this.time >= FIRE_AT }
  get outcome(): Outcome {
    if (this.falls) return 'fallen'
    if (!this.champion.breaks) return 'cornered'
    return this.hurtTotal > 0 ? 'bloodied' : 'flawless'
  }

  step(input: ClashInput): void {
    for (const verb of ['cleave', 'parry', 'dash'] as const) {
      if (input[verb]) this.buffer[verb] = BUFFER[verb]
      else this.buffer[verb] = Math.max(0, this.buffer[verb] - STEP)
    }
    this.grip = input.hold ? this.grip + STEP : 0
    if (input.dance) this.beginDance()
    if (input.relic !== undefined) this.fire(input.relic)
    if (this.hitstop > 0) { this.hitstop -= STEP; return }
    const dt = this.drag > 0 ? STEP * 0.5 : STEP
    this.drag = Math.max(0, this.drag - STEP)
    this.time += STEP
    this.moveRuler(input, dt)
    this.moveChampion(dt)
    this.script()
    this.moveMarks(dt)
    this.moveShots(dt)
    this.hazards(dt)
    this.apart()
  }

  // ── the ruler ──

  private moveRuler(input: ClashInput, dt: number): void {
    const r = this.ruler
    r.t += dt
    r.safe = Math.max(0, r.safe - dt); r.cool = Math.max(0, r.cool - dt)
    const len = Math.hypot(input.x, input.z)
    const [ix, iz] = len > 1 ? [input.x / len, input.z / len] : [input.x, input.z]
    const c = this.champion
    const facing = Math.atan2(c.x - r.x, c.z - r.z)
    const near = Math.hypot(c.x - r.x, c.z - r.z)

    if (r.state === 'down') {
      if (r.t > 1.25) { r.state = 'free'; r.t = 0; r.safe = 0.9; this.hp = Math.round(this.maxHp * 0.3); this.bus.emit('up', {}) }
      r.vx *= 0.86; r.vz *= 0.86
    } else if (r.state === 'hurt') {
      if (r.t > 0.26) { r.state = 'free'; r.t = 0 }
      r.vx *= 0.86; r.vz *= 0.86
    } else if (r.state === 'dash') {
      if (r.t >= DASH_LONG) { r.state = 'free'; r.t = 0; r.vx *= 0.35; r.vz *= 0.35 }
      if (this.has('spurs') && (this.trail -= dt) <= 0) { this.trail = 0.06; this.patch(r.x, r.z, 0.55, 1.3, 9) }
    } else if (r.state === 'swing') {
      const s = SWING[r.combo]!
      if (!this.struck && r.t >= s.hit) { this.struck = true; this.cleave(s.power, r.combo === 2) }
      r.vx *= 0.8; r.vz *= 0.8
      if (r.t >= s.long) { r.state = 'free'; r.t = 0; if (this.grip >= MOVES.heavy.grip) this.gather(s.long) }
      // A dash or a parry may break off a blow that has already landed.
      else if (this.struck && (this.buffer.dash > 0 || this.buffer.parry > 0)) { r.state = 'free'; r.t = 0 }
    } else if (r.state === 'charge') {
      r.held += dt; const ease = 1 - Math.exp(-dt * 12); const v = WALK * MOVES.heavy.walk; r.vx += (ix * v - r.vx) * ease; r.vz += (iz * v - r.vz) * ease; r.yaw = toward(r.yaw, facing, dt * 9)
      if (!this.full && r.held >= MOVES.heavy.full) { this.full = true; this.bus.emit('charged', {}) }
      if (this.buffer.dash > 0 || this.buffer.parry > 0) { r.state = 'free'; r.t = 0; this.grip = 0 }
      else if (!input.hold) {
        r.state = r.held >= MOVES.heavy.least ? 'heavy' : 'free'; r.t = 0; this.struck = false
        if (r.state === 'heavy') { r.yaw = near < 5 ? facing : r.yaw; const lunge = Math.max(0, Math.min(11, (near - 1.4) * 8)); r.vx = Math.sin(r.yaw) * lunge; r.vz = Math.cos(r.yaw) * lunge; this.bus.emit('swing', { combo: 2 }) }
      }
    } else if (r.state === 'heavy') {
      if (!this.struck && r.t >= MOVES.heavy.hit) { this.struck = true; this.smite(Math.min(1, r.held / MOVES.heavy.full)) }
      r.vx *= 0.86; r.vz *= 0.86
      if (r.t >= MOVES.heavy.long) { r.state = 'free'; r.t = 0; this.grip = 0 }
    } else if (r.state === 'dance') this.dancing()
    else if (r.state === 'parry') {
      r.vx *= 0.7; r.vz *= 0.7
      if (r.t > this.parryWindow + 0.16) { r.state = 'free'; r.t = 0 }
    }

    if (r.state === 'free') {
      const ease = 1 - Math.exp(-dt * 16)
      r.vx += (ix * WALK - r.vx) * ease; r.vz += (iz * WALK - r.vz) * ease
      if (len > 0.15) r.yaw = toward(r.yaw, near < 3.4 ? facing : Math.atan2(ix, iz), dt * 14)
      else if (near < 4.5) r.yaw = toward(r.yaw, facing, dt * 10)
      if (this.buffer.dash > 0) {
        if (r.cool > 0) { if (input.dash) this.bus.emit('refused', { what: 'dash' }) } else {
          const [dx, dz] = len > 0.15 ? [ix / (Math.hypot(ix, iz) || 1), iz / (Math.hypot(ix, iz) || 1)] : [-Math.sin(facing), -Math.cos(facing)]
          const speed = DASH_SPEED * (this.has('spurs') ? 1.25 : 1)
          this.buffer.dash = 0
          r.state = 'dash'; r.t = 0; r.cool = this.dashCool; r.safe = Math.max(r.safe, DASH_LONG)
          r.vx = dx * speed; r.vz = dz * speed; r.yaw = Math.atan2(dx, dz)
          this.trail = 0
          this.bus.emit('dash', { x: dx, z: dz })
        }
      } else if (this.buffer.parry > 0) {
        this.buffer.parry = 0
        r.state = 'parry'; r.t = 0; r.yaw = near < 5 ? facing : r.yaw
        this.bus.emit('parryUp', {})
      } else if (this.buffer.cleave > 0) {
        this.buffer.cleave = 0
        this.combo = r.t < 0.35 ? (r.combo + 1) % 3 : 0
        r.state = 'swing'; r.t = 0; r.combo = this.combo; this.struck = false
        if (near < 4.2) { r.yaw = facing; const lunge = Math.max(0, Math.min(6.5, (near - 1.5) * 7)); r.vx = Math.sin(facing) * lunge; r.vz = Math.cos(facing) * lunge }
        this.bus.emit('swing', { combo: r.combo })
      } else if (this.grip >= MOVES.heavy.grip) this.gather(MOVES.heavy.grip)
    }
    if (r.state !== 'dance') { r.x += r.vx * dt; r.z += r.vz * dt }
    r.moving = Math.hypot(r.vx, r.vz)
  }

  /** The blade goes back for the heavy blow; what was held already counts. */
  private gather(held: number): void { const r = this.ruler; r.state = 'charge'; r.t = 0; r.held = held; this.full = false; this.bus.emit('charging', {}) }
  private chain(n: number): void { const r = this.ruler; const to = Math.min(MOVES.dance.dots, n); if (to === r.glow) return; r.glow = to; this.bus.emit('glow', { n: to }) }
  private smite(k: number): void {
    const r = this.ruler; const c = this.champion; const H = MOVES.heavy; const d = Math.hypot(c.x - r.x, c.z - r.z); const hit = d <= H.reach && c.y <= 1.2 && Math.abs(angle(Math.atan2(c.x - r.x, c.z - r.z) - r.yaw)) <= 1.2
    this.bus.emit('heavy', { k, hit, x: hit ? c.x : r.x + Math.sin(r.yaw) * 1.8, z: hit ? c.z : r.z + Math.cos(r.yaw) * 1.8 }); if (!hit) return
    const weak = c.state === 'reel' || c.state === 'broken' || c.state === 'tumble'; this.hits++; this.hitstop = 0.06 + 0.09 * k; this.chain(r.glow + 1)
    this.bus.emit('hit', { x: c.x, z: c.z, heavy: true, bonus: c.state === 'broken' })
    this.press((H.power[0] + (H.power[1] - H.power[0]) * k ** 1.2) * this.might * (weak ? 1.5 : 1)); if (k >= H.strong) this.hurl()
  }
  private get might(): number { return (this.edict.cleave ?? 1) * (this.has('whetstone') ? 1.3 : 1) }
  /** Off his feet and round about, away from the ruler; whatever he was about to do is off. */
  private hurl(): void {
    const r = this.ruler; const c = this.champion; if (this.stateNow() === 'broken') return
    const d = Math.hypot(c.x - r.x, c.z - r.z) || 1; this.kick.x = (c.x - r.x) / d; this.kick.z = (c.z - r.z) / d; c.y = 0; this.drop(); this.setChampion('tumble', MOVES.tumble.long); this.bus.emit('tumble', { x: c.x, z: c.z })
  }
  private beginDance(): void {
    const r = this.ruler; const c = this.champion; const D = MOVES.dance
    if (r.glow < D.dots || r.state === 'down' || r.state === 'hurt' || r.state === 'dance') { this.bus.emit('refused', { what: 'dance' }); return }
    this.lead.a = Math.atan2(r.x - c.x, r.z - c.z); this.lead.d = Math.hypot(r.x - c.x, r.z - c.z)
    r.state = 'dance'; r.t = 0; r.cut = 0; r.vx = r.vz = 0; r.safe = CUTS.at(-1)! + D.out + 0.8; this.chain(0); c.y = 0
    this.buffer.cleave = this.buffer.parry = this.buffer.dash = 0; this.drop(); if (c.state !== 'broken') this.setChampion('reel', CUTS.at(-1)! + 0.2); this.bus.emit('dance', {})
  }
  /** Round him in leaps of two fifths of a circle, a cut at the end of each; the last from the front. */
  private dancing(): void {
    const r = this.ruler; const c = this.champion; const D = MOVES.dance; const i = Math.min(r.cut, D.cuts - 1); const from = i ? CUTS[i - 1]! : 0; const k = Math.min(1, (r.t - from) / ((CUTS[i]! - from) * 0.8)); const e = r.cut >= D.cuts ? 1 : 1 - (1 - Math.max(0, k)) ** 2.4
    const side = (n: number): number => this.lead.a + n * D.turn; const a = side(i - 1) + (i ? D.turn : 0) * e; const at = i ? a : this.lead.a; const far = i ? D.r + Math.sin(e * Math.PI) * 0.35 : this.lead.d + (D.r - this.lead.d) * e
    r.x = c.x + Math.sin(at) * far; r.z = c.z + Math.cos(at) * far; r.yaw = Math.atan2(c.x - r.x, c.z - r.z)
    if (r.cut < D.cuts && r.t >= CUTS[r.cut]!) {
      const last = r.cut === D.cuts - 1; const index = r.cut++; this.hits++; this.hitstop = last ? 0.13 : 0.02
      this.bus.emit('cut', { index, last, x: c.x, z: c.z, yaw: r.yaw }); this.bus.emit('hit', { x: c.x, z: c.z, heavy: last, bonus: c.state === 'broken' }); this.press((last ? D.end : D.power) * this.might); if (last) this.hurl()
    }
    if (r.t >= CUTS.at(-1)! + D.out) { r.state = 'free'; r.t = 0; r.safe = 0.35; this.grip = 0 }
  }

  private cleave(power: number, heavy: boolean): void {
    const r = this.ruler; const c = this.champion
    const d = Math.hypot(c.x - r.x, c.z - r.z)
    if (d > REACH || c.y > 1 || Math.abs(angle(Math.atan2(c.x - r.x, c.z - r.z) - r.yaw)) > 1.35) return
    const weak = c.state === 'reel' || c.state === 'broken' || c.state === 'tumble'
    const p = power * this.might * (weak ? 1.5 : 1); this.chain(this.ruler.glow + 1)
    this.hits++
    this.hitstop = heavy ? 0.06 : 0.04
    this.bus.emit('hit', { x: c.x, z: c.z, heavy, bonus: c.state === 'broken' })
    this.press(p)
  }

  /** Posture damage. */
  private press(p: number): void {
    const c = this.champion
    if (c.state === 'broken') return
    c.posture += p
    if (c.posture < this.max) return
    c.breaks++
    c.posture = this.max
    c.y = 0
    this.setChampion('broken', 1.9)
    this.drop()
    this.hitstop = 0.1
    this.bus.emit('broken', { x: c.x, z: c.z })
  }

  private hurt(damage: number, fromX: number, fromZ: number, push = 5): void {
    const r = this.ruler
    if (r.safe > 0 || r.state === 'down') return
    const real = Math.round(damage * (this.edict.taken ?? 1))
    this.hp = Math.max(0, this.hp - real)
    this.hurtTotal += real; this.chain(0); this.grip = 0
    this.hitstop = 0.07
    this.bus.emit('hurt', { x: r.x, z: r.z, damage: real, fromX, fromZ })
    if (this.hp <= 0) {
      this.falls++
      r.state = 'down'; r.t = 0
      this.bus.emit('down', { x: r.x, z: r.z })
    } else if (this.edict.steady) { r.safe = 0.5; return } else { r.state = 'hurt'; r.t = 0; r.safe = 0.6 }
    const d = Math.hypot(r.x - fromX, r.z - fromZ) || 1
    r.vx = ((r.x - fromX) / d) * push; r.vz = ((r.z - fromZ) / d) * push
  }

  /** A blow that can be turned aside meets the ruler. True: it was. */
  private turned(x: number, z: number, shot: boolean): boolean {
    const r = this.ruler
    if (r.state !== 'parry' || r.t > this.parryWindow) return false
    const perfect = r.t <= PARRY_PERFECT
    this.parries++
    this.hitstop = 0.09
    r.safe = 0.35; r.state = 'free'; r.t = 0; r.cool = 0
    if (this.edict.parryHeal) this.heal(this.edict.parryHeal)
    this.bus.emit('parried', { x: (r.x + x) / 2, z: (r.z + z) / 2, perfect, shot })
    if (!shot) this.press(perfect ? 30 : 22)
    return true
  }

  heal(amount: number): void {
    const real = Math.min(amount, this.maxHp - this.hp)
    if (real > 0) { this.hp += real; this.bus.emit('heal', { amount: real }) }
  }

  private fire(slot: number): void {
    const id = this.relics[slot]
    const c = this.champion
    if (!id || (id !== 'horn' && id !== 'phial') || this.used[slot] || this.ruler.state === 'down') { this.bus.emit('refused', { what: 'active' }); return }
    this.used[slot] = true
    if (id === 'horn') {
      this.bus.emit('horn', { x: this.ruler.x, z: this.ruler.z })
      if (c.state !== 'broken') { c.y = 0; this.setChampion('reel', 1.3); this.drop(); this.press(14) }
      this.shots.length = 0
    } else {
      this.bus.emit('phial', { x: c.x, z: c.z })
      this.patch(c.x, c.z, 1.7, 3.6, 8)
    }
  }

  private patch(x: number, z: number, r: number, long: number, power: number): void {
    if (this.patches.length > 24) this.patches.shift()
    this.patches.push({ id: this.ids++, x, z, r, left: long, long, power })
  }

  // ── the champion ──

  private setChampion(state: ChampionState, long: number): void {
    const c = this.champion
    c.state = state; c.t = 0; c.long = long
  }
  /** Whatever the champion was about to do is off. Sigils and embers are already on their way. */
  private drop(): void {
    for (let i = this.marks.length - 1; i >= 0; i--) if (['sweep', 'pendulum', 'slam', 'charge'].includes(this.marks[i]!.kind)) this.marks.splice(i, 1)
  }
  private get pace(): number { return this.edict.windup ?? 1 }
  private mark(m: Omit<Mark, 'id' | 't'>): Mark {
    const full = { ...m, id: this.ids++, t: 0 }
    this.marks.push(full)
    return full
  }

  private script(): void {
    const next = PATTERNS[this.court][this.next]
    if (this.court === 3 && this.time >= FIRE_AT - FIRE_WARN && !this.ran) {
      this.ran = true
      this.mark({ kind: 'fire', block: false, x: 0, z: 0, yaw: 0, shape: { form: 'fire', from: FIRE_FROM }, long: FIRE_WARN })
    }
    if (!next || this.time < next.at) return
    const c = this.champion; const r = this.ruler
    const own = next.kind !== 'ember' && next.kind !== 'sigils' && next.kind !== 'drag'
    if (own && c.state !== 'idle') { if (this.time > next.at + 1.4) this.next++; return }
    this.next++
    this.bus.emit('windup', { kind: next.kind })
    if (next.kind === 'ember') {
      const side = this.rnd() < 0.5 ? -1 : 1
      const x = side * 6.4; const z = -1 + this.rnd() * 3
      this.mark({ kind: 'ember', block: true, x, z, yaw: Math.atan2(r.x - x, r.z - z), shape: { form: 'lane', long: 9.5, half: SHAPES.ember.half }, long: SHAPES.ember.windup * this.pace })
    } else if (next.kind === 'sigils') {
      for (let i = 0; i < 3; i++) {
        const a = this.rnd() * Math.PI * 2; const off = i === 0 ? 0 : 1.9
        let x = r.x + r.vx * 0.25 * i + Math.sin(a) * off; let z = r.z + r.vz * 0.25 * i + Math.cos(a) * off
        const d = Math.hypot(x, z); if (d > ARENA - 0.6) { x *= (ARENA - 0.6) / d; z *= (ARENA - 0.6) / d }
        this.mark({ kind: 'sigils', block: false, x, z, yaw: 0, shape: { form: 'disc', r: SHAPES.sigil.reach }, long: (SHAPES.sigil.windup + i * SHAPES.sigil.gap) * this.pace })
      }
    } else if (next.kind === 'drag') {
      this.drag = 1.2
      this.bus.emit('drag', { x: c.x, z: c.z })
    } else this.wind(next.kind)
  }

  private wind(kind: AttackKind): void {
    const c = this.champion; const r = this.ruler
    c.kind = kind
    const s = kind === 'pendulum' ? SHAPES.pendulum : SHAPES.sweep
    const base = kind === 'slam' ? SHAPES.slam.windup : kind === 'charge' ? SHAPES.charge.windup : s.windup
    const long = base * this.pace
    this.setChampion('windup', long)
    c.yaw = Math.atan2(r.x - c.x, r.z - c.z)
    if (kind === 'slam') this.mark({ kind, block: false, x: r.x, z: r.z, yaw: 0, shape: { form: 'disc', r: SHAPES.slam.reach }, long })
    else if (kind === 'charge') this.mark({ kind, block: true, x: c.x, z: c.z, yaw: c.yaw, shape: { form: 'lane', long: SHAPES.charge.long, half: SHAPES.charge.half }, long })
    else {
      this.combo = kind === 'pendulum' ? 2 : 0
      c.side = 1
      this.mark({ kind, block: true, x: c.x, z: c.z, yaw: c.yaw, shape: { form: 'cone', r: s.reach, half: s.half, sweep: 1 }, long })
    }
  }

  private moveChampion(dt: number): void {
    const c = this.champion; const r = this.ruler
    c.t += dt
    c.moving = 0
    const facing = Math.atan2(r.x - c.x, r.z - c.z)
    const d = Math.hypot(r.x - c.x, r.z - c.z)
    const walk = (speed: number): void => { c.x += Math.sin(c.yaw) * speed * dt; c.z += Math.cos(c.yaw) * speed * dt; c.moving = speed }
    if (c.state === 'idle') {
      c.yaw = toward(c.yaw, facing, dt * 5)
      if (d > 2.1) walk(2.3)
    } else if (c.state === 'windup') {
      const m = this.marks.find(q => q.kind === c.kind)
      const k = c.t / c.long
      // He follows until the last stretch of the wind-up; from there on the mark stands still and can be read.
      if (c.kind === 'slam') {
        if (m && k < 0.45) { m.x = r.x; m.z = r.z }
        if (m) { const l = Math.hypot(m.x, m.z); const lim = ARENA - 1; if (l > lim) { m.x *= lim / l; m.z *= lim / l } }
        if (m && c.long - c.t <= SHAPES.slam.leap) { this.from = { x: c.x, z: c.z }; this.to = { x: m.x, z: m.z }; c.yaw = Math.atan2(m.x - c.x, m.z - c.z); c.state = 'leap' }
      } else if (c.kind === 'charge') {
        if (k < 0.6) c.yaw = toward(c.yaw, facing, dt * 6)
        if (m) { m.yaw = c.yaw; m.x = c.x; m.z = c.z }
      } else {
        if (k < 0.62) { c.yaw = toward(c.yaw, facing, dt * 5); if (d > 1.9) walk(2.6) }
        if (m) { m.yaw = c.yaw; m.x = c.x; m.z = c.z }
      }
    } else if (c.state === 'leap') {
      const k = Math.min(1, 1 - (c.long - c.t) / SHAPES.slam.leap)
      c.x = this.from.x + (this.to.x - this.from.x) * k; c.z = this.from.z + (this.to.z - this.from.z) * k
      c.y = Math.sin(k * Math.PI) * 1.7
    } else if (c.state === 'run') {
      const k = Math.min(1, c.t / c.long)
      const px = c.x; const pz = c.z
      c.x = this.from.x + (this.to.x - this.from.x) * k; c.z = this.from.z + (this.to.z - this.from.z) * k
      c.moving = Math.hypot(c.x - px, c.z - pz) / dt
      if (!this.struck2 && Math.hypot(r.x - c.x, r.z - c.z) < SHAPES.charge.half + 0.45) {
        this.struck2 = true
        if (r.safe <= 0 && this.turned(c.x, c.z, false)) { if (this.stateNow() !== 'broken') this.setChampion('reel', 1.1); return }
        this.hurt(SHAPES.charge.damage, c.x, c.z, 8)
      }
      if (k >= 1) this.setChampion('recover', SHAPES.charge.recover)
    } else if (c.state === 'tumble' && c.t < c.long) {
      const k = c.t / c.long; const v = (MOVES.tumble.far / c.long) * 2 * (1 - k); c.x += this.kick.x * v * dt; c.z += this.kick.z * v * dt; c.y = Math.sin(k * Math.PI) * 0.38
    } else if (c.t >= c.long) {
      c.y = 0
      if (c.state === 'broken') c.posture = this.max * 0.45
      this.setChampion('idle', 1)
    }
  }
  private struck2 = false
  /** (Read through a call: a parry may just have changed it.) */
  private stateNow(): ChampionState { return this.champion.state }

  // ── what lands ──

  private moveMarks(dt: number): void {
    for (const m of [...this.marks]) {
      m.t += dt
      if (m.t < m.long || !this.marks.includes(m)) continue
      this.marks.splice(this.marks.indexOf(m), 1)
      this.land(m)
    }
  }

  /** Is the ruler inside the mark? The same numbers draw it. */
  inside(m: Mark, x = this.ruler.x, z = this.ruler.z): boolean {
    const dx = x - m.x; const dz = z - m.z; const d = Math.hypot(dx, dz); const s = m.shape
    if (s.form === 'disc') return d <= s.r
    if (s.form === 'fire') return Math.hypot(x, z) >= s.from
    if (s.form === 'cone') return d <= s.r && (d < 0.5 || Math.abs(angle(Math.atan2(dx, dz) - m.yaw)) <= s.half)
    const along = dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw)
    return along >= 0 && along <= s.long && Math.abs(dx * Math.cos(m.yaw) - dz * Math.sin(m.yaw)) <= s.half
  }

  private land(m: Mark): void {
    const c = this.champion
    if (m.kind === 'fire') { this.bus.emit('ignite', {}); return }
    if (m.kind === 'ember') {
      const v = SHAPES.ember.speed
      this.shots.push({ id: this.ids++, x: m.x, z: m.z, vx: Math.sin(m.yaw) * v, vz: Math.cos(m.yaw) * v, back: false })
      this.bus.emit('land', { kind: 'ember', x: m.x, z: m.z })
      return
    }
    if (m.kind === 'charge') {
      this.from = { x: c.x, z: c.z }
      let x = c.x + Math.sin(m.yaw) * (SHAPES.charge.long - 0.6); let z = c.z + Math.cos(m.yaw) * (SHAPES.charge.long - 0.6)
      const d = Math.hypot(x, z); if (d > ARENA) { x *= ARENA / d; z *= ARENA / d }
      this.to = { x, z }
      this.struck2 = false
      this.setChampion('run', SHAPES.charge.run)
      this.bus.emit('land', { kind: 'charge', x: c.x, z: c.z })
      return
    }
    this.bus.emit('land', { kind: m.kind as AttackKind, x: m.x, z: m.z })
    const caught = this.inside(m) && this.ruler.safe <= 0
    if (m.kind === 'sigils') { if (caught) this.hurt(SHAPES.sigil.damage, m.x, m.z, 3); return }
    if (m.kind === 'slam') {
      c.y = 0; c.x = m.x; c.z = m.z
      if (caught) this.hurt(SHAPES.slam.damage, m.x, m.z, 8)
      this.setChampion('recover', SHAPES.slam.recover)
      return
    }
    const s = m.kind === 'pendulum' ? SHAPES.pendulum : SHAPES.sweep
    if (caught && this.turned(c.x, c.z, false)) { if (this.stateNow() !== 'broken') this.setChampion('reel', m.kind === 'pendulum' && this.combo > 0 ? 0.7 : 1.1); return }
    if (caught) this.hurt(s.damage, c.x, c.z, 5)
    if (m.kind === 'pendulum' && this.combo > 0) {
      this.combo--
      c.side = c.side === 1 ? -1 : 1
      const long = SHAPES.pendulum.next * this.pace
      this.setChampion('windup', long)
      this.mark({ kind: 'pendulum', block: true, x: c.x, z: c.z, yaw: c.yaw, shape: { form: 'cone', r: s.reach, half: s.half, sweep: c.side }, long })
    } else this.setChampion('recover', s.recover)
  }

  private moveShots(dt: number): void {
    const r = this.ruler; const c = this.champion
    for (const s of [...this.shots]) {
      s.x += s.vx * dt; s.z += s.vz * dt
      let gone = Math.hypot(s.x, s.z) > 9
      if (s.back) {
        if (Math.hypot(c.x - s.x, c.z - s.z) < 0.9) { gone = true; this.bus.emit('hit', { x: c.x, z: c.z, heavy: true, bonus: false }); this.press(18) }
      } else if (Math.hypot(r.x - s.x, r.z - s.z) < SHAPES.ember.half + 0.1 && r.safe <= 0) {
        if (this.turned(s.x, s.z, true)) {
          if (this.edict.reflect) { const a = Math.atan2(c.x - s.x, c.z - s.z); s.vx = Math.sin(a) * 14; s.vz = Math.cos(a) * 14; s.back = true } else gone = true
        } else { gone = true; this.hurt(SHAPES.ember.damage, s.x - s.vx, s.z - s.vz, 3) }
      }
      if (gone) this.shots.splice(this.shots.indexOf(s), 1)
    }
  }

  private hazards(dt: number): void {
    const c = this.champion
    for (const p of [...this.patches]) {
      p.left -= dt
      if (p.left <= 0) this.patches.splice(this.patches.indexOf(p), 1)
      else if (Math.hypot(c.x - p.x, c.z - p.z) < p.r + 0.3 && c.y < 0.5) this.press(p.power * dt)
    }
    if (this.burning && Math.hypot(this.ruler.x, this.ruler.z) >= FIRE_FROM) {
      if ((this.burn -= dt) <= 0) { this.burn = 0.5; this.hurt(8, this.ruler.x * 2, this.ruler.z * 2, 3) }
    } else this.burn = 0
  }

  private apart(): void {
    const r = this.ruler; const c = this.champion
    const dx = r.x - c.x; const dz = r.z - c.z; const d = Math.hypot(dx, dz) || 0.001
    if (d < 1.15 && c.y < 0.6 && c.state !== 'run' && r.state !== 'dash' && r.state !== 'dance') { r.x = c.x + (dx / d) * 1.15; r.z = c.z + (dz / d) * 1.15 }
    for (const q of [r, c]) { const l = Math.hypot(q.x, q.z); if (l > ARENA) { q.x *= ARENA / l; q.z *= ARENA / l } }
  }
}
