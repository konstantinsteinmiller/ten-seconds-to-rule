import type { Phase } from '../sim/bus'
import type { VoiceName } from './synth'

/** 96 beats a minute: a phase of ten seconds is sixteen beats, four bars. Time is counted in sixteenths, 0..63. */
export const STEPS = 64
export const STEP_SECONDS = 10 / STEPS
export interface Note { v: VoiceName; /** semitones from A3 */ n: number; g: number }
export type Mood = 'win' | 'iron' | 'loss'

// D minor: semitones from A3 (D4 = +5)
const D = 5; const CHORDS = { dm: [-7, 0, 5, 8], bb: [-11, 1, 5, 10], c: [-9, 3, 7, 10], a: [-12, 0, 4, 7], gm: [-14, -2, 5, 10], f: [-4, 3, 8, 12], dM: [-7, 0, 5, 9], g: [-14, 2, 5, 10], aM: [-12, 4, 7, 12] }
type Chord = keyof typeof CHORDS
const at = <T>(list: T[], i: number): T => list[((i % list.length) + list.length) % list.length]!

/** Brings every phase to about the same loudness (measured, around −23 LUFS, some 6 under the Herald). */
export const levelOf = (phase: Phase, mood: Mood): number => (phase === 'P1_SATCHEL' || phase === 'TRIAL' ? 1.9 : phase === 'P3_VERDICT' || phase === 'OATH' ? 1.7 : phase === 'P0_DECREE' || phase === 'P4_FINISHER' ? 1.3 : phase === 'P5_CORONATION' && mood === 'loss' ? 2.2 : 1)

