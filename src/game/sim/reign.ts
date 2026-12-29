import { Bus, dice, PHASES, type Phase, type ScoreWhy } from './bus'
import { Acclaim } from './acclaim'
import { Clash, type ClashInput } from './clash'
import { PhaseClock } from './clock'
import { Joust, type Duel } from './joust'
import { Scales } from './scales'
import { Trial, type TrialId, type TrialInput } from './trial'
import { BEATS, BEAT_GOOD, BEAT_PERFECT, BEAT_SPOIL, BEAT_STEADY, DECREES, EDICTS, RELICS, SIGIL_FROM, SIGIL_LONG, SLOTS, VAULT, VOWS, VOW_GOOD, type Court, type DecreeId, type Edict, type Ending, type Outcome, type RelicId } from './data'

/** What a court starts from. Saved, so a reign goes on where the page was closed. */
export interface CourtStart { court: Court; hp: number; tyranny: number; score: number; parries: number; clutches: number; retries: number; /** his guard is cracked this far already: everything thrown at the ruler was turned away */ cracked?: number }
export const FRESH: CourtStart = { court: 1, hp: 100, tyranny: 0, score: 0, parries: 0, clutches: 0, retries: 0 }
export type BeatGrade = 'perfect' | 'good' | 'miss'
export interface Sentence { won: boolean; botched: boolean; mercy: boolean; ending?: Ending }

/** `oath`: the story first. `trials`: what waits between the courts. `crowd`: how many stand in the hall. `lances`: which duels are fought with the lance, every second one (0: from the first, 1: from the second; left out: none). */
export interface Ways { oath?: boolean; trials?: readonly [TrialId, TrialId]; crowd?: number; lances?: number }
export type ReignInput = ClashInput & TrialInput & { /** in front of the court: a hand to this side */ call?: -1 | 1 }
const IDLE: ReignInput = { x: 0, z: 0 }

/** One reign: three courts of six phases, ten seconds each. */
export class Reign {
  readonly clock: PhaseClock
  phase: Phase = 'P0_DECREE'
  /** false until the first input: the first ruling waits for its ruler. */
  running = false
  waiting: 'retry' | 'end' | null = null
  start: CourtStart
  court: Court; hp: number; tyranny: number; score: number; parries: number; clutches: number; retries: number
  picked = -1
  decree: DecreeId | null = null
  slotted: RelicId[] = []
  clash: Clash | null = null
  joust: Joust | null = null
  acclaim: Acclaim | null = null
  trial: Trial | null = null
  scales: Scales | null = null
  outcome: Outcome | null = null
  sigil: 'closed' | 'open' | 'taken' = 'closed'
  beats: (BeatGrade | null)[] = [null, null, null]
  mercies = 0
  sentence: Sentence | null = null
  private clutched = false
  private cheered = 0
  private readonly rnd: () => number

  constructor(readonly bus: Bus, from: CourtStart = FRESH, private readonly seed = 1, private readonly ways: Ways = {}) {
    this.start = { ...from }
    this.court = from.court; this.hp = from.hp; this.tyranny = from.tyranny; this.score = from.score
    this.parries = from.parries; this.clutches = from.clutches; this.retries = from.retries
    this.rnd = dice(seed)
    this.clock = new PhaseClock({
      second: left => bus.emit('second', { left }),
      half: left => bus.emit('half', { left }),
      zero: () => bus.emit('zero', { phase: this.phase }),
    })
    bus.on('hit', e => this.add(e.bonus ? 40 : e.heavy ? 20 : 10, 'hit'))
    bus.on('parried', e => { this.parries++; this.add(e.perfect ? 100 : 60, e.perfect ? 'perfect' : 'parry'); this.clutch() })
    bus.on('caught', () => this.add(40, 'trial')); bus.on('petition', e => { if (e.right) this.add(40, 'trial') }); bus.on('accuse', e => { if (e.right) this.add(150, 'trial') })
    bus.on('pip', e => { this.add(30, 'scales'); if (e.full) this.add(300, 'scales') })
    bus.on('thrust', e => { if (e.grade === 'perfect' || e.grade === 'good') this.add(e.grade === 'perfect' ? 120 : 60, 'thrust') })
    bus.on('call', e => { if (e.grade !== 'miss') this.add(e.grade === 'perfect' ? 60 : 40, 'acclaim') })
    bus.on('broken', () => { this.add(300, 'broken'); this.clutch() })
  }

