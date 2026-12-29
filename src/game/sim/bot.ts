import type { Clash, ClashInput } from './clash'
import { SHAPES } from './data'
import type { Reign } from './reign'
import type { Scales } from './scales'
import type { Trial, TrialInput } from './trial'

/** A player made of rules, for tests, balance runs and the demo. `skill` 0..1; `dice` decides its slips. */
export interface Taste { skill: number; decree: number; mercy: boolean; relics?: string[]; strikes?: number }

const fight = (c: Clash, skill: number, dice: () => number, memo: Map<number, boolean>): ClashInput => {
  const r = c.ruler; const e = c.champion
  const dx = e.x - r.x; const dz = e.z - r.z; const d = Math.hypot(dx, dz) || 1
  const sees = (id: number): boolean => { if (!memo.has(id)) memo.set(id, dice() < skill); return memo.get(id)! }
  for (const m of c.marks) {
    const left = m.long - m.t
    if (!sees(m.id) || !c.inside(m)) continue
    if (m.block && m.kind !== 'ember' && m.kind !== 'charge') { if (left < 0.09) return { x: 0, z: 0, parry: true }; if (left < 0.3) return { x: 0, z: 0 } }
    if (!m.block && left < 0.75) {
      const fx = m.kind === 'fire' ? -r.x : r.x - m.x || 0.3; const fz = m.kind === 'fire' ? -r.z : r.z - m.z || 0.3
      return { x: Math.sign(fx) * Math.abs(fx) / Math.hypot(fx, fz), z: fz / Math.hypot(fx, fz), dash: left < 0.3 }
    }
  }
  if (e.state === 'run' && d < 1.6 + skill && sees(-c.champion.breaks - 10)) return { x: 0, z: 0, parry: true }
  if (e.kind === 'charge' && e.state === 'windup' && e.long - e.t < 0.05 && sees(-99)) return { x: 0, z: 0, parry: d < SHAPES.charge.long * 0.3 }
  for (const s of c.shots) if (!s.back && Math.hypot(s.x - r.x, s.z - r.z) < 1.3 && sees(s.id)) return { x: 0, z: 0, parry: true }
  if (d > 2.3) return { x: dx / d, z: dz / d }
  return { x: 0, z: 0, cleave: dice() < 0.15 + skill * 0.5 }
}

/** Trials without dice: good eyes and quick feet by skill alone, so a reign's other dice stay as they are. */
const attempt = (t: Trial, skill: number): TrialInput => {
  if (t.id === 'petitions') return { x: 0, z: 0, answer: Math.round(t.time * 60) % Math.round(28 + (1 - skill) * 40) === 0 ? t.letters[t.letter]!.startsWith('true') : undefined }
  if (t.id === 'traitors') return { x: 0, z: 0, accuse: !t.settled && t.round >= 0 && t.since > 1.2 + (1 - skill) * 2 ? t.traitor : undefined }
  const r = t.ruler; let x = 0; let z = 0; const coin = t.things.filter(f => f.kind === 'coin').sort((a, b) => Math.hypot(a.x - r.x, a.z - r.z) + (a.long - a.t) - Math.hypot(b.x - r.x, b.z - r.z) - (b.long - b.t))[0]
  if (coin) { const d = Math.hypot(coin.x - r.x, coin.z - r.z); if (d > 0.4) { x = (coin.x - r.x) / d; z = (coin.z - r.z) / d } }
  for (const f of t.things) if (f.kind === 'tomato' && f.long - f.t < 0.5) { const dx = r.x - f.x; const dz = r.z - f.z; const d = Math.hypot(dx, dz) || 0.1; if (d < 1.5) { x += (dx / d) * 1.6 * skill; z += (dz / d) * 1.6 * skill } }
  const l = Math.hypot(x, z); return l > 1 ? { x: x / l, z: z / l } : { x, z }
}

/** A hand on the scales: the better the eye, the earlier it answers where the beam is going. */
export const balance = (s: Scales, skill: number): number => { if (skill < 0.05) return 0; const to = s.tilt + s.speed * (0.08 + skill * 0.24) + s.load * 0.16 * skill; const slack = 0.05 + (1 - skill) * 0.2; return to > slack ? -1 : to < -slack ? 1 : 0 }

/** Play the reign on by one step. */
export const playStep = (reign: Reign, taste: Taste, dice: () => number, memo: Map<number, boolean>): void => {
  const left = reign.clock.remaining
  reign.begin()
  if (reign.phase === 'P0_DECREE' && left < 8 && taste.decree >= 0 && !reign.decree) reign.pick(taste.decree)
  if (reign.phase === 'P1_SATCHEL' && left < 9 && !reign.clock.rushing) {
    for (const v of reign.vault) if (!v.chained && reign.slotted.length < reign.slots && (!taste.relics || taste.relics.includes(v.id)) && !reign.slotted.includes(v.id)) reign.toggle(v.id)
    reign.close()
  }
  if (reign.phase === 'TRIAL' && reign.trial) { reign.step(attempt(reign.trial, taste.skill)); return }
  if (reign.phase === 'P3_VERDICT' && reign.sigil === 'open') reign.interrupt()
  if (reign.phase === 'P4_FINISHER') {
    const i = reign.beats.findIndex(b => b === null)
    if (i >= 0 && i < (taste.strikes ?? 3) && Math.abs(left - [7.2, 4.2, 1.3][i]!) < 0.02) reign.strike(taste.mercy)
  }
  if (reign.phase === 'P3_VERDICT' && reign.scales) { reign.step({ x: balance(reign.scales, taste.skill), z: 0 }); return }
  reign.step(reign.clash && reign.phase === 'P2_CLASH' ? fight(reign.clash, taste.skill, dice, memo) : undefined)
}