/** What sounds on this sixteenth. Same input, same music. */
export const notesAt = (phase: Phase, step: number, court: number, mood: Mood): Note[] => {
  const out: Note[] = []; const add = (v: VoiceName, n: number, g: number): void => { out.push({ v, n, g }) }
  const bar = Math.floor(step / 16); const s = step % 16; const chords = (list: Chord[]): number[] => CHORDS[at(list, bar)]
  if (phase === 'P0_DECREE') {
    const c = chords(['dm', 'bb', court === 3 ? 'gm' : 'c', 'a'])
    if (step === 0) for (const n of [D - 24, D - 12, D - 5, D]) add('brass', n, 0.42)
    if (s === 0) { add('low', c[0]!, 0.42); add('pad', c[1]!, 0.3); add('pad', c[2]!, 0.24) }
    if (s % 2 === 0 && step > 3) add('lute', at(c, [0, 2, 1, 3, 2, 1, 3, 2][s / 2]!) + (s === 6 || s === 12 ? 12 : 0), s % 8 === 0 ? 0.42 : 0.28)
    if (step >= 48 && s % 4 === 0) add('drum', 0, 0.3 + s * 0.02)
  } else if (phase === 'OATH') {
    const c = chords(['dm', 'bb', 'gm', 'a']); if (s === 0) { add('low', c[0]!, 0.4); add('pad', c[1]!, 0.34); add('pad', c[2]!, 0.28); add('bell', c[2]!, 0.2) }
    if (s % 4 === 0) add('lute', at(c, s / 4) + 12, 0.24); if (bar === 2 && s % 4 === 0) add('drum', -4, 0.34); if (step === 48) for (const n of [D - 12, D - 5, D]) add('brass', n, 0.4)
  } else if (phase === 'TRIAL') {
    // A romp: the lute runs, the tambourine laughs.
    const c = chords(['dM', 'g', 'dM', 'aM']); const tune = [[12, 14, 16, 12], [14, 10, 14, 17], [16, 12, 9, 12], [11, 14, 16, 19]][bar]!
    if (s % 4 === 0) add('low', c[0]! + (s % 8 ? 7 : 0), 0.34); if (s % 2 === 0) add('lute', at(tune, s / 2) + (s > 7 ? -2 : 0), 0.36); if (s % 4 === 2) { add('frame', 0, 0.3); add('lute', c[2]!, 0.2) }
    if (s % 2 === 1) add('shaker', 0, 0.32); if (s === 0 || s === 8) add('drum', 2, 0.36); if (bar === 3 && s % 4 === 0) add('bell', D + 12, 0.2)
  } else if (phase === 'P1_SATCHEL') {
    const c = chords(['dm', 'dm', 'gm', 'a'])
    if (s === 0) add('low', c[0]!, 0.36)
    if (s % 2 === 0) add('lute', at(c, [0, 1, 2, 1, 3, 2, 1, 2][s / 2]!) + 12, 0.32)
    if (s % 4 === 2) add('lute', c[0]! + 12, 0.22)
    if (s % 4 === 0) add('frame', 0, 0.26); if (s % 2 === 1 && bar > 1) add('shaker', 0, 0.3)
    if (bar === 3 && s % 2 === 0) add('frame', 2 + s * 0.4, 0.2 + s * 0.02)
  } else if (phase === 'P2_CLASH') {
    const c = chords(court === 1 ? ['dm', 'c', 'bb', 'a'] : court === 2 ? ['dm', 'dm', 'gm', 'a'] : ['dm', 'bb', 'gm', 'a'])
    const beat = court === 1 ? [0, 3, 6, 8, 11, 14] : court === 2 ? [0, 2, 3, 6, 8, 10, 11, 14] : [0, 2, 4, 6, 7, 8, 10, 12, 14, 15]
    if (beat.includes(s)) add('drum', s === 0 || s === 8 ? 0 : 3, s === 0 ? 0.62 : s === 8 ? 0.5 : 0.3)
    if (s % 4 === 2 || (court > 1 && s % 2 === 0)) add('frame', 0, 0.22); if (s % 2 === 1) add('shaker', 0, 0.28)
    if (s % 4 === 0) add('low', c[0]!, s === 0 ? 0.5 : 0.34); else if (s % 4 === 2) add('low', c[0]! + (court === 3 ? 1 : 0), 0.24)
    const tune = [[D, D, 8, 7], [7, 7, 10, 8], [5, 8, 10, 8], [4, 7, 9, 10]][bar]!
    if ([0, 6, 10, 12].includes(s)) add('brass', at(tune, [0, 6, 10, 12].indexOf(s)) + (court === 3 ? 0 : -0), 0.36)
    if (court > 1 && s % 2 === 0) add('lute', at(c, s / 2) + 12, 0.22)
    if (court === 3 && bar >= 2 && s === 8) { add('brass', at(tune, 2) + 12, 0.24); add('pad', c[2]! + 12, 0.22) }
  } else if (phase === 'P3_VERDICT') {
    const c = chords(['dm', 'bb', 'gm', 'a'])
    if (s === 0) { add('pad', c[1]!, 0.36); add('pad', c[2]!, 0.3); add('low', c[0]!, 0.34) }
    if (s === 0 || s === 10) add('drum', -4, 0.34)
    if ([4, 8, 11].includes(s)) add('lute', at(c, s) + 12, 0.24)
  } else if (phase === 'P4_FINISHER') {
    // Every beat of the sentence (2.8, 5.8, 8.7 s) lands on a sixteenth near 18, 37 and 56.
    const until = [18, 37, 56].find(b => step <= b)
    if (s === 0) { add('low', D - 24 + bar, 0.4); add('pad', D - 12 + bar, 0.3) }
    if (step % 8 === 0 || step % 8 === 1) add('drum', -3, step % 8 ? 0.26 : 0.42)
    if (until !== undefined && until - step < 7 && until > step) add('frame', (7 - until + step) * 0.6, 0.12 + (7 - until + step) * 0.045)
    if (until === step) { add('brass', D, 0.4); add('brass', D - 12, 0.4) }
  } else if (mood === 'loss') {
    // The mockery: two bassoons with no respect.
    const tune = [5, 9, 8, 7, 5, 4, 3, 2]; const c = chords(['dm', 'gm', 'a', 'dm'])
    if (s % 4 === 0) add('bassoon', c[0]! + (s % 8 ? 7 : 0), 0.5); if (s % 4 === 2) { add('bassoon', c[2]!, 0.26); add('frame', 0, 0.16) }
    if (s % 2 === 0 && s < 12) add('bassoon', at(tune, s / 2 + bar) + 12, 0.34); if (s === 12) add('brass', [5, 4, 3, 2][bar]!, 0.3); if (s === 14) add('brass', [4, 3, 2, 1][bar]!, 0.26)
  } else if (mood === 'iron') {
    const c = chords(['dm', 'bb', 'gm', 'a']); if (s % 8 === 0) add('drum', -5, 0.6)
    if (s === 0) { add('low', c[0]!, 0.5); add('low', c[0]! + 7, 0.3); add('pad', c[1]!, 0.34); add('brass', c[2]! - 12, 0.4) } if (s === 8) add('bell', D - 12, 0.3)
  } else {
    const c = chords(['dM', 'g', 'aM', 'dM']); const tune = [[5, 9, 12, 14], [14, 12, 10, 9], [7, 9, 12, 16], [17, 12, 14, 17]][bar]!
    if (s === 0) for (const n of c.slice(0, 3)) add('low', n, 0.3); if ([0, 4, 8, 12].includes(s)) add('brass', at(tune, s / 4), 0.46); if (s === 0 || s === 8) add('bell', c[2]! + 12, 0.24)
    if (s % 2 === 0) add('lute', at(c, [0, 2, 3, 2, 1, 3, 2, 3][s / 2]!) + 12, 0.32)
    if ([0, 6, 8, 14].includes(s)) add('drum', 0, 0.44); if (s % 4 === 2) add('frame', 0, 0.28); if (s % 2 === 1) add('shaker', 0, 0.26)
  }
  return out
}