  /** The fight of this court, with whatever weapon. */
  get duel(): Duel | null { return this.joust ?? this.clash }
  /** Is this court's duel ridden? */
  get lists(): boolean { const l = this.ways.lances; return l !== undefined && (this.court - 1 + l) % 2 === 0 }
  get edict(): Edict { return this.decree ? EDICTS[this.decree] : { tyranny: 0 } }
  get maxHp(): number { return this.slotted.includes('seal') ? 85 : 100 }
  get slots(): number { return SLOTS + (this.edict.slots ?? 0) }
  /** What lies in the chest this court; `chained`: silence cost the crown this one. */
  get vault(): { id: RelicId; chained: boolean }[] {
    const all = VAULT[this.court]
    return all.map((id, i) => ({ id, chained: !!this.edict.chained && i === all.length - 1 }))
  }
  /** Beats the sentence needs. */
  get needed(): number { return this.outcome === 'fallen' && !this.duel?.champion.breaks ? 2 : 1 }
  /** How far off a beat a blow may be. */
  get good(): number { return BEAT_GOOD * (this.scales?.full ? BEAT_STEADY : 1) }
  get landed(): number { return this.beats.filter(b => b === 'good' || b === 'perfect').length }

  /** Open the hall: the first phase is announced. */
  open(): void { this.enter(this.ways.oath && this.court === 1 ? 'OATH' : 'P0_DECREE') }
  begin(): void { this.running = true }

  /** The story is known: on to the first ruling. */
  skipOath(): void { if (this.phase === 'OATH' && this.running) this.enter('P0_DECREE') }

  /** The tale asks for a word at each turn of its pictures. */
  readonly vows: (boolean | null)[] = [null, null, null]
  vow(): void {
    if (this.phase !== 'OATH' || !this.running) return
    const i = this.vows.indexOf(null); if (i < 0 || this.clock.elapsed < VOWS[i]! - 1.3) return
    this.swear(i, Math.abs(this.clock.elapsed - VOWS[i]!) <= VOW_GOOD)
  }
  private swear(index: number, good: boolean): void { this.vows[index] = good; if (good) this.add(50, 'acclaim'); this.bus.emit('vow', { index, good }) }

  step(input: ReignInput = IDLE): void {
    if (!this.running || this.waiting) return
    if (this.phase === 'P2_CLASH' && this.duel) { this.duel.step(input); this.hp = this.duel.hp }
    if (this.phase === 'P5_CORONATION') this.acclaim?.step(input.call)
    if (this.phase === 'TRIAL') this.trial?.step(1 / 60, input)
    if (this.phase === 'P3_VERDICT') this.scales?.step(1 / 60, input.x)
    const over = this.clock.step()
    if (this.phase === 'OATH') { const i = this.vows.indexOf(null); if (i >= 0 && this.clock.elapsed > VOWS[i]! + VOW_GOOD) this.swear(i, false) }
    if (this.phase === 'P3_VERDICT') this.watchSigil()
    if (this.phase === 'P4_FINISHER') this.watchBeats()
    if (over) this.next()
  }

  // ── what the player does ──

  pick(index: number): void {
    const id = DECREES[this.court][index]
    if (this.phase !== 'P0_DECREE' || this.decree || !id) return
    this.begin()
    if (this.picked === index) { this.seal(true); return }
    this.picked = index
    this.bus.emit('pick', { index, id })
    this.clutch()
  }

  toggle(id: RelicId): void {
    if (this.phase !== 'P1_SATCHEL' || this.clock.rushing) return
    const at = this.slotted.indexOf(id)
    if (at >= 0) { this.slotted.splice(at, 1); this.bus.emit('relic', { id, on: false }); return }
    const tile = this.vault.find(v => v.id === id)
    if (!tile || tile.chained || this.slotted.length >= this.slots) { this.bus.emit('refused', { what: 'relic' }); return }
    this.slotted.push(id)
    this.bus.emit('relic', { id, on: true })
    this.clutch()
  }

  /** Close the satchel early: the clock races and the crown is paid for its haste. */
  close(): void {
    if (this.phase !== 'P1_SATCHEL' || this.clock.rushing) return
    this.haste()
  }

