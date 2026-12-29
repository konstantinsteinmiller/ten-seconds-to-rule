/** Rules as data: courts, rulings, relics, attacks. Words live in src/text.ts. */
export type Court = 1 | 2 | 3
export type DecreeId = 'forgive' | 'levy' | 'ignore' | 'sanctuary' | 'ember' | 'vault' | 'ash' | 'stone' | 'mercy' | 'silence'
export type RelicId = 'seal' | 'flask' | 'spurs' | 'horn' | 'whetstone' | 'phial'
export type Ending = 'TRUE_SOVEREIGN' | 'IRON_TYRANT' | 'SHATTERED_CROWN'
export type Outcome = 'flawless' | 'bloodied' | 'cornered' | 'fallen'

/** What a ruling changes for one court. */
export interface Edict {
  tyranny: number
  cleave?: number; taken?: number; parryHeal?: number; score?: number
  reflect?: boolean; dash?: number; windup?: number; slots?: number; steady?: boolean; mute?: boolean; angry?: boolean; chained?: boolean
}
export const EDICTS: Record<DecreeId, Edict> = {
  forgive: { tyranny: -1, parryHeal: 10 },
  levy: { tyranny: 1, cleave: 1.35 },
  ignore: { tyranny: 0, mute: true, score: 1.3 },
  sanctuary: { tyranny: -1, reflect: true },
  ember: { tyranny: 0, dash: 0.55, windup: 0.8, score: 1.3 },
  vault: { tyranny: 1, slots: 1 },
  ash: { tyranny: 1, cleave: 1.7, taken: 1.5 },
  stone: { tyranny: 0, steady: true },
  mercy: { tyranny: -1 },
  silence: { tyranny: 1, angry: true, windup: 0.86, taken: 1.15, chained: true },
}
export const DECREES: Record<Court, [DecreeId, DecreeId, DecreeId]> = {
  1: ['forgive', 'levy', 'ignore'], 2: ['sanctuary', 'ember', 'vault'], 3: ['ash', 'stone', 'mercy'],
}

export const RELICS: Record<RelicId, { active: boolean }> = {
  seal: { active: false }, flask: { active: false }, spurs: { active: false },
  horn: { active: true }, whetstone: { active: false }, phial: { active: true },
}
export const VAULT: Record<Court, RelicId[]> = {
  1: ['seal', 'flask', 'spurs', 'horn'],
  2: ['seal', 'flask', 'spurs', 'horn', 'whetstone'],
  3: ['seal', 'flask', 'spurs', 'horn', 'whetstone', 'phial'],
}
export const SLOTS = 2

export type AttackKind = 'sweep' | 'slam' | 'charge' | 'pendulum' | 'sigils' | 'ember' | 'drag'
/** The champion's ten seconds. `at`: when the wind-up starts. */
export const PATTERNS: Record<Court, { at: number; kind: AttackKind }[]> = {
  1: [{ at: 1.3, kind: 'sweep' }, { at: 4.1, kind: 'sweep' }, { at: 7.0, kind: 'slam' }],
  2: [{ at: 0.9, kind: 'charge' }, { at: 2.6, kind: 'ember' }, { at: 3.2, kind: 'sigils' }, { at: 4.9, kind: 'charge' }, { at: 6.4, kind: 'ember' }, { at: 6.9, kind: 'sigils' }, { at: 8.0, kind: 'charge' }],
  3: [{ at: 0.8, kind: 'pendulum' }, { at: 3.7, kind: 'slam' }, { at: 5.3, kind: 'pendulum' }, { at: 7.0, kind: 'drag' }, { at: 7.6, kind: 'slam' }],
}
export const POSTURE: Record<Court, number> = { 1: 90, 2: 112, 3: 150 }

export const ARENA = 4.6
/** Court 3: the outer floor burns from here out, for the second half of the clash. */
export const FIRE_FROM = 3.45
export const FIRE_AT = 5
export const FIRE_WARN = 1.2

export const SHAPES = {
  sweep: { reach: 3.1, half: 1.2, windup: 1.05, recover: 0.75, damage: 24 },
  pendulum: { reach: 3.0, half: 1.05, windup: 0.95, next: 0.56, recover: 0.85, damage: 16 },
  slam: { reach: 2.3, windup: 1.2, leap: 0.42, recover: 1.05, damage: 30 },
  charge: { long: 6.6, half: 0.85, windup: 0.9, run: 0.34, recover: 1.0, damage: 24 },
  sigil: { reach: 1.25, windup: 1.05, gap: 0.24, damage: 16 },
  ember: { half: 0.42, windup: 0.75, speed: 9, damage: 14 },
} as const

export const BEATS = [7.2, 4.2, 1.3] as const
export const BEAT_GOOD = 0.3
export const BEAT_PERFECT = 0.12
/** Level scales steady the hand: the beats of the sentence are this much wider. */
export const BEAT_STEADY = 1.4
/** A blow this early spoils the beat; earlier than that it is waved off. */
export const BEAT_SPOIL = 0.95
export const SIGIL_FROM = 2.5
export const SIGIL_LONG = 1.2
