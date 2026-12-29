/** The 10-Second Law: 600 steps of 1/60 s, counted in whole steps so a phase is exactly 10.000 s long. */
export const STEP = 1 / 60
export const PHASE_SECONDS = 10
export const PHASE_STEPS = 600
/** Steps the clock takes per step while it races (a sealed ruling). Every tick still sounds on the way down. */
const RUSH = 6

export interface ClockEvents { second(left: number): void; half(left: number): void; zero(): void }

export class PhaseClock {
  steps = 0
  rushing = false
  constructor(private readonly on: ClockEvents) {}

  get remaining(): number { return (PHASE_STEPS - this.steps) / 60 }
  get elapsed(): number { return this.steps / 60 }

  restart(): void { this.steps = 0; this.rushing = false }

  /** One step of the game. True when the phase has run out. */
  step(): boolean {
    for (let i = this.rushing ? RUSH : 1; i > 0 && this.steps < PHASE_STEPS; i--) {
      this.steps++
      const left = PHASE_STEPS - this.steps
      if (left === 0) { this.on.zero(); return true }
      if (left % 60 === 0) this.on.second(left / 60)
      else if (left < 180 && left % 30 === 0) this.on.half(left / 60)
    }
    return false
  }
}
