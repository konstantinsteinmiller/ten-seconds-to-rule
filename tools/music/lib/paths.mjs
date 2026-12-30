// Where the heavy, never-committed things live: sample libraries, stems and WAV masters. All of it OUTSIDE the repository.
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const HERE = join(dirname(fileURLToPath(import.meta.url)), '..')
export const ROOT = join(HERE, '..', '..')
export const CACHE = process.env.TEN_SECONDS_MUSIC_CACHE || join(homedir(), '.cache', 'ten-seconds-music')
export const DL = join(CACHE, 'dl')
export const LIB = join(CACHE, 'lib')
export const WORK = join(CACHE, 'work') // per-song MIDI stems + raw sampler renders
export const MASTERS = join(CACHE, 'masters') // 24-bit WAV masters
/** The band and the sampler were fetched for an earlier game and are only read from there. */
export const BAND = process.env.TEN_SECONDS_BAND_CACHE || join(homedir(), '.cache', 'speed-miner-music')
export const SFIZZ = join(BAND, 'dl', 'sfizz', 'bin', 'Release', 'sfizz_render.exe')
export const REPORT = join(ROOT, 'tools', 'sound-lab', 'out', 'music')
export const SR = 48000
