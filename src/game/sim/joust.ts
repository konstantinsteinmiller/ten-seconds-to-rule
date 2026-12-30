import type { Bus } from './bus'
import type { ClashInput } from './clash'
import { STEP } from './clock'
import { LISTS, type Court, type Edict, type Outcome, type RelicId } from './data'

/** What the reign, the HUD and the players made of rules need of a duel, with the sword or with the lance. */
export interface Duel {
  hp: number; readonly maxHp: number; readonly max: number; used: boolean[]; falls: number; hurtTotal: number; readonly parryWindow: number; readonly dashCool: number; readonly outcome: Outcome
  readonly ruler: { cool: number }; readonly champion: { posture: number; breaks: number; state: string }
  step(input: ClashInput): void
}
export type ThrustGrade = 'perfect' | 'good' | 'glance' | 'miss'
/** His lance on its way: `block` it goes to the shield, else only leaning away helps. */
export interface Tell { block: boolean; t: number; long: number }

const mix = (a: number, b: number, k: number): number => a + (b - a) * k
const soft = (k: number): number => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t) }
/** How fast the horses go this far into a pass: the first starts at a walk, the others are at the trot already. */
export const pace = (pass: number, t: number): number => {
  const keys = pass === 0 ? LISTS.first : LISTS.later; let i = 1; while (i < keys.length - 1 && t > keys[i]![0]) i++
  const [a, b] = [keys[i - 1]!, keys[i]!]; return mix(a[1], b[1], soft((t - a[0]) / (b[0] - a[0])))
}
/** Metres ridden between two moments of a pass. */
const way = (pass: number, from: number, to: number): number => { let d = 0; for (let t = from; t < to - 1e-9; t += STEP) d += pace(pass, t) * STEP; return d }

/**
 * Three charges down the lists in the ten seconds of a duel. The lance's point is steered onto the opening in his guard,
 * the spurs make the blow heavier and the point less steady, and his own lance has to be met with the shield or leaned away from.
 * Everything is decided in the one moment the lances meet, which stands fixed on the clock.
 */
export class Joust implements Duel {
  time = 0; pass = -1
  /** Seconds the world holds its breath after the lances met. The phase clock runs on. */
  hitstop = 0
  readonly ruler = { z: 0, v: 0, state: 'free' as 'free' | 'parry' | 'lean' | 'hurt' | 'down', t: 0, cool: 0, spurs: 0 }
  readonly champion = { z: 0, v: 0, state: 'ride' as 'ride' | 'dazed' | 'reel' | 'broken', t: 0, posture: 0, breaks: 0 }
  /** On the opponent, seen by the ruler: metres to the right of and above the middle of his chest. `hand`: where it is held, `aim`: where it is, with the horse under it. */
  readonly hand = { x: 0, y: 0 }; readonly aim = { x: 0, y: 0 }
  readonly opening = { x: 0, y: 0, r: LISTS.good as number }
  tell: Tell | null = null
  /** The lances have met in this pass. */
  met = false; grade: ThrustGrade | null = null
  hp: number; readonly max: number; used: boolean[]; falls = 0; hurtTotal = 0; parries = 0
  private spot = 0; private next = 0; private told = false; private turnedAt = 9; private readonly from = { x: 0, y: 0 }; private touched = 9; private off = 9; private readonly ph: number[]; private shy = false; private readonly buffer = { parry: 0, dash: 0 }

  constructor(private readonly bus: Bus, readonly court: Court, private readonly edict: Edict, readonly relics: readonly RelicId[], hp: number, readonly maxHp: number, private readonly rnd: () => number) {
    this.hp = hp; this.max = LISTS.guard[court]; this.used = relics.map(() => false); this.ph = [0, 1, 2, 3].map(() => rnd() * 6.28); this.start(0, true)
  }

