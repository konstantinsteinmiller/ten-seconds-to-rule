/** Figures as the game draws them, without a browser: real models, real weapons. */
import { readFileSync } from 'node:fs'
import { Blade, skinOf, WEAPONS } from '@/game/stage/blade'
import { geometry, setModels, type ModelName } from '@/game/stage/models'
import { Body, BONES, setMotion } from '@/game/stage/motion'
import { Pierce, WEAPONS as LINES } from '../tools/motion/pierce.ts'

const bytes = (f: string): ArrayBuffer => { const b = readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer }
export const ready = (): void => { setMotion(bytes('public/models/motion.bin')); setModels(bytes('public/models/court.bin')) }
export const SIZE: Record<string, number> = { ruler: 1.5, vance: 1.62, regent: 1.74, gorgoroth: 1.9 }
/** Somebody with what they carry. */
export const armed = (name: string, scale = SIZE[name]!): Body => { const b = new Body(scale, name === 'ruler' || name === 'regent'); const w = WEAPONS[name]; if (w) b.blade = new Blade(w, skinOf(geometry(name as ModelName), BONES)); return b }
export const piercing = (name: string): Pierce => { const g = geometry(name as ModelName); return new Pierce({ pos: g.getAttribute('position').array, idx: g.index!.array, skin: g.getAttribute('skinIndex').array, weight: g.getAttribute('skinWeight').array }, LINES[name]!) }
