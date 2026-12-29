import type { Bus } from './bus'
import { ARENA } from './data'

/** Ten seconds between two courts: the hall tries its ruler. Three kinds, two a reign. */
export type TrialId = 'tithe' | 'traitors' | 'petitions'
export const TRIALS: readonly TrialId[] = ['tithe', 'traitors', 'petitions']
/** So many make it a good one. */
export const GOAL: Record<TrialId, number> = { tithe: 10, traitors: 3, petitions: 10 }
export interface TrialInput { x: number; z: number; dash?: boolean; /** petitions: stamp (true) or burn */ answer?: boolean; /** traitors: the one pointed at */ accuse?: number }

export const LAND = 0.95
const [WALK, DASH, DASH_LONG, DASH_COOL] = [5.2, 11.5, 0.22, 0.6]
/** A coin waits this long for its ruler. */
const LIES = 1.7
export interface Falling { id: number; kind: 'coin' | 'tomato'; x: number; z: number; side: 1 | -1; t: number; long: number; down: boolean }
/** What a real letter of the crown looks like, and four that are not. */
export type Letter = 'true' | 'true-2' | 'false' | 'false-2' | 'false-3'
export type Pretence = 'kneel' | 'clap' | 'cheer'
export const ROUNDS: readonly Pretence[] = ['kneel', 'clap', 'cheer']
const ROUND_LONG = 3.05
const FIRST = 0.7

const angle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a))

export class Trial {
  time = 0; done = 0; wrong = 0
  /** Seconds the player must wait after a mistake. */
  lock = 0
  readonly goal: number
  readonly ruler = { x: 0, z: 0.4, yaw: 0, vx: 0, vz: 0, state: 'free' as 'free' | 'dash' | 'hurt', t: 0, cool: 0, moving: 0 }
  readonly things: Falling[] = []
  round = -1; traitor = -1; since = 0; settled = false
  readonly letters: Letter[] = []; letter = 0
  private spawned = 0; private ids = 1; private readonly plan: { at: number; kind: 'coin' | 'tomato'; x: number; z: number; side: 1 | -1 }[] = []

  constructor(private readonly bus: Bus, readonly id: TrialId, private readonly rnd: () => number, /** how many stand in the hall */ readonly crowd = 14) {
    this.goal = GOAL[id]
    if (id === 'tithe') this.sow(); if (id === 'petitions') this.write()
  }
  /** The tribute: gold in reach of each other, tomatoes where the ruler would stand. */
  private sow(): void {
    let x = 0; let z = 0; let side: 1 | -1 = 1
    for (let i = 0; i < 16; i++) {
      const at = 0.35 + i * 0.52; const a = this.rnd() * Math.PI * 2; const d = 1.3 + this.rnd() * 1.5; x += Math.cos(a) * d; z += Math.sin(a) * d
      const l = Math.hypot(x, z); if (l > ARENA - 1) { x *= -0.45; z *= -0.45 } side = this.rnd() < 0.5 ? 1 : -1; this.plan.push({ at, kind: 'coin', x, z, side })
      if (i % 2 === 1 || i > 11) this.plan.push({ at: at + 0.22, kind: 'tomato', x: x * 0.8 + (this.rnd() - 0.5) * 2.4, z: z * 0.8 + (this.rnd() - 0.5) * 2.4, side: -side as 1 | -1 })
    }
    this.plan.sort((p, q) => p.at - q.at)
  }
  /** Letters: never more than three of a kind in a row, the first one is real. */
  private write(): void { const bad: Letter[] = ['false', 'false-2', 'false-3']; let run = 0; let last = true; for (let i = 0; i < 40; i++) { let good = i === 0 || this.rnd() < 0.5; if (run >= 2 && good === last) good = !good; run = good === last ? run + 1 : 0; last = good; this.letters.push(good ? (this.rnd() < 0.5 ? 'true' : 'true-2') : bad[Math.floor(this.rnd() * 3)]!) } }

  step(dt: number, input: TrialInput): void {
    this.time += dt; this.lock = Math.max(0, this.lock - dt)
    if (this.id === 'tithe') { this.run(dt, input); this.fall(dt) } else if (this.id === 'traitors') this.watch(dt, input); else if (input.answer !== undefined) this.answer(input.answer)
  }