  interrupt(): void {
    if (this.sigil !== 'open') { this.bus.emit('refused', { what: 'strike' }); return }
    this.sigil = 'taken'
    this.bus.emit('sigil', {})
    this.add(500, 'sigil')
  }

  strike(mercy: boolean): void {
    if (this.phase !== 'P4_FINISHER') return
    const left = this.clock.remaining
    const i = this.beats.findIndex(b => b === null)
    const off = i < 0 ? 99 : Math.abs(left - BEATS[i]!)
    if (off > BEAT_SPOIL) { this.bus.emit('refused', { what: 'strike' }); return }
    const grade: BeatGrade = off <= BEAT_PERFECT ? 'perfect' : off <= this.good ? 'good' : 'miss'
    this.judge(i, grade, mercy)
  }

  /** After a mockery: the same court again. After an ending: a new reign (the caller builds it). */
  retry(): void {
    if (this.waiting !== 'retry') return
    const s = this.start
    this.waiting = null
    this.hp = 100; this.tyranny = s.tyranny; this.score = s.score; this.parries = s.parries; this.clutches = s.clutches
    this.retries++
    this.start = { ...s, hp: 100, retries: this.retries }
    this.clear()
    this.enter('P0_DECREE')
  }

  // ── inside ──

  private enter(phase: Phase): void {
    this.phase = phase
    this.clutched = false
    this.clock.restart()
    if (phase === 'P2_CLASH') {
      this.hp = Math.min(this.hp, this.maxHp)
      const how = [this.bus, this.court, this.edict, [...this.slotted], this.hp, this.maxHp, this.rnd] as const
      if (this.lists) this.joust = new Joust(...how); else this.clash = new Clash(...how)
      this.duel!.champion.posture = (this.start.cracked ?? 0) * this.duel!.max
    }
    if (phase === 'TRIAL') this.trial = new Trial(this.bus, (this.ways.trials ?? ['tithe', 'traitors'])[this.court === 1 ? 0 : 1], this.rnd, this.ways.crowd)
    this.bus.emit('phase', { phase, court: this.court })
    if (this.joust && phase === 'P2_CLASH') this.bus.emit('charge', { pass: 0 })
    if (this.trial && phase === 'TRIAL') this.bus.emit('trial', { id: this.trial.id })
    if (phase === 'P3_VERDICT') this.verdict()
    if (phase === 'P5_CORONATION') this.crown()
  }

  private next(): void {
    if (this.phase === 'OATH') { this.enter('P0_DECREE'); return }
    if (this.phase === 'TRIAL') { this.tried(); return }
    if (this.phase === 'P0_DECREE' && !this.decree) this.seal(false)
    if (this.phase === 'P1_SATCHEL') this.bus.emit('lock', { early: false })
    if (this.phase === 'P2_CLASH') this.outcome = this.duel!.outcome
    if (this.phase !== 'P5_CORONATION') { this.enter(PHASES[PHASES.indexOf(this.phase) + 1]!); return }
    const a = this.acclaim; if (a) { this.bus.emit('acclaimed', { done: a.done, goal: a.goal, won: a.won }); this.cheered = a.won ? a.done : 0; if (!a.won) this.start = { ...this.start, cracked: a.done >= a.goal ? 0.3 : a.done >= a.goal / 2 ? 0.15 : 0 } }
    if (this.sentence!.ending) { this.waiting = 'end'; this.bus.emit('wait', { what: 'end' }); return }
    if (!this.sentence!.won) { this.waiting = 'retry'; this.bus.emit('wait', { what: 'retry' }); return }
    this.clear()
    this.enter('TRIAL')
  }

  /** The trial is over: what it paid, and the next court. */
  private tried(): void {
    const t = this.trial!; const healed = Math.min(Math.round(25 * Math.min(1, t.done / t.goal)), 100 - Math.min(100, this.hp))
    if (t.done >= t.goal) this.add(300, 'trial')
    this.hp += healed; this.bus.emit('tried', { id: t.id, done: t.done, goal: t.goal, healed })
    this.trial = null
    this.court = (this.court + 1) as Court
    this.hp = Math.min(100, Math.max(this.hp, 1) + 30 + this.cheered * 2); this.cheered = 0
    this.start = { court: this.court, hp: this.hp, tyranny: this.tyranny, score: this.score, parries: this.parries, clutches: this.clutches, retries: this.retries }
    this.clear()
    this.enter('P0_DECREE')
  }

