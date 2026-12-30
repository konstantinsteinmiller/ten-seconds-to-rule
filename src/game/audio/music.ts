import type { Phase } from '../sim/bus'
import type { Mood } from './score'

/** Each track is six phrases of ten seconds, as long as a phase, and is one endless loop of sixty. */
export const PHRASE = 10
export const TRACK = 60
/** The files hold this much of the loop once more before its start and after its end, so the turn never touches the file's own edges. */
export const LEAD = 0.25
export type Track = 'play' | 'boss'
export type Sting = Mood
export const TRACKS: readonly Track[] = ['play', 'boss']
export const STINGS: readonly Sting[] = ['win', 'loss', 'iron']

/** Which phrase belongs to a phase. Courts take turns with the two halves, so a coronation runs on into the next ruling. */
export const spotOf = (phase: Phase, court: number): { track: Track; at: number } => {
  const half = court % 2 ? 0 : 3
  switch (phase) {
    case 'OATH': return { track: 'play', at: 3 * PHRASE }
    case 'P0_DECREE': return { track: 'play', at: half * PHRASE }
    case 'P1_SATCHEL': return { track: 'play', at: (half + 1) * PHRASE }
    case 'TRIAL': return { track: 'play', at: ((half + 3) % 6 + 1) * PHRASE }
    case 'P2_CLASH': return { track: 'boss', at: half * PHRASE }
    case 'P3_VERDICT': return { track: 'boss', at: (half + 1) * PHRASE }
    case 'P4_FINISHER': return { track: 'boss', at: (half + 2) * PHRASE }
    case 'P5_CORONATION': return { track: 'play', at: (half + 2) * PHRASE }
  }
}
/** Set by measurement in the running game: some 6 dB under the blows, 4 under the Herald. */
const LOUD = 2.4
const wrap = (t: number): number => ((t % TRACK) + TRACK) % TRACK
/** How far two places on the loop are apart, the short way round. */
export const apart = (a: number, b: number): number => { const d = wrap(a - b); return Math.min(d, TRACK - d) }

/** Plays the tracks: always at the phrase of the phase, behind a wall when the game is paused or the court is lost. */
export class Music {
  private readonly ctx: AudioContext; private readonly wall: BiquadFilterNode; private readonly level: GainNode; private readonly rest: GainNode; private readonly stings: GainNode
  private on: { track: Track; src: AudioBufferSourceNode; gain: GainNode; zero: number } | null = null
  private single: { src: AudioBufferSourceNode; gain: GainNode } | null = null

  constructor(to: GainNode, private readonly take: (name: string) => AudioBuffer | undefined) {
    const c = this.ctx = to.context as AudioContext
    this.level = c.createGain(); this.level.gain.value = LOUD; this.level.connect(to)
    this.wall = c.createBiquadFilter(); this.wall.type = 'lowpass'; this.wall.Q.value = 0.4; this.wall.frequency.value = 18000; this.wall.connect(this.level)
    this.rest = c.createGain(); this.rest.connect(this.wall)
    this.stings = c.createGain(); this.stings.gain.value = 2.9; this.stings.connect(to)
  }
  /** Where on the loop the track is now, or null while nothing plays. */
  get place(): { track: Track; at: number } | null { return this.on && { track: this.on.track, at: wrap(this.ctx.currentTime - this.on.zero) } }

  /** Go to this place, unless the music is there already. False while the file is still on its way. */
  go(track: Track, at: number, slack = 0.03, fade = 0.09): boolean {
    const now = this.place; if (now?.track === track && apart(now.at, at) <= slack) return true
    const b = this.take(track); if (!b) return false
    const c = this.ctx; const t = c.currentTime + 0.01; const src = c.createBufferSource(); src.buffer = b; src.loop = true; src.loopStart = LEAD; src.loopEnd = LEAD + TRACK
    const gain = c.createGain(); gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(1, t + (this.on ? fade * 0.3 : 0.02)); src.connect(gain); gain.connect(this.rest)
    src.start(t, LEAD + wrap(at + 0.01)); this.drop(this.on, t, fade); this.on = { track, src, gain, zero: t - wrap(at + 0.01) }
    return true
  }
  private drop(p: { src: AudioBufferSourceNode; gain: GainNode } | null, t: number, fade: number): void { if (!p) return; p.gain.gain.cancelScheduledValues(t); p.gain.gain.setValueAtTime(1, t); p.gain.gain.linearRampToValueAtTime(0, t + fade); p.src.stop(t + fade + 0.05) }
  /** Behind the wall: dull and lower. */
  mood(m: 'full' | 'paused' | 'lost'): void { const t = this.ctx.currentTime; this.wall.frequency.setTargetAtTime(m === 'full' ? 18000 : m === 'lost' ? 900 : 620, t, 0.09); this.level.gain.setTargetAtTime(m === 'full' ? LOUD : LOUD * 0.6, t, 0.12) }
  /** One closing piece; the track makes room for it and comes back under its last notes. */
  sting(name: Sting): boolean {
    const b = this.take(name); if (!b) return false
    this.hush(); const c = this.ctx; const t = c.currentTime; const src = c.createBufferSource(); src.buffer = b; const gain = c.createGain(); src.connect(gain); gain.connect(this.stings); src.start(t); this.single = { src, gain }
    const g = this.rest.gain; const back = t + Math.max(1, b.duration - 3.4); g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.05); g.setTargetAtTime(1, back, 0.9)
    return true
  }
  /** A new ruling: what is left of a closing piece goes. */
  hush(): void { if (!this.single) return; const t = this.ctx.currentTime; this.drop(this.single, t, 0.3); this.single = null; this.rest.gain.cancelScheduledValues(t); this.rest.gain.setTargetAtTime(1, t, 0.04) }
}