  has(id: RelicId): boolean { return this.relics.includes(id) }
  get parryWindow(): number { return LISTS.parry * (this.has('seal') ? 1.6 : 1) }
  get dashCool(): number { return LISTS.cool * (this.edict.dash ?? 1) }
  get outcome(): Outcome { return this.falls ? 'fallen' : !this.champion.breaks ? 'cornered' : this.hurtTotal > 0 ? 'bloodied' : 'flawless' }
  /** Seconds into this pass, and until the lances meet (below zero: since). */
  get into(): number { return this.time - LISTS.from[this.pass]! }
  get until(): number { return LISTS.hit[this.pass]! - this.time }
  get gap(): number { return this.ruler.z - this.champion.z }

  step(input: ClashInput): void {
    this.time += STEP; this.hitstop = Math.max(0, this.hitstop - STEP)
    if (this.pass < 2 && this.time >= LISTS.from[this.pass + 1]! - 1e-9) this.start(this.pass + 1)
    for (const v of ['parry', 'dash'] as const) this.buffer[v] = input[v] ? 0.12 : Math.max(0, this.buffer[v] - STEP)
    if (input.relic !== undefined) this.fire(input.relic)
    this.steer(input); this.act(input); this.guard(); this.ride()
    if (!this.met && this.until <= 1e-9) this.meet()
  }

  private start(pass: number, quiet = false): void {
    const r = this.ruler; const c = this.champion; this.pass = pass; this.met = false; this.told = false; this.tell = null; this.grade = null; this.shy = false; this.turnedAt = 9
    if (r.state === 'down') { this.hp = Math.round(this.maxHp * 0.3); this.bus.emit('up', {}) }
    r.state = 'free'; r.t = 9; r.cool = 0; this.touched = this.off = 9; r.spurs = this.has('spurs') ? 1 : 0
    if (c.state === 'broken') { c.state = 'dazed'; c.posture = this.max * 0.45 } else if (c.state !== 'dazed' || pass === 0) c.state = 'ride'
    c.t = 0
    const own = way(pass, this.into, LISTS.hit[pass]! - LISTS.from[pass]!); r.z = own + LISTS.reach / 2; c.z = -own - LISTS.reach / 2; r.v = c.v = pace(pass, 0)
    this.hand.x = (this.rnd() < 0.5 ? -1 : 1) * 0.5; this.hand.y = -0.36; this.spot = Math.floor(this.rnd() * LISTS.spots.length); this.next = (this.spot + 1 + Math.floor(this.rnd() * (LISTS.spots.length - 1))) % LISTS.spots.length
    this.look(); if (!quiet) this.bus.emit('charge', { pass })
  }

  /** Where he leaves himself open: Vance in one place, Gorgoroth's swings with his weight, the Regent changes his mind late. */
  private look(): void {
    const o = this.opening; const [x, y] = LISTS.spots[this.spot]!; const t = this.time
    o.r = LISTS.good * (this.shy || this.champion.state === 'dazed' ? 1.45 : 1)
    if (this.met) return
    if (this.court === 3 && this.turnedAt > 8 && this.until < LISTS.feint && this.champion.state !== 'dazed') { this.turnedAt = t; this.from.x = o.x; this.from.y = o.y; this.spot = this.next }
    const swing = this.shy || this.champion.state === 'dazed' ? 0.4 : [0, 0.04, 0.11, 0.05][this.court]!; const to = LISTS.spots[this.spot]!; const w = [0, 1.5, 2.6, 1.8][this.court]!
    const k = this.turnedAt > 8 ? 1 : soft((t - this.turnedAt) / 0.3); const [bx, by] = this.turnedAt > 8 ? [x, y] : [mix(this.from.x, to[0], k), mix(this.from.y, to[1], k)]
    const s = this.shy || this.champion.state === 'dazed' ? 0.03 : swing; o.x = bx + Math.sin(t * w + this.ph[2]!) * s; o.y = by + Math.sin(t * w * 1.31 + this.ph[3]!) * s * 0.7
  }

  /** How far the horse throws the point about: more the faster it goes and the harder it is driven. */
  get sway(): number { return (0.014 + 0.0038 * this.ruler.v + 0.008 * this.ruler.spurs) * (this.edict.steady ? 0.45 : 1) }

