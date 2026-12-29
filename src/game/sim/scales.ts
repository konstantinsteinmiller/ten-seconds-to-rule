import type { Bus } from './bus'
import { dice } from './bus'
import type { Court, Outcome } from './data'

/** The scales of the verdict: the court throws its weight into the pans, the ruler's hand keeps the beam level.
 *  −1 is the ruler's pan (left), 1 the challenger's. Whoever holds it level long enough gets a surer blow in the sentence; whoever does not loses nothing. */
export const LEVEL = 0.27
export const PIPS = 10
/** Level time for one pip. */
const EACH = 0.46
/** What pushes the beam: how the hand presses, what a load weighs, how it tips by itself, how it swings out. */
const [HAND, WEIGH, TIP, DRAG] = [6.2, 5.0, 1.1, 2.7]
/** The beam is held until here: first the outcome is read out. */
export const LOOSE = 0.9
export const FLIGHT = 0.85
export interface Weight { id: number; side: -1 | 1; mass: number; /** second it lands */ at: number; down: boolean; thrown: boolean }
const LEANS: Record<Outcome, number> = { flawless: -0.4, bloodied: 0.42, cornered: 0.55, fallen: 0.7 }
/** Nothing lands between 2.2 and 3.9 s: there the sigil can be struck. */
const LANDS = [1.75, 4.1, 5.15, 6.2, 7.2, 8.2] as const

export class Scales {
  time = 0
  /** −1 (the ruler's pan is down) … 1 */
  tilt: number; speed = 0; load = 0; push = 0
  pips = 0; private held = 0
  readonly weights: Weight[] = []
  constructor(private readonly bus: Bus, court: Court, outcome: Outcome, seed: number) {
    this.tilt = LEANS[outcome]; const d = dice(seed); let sum = 0; const heavy = [0, 0.86, 1, 1.12][court]!
    LANDS.forEach((at, i) => { const mass = [0.42, 0.58, 0.76][Math.floor(d() * 3)]! * heavy; let side: -1 | 1 = d() < 0.5 ? -1 : 1; if (i === 0) side = this.tilt < 0 ? 1 : -1; if (Math.abs(sum + side * mass) > 0.8) side = -side as -1 | 1; sum += side * mass; this.weights.push({ id: i, side, mass, at: at + (d() - 0.5) * 0.16, down: false, thrown: false }) })
  }
  get level(): boolean { return Math.abs(this.tilt) < LEVEL && this.time > LOOSE }
  get full(): boolean { return this.pips >= PIPS }

  step(dt: number, push: number): void {
    this.time += dt; this.push = Math.max(-1, Math.min(1, push))
    for (const w of this.weights) {
      if (!w.thrown && this.time >= w.at - FLIGHT) { w.thrown = true; this.bus.emit('heave', { id: w.id, side: w.side }) }
      if (!w.down && this.time >= w.at) { w.down = true; this.load += w.side * w.mass; this.speed += w.side * w.mass * 0.7; this.bus.emit('weigh', { id: w.id, side: w.side, mass: w.mass }) }
    }
    if (this.time < LOOSE) return
    this.speed += (this.push * HAND + this.load * WEIGH + this.tilt * TIP - this.speed * DRAG) * dt; this.tilt += this.speed * dt
    if (Math.abs(this.tilt) > 1) { const s = Math.sign(this.tilt); if (this.speed * s > 0.9) this.bus.emit('clank', { side: s as -1 | 1 }); this.tilt = s; this.speed *= -0.18 }
    if (!this.level || this.full) return
    this.held += dt; if (this.held < EACH) return
    this.held -= EACH; this.pips++; this.bus.emit('pip', { n: this.pips, full: this.full })
  }
}
