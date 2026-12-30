/** Every effect and instrument as plain maths: no recordings, no Web Audio, so a test can listen to all of them. */
export const RATE = 44100
const TAU = Math.PI * 2
type Env = (t: number) => number
interface Mode { f: number; a: number; d: number }

let seed = 7
const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const white = (): number => rnd() * 2 - 1
const make = (seconds: number, fn: (t: number, i: number) => number): Float32Array => { const n = Math.floor(seconds * RATE); const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = fn(i / RATE, i); return o }
const fall = (d: number, up = 0.001): Env => t => (t < up ? t / up : Math.exp(-(t - up) / d))
const hump = (up: number, d: number): Env => t => (t < up ? Math.sin((t / up) * Math.PI / 2) ** 2 : Math.exp(-(t - up) / d))

/** Two-pole filter whose cutoff may move. */
const filter = (x: Float32Array, kind: 'low' | 'band' | 'high', f: (t: number) => number, q = 0.8): Float32Array => {
  const o = new Float32Array(x.length); let a = 0; let b = 0
  for (let i = 0; i < x.length; i++) { const g = Math.tan(Math.PI * Math.min(0.45, f(i / RATE) / RATE)); const k = 1 / q; const c = 1 / (1 + g * (g + k)); const v3 = x[i]! - b; const v1 = c * a + g * c * v3; const v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; o[i] = kind === 'low' ? v2 : kind === 'band' ? v1 * k : x[i]! - k * v1 - v2 }
  return o
}
const noise = (seconds: number, env: Env): Float32Array => make(seconds, t => white() * env(t))
/** Struck things: a few damped sines. Metal, wood and stone differ in their ratios and how long they ring. */
const struck = (seconds: number, modes: Mode[], bend = 0): Float32Array => { const ph = modes.map(() => rnd() * 0.4); return make(seconds, t => modes.reduce((s, m, i) => s + m.a * Math.exp(-t / m.d) * Math.sin(TAU * m.f * (t + (bend ? (bend * (1 - Math.exp(-t * 40))) / 40 : 0)) + ph[i]!), 0)) }
const metal = (f: number, long: number, bright = 1): Mode[] => [1, 1.51, 2.27, 2.96, 4.08, 5.43, 6.79, 8.21].map((r, i) => ({ f: f * r * (1 + (i % 2) * 0.004), a: (bright ** i) / (1 + i * 0.55), d: long / (1 + i * 0.6) }))
const wood = (f: number, long: number): Mode[] => [{ f, a: 1, d: long }, { f: f * 2.71, a: 0.55, d: long * 0.5 }, { f: f * 5.15, a: 0.25, d: long * 0.28 }]
const boom = (from: number, to: number, d: number, seconds: number): Float32Array => { let p = 0; return make(seconds, t => { p += (to + (from - to) * Math.exp(-t * 22)) / RATE; return Math.sin(TAU * p) * Math.exp(-t / d) * Math.min(1, t * 900) }) }
const mix = (...parts: [Float32Array, number, number?][]): Float32Array => { const n = Math.max(...parts.map(([x, , at]) => x.length + Math.floor((at ?? 0) * RATE))); const o = new Float32Array(n); for (const [x, g, at] of parts) { const s = Math.floor((at ?? 0) * RATE); for (let i = 0; i < x.length; i++) o[s + i]! += x[i]! * g } return o }
const drive = (x: Float32Array, k: number): Float32Array => x.map(v => Math.tanh(v * k))
/** Level by peak, clean start and end. */
const done = (x: Float32Array, peak: number): Float32Array => { let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); const n = x.length; const tail = Math.min(n, Math.floor(0.02 * RATE)); for (let i = 0; i < n; i++) x[i]! *= (peak / m) * Math.min(1, i / 40) * Math.min(1, (n - 1 - i) / tail); return x }

const whoosh = (seconds: number, lo: number, hi: number, at = 0.4): Float32Array => filter(noise(seconds, t => Math.sin(Math.min(1, t / seconds) ** 0.8 * Math.PI) ** 2), 'band', t => lo + (hi - lo) * Math.exp(-(((t / seconds - at) / 0.22) ** 2)), 1.6)
const crunch = (d: number, f: number): Float32Array => filter(noise(d * 6, fall(d)), 'low', t => f * Math.exp(-t * 9) + 180, 0.7)