  /** The point is in the ring. */
  get inside(): boolean { return Math.hypot(this.aim.x - this.opening.x, this.aim.y - this.opening.y) <= this.opening.r + LISTS.edge }

  private steer(i: ClashInput): void {
    const h = this.hand; const [X, Y] = LISTS.field; const free = this.ruler.state !== 'down' && !this.met
    if (free) { h.x += i.x * LISTS.steer * STEP + (i.aim?.x ?? 0); h.y += -i.z * LISTS.steer * STEP + (i.aim?.y ?? 0); this.touched = i.x || i.z || i.aim ? 0 : this.touched + STEP; const o = this.opening; if (this.touched < 0.5 && Math.hypot(h.x - o.x, h.y - o.y) < o.r * 1.8) { const k = 1 - Math.exp(-LISTS.pull * STEP); h.x += (o.x - h.x) * k; h.y += (o.y - h.y) * k } }
    h.x = Math.max(-X, Math.min(X, h.x)); h.y = Math.max(-Y, Math.min(Y, h.y)); this.look(); if (this.met) return
    const t = this.time; const s = this.sway; const [a, b] = this.ph as [number, number]
    this.aim.x = h.x + s * (Math.sin(t * 5.3 + a) * 0.65 + Math.sin(t * 9.1 + b) * 0.35); this.aim.y = h.y + s * (Math.sin(t * 7.7 + b) * 0.65 + Math.sin(t * 12.7 + a) * 0.35); this.off = this.inside ? 0 : this.off + STEP
  }

  private act(i: ClashInput): void {
    const r = this.ruler; r.t += STEP; r.cool = Math.max(0, r.cool - STEP); const no = (what: 'cleave' | 'dash' | 'parry'): void => this.bus.emit('refused', { what })
    if (r.state === 'parry' && r.t > this.parryWindow + 0.12) { r.state = 'free'; r.t = 0 }
    if (r.state === 'lean' && r.t > LISTS.lean) { r.state = 'free'; r.t = 0 }
    if (r.state === 'down' || this.met) { if (i.cleave) no('cleave'); this.buffer.parry = this.buffer.dash = 0; return }
    if (i.cleave) { if (r.spurs >= LISTS.spurs || this.until < 0.35) no('cleave'); else { r.spurs++; this.bus.emit('spur', { n: r.spurs }) } }
    if (r.state !== 'free') return
    if (this.buffer.dash > 0) {
      this.buffer.dash = 0
      if (r.cool > 0) { no('dash'); return }
      r.state = 'lean'; r.t = 0; r.cool = this.dashCool; this.hand.x += 0.1; this.bus.emit('dash', { x: 1, z: 0 })
    } else if (this.buffer.parry > 0) { this.buffer.parry = 0; r.state = 'parry'; r.t = 0; this.bus.emit('parryUp', {}) }
  }

  /** His own lance: announced long enough ahead to answer it. */
  private guard(): void {
    const c = this.champion; const long = LISTS.warn[this.court] * (this.edict.windup ?? 1)
    if (!this.told && !this.met && this.until <= long && this.until > 0) {
      this.told = true; if (c.state !== 'ride') return
      const block = this.court === 1 ? this.pass !== 2 : this.court === 2 ? this.pass === 1 : this.rnd() < 0.5
      this.tell = { block, t: 0, long: this.until }; this.bus.emit('windup', { kind: block ? 'charge' : 'slam' })
    }
    if (this.tell) this.tell.t = Math.min(this.tell.long, this.tell.long - this.until)
  }