  private clear(): void {
    this.picked = -1; this.decree = null; this.slotted = []; this.clash = null; this.joust = null; this.acclaim = null; this.scales = null; this.outcome = null
    this.sigil = 'closed'; this.beats = [null, null, null]; this.mercies = 0; this.sentence = null
  }

  private haste(): void {
    this.add(Math.round(this.clock.remaining * 20), 'early')
    this.clock.rushing = true
  }

  private seal(early: boolean): void {
    this.decree = this.picked < 0 ? 'silence' : DECREES[this.court][this.picked]!
    this.tyranny += this.edict.tyranny
    if (early) this.haste()
    this.bus.emit('seal', { id: this.decree, early })
  }

  private verdict(): void {
    const o = this.outcome!
    this.scales = new Scales(this.bus, this.court, o, this.seed * 31 + this.court * 7 + this.retries)
    this.bus.emit('outcome', { outcome: o })
    this.add({ flawless: 600, bloodied: 300, cornered: 100, fallen: 0 }[o], 'outcome')
    if (this.slotted.includes('flask') && this.hp < this.maxHp * 0.5) {
      const real = Math.min(35, this.maxHp - this.hp)
      this.hp += real
      this.bus.emit('heal', { amount: real })
    }
  }

  private watchSigil(): void {
    const t = this.clock.elapsed
    if (this.outcome !== 'flawless') return
    if (this.sigil === 'closed' && t >= SIGIL_FROM && t < SIGIL_FROM + SIGIL_LONG) { this.sigil = 'open'; this.bus.emit('sigilOpen', {}) } else if (this.sigil === 'open' && t >= SIGIL_FROM + SIGIL_LONG) this.sigil = 'closed'
  }

  private watchBeats(): void {
    const i = this.beats.findIndex(b => b === null)
    if (i >= 0 && this.clock.remaining < BEATS[i]! - this.good) this.judge(i, 'miss', false)
  }

  private judge(index: number, grade: BeatGrade, mercy: boolean): void {
    this.beats[index] = grade
    if (grade !== 'miss') {
      if (mercy) this.mercies++
      this.add(grade === 'perfect' ? 250 : 150, 'beat')
    }
    this.bus.emit('beat', { index, grade, mercy })
  }

  private crown(): void {
    const landed = this.landed
    const mercy = landed > 0 && this.mercies * 2 > landed
    const lost = this.outcome === 'bloodied' || this.outcome === 'flawless' ? false : landed < this.needed
    const botched = landed === 0
    let won = !lost
    if (botched && won) {
      this.hp -= 30
      this.bus.emit('retaliate', { damage: 30 })
      if (this.hp <= 0) { this.hp = 0; won = false }
    }
    if (won && !botched) this.tyranny += mercy ? -1 : 1
    if (won) this.add(500 * this.court, 'win')
    let ending: Ending | undefined
    if (this.court === 3) {
      ending = !won || botched ? 'SHATTERED_CROWN' : this.decree === 'mercy' && mercy ? 'TRUE_SOVEREIGN' : this.tyranny >= 2 ? 'IRON_TYRANT' : 'TRUE_SOVEREIGN'
      if (ending === 'SHATTERED_CROWN') won = false
    }
    this.sentence = { won, botched, mercy, ending }; this.acclaim = new Acclaim(this.bus, won, dice(this.seed * 17 + this.court * 5 + this.retries))
    this.bus.emit('sentence', this.sentence)
  }

  private clutch(): void {
    if (this.clutched || !this.running || this.clock.rushing || this.clock.remaining > 1) return
    this.clutched = true
    this.clutches++
    this.add(150, 'clutch')
  }

  private add(amount: number, why: ScoreWhy): void {
    const real = Math.round(amount * (this.edict.score ?? 1))
    if (!real) return
    this.score += real
    this.bus.emit('score', { amount: real, why })
  }

  /** Can this slot be fired in the clash? */
  static active(id: RelicId): boolean { return RELICS[id].active }
}
