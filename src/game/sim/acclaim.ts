import type { Bus } from './bus'
import { STEP } from './clock'

/** Ten seconds in front of the court after the sentence. Won: a hand for whoever cheers, on the left or on the right. Lost: the same hand against what they throw. */
export interface Call { side: -1 | 1; at: number; grade: 'perfect' | 'good' | 'miss' | null }
export const CALLS = { from: 2.4, long: 1.05, good: 0.27, perfect: 0.11, most: 6 } as const

export class Acclaim {
  time = 0; readonly calls: Call[] = []; done = 0
  /** Pressed on the wrong side, or into nothing. */
  wrong = 0
  constructor(private readonly bus: Bus, readonly won: boolean, rnd: () => number) {
    let last = 0; let run = 0
    for (let i = 0; i < CALLS.most; i++) { let side: -1 | 1 = rnd() < 0.5 ? -1 : 1; if (side === last && ++run > 1) side = -side as -1 | 1; if (side !== last) run = 0; last = side; this.calls.push({ side, at: CALLS.from + i * 0.98 - (i % 2 ? 0.08 : 0), grade: null }) }
  }
  get goal(): number { return this.calls.length }
  /** The calls to be seen: how far each has closed (0..1). */
  get due(): { index: number; side: -1 | 1; k: number }[] { return this.calls.flatMap((c, index) => (c.grade === null && c.at - this.time < CALLS.long ? [{ index, side: c.side, k: Math.min(1, 1 - (c.at - this.time) / CALLS.long) }] : [])) }
  step(answer?: -1 | 1): void {
    this.time += STEP
    this.calls.forEach((c, i) => { if (c.grade === null && this.time > c.at + CALLS.good) this.judge(i, 'miss') })
    if (answer === undefined) return
    const i = this.calls.findIndex(c => c.grade === null); const c = this.calls[i]; if (!c || c.at - this.time > CALLS.long * 0.72) { this.bus.emit('refused', { what: 'strike' }); return }
    const off = Math.abs(c.at - this.time); if (answer !== c.side) { this.wrong++; this.judge(i, 'miss'); return }
    this.judge(i, off <= CALLS.perfect ? 'perfect' : off <= CALLS.good ? 'good' : 'miss')
  }
  private judge(i: number, grade: 'perfect' | 'good' | 'miss'): void { const c = this.calls[i]!; c.grade = grade; if (grade !== 'miss') this.done++; this.bus.emit('call', { index: i, side: c.side, grade, won: this.won }) }
}