export const EFFECTS = {
  tick: () => done(mix([struck(0.16, wood(930, 0.028)), 1], [noise(0.02, fall(0.002)), 0.35]), 0.5),
  tock: () => done(mix([struck(0.18, wood(700, 0.034)), 1], [noise(0.02, fall(0.002)), 0.3]), 0.5),
  war: () => done(mix([drive(boom(118, 46, 0.2, 0.8), 1.8), 1], [crunch(0.03, 1600), 0.5]), 0.85),
  gavel: () => done(mix([struck(0.5, wood(310, 0.07)), 1], [boom(150, 52, 0.22, 0.9), 0.9], [crunch(0.035, 3200), 0.7]), 0.95),
  lid: () => done(mix([boom(130, 44, 0.24, 1), 1], [struck(1.1, metal(212, 0.2, 0.8)), 0.36], [crunch(0.05, 2400), 0.8], [struck(0.3, metal(640, 0.07)), 0.4, 0.09], [struck(0.3, metal(560, 0.08)), 0.45, 0.17]), 0.95),
  creak: () => done(filter(make(0.55, t => (((t * (62 + 70 * t)) % 1) - 0.5) * Math.sin(Math.min(1, t / 0.55) * Math.PI) * (0.6 + 0.4 * white())), 'band', t => 700 + 900 * t, 2.2), 0.32),
  pick: () => done(mix([filter(noise(0.16, hump(0.03, 0.04)), 'band', () => 3400, 0.9), 0.7], [struck(0.2, wood(520, 0.03)), 0.6]), 0.38),
  seal: () => done(mix([boom(120, 60, 0.11, 0.5), 1], [crunch(0.04, 1800), 0.7], [struck(0.9, metal(587, 0.24, 0.7)), 0.25]), 0.8),
  slot: () => done(struck(0.6, metal(880, 0.13, 0.75)), 0.42),
  unslot: () => done(struck(0.35, metal(587, 0.07, 0.7)), 0.34),
  no: () => done(mix([struck(0.2, wood(190, 0.05)), 1], [struck(0.2, wood(170, 0.05)), 0.9, 0.085]), 0.42),
  swing: () => done(whoosh(0.26, 420, 2300), 0.4),
  swing2: () => done(whoosh(0.25, 480, 2700), 0.4),
  heavy: () => done(whoosh(0.36, 240, 1700, 0.5), 0.52),
  hit: () => done(mix([crunch(0.035, 5200), 1], [boom(170, 74, 0.07, 0.35), 0.9], [struck(0.35, metal(436, 0.06, 0.8)), 0.3]), 0.72),
  hit2: () => done(mix([crunch(0.032, 4600), 1], [boom(150, 70, 0.07, 0.35), 0.9], [struck(0.35, metal(502, 0.06, 0.8)), 0.3]), 0.72),
  smash: () => done(mix([crunch(0.06, 5200), 1], [boom(150, 50, 0.15, 0.7), 1.1], [struck(0.7, metal(330, 0.14, 0.85)), 0.4]), 0.88),
  guard: () => done(mix([whoosh(0.14, 900, 2600), 0.5], [struck(0.25, metal(740, 0.05, 0.7)), 0.4]), 0.3),
  parry: () => done(mix([struck(1.3, metal(1174.7, 0.34, 0.86)), 0.8], [struck(1.2, metal(1760, 0.26, 0.8)), 0.4], [noise(0.05, fall(0.006)), 0.7], [boom(210, 92, 0.07, 0.3), 0.6]), 0.85),
  perfect: () => done(mix([struck(1.6, metal(1174.7, 0.42, 0.86)), 0.7], [struck(1.6, metal(2349.3, 0.34, 0.7)), 0.45, 0.05], [struck(1.4, metal(1760, 0.4, 0.75)), 0.4, 0.1], [noise(0.05, fall(0.006)), 0.7], [boom(210, 82, 0.09, 0.4), 0.7]), 0.9),
  dash: () => done(mix([whoosh(0.28, 300, 1300, 0.25), 1], [crunch(0.03, 900), 0.4]), 0.42),
  hurt: () => done(mix([boom(190, 62, 0.12, 0.5), 1], [crunch(0.05, 2600), 0.9], [struck(0.4, metal(247, 0.08, 0.7)), 0.3]), 0.85),
  gather: () => done(filter(noise(0.6, t => (0.12 + 0.88 * (t / 0.6) ** 1.6) * (t > 0.56 ? (0.6 - t) / 0.04 : 1)), 'band', t => 220 + 900 * t, 1.8), 0.24),
  slam: () => done(mix([drive(boom(110, 34, 0.34, 1.3), 1.7), 1], [crunch(0.12, 2200), 0.9], [filter(noise(1.1, hump(0.1, 0.28)), 'low', () => 700), 0.5, 0.05]), 0.95),
  rush: () => done(mix([filter(noise(0.6, hump(0.12, 0.16)), 'low', () => 900), 1], [boom(90, 48, 0.2, 0.6), 0.7]), 0.6),
  sigil: () => done(mix([filter(noise(0.6, fall(0.12)), 'low', t => 2600 * Math.exp(-t * 6) + 260), 1], [boom(140, 58, 0.12, 0.5), 0.7]), 0.6),
  ember: () => done(filter(noise(0.5, hump(0.06, 0.12)), 'band', t => 520 + 1500 * Math.exp(-t * 7), 0.9), 0.42),
  crack: () => done(mix([struck(1.6, metal(294, 0.4, 0.9)), 0.5], [crunch(0.1, 6000), 1], [boom(160, 40, 0.3, 1.1), 1], [struck(1.4, metal(880, 0.3, 0.8)), 0.35, 0.06]), 0.95),
  fall: () => done(mix([boom(140, 36, 0.4, 1.4), 1], [struck(1.4, metal(311, 0.36, 0.86)), 0.3, 0.16], [struck(1, metal(440, 0.2, 0.8)), 0.25, 0.44], [crunch(0.09, 1500), 0.7]), 0.9),
  rise: () => done(mix(...[293.66, 369.99, 440, 587.33].map((f, i): [Float32Array, number, number] => [struck(0.9, metal(f, 0.22, 0.6)), 0.5, i * 0.07])), 0.5),
  horn: () => done(brass([146.83, 220, 293.66], 1.5, 0.9), 0.85),
  phial: () => done(mix([struck(0.3, metal(2100, 0.05, 0.9)), 0.6], [filter(noise(1, hump(0.08, 0.28)), 'low', t => 3000 * Math.exp(-t * 3) + 300), 1, 0.03]), 0.7),
  ignite: () => done(filter(noise(1.6, hump(0.3, 0.45)), 'low', t => 300 + 2600 * Math.exp(-(((t - 0.35) / 0.3) ** 2))), 0.75),
  drag: () => done(mix([filter(make(1.5, t => (((t * 92 * Math.exp(-t * 0.8)) % 1) - 0.5) * hump(0.25, 0.5)(t)), 'low', t => 1500 * Math.exp(-t * 2) + 120, 2), 1], [boom(80, 30, 0.5, 1.4), 0.7]), 0.65),
  heal: () => done(mix(...[440, 554.37, 659.26].map((f, i): [Float32Array, number, number] => [struck(0.9, [{ f, a: 1, d: 0.25 }, { f: f * 2, a: 0.3, d: 0.15 }]), 0.5, i * 0.08])), 0.36),
  stone: () => done(mix([drive(boom(82, 30, 0.6, 2), 1.5), 1], [filter(noise(1.8, fall(0.4)), 'low', () => 420), 0.7], [crunch(0.08, 1300), 0.6]), 0.9),
  ready: () => done(mix([struck(1.6, metal(1174.7, 0.5, 0.6)), 0.6], [struck(1.6, metal(1760, 0.45, 0.6)), 0.5, 0.09]), 0.55),
  crest: () => done(mix([struck(1.9, metal(587.3, 0.6, 0.8)), 0.6], [struck(1.9, metal(880, 0.55, 0.7)), 0.5, 0.06], [struck(1.8, metal(1174.7, 0.5, 0.7)), 0.5, 0.12], [boom(150, 50, 0.24, 0.9), 0.8]), 0.88),
  anvil: () => done(mix([struck(1.8, metal(784, 0.46, 0.92)), 0.7], [crunch(0.03, 7000), 0.8], [boom(180, 60, 0.14, 0.5), 0.9]), 0.92),
  anvil2: () => done(mix([struck(2.2, metal(784, 0.6, 0.94)), 0.7], [struck(2.2, metal(1174.7, 0.5, 0.8)), 0.4], [crunch(0.04, 8000), 0.9], [boom(180, 50, 0.24, 0.8), 1]), 0.97),
  miss: () => done(mix([whoosh(0.4, 200, 1000), 0.8], [struck(0.3, wood(150, 0.06)), 0.8, 0.12]), 0.5),
  splat: () => done(mix([filter(noise(0.22, fall(0.035)), 'low', t => 2300 * Math.exp(-t * 20) + 260), 1], [boom(240, 90, 0.05, 0.2), 0.7]), 0.42),
  step: () => done(mix([filter(noise(0.1, fall(0.014)), 'low', () => 1100), 1], [boom(120, 70, 0.03, 0.12), 0.7]), 0.2),
  stomp: () => done(mix([filter(noise(0.16, fall(0.025)), 'low', () => 800), 1], [boom(100, 46, 0.06, 0.24), 1]), 0.34),
  coin: () => done(struck(0.5, metal(2637, 0.09, 0.7)), 0.2),
  rubble: () => done(mix([boom(96, 38, 0.2, 0.8), 1], [crunch(0.09, 1700), 0.9], [crunch(0.05, 1200), 0.6, 0.14], [crunch(0.04, 1400), 0.4, 0.24]), 0.7),
  /** a hall of throats: noise through moving vowels */
  cheer: () => done(crowd(4.2, 1.1), 0.62),
  jeer: () => done(crowd(3.2, 0.62), 0.5),
  murmur: () => done(crowd(2.6, 0.45), 0.22),
  fire: () => { const x = mix([filter(noise(4, () => 1), 'low', () => 210), 1], [make(4, () => (rnd() < 0.0011 ? white() * 9 : 0)), 0.18]); const n = x.length; const f = 6000; for (let i = 0; i < f; i++) x[i] = x[i]! * (i / f) + x[n - f + i]! * (1 - i / f); return peak(x.slice(0, n - f), 0.3) },
} satisfies Record<string, () => Float32Array>
export type EffectName = keyof typeof EFFECTS