  private ride(): void {
    const r = this.ruler; const c = this.champion; const base = pace(this.pass, this.into); c.t += STEP
    // The driven horse is ahead of its time; the other makes up for it, so that the lances meet when the clock says.
    const extra = this.until > 0 ? Math.min(1.3, r.spurs * 0.45) * soft(this.into / 0.8) : 0; const held = this.hold
    r.v += (base + extra - r.v) * 0.2; c.v += (base - extra - c.v) * 0.2
    r.z -= (this.until > 0 ? base + extra : r.v) * STEP * held; c.z += (this.until > 0 ? base - extra : c.v) * STEP * held
  }
  /** After the lances met the world goes on slowly for a moment. */
  get hold(): number { const s = -this.until; return s < 0 ? 1 : 0.1 + 0.9 * soft((s - 0.16) / 0.3) }

  private meet(): void {
    this.met = true; const r = this.ruler; const c = this.champion; const tell = this.tell; this.tell = null; this.hitstop = 0.16
    if (r.state === 'down') return
    const d = Math.hypot(this.aim.x - this.opening.x, this.aim.y - this.opening.y); const wide = this.opening.r / LISTS.good
    this.grade = d <= LISTS.perfect * wide ? 'perfect' : this.inside || this.off <= LISTS.late ? 'good' : Math.abs(this.aim.x) < 0.42 && this.aim.y > -0.5 && this.aim.y < 0.72 ? 'glance' : 'miss'
    this.bus.emit('thrust', { grade: this.grade, z: c.z })
    if (this.grade !== 'miss') {
      const bonus = c.state === 'dazed'; const p = LISTS.power[this.grade] * (1 + LISTS.spurred * r.spurs) * (this.edict.cleave ?? 1) * (this.has('whetstone') ? 1.3 : 1) * (bonus ? 1.5 : 1)
      this.bus.emit('hit', { x: 0, z: c.z, heavy: this.grade !== 'glance', bonus }); this.press(p)
    }
    // Out of the saddle he strikes nobody.
    if (!tell || this.now() === 'broken') return
    if (r.state === 'lean') return
    if (tell.block && r.state === 'parry' && r.t <= this.parryWindow) {
      const perfect = r.t <= LISTS.parryPerfect; this.parries++; if (this.edict.parryHeal) this.heal(this.edict.parryHeal)
      this.bus.emit('parried', { x: 0, z: r.z, perfect, shot: false }); this.press((perfect ? 30 : 22) + (this.edict.reflect ? 18 : 0)); return
    }
    const real = Math.round(LISTS.damage[this.court] * (tell.block ? 1 : 1.2) * (this.edict.taken ?? 1)); this.hp = Math.max(0, this.hp - real); this.hurtTotal += real; r.state = 'hurt'; r.t = 0
    this.bus.emit('hurt', { x: 0, z: r.z, damage: real, fromX: 0, fromZ: c.z })
    if (this.hp <= 0) { this.falls++; r.state = 'down'; this.bus.emit('down', { x: 0, z: r.z }) }
  }
  /** (Read through a call: the thrust may just have changed it.) */
  private now(): string { return this.champion.state }

  private press(p: number): void {
    const c = this.champion; if (c.state === 'broken') return
    c.posture = Math.min(this.max, c.posture + p); if (c.posture < this.max) { if (this.met && c.state === 'ride') { c.state = 'reel'; c.t = 0 } return }
    if (!this.met) { c.posture = this.max - 1; return }
    c.breaks++; c.state = 'broken'; c.t = 0; this.bus.emit('broken', { x: 0, z: c.z })
  }
  heal(amount: number): void { const real = Math.min(amount, this.maxHp - this.hp); if (real > 0) { this.hp += real; this.bus.emit('heal', { amount: real }) } }

  private fire(slot: number): void {
    const id = this.relics[slot]; const c = this.champion
    if (!id || (id !== 'horn' && id !== 'phial') || this.used[slot] || this.ruler.state === 'down' || this.met) { this.bus.emit('refused', { what: 'active' }); return }
    this.used[slot] = true; this.shy = true; this.tell = null; this.told = true
    if (id === 'horn') this.bus.emit('horn', { x: 0, z: this.ruler.z }); else this.bus.emit('phial', { x: 0, z: c.z })
    this.press(id === 'horn' ? 14 : 24)
  }
}
