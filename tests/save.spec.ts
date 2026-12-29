import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { Save } from '@/save'
let readSave: (t: string | null) => Save
beforeAll(async () => { vi.stubGlobal('matchMedia', () => ({ matches: false })); ({ readSave } = await import('@/save')) })
describe('save', () => {
  it('starts fresh from nothing and from rubbish', () => { for (const t of [null, '', '{', 'null', '[]', '"x"', '{"best":"NaN","volumes":5,"endings":{},"court":7}']) { const s = readSave(t); expect(s.best).toBe(0); expect(s.volumes).toEqual({ music: 0.7, sfx: 0.9, voice: 1 }); expect(s.endings).toEqual([]); expect(s.court).toBeNull() } })
  it('keeps what it wrote', () => { const s = readSave(null); s.best = 7210; s.endings = ['IRON_TYRANT']; s.lessons.keys_parry = 2; s.volumes.music = 0.2; s.court = { court: 2, hp: 71, tyranny: -1, score: 2600, parries: 3, clutches: 1, retries: 0 }; expect(readSave(JSON.stringify(s))).toEqual(s) })
  it('one broken field costs one field', () => { const s = readSave('{"best":900,"volumes":{"music":9,"sfx":0.4},"court":{"court":3,"hp":"x"}}'); expect(s.best).toBe(900); expect(s.volumes).toEqual({ music: 1, sfx: 0.4, voice: 1 }); expect(s.court).toMatchObject({ court: 3, hp: 100 }) })
})