  private run(dt: number, i: TrialInput): void {
    const r = this.ruler; r.t += dt; r.cool = Math.max(0, r.cool - dt); const l = Math.hypot(i.x, i.z)
    if (r.state === 'dash' && r.t >= DASH_LONG) { r.state = 'free'; r.vx *= 0.4; r.vz *= 0.4 } if (r.state === 'hurt' && r.t > 0.32) r.state = 'free'
    if (r.state === 'free') {
      const e = 1 - Math.exp(-dt * 16); r.vx += (i.x * WALK - r.vx) * e; r.vz += (i.z * WALK - r.vz) * e; if (l > 0.15) r.yaw += angle(Math.atan2(i.x, i.z) - r.yaw) * (1 - Math.exp(-dt * 16))
      if (i.dash) { if (r.cool > 0 || l < 0.15) this.bus.emit('refused', { what: 'dash' }); else { r.state = 'dash'; r.t = 0; r.cool = DASH_COOL; r.vx = (i.x / l) * DASH; r.vz = (i.z / l) * DASH; r.yaw = Math.atan2(i.x, i.z); this.bus.emit('dash', { x: i.x / l, z: i.z / l }) } }
    } else if (r.state === 'hurt') { r.vx *= 0.82; r.vz *= 0.82 }
    r.x += r.vx * dt; r.z += r.vz * dt; const d = Math.hypot(r.x, r.z); if (d > ARENA) { r.x *= ARENA / d; r.z *= ARENA / d } r.moving = Math.hypot(r.vx, r.vz)
  }
  private fall(dt: number): void {
    const r = this.ruler
    while (this.spawned < this.plan.length && this.plan[this.spawned]!.at <= this.time) { const p = this.plan[this.spawned++]!; const f: Falling = { id: this.ids++, kind: p.kind, x: p.x, z: p.z, side: p.side, t: 0, long: p.kind === 'coin' ? 0.85 : 1.05, down: false }; this.things.push(f); this.bus.emit('toss', { id: f.id, kind: f.kind, x: f.x, z: f.z, side: f.side, long: f.long }) }
    for (let i = this.things.length - 1; i >= 0; i--) {
      const f = this.things[i]!; f.t += dt; const near = Math.hypot(f.x - r.x, f.z - r.z) < LAND; const landed = f.t >= f.long
      if (f.kind === 'tomato' && landed) { const hit = near && r.state !== 'dash'; if (hit) { this.wrong++; r.state = 'hurt'; r.t = 0 } this.bus.emit('splat', { id: f.id, x: f.x, z: f.z, hit }); this.things.splice(i, 1); continue }
      if (f.kind === 'coin' && f.t >= f.long - 0.12) { if (near) { this.done++; this.bus.emit('caught', { id: f.id, x: f.x, z: f.z, n: this.done }); this.things.splice(i, 1); continue } if (landed && !f.down) f.down = true; if (f.t > f.long + LIES) { this.bus.emit('lost', { id: f.id }); this.things.splice(i, 1) } }
    }
  }

  private watch(dt: number, i: TrialInput): void {
    this.since += dt
    const round = Math.floor((this.time - FIRST) / ROUND_LONG)
    if (round !== this.round && round >= 0 && round < ROUNDS.length) {
      if (this.round >= 0 && !this.settled) this.missed()
      this.round = round; this.since = 0; this.settled = false; const was = this.traitor; do this.traitor = Math.floor(this.rnd() * this.crowd); while (this.traitor === was); this.bus.emit('round', { index: round, play: ROUNDS[round]!, who: this.traitor })
    }
    if (this.round === ROUNDS.length - 1 && !this.settled && this.time > FIRST + ROUND_LONG * ROUNDS.length - 0.08) this.missed()
    if (i.accuse === undefined || this.round < 0 || this.settled) return
    if (this.lock > 0) { this.bus.emit('refused', { what: 'accuse' }); return }
    const right = i.accuse === this.traitor; if (right) { this.done++; this.settled = true } else { this.wrong++; this.lock = 0.6 }
    this.bus.emit('accuse', { who: i.accuse, right })
  }
  private missed(): void { this.settled = true; this.bus.emit('knife', { who: this.traitor }) }

  private answer(stamp: boolean): void {
    if (this.lock > 0 || this.time < 0.35) return
    const l = this.letters[this.letter]!; const right = l.startsWith('true') === stamp; if (right) this.done++; else { this.wrong++; this.done = Math.max(0, this.done - 1); this.lock = 0.6 } // a wrong stamp costs one, or hammering one key would win
    this.letter++; this.bus.emit('petition', { index: this.letter - 1, stamp, right })
  }
}
