import type { AttackKind, Court, DecreeId, Ending, Outcome, RelicId } from './data'
import type { Pretence, TrialId } from './trial'

/** OATH: the ten seconds that tell why anybody fights here. TRIAL: ten seconds between two courts. */
export type Phase = 'OATH' | 'TRIAL' | 'P0_DECREE' | 'P1_SATCHEL' | 'P2_CLASH' | 'P3_VERDICT' | 'P4_FINISHER' | 'P5_CORONATION'
/** What every court goes through. */
export const PHASES: readonly Phase[] = ['P0_DECREE', 'P1_SATCHEL', 'P2_CLASH', 'P3_VERDICT', 'P4_FINISHER', 'P5_CORONATION']

/** Everything the stage, the sound and the HUD can hear. Nothing they do comes back into the rules. */
export interface GameEvents {
  phase: { phase: Phase; court: Court }
  second: { left: number }
  half: { left: number }
  zero: { phase: Phase }
  pick: { index: number; id: DecreeId }
  seal: { id: DecreeId; early: boolean }
  relic: { id: RelicId; on: boolean }
  refused: { what: 'relic' | 'dash' | 'cleave' | 'parry' | 'active' | 'strike' | 'accuse' | 'dance' }
  lock: { early: boolean }
  swing: { combo: number }
  hit: { x: number; z: number; heavy: boolean; bonus: boolean }
  /** The heavy blow: being gathered, gathered in full, struck (`k` 0..1; `hit`: it found him). He is hurled about. */
  charging: Record<string, never>
  charged: Record<string, never>
  heavy: { k: number; hit: boolean; x: number; z: number }
  tumble: { x: number; z: number }
  /** Hits in a row without being hit, 0..5. The sword dance begins; one of its cuts lands. */
  glow: { n: number }
  dance: Record<string, never>
  cut: { index: number; last: boolean; x: number; z: number; yaw: number }
  parryUp: Record<string, never>
  parried: { x: number; z: number; perfect: boolean; shot: boolean }
  dash: { x: number; z: number }
  hurt: { x: number; z: number; damage: number; fromX: number; fromZ: number }
  windup: { kind: AttackKind }
  land: { kind: AttackKind; x: number; z: number }
  /** The lists: a charge begins, the spurs, the lances meet. */
  charge: { pass: number }
  spur: { n: number }
  thrust: { grade: 'perfect' | 'good' | 'glance' | 'miss'; z: number }
  /** In front of the court after the sentence. */
  call: { index: number; side: -1 | 1; grade: 'perfect' | 'good' | 'miss'; won: boolean }
  acclaimed: { done: number; goal: number; won: boolean }
  /** A word of the tale is answered. */
  vow: { index: number; good: boolean }
  broken: { x: number; z: number }
  down: { x: number; z: number }
  up: Record<string, never>
  horn: { x: number; z: number }
  phial: { x: number; z: number }
  ignite: Record<string, never>
  drag: { x: number; z: number }
  heal: { amount: number }
  outcome: { outcome: Outcome }
  sigilOpen: Record<string, never>
  sigil: Record<string, never>
  /** The scales: a weight is thrown, it lands, the beam strikes its stop, a while level. */
  heave: { id: number; side: -1 | 1 }
  weigh: { id: number; side: -1 | 1; mass: number }
  clank: { side: -1 | 1 }
  pip: { n: number; full: boolean }
  beat: { index: number; grade: 'perfect' | 'good' | 'miss'; mercy: boolean }
  sentence: { won: boolean; botched: boolean; mercy: boolean; ending?: Ending }
  retaliate: { damage: number }
  trial: { id: TrialId }
  toss: { id: number; kind: 'coin' | 'tomato'; x: number; z: number; side: 1 | -1; long: number }
  caught: { id: number; x: number; z: number; n: number }
  lost: { id: number }
  splat: { id: number; x: number; z: number; hit: boolean }
  round: { index: number; play: Pretence; who: number }
  accuse: { who: number; right: boolean }
  knife: { who: number }
  petition: { index: number; stamp: boolean; right: boolean }
  tried: { id: TrialId; done: number; goal: number; healed: number }
  score: { amount: number; why: ScoreWhy }
  wait: { what: 'retry' | 'end' }
}
export type ScoreWhy = 'early' | 'hit' | 'parry' | 'perfect' | 'broken' | 'clutch' | 'outcome' | 'sigil' | 'beat' | 'win' | 'trial' | 'scales' | 'thrust' | 'acclaim'

type Handler<K extends keyof GameEvents> = (e: GameEvents[K]) => void
export class Bus {
  private readonly all = new Map<keyof GameEvents, Handler<never>[]>()
  on<K extends keyof GameEvents>(type: K, fn: Handler<K>): void {
    const list = this.all.get(type) ?? []
    list.push(fn as Handler<never>)
    this.all.set(type, list)
  }
  emit<K extends keyof GameEvents>(type: K, e: GameEvents[K]): void {
    for (const fn of this.all.get(type) ?? []) (fn as Handler<K>)(e)
  }
}
/** Small seeded dice: the same reign can be played twice. */
export const dice = (seed: number) => (): number => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