const peak = (x: Float32Array, p: number): Float32Array => { let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); return x.map(v => (v * p) / m) }
function brass(f: number[], seconds: number, bright: number): Float32Array {
  const x = make(seconds, t => { const v = 1 + 0.004 * Math.sin(TAU * 5.2 * t) * Math.min(1, t * 2); const rise = 1 - 0.03 * Math.exp(-t * 26); return f.reduce((s, h) => { let y = 0; for (let k = 1; k < 13; k++) y += Math.sin(TAU * h * k * t * v * rise + k) / k ** 0.9; return s + y }, 0) * Math.min(1, t / 0.045) * Math.min(1, (seconds - t) / (seconds * 0.35)) })
  return drive(filter(x, 'low', t => 260 + bright * 2300 * Math.min(1, t / 0.12) * Math.exp(-t * 0.9), 0.9), 0.5)
}
function crowd(seconds: number, pitch: number): Float32Array {
  const parts: [Float32Array, number, number][] = []
  for (let v = 0; v < 16; v++) { const f = (110 + rnd() * 150) * pitch; const at = rnd() * 0.45; const long = seconds * (0.55 + rnd() * 0.4) - at; const wob = 3 + rnd() * 3; let p = 0; const src = make(long, t => { p += (f * (1 + 0.16 * Math.sin((t / long) * Math.PI) + 0.02 * Math.sin(TAU * wob * t))) / RATE; return (((p % 1) - 0.5) * 1.1 + white() * 0.35) * Math.sin(Math.min(1, t / long) ** 0.6 * Math.PI) }); const a = filter(src, 'band', () => (620 + rnd() * 6) * (0.8 + pitch * 0.25), 3); const b = filter(src, 'band', () => 1150 * (0.8 + pitch * 0.25), 4); parts.push([a, 0.6, at], [b, 0.4, at]) }
  parts.push([filter(noise(seconds, hump(0.5, seconds * 0.3)), 'band', () => 1500, 0.5), 0.5, 0])
  return mix(...parts)
}

