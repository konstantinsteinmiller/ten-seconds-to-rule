import type { CourtStart } from './game/sim/reign'
import type { Ending } from './game/sim/data'

/** Everything the game remembers, in one object. */
export interface Save {
  v: 1; best: number; reigns: number; endings: Ending[]
  /** how often each thing was done well, so its hint can go */
  lessons: Record<string, number>
  volumes: { music: number; sfx: number; voice: number }; calm: boolean; low: boolean | null
  /** the court to go on from */
  court: CourtStart | null
  /** the oath has been heard */
  told: boolean
}
const KEY = 'ten_seconds_to_rule_state'
const fresh = (): Save => ({ v: 1, best: 0, reigns: 0, endings: [], lessons: {}, volumes: { music: 0.7, sfx: 0.9, voice: 1 }, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, low: null, court: null, told: false })
const num = (x: unknown, lo: number, hi: number, or: number): number => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : or)

/** A save from anywhere is checked field by field: a broken one costs its broken field, never the start. */
export const readSave = (text: string | null): Save => {
  const s = fresh(); if (!text) return s
  try {
    const o = JSON.parse(text) as Partial<Save> | null; if (!o || typeof o !== 'object') return s
    s.best = num(o.best, 0, 1e9, 0); s.reigns = num(o.reigns, 0, 1e9, 0)
    if (Array.isArray(o.endings)) s.endings = (['TRUE_SOVEREIGN', 'IRON_TYRANT', 'SHATTERED_CROWN'] as const).filter(e => o.endings!.includes(e))
    if (o.lessons && typeof o.lessons === 'object') for (const [k, v] of Object.entries(o.lessons)) s.lessons[k] = num(v, 0, 99, 0)
    for (const k of ['music', 'sfx', 'voice'] as const) s.volumes[k] = num(o.volumes?.[k], 0, 1, s.volumes[k])
    if (typeof o.calm === 'boolean') s.calm = o.calm; if (typeof o.low === 'boolean') s.low = o.low; if (typeof o.told === 'boolean') s.told = o.told
    const c = o.court; if (c && [2, 3].includes(c.court)) s.court = { court: c.court, hp: num(c.hp, 1, 100, 100), tyranny: Math.round(num(c.tyranny, -9, 9, 0)), score: num(c.score, 0, 1e9, 0), parries: num(c.parries, 0, 1e6, 0), clutches: num(c.clutches, 0, 1e6, 0), retries: num(c.retries, 0, 1e6, 0) }
  } catch { /* unreadable: start fresh */ }
  return s
}
export const loadSave = (): Save => { try { return readSave(localStorage.getItem(KEY)) } catch { return fresh() } }
export const writeSave = (s: Save): void => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private window: the reign is played without a memory */ } }
