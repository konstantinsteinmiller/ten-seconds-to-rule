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

/** What the ruler can do beyond a cut. The heavy blow: held for up to `full` seconds, from `strong` on it hurls him about for half a second. The sword dance: `dots` hits in a row without being hit, then a cut from every side. */
export const MOVES = {
  heavy: { grip: 0.25, least: 0.5, full: 2, strong: 0.55, hit: 0.12, long: 0.46, power: [14, 60], reach: 3.3, walk: 0.42 },
  tumble: { long: 0.5, far: 1.7 },
  dance: { dots: 5, cuts: 8, first: 0.2, every: 0.155, last: 0.3, out: 0.26, power: 8, end: 22, r: 1.38, turn: 2.513 },
} as const
/** When each cut of the dance lands. */
export const CUTS: readonly number[] = Array.from({ length: MOVES.dance.cuts }, (_, i) => MOVES.dance.first + i * MOVES.dance.every + (i === MOVES.dance.cuts - 1 ? MOVES.dance.last - MOVES.dance.every : 0))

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

/** The duel with the lance: three charges, each decided when the lances meet (seconds of the phase). Lengths in metres. */
export const LISTS = {
  from: [0, 3.5, 6.8], hit: [2.6, 5.95, 9.2],
  /** [seconds into the pass, metres a second]: walk, trot, canter, gallop. */
  first: [[0, 1.5], [0.35, 1.9], [0.8, 3.7], [1.4, 5.8], [2.1, 8.6], [2.6, 8.9], [3.5, 6.2]], later: [[0, 4.2], [0.7, 5.8], [1.6, 8.6], [2.45, 9], [3.3, 6.2]],
  /** Saddle to saddle when the points arrive. */
  reach: 3.6, lane: 0.88,
  steer: 1.15, field: [0.72, 0.8], spots: [[-0.02, 0.6], [0.26, 0.12], [-0.28, 0.16], [0.03, -0.24]],
  /** Anywhere in the golden ring is a clean hit, `edge` over it and `late` seconds after it too: a finger is not a mouse. */
  good: 0.325, perfect: 0.14, edge: 0.05, late: 0.15, power: { perfect: 56, good: 48, glance: 12 }, spurs: 3, spurred: 0.12,
  /** What it takes to throw him: two clean hits, three (or two and the shield), three. */
  guard: { 1: 92, 2: 112, 3: 138 },
  /** Near the ring the point is drawn to it, as long as somebody steers. */
  pull: 1.6,
  warn: { 1: 1.15, 2: 1.05, 3: 0.92 }, feint: 1.55, damage: { 1: 24, 2: 26, 3: 23 },
  parry: 0.28, parryPerfect: 0.12, lean: 0.5, cool: 0.9,
} as const

/** The tale's pictures change here, and ask for a tap. */
export const VOWS = [2.7, 5.2, 8.0] as const
export const VOW_GOOD = 0.32
export const BEATS = [7.2, 4.2, 1.3] as const
export const BEAT_GOOD = 0.3
export const BEAT_PERFECT = 0.12
/** Level scales steady the hand: the beats of the sentence are this much wider. */
export const BEAT_STEADY = 1.4
/** A blow this early spoils the beat; earlier than that it is waved off. */
export const BEAT_SPOIL = 0.95
export const SIGIL_FROM = 2.5
export const SIGIL_LONG = 1.2