/** Instruments, all struck at A3 = 220 Hz (the drums as they are). */
export const VOICES = {
  lute: () => { const n = Math.round(RATE / 220); const line = Float32Array.from({ length: n }, (_, i) => white() * 0.6 + Math.sin((i / n) * TAU * 3) * 0.3); let last = 0; return done(make(1.7, (_, i) => { const k = i % n; const v = line[k]!; const nx = line[(k + 1) % n]!; last = (v * 0.52 + nx * 0.48) * 0.9955; line[k] = last; return v }), 0.6) },
  brass: () => done(brass([220], 1.25, 0.75), 0.6),
  low: () => done(brass([110, 110.6], 1.9, 0.42), 0.6),
  pad: () => done(filter(make(3.4, t => [220, 220.9, 219.2, 440.6].reduce((s, f, i) => s + ((((t * f + i * 0.3) % 1) - 0.5) * (i === 3 ? 0.3 : 1)), 0) * Math.sin(Math.min(1, t / 3.4) ** 0.7 * Math.PI)), 'low', () => 900, 0.7), 0.45),
  bell: () => done(struck(2.4, metal(440, 0.7, 0.6)), 0.5),
  drum: () => done(mix([drive(boom(104, 52, 0.16, 0.6), 1.6), 1], [crunch(0.018, 1500), 0.4]), 0.8),
  frame: () => done(mix([filter(noise(0.18, fall(0.03)), 'band', () => 1500, 0.8), 0.8], [boom(220, 150, 0.04, 0.2), 0.7]), 0.5),
  shaker: () => done(filter(noise(0.08, hump(0.02, 0.018)), 'high', () => 5200), 0.25),
  bassoon: () => done(filter(make(0.42, t => { let y = 0; for (let k = 1; k < 10; k++) y += Math.sin(TAU * 220 * k * t + k * k) * (k === 3 || k === 4 ? 1 : 0.45); return y * Math.min(1, t * 60) * Math.exp(-t * 5) }), 'low', () => 1900), 0.5),
} satisfies Record<string, () => Float32Array>
export type VoiceName = keyof typeof VOICES

/** The hall's own echo: two channels of thinning noise. */
export const hallEcho = (): [Float32Array, Float32Array] => [0, 1].map(() => { const x = filter(noise(2.1, t => Math.exp(-t / 0.42) * Math.min(1, t * 60)), 'low', t => 5200 * Math.exp(-t * 1.6) + 500); let e = 0; for (const v of x) e += v * v; const g = 1 / Math.sqrt(e); return x.map(v => v * g) }) as [Float32Array, Float32Array]

/** Every sound by the name it is kept under, one at a time: the echo, the effects, the instruments. */
/** Only the named ones (all when nothing is named): `@l`/`@r` the hall's echo, a plain name an effect, `~name` an instrument. */
export function * works(names?: readonly string[]): Generator<[string, Float32Array<ArrayBuffer>]> {
  const ask = (k: string): boolean => !names || names.includes(k)
  if (ask('@l') || ask('@r')) { const [l, r] = hallEcho() as Float32Array<ArrayBuffer>[]; yield ['@l', l!]; yield ['@r', r!] }
  for (const [k, f] of Object.entries(EFFECTS)) if (ask(k)) yield [k, f() as Float32Array<ArrayBuffer>]
  for (const [k, f] of Object.entries(VOICES)) if (ask(`~${k}`)) yield [`~${k}`, f() as Float32Array<ArrayBuffer>]
}
